'use strict';
/* LO QUE HACEN LOS DEMÁS, VISTO DESDE AQUÍ (2026-11-29)
 *
 *   "Si otro personaje está usando el arco y dispara una flecha yo veo la
 *    flecha pero no le vi el arco."
 *   "Cuando un personaje de un usuario come algo no puedo ver qué come desde
 *    el mío."
 *
 * - Servidor (server2.js, el código REAL sacado por anclas): 'jugador:come'
 *   solo reparte a la sala lo que se puede consumir, con freno, y cuenta como
 *   actividad para el reposo. Se salta si no encuentra el servidor (SERVIDOR=ruta;
 *   DATOS=carpeta con consumables.json, gf-crop-catalog.js y gf-items-v2.js).
 * - gf-comer.js con un Phaser de mentira: la comida sale en la boca, se come a
 *   mordiscos por el lado de la boca, lo de otro se pinta sobre SU personaje y
 *   lo despierta del reposo.
 * - gf-espada.js / gf-mobs-red.js: el arco (y la espada) de otro se ve aunque
 *   tú no tengas ese arma.
 *
 *   node --test tools/comer-remoto.test.cjs
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const BIN = path.join(__dirname, '..');
const SERVIDOR = process.env.SERVIDOR || 'C:/Users/pc/Desktop/server2.js';
const DATOS = process.env.DATOS || path.dirname(SERVIDOR);
const HAY_SERVIDOR = fs.existsSync(SERVIDOR) && fs.existsSync(path.join(DATOS, 'consumables.json'));
const TXT = HAY_SERVIDOR ? fs.readFileSync(SERVIDOR, 'utf8').replace(/\r\n/g, '\n') : '';

function tramo(desde, hasta) {
  const i = TXT.indexOf(desde);
  const j = TXT.indexOf(hasta, i + 1);
  assert.ok(i > 0 && j > i, 'no encuentro el tramo "' + desde.slice(0, 40) + '" en ' + SERVIDOR);
  return TXT.slice(i, j);
}

// ───────────────────────────────────────────────────────── EL SERVIDOR
function servidor() {
  let reloj = 1e12;
  const ctx = {
    console: { log() {}, warn() {}, error() {} },
    Date: { now: () => reloj },
    require: (p) => {
      if (p === './consumables.json') return JSON.parse(fs.readFileSync(path.join(DATOS, 'consumables.json'), 'utf8'));
      throw new Error('require inesperado: ' + p);
    },
    GF_CROP_CATALOG: require(path.join(DATOS, 'gf-items-v2.js')).fusionar(require(path.join(DATOS, 'gf-crop-catalog.js'))),
    rooms: { 'game#1': { A: { id: 'A', x: 10, y: 10, ultimoPaso: 5 }, B: { id: 'B' } }, 'mina#1': { C: { id: 'C' } } }
  };
  vm.createContext(ctx);
  vm.runInContext([
    tramo('let _gfComibles = null;', '/** Freno antispam'),
    tramo('function frenado(socket, clave, ms) {', '\n}\n') + '\n}',
    'this.gfEsComible = gfEsComible;',
    'this.montar = function (socket) {',
    tramo("  socket.on('jugador:come'", '\n  });\n') + '\n  });',
    '};'
  ].join('\n'), ctx);
  const enviados = [];
  const socket = (id, room) => {
    const s = {
      id, playerData: room ? { room } : null, h: {},
      on(ev, fn) { this.h[ev] = fn; },
      to(sala) { return { emit: (ev, d) => enviados.push({ sala, ev, d: JSON.parse(JSON.stringify(d)) }) }; }
    };
    ctx.montar(s);
    return s;
  };
  return { ctx, enviados, socket, avanzar: (ms) => { reloj += ms; }, ahora: () => reloj };
}

test('servidor: solo cuenta como comible lo que de verdad se consume', { skip: !HAY_SERVIDOR && 'sin server2.js' }, () => {
  const { ctx } = servidor();
  for (const si of ['zanahoria_buena', 'pan_hogaza', 'torta_boda', 'balde_con_agua', 'balde_leche', 'pes1', 'pocion_vida', 'pocion_antidoto']) {
    assert.equal(ctx.gfEsComible(si), true, si + ' se puede comer');
  }
  for (const no of ['arco', 'arco_largo', 'madera_pinos', 'Semillax', '', '__proto__', 'constructor', 'pan_hogaza'.repeat(6), null, 42]) {
    assert.equal(ctx.gfEsComible(no), false, String(no) + ' no se come');
  }
});

test('servidor: lo reparte a la SALA de quien come, con freno y sin dejar mentir en la cantidad', { skip: !HAY_SERVIDOR && 'sin server2.js' }, () => {
  const S = servidor();
  const a = S.socket('A', 'game#1');
  a.h['jugador:come']({ item: 'pan_hogaza', n: 2 });
  assert.deepEqual(S.enviados, [{ sala: 'game#1', ev: 'jugador:come', d: { id: 'A', item: 'pan_hogaza', n: 2 } }]);
  assert.equal(S.ctx.rooms['game#1'].A.ultimoPaso, S.ahora(), 'comer cuenta como actividad (reposo)');
  // Enseguida otra vez: frenado.
  a.h['jugador:come']({ item: 'pan_hogaza', n: 1 });
  assert.equal(S.enviados.length, 1, 'freno de 600 ms');
  S.avanzar(700);
  a.h['jugador:come']({ item: 'balde_leche', n: 1000 });
  S.avanzar(700);
  a.h['jugador:come']({ item: 'pes1', n: -3 });
  S.avanzar(700);
  a.h['jugador:come']({ item: 'pes1', n: 'muchos', id: 'B' });
  assert.deepEqual(S.enviados.slice(1).map((e) => [e.d.id, e.d.item, e.d.n]), [['A', 'balde_leche', 99], ['A', 'pes1', 1], ['A', 'pes1', 1]],
    'la cantidad se recorta a 1..99 y el id lo pone el servidor');
});

test('servidor: no reparte lo que no se come ni a quien no está en una sala', { skip: !HAY_SERVIDOR && 'sin server2.js' }, () => {
  const S = servidor();
  const a = S.socket('A', 'game#1');
  a.h['jugador:come']({ item: 'arco_largo', n: 1 });
  S.avanzar(700); a.h['jugador:come']({ item: '<img src=x>', n: 1 });
  S.avanzar(700); a.h['jugador:come'](null);
  S.avanzar(700); S.socket('Z', null).h['jugador:come']({ item: 'pan_hogaza' });
  S.avanzar(700); S.socket('Q', 'game#1').h['jugador:come']({ item: 'pan_hogaza' });   // no está en rooms
  assert.deepEqual(S.enviados, []);
  assert.equal(S.ctx.rooms['game#1'].A.ultimoPaso, 5, 'lo rechazado no cuenta como actividad');
});

// ───────────────────────────────────────────────────────── UN PHASER DE MENTIRA
function lienzo() {
  const c = { fillStyle: '', strokeStyle: '', lineWidth: 1 };
  ['fillRect', 'beginPath', 'moveTo', 'lineTo', 'closePath', 'fill', 'arc', 'stroke'].forEach((m) => { c[m] = () => {}; });
  c.createRadialGradient = () => ({ addColorStop() {} });
  return c;
}

function escenaFalsa(clave) {
  const texturas = new Map();            // clave -> { width, height }
  const cargadas = [];
  const esperasCarga = {};
  const objetos = [];
  const tweens = [];
  const retrasos = [];
  const oyentes = {};
  function objeto(tipo, extra) {
    const o = Object.assign({ tipo, scene: true, active: true, visible: true, x: 0, y: 0, scaleX: 1, scaleY: 1, alpha: 1,
      rotation: 0, depth: 0, crop: null, once() {} }, extra);
    const fijar = (k) => function (v) { o[k] = v; return o; };
    o.setOrigin = () => o; o.setDepth = fijar('depth'); o.setRotation = fijar('rotation'); o.setAlpha = fijar('alpha');
    o.setVisible = fijar('visible'); o.setTint = () => o; o.setBlendMode = () => o; o.setStrokeStyle = () => o; o.setColor = () => o;
    o.setScale = (sx, sy) => { o.scaleX = sx; o.scaleY = sy === undefined ? sx : sy; return o; };
    o.setPosition = (x, y) => { o.x = x; o.y = y; return o; };
    o.setCrop = (x, y, w, h) => { o.crop = { x, y, w, h }; return o; };
    o.destroy = () => { o.scene = null; o.active = false; };
    Object.defineProperty(o, 'scale', { get: () => o.scaleX, set: (v) => { o.scaleX = o.scaleY = v; } });
    objetos.push(o);
    return o;
  }
  const scene = {
    sys: { isActive: () => true, settings: { key: clave || 'GameScene' } },
    textures: {
      exists: (k) => texturas.has(k),
      getFrame: (k) => texturas.get(k) || { width: 16, height: 16 },
      getPixel: () => ({ red: 201, green: 138, blue: 69, alpha: 255 }),
      createCanvas: (k, w, h) => { texturas.set(k, { width: w, height: h }); return { getContext: lienzo, refresh() {} }; }
    },
    load: {
      image: (k, src) => cargadas.push({ k, src }),
      start() {},
      once: (ev, fn) => { (esperasCarga[ev] = esperasCarga[ev] || []).push(fn); },
      on() {}, off() {}
    },
    add: {
      image: (x, y, k) => objeto('image', { x, y, k, frame: texturas.get(k) || { width: 16, height: 16 } }),
      rectangle: (x, y, w, h, color) => objeto('rect', { x, y, w, h, color }),
      text: (x, y, texto) => objeto('text', { x, y, texto }),
      circle: (x, y, r) => objeto('circle', { x, y, r })
    },
    tweens: {
      add: (cfg) => { tweens.push(cfg); return { stop() {}, remove() {} }; },
      addCounter: (cfg) => { tweens.push(cfg); return { stop() {}, remove() {} }; },
      killTweensOf() {}
    },
    time: { now: 0, delayedCall: (ms, fn) => retrasos.push({ ms, fn }) },
    events: {
      on: (ev, fn) => { (oyentes[ev] = oyentes[ev] || []).push(fn); },
      once: (ev, fn) => { (oyentes[ev] = oyentes[ev] || []).push(fn); },
      off: (ev, fn) => { oyentes[ev] = (oyentes[ev] || []).filter((f) => f !== fn); },
      emit: (ev) => (oyentes[ev] || []).slice().forEach((f) => f())
    }
  };
  return {
    scene, objetos, cargadas, tweens, retrasos, oyentes,
    /** Llega el dibujo `k` que se pidió (como hace el cargador de Phaser). */
    llega(k, w, h) {
      texturas.set(k, { width: w || 32, height: h || 24 });
      const l = esperasCarga['filecomplete-image-' + k] || [];
      delete esperasCarga['filecomplete-image-' + k];
      l.forEach((fn) => fn(k));
    },
    ponerTextura(k, w, h) { texturas.set(k, { width: w || 16, height: h || 16 }); },
    paso() { (oyentes.postupdate || []).slice().forEach((f) => f()); },
    deClave: (k) => objetos.filter((o) => o.k === k)
  };
}

