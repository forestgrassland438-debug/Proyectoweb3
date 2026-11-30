/* ===========================================================================
 * gf-comer.js — VER LO QUE COME CADA UNO                         (2026-11-29)
 * ===========================================================================
 *
 * "Cuando un personaje de un usuario come algo no puedo ver qué come desde el
 * mío." Cuando el servidor confirma lo que comes, bebes o la poción que tomas,
 * sale en la boca de tu personaje el dibujo de ESO y se come a mordiscos: se
 * recorta por el lado de la boca y suelta migas de sus propios colores. Lo
 * que se bebe (agua, leche) se inclina hacia la boca y gotea, y la poción
 * suelta chispas de su color. Con varias unidades salen más bocados y "×n".
 *
 * Los demás lo ven igual. GFComer.comi(escena, objeto, n) lo pinta aquí y
 * avisa a la sala con 'jugador:come'; el servidor solo reparte lo que de
 * verdad se puede consumir (su lista de consumibles) y con freno: el aviso no
 * da ni quita nada, es para verlo. Hay UN oyente para todo el juego (el socket
 * es uno por pestaña): el aviso se pinta en la escena activa que tenga a ese
 * jugador en `otherPlayers`, y lo despierta del modo reposo (gf-reposo.js),
 * que comer también es hacer algo.
 * ===========================================================================
 */
