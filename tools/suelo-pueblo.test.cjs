'use strict';
/* SOLTAR EN EL PUEBLO (2026-11-28).
 * "Deseo poder dropear en el gamescene con sus reglas de dropeo." El suelo de
 * los mapas salvajes (soltar pide VIP y quema, recoger pide el nivel del objeto
 * y acuña, lo que nadie coge se pierde a los 5 minutos) también en el pueblo,
 * la sala 'game' (con su canal), pero SIN espadazos:
 *   · servidor: 'game' está en SALAS_CON_SUELO y NO en SALAS_SALVAJES (la de
 *     los espadazos); las rutas REALES de ver y soltar dejan pasar el pueblo y
 *     siguen sin dejar la mina, la isla ni las casas;
 *   · cliente: GFSalvaje.montarSuelo solo escucha lo del suelo (ni un 'pvp:'),
 *     pinta y quita los montones que manda la sala, se desmonta al apagarse la
 *     escena y no se monta encima del salvaje.
 *
 *   node --test tools/suelo-pueblo.test.cjs
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const BIN = path.resolve(__dirname, '..');
const SERVIDOR = process.env.SERVIDOR || 'C:/Users/pc/Desktop/server2.js';
const HAY = fs.existsSync(SERVIDOR);
const SRV = HAY ? fs.readFileSync(SERVIDOR, 'utf8').replace(/\r\n/g, '\n') : '';
function trozo(fuente, inicio, fin) {
  const i = fuente.indexOf(inicio);
  assert.ok(i >= 0, 'no está: ' + inicio);
  const j = fuente.indexOf(fin, i);
  assert.ok(j > i, 'sin final: ' + inicio);
  return fuente.slice(i, j + fin.length);
}
const FIN_SALAS = 'function esSalaConSuelo(sala) { return SALAS_CON_SUELO.has(salaBase(sala)); }';

/** Las salas del servidor de verdad (salaBase, SALAS_SALVAJES, SALAS_CON_SUELO y sus dos preguntas) en `ctx`. */
function conSalas(ctx) {
  vm.runInContext(trozo(SRV, 'function salaBase(sala) {', '\n}\n'), ctx);
  vm.runInContext(trozo(SRV, 'const SALAS_SALVAJES = new Set(', FIN_SALAS), ctx);
  return ctx;
}

test('servidor: el pueblo tiene suelo pero no espadazos', { skip: !HAY }, () => {
  const c = conSalas(vm.createContext({ SALVAJE_SALA: 'salvaje', PVP_ZONA: {}, Set, String }));
  assert.equal(c.esSalaConSuelo('game'), true, 'el pueblo');
  assert.equal(c.esSalaConSuelo('game#4'), true, 'el pueblo, con su canal');
  assert.equal(c.esSalaSalvaje('game#4'), false, 'el pueblo no es sala de espadazos');
  for (const s of ['salvaje#1', 'cementerio', 'tundra#3', 'volcan#2', 'puerto']) assert.equal(c.esSalaConSuelo(s), true, s);
  for (const s of ['mina', 'tienda', 'isla@0xabc', 'casa:joe', 'gameScene', '']) assert.equal(c.esSalaConSuelo(s), false, s);
});

/** Las rutas REALES de ver el suelo y de soltar, con la sala que diga `sala`. */
function rutasSuelo(sala, montones) {
  const rutas = new Map();
  const nada = (req, res, next) => next && next();
  const ctx = vm.createContext({
    console: { log() {}, warn() {}, error() {} }, Math, Number, String, Date, Object, JSON, Promise, Map, Set, crypto,
    app: { get: (p, ...h) => rutas.set('GET ' + p, h[h.length - 1]), post: (p, ...h) => rutas.set('POST ' + p, h[h.length - 1]) },
    apiLimiter: nada, authMiddleware: nada, csrfProtection: nada, gfExigeVip: nada,
    jugadorDeLaSesion: async () => ({ playerName: 'Bea', Username: 'Bea', address: '0x' + 'b'.repeat(40) }),
    esFantasma: async () => false, responderFantasma: (res) => res.status(409).json({ error: 'fantasma' }),
    gfCastigoSoltar: async () => null, gfAlertar() {}, relayerWallet: {},
    _salaYPosicion: () => ({ sala, x: 100, y: 100 }), _sueloSalvaje: montones || new Map(),
    _montonPublico: (m) => ({ id: m.id, itemId: m.itemId }),
    SUELO_SOLTABLES: new Set(['palo']), SUELO_MAX_POR_SALA: 150, SUELO_ALCANCE: 260,
    itemTipoOnChain: (id) => id, _ticketSuelo: () => null, enColaDelJugador: async (k, fn) => fn(),
    // Sin contrato: si la ruta llega a la cola (ya pasó la sala), contesta 503.
    contratoItemsServidor: () => null,
    SALVAJE_SALA: 'salvaje', PVP_ZONA: {}
  });
  conSalas(ctx);
  vm.runInContext(trozo(SRV, "app.get('/api/salvaje/suelo',", '\n});\n'), ctx);
  vm.runInContext(trozo(SRV, "app.post('/api/salvaje/soltar',", '\n});\n'), ctx);
  return async (clave, body) => {
    let st = 200, out = null;
    const res = { status(c) { st = c; return this; }, json(o) { out = o; return this; } };
    await rutas.get(clave)({ body: body || {}, user: {} }, res);
    return { st, out: JSON.parse(JSON.stringify(out)) };
  };
}

