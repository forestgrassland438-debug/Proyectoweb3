'use strict';
/* LAS SOMBRAS DEL PUEBLO EN TODOS LOS MAPAS (2026-11-28).
 * "Las sombras que tiene el mapa no las tienen los 7 mapas ni los antiguos."
 * Las proyectadas de GameScene (gf-sombras.js) ahora también en el salvaje y en
 * las trece zonas (las seis de las salidas del salvaje y los siete reinos):
 *   · cada zona pasa a gf-sombras TODOS sus árboles y lo que está de pie (lo que
 *     en el mapa lleva `sombra`), con la familia de su pariente del pueblo; lo
 *     plano (flores, vallas) no; y ya no pone la elipse lisa de antes;
 *   · el salvaje, sus árboles y la cabaña del cazador;
 *   · gf-sombras: la sombra se apaga y se enciende CON su dueño en el mismo
 *     fotograma (el recorte de lo lejano apaga cientos al andar), las de cerca
 *     del jugador primero y como mucho dos texturas nuevas por fotograma.
 *
 *   node --test tools/sombras-mapas.test.cjs
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');

const BIN = path.resolve(__dirname, '..');
const leer = (a) => fs.readFileSync(path.join(BIN, a), 'utf8');

/* ── Un Phaser de mentira para gf-sombras ─────────────────────────────── */
function lienzo() {
  const cv = { width: 0, height: 0 };
  const ctx = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => {}), set: (o, k, v) => { o[k] = v; return true; } });
  cv.getContext = () => ctx;
  return cv;
}
function modulo() {
  const ctx = { console: { log() {}, warn() {} }, Math, JSON, Object, Number, String, Array, WeakMap, Set, Map, isFinite,
    document: { createElement: lienzo },
    Phaser: { BlendModes: { MULTIPLY: 2 }, Textures: { FilterMode: { LINEAR: 1 } } } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(leer('gf-sombras.js'), ctx, { filename: 'gf-sombras.js' });
  return ctx.GFSombras;
}
function escena() {
  const mapa = new Map(), nuevas = [];
  const tm = {
    exists: (k) => mapa.has(k), get: (k) => mapa.get(k), remove: (k) => mapa.delete(k),
    addCanvas(k, cv) { const t = { key: k, getSourceImage: () => cv, setFilter() {} }; mapa.set(k, t); nuevas.push(k); return t; },
    fuente(k, w = 16, h = 32) { const img = { width: w, height: h }; mapa.set(k, { key: k, getSourceImage: () => img }); }
  };
  const events = new EventEmitter();
  const sc = { textures: tm, events, cameras: { main: { worldView: { centerX: 0, centerY: 0 } } } };
  const obj = (x, y, key) => {
    const o = { scene: sc, x, y, texture: { key }, active: true, visible: true, alpha: 1, width: 16, height: 32,
      displayWidth: 16, displayHeight: 32, originX: 0.5, originY: 1, rotation: 0, frame: { name: '__BASE' } };
    for (const m of ['setOrigin', 'setDepth', 'setBlendMode', 'setData', 'setScale', 'setRotation', 'disableInteractive', 'setTexture']) o[m] = function () { return this; };
    o.setPosition = function (a, b) { this.x = a; this.y = b; return this; };
    o.setAlpha = function (a) { this.alpha = a; return this; };
    o.setVisible = function (v) { this.visible = v; return this; };
    o.destroy = function () { this.active = false; this.scene = null; };
    return o;
  };
  sc.add = { image: (x, y, k) => obj(x, y, k) };
  return { sc, tm, obj, nuevas, tic: (n = 1) => { for (let i = 0; i < n; i++) events.emit('update', i * 16, 16); } };
}

test('gf-sombras: la sombra se apaga y se enciende CON su dueño, en el mismo fotograma', () => {
  const S = modulo(), e = escena();
  e.tm.fuente('arbol');
  const arboles = Array.from({ length: 120 }, (_, i) => e.obj(i * 50, 100, 'arbol'));
  S.montar(e.sc, { extra: arboles.map((spr) => ({ spr, largo: 0.6, alfa: 1, mece: true })), porFrame: 200 });
  e.tic();
  const st = S.estado(e.sc);
  assert.equal(st.vivas, 120, 'todas creadas (una sola textura)');
  const lejos = arboles[100];                     // fuera del repaso rotativo de este fotograma
  lejos.visible = false;                          // el recorte de lo lejano lo apaga
  e.tic();
  assert.equal(lejos.__gfSombra.spr.visible, false, 'su sombra, apagada ya');
  lejos.visible = true;
  e.tic();
  assert.equal(lejos.__gfSombra.spr.visible, true, 'y encendida ya');
  S.desmontar(e.sc);
});

test('gf-sombras: como mucho dos texturas nuevas por fotograma (hornear es lo caro)', () => {
  const S = modulo(), e = escena();
  const cosas = ['a', 'b', 'c', 'd', 'e', 'f'].map((k, i) => { e.tm.fuente(k); return e.obj(i * 40, 50, k); });
  S.montar(e.sc, { extra: cosas.map((spr) => ({ spr })), porFrame: 24 });
  e.tic();
  assert.equal(e.nuevas.length, 2, 'dos en el primer fotograma');
  assert.equal(S.estado(e.sc).vivas, 2);
  e.tic(2);
  assert.equal(S.estado(e.sc).vivas, 6, 'y el resto en los siguientes');
  // Con la textura ya hecha, muchas en un fotograma: cuesta poco.
  const mas = Array.from({ length: 20 }, (_, i) => e.obj(i, 400, 'a'));
  S.desmontar(e.sc);
  S.montar(e.sc, { extra: mas.map((spr) => ({ spr })), porFrame: 24 });
  e.tic();
  assert.equal(S.estado(e.sc).vivas, 20, 'reutilizar no cuenta para el tope');
  S.desmontar(e.sc);
});

test('gf-sombras: con cercaPrimero salen antes las de alrededor del jugador', () => {
  const S = modulo(), e = escena();
  e.tm.fuente('t');
  const lejos = e.obj(4000, 4000, 't'), cerca = e.obj(510, 490, 't');
  e.sc.player = { x: 500, y: 500 };
  S.montar(e.sc, { extra: [{ spr: lejos }, { spr: cerca }], porFrame: 1, cercaPrimero: true });
  e.tic();
  assert.ok(cerca.__gfSombra && cerca.__gfSombra.spr, 'la de al lado, la primera');
  assert.ok(!lejos.__gfSombra, 'la del otro lado del mapa, después');
  S.desmontar(e.sc);
});

/* ── Las escenas de verdad, con un GameScene de mentira ───────────────── */
function clases(GFSombras) {
  const ctx = { console: { log() {}, warn() {} }, Math, JSON, Object, Array, Number, String, Set, Map, Phaser: { Textures: { FilterMode: { NEAREST: 0 } }, Geom: {} } };
  ctx.window = ctx;
  if (GFSombras) ctx.GFSombras = GFSombras;
  vm.createContext(ctx);
  vm.runInContext('var GameScene = class { constructor() {} };', ctx);
  for (const a of ['Scenes/ZonasScenes.js', 'Scenes/ReinosScenes.js', 'Scenes/SalvajeScene.js']) vm.runInContext(leer(a), ctx, { filename: a });
  return ctx;
}
const espia = () => { const llamadas = []; return { llamadas, montar: (sc, op) => { llamadas.push(op); return {}; } }; };

test('zonas: TODOS los árboles y lo que está de pie, con la familia de su pariente del pueblo; lo plano no', () => {
  const G = espia(), C = clases(G);
  const yo = {
    _arboles: [{ spr: { n: 'roble' } }, { spr: { n: 'pino' } }],
    _objetosZona: [
      { spr: { n: 'farol' }, dePie: true, nombre: 'farol_puerto' },
      { spr: { n: 'lapida' }, dePie: true, nombre: 'lapida_cruz' },
      { spr: { n: 'casa' }, dePie: true, nombre: 'casa_azul' },
      { spr: { n: 'hortensia' }, dePie: true, nombre: 'hortensia_rosa' },
      { spr: { n: 'tulipanes' }, dePie: false, nombre: 'tulipanes' },
      { spr: { n: 'valla' }, dePie: false, nombre: 'valla' }
    ]
  };
  C.ZonaScene.prototype._montarSombras.call(yo);
  assert.equal(G.llamadas.length, 1);
  const op = G.llamadas[0];
  const por = Object.fromEntries(op.extra.map((x) => [x.spr.n, x]));
  assert.deepEqual(Object.keys(por).sort(), ['casa', 'farol', 'hortensia', 'lapida', 'pino', 'roble'], 'ni tulipanes ni vallas');
  assert.equal(por.roble.largo, 0.6); assert.equal(por.roble.mece, true);
  assert.equal(por.farol.largo, 0.8, 'un farol, como los postes del pueblo');
  assert.equal(por.lapida.largo, 0.4, 'una lápida, como las piedras');
  assert.equal(por.casa.largo, 0.5, 'una casa, como un edificio'); assert.equal(por.casa.mece, false);
  assert.equal(por.hortensia.largo, 0.48, 'una mata, como los arbustos');
  assert.equal(op.cercaPrimero, true);
  // Sin gf-sombras cargado, nada (y la escena se queda con sus elipses).
  const sin = clases(null);
  assert.doesNotThrow(() => sin.ZonaScene.prototype._montarSombras.call(yo));
});

test('zonas: con gf-sombras, los objetos de pie ya no llevan la elipse lisa (y se marcan de pie)', () => {
  for (const conSombras of [true, false]) {
    const C = clases(conSombras ? espia() : null);
    const imagenes = [];
    const img = (x, y, k, f) => { const o = { k, f }; ['setOriginFromFrame', 'setScale', 'setDepth', 'setAlpha', 'setOrigin'].forEach((m) => { o[m] = () => o; }); o.setData = () => o; imagenes.push(o); return o; };
    const yo = {
      cfg: { objetos: 'puerto_objetos', zona: 'puerto' }, _arboles: [],
      map: { getObjectLayer: () => ({ objects: [
        { name: 'farol_puerto', x: 100, y: 100, properties: [{ name: 'sombra', value: 30 }] },
        { name: 'tulipanes', x: 200, y: 100 }
      ] }) },
      textures: { exists: () => true, get: () => ({ setFilter() {}, has: () => true }) },
      add: { image: img },
      _despejado: () => false
    };
    C.ZonaScene.prototype._montarObjetos.call(yo);
    // Los extras de la zona (la casa de la bruja, un pozo, ...): los de pie llevan `sombra`.
    yo.cfg.extras = [
      { atlas: 'zn_extras', fotograma: 'casa_bruja', x: 400, y: 300, sombra: 120 },
      { atlas: 'zn_extras', fotograma: 'alfombra', x: 500, y: 300 }
    ];
    Object.assign(yo, { collisionRectangles: [], _salidas: [], _reconstruirIndiceColisiones() {} });
    C.ZonaScene.prototype._montarExtras.call(yo);
    const elipses = imagenes.filter((o) => o.k === 'zn_sombra_pie').length;
    assert.equal(elipses, conSombras ? 0 : 2, conSombras ? 'sin elipse: la proyectada' : 'sin gf-sombras, la elipse de respaldo (farol y casa)');
    // (las listas nacen en el contexto vm: se copian a este para comparar)
    assert.deepEqual(JSON.parse(JSON.stringify(yo._objetosZona.map((o) => [o.nombre, o.dePie]))),
      [['farol_puerto', true], ['tulipanes', false], ['casa_bruja', true], ['alfombra', false]]);
  }
});

test('árboles de las zonas y del salvaje: con gf-sombras, sin la elipse (si no, cada árbol tendría DOS sombras)', () => {
  for (const conSombras of [true, false]) {
    const C = clases(conSombras ? espia() : null);
    for (const [clase, claveElipse] of [['ZonaScene', 'zn_sombra_pie'], ['SalvajeScene', 'sv_sombra_arbol']]) {
      const imagenes = [];
      const img = (x, y, k) => { const o = { k }; ['setScale', 'setDepth', 'setAlpha', 'setOrigin', 'setData'].forEach((m) => { o[m] = () => o; }); imagenes.push(o); return o; };
      const yo = {
        cfg: { prefijo: 'zn_puerto_' },
        map: { getObjectLayer: (n) => (n === 'arboles' ? { objects: [{ name: 'roble', x: 100, y: 200, width: 128 }, { name: 'pino', x: 300, y: 200, width: 128 }] } : null) },
        textures: { exists: () => true },
        add: { image: img },
        _despejado: () => false,
        _texturaSombra: () => {}
      };
      C[clase].prototype._montarArboles.call(yo);
      assert.equal(yo._arboles.length, 2, clase + ': los dos árboles');
      const elipses = imagenes.filter((o) => o.k === claveElipse).length;
      assert.equal(elipses, conSombras ? 0 : 2, clase + (conSombras ? ': sin elipse, la proyectada' : ': sin gf-sombras, la elipse de respaldo'));
      assert.equal(yo._arboles.every((a) => (a.sombra === null) === conSombras), true, clase + ': el árbol guarda la que tenga (o null)');
    }
  }
});

test('salvaje: sus árboles y la cabaña del cazador', () => {
  const G = espia(), C = clases(G);
  const yo = { _arboles: [{ spr: { n: 'a1' } }, { spr: { n: 'a2' } }], _cabana: { n: 'cabana' } };
  C.SalvajeScene.prototype._montarSombras.call(yo);
  const op = G.llamadas[0];
  assert.deepEqual(op.extra.map((x) => x.spr.n), ['a1', 'a2', 'cabana']);
  assert.equal(op.extra[2].mece, false, 'la cabaña no se mece');
  assert.equal(op.extra[0].mece, true, 'los árboles sí');
});

test('las escenas montan sus sombras en create (no solo existe el método)', () => {
  const zonas = leer('Scenes/ZonasScenes.js'), salvaje = leer('Scenes/SalvajeScene.js');
  assert.match(zonas, /this\._montarExtras\(\);\s*\n\s*this\._montarSombras\(\);/, 'ZonaScene.create, tras los objetos');
  assert.match(salvaje, /GFTroncos\.ajustar\(this, this\._arboles\);\s*\n\s*this\._montarSombras\(\);/, 'SalvajeScene.create, tras los árboles');
});
