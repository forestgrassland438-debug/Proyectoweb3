'use strict';
/* (2026-11-29) LOS AJUSTES DE LA ARENA QUE PIDIÓ EL JUGADOR
 *
 *   "En las batallas la regeneración de vida debe comenzar a los 5 segundos
 *    cuando no te ataquen ni debas atacar, pero mientras me mueva y no pase
 *    nada, normal: los 5 segundos deben correr y no se me deben mostrar. Los
 *    enemigos bots y yo debemos tener 50 % menos del ataque y debe de haber un
 *    buffer de ataque de mascota: que si recojo más de esos buffers me dé más
 *    fuerza de ataque. Los enemigos no deben moverse rápido ni yo tampoco: debe
 *    ser cómodo. La cámara de batallas está muy tiesa y no es suave. La zona de
 *    batalla no se cierra correctamente por completo."
 *
 *   node --test tools/batalla-ajustes.test.cjs
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const BIN = path.join(__dirname, '..');
const M = require(path.join(BIN, 'gf-brawl-motor.js'));
const R = M.REGLAS;

function azar(semilla) { let s = semilla >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function partida(op) {
  let t = 1000000;
  const eventos = [];
  const P = M.crearPartida(Object.assign({
    id: 'p', modo: 'pvp', arena: 'pradera', ahora: () => t, azar: azar((op && op.semilla) || 5),
    enviar: (l, ev, d) => eventos.push([l.id, ev, d]),
    alTerminar: (Pf, r) => { P.__fin = r; }
  }, op || {}));
  return {
    P, eventos,
    avanzar(ms) { const fin = t + ms; while (t < fin) { t += 50; M.paso(P); } },
    get t() { return t; },
    de: (id, ev) => eventos.filter((e) => e[0] === id && e[1] === ev)
  };
}
const humano = (n, extra) => Object.assign({ clave: 'h' + n, humano: true, playerName: 'H' + n, petName: 'Dog' + n,
  especie: 'perro', nivel: 5, maxHp: 140, ataque: 20, salud: 1 }, extra || {});
// Un campo vacío: el luchador 1 sale en la 1.ª aparición y el 2 en la 4.ª.
const VACIA = { nombre: 'Vacía', ancho: 14, alto: 7, celda: 32, filas: Array(7).fill('.'.repeat(14)),
  apariciones: [[2, 3], [2, 1], [2, 5], [11, 3], [11, 1], [11, 5]] };

/** `a` le pega UN ladrido a `b` (a 80 px, en horizontal). Devuelve cuánto le quitó y cuándo. */
function unLadrido(J, a, b) {
  a.x = b.x - 80; a.y = b.y; a.px = a.x; a.py = a.y;
  a.ultimoDisparo = 0; a.municion = R.MUNICION; a.disparosSegundo = 0;
  const hp0 = b.hp;
  assert.equal(M.disparar(J.P, a.id, { a: 0 }), true, 'el ladrido sale');
  for (let i = 0; i < 30 && b.hp === hp0; i++) J.avanzar(50);
  assert.ok(b.hp < hp0, 'el ladrido llega');
  return { dano: hp0 - b.hp, t: J.t, hp: b.hp };
}

/** `b` anda de un lado a otro (sin pelear) durante `ms`. */
function pasear(J, b, ms) {
  const fin = J.t + ms;
  let dir = 1, n = 0;
  while (J.t < fin) {
    if (++n % 16 === 0) dir = -dir;
    M.entrada(J.P, b.id, { s: (b.seq || 0) + 1, x: b.x + dir * 3.5, y: b.y, c: b.correccion });
    J.avanzar(50);
  }
}

// ═══════════════════════════════════════════════════════════════ LA CURA
test('la vida empieza a volver a los 5 s sin pelear, y andar no reinicia la espera', () => {
  assert.equal(R.REGEN_ESPERA_MS, 5000, 'la espera es de 5 s');
  const J = partida({ arena: VACIA, luchadores: [humano(1), humano(2)] });
  J.avanzar(R.CUENTA_MS + 100);
  const a = J.P.porId[1], b = J.P.porId[2];
  const g = unLadrido(J, a, b);
  pasear(J, b, 4800 - (J.t - g.t));
  assert.equal(b.hp, g.hp, 'a los 4,8 s, andando todo el rato: todavía nada');
  pasear(J, b, 800);
  assert.ok(b.hp > g.hp, 'a los 5,6 s, andando: ya se cura (' + g.hp + ' → ' + b.hp + ')');
});