test('servidor: soltar en el pueblo pasa de la sala (y la mina, la isla y las casas siguen fuera)', { skip: !HAY }, async () => {
  for (const sala of ['game#2', 'game', 'salvaje#1']) {
    const r = await rutasSuelo(sala)('POST /api/salvaje/soltar', { itemId: 'palo', cantidad: 1, x: 100, y: 140 });
    assert.notEqual(r.out.error, 'fuera_de_zona', sala + ': ' + JSON.stringify(r.out));
    assert.equal(r.st, 503, sala + ' llega a la cola de la cadena: ' + JSON.stringify(r.out));
  }
  for (const sala of ['mina', 'isla@0xabc', 'casa:joe']) {
    const r = await rutasSuelo(sala)('POST /api/salvaje/soltar', { itemId: 'palo', cantidad: 1 });
    assert.equal(r.st, 403, sala); assert.equal(r.out.error, 'fuera_de_zona', sala);
  }
});

test('servidor: en el pueblo se ven los montones de SU sala (y de su canal)', { skip: !HAY }, async () => {
  const montones = new Map([
    ['a', { id: 'a', sala: 'game#2', itemId: 'palo' }],
    ['b', { id: 'b', sala: 'game#3', itemId: 'palo' }],
    ['c', { id: 'c', sala: 'salvaje#2', itemId: 'palo' }],
    ['d', { id: 'd', sala: 'game#2', itemId: 'palo', recogiendo: 'Ana' }]
  ]);
  const r = await rutasSuelo('game#2', montones)('GET /api/salvaje/suelo');
  assert.equal(r.out.ok, true);
  assert.deepEqual(r.out.lista.map((m) => m.id), ['a'], 'solo lo de game#2 que nadie está recogiendo');
  const mina = await rutasSuelo('mina', montones)('GET /api/salvaje/suelo');
  assert.deepEqual(mina.out.lista, [], 'en la mina no hay suelo');
});

/* ── EL CLIENTE ─────────────────────────────────────────────────────────── */
function cliente(extra) {
  const ctx = Object.assign({ console: { log() {}, warn() {}, error: console.error }, Math, Date, JSON, Promise, setTimeout, clearTimeout,
    GFMonstruosArte: {}, Phaser: { BlendModes: { ADD: 1, NORMAL: 0 } } }, extra || {});
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(BIN, 'gf-salvaje.js'), 'utf8'), ctx);
  return ctx.GFSalvaje;
}

/** Una escena de mentira: eventos, entrada, socket y lo justo para pintar un montón. */
function escena() {
  const lista = (m, k) => m.get(k) || m.set(k, []).get(k);
  const on = (m) => (k, f) => { lista(m, k).push(f); };
  const off = (m) => (k, f) => { const l = m.get(k) || []; const i = l.indexOf(f); if (i >= 0) l.splice(i, 1); };
  const ev = new Map(), entrada = new Map(), sock = new Map();
  const pintados = [];
  const objeto = () => {
    const o = { scene: true, displayHeight: 20, destroyed: false };
    ['setOrigin', 'setScale', 'setDepth', 'setAlpha', 'setVisible'].forEach((k) => { o[k] = () => o; });
    o.destroy = () => { o.destroyed = true; o.scene = null; };
    pintados.push(o);
    return o;
  };
  const s = {
    playerName: 'Bea', player: { x: 500, y: 500 },
    socket: { connected: true, on: on(sock), off: off(sock), emit() {} },
    add: { image: objeto, text: objeto },
    tweens: { add: () => ({ stop() {} }) },
    textures: { exists: () => true },
    events: { on: on(ev), once: on(ev), off: off(ev), emit: (k, ...a) => lista(ev, k).slice().forEach((f) => f(...a)) },
    input: { on: on(entrada), off: off(entrada) }
  };
  const cuantos = (m) => [...m.values()].reduce((n, l) => n + l.length, 0);
  return { s, ev, entrada, sock, pintados, cuantos };
}

