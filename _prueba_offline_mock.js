/* BACKEND DE MENTIRA PARA PROBAR EL JUEGO ENTERO SIN SERVIDOR.
 *
 * Lo carga _prueba_offline.html (una copia de index.html con este script
 * delante de todo, la genera tools/generar-prueba-offline.js). Sustituye
 * `fetch` y `io` ANTES de que arranque nada del juego, así que el juego de
 * verdad —las mismas escenas, los mismos módulos— arranca, autentica, carga la
 * partida y se puede recorrer: mapa, tienda, mina, isla y batalla.
 *
 * Sirve para cazar fallos de EJECUCIÓN (TypeError, bucles, fugas) que no se ven
 * leyendo el código. NO habla con la cadena ni con Mongo: las transacciones
 * on-chain contestan "sin cadena" y el juego tiene que llevarlo bien.
 *
 * Todo lo que el juego pide queda apuntado en window.__mock.log.
 */
/* (2026-10-22) LOS ERRORES, APARTE: el juego escribe miles de console.log al
   cargar y la consola del navegador solo guarda los últimos, así que un error
   del arranque se perdía. Aquí se apuntan todos (excepciones sin capturar,
   promesas rechazadas, console.error y console.warn) en window.__gfErrores. */
(function () {
  'use strict';
  var lista = window.__gfErrores = [];
  var apuntar = function (tipo, args) {
    if (lista.length >= 500) return;
    var txt = Array.prototype.map.call(args, function (a) {
      try { return a && a.stack ? String(a.stack).slice(0, 400) : (typeof a === 'object' ? JSON.stringify(a).slice(0, 300) : String(a)); }
      catch (e) { return String(a); }
    }).join(' ');
    lista.push({ t: Math.round(performance.now()), tipo: tipo, txt: txt.slice(0, 600) });
  };
  ['error', 'warn'].forEach(function (k) {
    var orig = console[k];
    console[k] = function () { apuntar(k, arguments); return orig.apply(console, arguments); };
  });
  window.addEventListener('error', function (e) { apuntar('excepcion', [e.error || e.message]); });
  window.addEventListener('unhandledrejection', function (e) { apuntar('promesa', [e.reason]); });
})();