test('atacar también reinicia la espera de la cura', () => {
  const J = partida({ arena: VACIA, luchadores: [humano(1), humano(2)] });
  J.avanzar(R.CUENTA_MS + 100);
  const a = J.P.porId[1], b = J.P.porId[2];
  const g = unLadrido(J, a, b);
  a.x = 40; a.px = 40;                                        // a se va lejos: ya no le pega
  J.avanzar(3000 - (J.t - g.t));
  b.ultimoDisparo = 0; b.disparosSegundo = 0;
  assert.equal(M.disparar(J.P, 2, { a: -Math.PI / 2 }), true, 'b ladra (al aire)');
  const tAtaque = J.t;
  J.avanzar(4800);
  assert.equal(b.hp, g.hp, '4,8 s después de ladrar: nada');
  J.avanzar(tAtaque + 5600 - J.t);
  assert.ok(b.hp > g.hp, '5,6 s después de ladrar: se cura');
});

// ═══════════════════════════════════════════════════════════════ EL DAÑO
test('el ataque es la mitad que antes (a todos: a ti y a los bots)', () => {
  assert.equal(R.ESCALA_DANO, 6, 'la escala del daño baja de 12 a 6');
  const J = partida({ arena: VACIA, luchadores: [humano(1), humano(2)] });
  J.avanzar(R.CUENTA_MS + 100);
  const g = unLadrido(J, J.P.porId[1], J.P.porId[2]);
  // Ataque 20 × 12 × 1 (el ladrido) eran 240 de vida: ahora, 120.
  assert.equal(g.dano, 120);
});

// ═══════════════════════════════════════════════════════════════ LA VELOCIDAD
test('se anda más despacio (85 px/s el perro, y cada especie en proporción)', () => {
  assert.equal(R.VEL, 85);
  const J = partida({ arena: VACIA, luchadores: [humano(1), humano(2, { especie: 'cocodrilo' })] });
  assert.equal(J.P.porId[1].velBase, 85);
  assert.equal(J.P.porId[2].velBase, 85 * M.ESPECIES.cocodrilo.vel);
  J.avanzar(R.CUENTA_MS + 100);
  // Pidiendo correr el doble de lo que se puede, durante 2 s.
  const a = J.P.porId[1];
  const x0 = a.x;
  for (let i = 0; i < 40; i++) { M.entrada(J.P, 1, { s: i + 1, x: a.x + 10, y: a.y, c: a.correccion }); J.avanzar(50); }
  const andado = a.x - x0;
  assert.ok(andado > 150 && andado <= 206, 'en 2 s anda ' + Math.round(andado) + ' px (antes, hasta 242)');
});

// ═══════════════════════════════════════════════════════════════ EL GAS
test('el gas cierra la arena POR COMPLETO y la partida acaba antes de la hora', () => {
  const J = partida({ luchadores: [humano(1), humano(2)] });
  const jg = J.P.R.juego;
  const cx = (jg.x0 + jg.x1) / 2, cy = (jg.y0 + jg.y1) / 2;
  const corto = Math.min(jg.x1 - jg.x0, jg.y1 - jg.y0);
  assert.ok(J.P.gas.max >= corto / 2, 'llega hasta el centro: ' + J.P.gas.max + ' px de ' + corto / 2);
  const ini = J.de(1, 'brawl:inicio')[0][2];
  assert.equal(ini.gas.max, J.P.gas.max, 'y el cliente lo sabe');
  const cierre = R.GAS_INICIO_MS + J.P.gas.max / R.GAS_VEL * 1000;
  assert.equal(ini.gas.cierreMs, Math.round(cierre), 'y sabe cuándo lo cubre todo');
  assert.ok(cierre <= R.DURACION_MAX_MS - 45000, 'lo cubre todo a los ' + Math.round(cierre / 1000) + ' s, bastante antes del final');
  J.avanzar(R.CUENTA_MS);
  // Los dos, quietos en el centro (sin pelear): lo último que cubre el gas.
  const ponerEnMedio = () => [1, 2].forEach((id, i) => {
    const l = J.P.porId[id];
    if (!l.vivo) return;
    l.x = cx + (i ? 30 : -30); l.y = cy; l.px = l.x; l.py = l.y;
  });
  let ultimoSano = 0;
  while (J.P.fase !== 'fin' && J.t - J.P.tCombate < R.DURACION_MAX_MS + 1000) {
    ponerEnMedio();
    J.avanzar(500);
    if (J.P.porId[1].hp === J.P.porId[1].maxHp) ultimoSano = J.t - J.P.tCombate;
  }
  assert.equal(J.P.fase, 'fin');
  assert.equal(J.P.__fin.motivo, 'ko', 'acaba porque el gas los tumba, no por tiempo');
  assert.ok(J.P.__fin.duracionMs < cierre + 15000, 'acaba a los ' + Math.round(J.P.__fin.duracionMs / 1000) + ' s');
  assert.ok(ultimoSano >= cierre - 30000, 'en el centro se aguanta hasta casi el cierre (sano hasta ' + Math.round(ultimoSano / 1000) + ' s)');
  assert.equal(J.P.gas.estado, 2);
  assert.ok(M.enGas(J.P, cx, cy), 'al final, también el centro es gas');
});