function personaje(x, y) {
  return { x, y, displayHeight: 96, displayWidth: 64, originY: 0.5, depth: y + 48, visible: true, active: true, scene: true };
}

function contextoCliente(extra) {
  let reloj = 5000;
  const enviados = [], oyentesSocket = {}, despertados = [];
  const socket = {
    connected: true, id: 'yo',
    on(ev, fn) { (oyentesSocket[ev] = oyentesSocket[ev] || []).push(fn); },
    off(ev, fn) { oyentesSocket[ev] = (oyentesSocket[ev] || []).filter((f) => f !== fn); },
    emit(ev, d) { enviados.push([ev, d]); }
  };
  const ctx = Object.assign({
    console: { log() {}, warn() {}, error() {} },
    Date: { now: () => reloj },
    Math, JSON, Object, Array, Number, String, Set, Map, parseInt, isFinite,
    setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    matchMedia: () => ({ matches: false }),
    globalSocket: socket,
    GFReposo: { visible: (p) => !p._afk, despertar: (p) => { p._afk = false; despertados.push(p); } }
  }, extra || {});
  vm.createContext(ctx);
  vm.runInContext('this.window = this;', ctx);
  return {
    ctx, enviados, despertados, socket, oyentesSocket,
    avanzar: (ms) => { reloj += ms; },
    cargar: (archivo) => vm.runInContext(fs.readFileSync(path.join(BIN, archivo), 'utf8'), ctx, { filename: archivo }),
    aviso: (d) => (oyentesSocket['jugador:come'] || []).forEach((f) => f(d))
  };
}

