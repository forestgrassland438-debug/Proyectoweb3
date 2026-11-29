'use strict';
/* EL FERRI LLEVA A SUS PASAJEROS ENTEROS (2026-11-28).
 * "Cuando el personaje se sube al barco de trasbordo para ir al otro mapa, la
 * mascota se queda aparte; de regreso se bugea y se cae el personaje y la
 * mascota, o no pasa del mapa por un rato."
 *
 * Lo que pasaba (visto con una traza en el navegador, de 100 en 100 ms):
 *   · la mascota se quedaba en el espigón: la sigue el código de la escena, y
 *     el agua es un muro para ella. Ahora sube de un salto con el jugador, va
 *     en la cubierta y, si el viaje no empieza, baja al muelle por el lado de
 *     tierra, en un sitio que se pisa;
 *   · el barco seguía hasta fuera del mapa y al pasajero se le sujetaba al
 *     borde (x ≥ 24 por los límites del mundo de su cuerpo): durante el último
 *     segundo y medio el barco se iba y el personaje se quedaba de pie sobre el
 *     agua. Ahora, a bordo, el cuerpo no choca con los bordes y va con el barco;
 *   · el viaje PAGADO que no se podía guardar dejaba la pantalla en negro para
 *     siempre (GFViaje cancelaba, el ferri no se enteraba) y sin devolver el
 *     billete. GFViaje.viajar acepta `alCancelar`: el ferri vuelve al muelle y
 *     devuelve el billete;
 *   · con la bolsa aún cargando, el guardado se niega: se zarpaba, se fundía a
 *     negro y se volvía al muelle. Ahora el barquero espera a la bolsa.
 *
 *   node --test tools/ferri-pasajeros.test.cjs
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');

const BIN = path.resolve(__dirname, '..');
const leer = (f) => fs.readFileSync(path.join(BIN, f), 'utf8').replace(/\r\n/g, '\n');
const flush = async () => { for (let i = 0; i < 40; i++) await Promise.resolve(); };

/* Los choques de verdad de cada mapa (como en tools/ferri.test.cjs). */
const mapa = (f) => JSON.parse(leer('Maps/' + f));
const objetos = (m, n) => ((m.layers.find((l) => l.name === n) || { objects: [] }).objects);
const PUEBLO = mapa('mapa_principal.json'), PUERTO = mapa('puerto.json');
const CHOQUES = {
  GameScene: objetos(PUEBLO, 'area_colision_general').concat(objetos(PUEBLO, 'area_entrada_tienda')),
  PuertoScene: objetos(PUERTO, 'colisiones')
};
/** La regla de GameScene._chocaConEscenario: los bordes que se tocan chocan.
    La caja del perro de _actualizarMascota (76×64 en pantalla) es de 41,8 × 32, centrada. */
const choca = (rects, x, y, w, h) => rects.some((o) => o.width > 0 && o.height > 0 &&
  !(x + w < o.x || y + h < o.y || x > o.x + o.width || y > o.y + o.height));

/* ── Un Phaser de mentira con su reloj ────────────────────────────────── */
function reloj() {
  let ahora = 0;
  const tweens = [], llamadas = [];
  const R = {
    get ahora() { return ahora; },
    tweens: {
      add(cfg) { const t = { cfg, t0: ahora, inicio: null, parado: false, stop() { this.parado = true; } }; tweens.push(t); return t; },
      killTweensOf() {}
    },
    time: { delayedCall(ms, fn) { const c = { en: ahora + ms, fn, remove() { this.fn = null; } }; llamadas.push(c); return c; } },
    setTimeout(fn, ms) { const c = { en: ahora + (ms || 0), fn }; llamadas.push(c); return c; },
    clearTimeout(c) { if (c) c.fn = null; },
    avanzar(ms) {
      ahora += ms;
      for (const t of tweens.slice()) {
        if (t.parado || t.hecho || t.cfg.repeat === -1) continue;   // el vaivén se queda quieto
        const c = t.cfg, blancos = [].concat(c.targets);
        if (!t.inicio) {
          t.inicio = {};
          for (const k of Object.keys(c)) {
            if (!['targets', 'duration', 'ease', 'onUpdate', 'onComplete', 'yoyo', 'repeat', 'delay'].includes(k)) t.inicio[k] = blancos[0][k];
          }
        }
        const k = Math.min(1, (ahora - t.t0) / c.duration);
        for (const p of Object.keys(t.inicio)) blancos.forEach((b) => { b[p] = t.inicio[p] + (c[p] - t.inicio[p]) * k; });
        if (c.onUpdate) c.onUpdate();
        if (k >= 1) { t.hecho = true; if (c.onComplete) c.onComplete(); }
      }
      for (const c of llamadas.slice()) if (c.fn && ahora >= c.en) { const f = c.fn; c.fn = null; f(); }
    }
  };
  return R;
}