test('cuando el gas lo cubre todo, los bots dejan de huir al centro y siguen peleando', () => {
  const vacia = { ancho: 30, alto: 22, celda: 32, filas: Array(22).fill('.'.repeat(30)),
    apariciones: [[13, 10], [2, 2], [2, 19], [16, 10], [27, 2], [27, 19]] };
  const J = partida({ arena: vacia, luchadores: [humano(1, { maxHp: 100000 }),
    { clave: 'b2', humano: false, especie: 'perro', nivel: 5, maxHp: 100000, ataque: 20, astucia: 0.8 }] });
  J.avanzar(R.CUENTA_MS + 100);
  // Se adelanta el reloj al cierre completo.
  J.P.tCombate -= Math.ceil(R.GAS_INICIO_MS + J.P.gas.max / R.GAS_VEL * 1000) + 1000;
  const h = J.P.porId[1], b = J.P.porId[2];
  let huyendo = 0;
  for (let i = 0; i < 80; i++) {
    h.x = b.x + 90; h.y = b.y; h.px = h.x; h.py = h.y;
    J.avanzar(50);
    if (b.ia.modo === 'gas') huyendo++;
  }
  // (Disparar dispara siempre; lo que cambia es adónde anda: huir del gas ya no lleva a ningún sitio.)
  assert.equal(huyendo, 0, 'no se queda en modo "huir del gas" (' + huyendo + ' de 80 pasos)');
  const tiros = J.de(1, 'brawl:balas').filter((e) => e[2].o === 2).length;
  assert.equal(J.P.gas.estado, 2);
  assert.ok(M.enGas(J.P, b.x, b.y), 'el bot está en el gas (no queda sitio libre)');
  assert.ok(tiros > 0 || h.recibido > 0, 'y aun así ataca al que tiene delante');
});

// ═══════════════════════════════════════════════════════════════ LA FUERZA
test('la poción de fuerza: +15 % de ataque cada una, se acumulan hasta 5', () => {
  assert.equal(R.FUERZA_MULT, 0.15);
  assert.equal(R.FUERZA_MAX, 5);
  const J = partida({ arena: VACIA, luchadores: [humano(1), humano(2)] });
  J.avanzar(R.CUENTA_MS + 100);
  const a = J.P.porId[1], b = J.P.porId[2];
  assert.equal(a.fuerza, 0);
  for (let i = 0; i < 2; i++) {
    J.P.objetos.push({ id: 900 + i, x: a.x, y: a.y, tipo: 'fuerza' });
    J.avanzar(100);
  }
  assert.equal(a.fuerza, 2, 'dos pociones, dos cargas');
  const avisos = J.de(2, 'brawl:recoger').filter((e) => e[2].tipo === 'fuerza');
  assert.equal(avisos.length, 2, 'los demás también se enteran (para verlo)');
  assert.deepEqual([avisos[1][2].por, avisos[1][2].fz], [1, 2]);
  // Ataque 20 × 6 × (1 + 2 × 0,15) = 156.
  assert.equal(unLadrido(J, a, b).dano, 156);
  // Con un hueso además (+10 %): 20 × 6 × 1,1 × 1,3 = 171,6.
  b.hp = b.maxHp;
  J.P.objetos.push({ id: 950, x: a.x, y: a.y, tipo: 'hueso' });
  J.avanzar(100);
  assert.equal(a.potencia, 1);
  assert.equal(unLadrido(J, a, b).dano, 172);
  // Al tope, la poción se queda en el suelo para otro.
  a.fuerza = R.FUERZA_MAX;
  J.P.objetos.push({ id: 960, x: a.x, y: a.y, tipo: 'fuerza' });
  J.avanzar(200);
  assert.equal(a.fuerza, R.FUERZA_MAX);
  assert.ok(J.P.objetos.some((o) => o.id === 960), 'sigue en el suelo');
  // Al volver a mitad de partida se sabe cuántas lleva cada uno, y cuánto da cada una.
  assert.equal(M.resincronizar(J.P, 2), true);
  const ini = J.de(2, 'brawl:inicio').pop()[2];
  assert.equal(ini.luchadores.find((l) => l.id === 1).fuerza, R.FUERZA_MAX);
  assert.equal(ini.reglas.fuerzaMult, 0.15);
  assert.equal(ini.reglas.fuerzaMax, 5);
});