// Los tiempos de gf-comer.js (entrada, bocado, salida).
const ENTRA = 170, BOCADO = 330, SALE = 260;

// ───────────────────────────────────────────────────────── gf-comer.js
test('comer lo propio: sale en la boca, se come a mordiscos por el lado de la boca y avisa a la sala', () => {
  const C = contextoCliente();
  C.cargar('gf-comer.js');
  const E = escenaFalsa('GameScene');
  E.scene.ItemDefinitions = { pan_hogaza: { src: './Game/newpro/panes/pan_hogaza.png' } };
  E.scene.player = personaje(500, 400);
  E.scene.lastDirection = 'right';
  C.ctx.GFComer.comi(E.scene, 'pan_hogaza', 2);
  assert.deepEqual(JSON.parse(JSON.stringify(C.enviados)), [['jugador:come', { item: 'pan_hogaza', n: 2 }]]);
  assert.deepEqual(E.cargadas, [{ k: 'gfc_pan_hogaza', src: './Game/newpro/panes/pan_hogaza.png' }], 'pide el dibujo del objeto');
  E.llega('gfc_pan_hogaza', 32, 24);
  const [img] = E.deClave('gfc_pan_hogaza');
  assert.ok(img, 'el pan en la boca');
  assert.ok(E.objetos.some((o) => o.tipo === 'text' && o.texto === '\u00d72'), 'con varias unidades, "×2"');
  C.avanzar(ENTRA); E.paso();
  assert.ok(img.x > 500 && img.x < 540, 'mira a la derecha: delante de la cara (' + img.x + ')');
  assert.ok(img.y > 400 - 48 && img.y < 400, 'a la altura de la boca, en la mitad de arriba (' + img.y + ')');
  assert.ok(img.depth > E.scene.player.depth, 'delante del personaje');
  // 2 unidades = 4 bocados: el primero recorta un cuarto por la IZQUIERDA (la boca).
  C.avanzar(BOCADO * 0.5 + 1); E.paso();
  assert.deepEqual(img.crop, { x: 8, y: 0, w: 24, h: 24 });
  const migas = E.objetos.filter((o) => o.tipo === 'rect').length;
  assert.ok(migas >= 3, 'suelta migas (' + migas + ')');
  C.avanzar(BOCADO); E.paso();
  assert.deepEqual(img.crop, { x: 16, y: 0, w: 16, h: 24 });
  C.avanzar(BOCADO * 2); E.paso();
  assert.equal(img.visible, false, 'al último bocado ya no queda nada');
  C.avanzar(SALE + BOCADO); E.paso();
  assert.equal(img.scene, null, 'al acabar se quita');
  assert.equal((E.oyentes.postupdate || []).length, 0, 'y suelta el oyente del fotograma');
  assert.equal(E.scene.player.__gfComer, null);
});