function objeto(props) {
  const o = Object.assign({ x: 0, y: 0, depth: 0, visible: true, scene: true, alpha: 1, texture: { key: '' }, frame: null,
    displayWidth: 46, displayHeight: 102 }, props);
  const cadena = (fn) => function (...a) { fn(...a); return o; };
  o.setOrigin = cadena(() => {}); o.setScale = cadena(() => {}); o.setFlipX = cadena(() => {});
  o.setDepth = cadena((d) => { o.depth = d; });
  o.setPosition = cadena((x, y) => { o.x = x; if (y !== undefined) o.y = y; });
  o.setVisible = cadena((v) => { o.visible = v; }); o.setAlpha = cadena((a) => { o.alpha = a; });
  o.setInteractive = cadena(() => {}); o.on = cadena(() => {}); o.setFrame = cadena((f) => { o.frame = f; });
  o.setTexture = cadena((k) => { o.texture = { key: k }; });
  o.destroy = () => { o.scene = null; };
  return o;
}

/**
 * Una escena con el ferri montado: `clave` GameScene (va al puerto, pagado) o
 * PuertoScene (vuelve al pueblo, gratis). El jugador y el perro, en el muelle.
 */
function escenaConFerri(clave, op = {}) {
  const R = reloj();
  const avisos = [], api = [], envios = [];
  const choques = CHOQUES[clave].concat(op.choquesExtra || []);
  const ctx = {
    console: { log() {}, warn() {}, error() {} }, Math, Date, JSON, Promise, Object, Array, Number, String,
    setTimeout: R.setTimeout, clearTimeout: R.clearTimeout,
    document: { body: { classList: { contains: () => false } }, getElementById: () => null },
    GFZonas: op.GFZonas, GFViaje: op.GFViaje,
    GFMascota: { api: (ruta, cuerpo) => { api.push([ruta, cuerpo]); return Promise.resolve(op.api ? op.api(ruta, cuerpo) : { ok: false, status: 0, datos: null }); } }
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(leer('gf-ferri.js'), ctx, { filename: 'gf-ferri.js' });
  const F = ctx.GFFerri;

  const events = new EventEmitter();
  const cam = new EventEmitter();
  cam.fadeOut = (ms) => { cam.negro = true; R.time.delayedCall(ms, () => cam.emit('camerafadeoutcomplete')); };
  cam.resetFX = () => { cam.negro = false; };
  cam.fadeIn = () => { cam.entra = (cam.entra || 0) + 1; };
  const teclado = { enabled: true, resetKeys() {} };
  const pie = clave === 'GameScene' ? { x: 4500, y: 2750 } : { x: 220, y: 2510 };
  const cuerpo = { collideWorldBounds: true, setCollideWorldBounds(v) { this.collideWorldBounds = v; return this; } };
  const player = objeto({ x: pie.x, y: pie.y, body: cuerpo, anims: { stop() {} } });
  const perro = objeto({ x: pie.x + 70, y: pie.y + 20, displayWidth: 76, displayHeight: 64, texture: { key: 'perro_derecha_1' } });
  perro.anims = { isPlaying: false, stop() { this.isPlaying = false; } };
  perro.setVisible(op.perroVisible !== false);
  const sc = {
    sys: { settings: { key: clave }, canvas: {} },
    add: {
      image: (x, y, k, f) => objeto({ x, y, texture: { key: k }, frame: f }),
      sprite: (x, y, k, f) => objeto({ x, y, texture: { key: k }, frame: f }),
      text: (x, y) => objeto({ x, y }),
      ellipse: (x, y) => objeto({ x, y }),
      // El bocadillo del barquero, cuando saluda al que espera en el muelle.
      graphics: () => Object.assign(objeto({}), { fillStyle() {}, lineStyle() {}, fillRoundedRect() {}, strokeRoundedRect() {}, fillTriangle() {} }),
      container: (x, y) => objeto({ x, y })
    },
    textures: { exists: () => true },
    events, tweens: R.tweens, time: R.time,
    cameras: { main: cam }, input: { keyboard: teclado },
    map: { widthInPixels: 5008, heightInPixels: 5008 },
    player, playerName: 'Ana', notifications: { show: (t) => avisos.push(String(t)) },
    _inventarioCargado: op.bolsa === undefined ? true : op.bolsa,
    _chocaConEscenario: (x, y, w, h) => choca(choques, x, y, w, h),
    sendPlayerMovement: () => envios.push([player.x, player.y]),
    dog: { x: perro.x, y: perro.y, sprite: perro, shadowContainer: objeto({}) },
    dogNameText: objeto({})
  };
  F.montar(sc);
  const st = F._interno.estado(sc);
  /* Un fotograma como los de Phaser: los tweens y relojes, el update (el ferri
     y luego la escena, que intenta llevar al perro hacia el jugador y el agua
     se lo impide: se queda donde está, corriendo) y el postupdate. */
  const paso = (ms = 16) => {
    R.avanzar(ms);
    events.emit('update', R.ahora, ms);
    const d = sc.dog;
    if (d.sprite.visible) { d.sprite.anims.isPlaying = true; d.sprite.setTexture('perro_corre'); d.sprite.setPosition(d.x, d.y); }
    events.emit('postupdate');
  };
  const pasos = (ms) => { for (let t = 0; t < ms; t += 16) paso(16); };
  return { F, sc, st, R, cam, teclado, cuerpo, player, perro, paso, pasos, avisos, api, envios, choques };
}

test('la mascota sube de un salto con el jugador y viaja en la cubierta, con el barco', async () => {
  for (const clave of ['GameScene', 'PuertoScene']) {
    const zonas = { viajar: () => new Promise(() => {}) };       // el viaje "en curso": no termina
    const e = escenaConFerri(clave, {
      GFZonas: zonas, GFViaje: { viajar: () => true },
      api: () => ({ ok: true, datos: { ok: true, destino: 'puerto', billete: 'B1', precio: 300 } })
    });
    if (clave === 'GameScene') e.st.ui = { el: { remove() {} }, cuerpo: {}, precio: 300 };
    e.F._interno.zarpar(e.st);
    await flush();
    assert.equal(e.st.fase, 'subiendo', clave + ': sube');
    const ini = { x: e.perro.x, y: e.perro.y };
    e.pasos(300);                                                     // a medio salto (dura 620 ms)
    const medio = { x: e.perro.x, y: e.perro.y };
    assert.ok(Math.hypot(medio.x - ini.x, medio.y - ini.y) > 10, clave + ': la mascota salta con él');
    assert.equal(e.perro.anims.isPlaying, false, clave + ': de un salto, no corriendo');
    e.pasos(400);
    assert.equal(e.st.fase, 'navegando', clave);
    const mira = e.st.f.mira;
    assert.ok(medio.x > Math.min(ini.x, e.perro.x) && medio.x < Math.max(ini.x, e.perro.x),
              clave + ': a medio salto, entre el muelle y la cubierta (' + ini.x + ' → ' + medio.x + ' → ' + e.perro.x + ')');
    const enCubierta = () => {
      const d = e.perro, f = e.st.f;
      const rel = (d.x - f.x) * mira;                                 // hacia proa, positivo
      const pasajero = (e.player.x - f.x) * mira;
      assert.ok(rel > pasajero + 20 && rel < 152 - 30, clave + ': el perro, en cubierta a proa del pasajero (' + rel + ')');
      // De pie en la misma cubierta que el jugador: sus pies a la altura de los del pasajero.
      const piesPerro = d.y + 32, piesJugador = e.player.y + 44;
      assert.ok(Math.abs(piesPerro - piesJugador) <= 8, clave + ': pies del perro ' + piesPerro + ' y del jugador ' + piesJugador);
      // Por encima de la borda lejana y por debajo del casco cercano (que le tapa las patas).
      assert.ok(d.depth > e.st.atras.depth && d.depth < e.st.delante.depth, clave + ': profundidad del perro ' + d.depth);
      // Quieto, mirando hacia donde va el barco.
      assert.equal(d.texture.key, mira > 0 ? 'perro_derecha_1' : 'perro_izquierda_1', clave);
      assert.equal(d.anims.isPlaying, false, clave + ': en cubierta no corre');
      // Su nombre y su sombra van con él.
      assert.equal(e.sc.dogNameText.x, d.x, clave + ': el nombre, sobre el perro');
      assert.equal(e.sc.dog.shadowContainer.x, d.x, clave + ': la sombra, bajo el perro');
      // El estado del perro también (lo que se manda a los demás jugadores).
      assert.equal(e.sc.dog.x, d.x); assert.equal(e.sc.dog.y, d.y);
      return d.x - f.x;
    };
    const al = enCubierta();
    e.pasos(1200);
    assert.ok(Math.abs(e.st.f.x - e.F.SITIOS[clave].ferri.x) > 100, clave + ': el barco se ha movido');
    assert.equal(enCubierta(), al, clave + ': y el perro con él');
  }
});

test('el pasajero no se queda en el agua al borde del mapa: va con el barco hasta el fundido', async () => {
  for (const clave of ['PuertoScene', 'GameScene']) {
    const viajes = [];
    const e = escenaConFerri(clave, {
      GFZonas: { viajar: (sc, k) => { viajes.push(k); return new Promise(() => {}); } },
      GFViaje: { viajar: (d) => { viajes.push(d.mundo); return true; } },
      api: () => ({ ok: true, datos: { ok: true, destino: 'puerto', billete: 'B1', precio: 300 } })
    });
    if (clave === 'GameScene') e.st.ui = { el: { remove() {} }, cuerpo: {}, precio: 300 };
    e.F._interno.zarpar(e.st);
    await flush();
    e.pasos(700);
    assert.equal(e.cuerpo.collideWorldBounds, false, clave + ': a bordo, el cuerpo no choca con los bordes del mundo');
    e.pasos(3600);                    // salto 620 + zarpa 2700 + fundido 700 = 4020 ms
    assert.equal(viajes.length, 1, clave + ': viaja al acabar el fundido');
    // El barco ya está fuera del mapa... y el pasajero, en su sitio de la cubierta.
    const f = e.st.f, mira = f.mira;
    assert.ok(mira < 0 ? f.x < 0 : f.x > 5008, clave + ': el barco sale del mapa (' + f.x + ')');
    assert.equal(e.player.x - f.x, 24 * mira, clave + ': el pasajero sigue en la cubierta (x ' + e.player.x + ')');
    assert.ok(mira < 0 ? e.player.x < 0 : e.player.x > 5008, clave + ': fuera del mapa con el barco, no sujeto al borde');
  }
});

test('si la vuelta no empieza: al muelle, el perro en un sitio que se pisa del lado de tierra y todo como estaba', async () => {
  // El tercero, con una caja en el muelle justo donde bajaría primero la mascota.
  const caja = [{ x: 4484, y: 2784, width: 40, height: 32 }];
  for (const [clave, choquesExtra] of [['PuertoScene', []], ['GameScene', []], ['GameScene', caja]]) {
    let cancelar = null;
    const e = escenaConFerri(clave, {
      choquesExtra,
      GFZonas: { viajar: () => Promise.resolve(false) },
      GFViaje: { viajar: (d) => { cancelar = d.alCancelar; return true; } },
      api: (ruta) => (ruta === '/api/viaje/mapa' ? { ok: true, datos: { ok: true, destino: 'puerto', billete: 'B7', precio: 300 } }
                                                : { ok: true, datos: { ok: true, devuelto: 300 } })
    });
    if (clave === 'GameScene') e.st.ui = { el: { remove() {} }, cuerpo: {}, precio: 300 };
    e.F._interno.zarpar(e.st);
    await flush();
    e.pasos(4300);                    // salto 620 + zarpa 2700 + fundido 700 = 4020 ms
    await flush();
    if (clave === 'GameScene') {
      // El pagado: GFViaje no pudo guardar y llama a quien se lo pidió.
      assert.equal(typeof cancelar, 'function', 'el ferri le pasa alCancelar a GFViaje.viajar');
      cancelar(new Error('guardado'));
    }
    await flush();
    const S = e.F.SITIOS[clave];
    assert.equal(e.st.fase, 'amarrado', clave + ': el barco, amarrado');
    assert.ok(e.cam.entra >= 1 && !e.cam.negro, clave + ': la pantalla vuelve (nada de negro para siempre)');
    assert.equal(e.teclado.enabled, true, clave + ': los mandos, devueltos');
    assert.equal(e.cuerpo.collideWorldBounds, true, clave + ': y los bordes del mundo');
    assert.deepEqual([e.player.x, e.player.y], [S.bajada.x, S.bajada.y], clave + ': el jugador, en el muelle');
    const d = e.sc.dog;
    assert.equal(choca(e.choques, d.x - 20.9, d.y - 16, 41.8, 32), false, clave + ': el perro baja a un sitio que se pisa (' + d.x + ',' + d.y + ')');
    assert.ok((d.x - S.bajada.x) * e.st.f.mira < 0, clave + ': del lado de tierra');
    assert.ok(Math.hypot(d.x - e.player.x, d.y - e.player.y) < 160, clave + ': junto al jugador');
    assert.equal(e.sc.dog.sprite.x, d.x);
    // Los demás lo vieron irse hacia el borde: se les dice que está otra vez en el muelle.
    assert.deepEqual(e.envios[e.envios.length - 1], [S.bajada.x, S.bajada.y], clave + ': se manda la posición del muelle');
    if (clave === 'GameScene') {
      assert.ok(e.api.some(([r, c]) => r === '/api/viaje/mapa/devolver' && c && c.billete === 'B7'), 'y se devuelve el billete');
    }
  }
});

test('con la bolsa aún cargando, el barquero espera en el muelle y zarpa al cargarse', async () => {
  const viajes = [];
  const e = escenaConFerri('PuertoScene', { bolsa: false, GFZonas: { viajar: (sc, k) => { viajes.push(k); return new Promise(() => {}); } } });
  const pintado = [];
  e.st.ui = { el: { remove() {} }, cuerpo: { set innerHTML(h) { pintado.push(h); }, get innerHTML() { return pintado[pintado.length - 1] || ''; } } };
  e.F._interno.zarpar(e.st);
  assert.equal(e.st.fase, 'amarrado', 'no zarpa sin la bolsa');
  assert.match(pintado.join(' '), /bag/i, 'y lo dice');
  e.pasos(1500);
  assert.equal(e.st.fase, 'amarrado');
  e.sc._inventarioCargado = true;
  e.pasos(700);
  assert.notEqual(e.st.fase, 'amarrado', 'cargada la bolsa, zarpa solo');
  e.pasos(4000);
  assert.deepEqual(viajes, ['pueblo_desde_puerto']);

  // Si no llega nunca: lo dice y deja volver a intentarlo.
  const f = escenaConFerri('PuertoScene', { bolsa: false, GFZonas: { viajar: () => new Promise(() => {}) } });
  const p2 = [];
  f.st.ui = { el: { remove() {} }, cuerpo: { set innerHTML(h) { p2.push(h); }, get innerHTML() { return p2[p2.length - 1] || ''; } } };
  f.F._interno.zarpar(f.st);
  f.pasos(20000);
  assert.equal(f.st.fase, 'amarrado');
  assert.match(p2[p2.length - 1], /try again/i);
  assert.equal(f.st.ocupado, false, 'se puede volver a intentar');
  // Y al desmontar la escena no queda ninguna espera viva.
  const g = escenaConFerri('PuertoScene', { bolsa: false, GFZonas: { viajar: () => { throw new Error('no debe viajar'); } } });
  g.st.ui = { el: { remove() {} }, cuerpo: {} };
  g.F._interno.zarpar(g.st);
  g.F.desmontar(g.sc);
  g.sc._inventarioCargado = true;
  assert.doesNotThrow(() => g.R.avanzar(3000));

  // Si se aleja del muelle mientras espera, la tarjeta se cierra y no se zarpa sin él.
  const h = escenaConFerri('PuertoScene', { bolsa: false, GFZonas: { viajar: () => new Promise(() => {}) } });
  h.st.ui = { el: { remove() {} }, cuerpo: {} };
  h.F._interno.zarpar(h.st);
  h.pasos(600);
  h.player.x += 600;                                                  // se va andando
  h.pasos(100);
  assert.equal(h.st.ui, null, 'lejos del muelle, la tarjeta se cierra');
  assert.equal(h.st.ocupado, false, 'y la espera se acaba');
  h.sc._inventarioCargado = true;
  h.pasos(1500);
  assert.equal(h.st.fase, 'amarrado', 'cargada la bolsa, no zarpa sin el pasajero');
});

test('a bordo no se ofrece pescar: GFFerri.aBordo, y la caña lo mira', async () => {
  const e = escenaConFerri('PuertoScene', { GFZonas: { viajar: () => new Promise(() => {}) } });
  assert.equal(e.F.aBordo(e.sc), false, 'amarrado: en tierra');
  e.F._interno.zarpar(e.st);
  assert.equal(e.F.aBordo(e.sc), true, 'subiendo');
  e.pasos(1500);
  assert.equal(e.F.aBordo(e.sc), true, 'navegando');
  assert.equal(e.F.aBordo({}), false, 'una escena sin ferri');
  // La caña (gf-pesca) lo pregunta antes de enseñar "Fish · Hold F".
  assert.match(leer('gf-pesca.js'), /st\.puede = !!\(tiene && st\.agua && !scene\._cambiandoEscena && !enFerri && /);
  assert.match(leer('gf-pesca.js'), /var enFerri = !!\(window\.GFFerri && typeof window\.GFFerri\.aBordo === 'function' && window\.GFFerri\.aBordo\(scene\)\);/);
});

test('sin mascota (o escondida), el ferri no la toca', async () => {
  const e = escenaConFerri('PuertoScene', { perroVisible: false, GFZonas: { viajar: () => new Promise(() => {}) } });
  const antes = [e.sc.dog.x, e.sc.dog.y];
  e.F._interno.zarpar(e.st);
  e.pasos(2500);
  assert.equal(e.st.fase, 'navegando');
  assert.deepEqual([e.sc.dog.x, e.sc.dog.y], antes);
  assert.equal(e.perro.visible, false);
});

/* ── GFViaje.viajar: el aviso de que el viaje se canceló ─────────────── */
function navegador(extra = {}) {
  const relojes = [];
  const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, appendChild(x) { return x; }, addEventListener() {},
    removeEventListener() {}, remove() {}, querySelector: () => null, querySelectorAll: () => [], contains: () => false });
  const boton = { style: {}, classList: { add() {}, remove() {}, toggle() {} }, setAttribute() {}, appendChild() {}, querySelector: () => null };
  const document = { readyState: 'complete', visibilityState: 'visible', addEventListener() {}, removeEventListener() {},
    getElementById: (id) => (id === 'lands-btn' ? boton : null), querySelector: () => null, querySelectorAll: () => [], createElement: el,
    head: el(), body: el() };
  const ctx = Object.assign({
    console: { log() {}, warn() {}, error() {}, info() {} }, Math, Date, JSON, Promise, Object, Array, Number, String, Map, Set, WeakMap,
    document, navigator: {}, location: { search: '', hostname: 'localhost' },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener() {}, removeEventListener() {},
    setTimeout: (fn, ms) => { relojes.push({ fn, ms }); return relojes.length; }, clearTimeout: (k) => { if (relojes[k - 1]) relojes[k - 1].fn = null; },
    setInterval: () => 0, clearInterval() {},
    GFVip: { exigir: () => true }, GFNivelMapa: { exigir: () => true }
  }, extra);
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(leer('gf-lands.js'), ctx, { filename: 'gf-lands.js' });
  return ctx;
}
function escenaDelPueblo(guardar, extra = {}) {
  const inicios = [], avisos = [];
  const sc = Object.assign({
    scene: { get: () => ({}), start: (k) => inicios.push(k) },
    sys: { settings: { key: 'GameScene' }, isActive: () => true },
    events: { once() {}, off() {} }, savegg: guardar,
    Username: 'Ana', playerName: 'Ana', mundo: 1, posicionplayerx: 4500, posicionplayery: 2750, _sceneRunId: 3,
    notifications: { show: (t) => avisos.push(String(t)) }
  }, extra);
  return { sc, inicios, avisos };
}