test('las pociones de fuerza aparecen solas por el campo (en sitio libre y sin gas)', () => {
  const J = partida({ luchadores: [humano(1), humano(2)] });
  const jg = J.P.R.juego;
  const cx = (jg.x0 + jg.x1) / 2, cy = (jg.y0 + jg.y1) / 2;
  const quietos = () => [1, 2].forEach((id, i) => {
    const l = J.P.porId[id]; l.x = cx + (i ? 200 : -200); l.y = cy; l.px = l.x; l.py = l.y;
  });
  J.avanzar(R.CUENTA_MS);
  quietos();
  J.avanzar(R.FUERZA_PRIMERA_MS - 200);
  assert.equal(J.P.objetos.filter((o) => o.tipo === 'fuerza').length, 0, 'antes de su hora, ninguna');
  J.avanzar(400);
  let fuerzas = J.P.objetos.filter((o) => o.tipo === 'fuerza');
  assert.equal(fuerzas.length, 1, 'a su hora, la primera');
  assert.ok(J.de(1, 'brawl:objeto').some((e) => e[2].tipo === 'fuerza') && J.de(2, 'brawl:objeto').some((e) => e[2].tipo === 'fuerza'),
    'y la ven todos');
  let maxEnSuelo = 0;
  const vistas = new Map();
  const mirar = () => {
    J.P.objetos.filter((o) => o.tipo === 'fuerza').forEach((o) => {
      if (!vistas.has(o.id)) vistas.set(o.id, { o, gas: M.enGas(J.P, o.x, o.y), enCombate: J.t - J.P.tCombate });
    });
  };
  // Sin que nadie las coja: van saliendo, pero nunca más de FUERZA_EN_SUELO a la vez.
  for (let s = 0; s < 40; s++) {
    quietos();
    J.avanzar(1000);
    mirar();
    maxEnSuelo = Math.max(maxEnSuelo, J.P.objetos.filter((o) => o.tipo === 'fuerza').length);
  }
  assert.ok(vistas.size >= 2, 'van saliendo más (' + vistas.size + ')');
  assert.ok(maxEnSuelo <= R.FUERZA_EN_SUELO, 'como mucho ' + R.FUERZA_EN_SUELO + ' a la vez en el suelo (' + maxEnSuelo + ')');
  // Si alguien se las lleva, siguen saliendo, también con el gas ya entrando (y nunca dentro de él).
  for (let s = 0; s < 60; s++) {
    quietos();
    J.P.objetos = J.P.objetos.filter((o) => o.tipo !== 'fuerza');
    J.avanzar(1000);
    mirar();
  }
  const conGas = [...vistas.values()].filter((v) => v.enCombate > R.GAS_INICIO_MS + 3000);
  assert.ok(conGas.length >= 2, 'con el gas entrando también salen (' + conGas.length + ')');
  vistas.forEach(({ o, gas }) => {
    assert.ok(!M.bloqueaPaso(M.celdaDePunto(J.P.R, o.x, o.y)), 'en una casilla que se pisa');
    assert.ok(o.x > jg.x0 && o.x < jg.x1 && o.y > jg.y0 && o.y < jg.y1, 'dentro del campo');
    assert.ok(!gas, 'y no dentro del gas al salir');
  });
});