(function () {
  'use strict';

  var BEBIDAS = { balde_con_agua: '#8fd8ff', balde_leche: '#fbfbf4' };
  var POCIONES = { pocion_vida: '#ff7a96', pocion_antidoto: '#86f59c' };
  var TAM = 30;              // px del lado mayor de la comida en la boca (se ve desde lejos qué es)
  var ENTRA_MS = 170;        // lo que tarda en aparecer
  var BOCADO_MS = 330;       // de un bocado al siguiente
  var SALE_MS = 260;         // lo que tarda en irse
  var VALIDO = /^[a-z0-9_]{1,40}$/;

  function tipoDe(item) {
    if (POCIONES[item]) return 'pocion';
    return BEBIDAS[item] ? 'bebida' : 'comida';
  }
  function bocadosDe(n) { return Math.max(3, Math.min(6, 2 + (Number(n) || 1))); }
  function srcDe(scene, item) {
    var def = scene && scene.ItemDefinitions && scene.ItemDefinitions[item];
    return def && def.src ? def.src : null;
  }
  function reducido() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  function vivo(o) { return !!(o && o.scene && o.active !== false); }

  // ───────────────────────────────────────────────────────── DIBUJOS DE RESPALDO
  /* Si el dibujo del objeto no llega (o no se sabe cuál es), algo hay que
     enseñar: un bollo, una taza o un frasco hechos aquí, en el estilo del juego. */
  function respaldo(scene, tipo) {
    var k = 'gfc__' + tipo;
    if (scene.textures.exists(k)) return k;
    var c = scene.textures.createCanvas(k, 16, 16), x = c.getContext();
    var px = function (col, a, b, w, h) { x.fillStyle = col; x.fillRect(a, b, w, h); };
    if (tipo === 'bebida') {
      px('#3b2a1a', 3, 4, 10, 11); px('#9a6a3a', 4, 5, 8, 9); px('#8fd8ff', 4, 5, 8, 3); px('#3b2a1a', 12, 7, 3, 1); px('#3b2a1a', 14, 7, 1, 4);
    } else if (tipo === 'pocion') {
      px('#3b2a1a', 6, 1, 4, 3); px('#d9c7a0', 7, 2, 2, 1); px('#2b2b38', 3, 4, 10, 11); px('#ff7a96', 4, 7, 8, 7); px('#ffffff', 5, 8, 2, 2);
    } else {
      px('#5a3416', 2, 5, 12, 9); px('#c98a45', 3, 6, 10, 7); px('#e6b06a', 4, 6, 6, 2); px('#f6d9a4', 5, 7, 2, 1);
    }
    c.refresh();
    return k;
  }
  function chispa(scene) {
    var k = 'gfc__chispa';
    if (scene.textures.exists(k)) return k;
    var c = scene.textures.createCanvas(k, 5, 5), x = c.getContext();
    x.fillStyle = '#ffffff'; x.fillRect(2, 0, 1, 5); x.fillRect(0, 2, 5, 1);
    c.refresh();
    return k;
  }

  /* El dibujo del objeto, como textura de Phaser. Muchos no están cargados en
     la escena (solo son iconos del inventario): se piden y se avisa al llegar. */
  function conDibujo(scene, item, tipo, fn) {
    var k = 'gfc_' + item;
    if (scene.textures.exists(k)) { fn(k); return; }
    var src = srcDe(scene, item);
    if (!src) { fn(respaldo(scene, tipo)); return; }
    var hecho = false;
    var listo = function (clave) { if (hecho) return; hecho = true; fn(clave); };
    var esperas = scene.__gfComerEsperas || (scene.__gfComerEsperas = {});
    if (!esperas[k]) {
      esperas[k] = [];
      scene.load.once('filecomplete-image-' + k, function () {
        var l = esperas[k] || []; delete esperas[k];
        l.forEach(function (f) { try { f(k); } catch (e) {} });
      });
      scene.load.image(k, src);
      scene.load.start();
    }
    if (esperas[k].length < 8) esperas[k].push(listo);
    // Si no llega pronto, el de respaldo: el bocado no se queda sin verse.
    scene.time.delayedCall(700, function () { if (scene.sys && scene.sys.isActive()) listo(scene.textures.exists(k) ? k : respaldo(scene, tipo)); });
  }

  /* Hasta cuatro colores del propio dibujo para las migas (los que tienen
     algo de opacidad), muestreando una rejilla por el medio. */
  function coloresDe(scene, clave) {
    var out = [];
    try {
      var f = scene.textures.getFrame(clave), w = f.width, h = f.height;
      for (var j = 1; j <= 4 && out.length < 4; j++) {
        for (var i = 1; i <= 4 && out.length < 4; i++) {
          var c = scene.textures.getPixel(Math.floor(w * i / 5), Math.floor(h * j / 5), clave);
          if (c && c.alpha > 160) {
            var v = (c.red << 16) | (c.green << 8) | c.blue;
            if (out.indexOf(v) < 0) out.push(v);
          }
        }
      }
    } catch (e) {}
    return out.length ? out : [0xc98a45, 0xe6b06a, 0x8a5a2a];
  }

  // ───────────────────────────────────────────────────────── EL EFECTO
  function efectos(scene) {
    if (scene.__gfComerFx) return scene.__gfComerFx;
    var set = new Set();
    scene.__gfComerFx = set;
    var cerrar = function () {
      if (scene.__gfComerFx !== set) return;
      scene.__gfComerFx = null;
      Array.from(set).forEach(function (fx) { terminar(fx); });
    };
    scene.events.once('shutdown', cerrar);
    scene.events.once('destroy', cerrar);
    return set;
  }

  function terminar(fx) {
    if (!fx || fx.acabado) return;
    fx.acabado = true;
    var scene = fx.scene;
    try { scene.events.off('postupdate', fx.alPaso); } catch (e) {}
    [fx.img, fx.cuenta].forEach(function (o) { try { if (o && o.scene) o.destroy(); } catch (e) {} });
    fx.sueltos.forEach(function (o) { try { scene.tweens.killTweensOf(o); if (o.scene) o.destroy(); } catch (e) {} });
    fx.sueltos.clear();
    if (scene.__gfComerFx) scene.__gfComerFx.delete(fx);
    if (fx.sprite && fx.sprite.__gfComer === fx) fx.sprite.__gfComer = null;
  }

  /* Dónde está la boca. El dibujo del personaje ocupa casi todo su alto, con la
     cabeza arriba: la boca va a un tercio desde arriba y algo hacia donde mira. */
  function boca(sprite, lado) {
    var H = sprite.displayHeight || 96, W = sprite.displayWidth || 64;
    var oy = Number.isFinite(sprite.originY) ? sprite.originY : 0.5;
    var arriba = sprite.y - H * oy;
    return { x: sprite.x + lado * Math.min(17, W * 0.2), y: arriba + H * 0.33, H: H };
  }

  function suelto(fx, o, dur, props) {
    var scene = fx.scene;
    fx.sueltos.add(o);
    props.targets = o;
    props.duration = dur;
    props.onComplete = function () { fx.sueltos.delete(o); if (o.scene) o.destroy(); };
    scene.tweens.add(props);
  }

  function bocado(fx, k) {
    var scene = fx.scene, img = fx.img;
    if (!img || !img.scene) return;
    var f = img.frame, fw = f.width, fh = f.height;
    var p = boca(fx.sprite, fx.lado), prof = fx.sprite.depth + 0.7;
    if (fx.tipo === 'comida') {
      // Lo que queda, recortado por el lado de la boca.
      var r = 1 - k / fx.bocados;
      if (r <= 0.001) img.setVisible(false);
      else if (fx.lado < 0) img.setCrop(0, 0, Math.max(1, Math.round(fw * r)), fh);
      else img.setCrop(Math.round(fw * (1 - r)), 0, Math.max(1, fw - Math.round(fw * (1 - r))), fh);
      if (fx.quieto) return;
      for (var i = 0; i < 4; i++) {
        var col = fx.colores[(k + i) % fx.colores.length];
        var m = scene.add.rectangle(p.x + fx.lado * (2 + Math.random() * 6), p.y + 2 + Math.random() * 4, i % 2 ? 2 : 3, i % 2 ? 2 : 3, col).setDepth(prof);
        suelto(fx, m, 380 + Math.random() * 180, { x: m.x + fx.lado * (4 + Math.random() * 12) * (Math.random() < 0.3 ? -1 : 1),
          y: m.y + 14 + Math.random() * 12, alpha: 0, ease: 'Quad.easeIn' });
      }
    } else if (!fx.quieto) {
      var color = fx.tipo === 'bebida' ? (BEBIDAS[fx.item] || '#8fd8ff') : (POCIONES[fx.item] || '#ff7a96');
      var cv = parseInt(color.slice(1), 16);
      for (var j = 0; j < 3; j++) {
        if (fx.tipo === 'bebida') {
          var g = scene.add.rectangle(p.x + fx.lado * (1 + Math.random() * 4), p.y + 4, 2, 3, cv).setDepth(prof);
          suelto(fx, g, 420 + Math.random() * 160, { y: g.y + 16 + Math.random() * 10, alpha: 0, ease: 'Quad.easeIn' });
        } else {
          var c = scene.add.image(p.x + (Math.random() - 0.5) * 22, p.y - 4 + (Math.random() - 0.5) * 10, chispa(scene)).setTint(cv).setDepth(prof).setScale(1.4);
          if (c.setBlendMode && window.Phaser && Phaser.BlendModes) c.setBlendMode(Phaser.BlendModes.ADD);
          suelto(fx, c, 520 + Math.random() * 200, { y: c.y - 18 - Math.random() * 10, alpha: 0, scale: 0.4, ease: 'Sine.easeOut' });
        }
      }
    }
  }

  function alPaso(fx) {
    var scene = fx.scene, s = fx.sprite, img = fx.img;
    if (!vivo(s) || !s.visible || !img || !img.scene) { terminar(fx); return; }
    var t = Date.now() - fx.t0;
    var fin = ENTRA_MS + fx.bocados * BOCADO_MS + SALE_MS;
    if (t >= fin) { terminar(fx); return; }
    // Los bocados que tocan ya (uno por paso, aunque vaya a tirones).
    while (fx.hechos < fx.bocados && t >= ENTRA_MS + (fx.hechos + 0.5) * BOCADO_MS) { fx.hechos++; fx.ultimoBocado = t; bocado(fx, fx.hechos); }
    var p = boca(s, fx.lado);
    var e = Math.min(1, t / ENTRA_MS);
    var entrada = fx.quieto ? 1 : 1 + 2.2 * Math.pow(e - 1, 3) + 1.2 * Math.pow(e - 1, 2);   // Back.easeOut
    var dt = t - (fx.ultimoBocado || -1e9);
    var mordisco = (!fx.quieto && dt >= 0 && dt < 110) ? 1 - 0.14 * (1 - dt / 110) : 1;
    var empuje = (!fx.quieto && dt >= 0 && dt < 110) ? 3 * (1 - dt / 110) : 0;
    var sale = t > fin - SALE_MS ? Math.max(0, (fin - t) / SALE_MS) : 1;
    var x = p.x + fx.lado * (TAM * 0.42 - empuje), y = p.y + 3;
    var esc = fx.escala * Math.max(0, entrada) * mordisco;
    img.setPosition(x, y).setScale(esc).setDepth(s.depth + 0.6).setAlpha(fx.tipo === 'comida' ? 1 : sale);
    if (fx.tipo !== 'comida') {
      // Se inclina hacia la boca para beber y se endereza al acabar.
      var inclina = Math.min(1, Math.max(0, (t - ENTRA_MS) / 200)) * Math.min(1, (fin - SALE_MS - t) / 160 + 0.0001);
      img.setRotation(-fx.lado * 0.85 * Math.max(0, inclina));
    }
    if (fx.cuenta && fx.cuenta.scene) {
      fx.cuenta.setPosition(x + TAM * 0.45, y - TAM * 0.45).setDepth(s.depth + 0.8).setAlpha(sale * Math.min(1, e * 1.5));
    }
  }

  /**
   * Pinta a `sprite` comiendo `item` (n unidades). `lado`: -1 si mira a la
   * izquierda, 1 a la derecha. Vale para el jugador de aquí y para los demás.
   */
  function comerEn(scene, sprite, item, n, lado) {
    if (!scene || !scene.add || !scene.sys || !vivo(sprite) || !VALIDO.test(String(item))) return null;
    if (sprite.__gfComer) terminar(sprite.__gfComer);
    var tipo = tipoDe(item);
    var fx = { scene: scene, sprite: sprite, item: item, tipo: tipo, lado: lado < 0 ? -1 : 1, n: n,
               bocados: bocadosDe(n), hechos: 0, sueltos: new Set(), quieto: reducido(), acabado: false };
    sprite.__gfComer = fx;
    efectos(scene).add(fx);
    conDibujo(scene, item, tipo, function (clave) {
      if (fx.acabado || fx.img || !scene.sys || !scene.sys.isActive()) return;
      var f = scene.textures.getFrame(clave);
      // Los iconos pequeños, a escala ENTERA (pixel art nítido); los grandes, reducidos.
      var k = TAM / Math.max(1, f.width, f.height);
      fx.escala = k >= 1 ? Math.max(1, Math.round(k)) : k;
      fx.colores = coloresDe(scene, clave);
      fx.img = scene.add.image(sprite.x, sprite.y, clave).setOrigin(0.5, 0.5).setScale(0);
      if (n > 1) {
        fx.cuenta = scene.add.text(sprite.x, sprite.y, '×' + n, { fontFamily: '"PressStart2P"', fontSize: '7px', color: '#ffffff',
          resolution: 4, stroke: '#000000', strokeThickness: 3 }).setOrigin(0.5, 0.5).setAlpha(0);
      }
      fx.t0 = Date.now();
      fx.alPaso = function () { alPaso(fx); };
      scene.events.on('postupdate', fx.alPaso);
      alPaso(fx);
    });
    return fx;
  }

  // ───────────────────────────────────────────────────────── LA RED
  function socketDe(scene) { return window.globalSocket || (scene && scene.socket) || null; }

  /** Lo que como yo: se ve aquí y se avisa a la sala. */
  function comi(scene, item, n) {
    item = String(item || '');
    n = Math.max(1, Math.min(99, Math.floor(Number(n) || 1)));
    if (!VALIDO.test(item)) return;
    var p = scene && scene.player;
    try { if (vivo(p)) comerEn(scene, p, item, n, scene.lastDirection === 'left' ? -1 : 1); } catch (e) { console.warn('[comer]', e); }
    var s = socketDe(scene);
    try { if (s && s.connected) s.emit('jugador:come', { item: item, n: n }); } catch (e) {}
  }

  /** Lo que come otro de la sala. */
  function alAviso(d) {
    if (!d || typeof d.id !== 'string' || !VALIDO.test(String(d.item || ''))) return;
    var n = Math.max(1, Math.min(99, Math.floor(Number(d.n) || 1)));
    var juego = window.game;
    var escenas = juego && juego.scene && juego.scene.getScenes ? juego.scene.getScenes(true) : [];
    escenas.forEach(function (scene) {
      var o = scene.otherPlayers && scene.otherPlayers[d.id];
      if (!o || !vivo(o.sprite)) return;
      // Comer es hacer algo: si estaba en reposo, se le despierta.
      o._quietoDesde = Date.now();
      try { if (window.GFReposo && !window.GFReposo.visible(o)) window.GFReposo.despertar(o); } catch (e) {}
      if (!o.sprite.visible) return;
      try { comerEn(scene, o.sprite, d.item, n, o.lastDirection === 'left' ? -1 : 1); } catch (e) { console.warn('[comer]', e); }
    });
  }

  // UN oyente, y se vuelve a atar si el socket cambia (reconexión, otra cuenta).
  var atado = null;
  function atar() {
    var s = window.globalSocket || null;
    if (s === atado) return;
    if (atado) { try { atado.off('jugador:come', alAviso); } catch (e) {} }
    atado = s;
    if (s && s.on) s.on('jugador:come', alAviso);
  }
  atar();
  setInterval(atar, 2000);

  window.GFComer = {
    comi: comi,
    comerEn: comerEn,
    _interno: { alAviso: alAviso, tipoDe: tipoDe, bocadosDe: bocadosDe, boca: boca, atar: atar }
  };
})();