(function () {
  'use strict';

  var CSRF = new Array(65).join('a');
  try { document.cookie = 'csrf-token=' + CSRF + '; path=/'; } catch (e) {}

  // ?jugador=Otro (2026-10-21): la segunda pestaña es OTRO jugador (para ver su bote).
  var JUGADOR = (/[?&]jugador=([A-Za-z0-9_]{1,20})/.exec(location.search) || [0, 'Tester'])[1];
  var DIRECCION = '0x1111111111111111111111111111111111111111';
  // ?mundo=3 arranca en la mina, ?mundo=4 en la isla (el mundo guardado manda).
  var MUNDO = (function () {
    var m = /[?&]mundo=(\d+)/.exec(location.search);
    return m ? Number(m[1]) : 1;
  })();
  var TUTORIAL = (function () {
    var m = /[?&]tut=(\d+)/.exec(location.search);
    return m ? Number(m[1]) : 1;
  })();
  // ?exp=N (2026-10-22): la experiencia guardada; el nivel sale de ella (los mapas se abren por nivel).
  var EXP = (function () {
    var m = /[?&]exp=(\d+)/.exec(location.search);
    return m ? Number(m[1]) : 4500;
  })();
  function nivelDeExp(e) {
    var n = 0;
    while (n < 150 && e >= Math.min(200 * Math.pow(2, Math.min(n, 40)), 100 * (n + 1) * (n + 1) + 100 * (n + 1))) n++;
    return n;
  }

  var estado = {
    stats: { vida: 100, agua: 80, comida: 70, oro: 50, plata: 500, bronce: 25000, exp: EXP, invoiceIds: {} },
    // Construcción en la isla: lo colocado y las parcelas que quedan.
    construcciones: [],
    parcelas: 5,
    // El bote y los cofres (2026-10-05): cuántos hay en la mochila, su
    // factura, lo que guarda cada cofre ('gx,gy' -> [...]) y las facturas que
    // están dentro de alguno (no salen en /api/load).
    colocables: { basura: 1, cofre1: 2, cofre3: 1 },
    facturaDe: { parcela: 109, basura: 114, cofre1: 115, cofre3: 116, espantapajaros: 113 },
    cofres: {},
    enCofres: {},
    // ?palas=0 entra sin la pala de construccion (para probar que se pide).
    palas: /[?&]palas=0/.test(location.search) ? 0 : 1,
    cultivos: [],
    // (2026-11-29) Lo que siembran los compañeros en MI isla ({ plotId: 'isla_x_y', gx, gy, deNombre, ... }).
    compartidosMios: [],
    islaAria: null,
    espantapajaros: 3,
    espantas: [],
    // Las antorchas (2026-10-11): las de la mochila (factura 117) y las puestas.
    antorchas: 4,
    antorchasPuestas: [],
    // El bote (2026-10-21): en la mochila (factura 118) y los que están en el agua.
    botes: 1,
    botesPuestos: [],
    pesca: null,
    guardado: null,
    log: [],
    socketLog: [],
    errores: []
  };

  // Registro propio de errores de ESTA página (la consola del navegador
  // mezcla los de cargas anteriores).
  function apuntar(tipo, args) {
    try {
      var txt = Array.prototype.map.call(args, function (a) {
        if (a instanceof Error) return a.stack || a.message;
        if (a && typeof a === 'object') { try { return JSON.stringify(a).slice(0, 400); } catch (e) { return String(a); } }
        return String(a);
      }).join(' ');
      estado.errores.push(tipo + ': ' + txt.slice(0, 1500));
      if (estado.errores.length > 500) estado.errores.splice(0, 100);
    } catch (e) {}
  }
  // Rastreo de oyentes del DOM: quién los pone y si alguien los quita. Sirve
  // para cazar los que se quedan colgados de una escena que ya se fue.
  // Solo con ?rastrear=1: el rastreo guarda referencias fuertes a los
  // oyentes y falsearía cualquier medida de memoria con WeakRef.
  var rastrear = /[?&]rastrear=1/.test(location.search);
  var oyentesDom = new Set();
  var addNativo = EventTarget.prototype.addEventListener;
  var remNativo = EventTarget.prototype.removeEventListener;
  function esCaptura(o) { return typeof o === 'boolean' ? o : !!(o && o.capture); }
  // Con WeakRef: el rastreo no debe mantener vivo nada de lo que rastrea.
  var esObjeto = function (v) { return !!v && (typeof v === 'object' || typeof v === 'function'); };
  if (rastrear) EventTarget.prototype.addEventListener = function (tipo, fn, opts) {
    // WeakRef solo admite objetos: sin esto, un `this` raro reventaba la página.
    if (esObjeto(fn) && esObjeto(this) && !(opts && opts.once)) {
      oyentesDom.add({ t: new WeakRef(this), tipo: tipo, fn: new WeakRef(fn), cap: esCaptura(opts),
                       cuando: performance.now(),
                       pila: (new Error().stack || '').split('\n').slice(2, 6).join(' | ') });
    }
    return addNativo.call(this, tipo, fn, opts);
  };
  if (rastrear) EventTarget.prototype.removeEventListener = function (tipo, fn, opts) {
    var cap = esCaptura(opts), self = this;
    oyentesDom.forEach(function (r) {
      if (r.t.deref() === self && r.tipo === tipo && r.fn.deref() === fn && r.cap === cap) oyentesDom.delete(r);
    });
    return remNativo.call(this, tipo, fn, opts);
  };

  // ?sin=GFAmigos,GFMascota: esos módulos se cargan pero su montar() no hace
  // nada. Sirve para bisecar quién retiene una escena (con WeakRef).
  var sinMod = (location.search.match(/[?&]sin=([^&]*)/) || [])[1];
  if (sinMod) decodeURIComponent(sinMod).split(',').forEach(function (n) {
    var val;
    Object.defineProperty(window, n, {
      configurable: true, enumerable: true,
      get: function () { return val; },
      set: function (v) {
        if (v && typeof v === 'object') ['montar', 'montarEscena', 'montarPanel'].forEach(function (f) {
          if (typeof v[f] === 'function') v[f] = function () { return false; };
        });
        val = v;
      }
    });
  });

  // Intervalos vivos (solo con ?rastrear=1): quién los creó y cuándo.
  var intervalos = new Map();
  if (rastrear) {
    var siNativo = window.setInterval, ciNativo = window.clearInterval;
    window.setInterval = function (fn, ms) {
      var id = siNativo.apply(window, arguments);
      intervalos.set(id, { ms: ms, cuando: performance.now(),
                           pila: (new Error().stack || '').split('\n').slice(2, 6).join(' | ') });
      return id;
    };
    window.clearInterval = function (id) { intervalos.delete(id); return ciNativo.call(window, id); };
  }

  // setTimeout y requestAnimationFrame PENDIENTES (solo con ?rastrear=1). Un
  // setTimeout que se reprograma a sí mismo retiene lo que capture para
  // siempre; un rAF pendiente con la pestaña oculta no se dispara nunca.
  var pendientes = new Map();
  if (rastrear) {
    var stNativo = window.setTimeout, ctNativo = window.clearTimeout;
    var rafNativo = window.requestAnimationFrame, crafNativo = window.cancelAnimationFrame;
    var pila = function () { return (new Error().stack || '').split('\n').slice(3, 7).join(' | '); };
    window.setTimeout = function (fn, ms) {
      var args = Array.prototype.slice.call(arguments, 2), clave;
      var id = stNativo.call(window, function () {
        pendientes.delete(clave);
        return typeof fn === 'function' ? fn.apply(this, args) : undefined;
      }, ms);
      clave = 't' + id;
      pendientes.set(clave, { tipo: 'timeout', ms: ms, cuando: performance.now(), pila: pila() });
      return id;
    };
    window.clearTimeout = function (id) { pendientes.delete('t' + id); return ctNativo.call(window, id); };
    window.requestAnimationFrame = function (fn) {
      var clave;
      var id = rafNativo.call(window, function (t) { pendientes.delete(clave); return fn(t); });
      clave = 'r' + id;
      pendientes.set(clave, { tipo: 'raf', cuando: performance.now(), pila: pila() });
      return id;
    };
    window.cancelAnimationFrame = function (id) { pendientes.delete('r' + id); return crafNativo.call(window, id); };
  }

  var errorNativo = console.error;
  console.error = function () { apuntar('console.error', arguments); return errorNativo.apply(console, arguments); };
  window.addEventListener('error', function (ev) {
    var t = ev.target;
    if (t && t !== window && (t.src || t.href)) {
      apuntar('recurso', [(t.tagName || '') + ' ' + (t.src || t.href)]);
      return;
    }
    apuntar('window.error', [ev.message + ' @ ' + (ev.filename || '') + ':' + ev.lineno + ':' + ev.colno + (ev.error && ev.error.stack ? '\n' + ev.error.stack : '')]);
  }, true);
  window.addEventListener('unhandledrejection', function (ev) {
    apuntar('unhandledrejection', [ev.reason]);
  });

  function hueco(id, objeto, cantidad, idx) {
    return { id: id, objeto: objeto, cantidad: cantidad, IDX: idx, Manualid: objeto + '#' + idx, tipo: 'inventario' };
  }

  function partida() {
    var base = {
      posicionplayerx: 2097, posicionplayery: 2359,
      vidaPorcentaje: estado.stats.vida, aguaPorcentaje: estado.stats.agua,
      comidaPorcentaje: estado.stats.comida,
      speed: 2.7, mundo: MUNDO, moneda: estado.stats.oro, moneda_plata: estado.stats.plata,
      nivel: nivelDeExp(EXP), nivel_exp: EXP, misiones: 0, Username: JUGADOR, lenguaje: 1,
      agricultura: 1, agricultura_exp: 0, mineria: 1, mineria_exp: 0,
      deforestacion: 1, deforestacion_exp: 0, pesca: 0, pesca_exp: 0,
      cocina: 0, cocina_exp: 0, fuerza: 0, fuerza_exp: 0,
      // ?tut=22 = tutorial terminado (el HUD se ve entero). Por defecto el
      // paso 1, que es como entra un jugador nuevo.
      tutorial: TUTORIAL, petName: 'Firulais', petLevel: 6, petWins: 2, petBattles: 3,
      // La mascota con nivel propio (2026-10-03): su barra de experiencia.
      petExp: 2400, petExpBase: 2100, petExpSiguiente: 2800,
      inventory: [
        hueco(0, 'hacha_de_madera', 1, 101),
        hueco(1, 'pico_de_piedra', 1, 102),
        hueco(2, 'madera_pinos', 12, 103),
        hueco(3, 'zanahoria_buena', 5, 104),
        hueco(4, 'balde_vacio', 1, 105),
        hueco(5, 'Semillax', 10, 106),
        hueco(6, 'mineral_piedra', 8, 107),
        // Parcelas para construir en la isla (factura 109).
        hueco(7, 'parcela', estado.parcelas, 109)
      ].concat(estado.palas > 0 ? [hueco(8, 'pala_construccion', estado.palas, 110)] : [])
       .concat([hueco(9, 'cana_pescar', 1, 111), hueco(10, 'espada_madera', 1, 112),
                hueco(11, 'espantapajaros', estado.espantapajaros, 113)])
       .concat(estado.antorchas > 0 ? [hueco(15, 'antorcha', estado.antorchas, 117)] : [])
       // (2026-10-21) El bote, el arco y el bastón de mago.
       .concat(estado.botes > 0 ? [hueco(16, 'bote', estado.botes, 118)] : [])
       .concat([hueco(17, 'arco', 1, 119), hueco(18, 'baston_mago', 1, 120)])
       .concat(['basura', 'cofre1', 'cofre3'].map(function (t, k) {
         return estado.colocables[t] > 0 ? hueco(12 + k, t, estado.colocables[t], estado.facturaDe[t]) : null;
       }).filter(Boolean)),
      chest: [ { id: 0, objeto: 'palo', cantidad: 4, IDX: 108, Manualid: 'palo#108', tipo: 'cofre' } ]
    };
    if (estado.guardado) {
      Object.keys(estado.guardado).forEach(function (k) {
        if (estado.guardado[k] !== undefined && estado.guardado[k] !== null) base[k] = estado.guardado[k];
      });
    }
    // Lo guardado en un cofre de la isla no está en la mochila.
    ['inventory', 'chest'].forEach(function (k) {
      if (Array.isArray(base[k])) base[k] = base[k].filter(function (s) { return !(s && estado.enCofres[s.IDX]); });
    });
    return base;
  }

  function cuerpo(init) {
    try { return init && init.body ? JSON.parse(init.body) : {}; } catch (e) { return {}; }
  }

  // La mascota (gf-mascota.js), como la manda estadoVivo() en server2.js: 62 de vida,
  // curándose un punto cada 30 s. Y el jugador: fantasma con ?muerto=1 (o al morir).
  estado.fantasma = /[?&]muerto=1/.test(location.search);
  if (estado.fantasma) estado.stats.vida = 0;
  function estadoMascota() {
    var jug = { ghost: !!estado.fantasma, deaths: estado.fantasma ? 1 : 0, reviveCost: 30, windowEndsAt: null };
    if (estado.fantasma) jug.freeRevive = reviveGratisLibre();
    return { ok: true, pet: { health: 62, maxHealth: 100, regenEveryMs: 30000, mode: 'passive', alive: true }, player: jug };
  }

  function responder(ruta, metodo, init, consulta) {
    var b;
    if (ruta === '/ping') return { ok: true };
    if (ruta === '/api/auth/csrf-token') return { csrfToken: CSRF };
    if (ruta === '/api/auth/me') return { authenticated: true, address: DIRECCION, playerName: JUGADOR };
    if (ruta === '/api/auth/refresh') return { success: true, csrfToken: CSRF };
    if (ruta === '/api/auth/logout') return { success: true };
    if (/^\/api\/load\//.test(ruta)) {
      /* Lo ULTIMO GUARDADO manda, como en el servidor de verdad: el mundo y
         la posicion. Sin esto los viajes por la pantalla de carga (mina,
         isla, casas) volvian siempre al mundo de la URL. */
      var p = partida(), g = estado.guardado;
      if (g) {
        if (Number(g.mundo)) p.mundo = Number(g.mundo);
        if (Number.isFinite(Number(g.posicionplayerx))) p.posicionplayerx = Number(g.posicionplayerx);
        if (Number.isFinite(Number(g.posicionplayery))) p.posicionplayery = Number(g.posicionplayery);
      }
      return p;
    }
    if (/^\/api\/save\//.test(ruta) && metodo === 'POST') {
      b = cuerpo(init); estado.guardado = b; return { success: true };
    }
    if (/^\/api\/stats\/[^/]+\/sync$/.test(ruta)) return { success: true, stats: estado.stats, source: 'mock' };
    // (2026-10-20) El bronce y el VIP (ver /api/currency/*, /api/vip/* en server2.js).
    if (/^\/api\/stats\/[^/]+$/.test(ruta) && metodo === 'GET') return { stats: estado.stats };
    var PLANES_VIP = { '1m': { dias: 30, nombre: 'VIP · 1 month', precio: { oro: 5, plata: 5000, bronce: 5000000 } },
                       '3m': { dias: 90, nombre: 'VIP · 3 months', precio: { oro: 12, plata: 12000, bronce: 12000000 } },
                       '6m': { dias: 180, nombre: 'VIP · 6 months', precio: { oro: 20, plata: 20000, bronce: 20000000 } } };
    estado.vip = estado.vip || { facturas: [] };
    // (2026-11-24) ?vip=1: se entra ya con VIP (los siete reinos son solo para VIP).
    if (/[?&]vip=1/.test(location.search) && !estado.vip.facturas.length) {
      var iniVip = Date.now() - 86400000, finVip = iniVip + 30 * 86400000;
      estado.vip.facturas.push({ id: 899, dias: 30, inicio: iniVip, fin: finVip, plan: '1m', moneda: 'bronce', precio: 5000000,
                                 manualId: ['vip', 'abcd1234', Math.floor(iniVip / 1000), Math.floor(finVip / 1000), '1m', 'bronce', 5000000].join(':') });
    }
    var resumenVip = function () {
      var fin = 0, ini = null;
      estado.vip.facturas.forEach(function (f) { if (f.fin > fin) fin = f.fin; if (ini === null || f.inicio < ini) ini = f.inicio; });
      return { ok: true, activo: fin > Date.now(), inicio: ini, fin: fin || null, diasRestantes: Math.max(0, Math.ceil((fin - Date.now()) / 86400000)),
               facturas: estado.vip.facturas.slice().reverse(), planes: PLANES_VIP };
    };
    if (ruta === '/api/vip/estado') return resumenVip();
    if (/^\/api\/vip\/de\//.test(ruta)) return { ok: true, vip: true };
    if (ruta === '/api/vip/comprar' && metodo === 'POST') {
      b = cuerpo(init);
      var pl = PLANES_VIP[b.plan], precioV = pl && pl.precio[b.moneda];
      if (!pl || !precioV) return { error: 'plan_invalido' };
      if ((estado.stats[b.moneda] || 0) < precioV) return { error: 'insufficient_funds', moneda: b.moneda };
      estado.stats[b.moneda] -= precioV;
      var r0 = resumenVip(), iniV = Math.max(Date.now(), r0.activo ? r0.fin : 0), finV = iniV + pl.dias * 86400000;
      estado.vip.facturas.push({ id: 900 + estado.vip.facturas.length, dias: pl.dias, inicio: iniV, fin: finV, plan: b.plan, moneda: b.moneda, precio: precioV,
                                 manualId: ['vip', 'abcd1234', Math.floor(iniV / 1000), Math.floor(finV / 1000), b.plan, b.moneda, precioV].join(':') });
      var rv = resumenVip(); rv.stats = estado.stats; return rv;
    }
    // (2026-10-26) El mapa del mundo (/api/viaje/mapa en server2.js), con la
    // misma cuenta: dónde estás, nivel, VIP y precio por distancia en el dibujo.
    // window.__gfMockMapa404 = true simula un servidor sin estas rutas.
    if (/^\/api\/viaje\/mapa/.test(ruta)) {
      if (window.__gfMockMapa404) return { __status: 404, error: 'not_found' };
      var MM = estado.mapaMundo;
      if (!MM) return { error: 'internal_server_error', __status: 500 };
      var dondeMM = function () {
        var l = []; try { l = window.game.scene.getScenes(true); } catch (e) {}
        var sc = l.filter(function (s) { return s && s.player; })[0];
        if (!sc) return null;
        var sala = typeof sc._salaDeEscena === 'function' ? String(sc._salaDeEscena()) : (sc.sys.settings.key === 'tiendajuego' ? 'tienda' : 'game');
        var pt = function (id) { return (MM.destinos.filter(function (d) { return d.id === id; })[0] || MM.destinos[0]).px; };
        if (sala === 'tienda') return pt('pueblo_tienda');
        if (sala.indexOf('casa:') === 0) return pt(sala === 'casa:cabana_monte' ? 'salvaje_cabana' : 'pueblo_' + sala.slice(5));
        if (sala.indexOf('isla') === 0) return pt('isla');
        var r = MM.regiones.filter(function (x) { return x.sala === sala; })[0];
        if (!r) return pt('pueblo');
        return [Math.round(r.rect[0] + Math.max(0, Math.min(1, sc.player.x / r.mapa[0])) * r.rect[2]),
                Math.round(r.rect[1] + Math.max(0, Math.min(1, sc.player.y / r.mapa[1])) * r.rect[3])];
      };
      var NIVEL_MM = { mina: 2, salvaje: 4, desierto: 5, cementerio: 6, tundra: 7, glaciar: 8, caverna: 9, pradera: 10,
                       puerto: 11, pantano: 12, aldor: 13, colinas: 14, selva: 15, volcan: 16, hongos: 17 };
      var estadoMM = function () {
        var yo = dondeMM(), nivel = nivelDeExp(estado.stats.exp || EXP), vip = resumenVip().activo, ds = {};
        MM.destinos.forEach(function (d) {
          var dist = yo ? Math.hypot(d.px[0] - yo[0], d.px[1] - yo[1]) : 0, nm = NIVEL_MM[d.sala] || 0;
          ds[d.id] = { precio: yo ? Math.max(100, Math.min(6000, Math.round((100 + dist * 2.5) / 10) * 10)) : null, nivelMin: nm,
                       bloqueo: nivel < nm ? 'nivel' : (d.vip && !vip ? 'vip' : null), aqui: !!yo && dist < 14 };
        });
        return { ok: true, aqui: yo, nivel: nivel, vip: vip, destinos: ds, bronce: estado.stats.bronce };
      };
      if (ruta === '/api/viaje/mapa' && metodo === 'GET') return estadoMM();
      if (ruta === '/api/viaje/mapa' && metodo === 'POST') {
        b = cuerpo(init);
        var dMM = MM.destinos.filter(function (d) { return d.id === b.destino; })[0];
        if (!dMM) return { error: 'destino_desconocido', __status: 400 };
        var eMM = estadoMM(), iMM = eMM.destinos[dMM.id];
        if (!eMM.aqui) return { error: 'sin_posicion', __status: 409 };
        if (iMM.aqui) return { error: 'ya_estas_aqui', __status: 409 };
        if (iMM.bloqueo === 'nivel') return { error: 'nivel_bajo', nivelMinimo: iMM.nivelMin, nivel: eMM.nivel, __status: 403 };
        if (iMM.bloqueo === 'vip') return { error: 'vip_required', __status: 403 };
        if (Number.isFinite(Number(b.precio)) && iMM.precio > Number(b.precio)) return { error: 'precio_cambio', precio: iMM.precio, __status: 409 };
        if (estado.stats.bronce < iMM.precio) return { error: 'insufficient_funds', need: iMM.precio, have: estado.stats.bronce, __status: 400 };
        estado.stats.bronce -= iMM.precio;
        var billete = 'b' + Date.now();
        estado.billetesMM = estado.billetesMM || {};
        estado.billetesMM[billete] = iMM.precio;
        return { ok: true, precio: iMM.precio, billete: billete, stats: estado.stats,
                 destino: { id: dMM.id, mundo: dMM.mundo, x: dMM.destino ? dMM.destino[0] : null, y: dMM.destino ? dMM.destino[1] : null } };
      }
      if (ruta === '/api/viaje/mapa/devolver' && metodo === 'POST') {
        b = cuerpo(init);
        var pMM = estado.billetesMM && estado.billetesMM[b.billete];
        if (!pMM) return { error: 'billete_no_valido', __status: 404 };
        delete estado.billetesMM[b.billete];
        estado.stats.bronce += pMM;
        return { ok: true, devuelto: pMM, stats: estado.stats };
      }
    }
    /* (2026-10-28) LA ECONOMÍA, 2.ª PARTE (server2.js): la hora del servidor, los
       precios de hoy de la tienda, el historial de un objeto (panel "Price
       history"), lo que cuesta fundir y craftear y la quema de la basura.
       ?precios=0 = servidor viejo (404). El trigo (Semillax2) va en BRONCE para
       probar un objeto con precio en bronce. */
    // (2026-11-02) Las misiones diarias, para probar el panel (cerrar a medias, HUD, tirón).
    // (2026-11-28) Diez, como las automáticas de server2.js (GF_MISIONES_DIARIAS).
    var mMision = /^\/api\/missions\/daily\/(granjero|guardian)\/\d{4}-\d{2}-\d{2}$/.exec(ruta);
    if (mMision) {
      estado.misiones = estado.misiones || { hechas: [] };
      var listaM = [
        ['entregar', 'zanahoria_buena', 1, 'Bring 1 Carrots', 'Bring me a carrot.'],
        ['cazar', 'lobo_salvaje', 3, 'Defeat 3 Shadow Wolves', 'Monsters keep scaring the animals at night. Clear them out and come back to Joe.'],
        ['entregar', 'madera_pinos', 8, 'Bring 8 Pine Wood', 'The barn is running low. Joe will pay well for a full delivery.'],
        ['entregar', 'tomate_buena', 5, 'Bring 5 Tomatoes', 'Market day is coming and Joe is short on stock. Help him out!'],
        ['cazar', 'arana_salvaje', 4, 'Defeat 4 Thorn Spiders', 'Something has been raiding the crops. Hunt them down for Joe.'],
        ['entregar', 'mineral_piedra', 6, 'Bring 6 Stone', 'Farmer Joe needs supplies for the farm. Bring them before the day ends.'],
        ['entregar', 'trigo_buena', 7, 'Bring 7 Wheat', 'The barn is running low. Joe will pay well for a full delivery.'],
        ['cazar', '*', 8, 'Defeat 8 monsters', 'Joe wants the roads safe for the farmers. Thin out the beasts.'],
        ['entregar', 'calabaza_buena', 3, 'Bring 3 Pumpkins', 'Market day is coming and Joe is short on stock. Help him out!'],
        ['cazar', 'golem_salvaje', 2, 'Defeat 2 Stone Golems', 'Monsters keep scaring the animals at night. Clear them out and come back to Joe.']
      ].map(function (m, i) {
        var o = { missionId: 'auto' + (i + 1) + '_prueba_0', tipo: m[0], requiredAmount: m[2], expReward: 40 + i * 10, silverReward: 10 + i * 5,
                  bronzeReward: 200 + i * 70, texts: { 'en-US': { title: m[3], description: m[4] } } };
        if (m[0] === 'cazar') { o.monstruo = m[1]; o.itemId = 'caza_' + (m[1] === '*' ? 'todos' : m[1]); } else o.itemId = m[1];
        return o;
      });
      return { success: true, npcId: mMision[1], resetInfo: { hoursUntilReset: 9 }, missions: listaM,
        userProgress: { completedCount: estado.misiones.hechas.length, completedMissions: estado.misiones.hechas.map(function (id) { return { missionId: id }; }) } };
    }
    if (ruta === '/api/missions/daily/complete' && metodo === 'POST') {
      var bMision = cuerpo(init);
      estado.misiones = estado.misiones || { hechas: [] };
      estado.misionesPedidas = (estado.misionesPedidas || []).concat([bMision]);
      if (!bMision.npcId) return { __status: 400, errors: [{ msg: 'npcId' }] };
      if (estado.misiones.hechas.indexOf(bMision.missionId) >= 0) return { __status: 409, error: 'already_completed' };
      estado.misiones.hechas.push(bMision.missionId);
      return { success: true, missionId: bMision.missionId, completedCount: estado.misiones.hechas.length, stats: estado.stats,
               rewards: { exp: 40, silver: 5, silverPrometido: 5, gold: 0, goldPrometido: 0, bronze: 0, bronzePrometido: 0, item: null } };
    }
    // (2026-11-25) El regalo del tutorial, con la regla de server2.js (TUTORIAL_SEMILLAS_GRATIS):
    // 4 bolsas de zanahoria y 10 piezas de crafteo sin comisión mientras el paso sea 0..7, 20 o 21.
    // (2026-11-28) Y una regadera, unas tijeras y un hacha de madera.
    if (ruta === '/api/tutorial/gratis') {
      var pasoT = Number(TUTORIAL), activoT = Number.isInteger(pasoT) && pasoT >= 0 && pasoT <= 21 && !(pasoT >= 8 && pasoT < 20);
      var regaloT = { Semillax: 4, Regaderax: 1, Tijerasx: 1, hacha_de_madera: 1 }, quedanT = {};
      Object.keys(regaloT).forEach(function (id) {
        var usadas = (estado.comprasNpc || []).filter(function (c) { return c.op === 'compra' && c.itemId === id; })
          .reduce(function (s, c) { return s + (Number(c.cantidad) || 0); }, 0);
        quedanT[id] = activoT ? Math.max(0, regaloT[id] - usadas) : 0;
      });
      var hechosT = (estado.recetasPedidas || []).reduce(function (s, c) { return s + (Number(c.quantity) || 0); }, 0);
      return { ok: true, activo: activoT, semillas: quedanT, crafteos: activoT ? Math.max(0, 10 - hechosT) : 0 };
    }
    // (2026-11-25) El hambre y la sed, con la regla de server2.js (gfMetabolismo): cada minuto
    // jugado la comida baja 2 o 3 y el agua 1 o 2; más de 3 minutos sin leer = no estaba.
    // ?minuto=ms acorta el minuto para verlo en la prueba.
    if (ruta === '/api/player/vitals') {
      var minutoV = Math.max(1000, Number((/[?&]minuto=(\d+)/.exec(location.search) || [])[1]) || 60000), ahoraV = Date.now();
      var hV = estado.hambre || (estado.hambre = { desde: ahoraV });
      if (ahoraV - hV.desde > 3 * minutoV) hV.desde = ahoraV;
      var mV = Math.floor((ahoraV - hV.desde) / minutoV);
      if (mV > 0) {
        hV.desde += mV * minutoV;
        for (var iV = 0; iV < mV; iV++) {
          estado.stats.comida = Math.max(0, estado.stats.comida - (2 + Math.floor(Math.random() * 2)));
          estado.stats.agua = Math.max(0, estado.stats.agua - (1 + Math.floor(Math.random() * 2)));
        }
      }
      return { ok: true, stats: { vida: estado.stats.vida, agua: estado.stats.agua, comida: estado.stats.comida }, poisoned: false };
    }
    // (2026-11-02) Tienda, crafteo y vaca, para probar los paneles de Martha y de Tobias.
    if (ruta === '/api/economia/tienda' && metodo === 'POST') {
      var bT = cuerpo(init);
      estado.comprasNpc = (estado.comprasNpc || []).concat([bT]);
      return { ok: true, confirmadas: bT.cantidad, fee: 1, stats: estado.stats, ref: bT.ref };
    }
    if (ruta === '/api/inventory/reconcile' && metodo === 'POST') return { success: true };
    if (ruta === '/api/craft/pending') return { ok: true, rows: [] };
    if (ruta === '/api/craft/execute' && metodo === 'POST') {
      var bC = cuerpo(init), catC = window.GFPlantCatalog, recC = (catC.recipes || []).find(function (r) { return r.id === bC.recipeId; });
      estado.recetasPedidas = (estado.recetasPedidas || []).concat([bC]);
      // (2026-11-29) Comer o beber (consume_<objeto>), como el crafteo autoritativo: sube la barra y no acuña nada.
      var conC = /^consume_/.test(String(bC.recipeId)) && (catC.consumables || []).find(function (r) { return r.id === bC.recipeId; });
      if (conC) {
        var statC = conC.consume && conC.consume.stat || 'comida', qC = Math.max(1, Number(bC.quantity) || 1);
        estado.stats[statC] = Math.min(100, (Number(estado.stats[statC]) || 0) + (Number(conC.consume && conC.consume.gain) || 1) * qC);
        estado.comidas = (estado.comidas || []).concat([{ recipeId: conC.id, quantity: qC }]);
        return { ok: true, status: 'completed', recipeId: conC.id, quantity: qC, itemId: null, resultQuantity: 0, fee: 0,
                 sourceInvoices: [], rewards: [], stats: estado.stats };
      }
      if (!recC) return { __status: 400, error: 'craft_invalid_request' };
      estado.factura = (estado.factura || 50000) + 1;
      return { ok: true, status: 'completed', recipeId: recC.id, quantity: bC.quantity, itemId: recC.itemId, resultQuantity: recC.quantity * bC.quantity, fee: 100,
               sourceInvoices: [], rewards: [{ itemId: recC.itemId, invoiceId: estado.factura, manualId: 'cf:' + estado.factura, quantity: recC.quantity * bC.quantity, newTotal: recC.quantity * bC.quantity }], stats: estado.stats };
    }
    if (ruta === '/api/granja/ordenar' && metodo === 'POST') {
      estado.ordenes = (estado.ordenes || 0) + 1;
      if (estado.ordenes % 2 === 1) return { ok: true, leche: false, esperaMs: 300 };
      estado.factura = (estado.factura || 50000) + 1;
      return { ok: true, leche: true, esperaMs: 300, status: 'completed', recipeId: 'ordenar_vaca', quantity: 1, itemId: 'balde_leche', resultQuantity: 1,
               sourceInvoices: [], rewards: [{ itemId: 'balde_leche', invoiceId: estado.factura, manualId: 'cf:' + estado.factura, quantity: 1, newTotal: 1 }], stats: estado.stats };
    }
    if (ruta === '/api/tiempo') return { ok: true, ahora: Date.now() };
    // La mascota (gf-mascota.js), como la manda estadoVivo() en server2.js:
    // 62 de vida, curándose un punto cada 30 s.
    if (ruta === '/api/pet/state') return estadoMascota();
    /* (2026-11-29) Morir y revivir, como /api/player/death y /api/player/revive: ?muerto=1
       entra siendo fantasma. Con { grupo: true } se gasta el revivir gratis del grupo
       (uno al día, en un grupo de 2 o más; ver equiposFalsos). */
    if (ruta === '/api/player/death' && metodo === 'POST') {
      estado.fantasma = true; estado.stats.vida = 0;
      return estadoMascota();
    }
    if (ruta === '/api/player/revive' && metodo === 'POST') {
      b = cuerpo(init);
      if (!estado.fantasma) return Object.assign({ __status: 409, error: 'no_estas_muerto' }, estadoMascota());
      var precioRv = 30;
      if (b.grupo === true) {
        if (!reviveGratisLibre()) return Object.assign({ __status: 409, error: 'sin_revivir_gratis' }, estadoMascota());
        equipos().reviveUsado = true;
        precioRv = 0;
      }
      if ((estado.stats.plata || 0) < precioRv) return Object.assign({ __status: 409, error: 'plata_insuficiente', precio: precioRv, plata: estado.stats.plata }, estadoMascota());
      estado.stats.plata -= precioRv; estado.stats.vida = 100; estado.fantasma = false;
      return Object.assign(estadoMascota(), { paid: precioRv, free: b.grupo === true, stats: Object.assign({}, estado.stats) });
    }
    if (/^\/api\/economia\/(precios|precio\/|servicio|quema\/)/.test(ruta)) {
      if (/[?&]precios=0/.test(location.search)) return { __status: 404, error: 'not_found' };
      var PRECIOS_HOY = {
        Semillax: { compra: 11, venta: 6, moneda: 'plata', base: { compra: 10, venta: 5, moneda: 'plata' }, demanda: 1.02, cambiado: false },
        Semillax1: { compra: 16, venta: 8, moneda: 'plata', base: { compra: 15, venta: 7, moneda: 'plata' }, demanda: 1, cambiado: false },
        Semillax2: { compra: 9000, venta: 4000, moneda: 'bronce', base: { compra: 9000, venta: 4000, moneda: 'bronce' }, demanda: 1, cambiado: true },
        tomate_buena: { compra: 30, venta: 21, moneda: 'plata', base: { compra: 28, venta: 20, moneda: 'plata' }, demanda: 1.05, cambiado: false },
        cofre1: { compra: 2, venta: 1, moneda: 'oro', base: { compra: 2, venta: 1, moneda: 'oro' }, demanda: 1, cambiado: false }
      };
      if (ruta === '/api/economia/precios') return { ok: true, version: 1700000000000, dia: new Date().toISOString().slice(0, 10), indice: 1.031, ahora: Date.now(), items: PRECIOS_HOY };
      var mP = ruta.match(/^\/api\/economia\/precio\/([A-Za-z0-9_]+)$/);
      if (mP) {
        var idP = mP[1], hoyP = PRECIOS_HOY[idP] || { compra: 0, venta: 5000, moneda: 'bronce', base: { compra: 0, venta: 5000, moneda: 'bronce' }, demanda: 1, cambiado: false };
        var histP = [], tiendaP = [], ventasP = [], semP = 0;
        for (var c = 0; c < idP.length; c++) semP += idP.charCodeAt(c);
        for (var dP = 89; dP >= 0; dP--) {
          var tP = Date.now() - dP * 86400000 - 3600000 * 3;
          var fP = 1 + Math.sin((dP + semP) / 9) * 0.04 - dP * 0.0004;
          histP.push({ t: new Date(tP).toISOString(), compra: hoyP.compra ? Math.max(1, Math.round(hoyP.base.compra * fP)) : 0,
                       venta: Math.max(1, Math.round(hoyP.base.venta * fP)), moneda: hoyP.moneda, indice: fP, demanda: 1, motivo: 'diario' });
          if (dP < 30) tiendaP.push({ dia: new Date(tP).toISOString().slice(0, 10), compras: (dP * 7 + semP) % 9, ventas: (dP * 5 + semP) % 6 });
          if (dP % 3 === 0) ventasP.push({ t: new Date(tP + 7200000).toISOString(), precio: Math.max(1, Math.round((hoyP.moneda === 'oro' ? 1 : hoyP.moneda === 'bronce' ? 0.001 : 1) * hoyP.base.venta * (fP + 0.1))), cantidad: 1 + dP % 4, moneda: hoyP.moneda === 'oro' ? 'oro' : 'plata' });
        }
        return { ok: true, itemId: idP, ahora: Date.now(), indice: 1.031, version: 1700000000000, actual: Object.assign({ tienda: !!PRECIOS_HOY[idP], sigueIndice: true }, hoyP),
                 valorBronce: (hoyP.venta || 5) * (hoyP.moneda === 'oro' ? 1e6 : hoyP.moneda === 'plata' ? 1000 : 1), historial: histP,
                 p2p: { resumen: { n: ventasP.length, mediana: hoyP.venta * 1100, min: hoyP.venta * 900, max: hoyP.venta * 1400, volumen: 40 }, ventas: ventasP }, tienda: tiendaP };
      }
      var tarifaP = function (tipo, itemId, q) { return Math.max(50, Math.round((itemId === 'mineral_hierro' ? 45000 : itemId === 'mineral_cobre' ? 25000 : 6000) * (tipo === 'fundir' ? 0.05 : 0.04) * (q || 1))); };
      if (ruta === '/api/economia/servicio/precio') {
        var qs = new URLSearchParams(consulta || '');
        return { ok: true, tipo: qs.get('tipo'), itemId: qs.get('itemId'), cantidad: Number(qs.get('cantidad')) || 1, bronce: tarifaP(qs.get('tipo'), qs.get('itemId'), Number(qs.get('cantidad')) || 1), indice: 1.031 };
      }
      if (ruta === '/api/economia/servicio' && metodo === 'POST') {
        b = cuerpo(init);
        var costeP = tarifaP(b.tipo, b.itemId, b.cantidad);
        estado.cobrosServicio = estado.cobrosServicio || {};
        if (estado.cobrosServicio[b.ref]) return { ok: true, repetido: true, bronce: costeP, stats: estado.stats };
        var tieneP = (estado.stats.oro || 0) * 1e6 + (estado.stats.plata || 0) * 1000 + (estado.stats.bronce || 0);
        if (tieneP < costeP || /[?&]sinbronce=1/.test(location.search)) return { __status: 409, error: 'saldo_insuficiente', bronce: costeP, message: 'You need ' + costeP + ' Bronze for this.' };
        var deB = Math.min(estado.stats.bronce || 0, costeP), faltaP = costeP - deB;
        estado.stats.bronce = (estado.stats.bronce || 0) - deB;
        if (faltaP > 0) { var rotas = Math.ceil(faltaP / 1000); estado.stats.plata -= rotas; estado.stats.bronce += rotas * 1000 - faltaP; }
        estado.cobrosServicio[b.ref] = costeP;
        return { ok: true, bronce: costeP, stats: estado.stats };
      }
      if (ruta === '/api/economia/servicio/devolver' && metodo === 'POST') {
        b = cuerpo(init);
        var devP = estado.cobrosServicio && estado.cobrosServicio[b.ref];
        if (!devP) return { ok: false, motivo: 'nada_que_devolver' };
        delete estado.cobrosServicio[b.ref];
        estado.stats.bronce = (estado.stats.bronce || 0) + devP;
        return { ok: true, bronce: devP, stats: estado.stats };
      }
      if (ruta === '/api/economia/quema/basura' && metodo === 'POST') {
        b = cuerpo(init);
        estado.quemas = (estado.quemas || []).concat(b.items || []);
        return { ok: true, bronce: (b.items || []).reduce(function (s, x) { return s + (x.cantidad || 0) * 3000; }, 0) };
      }
    }
    // (2026-10-26) La economía (/api/economia/estado) y la compra de oro con zkLTC
    // (/api/currency/oro/*), como server2.js. ?economia=0 = servidor viejo (404).
    if (ruta === '/api/economia/estado' || /^\/api\/currency\/oro\//.test(ruta)) {
      if (/[?&]economia=0/.test(location.search)) return { __status: 404, error: 'not_found' };
      if (!estado.economia) {
        var serieE = [], masa0 = 9e9;
        for (var iE = 29; iE >= 0; iE--) {
          var infE = Math.sin(iE / 4) * 0.012 + (iE < 6 ? 0.018 : 0.004);
          masa0 = masa0 * (1 + infE);
          serieE.push({ dia: new Date(Date.now() - iE * 86400000).toISOString().slice(0, 10), precio: 0.001 * (1 + (29 - iE) * 0.004),
                        inflacion1: iE === 29 ? null : infE, oro: Math.round(4000 + (29 - iE) * 35), plata: Math.round(2.1e6 * (1 + (29 - iE) * 0.006)),
                        bronce: Math.round(6.5e8 * (1 + (29 - iE) * 0.011)), masa: Math.round(masa0), jugadores: 120 + (29 - iE),
                        // (2026-10-28) La 2.ª parte: la hora exacta de la foto, la inflación neta, el índice y lo quemado.
                        actualizado: new Date(Date.now() - iE * 86400000 - (iE % 5) * 3600000).toISOString(),
                        inflacionNeta7: iE > 25 ? null : infE * 4.2 - 0.004, indice: 1 + (29 - iE) * 0.001,
                        quemadoMonedas: (iE * 7919) % 30000, quemadoObjetos: (iE * 3571) % 90000 });
        }
        estado.economia = { serie: serieE, compras: {}, comprado: 0 };
      }
      var E = estado.economia, ultE = E.serie[E.serie.length - 1];
      var pub = { ok: true, dia: ultE.dia, moneda: 'zkLTC', chainId: 4441, precioOro: { zkltc: ultE.precio, gwei: Math.round(ultE.precio * 1e9), base: 0.001 },
                  salud: 'caliente', inflacion1: ultE.inflacion1, inflacion7: 0.11,
                  masa: { oro: ultE.oro, plata: ultE.plata, bronce: ultE.bronce, total: ultE.masa, jugadores: ultE.jugadores },
                  tope: 163, compra: { activa: true, destino: '0x' + 'c'.repeat(40), minimo: 1 },
                  comisiones: { mercadoBps: 500, circularBps: 150, juegoBps: 350, cambioBps: { oro: 100, plata: 200, bronce: 300 } },
                  tesoros: { circular: 1834560, juego: 4275000, reserva: 960000 }, serie: E.serie, ahora: Date.now(), indice: 1.031,
                  inflacionNeta7: ultE.inflacionNeta7 };
      if (ruta === '/api/economia/estado') return pub;
      // (2026-10-27) El historial de recargas con su tx, y reclamar con el hash (como server2.js).
      if (!E.historial) {
        var hEj = function (n) { return '0x' + String(n).repeat(64).slice(0, 64); };
        E.historial = [
          { id: 'h3', oro: 40, oroDado: 0, zkltc: 0.0446, pagado: 0.0446, estado: 'pagada', txHash: hEj('3c'), motivo: '', creada: new Date(Date.now() - 3600000).toISOString() },
          { id: 'h2', oro: 10, oroDado: 0, zkltc: 0.0111, pagado: 0, estado: 'fallida', txHash: hEj('2b'), motivo: 'otro_destino', creada: new Date(Date.now() - 2 * 86400000).toISOString() },
          { id: 'h1', oro: 25, oroDado: 25, zkltc: 0.0279, pagado: 0.0279, estado: 'acreditada', txHash: hEj('1a'), motivo: '', creada: new Date(Date.now() - 5 * 86400000).toISOString() }
        ];
      }
      if (ruta === '/api/currency/oro/estado') return { ok: true, comprado: E.comprado, tope: 163, quedan: 163 - E.comprado, precioOro: pub.precioOro, compra: pub.compra, pendientes: [], historial: E.historial };
      if (ruta === '/api/currency/oro/reclamar' && metodo === 'POST') {
        b = cuerpo(init);
        var hR = String(b.txHash || '').toLowerCase();
        if (!/^0x[0-9a-f]{64}$/.test(hR)) return { __status: 400, error: 'hash_invalido' };
        var yaR = E.historial.filter(function (x) { return x.txHash === hR; })[0];
        if (yaR && yaR.estado === 'acreditada') return { ok: true, repetida: true, oro: yaR.oroDado, stats: estado.stats };
        if (/f$/.test(hR)) return { __status: 409, error: 'otra_cartera', message: 'That payment came from another wallet.' };
        var oroR = yaR ? yaR.oro : 5;
        if (yaR) { yaR.estado = 'acreditada'; yaR.oroDado = oroR; yaR.motivo = ''; yaR.reclamada = true; }
        else E.historial.unshift({ id: 'r' + Date.now(), oro: oroR, oroDado: oroR, zkltc: oroR * ultE.precio, pagado: oroR * ultE.precio, estado: 'acreditada', txHash: hR, motivo: '', creada: new Date().toISOString(), reclamada: true });
        estado.stats.oro += oroR;
        return { ok: true, oro: oroR, pagado: oroR * ultE.precio, stats: estado.stats };
      }
      if (ruta === '/api/currency/oro/cotizar' && metodo === 'POST') {
        b = cuerpo(init);
        var oroQ = Math.floor(Number(b.oro) || 0);
        if (!(oroQ >= 1)) return { __status: 400, error: 'cantidad_invalida', minimo: 1 };
        if (E.comprado + oroQ > 163) return { __status: 429, error: 'tope_diario', tope: 163, comprado: E.comprado, quedan: 163 - E.comprado };
        var idQ = Math.random().toString(16).slice(2, 14).padEnd(24, '0');
        E.compras[idQ] = oroQ;
        return { ok: true, id: idQ, oro: oroQ, wei: String(BigInt(Math.round(ultE.precio * 1e9)) * 1000000000n * BigInt(oroQ)), zkltc: ultE.precio * oroQ,
                 precioOro: ultE.precio, destino: pub.compra.destino, chainId: 4441, caduca: new Date(Date.now() + 900000).toISOString() };
      }
      if (ruta === '/api/currency/oro/confirmar' && metodo === 'POST') {
        b = cuerpo(init);
        var oroC = E.compras[b.id];
        if (!oroC) return { __status: 404, error: 'cotizacion_no_encontrada' };
        delete E.compras[b.id]; E.comprado += oroC; estado.stats.oro += oroC;
        E.historial.unshift({ id: b.id, oro: oroC, oroDado: oroC, zkltc: ultE.precio * oroC, pagado: ultE.precio * oroC, estado: 'acreditada',
                              txHash: String(b.txHash || '').toLowerCase(), motivo: '', creada: new Date().toISOString() });
        return { ok: true, oro: oroC, pagado: ultE.precio * oroC, tarde: false, stats: estado.stats };
      }
    }
    if (ruta === '/api/currency/weekly') {
      estado.semanal = estado.semanal || {};
      var g = {};
      [['gold', 2000], ['silver', 1000], ['bronze', 1000]].forEach(function (k) { g[k[0]] = { amount: k[1], available: !estado.semanal[k[0]], msLeft: estado.semanal[k[0]] ? 6 * 86400000 : 0 }; });
      return { gifts: g, periodMs: 7 * 86400000 };
    }
    if (ruta === '/api/currency/weekly/claim' && metodo === 'POST') {
      b = cuerpo(init);
      estado.semanal = estado.semanal || {};
      if (estado.semanal[b.kind]) return { error: 'already_claimed', msLeft: 6 * 86400000 };
      estado.semanal[b.kind] = true;
      var statK = { gold: 'oro', silver: 'plata', bronze: 'bronce' }[b.kind], amt = { gold: 2000, silver: 1000, bronze: 1000 }[b.kind];
      estado.stats[statK] += amt;
      return { ok: true, kind: b.kind, amount: amt, stats: estado.stats };
    }
    if (ruta === '/api/currency/exchange' && metodo === 'POST') {
      b = cuerpo(init);
      var q = Math.floor(Number(b.amount) || 0);
      // (2026-10-26) La comisión, como gfComisionCambio: 1 % al dar oro, 2 % plata, 3 % bronce,
      // cobrada en la moneda pequeña del par.
      var bpsX = { goldToSilver: 100, silverToGold: 200, silverToBronze: 200, bronzeToSilver: 300 }[b.direction] || 0;
      var feeX = q ? Math.max(1, Math.ceil(q * 1000 * bpsX / 10000)) : 0;
      if (b.direction === 'silverToBronze') { if (estado.stats.plata < q) return { error: 'insufficient_silver' }; estado.stats.plata -= q; estado.stats.bronce += q * 1000 - feeX; }
      else if (b.direction === 'bronzeToSilver') { if (estado.stats.bronce < q * 1000 + feeX) return { error: 'insufficient_bronze' }; estado.stats.bronce -= q * 1000 + feeX; estado.stats.plata += q; }
      else if (b.direction === 'silverToGold') { if (estado.stats.plata < q * 1000 + feeX) return { error: 'insufficient_silver' }; estado.stats.plata -= q * 1000 + feeX; estado.stats.oro += q; }
      else { if (estado.stats.oro < q) return { error: 'insufficient_gold' }; estado.stats.oro -= q; estado.stats.plata += q * 1000 - feeX; }
      return { ok: true, stats: estado.stats, fee: { moneda: /Bronze|bronze/.test(b.direction) ? 'bronce' : 'plata', cantidad: feeX, bps: bpsX } };
    }
    // El botín de los monstruos (ver /api/monstruos/* en server2.js).
    if (ruta === '/api/monstruos/derrotado' && metodo === 'POST') {
      b = cuerpo(init);
      var BOT = { serpiente_mina: [['mineral_piedra_cobre', 3], ['carbon', 4], ['mineral_piedra_hierro', 2]] }[b.tipo] ||
                [['mineral_piedra', 2], ['madera_pinos', 3]];
      estado.botin = estado.botin || {};
      var lista = BOT.map(function (x, i) {
        var id = 'b' + Date.now().toString(36) + i;
        estado.botin[id] = { itemId: x[0], cantidad: x[1] };
        return { id: id, itemId: x[0], cantidad: x[1] };
      });
      estado.derrotados = (estado.derrotados || []).concat([b.tipo]);
      /* (2026-10-22) Las monedas del tesoro ("EL TESORO" en server2.js): en el
         mock caen siempre (?tesoro=0 las quita), 1.250 de bronce. */
      if (!/[?&]tesoro=0/.test(location.search)) {
        var idT = 't' + Date.now().toString(36);
        estado.botin[idT] = { itemId: 'moneda_bronce', cantidad: 1250, incentivo: true };
        lista.push({ id: idT, itemId: 'moneda_bronce', cantidad: 1250, moneda: 'bronce', incentivo: true });
      }
      return { ok: true, tipo: b.tipo, exp: 450, expTotal: 4500 + 450 * estado.derrotados.length, botin: lista, caducaMs: 600000 };
    }
    // Las invitaciones (ver /api/invitaciones/* en server2.js).
    if (ruta === '/api/invitaciones/mia') {
      estado.inv = estado.inv || { discord: '', invitadoPor: null };
      return { ok: true, codigo: 'K7QW2MZP', wallet: DIRECCION.toLowerCase(), invitadoPor: estado.inv.invitadoPor,
               invitados: [{ nombre: 'Bram', nivel: 9, desde: Date.now() - 86400000 * 3, horas: 5.2, activo: true },
                           { nombre: 'Cid', nivel: 2, desde: Date.now() - 86400000, horas: 0.2, activo: false }],
               total: 2, activos: 1, discord: estado.inv.discord, puedeReclamar: !estado.inv.invitadoPor, diasParaReclamar: 14 };
    }
    if (ruta === '/api/invitaciones/reclamar' && metodo === 'POST') {
      b = cuerpo(init);
      estado.inv = estado.inv || { discord: '', invitadoPor: null };
      estado.reclamos = (estado.reclamos || []).concat([b.codigo]);
      if (b.codigo === 'K7QW2MZP') return { error: 'propio', message: 'You cannot use your own invite code.' };
      if (estado.inv.invitadoPor) return { error: 'ya_invitado', message: 'You already joined with an invite.' };
      estado.inv.invitadoPor = { nombre: 'Aria', wallet: '0x1234567890abcdef1234567890abcdef12345678', desde: Date.now() };
      return { ok: true, invitadoPor: estado.inv.invitadoPor };
    }
    if (ruta === '/api/invitaciones/discord' && metodo === 'POST') {
      b = cuerpo(init);
      estado.inv = estado.inv || { discord: '', invitadoPor: null };
      if (b.discord && !/^[a-z0-9_.]{2,32}$/i.test(b.discord)) return { error: 'discord_invalido', message: 'Use your Discord username: 2-32 letters, numbers, dots or underscores.' };
      estado.inv.discord = b.discord;
      return { ok: true, discord: b.discord };
    }
    // (2026-10-27) El registro de la tienda (/api/tienda/registro) y el perfil de otro jugador.
    if (ruta === '/api/tienda/registro' && metodo === 'POST') {
      estado.registroTienda = (estado.registroTienda || []).concat([cuerpo(init)]);
      return { ok: true };
    }
    if (/^\/api\/player\/profile\//.test(ruta)) {
      return { ok: true, profile: { playerName: 'Rosa', username: 'Rosalind', address: '0x' + '7'.repeat(40), nivel: 11, exp: 15000, online: true,
        vip: { activo: true, fin: new Date(Date.now() + 12 * 86400000).toISOString(), diasRestantes: 12 },
        skillLevels: { strength: 3, defense: 2, wisdom: 0, patience: 1, farming: 4, woodcutting: 0, fishing: 2, combat: 1 },
        petName: 'Mochi', petLevel: 4, jugado: '12h 3m', sesiones: 30, creadoEn: new Date(Date.now() - 40 * 86400000).toISOString(),
        antiguedad: '40 days', ultimaVez: new Date().toISOString(), oro: 3, plata: 120 } };
    }
    // El suelo del mapa salvaje (ver /api/salvaje/* en server2.js).
    if (ruta === '/api/salvaje/suelo') {
      estado.suelo = estado.suelo || {};
      return { ok: true, lista: Object.keys(estado.suelo).map(function (k) { return estado.suelo[k]; }), ahora: Date.now() };
    }
    if (ruta === '/api/salvaje/soltar' && metodo === 'POST') {
      b = cuerpo(init);
      estado.suelo = estado.suelo || {};
      var mt = { id: 's' + Date.now().toString(36), itemId: b.itemId, cantidad: Math.max(1, Number(b.cantidad) || 1),
                 x: Math.round(b.x), y: Math.round(b.y), deNombre: 'Tester', caducaEn: Date.now() + 300000 };   // SUELO_CADUCA_MS: 5 min
      estado.soltados = (estado.soltados || []).concat([b]);
      var gastadoS = { itemId: b.itemId, invoiceId: b.invoiceId, manualId: 'x', cantidadRestante: 0 };
      // (2026-10-19) Con ticket, como el servidor nuevo: contesta ya y la
      // "cadena" (1,2 s por trabajo, uno detrás de otro) avisa por el socket.
      if (b.ticket) {
        enColaFalsa(function () {
          estado.suelo[mt.id] = mt;
          try { window.globalSocket._fire('suelo:nuevo', mt); } catch (e) {}
          try { window.globalSocket._fire('suelo:soltado', { ticket: b.ticket, ok: true, monton: mt, gastado: gastadoS }); } catch (e) {}
        });
        return { ok: true, pendiente: true, ticket: b.ticket };
      }
      estado.suelo[mt.id] = mt;
      setTimeout(function () { try { window.globalSocket._fire('suelo:nuevo', mt); } catch (e) {} }, 30);
      return { ok: true, monton: mt, gastado: gastadoS };
    }
    if (ruta === '/api/salvaje/recoger' && metodo === 'POST') {
      b = cuerpo(init);
      var ms = estado.suelo && estado.suelo[b.id];
      if (!ms) return { ok: false, motivo: 'no_existe' };
      delete estado.suelo[b.id];
      estado.recogidos = (estado.recogidos || 0) + 1;
      setTimeout(function () { try { window.globalSocket._fire('suelo:fuera', { id: b.id, por: 'Tester' }); } catch (e) {} }, 30);
      var facturaS = { invoiceId: 950 + estado.recogidos, manualId: ms.itemId + '#s' + estado.recogidos, cantidad: ms.cantidad };
      if (b.ticket) {
        enColaFalsa(function () {
          try { window.globalSocket._fire('suelo:acunado', { ticket: b.ticket, id: b.id, itemId: ms.itemId, cantidad: ms.cantidad, factura: facturaS }); } catch (e) {}
        });
        return { ok: true, pendiente: true, ticket: b.ticket, id: b.id, itemId: ms.itemId, cantidad: ms.cantidad, deNombre: ms.deNombre };
      }
      return { ok: true, itemId: ms.itemId, cantidad: ms.cantidad, deNombre: ms.deNombre, factura: facturaS };
    }
    if (ruta === '/api/monstruos/botin/recoger' && metodo === 'POST') {
      b = cuerpo(init);
      var bt = estado.botin && estado.botin[b.id];
      if (!bt) return { ok: false, motivo: 'no_existe' };
      delete estado.botin[b.id];
      if (bt.incentivo) {
        // Las monedas del tesoro se SUMAN al bronce (no van al inventario).
        estado.stats.bronce = (Number(estado.stats.bronce) || 0) + bt.cantidad;
        estado.tesoroPagado = (estado.tesoroPagado || 0) + bt.cantidad;
        return { ok: true, incentivo: true, itemId: bt.itemId, moneda: 'bronce', cantidad: bt.cantidad, stats: estado.stats };
      }
      estado.recogidos = (estado.recogidos || 0) + 1;
      var facturaB = { invoiceId: 900 + estado.recogidos, manualId: bt.itemId + '#b' + estado.recogidos, cantidad: bt.cantidad };
      if (b.ticket) {
        enColaFalsa(function () {
          try { window.globalSocket._fire('botin:acunado', { ticket: b.ticket, id: b.id, itemId: bt.itemId, cantidad: bt.cantidad, factura: facturaB }); } catch (e) {}
        });
        return { ok: true, pendiente: true, ticket: b.ticket, id: b.id, itemId: bt.itemId, cantidad: bt.cantidad };
      }
      return { ok: true, itemId: bt.itemId, cantidad: bt.cantidad, factura: facturaB };
    }
    // El daño que pone el servidor (costesDeAccion en server2.js).
    if (/^\/api\/stats\/[^/]+\/consume$/.test(ruta)) {
      b = cuerpo(init);
      var DANOS = { animal_bite: 6, zombi_mina: 5, jefe_mina: 12, serpiente_fuego: 9, serpiente_terremoto: 7,
                    serpiente_mordisco: 14, monstruo_golpe: 8, monstruo_poder: 11 };
      if (DANOS[b.reason]) {
        estado.stats.vida = Math.max(0, estado.stats.vida - DANOS[b.reason]);
        estado.golpes = (estado.golpes || []).concat([b.reason]).slice(-50);
      }
      return { ok: true, spent: DANOS[b.reason] ? { vida: DANOS[b.reason] } : {}, stats: { vida: estado.stats.vida, agua: estado.stats.agua, comida: estado.stats.comida } };
    }
    if (/^\/api\/stats\/[^/]+\/update$/.test(ruta)) {
      b = cuerpo(init);
      Object.keys(b.stats || {}).forEach(function (k) { estado.stats[k] = b.stats[k]; });
      return { success: true, stats: estado.stats };
    }
    if (/^\/api\/stats\//.test(ruta)) return { success: true, stats: estado.stats };
    if (ruta === '/api/relay/contracts') return { success: true, contracts: [] };
    if (ruta === '/api/relay/call-view') return { success: false, error: 'mock: sin cadena' };
    if (/^\/api\/relay\/transaction/.test(ruta)) return { success: false, error: 'mock: sin cadena' };
    if (/^\/api\/missions\//.test(ruta)) {
      return { success: true, missions: [], userProgress: { completedMissions: [], completedCount: 0 },
               resetInfo: { hoursUntilReset: 5 } };
    }
    if (ruta === '/api/world/time') {
      return { ok: true, ahora: 6000, epocaMs: 0, cicloMs: 24000, diaMs: 12000, nocheMs: 12000 };
    }
    if (ruta === '/api/world/weather') return { ok: true, ahora: Date.now(), activo: false, lluvia: false };
    // ── Construcción en la isla (ver /api/lands/* en server2.js) ───────────
    if (ruta === '/api/inventory/casillas') {
      return { soportado: false, casillas: {}, enCofres: Object.keys(estado.enCofres).map(Number) };
    }
    var TIPOS = {
      parcela: { ancho: 2, alto: 2, itemId: 'parcela' },
      basura: { ancho: 2, alto: 2, itemId: 'basura' },
      cofre1: { ancho: 2, alto: 2, itemId: 'cofre1', capacidad: 5 },
      cofre2: { ancho: 2, alto: 2, itemId: 'cofre2', capacidad: 7 },
      cofre3: { ancho: 2, alto: 2, itemId: 'cofre3', capacidad: 13 },
      cofre4: { ancho: 2, alto: 2, itemId: 'cofre4', capacidad: 20 },
      espantapajaros: { ancho: 2, alto: 2, itemId: 'espantapajaros' }
    };
    // El espantapajaros construido sale de la misma casilla que el de las parcelas.
    var cuantos = function (t) { return t === 'parcela' ? estado.parcelas : t === 'espantapajaros' ? estado.espantapajaros : (estado.colocables[t] || 0); };
    var sumar = function (t, n) { if (t === 'parcela') estado.parcelas += n; else if (t === 'espantapajaros') estado.espantapajaros += n; else estado.colocables[t] = (estado.colocables[t] || 0) + n; };
    if (ruta === '/api/lands/construcciones') {
      return { ok: true, isla: { ancho: 128, alto: 96, casilla: 32 },
               tipos: TIPOS, maximo: 200,
               tablas: { parcelas: true, cons_parcelas: true, pala_contrucion: true }, requierePala: true,
               construcciones: estado.construcciones.slice(), cadenaLeida: true,
               // (2026-11-29) Lo que siembran en MI isla los compañeros (__mock.siembraCompanero).
               cultivosCompartidos: estado.compartidosMios.slice() };
    }
    if (ruta === '/api/lands/compartidos') return { ok: true, cultivos: estado.compartidosMios.slice() };
    if (ruta === '/api/lands/colocar' && metodo === 'POST') {
      b = cuerpo(init);
      var gx = Number(b.gx), gy = Number(b.gy), tipo = String(b.tipo || 'parcela');
      if (!TIPOS[tipo]) return { error: 'tipo_invalido' };
      // (2026-11-29) En la isla de Aria, con un grupo de pago (gfColocarEnIslaDeCompanero).
      if (b.dueno != null && String(b.dueno) !== JUGADOR) {
        if (!coopConAria()) return { __status: 403, error: 'no_es_companero', message: "Only members of a paid group can build on each other's islands." };
        if (TIPOS[tipo].capacidad) return { __status: 403, error: 'solo_el_dueno', message: 'Only the island owner can place chests.' };
        var islaA = islaDeAria();
        if (islaA.construcciones.some(function (c) {
          return gx < c.gx + 2 && gx + 2 > c.gx && gy < c.gy + 2 && gy + 2 > c.gy;
        })) return { __status: 409, error: 'ocupado' };
        if (cuantos(tipo) <= 0) return { __status: 400, error: 'no_tienes', itemId: tipo };
        sumar(tipo, -1);
        var cA = { tipo: tipo, gx: gx, gy: gy, ancho: 2, alto: 2, invoiceId: 950 + islaA.construcciones.length };
        islaA.construcciones.push(cA);
        avisarIsla('isla:cambio', { tipo: tipo, gx: gx, gy: gy });
        var facA = estado.facturaDe[tipo] || 199;
        return { ok: true, construccion: cA,
                 gastado: { itemId: tipo, invoiceId: facA, manualId: tipo + '#' + facA, cantidadRestante: cuantos(tipo) } };
      }
      if (estado.construcciones.some(function (c) {
        return gx < c.gx + 2 && gx + 2 > c.gx && gy < c.gy + 2 && gy + 2 > c.gy;
      })) return { error: 'ocupado' };
      if (cuantos(tipo) <= 0) return { error: 'no_tienes', itemId: tipo };
      sumar(tipo, -1);
      var c = { tipo: tipo, gx: gx, gy: gy, ancho: 2, alto: 2, invoiceId: tipo === 'parcela' ? 900 + estado.construcciones.length : null };
      estado.construcciones.push(c);
      var fac = estado.facturaDe[tipo] || 199;
      return { ok: true, construccion: c,
               gastado: { itemId: tipo, invoiceId: fac, manualId: tipo + '#' + fac, cantidadRestante: cuantos(tipo) } };
    }
    if (ruta === '/api/lands/quitar' && metodo === 'POST') {
      b = cuerpo(init);
      var i = estado.construcciones.findIndex(function (c) { return c.gx === Number(b.gx) && c.gy === Number(b.gy); });
      if (i < 0) return { error: 'no_existe' };
      var q = estado.construcciones[i];
      if (q.tipo === 'parcela' && estado.cultivos.some(function (k) { return k.plotId === 'isla_' + b.gx + '_' + b.gy; })) {
        return { error: 'tiene_cultivo', message: 'Harvest or clear the crop before picking up this plot.' };
      }
      if (estado.palas <= 0) return { error: 'sin_pala' };
      if ((estado.cofres[q.gx + ',' + q.gy] || []).length) {
        return { error: 'cofre_con_cosas', message: 'Empty the chest before picking it up.' };
      }
      estado.construcciones.splice(i, 1);
      sumar(q.tipo, 1);
      if (!estado.facturaDe[q.tipo]) estado.facturaDe[q.tipo] = 120 + Object.keys(estado.facturaDe).length;
      var fd = estado.facturaDe[q.tipo];
      return { ok: true, quitada: { tipo: q.tipo, gx: Number(b.gx), gy: Number(b.gy) },
               devuelto: { itemId: q.tipo, invoiceId: fd, manualId: q.tipo + '#' + fd, cantidad: cuantos(q.tipo) } };
    }
    // ── Los cofres de la isla (ver LOS COFRES DE LA ISLA en server2.js) ────
    if (/^\/api\/lands\/cofre/.test(ruta)) {
      b = metodo === 'GET' ? {} : cuerpo(init);
      var cgx = Number(metodo === 'GET' ? consulta.get('gx') : b.gx);
      var cgy = Number(metodo === 'GET' ? consulta.get('gy') : b.gy);
      var k = estado.construcciones.find(function (c) { return c.gx === cgx && c.gy === cgy; });
      if (!k || !TIPOS[k.tipo].capacidad) return { error: 'no_existe', message: 'That chest is no longer there.' };
      var cap = TIPOS[k.tipo].capacidad;
      var dentro = estado.cofres[cgx + ',' + cgy] = estado.cofres[cgx + ',' + cgy] || [];
      var resp = function (extra) {
        var r = { ok: true, tipo: k.tipo, gx: cgx, gy: cgy, capacidad: cap, contenido: dentro.slice() };
        Object.keys(extra || {}).forEach(function (x) { r[x] = extra[x]; });
        return r;
      };
      if (metodo === 'GET') return resp();
      if (ruta === '/api/lands/cofre/guardar') {
        var id = Number(b.invoiceId);
        if (estado.enCofres[id]) return { error: 'ya_guardada', message: 'That is already in a chest.' };
        if (dentro.length >= cap) return { error: 'cofre_lleno', message: 'This chest is full (' + cap + ' slots).' };
        var p2 = partida();
        var s = (p2.inventory || []).concat(p2.chest || []).find(function (x) { return x && Number(x.IDX) === id; });
        if (!s) return { error: 'no_tienes', message: 'That item is not in your bag any more.' };
        dentro.push({ invoiceId: id, itemId: s.objeto, manualId: s.Manualid || '', cantidad: Number(s.cantidad) || 1 });
        estado.enCofres[id] = true;
        return resp({ guardado: { invoiceId: id, itemId: s.objeto, cantidad: Number(s.cantidad) || 1 } });
      }
      if (ruta === '/api/lands/cofre/sacar') {
        var j = dentro.findIndex(function (e) { return e.invoiceId === Number(b.invoiceId); });
        if (j < 0) return resp({ ok: false, error: 'no_esta', message: 'That is no longer in the chest.' });
        var v = dentro.splice(j, 1)[0];
        delete estado.enCofres[v.invoiceId];
        return resp({ sacado: v });
      }
    }
    // ── La pesca (ver /api/pesca/* en server2.js). Pica a los 2,5 s. ──────
    if (ruta === '/api/pesca/lanzar' && metodo === 'POST') {
      estado.pesca = { sesion: 's' + Date.now(), picaEn: Date.now() + 2500 };
      return { ok: true, sesion: estado.pesca.sesion, picaEnMs: 2500, ventanaMs: 1700 };
    }
    if (ruta === '/api/pesca/enganchar' && metodo === 'POST') {
      var pe = estado.pesca;
      if (!pe || pe.enganchadoEn) return { ok: false, motivo: 'sin_sesion' };
      if (Date.now() < pe.picaEn - 150) { estado.pesca = null; return { ok: false, motivo: 'pronto' }; }
      if (Date.now() > pe.picaEn + 2600) { estado.pesca = null; return { ok: false, motivo: 'tarde' }; }
      var DIF = { pes1: { tam: 0.42, vel: 0.32, nervio: 0.70, mengua: 0, rafaga: 0 },
                  pes2: { tam: 0.32, vel: 0.54, nervio: 1.20, mengua: 0.12, rafaga: 0.16 },
                  pes3: { tam: 0.29, vel: 0.60, nervio: 1.35, mengua: 0.22, rafaga: 0.22 },
                  pes4: { tam: 0.45, vel: 0.28, nervio: 0.60, mengua: 0.00, rafaga: 0.00 },
                  pes5: { tam: 0.40, vel: 0.36, nervio: 0.80, mengua: 0.04, rafaga: 0.04 },
                  pes7: { tam: 0.33, vel: 0.48, nervio: 1.70, mengua: 0.10, rafaga: 0.18 },
                  pes8: { tam: 0.28, vel: 0.62, nervio: 1.40, mengua: 0.20, rafaga: 0.24 },
                  pes6: { tam: 0.26, vel: 0.66, nervio: 1.50, mengua: 0.25, rafaga: 0.26 },
                  pes9: { tam: 0.31, vel: 0.56, nervio: 1.25, mengua: 0.16, rafaga: 0.22 },
                  pes10: { tam: 0.36, vel: 0.42, nervio: 0.75, mengua: 0.08, rafaga: 0.12 },
                  pes11: { tam: 0.38, vel: 0.40, nervio: 0.90, mengua: 0.06, rafaga: 0.06 },
                  pes12: { tam: 0.27, vel: 0.64, nervio: 1.45, mengua: 0.24, rafaga: 0.22 },
                  pes13: { tam: 0.30, vel: 0.58, nervio: 1.10, mengua: 0.18, rafaga: 0.20 },
                  pes14: { tam: 0.29, vel: 0.50, nervio: 1.60, mengua: 0.18, rafaga: 0.16 } };
      var PECES = ['pes1', 'pes2', 'pes3', 'pes4', 'pes5', 'pes6', 'pes7', 'pes8', 'pes9', 'pes10', 'pes11', 'pes12', 'pes13', 'pes14'];
      pe.especie = (/[?&]pez=(pes(?:1[0-4]|[1-9]))/.exec(location.search) || [])[1] || PECES[Math.floor(Math.random() * PECES.length)];
      pe.enganchadoEn = Date.now();
      return { ok: true, especie: pe.especie, dificultad: DIF[pe.especie], maxMs: 45000 };
    }
    if (ruta === '/api/pesca/recoger' && metodo === 'POST') {
      var ps = estado.pesca; estado.pesca = null;
      if (!ps) return { ok: false, motivo: 'sin_sesion' };
      if (ps.enganchadoEn) {
        b = cuerpo(init);
        if (b.exito !== true || Date.now() - ps.enganchadoEn < 1900) return { ok: false, motivo: 'escapo' };
        // Los venenosos (ver PESCA_VENENO en server2.js): pinchazos por el socket.
        var VEN = { pes7: [12, 2000], pes8: [20, 1500], pes14: [16, 2000] }[ps.especie];
        if (VEN) {
          var resta = VEN[0];
          var pinchar = function () {
            estado.stats.vida = Math.max(0, estado.stats.vida - 1); resta--;
            try { window.globalSocket._fire('vitales:veneno', { stats: { vida: estado.stats.vida, agua: estado.stats.agua, comida: estado.stats.comida }, restante: resta, dano: 1 }); } catch (e) {}
            if (resta > 0 && estado.stats.vida > 0) setTimeout(pinchar, VEN[1]);
          };
          setTimeout(pinchar, 600);
        }
        return { ok: true, itemId: ps.especie, exp: 25, veneno: VEN ? { total: VEN[0], duracionMs: VEN[0] * VEN[1] } : null,
                 factura: { invoiceId: 700 + Math.floor(Math.random() * 99), manualId: ps.especie + '#m', cantidad: 1 } };
      }
      if (Date.now() < ps.picaEn - 150) return { ok: false, motivo: 'pronto' };
      if (Date.now() > ps.picaEn + 2600) return { ok: false, motivo: 'tarde' };
      var pez = ['pes1', 'pes2', 'pes3'][Math.floor(Math.random() * 3)];
      return { ok: true, itemId: pez, exp: 25, factura: { invoiceId: 700 + Math.floor(Math.random() * 99), manualId: pez + '#m', cantidad: 1 } };
    }
    // ── Los puntos del personaje (ver /api/player/skills en server2.js) ──
    if (ruta === '/api/player/skills' && metodo === 'GET') {
      estado.reparto = estado.reparto || { strength: 0, defense: 0, wisdom: 0, patience: 0, farming: 0, woodcutting: 0, fishing: 0, combat: 0 };
      var gastados = Object.keys(estado.reparto).reduce(function (s2, k) { return s2 + estado.reparto[k]; }, 0);
      return { ok: true, level: 6, available: Math.max(0, 6 - gastados), allocations: estado.reparto };
    }
    if (ruta === '/api/player/skills/allocate' && metodo === 'POST') {
      b = cuerpo(init);
      estado.reparto = estado.reparto || { strength: 0, defense: 0, wisdom: 0, patience: 0, farming: 0, woodcutting: 0, fishing: 0, combat: 0 };
      var usados = Object.keys(estado.reparto).reduce(function (s2, k) { return s2 + estado.reparto[k]; }, 0);
      if (!(b.skill in estado.reparto)) return { error: 'unknown_skill' };
      if (usados >= 6) return { error: 'no_points' };
      estado.reparto[b.skill]++;
      return { ok: true, level: 6, available: 6 - usados - 1, allocations: estado.reparto };
    }
    // ── Las antorchas (ver "LAS ANTORCHAS" en server2.js) ───────────────
    if (ruta === '/api/antorchas' && metodo === 'GET') {
      var zonaA = consulta && consulta.get ? consulta.get('zona') : '';
      return { ok: true, ahora: Date.now(), duracionMs: 1800000,
               lista: estado.antorchasPuestas.filter(function (a) { return a.zona === zonaA && a.hasta > Date.now(); }) };
    }
    if (ruta === '/api/antorchas/poner' && metodo === 'POST') {
      b = cuerpo(init);
      if (estado.antorchas <= 0) return { error: 'no_tienes', message: 'You have no torch.' };
      estado.antorchas--;
      var nueva = { id: 'a' + Date.now().toString(36), zona: b.zona, x: Math.round(b.x), y: Math.round(b.y),
                    hasta: Date.now() + 1800000, deNombre: 'Tester' };
      estado.antorchasPuestas.push(nueva);
      return { ok: true, antorcha: nueva, duracionMs: 1800000,
               gastado: { itemId: 'antorcha', invoiceId: 117, manualId: 'antorcha#117', cantidadRestante: estado.antorchas } };
    }
    // ── El tesoro (ver "EL TESORO Y SUS INCENTIVOS" en server2.js) ─────────
    if (ruta === '/api/tesoro/comision' && metodo === 'POST') {
      b = cuerpo(init);
      estado.comisiones = (estado.comisiones || []).concat([b]).slice(-100);
      return { ok: true, bronce: 1 };
    }
    // ── El bote (ver "EL BOTE" en server2.js) ──────────────────────────────
    if (ruta === '/api/botes' && metodo === 'GET') {
      var zonaB = consulta && consulta.get ? consulta.get('zona') : '';
      return { ok: true, yo: JUGADOR, lista: estado.botesPuestos.filter(function (x) { return x.zona === zonaB; }) };
    }
    if (ruta === '/api/botes/poner' && metodo === 'POST') {
      b = cuerpo(init);
      if (estado.botes <= 0) return { error: 'no_tienes', message: 'You have no boat.' };
      if (estado.botesPuestos.some(function (x) { return x.dueno === JUGADOR; })) return { error: 'ya_tienes' };
      estado.botes--;
      var bote = { id: 'b' + Date.now().toString(16), zona: b.zona, x: Math.round(b.x), y: Math.round(b.y),
                   dueno: JUGADOR, deNombre: 'Tester', aBordo: null };
      estado.botesPuestos.push(bote);
      // Como _avisarZona: las otras pestañas de la sala lo ven aparecer.
      redEnviar({ t: 'bote:nuevo', id: 'api', sala: (socketVivo() || {})._sala, d: bote });
      return { ok: true, bote: bote, gastado: { itemId: 'bote', invoiceId: 118, manualId: 'bote#118', cantidadRestante: estado.botes } };
    }
    if (ruta === '/api/botes/recoger' && metodo === 'POST') {
      b = cuerpo(init);
      var iB = estado.botesPuestos.findIndex(function (x) { return x.id === b.id; });
      if (iB < 0) return { error: 'no_existe' };
      if (estado.botesPuestos[iB].aBordo) return { error: 'a_bordo', message: 'Get off the boat first.' };
      if (estado.palas <= 0) return { error: 'sin_pala' };
      var quitadoB = estado.botesPuestos.splice(iB, 1)[0];
      redEnviar({ t: 'bote:quitado', id: 'api', sala: (socketVivo() || {})._sala, d: { id: quitadoB.id, x: quitadoB.x, y: quitadoB.y } });
      estado.botes++;
      return { ok: true, itemId: 'bote', factura: { invoiceId: 118, manualId: 'bote#118', cantidad: estado.botes } };
    }
    // ── El espantapájaros (ver /api/espantapajaros en server2.js) ────────
    // ── El traductor del chat (ver /api/chat/traducir en server2.js) ──────
    if (ruta === '/api/chat/traducir' && metodo === 'POST') {
      b = cuerpo(init);
      estado.traducciones = (estado.traducciones || 0) + 1;
      if (b.a !== 'es' && b.a !== 'en') return { error: 'idioma_invalido' };
      return { ok: true, a: b.a, traducciones: (b.textos || []).slice(0, 25).map(function (t) {
        t = String(t || '').trim();
        if (!t) return null;
        var de = /\b(hola|amigo|vamos|gracias|quieres|pescar)\b/i.test(t) ? 'es' : 'en';
        return { t: de === b.a ? t : '[' + b.a + '] ' + t, de: de };
      }) };
    }
    if (ruta === '/api/espantapajaros' && metodo === 'GET') {
      return { ok: true, ahora: Date.now(), duracionMs: 7200000,
               lista: estado.espantas.filter(function (e) { return e.hasta > Date.now(); }) };
    }
    if (ruta === '/api/espantapajaros/colocar' && metodo === 'POST') {
      b = cuerpo(init);
      if (estado.espantapajaros <= 0) return { error: 'no_tienes', message: 'You have no scarecrow.' };
      if (estado.espantas.some(function (e) { return e.plotId === b.plotId && e.hasta > Date.now(); })) return { error: 'ya_hay' };
      estado.espantapajaros--;
      var hasta = Date.now() + 7200000;
      estado.espantas.push({ plotId: b.plotId, hasta: hasta });
      return { ok: true, plotId: b.plotId, hasta: hasta, duracionMs: 7200000,
               gastado: { itemId: 'espantapajaros', invoiceId: 113, manualId: 'espantapajaros#113', cantidadRestante: estado.espantapajaros } };
    }
    // ── La isla de OTRO, de visita (ver /api/lands/visita en server2.js) ──
    if (ruta === '/api/lands/visita') {
      /* (2026-11-29) Con ?grupo=paid el jugador y Aria están en un grupo de pago: `coop`,
         el prefijo de sus parcelas en esta isla (cisla_<huella>_) y lo que ha sembrado
         Cid (otro compañero) en la parcela 39,20. Lo mío sale de estado.cultivos. */
      var islaV = islaDeAria(), coopV = coopConAria();
      var miosV = estado.cultivos.filter(function (k) { return String(k.plotId).indexOf(PREFIJO_ARIA) === 0; }).map(function (k) {
        var pV = String(k.plotId).slice(PREFIJO_ARIA.length).split('_');
        return Object.assign({}, k, { plotId: 'isla_' + pV[0] + '_' + pV[1], gx: Number(pV[0]), gy: Number(pV[1]), mio: true, deNombre: JUGADOR });
      });
      var compartidosV = islaV.deCompaneros.concat(miosV);
      return { ok: true, dueno: { playerName: 'Aria', username: 'Aria' },
               coop: coopV,
               prefijoParcela: coopV || miosV.length ? PREFIJO_ARIA : null,
               maximo: 200,
               tablas: coopV ? { parcelas: true, cons_parcelas: true } : undefined,
               cultivosCompartidos: compartidosV,
               tipos: { parcela: { ancho: 2, alto: 2, itemId: 'parcela' }, cofre2: { ancho: 2, alto: 2, itemId: 'cofre2', capacidad: 7 },
                        espantapajaros: { ancho: 2, alto: 2, itemId: 'espantapajaros' } },
               construcciones: islaV.construcciones.slice(),
               cultivos: islaV.cultivos.slice() };
    }
    // ── "My NFTs" (ver /api/nft/mios en server2.js). ?nft=0: sin colección.
    if (ruta === '/api/battle/leaderboard') {
      var fila = function (rank, nombre, pet, pts, w, l) {
        return { rank: rank, playerName: nombre, petName: pet, address: '0x' + String(rank).repeat(40).slice(0, 40),
                 points: pts, wins: w, losses: l, battles: w + l, bestStreak: Math.min(w, 5) };
      };
      return { success: true, season: { number: 3, msRemaining: 3 * 86400000 + 5 * 3600000 }, minBattlesForRanking: 5,
               rows: [fila(1, 'Aria', 'Kuro', 420, 21, 4), fila(2, JUGADOR, 'Firulais', 310, 15, 6), fila(3, 'Bram', 'Toby', 190, 9, 9)],
               me: { playerName: JUGADOR, points: 310, wins: 15, losses: 6, battles: 21, bestStreak: 5, rank: 2, missingBattles: 0 } };
    }
    if (ruta === '/api/nft/mios') {
      if (/[?&]nft=0/.test(location.search)) {
        return { ok: true, configurada: false, coleccion: { nombre: '', contrato: '' }, address: DIRECCION, tokens: [] };
      }
      var nft = function (id, nombre, color) {
        var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="' + color +
                  '"/><circle cx="16" cy="14" r="8" fill="#fff8"/><rect x="8" y="24" width="16" height="4" fill="#0006"/></svg>';
        var meta = { name: nombre, image: 'data:image/svg+xml;base64,' + btoa(svg) };
        return { id: String(id), uri: 'data:application/json;base64,' + btoa(JSON.stringify(meta)) };
      };
      return { ok: true, configurada: true, address: DIRECCION, total: 4, truncado: false,
               coleccion: { nombre: 'Forest Spirits', contrato: '0x9999999999999999999999999999999999999999', chainId: 4441 },
               tokens: [nft(7, 'Moss Spirit', '#3f8f5a'), nft(12, 'Ember Fox', '#c0582a'),
                        nft(31, 'Night Owl', '#3a3f8f'), { id: '44', uri: 'https://example.invalid/44.json' }],
               // (2026-10-26) Las colecciones PÚBLICAS del estudio, con las piezas de esta cartera.
               colecciones: [
                 { id: 'col-guardianes', nombre: 'Guardians of the Grove', simbolo: 'GRV', descripcion: '', avatarUrl: '/api/collections/images/avatar1', portadaUrl: '',
                   total: 2, tokens: [{ id: 't1', numero: 3, nombre: 'Oak Guardian', imagenUrl: '/api/collections/images/img3' },
                                      { id: 't2', numero: 8, nombre: '', imagenUrl: '/api/collections/images/img8' }] },
                 { id: 'col-reliquias', nombre: 'Ancient Relics', simbolo: 'REL', descripcion: '', avatarUrl: '', portadaUrl: '', total: 0, tokens: [] }
               ] };
    }
    if (/^\/api\/graphics\//.test(ruta)) return { ok: true, calidad: 'alta', chunks: 12 };
    if (ruta === '/api/wallet/config') return { providers: {} };
    // (2026-11-10) La red de la cadena (gf-red.js): la de por defecto, LitVM LiteForge en Zeeve.
    if (ruta === '/api/red') return { ok: true, revision: 0, nombre: 'LitVM LiteForge', entorno: 'testnet', chainId: 4441, chainIdHex: '0x1159',
      rpcUrls: ['https://rpc.testnet.liteforge.zeeve.net/'], explorerUrl: 'https://explorer.testnet.liteforge.zeeve.net',
      moneda: { simbolo: 'zkLTC', nombre: 'zkLTC', decimales: 18 },
      contratos: { items: '0x686E17D89Bf97247fadC04C3A3f0dfD02F914115', mensajes: '0x786E17D89Bf97247fadC04C3A3f0dfD02F914115' } };
    if (ruta === '/api/wallet/whoami') return { embedded: false };
    if (/^\/api\/soulbound\//.test(ruta)) return { ok: true, personaje: 'personaje1' };
    if (/^\/api\/(tree|mine)\/locks\/active$/.test(ruta)) return [];
    if (/^\/api\/transactions/.test(ruta)) return { interaction: [], items: [] };
    if (/^\/api\/notifications/.test(ruta)) return { success: true, notifications: [] };
    if (/^\/api\/mail/.test(ruta)) return { success: true, mails: [], messages: [] };
    return { success: true, ok: true };
  }

  var fetchNativo = window.fetch.bind(window);
  window.fetch = function (entrada, init) {
    var url = typeof entrada === 'string' ? entrada : (entrada && entrada.url) || String(entrada);
    var u;
    try { u = new URL(url, location.href); } catch (e) { return fetchNativo(entrada, init); }
    // El traductor del chat llama a Google DIRECTAMENTE desde el navegador
    // (gf-traductor.js): eso va a la red de verdad. Con
    // window.__gfMockSinGoogle = true se simula una red que bloquea Google
    // (429), para probar el respaldo del servidor.
    if (/^(translate\.googleapis\.com|clients5\.google\.com)$/.test(u.hostname)) {
      if (window.__gfMockSinGoogle) {
        return Promise.resolve(new Response('[]', { status: 429, headers: { 'Content-Type': 'application/json' } }));
      }
      return fetchNativo(entrada, init);
    }
    var esBackend = u.origin !== location.origin || u.pathname.indexOf('/api/') === 0 || u.pathname === '/ping';
    if (!esBackend) return fetchNativo(entrada, init);
    var metodo = String((init && init.method) || 'GET').toUpperCase();
    estado.log.push(metodo + ' ' + u.pathname);
    if (estado.log.length > 2000) estado.log.splice(0, 500);
    var datos = responder(u.pathname, metodo, init, u.searchParams);
    // (2026-10-26) `__status` en la respuesta = otro código HTTP (404, 409…).
    var codigo = 200;
    if (datos && typeof datos === 'object' && datos.__status) { codigo = datos.__status; delete datos.__status; }
    return new Promise(function (resolve) {
      setTimeout(function () {
        resolve(new Response(JSON.stringify(datos), { status: codigo, headers: { 'Content-Type': 'application/json' } }));
      }, 15);
    });
  };
  // El dibujo del mapa del mundo, para las rutas /api/viaje/mapa de arriba.
  fetchNativo('./Game/MAPAS/mundo/mapa_mundo.json', { cache: 'no-cache' }).then(function (r) { return r.json(); })
    .then(function (d) { estado.mapaMundo = d; }).catch(function () {});

  // ── SOCKET.IO DE MENTIRA ───────────────────────────────────────────────────
  function Emisor() { this._h = Object.create(null); }
  Emisor.prototype.on = function (e, f) { (this._h[e] = this._h[e] || []).push(f); return this; };
  Emisor.prototype.once = function (e, f) {
    var self = this;
    var g = function () { self.off(e, g); f.apply(this, arguments); };
    g._orig = f; return this.on(e, g);
  };
  Emisor.prototype.off = function (e, f) {
    if (e === undefined) { this._h = Object.create(null); return this; }
    if (!this._h[e]) return this;
    if (!f) { delete this._h[e]; return this; }
    this._h[e] = this._h[e].filter(function (x) { return x !== f && x._orig !== f; });
    return this;
  };
  Emisor.prototype.removeListener = Emisor.prototype.off;
  Emisor.prototype.removeAllListeners = function (e) { return this.off(e); };
  Emisor.prototype.listeners = function (e) { return (this._h[e] || []).slice(); };
  Emisor.prototype.hasListeners = function (e) { return !!(this._h[e] && this._h[e].length); };
  Emisor.prototype.listenerCount = function (e) { return (this._h[e] || []).length; };
  Emisor.prototype._fire = function (e) {
    var args = Array.prototype.slice.call(arguments, 1);
    (this._h[e] || []).slice().forEach(function (f) {
      try { f.apply(null, args); } catch (err) { console.error('[mock socket] error en oyente de', e, err); }
    });
  };


  /* LA SALA ENTRE PESTAÑAS (2026-10-11). Para probar los monstruos
     compartidos (gf-mobs-red.js) con DOS pestañas de esta página: cada una es
     un jugador y se hablan por BroadcastChannel, haciendo lo que hace el
     servidor de verdad ("LOS MONSTRUOS COMPARTIDOS" en server2.js): se ven
     moverse, se elige anfitrión (el que dijo 'mobs:hola' antes) y se
     reenvían la foto, los anuncios, los golpes y los tajos. */
  var canalRed = (typeof BroadcastChannel === 'function') ? new BroadcastChannel('gf-mock-sala') : null;
  var redSala = { holas: {}, conocidos: {}, host: null, dormidos: {} };
  // La "cadena" falsa del suelo y el botín: un trabajo detrás de otro.
  var colaFalsaHasta = 0;
  function enColaFalsa(fn) {
    colaFalsaHasta = Math.max(Date.now(), colaFalsaHasta) + 1200;
    setTimeout(fn, colaFalsaHasta - Date.now());
  }
  function socketVivo() { var s = window.globalSocket; return s && s._fire ? s : null; }
  function baseDe(sala) { return String(sala || '').split('#')[0]; }
  function redHost(s) {
    var mejor = null, t = Infinity;
    // Como el servidor (2026-10-11): manda el más antiguo de los DESPIERTOS.
    var ids = Object.keys(redSala.holas);
    var despiertos = ids.filter(function (id) { return !redSala.dormidos[id]; });
    if (despiertos.length && redSala.host && redSala.holas[redSala.host] && !redSala.dormidos[redSala.host]) return redSala.host;
    (despiertos.length ? despiertos : ids).forEach(function (id) { if (redSala.holas[id] < t) { t = redSala.holas[id]; mejor = id; } });
    if (mejor !== redSala.host) { redSala.host = mejor; if (s) s._fire('mobs:host', { host: mejor }); }
    return mejor;
  }
  function redEnviar(m) { if (canalRed) try { canalRed.postMessage(m); } catch (e) {} }
  function redSalida(self, evento, datos) {
    if (!canalRed) return;
    if (evento === 'joinRoom') {
      self._sala = baseDe(datos && datos.room);
      redSala.holas = {}; redSala.host = null; redSala.conocidos = {};
      redEnviar({ t: 'join', id: self.id, sala: self._sala, nombre: (datos && datos.username) || 'Otro', x: datos && datos.x, y: datos && datos.y });
      return;
    }
    if (!self._sala) return;
    if (evento === 'playerMove') { redEnviar({ t: 'move', id: self.id, sala: self._sala, d: datos }); return; }
    if (evento === 'mobs:hola') {
      if (!redSala.holas[self.id]) redSala.holas[self.id] = self._t0;
      redEnviar({ t: 'hola', id: self.id, sala: self._sala, t0: self._t0 });
      var h = redHost(null);
      setTimeout(function () { self._fire('mobs:host', { host: h }); }, 10);
      return;
    }
    if (evento === 'mobs:dormido') {
      redSala.dormidos[self.id] = !!(datos && datos.si);
      redEnviar({ t: 'dormido', id: self.id, sala: self._sala, si: !!(datos && datos.si) });
      redHost(self);
      return;
    }
    if (evento === 'mobs:estado' || evento === 'mobs:evento' || evento === 'mobs:golpe') {
      redEnviar({ t: evento, id: self.id, sala: self._sala, d: datos });
      return;
    }
    if (evento === 'combate:tajo') redEnviar({ t: evento, id: self.id, sala: self._sala, d: datos });
    // (2026-11-29) Lo que come uno, a los demás de la sala (como el servidor, sin la lista de comibles).
    if (evento === 'jugador:come') redEnviar({ t: evento, id: self.id, sala: self._sala, d: datos });
  }
  if (canalRed) {
    canalRed.onmessage = function (ev) {
      var m = ev.data || {}, s = socketVivo();
      if (!s || !s._sala || m.sala !== s._sala || m.id === s.id) return;
      if (m.t === 'join' || m.t === 'yo-tambien') {
        if (!redSala.conocidos[m.id]) {
          redSala.conocidos[m.id] = true;
          // Después del currentPlayers vacío del joinRoom (que limpia la sala).
          setTimeout(function () {
            if (!redSala.conocidos[m.id]) return;
            s._fire('newPlayer', { id: m.id, x: Number(m.x) || 2150, y: Number(m.y) || 2380, username: m.nombre,
              direction: 'right', directionx: 'stop_right', nivel: 5, petLevel: 1, dogName: '' });
          }, 250);
        }
        if (m.t === 'join') {
          var yo = window.game && window.game.scene && window.game.scene.getScenes(true).filter(function (sc) { return sc.player; })[0];
          redEnviar({ t: 'yo-tambien', id: s.id, sala: s._sala, nombre: (yo && yo.Username) || 'Otro',
                      x: yo && yo.player ? yo.player.x : 0, y: yo && yo.player ? yo.player.y : 0 });
          if (redSala.holas[s.id]) redEnviar({ t: 'hola', id: s.id, sala: s._sala, t0: s._t0 });
        }
        return;
      }
      if (m.t === 'move') { s._fire('playerMoved', Object.assign({}, m.d, { id: m.id })); return; }
      if (m.t === 'dormido') { redSala.dormidos[m.id] = !!m.si; redHost(s); return; }
      if (m.t === 'leave') {
        delete redSala.conocidos[m.id]; delete redSala.holas[m.id]; delete redSala.dormidos[m.id];
        s._fire('playerLeft', { id: m.id });
        redHost(s);
        return;
      }
      if (m.t === 'hola') {
        var nuevo = !redSala.holas[m.id];
        redSala.holas[m.id] = m.t0;
        var h = redHost(s);
        if (nuevo && h === s.id) s._fire('mobs:pideFoto', { para: m.id });
        if (nuevo && redSala.holas[s.id]) redEnviar({ t: 'hola', id: s.id, sala: s._sala, t0: s._t0 });
        return;
      }
      // Como el servidor: solo pasa lo que manda el anfitrión.
      if (m.t === 'mobs:estado' || m.t === 'mobs:evento') { if (m.id === redSala.host) s._fire(m.t, Object.assign({}, m.d, { de: m.id })); return; }
      if (m.t === 'mobs:golpe') { if (redSala.host === s.id) s._fire('mobs:golpe', Object.assign({}, m.d, { de: m.id })); return; }
      if (m.t === 'combate:tajo') s._fire('combate:tajo', Object.assign({}, m.d, { id: m.id }));
      if (m.t === 'jugador:come') s._fire('jugador:come', { id: m.id, item: m.d && m.d.item, n: m.d && m.d.n });
      // El bote de otra pestaña (2026-10-21): se apunta aquí también y se avisa.
      if (/^bote:/.test(m.t) && m.d && m.d.id) {
        var iR = estado.botesPuestos.findIndex(function (x) { return x.id === m.d.id; });
        if (m.t === 'bote:quitado') { if (iR >= 0) estado.botesPuestos.splice(iR, 1); }
        else if (iR >= 0) estado.botesPuestos[iR] = Object.assign({}, m.d);
        else estado.botesPuestos.push(Object.assign({}, m.d));
        s._fire(m.t, Object.assign({}, m.d));
      }
      if (m.t === 'pvp:herido' && m.victima === s.id) {
        estado.stats.vida = Math.max(0, Number(m.vida) || 0);
        s._fire('pvp:herido', { de: m.id, deNombre: 'Otro', dano: 4, muerto: estado.stats.vida <= 0,
          stats: { vida: estado.stats.vida, agua: estado.stats.agua, comida: estado.stats.comida } });
      }
    };
    window.addEventListener('pagehide', function () {
      var s = socketVivo();
      if (s && s._sala) redEnviar({ t: 'leave', id: s.id, sala: s._sala });
    });
  }
  var sockets = [];
  function SocketFalso() {
    Emisor.call(this);
    this.id = 'sock-' + Math.random().toString(36).slice(2, 8);
    this._t0 = Date.now() + Math.random();
    this.connected = false;
    this.disconnected = true;
    this.active = true;
    this.io = new Emisor();
    this.io.opts = {};
    this.io.engine = { transport: { name: 'websocket' } };
    var self = this;
    sockets.push(this);
    setTimeout(function () { self.connect(); }, 40);
  }
  SocketFalso.prototype = Object.create(Emisor.prototype);
  SocketFalso.prototype.connect = function () {
    if (this.connected) return this;
    this.connected = true; this.disconnected = false; this.active = true;
    this._fire('connect');
    return this;
  };
  SocketFalso.prototype.open = SocketFalso.prototype.connect;
  SocketFalso.prototype.disconnect = function () {
    if (!this.connected) return this;
    this.connected = false; this.disconnected = true; this.active = false;
    this._fire('disconnect', 'io client disconnect');
    return this;
  };
  SocketFalso.prototype.close = SocketFalso.prototype.disconnect;
  SocketFalso.prototype.emit = function (evento, datos, ack) {
    estado.socketLog.push(evento + (datos && datos.room ? ' ' + datos.room : ''));
    if (estado.socketLog.length > 2000) estado.socketLog.splice(0, 500);
    var self = this;
    if (evento === 'joinRoom') {
      setTimeout(function () {
        self._fire('currentPlayers', []);
        self._fire('playerCount', 1);
      }, 30);
    }
    if (/^(battle|brawl):/.test(evento)) combateFalso(self, evento, datos);
    // La espada entre jugadores (ver 'pvp:golpe' en server2.js): el mock da
    // siempre por bueno el golpe y avisa a la "sala" con el impacto.
    if (evento === 'pvp:golpe') {
      estado.pvp = (estado.pvp || []).concat([datos]).slice(-50);
      estado.vidasPvp = estado.vidasPvp || {};
      var vidaV = estado.vidasPvp[datos.victima] = Math.max(0, (estado.vidasPvp[datos.victima] == null ? 100 : estado.vidasPvp[datos.victima]) - 4);
      setTimeout(function () { self._fire('pvp:impacto', { id: datos.victima, de: self.id, muerto: vidaV <= 0, dano: 4, vida: vidaV }); }, 30);
      redEnviar({ t: 'pvp:herido', id: self.id, sala: self._sala, victima: datos.victima, vida: vidaV });
    }
    if (evento === 'pvp:vidas') {
      setTimeout(function () {
        var lista = {};
        Object.keys(redSala.conocidos).forEach(function (id) { lista[id] = (estado.vidasPvp || {})[id] == null ? 100 : estado.vidasPvp[id]; });
        self._fire('pvp:vidas', { lista: lista });
      }, 20);
    }
    if (evento === 'pvp:tajo') estado.tajos = (estado.tajos || 0) + 1;
    /* (2026-11-10) El chat general con su eco (y la cita si contesta a otro), como server2.js. */
    if (evento === 'chatMessage' && datos) {
      estado.chat = estado.chat || [];
      var orig = datos.replyTo ? estado.chat.filter(function (m) { return m.mid === datos.replyTo; })[0] : null;
      var esc = function (t) { return String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
      var msg = { id: self.id, mid: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), playerName: 'Tester', nameColor: null,
        text: esc(datos.text).slice(0, 300), ts: new Date().toISOString(), editado: false, reacciones: [],
        re: orig ? { mid: orig.mid, playerName: orig.playerName, nameColor: null, text: orig.text.slice(0, 120) } : null };
      estado.chat = estado.chat.concat([msg]).slice(-50);
      setTimeout(function () { self._fire('chatMessage', msg); }, 30);
    }
    // El bote (2026-10-21): subir, bajar y dónde va (como 'bote:*' en server2.js).
    if (/^bote:/.test(evento) && datos) {
      var bt = estado.botesPuestos.filter(function (x) { return x.id === datos.id; })[0];
      if (bt && evento === 'bote:subir') bt.aBordo = self.id;
      if (bt && evento === 'bote:bajar') { bt.aBordo = null; if (isFinite(datos.x)) { bt.x = datos.x; bt.y = datos.y; } }
      if (bt && evento === 'bote:pos') { bt.x = datos.x; bt.y = datos.y; }
      estado.boteLog = (estado.boteLog || []).concat([evento]).slice(-50);
      if (bt && evento !== 'bote:pos') {
        setTimeout(function () { self._fire('bote:estado', Object.assign({}, bt)); }, 30);
        redEnviar({ t: 'bote:estado', id: self.id, sala: self._sala, d: Object.assign({}, bt) });
      }
    }
    huertoFalso(self, evento, datos, ack);
    amigosFalsos(self, evento, datos);
    equiposFalsos(self, evento, datos);
    redSalida(self, evento, datos);
    var cb = typeof ack === 'function' ? ack : (typeof datos === 'function' ? datos : null);
    if (cb) setTimeout(function () { try { cb({ ok: true, success: true }); } catch (e) {} }, 10);
    return this;
  };

  /* LOS AMIGOS DE MENTIRA (gf-amigos.js): Aria está en su isla, Bram en la
     mina (sin moverse: punto 0,0) y Cid en el mapa, junto a la plaza. Lo justo
     para probar los botones de "ir con él" y "visitar su isla". */
  function amigosFalsos(s, evento, datos) {
    var ficha = function (n, nivel, zona, extra) {
      var f = { playerName: n, username: n, nivel: nivel, nameColor: null, online: true, canal: 1, zona: zona,
                esAmigo: n === 'Aria', pendiente: false, tePidio: false };
      Object.keys(extra || {}).forEach(function (k) { f[k] = extra[k]; });
      return f;
    };
    var aria = ficha('Aria', 12, 'island', { islaDe: 'Aria', islaDeNombre: 'Aria' });
    if (evento === 'friends:state') {
      setTimeout(function () {
        s._fire('friends:state', { ok: true, limpiezaDM: 0, noLeidos: 0,
          yo: { playerName: JUGADOR, username: JUGADOR, nivel: 6 },
          amigos: [aria, ficha('Dana', 4, null, { online: false, canal: null })], entrantes: [], salientes: [] });
      }, 20);
    }
    if (evento === 'friends:online') {
      setTimeout(function () {
        s._fire('friends:online', { ok: true, canal: 1, jugadores: [aria, ficha('Bram', 9, 'mine'), ficha('Cid', 3, 'world')] });
      }, 20);
    }
    /* (2026-11-10) Responder a un privado: el eco lleva la cita, como el servidor (`re`). */
    if (evento === 'friends:dm' && datos) {
      var dmTextos = { dm1: [datos.para, 'Hello! Do you want to go fishing?'], dm2: [JUGADOR, 'Sure, see you at the river'],
                       dm3: [datos.para, 'hola amigo, vamos a la mina'], dm4: [datos.para, '🎣🐟'] };
      var dmOrig = dmTextos[datos.re] || (estado.dmPropios || {})[datos.re];
      var dmId = 'dmx' + Date.now().toString(36);
      estado.dmPropios = estado.dmPropios || {}; estado.dmPropios[dmId] = [JUGADOR, String(datos.texto || '')];
      var dmPaquete = { id: dmId, de: JUGADOR, para: datos.para, deNombre: 'Tester', texto: String(datos.texto || ''), ts: new Date().toISOString(),
        leido: false, editado: false, reacciones: [], re: dmOrig ? { id: datos.re, de: dmOrig[0], deNombre: dmOrig[0], texto: dmOrig[1] } : null };
      setTimeout(function () { s._fire('friends:dm:sent', dmPaquete); }, 30);
    }
    if (evento === 'friends:dm:history' && datos) {
      setTimeout(function () {
        var t0 = Date.now() - 600000;
        s._fire('friends:dm:history', { ok: true, con: datos.con, ficha: aria, mensajes: [
          { id: 'dm1', de: datos.con, para: JUGADOR, texto: 'Hello! Do you want to go fishing?', ts: t0 },
          { id: 'dm2', de: JUGADOR, para: datos.con, texto: 'Sure, see you at the river', ts: t0 + 60000 },
          { id: 'dm3', de: datos.con, para: JUGADOR, texto: 'hola amigo, vamos a la mina', ts: t0 + 120000 },
          { id: 'dm4', de: datos.con, para: JUGADOR, texto: '🎣🐟', ts: t0 + 180000 }
        ] });
      }, 20);
    }
    if (evento === 'friends:ir' && datos) {
      var donde = {
        Aria: { ok: true, zona: 'island', x: 1100, y: 690, islaDe: 'Aria', islaDeNombre: 'Aria' },
        Bram: { ok: true, zona: 'mine', x: 0, y: 0 },
        Cid:  { ok: true, zona: 'world', x: 2180, y: 2400 }
      }[datos.playerName] || { ok: false, motivo: 'no_conectado' };
      donde.playerName = datos.playerName;
      donde.nombre = datos.playerName;
      setTimeout(function () { s._fire('friends:ir', donde); }, 20);
    }
  }

  /* (2026-11-29) LOS GREMIOS Y GRUPOS DE MENTIRA (gf-gremios.js), con las reglas de
     Desktop/gremios-grupos.js: Aria te invita a un grupo de pago, Bram a un gremio, y
     hay grupos públicos y gremios para buscar. Lo justo para recorrer el panel: crear,
     pagar (con su confirmación), entrar, invitar, el chat y salir.
     ?grupo=free|paid entra ya en un grupo (con Aria y Cid); ?gremio=1, en un gremio. */
  var EQ = null;
  var PRECIOS_EQ = { pago: 50000, dias: 30, entradaMin: 100, entradaMax: 1000000, maxFree: 5, maxPaid: 8, comisionPct: 5 };
  var CONOCIDOS_EQ = { Aria: 12, Bram: 9, Cid: 3, Dana: 4, Eli: 7, Fen: 20 };
  function miembroEq(n, nivel, extra) {
    var m = { playerName: n, username: n, nivel: nivel, nameColor: null, online: true, canal: 1, zona: 'world',
              desde: new Date(Date.now() - 86400000).toISOString() };
    Object.keys(extra || {}).forEach(function (k) { m[k] = extra[k]; });
    return m;
  }
  function grupoNuevo(tipo, nombre, soyLider, otros) {
    var ms = [miembroEq(JUGADOR, 6, { lider: soyLider })].concat((otros || []).map(function (m, i) { m.lider = !soyLider && i === 0; return m; }));
    return { id: 'g_' + (++EQ.n), nombre: nombre || (JUGADOR + "'s group"), tipo: tipo, comprado: tipo,
             pagoHasta: tipo === 'paid' ? new Date(Date.now() + 30 * 86400000).toISOString() : null,
             entrada: 0, publico: true, max: tipo === 'paid' ? 8 : 5, soyLider: soyLider,
             lider: soyLider ? JUGADOR : ms[1].playerName, creado: new Date().toISOString(), miembros: ms, invitados: [] };
  }
  function gremioNuevo(o, miRango, otros) {
    var ms = [miembroEq(JUGADOR, 6, { rango: miRango })].concat(otros || []);
    return { id: o.id || 'gr_' + (++EQ.n), nombre: o.nombre, tag: o.tag, descripcion: o.descripcion || '', emblema: o.emblema || '🛡️',
             color: o.color || '#3498db', ingreso: o.ingreso || 'solicitud', creado: new Date().toISOString(), max: 50, miRango: miRango,
             lider: miRango === 'lider' ? JUGADOR : ((otros || [])[0] || {}).playerName, miembros: ms, solicitudes: [], invitados: [] };
  }
  function equipos() {
    if (EQ) return EQ;
    var hace = function (ms) { return new Date(Date.now() - ms).toISOString(); };
    EQ = {
      n: 0, grupo: null, gremio: null, reviveUsado: false, enviadas: [], respuestas: 0,
      invGrupo: [{ id: 'g_aria', nombre: 'Night Hunters', tipo: 'paid', entrada: 0, miembros: 3, max: 8, lider: 'Aria', por: 'Aria', cuando: hace(300000) }],
      invGremio: [{ id: 'gr_wolf', nombre: 'Wolf Pack', tag: 'WOLF', emblema: '🐺', color: '#3498db', miembros: 12, por: 'Bram', cuando: hace(3600000) }],
      publicos: [
        { id: 'g_pub1', nombre: 'Forest Rangers', tipo: 'free', entrada: 0, miembros: 2, max: 5, enLinea: 2, lider: 'Cid', liderNivel: 3 },
        { id: 'g_pub2', nombre: 'Golden Raiders', tipo: 'paid', entrada: 2500, miembros: 5, max: 8, enLinea: 4, lider: 'Dana', liderNivel: 21 }
      ],
      gremios: [
        { id: 'gr_wolf', nombre: 'Wolf Pack', tag: 'WOLF', emblema: '🐺', color: '#3498db', ingreso: 'invitacion', descripcion: 'Hunters of the wild lands. Daily boss runs.', miembros: 12, max: 50 },
        { id: 'gr_sun', nombre: 'Sunrise Farmers', tag: 'SUN', emblema: '🍀', color: '#2ecc71', ingreso: 'abierto', descripcion: 'Crops, cows and good vibes.', miembros: 31, max: 50 },
        { id: 'gr_drgn', nombre: 'Dragon Lords', tag: 'DRGN', emblema: '🐉', color: '#e74c3c', ingreso: 'solicitud', descripcion: 'Level 30+ only. PvP and the caldera.', miembros: 49, max: 50 }
      ],
      chats: { grupo: [], gremio: [] }
    };
    var qg = (/[?&]grupo=(free|paid)/.exec(location.search) || [])[1];
    if (qg) {
      EQ.grupo = grupoNuevo(qg, 'Tester crew', true, [miembroEq('Aria', 12, { zona: 'island', islaDe: 'Aria' }), miembroEq('Cid', 3, { zona: 'mine' })]);
      EQ.chats.grupo = [{ id: 'cg1', de: 'Aria', deNombre: 'Aria', nameColor: null, texto: 'Boss in the wild lands at 8, who is in?', cuando: hace(900000) },
                        { id: 'cg2', de: 'Cid', deNombre: 'Cid', nameColor: null, texto: 'me! bring potions 🧪', cuando: hace(600000) }];
    }
    if (/[?&]gremio=1/.test(location.search)) {
      EQ.gremio = gremioNuevo({ nombre: 'Silver Oaks', tag: 'OAK', emblema: '🌲', color: '#1abc9c', ingreso: 'solicitud', descripcion: 'Builders and explorers. We farm together every weekend.' },
        'lider', [miembroEq('Aria', 12, { rango: 'oficial', zona: 'island', islaDe: 'Aria' }), miembroEq('Bram', 9, { rango: 'miembro', zona: 'mine' }),
                  miembroEq('Dana', 4, { rango: 'miembro', online: false, canal: null, zona: null })]);
      EQ.gremio.solicitudes = [{ playerName: 'Eli', username: 'Eli', nivel: 7, nameColor: null, online: true, canal: 1, cuando: hace(900000) }];
      EQ.chats.gremio = [{ id: 'cr1', de: 'Aria', deNombre: 'Aria', nameColor: null, texto: 'Welcome to the new members!', cuando: hace(7200000) }];
    }
    return EQ;
  }
  function reviveGratisLibre() {
    var E = equipos();
    return !!(E.grupo && E.grupo.miembros.length >= 2 && !E.reviveUsado);
  }

  /* (2026-11-29) LA ISLA DE ARIA, de visita, con lo que se puede hacer EN EQUIPO
     (ver /api/lands/visita y gfColocarEnIslaDeCompanero en server2.js): con un grupo
     de pago con ella se construye y se siembra allí. Mis parcelas en su isla llevan
     el prefijo de su huella; lo de Aria va como isla_x_y y lo de Cid como compartido. */
  var PREFIJO_ARIA = 'cisla_a1b2c3d4e5f6_';
  var IMAGENES_ZANAHORIA = { stage1: 'tierra_seca_plant', stage2: 'tierra_mojada_plant', stage3: 'tierra_mojada_plant2',
                             stage4: 'tierra_mojada_plant3', stage5: 'tierra_muerta_plant4' };
  function islaDeAria() {
    if (estado.islaAria) return estado.islaAria;
    estado.islaAria = {
      construcciones: [ { tipo: 'cofre2', gx: 26, gy: 20, ancho: 2, alto: 2 },
                        { tipo: 'parcela', gx: 30, gy: 20, ancho: 2, alto: 2 },
                        { tipo: 'parcela', gx: 33, gy: 20, ancho: 2, alto: 2 },
                        { tipo: 'parcela', gx: 36, gy: 20, ancho: 2, alto: 2 },
                        { tipo: 'parcela', gx: 39, gy: 20, ancho: 2, alto: 2 } ],
      cultivos: [ { plotId: 'isla_33_20', cropType: 'Semillax', growthStage: 3, growthDuration: 60,
                    currentGrowthTime: 20, isWatered: true, isCompleted: false, isDead: false,
                    cropConfig: { images: IMAGENES_ZANAHORIA } },
                  { plotId: 'isla_36_20', cropType: 'Semillax', growthStage: 4, growthDuration: 60,
                    currentGrowthTime: 60, isWatered: true, isCompleted: true, isDead: false,
                    cropConfig: { images: { stage4: 'tierra_mojada_plant3' } } } ],
      deCompaneros: [ { plotId: 'isla_39_20', gx: 39, gy: 20, mio: false, deNombre: 'Cid', cropType: 'Semillax',
                        growthStage: 1, growthDuration: 60, currentGrowthTime: 0, isWatered: false, isCompleted: false,
                        isDead: false, cropConfig: { images: IMAGENES_ZANAHORIA } } ]
    };
    return estado.islaAria;
  }
  function coopConAria() {
    var g = equipos().grupo;
    return !!(g && g.tipo === 'paid' && g.miembros.some(function (m) { return m.playerName === 'Aria'; }));
  }
  /* gfAvisarIsla: a todos los de la isla (aquí, a los sockets de la página). */
  function avisarIsla(evento, datos) {
    setTimeout(function () { sockets.forEach(function (s) { if (s.connected) s._fire(evento, datos); }); }, 30);
  }
  function estadoGrupoFalso() {
    var E = equipos(), g = E.grupo;
    if (g) g.enLinea = g.miembros.filter(function (m) { return m.online; }).length;
    return { ok: true, grupo: g ? JSON.parse(JSON.stringify(g)) : null, invitaciones: g ? [] : E.invGrupo.slice(), precios: PRECIOS_EQ,
             revive: { disponible: reviveGratisLibre(), usadoHoy: E.reviveUsado, requiere: 2, conGrupo: !!g } };
  }
  function estadoGremioFalso() {
    var E = equipos(), g = E.gremio;
    if (g) g.enLinea = g.miembros.filter(function (m) { return m.online; }).length;
    var copia = g ? JSON.parse(JSON.stringify(g)) : null;
    if (copia && copia.miRango === 'miembro') { copia.solicitudes = []; copia.invitados = []; }
    return { ok: true, gremio: copia, invitaciones: g ? [] : E.invGremio.slice(), solicitudesEnviadas: E.enviadas.slice(),
             limites: { max: 50, nombre: [3, 20], tag: [2, 4], descripcion: 160 },
             emblemas: ['🛡️', '⚔️', '🐉', '🦁', '🐺', '🦅', '🌲', '🔥', '💎', '👑', '🌙', '⭐', '🍀', '🌊', '⚡', '🏹'],
             colores: ['#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#1abc9c', '#3498db', '#9b59b6', '#ecf0f1'] };
  }
  function equiposFalsos(s, evento, datos) {
    if (!/^(grupo|gremio):/.test(evento)) return;
    var E = equipos(), d = datos || {}, g = E.grupo, r = E.gremio;
    var dar = function (ev, x, ms) { setTimeout(function () { s._fire(ev, x); }, ms || 25); };
    var aviso = function (tipo, texto) { dar('equipo:aviso', { tipo: tipo, texto: texto }); };
    var deGrupo = function () { dar('grupo:estado', estadoGrupoFalso(), 40); };
    var deGremio = function () { dar('gremio:estado', estadoGremioFalso(), 40); };
    var saldo = function () { return (estado.stats.oro || 0) * 1e6 + (estado.stats.plata || 0) * 1000 + (estado.stats.bronce || 0); };
    var cobrar = function (n) {
      var deB = Math.min(estado.stats.bronce || 0, n), falta = n - deB;
      estado.stats.bronce -= deB;
      if (falta > 0) { var rotas = Math.ceil(falta / 1000); estado.stats.plata -= rotas; estado.stats.bronce += rotas * 1000 - falta; }
      dar('equipo:saldo', { stats: Object.assign({}, estado.stats) });
    };
    var pago = function (accion, precio, extra) {
      if (d.pagar && Math.floor(Number(d.precio) || 0) >= precio) {
        if (saldo() < precio) { aviso('err', 'Not enough coins: ' + precio.toLocaleString('en-US') + ' Bronze needed.'); return false; }
        cobrar(precio);
        return true;
      }
      dar('grupo:precio', Object.assign({ accion: accion, precio: precio, saldo: saldo() }, extra || {}));
      return false;
    };
    var entrarEnGrupo = function (info) {
      var otros = [miembroEq(info.lider || 'Aria', CONOCIDOS_EQ[info.lider] || 12), miembroEq('Bram', 9, { zona: 'mine' })];
      E.grupo = grupoNuevo(info.tipo, info.nombre, false, otros);
      E.grupo.entrada = info.entrada || 0;
      E.chats.grupo = [];
      aviso('ok', 'You joined ' + info.nombre + '.');
      deGrupo();
    };
    var mensaje = function (cual, de, texto) {
      var m = { id: 'c' + (++E.n) + Date.now().toString(36), de: de, deNombre: de, nameColor: null, texto: String(texto || '').slice(0, 300), cuando: new Date().toISOString() };
      E.chats[cual] = E.chats[cual].concat([m]).slice(-80);
      dar(cual + ':chat', m);
    };
    switch (evento) {
      case 'grupo:estado': deGrupo(); return;
      case 'gremio:estado': deGremio(); return;
      case 'grupo:publicos': dar('grupo:publicos', { ok: true, lista: E.publicos.slice() }); return;
      case 'grupo:crear':
        if (g) return aviso('err', 'You are already in a group.');
        if (d.nombre && (String(d.nombre).length < 3 || String(d.nombre).length > 24)) return aviso('err', 'The name needs 3 to 24 characters.');
        if (d.tipo === 'paid' && !pago('crear', PRECIOS_EQ.pago, { tipo: 'paid', dias: PRECIOS_EQ.dias })) return;
        E.grupo = grupoNuevo(d.tipo === 'paid' ? 'paid' : 'free', d.nombre, true, []);
        E.grupo.entrada = Math.floor(Number(d.entrada) || 0);
        E.grupo.publico = d.publico !== false;
        E.chats.grupo = [];
        aviso('ok', 'Group created. Invite your friends!');
        return deGrupo();
      case 'grupo:renovar':
        if (!g || !g.soyLider) return aviso('err', 'Only the leader can do that.');
        if (!pago('renovar', PRECIOS_EQ.pago, { dias: PRECIOS_EQ.dias })) return;
        g.tipo = g.comprado = 'paid'; g.max = 8;
        g.pagoHasta = new Date(Math.max(Date.now(), Date.parse(g.pagoHasta) || 0) + PRECIOS_EQ.dias * 86400000).toISOString();
        aviso('ok', 'Paid perks active until ' + new Date(g.pagoHasta).toLocaleDateString('en-US') + '.');
        return deGrupo();
      case 'grupo:unirse': {
        if (g) return aviso('err', 'You are already in a group.');
        var pub = E.publicos.filter(function (x) { return x.id === d.id; })[0];
        if (!pub) return aviso('err', 'That group no longer exists.');
        if (pub.miembros >= pub.max) return aviso('err', 'That group is full.');
        if (pub.entrada > 0 && !pago('unirse', pub.entrada, { id: pub.id, nombre: pub.nombre })) return;
        return entrarEnGrupo(pub);
      }
      case 'grupo:invitacion:responder': {
        var inv = E.invGrupo.filter(function (x) { return x.id === d.id; })[0];
        if (!inv) return aviso('err', 'That invitation is no longer valid.');
        E.invGrupo = E.invGrupo.filter(function (x) { return x !== inv; });
        if (!d.aceptar) { aviso('info', 'Invitation declined.'); return deGrupo(); }
        if (g) return aviso('err', 'You are already in a group.');
        return entrarEnGrupo(inv);
      }
      case 'grupo:invitar': {
        if (!g || !g.soyLider) return aviso('err', 'Only the leader can invite.');
        var nom = String(d.nombre || '').trim(), nivel = CONOCIDOS_EQ[nom];
        if (!nivel) return aviso('err', 'No player called "' + nom + '".');
        if (g.miembros.some(function (m) { return m.playerName === nom; })) return aviso('err', nom + ' is already in the group.');
        g.invitados.push({ playerName: nom, username: nom, nivel: nivel, nameColor: null, online: true, canal: 1, cuando: new Date().toISOString() });
        aviso('ok', 'Invitation sent to ' + nom + '.');
        deGrupo();
        // A los 3 s acepta (como haría el otro jugador).
        setTimeout(function () {
          var G = E.grupo;
          if (!G || !G.invitados.some(function (i) { return i.playerName === nom; }) || G.miembros.length >= G.max) return;
          G.invitados = G.invitados.filter(function (i) { return i.playerName !== nom; });
          G.miembros.push(miembroEq(nom, nivel));
          aviso('info', '👥 ' + nom + ' joined the group.');
          deGrupo();
        }, 3000);
        return;
      }
      case 'grupo:invitacion:cancelar':
        if (g) g.invitados = g.invitados.filter(function (i) { return i.playerName !== d.playerName; });
        return deGrupo();
      case 'grupo:expulsar':
        if (!g || !g.soyLider) return aviso('err', 'Only the leader can do that.');
        g.miembros = g.miembros.filter(function (m) { return m.playerName !== d.playerName; });
        aviso('ok', d.playerName + ' was removed from the group.');
        return deGrupo();
      case 'grupo:lider':
        if (!g || !g.soyLider) return aviso('err', 'Only the leader can do that.');
        g.soyLider = false; g.lider = d.playerName;
        g.miembros.forEach(function (m) { m.lider = m.playerName === d.playerName; });
        aviso('ok', d.playerName + ' is now the leader.');
        return deGrupo();
      case 'grupo:editar':
        if (!g || !g.soyLider) return aviso('err', 'Only the leader can do that.');
        if (d.nombre != null) g.nombre = String(d.nombre);
        if (d.entrada != null) g.entrada = Math.floor(Number(d.entrada) || 0);
        if (d.publico != null) g.publico = !!d.publico;
        aviso('ok', 'Group updated.');
        return deGrupo();
      case 'grupo:salir':
        if (!g) return aviso('err', 'You are not in a group.');
        E.grupo = null; aviso('ok', 'You left ' + g.nombre + '.');
        return deGrupo();
      case 'grupo:disolver':
        if (!g || !g.soyLider) return aviso('err', 'Only the leader can do that.');
        E.grupo = null; aviso('ok', g.nombre + ' was disbanded.');
        return deGrupo();
      case 'grupo:chat':
      case 'gremio:chat': {
        var cual = evento.split(':')[0];
        if (!(cual === 'grupo' ? g : r)) return aviso('err', cual === 'grupo' ? 'You are not in a group.' : 'You are not in a guild.');
        var t = String(d.texto || '').replace(/\s+/g, ' ').trim();
        if (!t) return;
        mensaje(cual, JUGADOR, t);
        // Contesta alguien (uno de cada dos mensajes), para ver llegar uno ajeno.
        if (++E.respuestas % 2 === 1) setTimeout(function () { mensaje(cual, 'Aria', cual === 'grupo' ? 'On my way! 🏃' : 'Nice, see you there 👍'); }, 1800);
        return;
      }
      case 'grupo:chat:historial':
        return dar('grupo:chat:historial', { ok: true, mensajes: g ? E.chats.grupo.slice() : [] });
      case 'gremio:chat:historial':
        return dar('gremio:chat:historial', { ok: true, mensajes: r ? E.chats.gremio.slice() : [] });
      case 'gremio:buscar': {
        var q = String(d.q || '').trim().toLowerCase();
        var lista = E.gremios.filter(function (x) { return !q || x.nombre.toLowerCase().indexOf(q) >= 0 || x.tag.toLowerCase().indexOf(q) >= 0; })
          .map(function (x) { return Object.assign({}, x, { solicitado: E.enviadas.some(function (e) { return e.id === x.id; }) }); });
        return dar('gremio:lista', { ok: true, q: String(d.q || '').trim(), lista: lista });
      }
      case 'gremio:crear': {
        if (r) return aviso('err', 'You are already in a guild.');
        var nm = String(d.nombre || '').trim(), tg = String(d.tag || '').toUpperCase();
        if (nm.length < 3 || nm.length > 20) return aviso('err', 'The name needs 3 to 20 characters.');
        if (!/^[A-Z0-9]{2,4}$/.test(tg)) return aviso('err', 'The tag needs 2 to 4 letters or numbers.');
        if (E.gremios.some(function (x) { return x.tag === tg; })) return aviso('err', 'The tag [' + tg + '] is taken.');
        E.gremio = gremioNuevo({ nombre: nm, tag: tg, emblema: d.emblema, color: d.color, ingreso: d.ingreso, descripcion: d.descripcion }, 'lider', []);
        E.chats.gremio = [];
        aviso('ok', 'Guild [' + tg + '] ' + nm + ' founded!');
        return deGremio();
      }
      case 'gremio:unirse': {
        if (r) return aviso('err', 'You are already in a guild.');
        var gr = E.gremios.filter(function (x) { return x.id === d.id; })[0];
        if (!gr) return aviso('err', 'That guild no longer exists.');
        if (gr.miembros >= gr.max) return aviso('err', 'That guild is full.');
        if (gr.ingreso === 'invitacion') return aviso('err', 'That guild only accepts invited players.');
        if (gr.ingreso === 'solicitud') {
          if (!E.enviadas.some(function (e) { return e.id === gr.id; })) E.enviadas.push({ id: gr.id, nombre: gr.nombre, tag: gr.tag, emblema: gr.emblema, color: gr.color });
          aviso('ok', 'Request sent to [' + gr.tag + ']. An officer will answer.');
          return deGremio();
        }
        E.gremio = gremioNuevo(gr, 'miembro', [miembroEq('Fen', 20, { rango: 'lider' }), miembroEq('Eli', 7, { rango: 'oficial' })]);
        E.enviadas = [];
        aviso('ok', 'Welcome to [' + gr.tag + '] ' + gr.nombre + '!');
        return deGremio();
      }
      case 'gremio:solicitud:cancelar':
        E.enviadas = E.enviadas.filter(function (e) { return e.id !== d.id; });
        aviso('info', 'Request cancelled.');
        return deGremio();
      case 'gremio:invitacion:responder': {
        var ig = E.invGremio.filter(function (x) { return x.id === d.id; })[0];
        if (!ig) return aviso('err', 'That invitation is no longer valid.');
        E.invGremio = E.invGremio.filter(function (x) { return x !== ig; });
        if (!d.aceptar) { aviso('info', 'Invitation declined.'); return deGremio(); }
        var base = E.gremios.filter(function (x) { return x.id === ig.id; })[0] || ig;
        E.gremio = gremioNuevo(base, 'miembro', [miembroEq('Bram', 9, { rango: 'lider', zona: 'mine' }), miembroEq('Aria', 12, { rango: 'oficial' })]);
        E.enviadas = [];
        aviso('ok', 'Welcome to [' + base.tag + '] ' + base.nombre + '!');
        return deGremio();
      }
      case 'gremio:solicitud:responder':
        if (!r || r.miRango === 'miembro') return aviso('err', 'Only officers can do that.');
        var so = r.solicitudes.filter(function (x) { return x.playerName === d.playerName; })[0];
        r.solicitudes = r.solicitudes.filter(function (x) { return x !== so; });
        if (so && d.aceptar) r.miembros.push(miembroEq(so.playerName, so.nivel, { rango: 'miembro' }));
        aviso(d.aceptar ? 'ok' : 'info', d.aceptar ? d.playerName + ' joined the guild.' : 'Request declined.');
        return deGremio();
      case 'gremio:invitar': {
        if (!r || r.miRango === 'miembro') return aviso('err', 'Only officers can invite.');
        var ni = String(d.nombre || '').trim();
        if (!CONOCIDOS_EQ[ni]) return aviso('err', 'No player called "' + ni + '".');
        r.invitados.push({ playerName: ni, username: ni, nivel: CONOCIDOS_EQ[ni], nameColor: null, online: true, canal: 1, cuando: new Date().toISOString() });
        aviso('ok', 'Invitation sent to ' + ni + '.');
        return deGremio();
      }
      case 'gremio:invitacion:cancelar':
        if (r) r.invitados = r.invitados.filter(function (i) { return i.playerName !== d.playerName; });
        return deGremio();
      case 'gremio:expulsar':
        if (!r || r.miRango === 'miembro') return aviso('err', 'Only officers can do that.');
        r.miembros = r.miembros.filter(function (m) { return m.playerName !== d.playerName; });
        aviso('ok', d.playerName + ' was removed from the guild.');
        return deGremio();
      case 'gremio:rango':
        if (!r || r.miRango !== 'lider') return aviso('err', 'Only the leader can do that.');
        r.miembros.forEach(function (m) { if (m.playerName === d.playerName) m.rango = d.rango === 'oficial' ? 'oficial' : 'miembro'; });
        aviso('ok', d.playerName + (d.rango === 'oficial' ? ' is now an officer.' : ' is now a member.'));
        return deGremio();
      case 'gremio:lider':
        if (!r || r.miRango !== 'lider') return aviso('err', 'Only the leader can do that.');
        r.miembros.forEach(function (m) { if (m.playerName === d.playerName) m.rango = 'lider'; else if (m.playerName === JUGADOR) m.rango = 'oficial'; });
        r.miRango = 'oficial'; r.lider = d.playerName;
        aviso('ok', d.playerName + ' now leads the guild.');
        return deGremio();
      case 'gremio:editar':
        if (!r || r.miRango !== 'lider') return aviso('err', 'Only the leader can do that.');
        ['descripcion', 'emblema', 'color', 'ingreso'].forEach(function (k) { if (d[k] != null) r[k] = d[k]; });
        aviso('ok', 'Guild updated.');
        return deGremio();
      case 'gremio:salir':
        if (!r) return aviso('err', 'You are not in a guild.');
        E.gremio = null; aviso('ok', 'You left [' + r.tag + '] ' + r.nombre + '.');
        return deGremio();
      case 'gremio:disolver':
        if (!r || r.miRango !== 'lider') return aviso('err', 'Only the leader can do that.');
        E.gremio = null; aviso('ok', '[' + r.tag + '] ' + r.nombre + ' was disbanded.');
        return deGremio();
    }
  }

  /* EL HUERTO DE MENTIRA: la configuración de una semilla y los cultivos
     sembrados, lo justo para sembrar en las parcelas de la isla. */
  /* Una casilla de la isla de Aria (cisla_) que no se puede sembrar: el motivo, o null. */
  function motivoCislaOcupada(plotId) {
    if (String(plotId).indexOf(PREFIJO_ARIA) !== 0) return null;
    var p = String(plotId).slice(PREFIJO_ARIA.length), iA = islaDeAria();
    if (iA.cultivos.some(function (k) { return k.plotId === 'isla_' + p; }) ||
        iA.deCompaneros.some(function (k) { return k.plotId === 'isla_' + p; }) ||
        estado.cultivos.some(function (k) { return k.plotId === plotId; })) return 'This plot already has a crop.';
    if (!coopConAria()) return "Only members of a paid group can plant on each other's islands.";
    return null;
  }
  function huertoFalso(s, evento, datos, ack) {
    // (2026-11-29) Las dos preguntas de antes de sembrar (antispam y casilla libre), como server2.js.
    if (evento === 'checkPlantLock') setTimeout(function () { s._fire('plantLockStatus', { locked: false, secondsRemaining: 0 }); }, 20);
    if (evento === 'plantCheck' && typeof ack === 'function') {
      var mC = motivoCislaOcupada(datos && datos.plotId);
      setTimeout(function () { ack(mC ? { ok: false, error: mC } : { ok: true }); }, 20);
    }
    var CONFIG = {
      Semillax: { id: 'Semillax', name: 'Zanahoria', growthTime: 60, waterCost: 1, foodCost: 0.2, wateringCost: 0.5,
                  levelReq: 0, images: { stage1: 'tierra_seca_plant', stage2: 'tierra_mojada_plant',
                  stage3: 'tierra_mojada_plant2', stage4: 'tierra_mojada_plant3', stage5: 'tierra_muerta_plant4' },
                  rewards: { item: 'zanahoria_buena', quantity: 1 } }
    };
    if (evento === 'getCropConfig') setTimeout(function () { s._fire('cropConfig', CONFIG); }, 20);
    if (evento === 'getUserCrops') setTimeout(function () { s._fire('userCropsData', { crops: estado.cultivos.slice() }); }, 20);
    if (evento === 'plantSeed' && datos) {
      var crop = { userId: datos.userId, plotId: datos.plotId, cropType: datos.seedType, seedType: datos.seedType,
                   growthStage: 1, isWatered: false, isCompleted: false, isDead: false,
                   growthDuration: 60, currentGrowthTime: 0, cropConfig: CONFIG[datos.seedType] };
      // (2026-11-29) Una casilla física, un cultivo: en la isla de Aria, ni encima de lo suyo ni de lo de Cid.
      if (String(datos.plotId).indexOf(PREFIJO_ARIA) === 0) {
        var mS = motivoCislaOcupada(datos.plotId);
        if (mS) {
          setTimeout(function () { s._fire('plantError', { plotId: datos.plotId, error: mS }); }, 30);
          return;
        }
        avisarIsla('isla:cultivos', { plotId: 'isla_' + String(datos.plotId).slice(PREFIJO_ARIA.length) });
      }
      estado.cultivos.push(crop);
      setTimeout(function () { s._fire('plantSuccess', { plotId: datos.plotId, crop: crop }); }, 30);
    }
  }

  /* LA ARENA DE MENTIRA. No imita al servidor: usa EL MISMO MOTOR que lleva
     server2.js (gf-brawl-motor.js, que el index ya carga), con un "host" de
     juguete y 40 ms de red en cada sentido. Así la prueba juega partidas de
     verdad —moverse, disparar, cajas, huesos, niebla, bots— sin servidor:
     diaria contra un zorro, PvP contra dos "jugadores" (que son bots) y
     práctica contra tres. */
  var RED_MS = 40;
  var brawl = null;
  // Como estadoDeDiaria() en server2.js: la ventana de 24 h empieza con la primera.
  var diarioFin = Date.now() + 19 * 3600 * 1000 + 25 * 60 * 1000;
  var diario = { done: 1, max: 5, remaining: 4, nextRound: 2, wins: 1, resetsInMs: diarioFin - Date.now() };
  function combateFalso(s, evento, datos) {
    if (evento === 'battle:dailyStatus') {
      diario.resetsInMs = Math.max(0, diarioFin - Date.now());
      setTimeout(function () { s._fire('battle:daily', diario); }, 20);
      return;
    }
    var M = window.GFBrawlMotor;
    if (!M) return;
    if (evento === 'brawl:bot' || evento === 'brawl:practica' || evento === 'brawl:cola') {
      if (brawl && brawl.P.fase !== 'fin') {
        if (evento === 'brawl:practica' && brawl.esperando) { clearTimeout(brawl.esperando); brawl = null; }
        else { setTimeout(function () { s._fire('brawl:error', { error: 'already_in_battle' }); }, 10); return; }
      }
      var modo = evento === 'brawl:bot' ? 'bot' : (evento === 'brawl:practica' ? 'practica' : 'pvp');
      if (modo === 'pvp') {
        /* La sala de espera con lista y "Ready" (ver brawlAvisarSala en
           server2.js): Aria y Bram se ponen listos solos; se empieza cuando
           el jugador le da a Ready (o a los 20 s, como red). */
        var sala = [
          { nombre: JUGADOR, mascota: 'Firulais', nivel: 6, listo: false, yo: true },
          { nombre: 'Aria', mascota: 'Luna', nivel: 5, listo: false, yo: false },
          { nombre: 'Bram', mascota: 'Rex', nivel: 7, listo: false, yo: false }
        ];
        var avisar = function () {
          s._fire('brawl:sala', { jugadores: sala.length, max: 6, listos: sala.filter(function (x) { return x.listo; }).length,
                                  empiezaEnMs: 20000, lista: JSON.parse(JSON.stringify(sala)) });
        };
        setTimeout(function () { s._fire('brawl:enCola', { posicion: 1, enCola: 1, empiezaEnMs: 20000 }); }, 30);
        setTimeout(avisar, 600);
        setTimeout(function () { sala[1].listo = true; avisar(); }, 1200);
        setTimeout(function () { sala[2].listo = true; avisar(); }, 1800);
        var espera = setTimeout(function () { arrancarArena(s, modo); }, 20000);
        brawl = { P: { fase: 'cola' }, esperando: espera, sala: sala, avisar: avisar, socket: s };
      } else {
        setTimeout(function () { arrancarArena(s, modo); }, 250);
      }
      return;
    }
    if (brawl && brawl.P && brawl.P.fase === 'cola' && evento === 'brawl:listo' && brawl.sala) {
      brawl.sala[0].listo = !!(datos && datos.listo);
      brawl.avisar();
      if (brawl.sala.every(function (x) { return x.listo; })) {
        clearTimeout(brawl.esperando);
        estado.salaLista = true;
        setTimeout(function () { arrancarArena(s, 'pvp'); }, 300);
      }
      return;
    }
    if (!brawl || !brawl.P || brawl.P.fase === 'cola') {
      if (evento === 'brawl:salirCola' || evento === 'brawl:salir') {
        if (brawl && brawl.esperando) clearTimeout(brawl.esperando);
        brawl = null;
      }
      return;
    }
    var P = brawl.P, yo = brawl.yo;
    var copia = datos == null ? datos : JSON.parse(JSON.stringify(datos));
    setTimeout(function () {
      if (!brawl || brawl.P !== P) return;
      try {
        if (evento === 'brawl:mover') M.entrada(P, yo, copia);
        else if (evento === 'brawl:disparo') M.disparar(P, yo, copia);
        else if (evento === 'brawl:rendirse') M.abandonar(P, yo, { irse: false });
        else if (evento === 'brawl:salir' || evento === 'brawl:salirCola') {
          M.abandonar(P, yo, { irse: true });
          P._fuera = true;
        }
      } catch (e) { console.error('[arena de mentira]', e); }
    }, RED_MS);
  }
  var arenaN = 0;
  function arrancarArena(s, modo) {
    var M = window.GFBrawlMotor;
    var arenas = Object.keys(M.ARENAS);
    var bots;
    if (modo === 'bot') {
      bots = [{ especie: 'zorro', petName: 'Rusty', playerName: 'Red Fox · Round 2', nivel: 5, maxHp: 140, ataque: 20, astucia: 0.3, vidaFija: true }];
    } else if (modo === 'practica') {
      bots = [
        { especie: 'cerdo', petName: 'Tusk', playerName: 'Wild Boar · Practice', nivel: 6, maxHp: 152, ataque: 22, astucia: 0.30 },
        { especie: 'cuervo', petName: 'Shade', playerName: 'Old Crow · Practice', nivel: 6, maxHp: 152, ataque: 22, astucia: 0.38 },
        { especie: 'cocodrilo', petName: 'Gnash', playerName: 'Swamp Croc · Practice', nivel: 6, maxHp: 152, ataque: 22, astucia: 0.46 }
      ];
    } else {
      bots = [
        { especie: 'perro', petName: 'Toby', playerName: 'Lucia', nivel: 6, maxHp: 152, ataque: 22, astucia: 0.4 },
        { especie: 'perro', petName: 'Kira', playerName: 'Marco', nivel: 7, maxHp: 164, ataque: 24, astucia: 0.35 }
      ];
    }
    var luchadores = [{ clave: 'yo', humano: true, playerName: JUGADOR, petName: 'Firulais', address: DIRECCION,
                        especie: 'perro', nivel: 6, maxHp: 152, ataque: 22, salud: 1 }];
    bots.forEach(function (b, i) { b.clave = 'bot' + i; b.humano = false; luchadores.push(b); });
    var P = null;
    var host = {};
    P = M.crearPartida({
      id: (modo === 'bot' ? 'b_' : modo === 'practica' ? 'p_' : 'm_') + Date.now(),
      modo: modo, ronda: modo === 'bot' ? diario.nextRound : null,
      arena: (window.__arenaPrueba && M.ARENAS[window.__arenaPrueba]) ? window.__arenaPrueba : arenas[arenaN++ % arenas.length],
      luchadores: luchadores,
      extraInicio: modo === 'bot' ? { daily: diario } : null,
      enviar: function (l, ev, d) {
        if (l.clave !== 'yo') return;
        var c = JSON.parse(JSON.stringify(d));
        setTimeout(function () { if (!P || !P._fuera) s._fire(ev, c); }, RED_MS);
      },
      alTerminar: function (Pf, r) {
        clearInterval(host.reloj);
        var fila = r.puestos.filter(function (f) { return f.clave === 'yo'; })[0];
        var gano = !!fila && fila.puesto === 1;
        if (modo === 'bot') {
          diario = { done: diario.done + 1, max: 5, remaining: Math.max(0, 4 - diario.done), nextRound: Math.min(5, diario.done + 2), wins: diario.wins + (gano ? 1 : 0),
                     resetsInMs: Math.max(0, diarioFin - Date.now()) };
        }
        var fin = {
          matchId: Pf.id, modo: modo, ronda: Pf.ronda, resultado: gano ? 'win' : 'lose',
          puesto: fila ? fila.puesto : r.puestos.length, de: r.puestos.length, yo: fila ? fila.id : null,
          puntos: modo === 'practica' ? 0 : (modo === 'bot' ? (gano ? 1 : 0) : (gano ? 3 : 1)),
          motivo: r.motivo, duracionMs: r.duracionMs, daily: modo === 'bot' ? diario : null,
          petLevel: 6, tabla: r.puestos,
          // La arena da EXP (misma tabla que expDeArena en server2.js).
          exp: modo === 'practica' ? 0 : (modo === 'bot' ? (gano ? 60 : 15) : ([100, 60, 40, 25][Math.min(3, (fila ? fila.puesto : 9) - 1)])),
          expTotal: null
        };
        setTimeout(function () {
          if (!Pf._fuera) s._fire('brawl:fin', fin);
          if (modo === 'bot') s._fire('battle:daily', diario);
          if (brawl && brawl.P === Pf) brawl = null;
        }, RED_MS + 30);
      }
    });
    host.reloj = setInterval(function () {
      try { M.paso(P); } catch (e) { console.error('[arena de mentira] paso', e); clearInterval(host.reloj); }
      if (P._fuera && P.fase !== 'fin') { /* se fue: sigue sola hasta acabar */ }
    }, 50);
    brawl = { P: P, yo: 1, host: host };
    window.__arenaFalsa = brawl;
  }
  SocketFalso.prototype.timeout = function () { return this; };
  Object.defineProperty(SocketFalso.prototype, 'volatile', { get: function () { return this; } });

  function ioFalso() { return new SocketFalso(); }
  ioFalso.connect = ioFalso;
  ioFalso.io = ioFalso;
  var ioActual = ioFalso;
  Object.defineProperty(window, 'io', {
    configurable: true,
    get: function () { return ioActual; },
    // El socket.io real no se usa aquí; los envoltorios del juego
    // (gf-sesion-unica.js) sí, para poder probarlos.
    set: function (v) { if (typeof v === 'function' && v.__gfSesion) ioActual = v; }
  });

  /* MOTOR MANUAL. Con la pestaña oculta el navegador no da fotogramas y el
     juego se queda parado (una transición de escena no llega a hacerse nunca).
     Mientras la página esté oculta, esto hace avanzar el bucle a mano: 30
     pasos de 16,7 ms cada cuarto de segundo. Con la página visible no hace
     nada: manda el bucle de verdad. */
  /* Tampoco llegan fotogramas si la página está "visible" pero el panel que
     la contiene no se está pintando (el navegador integrado de las pruebas,
     minimizado): se detecta mirando si requestAnimationFrame sigue vivo. */
  var rafVivo = performance.now();
  (function latir() { rafVivo = performance.now(); requestAnimationFrame(latir); })();
  var motorT = 0;
  setInterval(function () {
    var sinFotogramas = performance.now() - rafVivo > 400;
    if (!document.hidden && !sinFotogramas) { motorT = 0; return; }
    var g = window.game;
    if (!g || !g.isRunning || typeof g.step !== 'function') return;
    if (!motorT) motorT = (g.loop && g.loop.time) || performance.now();
    // A tiempo real (antes iba al doble: 30 pasos cada 250 ms). Con el
    // combate en tiempo real eso importa: el servidor recorta lo que se anda.
    var ahora = performance.now();
    var pasos = Math.max(1, Math.min(30, Math.floor((ahora - motorT) / 16.67)));
    for (var i = 0; i < pasos; i++) {
      motorT += 16.67;
      try { g.step(motorT, 16.67); } catch (e) { apuntar('motor', [e]); break; }
    }
  }, 50);

  window.__mock = {
    estado: estado,
    sockets: sockets,
    // (2026-11-29) Un compañero siembra (o cosecha) en una parcela de MI isla, y el
    // servidor avisa a la isla (isla:cultivos), como gfAvisarIsla.
    siembraCompanero: function (gx, gy, nombre) {
      estado.compartidosMios = estado.compartidosMios.filter(function (k) { return !(k.gx === gx && k.gy === gy); });
      estado.compartidosMios.push({ plotId: 'isla_' + gx + '_' + gy, gx: gx, gy: gy, mio: false, deNombre: nombre || 'Aria',
                                    cropType: 'Semillax', growthStage: 2, growthDuration: 60, currentGrowthTime: 10,
                                    isWatered: true, isCompleted: false, isDead: false, cropConfig: { images: IMAGENES_ZANAHORIA } });
      avisarIsla('isla:cultivos', { plotId: 'isla_' + gx + '_' + gy });
      return estado.compartidosMios.length;
    },
    cosechaCompanero: function (gx, gy) {
      estado.compartidosMios = estado.compartidosMios.filter(function (k) { return !(k.gx === gx && k.gy === gy); });
      if (estado.islaAria) estado.islaAria.deCompaneros = estado.islaAria.deCompaneros.filter(function (k) { return !(k.gx === gx && k.gy === gy); });
      avisarIsla('isla:cultivos', { plotId: 'isla_' + gx + '_' + gy });
      return estado.compartidosMios.length;
    },
    // Sale del grupo de pago (el servidor deja de dar `coop`).
    sinGrupo: function () { equipos().grupo = null; return true; },
    // Intervalos creados entre `desdeMs` y `hastaMs` que siguen vivos.
    intervalosDesde: function (desdeMs, hastaMs) {
      var out = [];
      intervalos.forEach(function (r, id) {
        if (r.cuando < desdeMs || (hastaMs && r.cuando > hastaMs)) return;
        out.push(r.ms + 'ms @ ' + r.pila);
      });
      return out;
    },
    // Oyentes del DOM puestos después de `desdeMs` que siguen enganchados a
    // algo que sigue vivo en la página, agrupados por quién los puso.
    oyentesDesde: function (desdeMs, hastaMs) {
      var grupos = {};
      oyentesDom.forEach(function (r) {
        if (r.cuando < desdeMs || (hastaMs && r.cuando > hastaMs)) return;
        var t = r.t.deref();
        if (!t || !r.fn.deref()) return;
        var vivo = t === window || t === document || t.isConnected ||
                   (typeof VisualViewport !== 'undefined' && t instanceof VisualViewport);
        if (!vivo) return;
        var clave = r.tipo + ' @ ' + r.pila;
        grupos[clave] = (grupos[clave] || 0) + 1;
      });
      return grupos;
    },
    // setTimeout / rAF que siguen pendientes, creados en [desde, hasta].
    pendientesDesde: function (desdeMs, hastaMs) {
      var out = [];
      pendientes.forEach(function (r) {
        if (r.cuando < desdeMs || (hastaMs && r.cuando > hastaMs)) return;
        out.push(r.tipo + (r.ms != null ? ' ' + r.ms + 'ms' : '') + ' @' + Math.round(r.cuando) + ' ' + r.pila);
      });
      return out;
    },
    // Para bisecar: quita los oyentes / intervalos creados en [desde, hasta]
    // cuya pila contenga `filtro`. Devuelve cuántos quitó.
    quitarOyentes: function (desdeMs, hastaMs, filtro) {
      var n = 0;
      oyentesDom.forEach(function (r) {
        if (r.cuando < desdeMs || r.cuando > hastaMs) return;
        if (filtro && r.pila.indexOf(filtro) < 0) return;
        var t = r.t.deref(), fn = r.fn.deref();
        if (!t || !fn) return;
        remNativo.call(t, r.tipo, fn, r.cap);
        oyentesDom.delete(r); n++;
      });
      return n;
    },
    quitarIntervalos: function (desdeMs, hastaMs, filtro) {
      var n = 0;
      intervalos.forEach(function (r, id) {
        if (r.cuando < desdeMs || r.cuando > hastaMs) return;
        if (r.pila.indexOf('_prueba_offline_mock') >= 0) return;
        if (filtro && r.pila.indexOf(filtro) < 0) return;
        ciNativo.call(window, id); intervalos.delete(id); n++;
      });
      return n;
    },
    // Simula que entra otro jugador en la sala del socket global.
    entraOtro: function (id, x, y) {
      var s = window.globalSocket;
      if (s && s._fire) s._fire('newPlayer', { id: id || 'otro1', x: x || 2150, y: y || 2380, username: 'Amigo',
        direction: 'right', directionx: 'stop_right', nivel: 3, petLevel: 2, dogName: 'Toby' });
    },
    // Otro jugador te da un espadazo (como lo mandaría el servidor).
    meHieren: function (dano, deX, deY) {
      var s = window.globalSocket;
      estado.stats.vida = Math.max(0, estado.stats.vida - (dano || 6));
      if (s && s._fire) s._fire('pvp:herido', { de: 'otro1', deNombre: 'Amigo', dano: dano || 6, muerto: estado.stats.vida <= 0,
        stats: { vida: estado.stats.vida, agua: estado.stats.agua, comida: estado.stats.comida }, x: deX || 0, y: deY || 0 });
    },
    // Otro jugador mueve la espada (solo se ve).
    tajoDe: function (id, dir) {
      var s = window.globalSocket;
      if (s && s._fire) s._fire('pvp:tajo', { id: id || 'otro1', dir: dir || 'left', arma: 'espada_hierro' });
    },
    seVaOtro: function (id) {
      var s = window.globalSocket;
      if (s && s._fire) s._fire('playerLeft', { id: id || 'otro1' });
    },
    // (2026-11-29) Un compañero de un grupo de pago mata algo cerca y comparte el botín
    // (como 'grupo:botin' en server2.js), en la sala de la escena activa.
    botinGrupo: function (dx, dy, tipo) {
      var s = window.globalSocket;
      var escenas = (window.game && window.game.scene && window.game.scene.getScenes(true)) || [];
      var sc = escenas.filter(function (e) { return typeof e._salaDeEscena === 'function' && e.player; })[0];
      if (!s || !s._fire || !sc) return false;
      var t = Date.now();
      s._fire('grupo:botin', { de: 'Aria', sala: sc._salaDeEscena() + '#1', x: sc.player.x + (dx == null ? 140 : dx), y: sc.player.y + (dy || 0),
        tipo: tipo || 'lobo', caducaMs: 300000,
        botin: [{ id: 'bg' + t, itemId: 'mineral_hierro', cantidad: 2 }, { id: 'bg' + (t + 1), itemId: 'moneda_bronce', cantidad: 350, incentivo: true }] });
      return ['bg' + t, 'bg' + (t + 1)];
    },
    // Lo coge otro compañero: se quita aquí también.
    botinFuera: function (id) {
      var s = window.globalSocket;
      if (s && s._fire) s._fire('grupo:botin:fuera', { id: id });
    },
    // Un compañero cerca caza un monstruo: la experiencia compartida.
    ayudaGrupo: function (exp) {
      var s = window.globalSocket;
      if (s && s._fire) s._fire('grupo:ayuda', { de: 'Aria', tipo: 'lobo', nombre: 'Wolf', exp: exp || 25, expTotal: (estado.stats.exp = (estado.stats.exp || 0) + (exp || 25)) });
    }
  };
  console.log('[mock] backend de mentira instalado');
})();