test('mirando a la izquierda: delante de la cara por la izquierda y mordiscos por la derecha', () => {
  const C = contextoCliente();
  C.cargar('gf-comer.js');
  const E = escenaFalsa('GameScene');
  E.scene.ItemDefinitions = { manzana_buena: { src: './m.png' } };
  E.ponerTextura('gfc_manzana_buena', 20, 20);           // ya cargado: sin esperas
  E.scene.player = personaje(300, 300);
  E.scene.lastDirection = 'left';
  C.ctx.GFComer.comi(E.scene, 'manzana_buena', 1);
  const [img] = E.deClave('gfc_manzana_buena');
  assert.equal(E.cargadas.length, 0, 'no se vuelve a pedir lo que ya está');
  C.avanzar(ENTRA + BOCADO * 0.5 + 1); E.paso();
  assert.ok(img.x < 300, 'a la izquierda (' + img.x + ')');
  assert.equal(img.crop.x, 0, 'se queda la parte de la izquierda…');
  assert.ok(img.crop.w < 20, '…y se come la de la derecha, la de la boca');
});

test('lo que come otro: sobre SU personaje, lo despierta del reposo y lo que se bebe se inclina hacia la boca', () => {
  const C = contextoCliente();
  const E = escenaFalsa('MinaScene');
  E.scene.ItemDefinitions = { balde_leche: { src: './leche.png' } };
  E.scene.player = personaje(100, 100);
  const otro = { sprite: personaje(800, 600), lastDirection: 'left', _afk: true };
  E.scene.otherPlayers = { B: otro };
  C.ctx.game = { scene: { getScenes: () => [E.scene] } };
  C.cargar('gf-comer.js');
  C.aviso({ id: 'NADIE', item: 'balde_leche', n: 1 });
  C.aviso({ id: 'B', item: 'no vale', n: 1 });
  assert.equal(E.cargadas.length, 0, 'ni de quien no está ni lo que no es un objeto');
  C.aviso({ id: 'B', item: 'balde_leche', n: 1 });
  assert.deepEqual(C.despertados, [otro], 'comer es hacer algo: se le despierta');
  E.llega('gfc_balde_leche', 16, 16);
  const [img] = E.deClave('gfc_balde_leche');
  C.avanzar(ENTRA + 200); E.paso();
  assert.ok(img.x < 800 && img.x > 760, 'en la boca del OTRO, por su izquierda (' + img.x + ')');
  assert.ok(img.rotation > 0.5, 'el cubo se inclina hacia la boca (' + img.rotation + ')');
  assert.equal(img.crop, null, 'lo que se bebe no se recorta');
  C.avanzar(BOCADO); E.paso();
  assert.ok(E.objetos.some((o) => o.tipo === 'rect' && o.w === 2 && o.h === 3), 'gotas');
  assert.equal(C.enviados.length, 0, 'lo de otro no se vuelve a anunciar');
});