// ═══════════════════════════════════════════════════════════════ EL CLIENTE
function escena(extra) {
  const ahora = 1000;
  const window = { GFBrawlMotor: M };
  const ctx = { window, Phaser: { Scene: class {}, BlendModes: { ADD: 1 } }, document: { hidden: false },
    performance: { now: () => ahora }, console, Math, Number, Map, Set };
  vm.runInNewContext(fs.readFileSync(path.join(BIN, 'Scenes', 'BattleScene.js'), 'utf8'), ctx);
  const b = new window.BattleScene();
  return Object.assign(b, extra || {});
}

function camaraDePrueba() {
  const cam = { width: 760, height: 420, cx: 0, cy: 0, centerOn(x, y) { this.cx = x; this.cy = y; } };
  const yo = { id: 1, yo: true, vivo: true, x: 600, y: 500 };
  const b = escena({
    cameras: { main: cam }, vistas: new Map([[1, yo]]), yoId: 1, matchId: 'm', R: { anchoPx: 1344, altoPx: 1088 },
    _zoom: 1, apunte: { ang: 0, mostrar: false, raton: false }, _tactil: true, _reducedMotion: false,
    _camaraAnticipo: { x: 0, y: 0 }, _camaraRetroceso: { x: 0, y: 0 }, _camaraCentro: null
  });
  return { b, cam, yo };
}

test('la cámara es suave: un tirón de 40 px no la mueve de golpe y luego se asienta', () => {
  const { b, cam, yo } = camaraDePrueba();
  const dt = 1 / 60;
  for (let i = 0; i < 90; i++) b._camara(dt);
  const x0 = cam.cx;
  yo.x += 40;                                  // una corrección del servidor
  b._camara(dt);
  assert.ok(cam.cx - x0 <= 4.5, 'el primer fotograma se mueve ' + (cam.cx - x0).toFixed(2) + ' px de 40 (antes 8)');
  for (let i = 0; i < 90; i++) b._camara(dt);
  assert.ok(Math.abs(cam.cx - yo.x) < 1, 'y en 1,5 s está otra vez centrada');
});

test('la cámara mira hacia donde andas, y al pararte vuelve sin saltos', () => {
  const { b, cam, yo } = camaraDePrueba();
  const dt = 1 / 60;
  for (let i = 0; i < 30; i++) b._camara(dt);
  for (let i = 0; i < 90; i++) { yo.x += 85 * dt; b._camara(dt); }
  const adelanto = cam.cx - yo.x;
  assert.ok(adelanto >= 5 && adelanto <= 30, 'andando a la derecha va ' + adelanto.toFixed(1) + ' px por delante (antes, por detrás)');
  let peor = 0, antes = cam.cx;
  for (let i = 0; i < 60; i++) { b._camara(dt); peor = Math.max(peor, Math.abs(cam.cx - antes)); antes = cam.cx; }
  assert.ok(peor <= 2.5, 'al pararse vuelve poco a poco (paso máximo ' + peor.toFixed(2) + ' px)');
  for (let i = 0; i < 120; i++) b._camara(dt);
  assert.ok(Math.abs(cam.cx - yo.x) < 1, 'y acaba centrada');
});

test('con "reducir movimiento" la cámara no se adelanta', () => {
  const { b, cam, yo } = camaraDePrueba();
  b._reducedMotion = true;
  const dt = 1 / 60;
  for (let i = 0; i < 240; i++) { yo.x += 85 * dt; b._camara(dt); }
  assert.ok(cam.cx <= yo.x + 0.5, 'no va por delante');
});

test('el gas cerrado del todo se dibuja entero (sin bandas montadas ni medidas negativas)', () => {
  const banda = () => ({ x: 0, y: 0, w: 0, h: 0, setVisible() { return this; }, setAlpha() { return this; },
    setPosition(x, y) { this.x = x; this.y = y; return this; }, setSize(w, h) { this.w = w; this.h = h; return this; } });
  const rects = [];
  const b = escena({
    R: { anchoPx: 1344, altoPx: 1088 }, _reducedMotion: true, _gasAlfa: 1, _gasPintado: -1,
    gasBandas: [banda(), banda(), banda(), banda()],
    gGas: { clear() {}, fillStyle() {}, fillRect(x, y, w, h) { rects.push([x, y, w, h]); } }
  });
  // El campo: 960×704 dentro de un marco de 192 px. Lado corto: 704 → se cierra a los 352.
  b.gas = { d: 353, dObj: 353, estado: 2, max: 353, x0: 192, y0: 192, x1: 1152, y1: 896 };
  b._pintarGas(0, 1 / 60);
  const [b0, b1] = b.gasBandas;
  assert.equal(b0.y, 0);
  assert.equal(b1.y, b0.h, 'la de abajo empieza donde acaba la de arriba (no se montan)');
  assert.equal(b0.h + b1.h, 1088, 'y entre las dos cubren todo el alto');
  assert.ok(rects.every(([, , w, h]) => w >= 0 && h >= 0), 'ningún rectángulo con medidas negativas');
});