test('cliente: montarSuelo solo escucha lo del suelo y pinta y quita los montones de la sala', () => {
  const SV = cliente();
  const e = escena();
  SV.montarSuelo(e.s);
  assert.ok(e.s.__gfSoltar && e.s.__gfSoltar.vivo, 'montado');
  assert.deepEqual([...e.sock.keys()].sort(), ['connect', 'suelo:fuera', 'suelo:nuevo'], 'ni un pvp: en el pueblo');
  assert.equal(e.entrada.get('pointerdown').length, 1, 'el clic para soltar');
  assert.equal(e.ev.get('update').length, 1, 'recoger al pisarlo');
  SV.montarSuelo(e.s);
  assert.equal(e.entrada.get('pointerdown').length, 1, 'dos veces no se monta dos veces');
  // Un montón que llega por la sala: se pinta (sombra, objeto y su ×N) y se va con 'suelo:fuera'.
  e.sock.get('suelo:nuevo')[0]({ id: 'm1', itemId: 'palo', cantidad: 3, x: 900, y: 900, de: 'Ana', nivel: 1 });
  assert.ok(e.s.__gfSoltar.suelo.m1, 'el montón queda apuntado');
  assert.equal(e.pintados.length, 3, 'sombra, objeto y texto');
  e.sock.get('suelo:fuera')[0]({ id: 'm1' });
  assert.equal(e.s.__gfSoltar.suelo.m1, undefined);
  assert.ok(e.pintados.every((o) => o.destroyed), 'nada se queda en pantalla');
  clearTimeout(e.s.__gfSoltar.relojSuelo);
});

test('cliente: al apagarse la escena se suelta todo; y encima del salvaje no se monta', () => {
  const SV = cliente();
  const e = escena();
  SV.montarSuelo(e.s);
  e.sock.get('suelo:nuevo')[0]({ id: 'm2', itemId: 'palo', cantidad: 1, x: 10, y: 10, de: 'Bea', nivel: 1 });
  e.ev.get('shutdown').slice().forEach((f) => f());
  assert.equal(e.s.__gfSoltar, null, 'desmontado');
  assert.equal(e.cuantos(e.sock), 0, 'sin oyentes en el socket');
  assert.equal(e.cuantos(e.entrada), 0, 'sin clic');
  assert.equal((e.ev.get('update') || []).length, 0, 'sin update');
  assert.ok(e.pintados.every((o) => o.destroyed), 'el montón, fuera de pantalla');
  const sv = escena();
  sv.s.__gfSalvaje = { vivo: true };
  assert.equal(SV.montarSuelo(sv.s), undefined);
  assert.equal(sv.s.__gfSoltar, undefined, 'el salvaje ya trae su suelo');
  assert.equal(sv.cuantos(sv.sock), 0);
});

test('cliente: pisar un montón lo pide al servidor (con la regla del nombre y sin ser fantasma)', async () => {
  const pedidos = [];
  const SV = cliente({ GFMascota: { api: (ruta, cuerpo) => { pedidos.push([ruta, cuerpo]); return Promise.resolve({ ok: true, datos: { ok: true, itemId: 'palo', cantidad: 1, factura: { invoiceId: 7, cantidad: 1 } } }); } } });
  const e = escena();
  e.s.STATE = { slots: [null, null], quickSlots: [null], ghostSlots: {} };
  e.s.renderAllSlots = () => {};
  SV.montarSuelo(e.s);
  e.sock.get('suelo:nuevo')[0]({ id: 'm3', itemId: 'palo', cantidad: 1, x: 500, y: 545, de: 'Ana', nivel: 1 });
  e.ev.get('update')[0](16, 16);
  assert.deepEqual(pedidos.map((p) => p[0]), ['/api/salvaje/recoger'], 'se pide al pisarlo (los pies: y + 45)');
  assert.equal(pedidos[0][1].id, 'm3');
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(e.s.STATE.slots[0].id, 'palo', 'entra en la bolsa');
  assert.equal(e.s.__gfSoltar.suelo.m3, undefined, 'y sale del suelo');
  e.ev.get('shutdown').slice().forEach((f) => f());
});