test('un efecto por personaje y el oyente se cambia de socket al reconectar', () => {
  const C = contextoCliente();
  C.cargar('gf-comer.js');
  const E = escenaFalsa('GameScene');
  E.ponerTextura('gfc_pes1', 16, 16); E.ponerTextura('gfc_pes2', 16, 16);
  E.scene.ItemDefinitions = {};
  E.scene.player = personaje(0, 0);
  C.ctx.GFComer.comi(E.scene, 'pes1', 1);
  C.ctx.GFComer.comi(E.scene, 'pes2', 1);
  assert.equal(E.deClave('gfc_pes1')[0].scene, null, 'el bocado anterior se quita al empezar otro');
  assert.equal((E.oyentes.postupdate || []).length, 1);
  const nuevo = { connected: true, h: {}, on(ev, fn) { this.h[ev] = fn; }, off() {}, emit() {} };
  C.ctx.globalSocket = nuevo;
  C.ctx.GFComer._interno.atar();
  assert.equal((C.oyentesSocket['jugador:come'] || []).length, 0, 'suelta el socket viejo');
  assert.equal(typeof nuevo.h['jugador:come'], 'function', 'y escucha en el nuevo');
});

test('movimiento reducido: el dibujo se ve, sin rebote ni migas', () => {
  const C = contextoCliente({ matchMedia: () => ({ matches: true }) });
  C.cargar('gf-comer.js');
  const E = escenaFalsa('GameScene');
  E.ponerTextura('gfc_pan_plano', 16, 16);
  E.scene.ItemDefinitions = {};
  E.scene.player = personaje(0, 0);
  C.ctx.GFComer.comi(E.scene, 'pan_plano', 1);
  const [img] = E.deClave('gfc_pan_plano');
  assert.ok(img.scaleX > 1.5, 'a su tamaño desde el principio');
  C.avanzar(ENTRA + BOCADO * 2); E.paso();
  assert.equal(E.objetos.filter((o) => o.tipo === 'rect').length, 0, 'sin migas');
  assert.ok(img.crop && img.crop.w < 16, 'pero sí se va comiendo');
});