test('GFViaje.viajar avisa con alCancelar cuando el viaje no puede guardarse (y solo entonces)', async () => {
  const casos = [
    ['el guardado dice que no', () => Promise.resolve(false), 1, []],
    ['el guardado falla', () => Promise.reject(new Error('red')), 1, []],
    ['el guardado revienta al llamarlo', () => { throw new Error('boom'); }, 1, []],
    ['el guardado va bien', () => Promise.resolve(true), 0, ['LoadingScenegame']]
  ];
  for (const [nombre, guardar, avisosEsperados, inicios] of casos) {
    const w = navegador();
    const e = escenaDelPueblo(guardar);
    w.GFLands.montar(e.sc);
    let cancelado = 0;
    const fue = w.GFViaje.viajar({ mundo: 13, x: 190, y: 2470, alCancelar: () => { cancelado++; } });
    assert.equal(fue, true, nombre + ': el viaje empieza');
    const fija = e.sc._salidaFijada;
    await flush();
    assert.equal(cancelado, avisosEsperados, nombre + ': alCancelar');
    assert.deepEqual(e.inicios.slice(), inicios, nombre + ': la pantalla de carga');
    if (avisosEsperados) {
      assert.equal(e.sc._cambiandoEscena, undefined, nombre + ': la escena, como estaba');
      assert.equal(e.sc._salidaFijada, undefined, nombre + ': sin sitio de llegada fijado');
    } else {
      // Como al salir por una puerta: el sitio de llegada no se pierde si el
      // update de la escena pisa posicionplayerx mientras se guarda.
      assert.deepEqual(JSON.parse(JSON.stringify(fija)), { x: 190, y: 2470, mundo: 13, run: 3 }, nombre + ': sitio de llegada');
    }
  }
  // Sin número de pasada, no se fija nada (la nota valdría también para la próxima vez).
  {
    const w = navegador();
    const e = escenaDelPueblo(() => new Promise(() => {}), { _sceneRunId: undefined });
    w.GFLands.montar(e.sc);
    assert.equal(w.GFViaje.viajar({ mundo: 13, x: 190, y: 2470 }), true);
    assert.equal(e.sc._salidaFijada, undefined);
  }
  // Sin alCancelar (el mapa del mundo, el botón de amigos), igual que siempre.
  const w = navegador();
  const e = escenaDelPueblo(() => Promise.resolve(false));
  w.GFLands.montar(e.sc);
  assert.equal(w.GFViaje.viajar({ mundo: 13, x: 190, y: 2470 }), true);
  await flush();
  assert.match(e.avisos.join(' '), /Could not save/);
});

test('el pagado le pasa al viaje el alCancelar del ferri (no solo existe la opción)', () => {
  const f = leer('gf-ferri.js');
  assert.match(f, /GFViaje\.viajar\(\{ mundo: d\.mundo, x: d\.x, y: d\.y, alCancelar: /);
});