test('con el gas cerrado del todo, el aviso y la pastilla lo dicen', () => {
  const clase = () => ({ toggle() {}, add() {}, remove() {} });
  const el = {
    fuera: { classList: clase() }, fueraTxt: { textContent: '' }, flecha: { style: {} },
    relojTxt: { textContent: '', classList: clase() }, gas: { classList: clase() }, gasTxt: { textContent: '' }
  };
  const b = escena({
    el, _hud: {}, estado: 'combate', R: { anchoPx: 1344, altoPx: 1088 }, tCombateLocal: 1000 - 140000,
    _avisosGas: { previo: true, empieza: true }, ui: { classList: clase() }
  });
  b.gas = { d: 353, dObj: 353, estado: 2, max: 353, vel: 3.6, inicioMs: 30000, maxMs: 210000, cierreMs: 128000,
    x0: 192, y0: 192, x1: 1152, y1: 896 };
  b._avisoGas({ x: 672, y: 544, vivo: true }, 1000);
  assert.match(el.fueraTxt.textContent, /no safe zone/i);
  b._pintarReloj(1000);
  assert.match(el.gasTxt.textContent, /no safe zone/i);
  assert.equal(el.relojTxt.textContent, '0:00', 'el reloj cuenta hasta que el gas lo cubre todo');
});

test('recoger fuerza (o un hueso) se ve en el HUD como el ataque total', () => {
  const avisos = [];
  const yo = { id: 1, yo: true, vivo: true, x: 300, y: 300, datos: {}, potencia: 1, fuerza: 0 };
  const otro = { id: 2, yo: false, vivo: true, x: 500, y: 300, datos: {}, potencia: 0, fuerza: 0 };
  const b = escena({
    vistas: new Map([[1, yo], [2, otro]]), yoId: 1, objetosVista: new Map(),
    el: { ataque: { textContent: '+0%' }, huesos: { textContent: '1' } },
    reglasArena: { huesoMult: 0.1, fuerzaMult: 0.15, fuerzaMax: 5 },
    aviso: (t) => avisos.push(t), _sonar() {}, _numero() {}, _pieza() {}
  });
  b._recoger({ id: 7, por: 1, tipo: 'fuerza', fz: 2, potencia: 1, hp: 100, maxHp: 1540 });
  assert.equal(yo.fuerza, 2);
  assert.equal(b.el.ataque.textContent, '+43%', '1,1 × 1,3 = +43 %');
  assert.ok(avisos.some((t) => /ATTACK/.test(t)), 'y un aviso: ' + avisos.join(' | '));
  b._recoger({ id: 8, por: 1, tipo: 'hueso', potencia: 2, hp: 100, maxHp: 1680 });
  assert.equal(b.el.ataque.textContent, '+56%', '1,2 × 1,3 = +56 %');
  b._recoger({ id: 9, por: 2, tipo: 'fuerza', fz: 1, potencia: 0 });
  assert.equal(otro.fuerza, 1, 'la del rival también se apunta (para verla)');
  assert.equal(b.el.ataque.textContent, '+56%', 'y no toca tu HUD');
});

test('la poción de fuerza tiene su dibujo en el atlas, su icono y su casilla en el HUD', () => {
  const atlas = JSON.parse(fs.readFileSync(path.join(BIN, 'Game', 'MAPAS', 'arena', 'objetos.json'), 'utf8'));
  assert.ok(atlas.frames.fuerza, 'objetos.json lleva "fuerza" (python tools/generar-arenas.py --sin-suelo)');
  const b = escena();
  assert.equal(b.constructor.OBJETOS.fuerza.foto, 'fuerza');
  assert.ok(fs.existsSync(path.join(BIN, 'Game', 'Source', 'arena', 'fuerza.png')), 'Game/Source/arena/fuerza.png');
  const html = fs.readFileSync(path.join(BIN, 'index.html'), 'utf8');
  assert.match(html, /id="bzYoAtaque"/);
  assert.match(html, /arena\/fuerza\.png/);
});