// ───────────────────────────────────────────────────────── EL ARCO Y LA ESPADA DE OTRO
function armas(extra) {
  const C = contextoCliente(extra);
  // El mismo orden que index.html: el catálogo de plantas antes que el de objetos v2.
  C.cargar('gf-crop-catalog.js');
  C.cargar('gf-items-v2.js');
  C.cargar('gf-espada.js');
  return C;
}

test('el arco de OTRO se ve aunque tú no lo tengas (antes solo salía la flecha)', () => {
  const C = armas();
  const E = escenaFalsa('SalvajeScene');
  assert.ok(C.ctx.GFEspada.ESPADAS.arco_largo && C.ctx.GFEspada.ESPADAS.arco_largo.src, 'arco_largo viene de gf-items-v2 con su dibujo');
  C.ctx.GFEspada.dibujarDisparo(E.scene, 100, 100, 'right', 'arco_largo', 360, 50);
  assert.equal(E.deClave('gfs_flecha').length, 1, 'la flecha sale en el acto');
  assert.ok(E.cargadas.some((c) => c.k === 'gfs_arco_largo' && /armas\/arco_largo\.png$/.test(c.src)), 'pide el dibujo de SU arco');
  C.avanzar(60);
  E.llega('gfs_arco_largo', 16, 16);
  const arco = E.deClave('gfs_arco_largo');
  assert.equal(arco.length, 1, 'y lo pinta al llegar, con la flecha aún volando');
  assert.ok(Math.abs(arco[0].x - 106) < 0.01 && arco[0].y === 100, 'en la mano, hacia el disparo');
});

test('si el dibujo del arco llega cuando la flecha ya cayó, no se pinta tarde', () => {
  const C = armas();
  const E = escenaFalsa('SalvajeScene');
  C.ctx.GFEspada.dibujarDisparo(E.scene, 100, 100, 'left', 'arco_hielo', 300, 50);
  C.avanzar(2000);
  E.llega('gfs_arco_hielo', 16, 16);
  assert.equal(E.deClave('gfs_arco_hielo').length, 0);
});

test('el arco de siempre ya sale en el PRIMER disparo (se pinta al terminar de cargar)', () => {
  const C = armas();
  const E = escenaFalsa('MinaScene');
  C.ctx.GFEspada.dibujarDisparo(E.scene, 0, 0, 'down', 'arco', 300, 5);
  assert.equal(E.deClave('gfs_arco').length, 0, 'aún no estaba');
  C.avanzar(30);
  E.llega('gfs_arco', 16, 16);
  assert.equal(E.deClave('gfs_arco').length, 1);
  // Y en el segundo, en el acto.
  C.ctx.GFEspada.dibujarDisparo(E.scene, 0, 0, 'down', 'arco', 300, 5);
  assert.equal(E.deClave('gfs_arco').length, 2);
});

test('la espada nueva de otro también se ve barrer (mina, salvaje y mapas con monstruos)', () => {
  const C = armas();
  C.cargar('gf-mobs-red.js');
  const ESP = C.ctx.GFEspada.ESPADAS;
  const espada = Object.keys(ESP).find((id) => ESP[id].src && !ESP[id].distancia);
  assert.ok(espada, 'hay espadas nuevas en gf-items-v2');
  const E = escenaFalsa('SalvajeScene');
  E.scene.otherPlayers = { B: { sprite: personaje(400, 400) } };
  const c = { scene: E.scene, vivo: true, efimeros: [] };
  C.ctx.GFMobsRed._interno.verTajo(c, { id: 'B', dir: 'right', arma: espada, poder: null });
  assert.ok(E.cargadas.some((x) => x.k === 'gfs_' + espada), 'pide el dibujo de SU espada');
  C.avanzar(40);
  E.llega('gfs_' + espada, 16, 16);
  assert.equal(E.deClave('gfs_' + espada).length, 1, 'y barre al llegar');
});
