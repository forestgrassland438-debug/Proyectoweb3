/* =============================================================================
 * GF GREMIOS — gremios (guilds) y grupos free o de pago, dentro del panel de amigos
 * =============================================================================
 *
 * EL ENCARGO (2026-11-29)
 * ---------------------------------------------------------------------------
 * "En el botón de amigos quiero un apartado para poder crear guilds, crear
 *  grupos free o de pago con entradas free o pagas, y que los grupos free no
 *  tengan los mismos privilegios que los de pago: los free solo podrán ayudarse
 *  a matar enemigos o monstruos y tendrán un revivir gratis diario, y los de
 *  pago podrán ver y tomar lo que un compañero ve cuando mata a un monstruo
 *  (recompensas compartidas) y construir juntos en cualquier Lands o sembrar o
 *  compartir siembra."
 *
 * DÓNDE VIVE
 * ---------------------------------------------------------------------------
 * Es la quinta pestaña del panel de amigos (gf-amigos.js), "Guilds", con dos
 * vistas: 👥 Group y 🛡️ Guild. gf-amigos le presta la lista (`.gfa-lista`) y sus
 * piezas (filaJugador, confirmar, avisos, ir con un jugador, visitar su isla) y
 * este módulo pinta lo suyo dentro. Todo lo demás —cobros, permisos, quién es
 * líder, cuánto vale entrar— lo decide el SERVIDOR (Desktop/gremios-grupos.js);
 * aquí solo se enseña lo que dice y se le pide.
 *
 * LO QUE HAY QUE SABER DEL SERVIDOR
 * ---------------------------------------------------------------------------
 *  · Cada acción tiene un freno de 350 ms por socket (salvo los estados y los
 *    chats). Por eso las acciones salen por una COLA con 420 ms entre una y
 *    otra: dos clics seguidos no se convierten en "Slow down a little".
 *  · Lo que cuesta bronce responde primero `grupo:precio`: se pregunta aquí y,
 *    si se acepta, se vuelve a pedir lo mismo con { pagar: true, precio }.
 *  · Los nombres de jugador llegan escapados (como en los privados) y se
 *    desescapan; los nombres de grupo/gremio y los chats llegan tal cual. Todo
 *    se pinta con textContent: aquí no hay innerHTML en ningún sitio.
 *  · `grupo:botin` (el botín compartido de un grupo de pago) se suelta en el
 *    suelo con el mismo sistema de montones de la mina y el salvaje
 *    (GFMinaSerpiente._botin); `grupo:botin:fuera` lo quita cuando lo coge otro.
 *
 * TODO EL TEXTO QUE VE EL JUGADOR ESTÁ EN INGLÉS. Los comentarios, no.
 *
 * API
 * ---------------------------------------------------------------------------
 *   GFGremios.montar(scene) / desmontar(scene)   (los llama GFAmigos)
 *   GFGremios.pintar(lista, ui)                  (lo llama GFAmigos en la pestaña 'teams')
 *   GFGremios.pedir()                            refresca estados y listas
 *   GFGremios.pendientes()                       invitaciones + solicitudes + chats sin leer
 *   GFGremios.grupo() / gremio() / esDePago() / companero(playerName)
 *   GFGremios.abrir('grupo' | 'gremio')
 * ========================================================================== */
(function (global) {
  'use strict';

  var doc = global.document;

  // Las acciones que el servidor NO frena (ver SIN_FRENO en gremios-grupos.js).
  var SIN_FRENO = { 'gremio:estado': 1, 'grupo:estado': 1, 'gremio:chat': 1, 'grupo:chat': 1,
                    'gremio:chat:historial': 1, 'grupo:chat:historial': 1 };
  var ESPACIO_MS = 420;          // entre dos acciones frenadas (el servidor pide 350)
  var COLA_MAX = 6;
  var CHAT_MAX = 80;             // mensajes que se guardan por chat
  var PUBLICOS_CADA_MS = 20000;  // la lista de grupos públicos se pide sola como mucho cada 20 s

  var EMBLEMAS_DEF = ['🛡️', '⚔️', '🐉', '🦁', '🐺', '🦅', '🌲', '🔥', '💎', '👑', '🌙', '⭐', '🍀', '🌊', '⚡', '🏹'];
  var COLORES_DEF = ['#e74c3c', '#e67e22', '#f1c40f', '#2ecc71', '#1abc9c', '#3498db', '#9b59b6', '#ecf0f1'];
  var INGRESO_TXT = { abierto: 'Open', solicitud: 'By request', invitacion: 'Invite only' };

  var socket = null, oyentes = [];
  var escena = null;
  var U = null;                  // las piezas de gf-amigos (ver amigos())

  var est = {
    grupo: null,                 // el último grupo:estado (o null si no ha llegado)
    gremio: null,                // el último gremio:estado
    publicos: null, publicosEn: 0,
    busqueda: null, buscando: false,
    chats: { grupo: [], gremio: [] },
    chatPedido: { grupo: false, gremio: false },
    noLeidos: { grupo: 0, gremio: 0 }
  };
  var vista = 'grupo';           // 'grupo' | 'gremio'
  var subvista = null;           // null | 'grupo' | 'gremio' (el chat de cada uno)
  var resetScroll = false;
  var borrador = {};             // lo escrito en los formularios, para que repintar no lo borre
  var abiertos = {};             // qué <details> están abiertos
  var errores = {};              // errores de validación por campo
  var pedidos = {};              // lo último pedido por acción de pago, para repetirlo pagando
  var enCurso = {};              // clave -> ms: botones que ya se pulsaron (evita el doble clic)
  var pedidoEstadoEn = 0;
  var chatPegado = { grupo: true, gremio: true };

  try { var v0 = global.localStorage && global.localStorage.getItem('gf-equipos-vista'); if (v0 === 'gremio' || v0 === 'grupo') vista = v0; } catch (e) {}

  function log() {
    try { console.log.apply(console, ['[GFGremios]'].concat([].slice.call(arguments))); } catch (e) {}
  }

  // ── Las piezas de gf-amigos ──────────────────────────────────────────────

  /** Las de gf-amigos si está; si no, unas mínimas para no romperse. */
  function amigos() {
    if (U) return U;
    var A = global.GFAmigos;
    if (A && typeof A._ui === 'function') { U = A._ui(); return U; }
    return {
      el: el, desescapar: function (t) { return String(t == null ? '' : t); },
      colorSeguro: colorSeguro, hace: function () { return ''; },
      aviso: function (t) { log(t); }, confirmar: function (t, si) { if (global.confirm(t)) si(); },
      vacio: function (t) { return el('div', 'gfa-vacio', t); },
      filaJugador: null, irCon: null, visitarIsla: null, yo: function () { return null; }
    };
  }

  function el(tag, clase, texto) {
    var n = doc.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }
  function colorSeguro(c) { return (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)) ? c : null; }
  function des(t) { return amigos().desescapar(t); }
  function num(n) { return (Math.floor(Number(n) || 0)).toLocaleString('en-US'); }
  function aviso(texto, tipo) { try { amigos().aviso(texto, tipo || 'info'); } catch (e) {} }
  function rgba(hex, a) {
    var c = colorSeguro(hex) || '#3498db';
    return 'rgba(' + parseInt(c.slice(1, 3), 16) + ',' + parseInt(c.slice(3, 5), 16) + ',' + parseInt(c.slice(5, 7), 16) + ',' + a + ')';
  }
  function horaDe(iso) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return '';
    try { return new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
  }
  function fechaDe(iso) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return '';
    try { return new Date(t).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); } catch (e) { return ''; }
  }
  function guardarVista() { try { global.localStorage && global.localStorage.setItem('gf-equipos-vista', vista); } catch (e) {} }

  /** Mi cuenta (playerName). La de la escena y, si no, la que dio el panel de amigos. */
  function yo() {
    if (escena && escena.playerName) return escena.playerName;
    var y = null;
    try { y = amigos().yo && amigos().yo(); } catch (e) {}
    return (y && y.playerName) || null;
  }

  function escenaViva() {
    var s = escena;
    if (!s || !s.sys) return null;
    try { if (typeof s.sys.isActive === 'function' && !s.sys.isActive() && !(s.sys.isPaused && s.sys.isPaused())) return null; } catch (e) {}
    return s;
  }

  // ── El socket ────────────────────────────────────────────────────────────

  function enlazar() {
    var s = global.globalSocket || (escena && escena.socket) || null;
    if (!s) return false;
    if (s === socket) return true;
    if (socket && oyentes.length) oyentes.forEach(function (p) { try { socket.off(p[0], p[1]); } catch (e) {} });
    oyentes.length = 0;
    socket = s;
    var poner = function (ev, fn) { s.on(ev, fn); oyentes.push([ev, fn]); };

    poner('grupo:estado', function (d) {
      if (!d || !d.ok) return;
      reintentos = 0;
      var antes = est.grupo && est.grupo.grupo;
      est.grupo = d;
      var ahora = d.grupo;
      if ((antes && antes.id) !== (ahora && ahora.id)) {
        est.chats.grupo = []; est.chatPedido.grupo = false; est.noLeidos.grupo = 0;
        if (subvista === 'grupo' && !ahora) subvista = null;
        if (ahora) { borrar('g-'); delete enCurso['grupo:crear']; }
      }
      if (subvista === 'grupo' && ahora && !est.chatPedido.grupo) pedirHistorial('grupo');
      // El revivir gratis lo pinta gf-muerte con el estado de gf-mascota: si cambió, que lo lea.
      try {
        var M = global.GFMascota, e = M && M.estado && M.estado();
        if (e && e.ghost && d.revive && !!d.revive.disponible !== !!e.freeRevive && M.sincronizar) M.sincronizar('grupo');
      } catch (er) {}
      if (!ahora && vista === 'grupo' && enPestana() && Date.now() - est.publicosEn > PUBLICOS_CADA_MS) pedirPublicos();
      repintar();
    });

    poner('gremio:estado', function (d) {
      if (!d || !d.ok) return;
      reintentos = 0;
      var antes = est.gremio && est.gremio.gremio;
      est.gremio = d;
      var ahora = d.gremio;
      if ((antes && antes.id) !== (ahora && ahora.id)) {
        est.chats.gremio = []; est.chatPedido.gremio = false; est.noLeidos.gremio = 0;
        if (subvista === 'gremio' && !ahora) subvista = null;
        if (ahora) { borrar('gr-'); delete enCurso['gremio:crear']; }
      }
      if (subvista === 'gremio' && ahora && !est.chatPedido.gremio) pedirHistorial('gremio');
      // Lo buscado sigue a la vista: que diga ya "⏳" en los gremios a los que acabo de pedir entrar.
      if (est.busqueda) {
        var pedidas = {};
        (d.solicitudesEnviadas || []).forEach(function (s) { pedidas[s.id] = 1; });
        est.busqueda.lista.forEach(function (x) { x.solicitado = !!pedidas[x.id]; });
      }
      if (!ahora && vista === 'gremio' && enPestana() && !est.busqueda && !est.buscando) buscarGremios('');
      repintar();
    });

    poner('grupo:publicos', function (d) {
      if (!d || !d.ok) return;
      est.publicos = d.lista || [];
      est.publicosEn = Date.now();
      repintar('teams');
    });

    poner('gremio:lista', function (d) {
      if (!d || !d.ok) return;
      est.busqueda = { q: d.q || '', lista: d.lista || [] };
      est.buscando = false;
      repintar('teams');
    });

    poner('grupo:precio', alPrecio);

    poner('equipo:aviso', function (d) {
      if (!d) return;
      enCurso = {};
      if (d.motivo === 'sin_sesion' && !enPestana()) { reintentarLuego(); return; }
      aviso(d.texto || 'Something went wrong.', d.tipo === 'ok' ? 'success' : (d.tipo === 'err' ? 'error' : 'info'));
      repintar('teams');
    });

    poner('equipo:saldo', function (d) {
      if (!d) return;
      if (d.stats) adoptarSaldo(d.stats);
      else if (d.refrescar && global.GFBronce && global.GFBronce.refrescar) { try { global.GFBronce.refrescar(); } catch (e) {} }
    });

    poner('grupo:invitado', function (d) {
      if (!d) return;
      aviso('👥 You were invited to the group ' + (d.nombre || '') + ' (' + (d.tipo === 'paid' ? 'PAID' : 'FREE') +
            (d.entrada > 0 ? ' · entry ' + num(d.entrada) + ' Bronze' : '') + '). Open Friends → Guilds.', 'info');
    });
    poner('gremio:invitado', function (d) {
      if (!d) return;
      aviso('🛡️ You were invited to the guild [' + (d.tag || '') + '] ' + (d.nombre || '') + '. Open Friends → Guilds.', 'info');
    });

    poner('grupo:chat', function (m) { alChat('grupo', m); });
    poner('gremio:chat', function (m) { alChat('gremio', m); });
    poner('grupo:chat:historial', function (d) { alHistorial('grupo', d); });
    poner('gremio:chat:historial', function (d) { alHistorial('gremio', d); });

    poner('grupo:ayuda', alAyuda);
    poner('grupo:botin', alBotin);
    poner('grupo:botin:fuera', alBotinFuera);

    // Una reconexión reusa el mismo socket: el servidor ata los suyos de nuevo y hay que volver a preguntar.
    poner('connect', function () { reintentos = 0; pedirEstados(); });

    log('enganchado al socket', s.id || '(sin id)');
    pedirEstados();
    return true;
  }

  var reintentos = 0, reintentoReloj = null;
  /** Aún sin sesión (el socket llegó antes que la autenticación): se vuelve a preguntar más tarde. */
  function reintentarLuego() {
    if (reintentoReloj || reintentos >= 6) return;
    reintentos++;
    reintentoReloj = setTimeout(function () { reintentoReloj = null; pedirEstados(); }, 2500 * reintentos);
  }

  /* LA COLA DE ACCIONES. Los estados y los chats salen directos (el servidor no
     los frena); lo demás, uno cada ESPACIO_MS. */
  var cola = [], colaReloj = null, ultimoEnvio = 0;
  function enviar(ev, datos) {
    if (!enlazar()) { aviso('Not connected. Try again in a moment.', 'error'); return false; }
    if (SIN_FRENO[ev]) { socket.emit(ev, datos || {}); return true; }
    if (cola.length >= COLA_MAX) { aviso('One moment…', 'info'); return false; }
    cola.push([ev, datos || {}]);
    vaciarCola();
    return true;
  }
  function vaciarCola() {
    if (colaReloj || !cola.length) return;
    var espera = Math.max(0, ultimoEnvio + ESPACIO_MS - Date.now());
    colaReloj = setTimeout(function () {
      colaReloj = null;
      var x = cola.shift();
      if (x && enlazar()) { ultimoEnvio = Date.now(); socket.emit(x[0], x[1]); }
      vaciarCola();
    }, espera);
  }

  /** Una acción de botón: no se manda dos veces mientras la primera no tenga respuesta (o 2,5 s). */
  function accion(ev, datos, clave) {
    var k = clave || ev;
    if (enCurso[k] && Date.now() - enCurso[k] < 2500) return false;
    if (!enviar(ev, datos)) return false;
    enCurso[k] = Date.now();
    setTimeout(function () { if (enCurso[k] && Date.now() - enCurso[k] >= 2500) { delete enCurso[k]; repintar('teams'); } }, 2600);
    repintar('teams');
    return true;
  }
  function ocupado(clave) { return !!(enCurso[clave] && Date.now() - enCurso[clave] < 2500); }

  function pedirEstados() {
    if (!enlazar()) return;
    pedidoEstadoEn = Date.now();
    socket.emit('grupo:estado');
    socket.emit('gremio:estado');
  }
  function pedirPublicos() { est.publicosEn = Date.now(); enviar('grupo:publicos', {}); }
  function buscarGremios(q) { est.buscando = true; enviar('gremio:buscar', { q: q }); }
  function pedirHistorial(cual) { est.chatPedido[cual] = true; enviar(cual + ':chat:historial', {}); }

  // ── El dinero ────────────────────────────────────────────────────────────

  /** Las monedas que dejó el servidor tras cobrar: canónicas (como al revivir o viajar). */
  function adoptarSaldo(st) {
    var sc = escenaViva() || escena;
    try { if (sc && sc.statsSync && typeof sc.statsSync.adoptCanonical === 'function') sc.statsSync.adoptCanonical(st); } catch (e) {}
    try { if (global.GFBronce && global.GFBronce.adoptarStats) global.GFBronce.adoptarStats(st); } catch (e) {}
    if (global.playerStats) {
      ['oro', 'plata', 'bronce'].forEach(function (k) { if (Number.isFinite(Number(st[k]))) global.playerStats[k] = Number(st[k]); });
    }
  }

  /** El servidor dice cuánto cuesta: se pregunta y, si se acepta, se repite pagando. */
  function alPrecio(d) {
    if (!d || !d.accion) return;
    enCurso = {};
    var precio = Math.floor(Number(d.precio) || 0);
    var saldo = d.saldo == null ? null : Math.floor(Number(d.saldo) || 0);
    var dias = Math.floor(Number(d.dias) || 30);
    var repetir = null, texto = '';
    if (d.accion === 'crear') {
      if (!pedidos.crear) return;
      var base = pedidos.crear;
      repetir = function () { accion('grupo:crear', Object.assign({}, base, { pagar: true, precio: precio })); };
      texto = 'Create the paid group' + (base.nombre ? ' “' + base.nombre + '”' : '') + ' for ' + num(precio) + ' Bronze?\n' +
              'Its paid perks last ' + dias + ' days: shared loot, building and farming on teammates’ islands, half-price travel to teammates and more XP.';
    } else if (d.accion === 'renovar') {
      repetir = function () { accion('grupo:renovar', { pagar: true, precio: precio }); };
      texto = 'Pay ' + num(precio) + ' Bronze for ' + dias + ' more days of paid perks?';
    } else if (d.accion === 'unirse') {
      var id = String(d.id || '');
      if (!id) return;
      repetir = function () { accion('grupo:unirse', { id: id, pagar: true, precio: precio }, 'unirse:' + id); };
      texto = 'Join ' + (d.nombre ? '“' + d.nombre + '”' : 'this group') + ' for ' + num(precio) + ' Bronze?\n' +
              'The entry is paid once. The leader receives 95%.';
    } else return;
    if (saldo != null && saldo < precio) {
      aviso('That costs ' + num(precio) + ' Bronze — all your coins are worth ' + num(saldo) + ' Bronze.', 'error');
      repintar('teams');
      return;
    }
    if (saldo != null) texto += '\nAll your coins are worth ' + num(saldo) + ' Bronze (Silver or Gold is exchanged if needed).';
    amigos().confirmar(texto, repetir, 'Pay ' + num(precio) + ' Bronze', 'ok');
    repintar('teams');
  }

  // ── Los chats ────────────────────────────────────────────────────────────

  function alChat(cual, m) {
    if (!m || !m.texto) return;
    var lista = est.chats[cual];
    for (var i = 0; i < lista.length; i++) if (lista[i].id === m.id) return;
    lista.push(m);
    if (lista.length > CHAT_MAX) lista.splice(0, lista.length - CHAT_MAX);
    var mio = m.de === yo();
    var mirando = subvista === cual && enPestana();
    if (mirando) {
      var caja = doc.getElementById('gfg-chat-msgs');
      if (caja) {
        var vacio0 = caja.querySelector('.gfa-vacio');
        if (vacio0) caja.removeChild(vacio0);
        var abajo = (caja.scrollHeight - caja.scrollTop - caja.clientHeight) < 40;
        caja.appendChild(burbuja(m));
        if (abajo || mio) caja.scrollTop = caja.scrollHeight;
      } else repintar('teams');
      return;
    }
    if (mio) return;
    est.noLeidos[cual] = Math.min(99, est.noLeidos[cual] + 1);
    // El grupo es pequeño y va de jugar juntos: sus mensajes avisan. Los del gremio solo suman.
    if (cual === 'grupo') aviso('👥 ' + des(m.deNombre || m.de) + ': ' + String(m.texto).slice(0, 120), 'info');
    chapa();
  }

  function alHistorial(cual, d) {
    if (!d || !d.ok) return;
    var vivos = est.chats[cual];
    var vistos = {};
    var lista = (d.mensajes || []).slice(-CHAT_MAX);
    lista.forEach(function (m) { vistos[m.id] = 1; });
    vivos.forEach(function (m) { if (!vistos[m.id]) lista.push(m); });
    est.chats[cual] = lista.slice(-CHAT_MAX);
    if (subvista === cual) repintar('teams');
  }

  // ── La caza y el botín del grupo (en el juego) ───────────────────────────

  var ayudaPend = null;
  function alAyuda(d) {
    if (!d) return;
    var sc = escenaViva() || escena;
    // El total que dio el servidor manda (si no, el contador local se queda corto hasta recargar).
    var total = Number(d.expTotal);
    if (sc && Number.isFinite(total) && total > (Number(sc.nivel_exp) || 0)) {
      sc.nivel_exp = total;
      try { if (typeof sc._nivelDesdeExp === 'function') sc._nivelDesdeExp(); } catch (e) {}
    }
    // Varias cazas seguidas: un solo aviso.
    if (!ayudaPend) {
      ayudaPend = { exp: 0, n: 0, de: null, nombre: null };
      setTimeout(function () {
        var a = ayudaPend; ayudaPend = null;
        if (!a) return;
        aviso(a.n > 1 ? '🤝 +' + num(a.exp) + ' XP from ' + a.n + ' group hunts'
                      : '🤝 +' + num(a.exp) + ' XP — you helped ' + des(a.de || 'a teammate') + ' defeat ' + (a.nombre || 'a monster'), 'success');
      }, 1200);
    }
    ayudaPend.exp += Math.max(0, Math.floor(Number(d.exp) || 0));
    ayudaPend.n++;
    ayudaPend.de = d.de; ayudaPend.nombre = d.nombre;
  }

  /** El estado de la escena que guarda los montones de ese tipo de monstruo. */
  function estadoDeBotin(sc, tipo) {
    var orden = tipo === 'serpiente_mina' ? ['__gfSerpiente', '__gfSalvaje', '__gfEspectros']
      : (tipo === 'mago_mina' || tipo === 'fantasma_mina') ? ['__gfEspectros', '__gfSerpiente', '__gfSalvaje']
      : ['__gfSalvaje', '__gfSerpiente', '__gfEspectros'];
    for (var i = 0; i < orden.length; i++) {
      var st = sc[orden[i]];
      if (st && st.vivo && Array.isArray(st.botin)) return st;
    }
    return null;
  }

  function alBotin(d) {
    if (!d || !Array.isArray(d.botin) || !d.botin.length) return;
    var sc = escenaViva();
    if (!sc || typeof sc._salaDeEscena !== 'function') return;
    var miSala = null;
    try { miSala = sc._salaDeEscena(); } catch (e) {}
    // Solo si sigo en la sala donde cayó (el servidor lo mira también al cogerlo).
    if (!miSala || String(d.sala || '').split('#')[0] !== miSala) return;
    var B = global.GFMinaSerpiente && global.GFMinaSerpiente._botin;
    var st = estadoDeBotin(sc, d.tipo);
    if (!B || !B.crear || !st) return;
    var x = Number(d.x), y = Number(d.y);
    if (!isFinite(x) || !isFinite(y)) return;
    var nuevos = d.botin.filter(function (b) {
      return b && b.id != null && !st.botin.some(function (m) { return m.id === b.id; });
    });
    nuevos.forEach(function (b, i) {
      var a = (i / Math.max(1, nuevos.length)) * Math.PI * 2 + Math.random() * 0.5;
      var tx = x + Math.cos(a) * (36 + Math.random() * 26), ty = y + Math.sin(a) * (22 + Math.random() * 14);
      try { B.crear(st, b, x, y - 30, tx, ty, Number(d.caducaMs) || 300000); } catch (e) {}
    });
    if (nuevos.length) aviso('🎁 ' + des(d.de || 'A teammate') + ' shared their loot — step on it to take it.', 'info');
  }

  function alBotinFuera(d) {
    if (!d || d.id == null) return;
    var sc = escenaViva() || escena;
    var B = global.GFMinaSerpiente && global.GFMinaSerpiente._botin;
    if (!sc || !B || !B.quitar) return;
    ['__gfSalvaje', '__gfSerpiente', '__gfEspectros'].forEach(function (k) {
      var st = sc[k];
      if (st && Array.isArray(st.botin)) { try { B.quitar(st, d.id); } catch (e) {} }
    });
  }

  // ── Repintar ─────────────────────────────────────────────────────────────

  function enPestana() {
    var A = global.GFAmigos;
    return !!(A && typeof A._pestana === 'function' && A._pestana() === 'teams');
  }
  function repintar(cual) {
    chapa();
    var A = global.GFAmigos;
    if (A && typeof A._repintar === 'function') A._repintar(cual || null);
  }
  function chapa() {
    var A = global.GFAmigos;
    if (A && typeof A._pintarChapa === 'function') A._pintarChapa();
  }

  function pendientes() {
    var n = 0, g = est.grupo, r = est.gremio;
    if (g && !g.grupo) n += (g.invitaciones || []).length;
    if (r && !r.gremio) n += (r.invitaciones || []).length;
    if (r && r.gremio) n += (r.gremio.solicitudes || []).length;
    return n + est.noLeidos.grupo + est.noLeidos.gremio;
  }
  function pendientesDe(cual) {
    var d = est[cual];
    if (!d) return 0;
    var n = cual === 'grupo' ? (d.grupo ? 0 : (d.invitaciones || []).length)
                             : (d.gremio ? (d.gremio.solicitudes || []).length : (d.invitaciones || []).length);
    return n + est.noLeidos[cual];
  }

  function borrar(prefijo) {
    Object.keys(borrador).forEach(function (k) { if (k.indexOf(prefijo) === 0) delete borrador[k]; });
    Object.keys(errores).forEach(function (k) { if (k.indexOf(prefijo) === 0) delete errores[k]; });
  }

  // ── Piezas de formulario ─────────────────────────────────────────────────

  /** Las teclas que se escriben aquí no mueven al personaje (el juego escucha el documento). */
  function aislarTeclas(n, alEnter) {
    n.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter' && alEnter && n.tagName !== 'TEXTAREA') { e.preventDefault(); alEnter(); }
    });
    n.addEventListener('keyup', function (e) { e.stopPropagation(); });
    n.addEventListener('keypress', function (e) { e.stopPropagation(); });
  }

  function campo(clave, opciones) {
    opciones = opciones || {};
    var n = el(opciones.multilinea ? 'textarea' : 'input', 'gfg-input' + (errores[clave] ? ' mal' : ''));
    if (!opciones.multilinea) n.type = 'text';
    else n.rows = 2;
    n.setAttribute('data-gfg', clave);
    n.autocomplete = 'off';
    n.spellcheck = false;
    if (opciones.max) n.maxLength = opciones.max;
    if (opciones.placeholder) n.placeholder = opciones.placeholder;
    if (opciones.numerico) n.inputMode = 'numeric';
    if (opciones.etiqueta) n.setAttribute('aria-label', opciones.etiqueta);
    n.value = borrador[clave] != null ? borrador[clave] : (opciones.inicial != null ? String(opciones.inicial) : '');
    n.addEventListener('input', function () {
      var v = n.value;
      if (opciones.numerico) { var limpio = v.replace(/[^0-9]/g, ''); if (limpio !== v) { n.value = limpio; v = limpio; } }
      if (opciones.mayusculas) { var up = v.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (up !== v) { n.value = up; v = up; } }
      borrador[clave] = v;
      if (errores[clave]) { delete errores[clave]; n.classList.remove('mal'); var e = n.parentNode && n.parentNode.querySelector('.gfg-error'); if (e) e.remove(); }
    });
    aislarTeclas(n, opciones.alEnter);
    return n;
  }

  function conEtiqueta(texto, nodo, clave, ayuda) {
    var c = el('label', 'gfg-campo');
    c.appendChild(el('span', null, texto));
    c.appendChild(nodo);
    if (ayuda) c.appendChild(el('div', 'gfg-ayuda', ayuda));
    if (clave && errores[clave]) c.appendChild(el('div', 'gfg-error', errores[clave]));
    return c;
  }

  /** Botones de elegir uno (segmentado). */
  function eleccion(clave, opciones, inicial, alCambiar) {
    var actual = borrador[clave] != null ? borrador[clave] : inicial;
    var caja = el('div', 'gfg-seg gfg-seg-mini');
    caja.setAttribute('role', 'radiogroup');
    opciones.forEach(function (o) {
      var b = el('button', o[0] === actual ? 'on' : '', o[1]);
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', o[0] === actual ? 'true' : 'false');
      b.addEventListener('click', function () {
        borrador[clave] = o[0];
        if (alCambiar) alCambiar(o[0]);
        repintar('teams');
      });
      caja.appendChild(b);
    });
    return caja;
  }

  function boton(texto, clase, al, opciones) {
    opciones = opciones || {};
    var b = el('button', 'gfa-btn' + (clase ? ' ' + clase : ''), texto);
    b.type = 'button';
    if (opciones.titulo) b.title = opciones.titulo;
    if (opciones.ocupado) { b.disabled = true; b.textContent = opciones.textoOcupado || '…'; }
    if (opciones.desactivado) b.disabled = true;
    b.addEventListener('click', function (e) { e.stopPropagation(); if (!b.disabled) al(); });
    return b;
  }

  function seccion(texto, derecha) {
    var s = el('div', 'gfg-seccion');
    s.appendChild(el('span', 'gfa-seccion', texto));
    if (derecha) s.appendChild(derecha);
    return s;
  }

  function plegable(clave, titulo, cuerpo) {
    var d = el('details', 'gfg-plegable');
    d.open = !!abiertos[clave];
    var s = el('summary', null, titulo);
    d.appendChild(s);
    d.addEventListener('toggle', function () { abiertos[clave] = d.open; });
    var c = el('div', 'gfg-plegable-cuerpo');
    cuerpo(c);
    d.appendChild(c);
    return d;
  }

  function chip(texto, clase) { return el('span', 'gfg-chip' + (clase ? ' ' + clase : ''), texto); }

  // ── El menú de acciones sobre un miembro ─────────────────────────────────

  function cerrarMenu() {
    var m = doc.getElementById('gfg-menu');
    if (m && m.parentNode) m.parentNode.removeChild(m);
    doc.removeEventListener('pointerdown', fueraMenu, true);
    doc.removeEventListener('keydown', escMenu, true);
  }
  function fueraMenu(e) { var m = doc.getElementById('gfg-menu'); if (m && !m.contains(e.target)) cerrarMenu(); }
  function escMenu(e) { if (e.key === 'Escape') { e.stopPropagation(); cerrarMenu(); } }

  function menuAcciones(anclaje, titulo, opciones) {
    cerrarMenu();
    if (!opciones.length) return;
    var m = el('div', 'gfa-menu-conv');
    m.id = 'gfg-menu';
    m.setAttribute('role', 'menu');
    m.appendChild(el('div', 'gfa-menu-tit', titulo));
    opciones.forEach(function (o) {
      var b = el('button', 'gfa-menu-item' + (o.mal ? ' mal' : ''));
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.appendChild(el('span', null, o.icono));
      b.appendChild(el('span', null, o.texto));
      b.addEventListener('click', function (e) { e.stopPropagation(); cerrarMenu(); try { o.al(); } catch (er) { console.warn(er); } });
      m.appendChild(b);
    });
    doc.body.appendChild(m);
    var r = (anclaje && anclaje.getBoundingClientRect) ? anclaje.getBoundingClientRect()
      : { right: global.innerWidth / 2, top: global.innerHeight / 2, bottom: global.innerHeight / 2 };
    var mr = m.getBoundingClientRect();
    var izq = Math.max(8, Math.min(r.right - mr.width, global.innerWidth - mr.width - 8));
    var arriba = r.bottom + 6 + mr.height > global.innerHeight - 8 ? Math.max(8, r.top - mr.height - 6) : r.bottom + 6;
    m.style.left = izq + 'px';
    m.style.top = arriba + 'px';
    setTimeout(function () {
      if (doc.getElementById('gfg-menu') !== m) return;
      doc.addEventListener('pointerdown', fueraMenu, true);
      doc.addEventListener('keydown', escMenu, true);
    }, 0);
  }

  /** La fila de un miembro: la de gf-amigos (punto, nivel, dónde está) con sus botones. */
  function filaMiembro(m, lista, sub, opcionesMenu) {
    var ui = amigos();
    var yoPn = yo();
    var j = Object.assign({}, m);
    // En la isla de otro: su nombre visible, nunca la cuenta.
    if (j.zona === 'island' && j.islaDe && j.islaDe !== j.playerName) {
      var duena = null;
      for (var i = 0; i < lista.length; i++) if (lista[i].playerName === j.islaDe) { duena = lista[i]; break; }
      j.islaDeNombre = duena ? duena.username : 'another player';
    }
    var esYo = j.playerName === yoPn;
    var botones = [];
    if (!esYo && j.online && ui.irCon) botones.push({ icono: '📍', clase: 'ok', titulo: 'Go to where they are', al: function () { ui.irCon(j); } });
    if (!esYo) {
      var ops = [];
      if (ui.visitarIsla) ops.push({ icono: '🏝', texto: 'Visit their island', al: function () { ui.visitarIsla(j); } });
      var A = global.GFAmigos;
      if (A && A.esAmigo && A.esAmigo(j.playerName)) ops.push({ icono: '✉', texto: 'Send a private message', al: function () { A.abrirChatCon(j.playerName, j.username); } });
      else if (A && A.pedirAmistad) ops.push({ icono: '➕', texto: 'Add to my friends', al: function () { A.pedirAmistad(des(j.username)); } });
      ops = ops.concat(opcionesMenu || []);
      // filaJugador le pasa el botón: el menú se abre a su lado.
      botones.push({ icono: '⋯', titulo: 'More', al: function (nodo) { menuAcciones(nodo, des(j.username || j.playerName), ops); } });
    }
    var fila;
    var subTexto = (esYo ? 'You' : '') + (esYo && sub ? ' · ' : '') + (sub || '');
    if (ui.filaJugador) {
      fila = ui.filaJugador(j, { sub: subTexto, botones: botones });
    } else {
      fila = el('div', 'gfa-fila');
      fila.appendChild(el('div', 'gfa-nombre', des(j.username || j.playerName)));
    }
    if (esYo) fila.classList.add('gfg-yo');
    return fila;
  }

  // ── Las vistas ───────────────────────────────────────────────────────────

  function segmentado() {
    var caja = el('div', 'gfg-seg');
    caja.setAttribute('role', 'tablist');
    [['grupo', '👥', 'Group'], ['gremio', '🛡️', 'Guild']].forEach(function (p) {
      var b = el('button', p[0] === vista ? 'on' : '');
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', p[0] === vista ? 'true' : 'false');
      b.setAttribute('data-vista', p[0]);
      b.appendChild(el('span', 'gfg-emoji', p[1]));
      b.appendChild(el('span', null, p[2]));
      var n = pendientesDe(p[0]);
      if (n > 0) b.appendChild(el('span', 'gfg-pip', n > 99 ? '99+' : String(n)));
      b.addEventListener('click', function () {
        if (vista === p[0]) return;
        vista = p[0]; subvista = null; resetScroll = true; guardarVista(); cerrarMenu();
        if (vista === 'grupo' && est.grupo && !est.grupo.grupo && Date.now() - est.publicosEn > PUBLICOS_CADA_MS) pedirPublicos();
        if (vista === 'gremio' && est.gremio && !est.gremio.gremio && !est.busqueda && !est.buscando) buscarGremios('');
        repintar('teams');
      });
      caja.appendChild(b);
    });
    return caja;
  }

  function cargando(L, que) {
    var ui = amigos();
    var tarde = pedidoEstadoEn && Date.now() - pedidoEstadoEn > 8000;
    L.appendChild(ui.vacio(tarde ? 'Could not load your ' + que + '.' : 'Loading your ' + que + '…'));
    if (tarde) {
      var f = el('div', 'gfg-centro');
      f.appendChild(boton('↻ Try again', '', function () { pedirEstados(); repintar('teams'); }));
      L.appendChild(f);
    }
  }

  /* ---------- GRUPO ---------- */

  function ventajas(precios) {
    var p = precios || {};
    var caja = el('div', 'gfg-ventajas');
    var free = el('div', 'gfg-col');
    var h1 = el('h4'); h1.appendChild(el('span', null, 'Free group')); h1.appendChild(chip('FREE', 'free'));
    free.appendChild(h1);
    var u1 = el('ul');
    ['⚔️ Hunt together: teammates nearby get 50% of the XP and the kill counts for their missions',
     '💖 1 free revive a day (in a group of 2+)',
     '🛡️ No friendly fire in PvP',
     '👥 Up to ' + (p.maxFree || 5) + ' members'].forEach(function (t) { u1.appendChild(el('li', null, t)); });
    free.appendChild(u1);
    var paid = el('div', 'gfg-col paid');
    var h2 = el('h4'); h2.appendChild(el('span', null, 'Paid group')); h2.appendChild(chip('PAID', 'paid'));
    paid.appendChild(h2);
    var u2 = el('ul');
    ['✨ Everything in Free, and teammates get 75% of the XP',
     '🎁 Shared loot: see and take what a teammate’s kill drops',
     '🏝 Build and farm together on a teammate’s island',
     '🧭 Half-price travel to teammates',
     '👥 Up to ' + (p.maxPaid || 8) + ' members'].forEach(function (t) { u2.appendChild(el('li', null, t)); });
    paid.appendChild(u2);
    paid.appendChild(el('div', 'gfg-precio', num(p.pago || 50000) + ' Bronze · ' + (p.dias || 30) + ' days'));
    caja.appendChild(free);
    caja.appendChild(paid);
    return caja;
  }

  function pintarGrupo(L) {
    var d = est.grupo;
    if (!d) { cargando(L, 'group'); return; }
    if (d.grupo) { pintarMiGrupo(L, d); return; }
    var ui = amigos();
    var precios = d.precios || {};

    if ((d.invitaciones || []).length) {
      L.appendChild(seccion('Invitations (' + d.invitaciones.length + ')'));
      d.invitaciones.forEach(function (i) {
        L.appendChild(filaGrupo(i, {
          sub: 'Invited by ' + des(i.por) + (i.cuando ? ' · ' + ui.hace(i.cuando) : ''),
          nuevo: true,
          botones: [
            boton('Accept', 'ok', function () { accion('grupo:invitacion:responder', { id: i.id, aceptar: true }, 'unirse:' + i.id); },
                  { ocupado: ocupado('unirse:' + i.id) }),
            boton('✕', 'mal', function () { accion('grupo:invitacion:responder', { id: i.id, aceptar: false }, 'rechazar:' + i.id); },
                  { titulo: 'Decline', ocupado: ocupado('rechazar:' + i.id) })
          ]
        }));
      });
    }

    L.appendChild(seccion('Groups: free or paid'));
    L.appendChild(ventajas(precios));

    // Crear
    var t = el('div', 'gfg-tarjeta');
    t.appendChild(el('div', 'gfg-tit', '➕ Create a group'));
    var form = el('div', 'gfg-form');
    var nombre = campo('g-nombre', { max: 24, placeholder: 'Group name (optional)', etiqueta: 'Group name', alEnter: crearGrupo });
    form.appendChild(conEtiqueta('Name', nombre, 'g-nombre'));
    form.appendChild(conEtiqueta('Type', eleccion('g-tipo', [['free', 'Free'], ['paid', 'Paid · ' + num(precios.pago || 50000) + ' Bronze']], 'free')));
    var conEntrada = (borrador['g-entrada-tipo'] || 'gratis') === 'pago';
    form.appendChild(conEtiqueta('Entry', eleccion('g-entrada-tipo', [['gratis', 'Free entry'], ['pago', 'Paid entry']], 'gratis')));
    if (conEntrada) {
      var entrada = campo('g-entrada', { max: 7, numerico: true, placeholder: num(precios.entradaMin || 100) + ' – ' + num(precios.entradaMax || 1000000), etiqueta: 'Entry price in Bronze', alEnter: crearGrupo });
      form.appendChild(conEtiqueta('Entry price (Bronze)', entrada, 'g-entrada', 'Paid once by each new member. You receive ' + (100 - (precios.comisionPct || 5)) + '%.'));
    }
    form.appendChild(conEtiqueta('Who can join', eleccion('g-publico', [['si', 'Public'], ['no', 'Invite only']], 'si')));
    var pago = (borrador['g-tipo'] || 'free') === 'paid';
    form.appendChild(boton(pago ? 'Create paid group · ' + num(precios.pago || 50000) + ' Bronze' : 'Create free group', 'ok gfg-ancho', crearGrupo,
      { ocupado: ocupado('grupo:crear'), textoOcupado: 'Creating…' }));
    t.appendChild(form);
    L.appendChild(t);

    // Públicos
    var recargar = boton('↻', '', function () { if (Date.now() - est.publicosEn > 2000) pedirPublicos(); repintar('teams'); }, { titulo: 'Refresh' });
    recargar.classList.add('gfg-mini-btn');
    L.appendChild(seccion('Public groups', recargar));
    if (est.publicos == null) {
      L.appendChild(ui.vacio('Loading public groups…'));
      if (!est.publicosEn) pedirPublicos();
    } else if (!est.publicos.length) {
      L.appendChild(ui.vacio('No public group has room right now.\nCreate one and invite your friends!'));
    } else {
      est.publicos.forEach(function (g) {
        L.appendChild(filaGrupo(g, {
          sub: g.miembros + '/' + g.max + ' · ' + (g.enLinea || 0) + ' online · ' + (g.entrada > 0 ? 'Entry ' + num(g.entrada) + ' Bronze' : 'Free entry') +
               ' · Leader ' + des(g.lider) + (g.liderNivel ? ' (Lv. ' + g.liderNivel + ')' : ''),
          botones: [boton(g.entrada > 0 ? 'Join · ' + num(g.entrada) : 'Join', 'ok', function () {
            pedidos.unirse = { id: g.id };
            accion('grupo:unirse', { id: g.id }, 'unirse:' + g.id);
          }, { ocupado: ocupado('unirse:' + g.id) })]
        }));
      });
    }
  }

  function crearGrupo() {
    var precios = (est.grupo && est.grupo.precios) || {};
    var nombre = String(borrador['g-nombre'] || '').replace(/\s+/g, ' ').trim();
    var tipo = (borrador['g-tipo'] || 'free') === 'paid' ? 'paid' : 'free';
    var conEntrada = (borrador['g-entrada-tipo'] || 'gratis') === 'pago';
    var entrada = conEntrada ? Math.floor(Number(borrador['g-entrada']) || 0) : 0;
    errores = {};
    if (nombre && (nombre.length < 3 || nombre.length > 24 || !nombreValido(nombre))) errores['g-nombre'] = 'Use 3–24 letters, numbers or spaces.';
    var minE = precios.entradaMin || 100, maxE = precios.entradaMax || 1000000;
    if (conEntrada && (entrada < minE || entrada > maxE)) errores['g-entrada'] = 'Between ' + num(minE) + ' and ' + num(maxE) + ' Bronze.';
    if (Object.keys(errores).length) { repintar('teams'); return; }
    var datos = { nombre: nombre, tipo: tipo, entrada: entrada, publico: (borrador['g-publico'] || 'si') === 'si' };
    pedidos.crear = datos;
    accion('grupo:crear', datos);
  }

  function nombreValido(t) {
    try { return /^[\p{L}\p{Nd} '._-]+$/u.test(t) && (t.match(/[\p{L}\p{Nd}]/gu) || []).length >= 2; }
    catch (e) { return /^[A-Za-z0-9ÁÉÍÓÚáéíóúÑñÜü '._-]+$/.test(t); }
  }

  /** Una fila de grupo (público o invitación): nombre, insignia y botones. */
  function filaGrupo(g, opciones) {
    var f = el('div', 'gfa-fila gfg-fila-grupo' + (opciones.nuevo ? ' nuevo' : ''));
    var datos = el('div', 'gfa-datos');
    var nom = el('div', 'gfa-nombre');
    nom.appendChild(chip(g.tipo === 'paid' ? 'PAID' : 'FREE', g.tipo === 'paid' ? 'paid' : 'free'));
    nom.appendChild(doc.createTextNode(' ' + (g.nombre || 'Group')));
    datos.appendChild(nom);
    if (opciones.sub) datos.appendChild(el('div', 'gfa-sub gfg-sub-largo', opciones.sub));
    f.appendChild(datos);
    var acc = el('div', 'gfa-acciones');
    (opciones.botones || []).forEach(function (b) { acc.appendChild(b); });
    f.appendChild(acc);
    return f;
  }

  function pintarMiGrupo(L, d) {
    var g = d.grupo, ui = amigos(), precios = d.precios || {};
    var pago = g.tipo === 'paid';
    var caducado = g.comprado === 'paid' && !pago;

    var t = el('div', 'gfg-tarjeta' + (pago ? ' paid' : ''));
    var tit = el('div', 'gfg-tit');
    tit.appendChild(chip(pago ? 'PAID' : 'FREE', pago ? 'paid' : 'free'));
    tit.appendChild(el('span', 'gfg-nombre-grande', g.nombre));
    t.appendChild(tit);
    var datos = [g.miembros.length + '/' + g.max + ' members', (g.enLinea || 0) + ' online',
                 g.publico ? 'Public' : 'Invite only', g.entrada > 0 ? 'Entry ' + num(g.entrada) + ' Bronze' : 'Free entry'];
    t.appendChild(el('div', 'gfg-mute', datos.join(' · ')));
    if (pago && g.pagoHasta) t.appendChild(el('div', 'gfg-txt', '⭐ Paid perks until ' + fechaDe(g.pagoHasta)));
    if (caducado) t.appendChild(el('div', 'gfg-txt gfg-alerta', '⏳ The paid perks expired' + (g.soyLider ? ' — renew them to share loot and build together again.' : '. The leader can renew them.')));

    // Lo que da el grupo ahora mismo.
    var lista = el('ul', 'gfg-perks');
    var perks = ['⚔️ Hunt together (' + (pago ? '75' : '50') + '% XP to teammates nearby)', '🛡️ No friendly fire'];
    if (pago) perks = perks.concat(['🎁 Shared loot', '🏝 Build & farm on teammates’ islands', '🧭 Half-price travel to teammates']);
    perks.forEach(function (p) { lista.appendChild(el('li', null, p)); });
    t.appendChild(lista);

    var r = d.revive || {};
    t.appendChild(el('div', 'gfg-txt',
      r.disponible ? '💖 Free revive: ready (1 per day)'
      : r.usadoHoy ? '💖 Free revive: used today — back at 00:00 UTC'
      : '💖 Free revive: needs ' + (r.requiere || 2) + '+ members in the group'));

    if (g.soyLider) {
      var etiqueta = pago ? '⏳ Add ' + (precios.dias || 30) + ' days · ' + num(precios.pago || 50000) + ' Bronze'
                          : '⭐ Make it Paid · ' + num(precios.pago || 50000) + ' Bronze / ' + (precios.dias || 30) + ' days';
      t.appendChild(boton(etiqueta, pago ? '' : 'ok gfg-dorado', function () { accion('grupo:renovar', {}); },
        { ocupado: ocupado('grupo:renovar'), textoOcupado: 'One moment…' }));
    }

    // El chat
    var chatBtn = boton('💬 Group chat' + (est.noLeidos.grupo ? ' (' + est.noLeidos.grupo + ' new)' : ''), 'gfg-ancho', function () { abrirChat('grupo'); });
    t.appendChild(chatBtn);
    L.appendChild(t);

    // Miembros
    L.appendChild(seccion('Members (' + g.miembros.length + '/' + g.max + ')'));
    g.miembros.forEach(function (m) {
      var ops = [];
      if (g.soyLider && m.playerName !== yo()) {
        ops.push({ icono: '👑', texto: 'Make leader', al: function () {
          ui.confirmar('Make ' + des(m.username) + ' the group leader? You stay as a member.', function () { accion('grupo:lider', { playerName: m.playerName }); }, 'Make leader', 'ok');
        } });
        ops.push({ icono: '✕', texto: 'Remove from group', mal: true, al: function () {
          ui.confirmar('Remove ' + des(m.username) + ' from the group?', function () { accion('grupo:expulsar', { playerName: m.playerName }); }, 'Remove');
        } });
      }
      L.appendChild(filaMiembro(m, g.miembros, m.lider ? '👑 Leader' : 'since ' + ui.hace(m.desde), ops));
    });

    if (g.soyLider) {
      // Invitar
      var inv = el('div', 'gfg-fila-inline');
      var campoInv = campo('g-invitar', { max: 15, placeholder: 'Invite a player by name…', etiqueta: 'Player name', alEnter: invitarGrupo });
      inv.appendChild(campoInv);
      inv.appendChild(boton('Invite', 'ok', invitarGrupo, { ocupado: ocupado('grupo:invitar'), desactivado: g.miembros.length >= g.max }));
      L.appendChild(inv);
      if (g.miembros.length >= g.max) L.appendChild(el('div', 'gfg-mute gfg-centro', 'The group is full.'));

      if ((g.invitados || []).length) {
        L.appendChild(seccion('Invited (' + g.invitados.length + ')'));
        g.invitados.forEach(function (i) {
          L.appendChild(ui.filaJugador ? ui.filaJugador(i, { sub: 'invited ' + ui.hace(i.cuando), botones: [
            { icono: '✕', clase: 'mal', titulo: 'Cancel invitation', al: function () { accion('grupo:invitacion:cancelar', { playerName: i.playerName }, 'cancelar:' + i.playerName); } }
          ] }) : el('div', 'gfa-fila', des(i.username)));
        });
      }

      // Ajustes
      L.appendChild(plegable('g-ajustes', '⚙️ Group settings', function (c) {
        c.appendChild(conEtiqueta('Name', campo('gc-nombre', { max: 24, inicial: g.nombre, etiqueta: 'Group name' }), 'gc-nombre'));
        var conE = (borrador['gc-entrada-tipo'] || (g.entrada > 0 ? 'pago' : 'gratis')) === 'pago';
        c.appendChild(conEtiqueta('Entry', eleccion('gc-entrada-tipo', [['gratis', 'Free entry'], ['pago', 'Paid entry']], g.entrada > 0 ? 'pago' : 'gratis')));
        if (conE) {
          c.appendChild(conEtiqueta('Entry price (Bronze)', campo('gc-entrada', { max: 7, numerico: true, inicial: g.entrada > 0 ? g.entrada : '',
            placeholder: num(precios.entradaMin || 100) + ' – ' + num(precios.entradaMax || 1000000), etiqueta: 'Entry price' }), 'gc-entrada'));
        }
        c.appendChild(conEtiqueta('Who can join', eleccion('gc-publico', [['si', 'Public'], ['no', 'Invite only']], g.publico ? 'si' : 'no')));
        c.appendChild(boton('Save changes', 'ok gfg-ancho', function () { guardarGrupo(g, precios); }, { ocupado: ocupado('grupo:editar') }));
      }));
    }

    // Salir
    var pie = el('div', 'gfg-pie');
    pie.appendChild(boton('Leave group', 'mal', function () {
      ui.confirmar('Leave ' + g.nombre + '?' + (g.soyLider && g.miembros.length > 1 ? '\nThe oldest member becomes the leader.' : '') +
                   (g.miembros.length <= 1 ? '\nYou are the last one: the group will be closed.' : ''),
        function () { accion('grupo:salir', {}); }, 'Leave');
    }, { ocupado: ocupado('grupo:salir') }));
    if (g.soyLider && g.miembros.length > 1) {
      pie.appendChild(boton('Disband', 'mal', function () {
        ui.confirmar('Disband ' + g.nombre + '? Everyone leaves and the chat is deleted.' + (pago ? '\nThe paid time left is lost.' : ''),
          function () { accion('grupo:disolver', {}); }, 'Disband');
      }, { ocupado: ocupado('grupo:disolver') }));
    }
    L.appendChild(pie);
  }

  function invitarGrupo() {
    var n = String(borrador['g-invitar'] || '').trim();
    if (n.length < 2) { aviso('Type the player’s name.', 'info'); return; }
    if (accion('grupo:invitar', { nombre: n })) { borrador['g-invitar'] = ''; }
  }

  function guardarGrupo(g, precios) {
    var datos = {};
    errores = {};
    var nombre = borrador['gc-nombre'] != null ? String(borrador['gc-nombre']).replace(/\s+/g, ' ').trim() : g.nombre;
    if (nombre !== g.nombre) {
      if (nombre.length < 3 || nombre.length > 24 || !nombreValido(nombre)) errores['gc-nombre'] = 'Use 3–24 letters, numbers or spaces.';
      else datos.nombre = nombre;
    }
    var conE = (borrador['gc-entrada-tipo'] || (g.entrada > 0 ? 'pago' : 'gratis')) === 'pago';
    var entrada = conE ? Math.floor(Number(borrador['gc-entrada'] != null ? borrador['gc-entrada'] : g.entrada) || 0) : 0;
    var minE = precios.entradaMin || 100, maxE = precios.entradaMax || 1000000;
    if (conE && (entrada < minE || entrada > maxE)) errores['gc-entrada'] = 'Between ' + num(minE) + ' and ' + num(maxE) + ' Bronze.';
    else if (entrada !== (g.entrada || 0)) datos.entrada = entrada;
    var publico = (borrador['gc-publico'] || (g.publico ? 'si' : 'no')) === 'si';
    if (publico !== !!g.publico) datos.publico = publico;
    if (Object.keys(errores).length) { repintar('teams'); return; }
    if (!Object.keys(datos).length) { aviso('Nothing to change.', 'info'); return; }
    if (accion('grupo:editar', datos)) borrar('gc-');
  }

  /* ---------- GREMIO ---------- */

  function escudo(g, grande) {
    var e = el('span', 'gfg-escudo' + (grande ? ' grande' : ''), g.emblema || '🛡️');
    var c = colorSeguro(g.color) || '#3498db';
    e.style.borderColor = c;
    e.style.background = rgba(c, 0.22);
    return e;
  }

  function filaGremio(g, opciones) {
    var f = el('div', 'gfa-fila' + (opciones.nuevo ? ' nuevo' : ''));
    f.appendChild(escudo(g));
    var datos = el('div', 'gfa-datos');
    var nom = el('div', 'gfa-nombre', '[' + (g.tag || '') + '] ' + (g.nombre || 'Guild'));
    datos.appendChild(nom);
    if (opciones.sub) datos.appendChild(el('div', 'gfa-sub gfg-sub-largo', opciones.sub));
    if (opciones.descripcion) datos.appendChild(el('div', 'gfg-desc', opciones.descripcion));
    f.appendChild(datos);
    var acc = el('div', 'gfa-acciones');
    (opciones.botones || []).forEach(function (b) { acc.appendChild(b); });
    f.appendChild(acc);
    return f;
  }

  function pintarGremio(L) {
    var d = est.gremio;
    if (!d) { cargando(L, 'guild'); return; }
    if (d.gremio) { pintarMiGremio(L, d); return; }
    var ui = amigos();
    var lim = d.limites || {};

    if ((d.invitaciones || []).length) {
      L.appendChild(seccion('Invitations (' + d.invitaciones.length + ')'));
      d.invitaciones.forEach(function (i) {
        L.appendChild(filaGremio(i, {
          nuevo: true,
          sub: i.miembros + ' members · invited by ' + des(i.por) + (i.cuando ? ' · ' + ui.hace(i.cuando) : ''),
          botones: [
            boton('Accept', 'ok', function () { accion('gremio:invitacion:responder', { id: i.id, aceptar: true }, 'gunirse:' + i.id); }, { ocupado: ocupado('gunirse:' + i.id) }),
            boton('✕', 'mal', function () { accion('gremio:invitacion:responder', { id: i.id, aceptar: false }, 'grechazar:' + i.id); }, { titulo: 'Decline', ocupado: ocupado('grechazar:' + i.id) })
          ]
        }));
      });
    }

    if ((d.solicitudesEnviadas || []).length) {
      L.appendChild(seccion('Your requests (' + d.solicitudesEnviadas.length + ')'));
      d.solicitudesEnviadas.forEach(function (s) {
        L.appendChild(filaGremio(s, { sub: '⏳ Waiting for an answer', botones: [
          boton('Cancel', 'mal', function () { accion('gremio:solicitud:cancelar', { id: s.id }, 'gcancelar:' + s.id); }, { ocupado: ocupado('gcancelar:' + s.id) })
        ] }));
      });
    }

    // Buscar
    L.appendChild(seccion('Find a guild'));
    var fila = el('div', 'gfg-fila-inline');
    var q = campo('gr-buscar', { max: 20, placeholder: 'Guild name or tag…', etiqueta: 'Search guilds', alEnter: lanzarBusqueda });
    fila.appendChild(q);
    fila.appendChild(boton('Search', '', lanzarBusqueda, { ocupado: est.buscando, textoOcupado: '…' }));
    L.appendChild(fila);
    if (!est.busqueda) {
      L.appendChild(ui.vacio('Loading guilds…'));
      if (!est.buscando) buscarGremios('');
    } else if (!est.busqueda.lista.length) {
      L.appendChild(ui.vacio(est.busqueda.q ? 'No guild found for “' + est.busqueda.q + '”.' : 'No guilds yet.\nFound the first one!'));
    } else {
      est.busqueda.lista.forEach(function (g) {
        var b;
        if (g.solicitado) b = boton('⏳', '', function () { aviso('You already asked to join. Wait for an answer.', 'info'); }, { titulo: 'Request sent' });
        else if (g.miembros >= g.max) b = boton('Full', '', function () {}, { desactivado: true });
        else if (g.ingreso === 'abierto') b = boton('Join', 'ok', function () { accion('gremio:unirse', { id: g.id }, 'gunirse:' + g.id); }, { ocupado: ocupado('gunirse:' + g.id) });
        else if (g.ingreso === 'solicitud') b = boton('Ask', 'ok', function () { accion('gremio:unirse', { id: g.id }, 'gunirse:' + g.id); }, { titulo: 'Ask to join', ocupado: ocupado('gunirse:' + g.id) });
        else b = boton('🔒', '', function () { aviso('That guild only accepts invited players.', 'info'); }, { titulo: 'Invite only' });
        L.appendChild(filaGremio(g, { sub: g.miembros + '/' + g.max + ' members · ' + (INGRESO_TXT[g.ingreso] || ''), descripcion: g.descripcion, botones: [b] }));
      });
    }

    // Fundar
    var t = el('div', 'gfg-tarjeta');
    t.appendChild(el('div', 'gfg-tit', '🛡️ Found a guild'));
    var form = el('div', 'gfg-form');
    var nl = lim.nombre || [3, 20], tl = lim.tag || [2, 4];
    form.appendChild(conEtiqueta('Name', campo('gr-nombre', { max: nl[1], placeholder: nl[0] + '–' + nl[1] + ' letters or numbers', etiqueta: 'Guild name', alEnter: crearGremio }), 'gr-nombre'));
    form.appendChild(conEtiqueta('Tag', campo('gr-tag', { max: tl[1], mayusculas: true, placeholder: 'e.g. WOLF', etiqueta: 'Guild tag', alEnter: crearGremio }), 'gr-tag',
      tl[0] + '–' + tl[1] + ' letters or numbers, shown as [TAG].'));
    form.appendChild(conEtiqueta('Description', campo('gr-desc', { max: lim.descripcion || 160, multilinea: true, placeholder: 'What is your guild about? (optional)', etiqueta: 'Description' })));
    form.appendChild(conEtiqueta('Emblem', selectorEmblema('gr-emblema', d.emblemas || EMBLEMAS_DEF, (d.emblemas || EMBLEMAS_DEF)[0])));
    form.appendChild(conEtiqueta('Color', selectorColor('gr-color', d.colores || COLORES_DEF, (d.colores || COLORES_DEF)[5])));
    form.appendChild(conEtiqueta('Who can join', eleccion('gr-ingreso', [['abierto', 'Open'], ['solicitud', 'By request'], ['invitacion', 'Invite only']], 'solicitud')));
    form.appendChild(boton('Found guild', 'ok gfg-ancho', crearGremio, { ocupado: ocupado('gremio:crear'), textoOcupado: 'Founding…' }));
    t.appendChild(form);
    L.appendChild(t);
  }

  function lanzarBusqueda() {
    var q = String(borrador['gr-buscar'] || '').trim();
    buscarGremios(q);
    repintar('teams');
  }

  function selectorEmblema(clave, lista, inicial) {
    var actual = borrador[clave] || inicial;
    var caja = el('div', 'gfg-emblemas');
    lista.forEach(function (e) {
      var b = el('button', e === actual ? 'on' : '', e);
      b.type = 'button';
      b.setAttribute('aria-label', 'Emblem ' + e);
      b.setAttribute('aria-pressed', e === actual ? 'true' : 'false');
      b.addEventListener('click', function () { borrador[clave] = e; repintar('teams'); });
      caja.appendChild(b);
    });
    return caja;
  }

  function selectorColor(clave, lista, inicial) {
    var actual = borrador[clave] || inicial;
    var caja = el('div', 'gfg-colores');
    lista.forEach(function (c) {
      if (!colorSeguro(c)) return;
      var b = el('button', c === actual ? 'on' : '');
      b.type = 'button';
      b.style.background = c;
      b.setAttribute('aria-label', 'Color ' + c);
      b.setAttribute('aria-pressed', c === actual ? 'true' : 'false');
      b.addEventListener('click', function () { borrador[clave] = c; repintar('teams'); });
      caja.appendChild(b);
    });
    return caja;
  }

  function crearGremio() {
    var d = est.gremio || {}, lim = d.limites || {};
    var nl = lim.nombre || [3, 20], tl = lim.tag || [2, 4];
    var nombre = String(borrador['gr-nombre'] || '').replace(/\s+/g, ' ').trim();
    var tag = String(borrador['gr-tag'] || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    errores = {};
    if (nombre.length < nl[0] || nombre.length > nl[1] || !nombreValido(nombre)) errores['gr-nombre'] = 'Use ' + nl[0] + '–' + nl[1] + ' letters, numbers or spaces.';
    if (tag.length < tl[0] || tag.length > tl[1]) errores['gr-tag'] = tl[0] + '–' + tl[1] + ' letters or numbers.';
    if (Object.keys(errores).length) { repintar('teams'); return; }
    accion('gremio:crear', {
      nombre: nombre, tag: tag, descripcion: String(borrador['gr-desc'] || '').trim(),
      emblema: borrador['gr-emblema'] || (d.emblemas || EMBLEMAS_DEF)[0],
      color: borrador['gr-color'] || (d.colores || COLORES_DEF)[5],
      ingreso: borrador['gr-ingreso'] || 'solicitud'
    });
  }

  var RANGO_TXT = { lider: '👑 Leader', oficial: '⭐ Officer', miembro: 'Member' };
  var RANGO_PESO = { lider: 3, oficial: 2, miembro: 1 };

  function pintarMiGremio(L, d) {
    var g = d.gremio, ui = amigos();
    var mio = RANGO_PESO[g.miRango] || 1;
    var gestiona = mio >= 2, lider = g.miRango === 'lider';

    var t = el('div', 'gfg-tarjeta');
    var tit = el('div', 'gfg-tit');
    tit.appendChild(escudo(g, true));
    var nombres = el('div', 'gfg-tit-nombres');
    nombres.appendChild(el('div', 'gfg-nombre-grande', '[' + g.tag + '] ' + g.nombre));
    nombres.appendChild(el('div', 'gfg-mute', g.miembros.length + '/' + g.max + ' members · ' + (g.enLinea || 0) + ' online · ' + (INGRESO_TXT[g.ingreso] || '')));
    tit.appendChild(nombres);
    t.appendChild(tit);
    t.style.borderColor = rgba(g.color, 0.45);
    if (g.descripcion) t.appendChild(el('div', 'gfg-txt', g.descripcion));
    t.appendChild(el('div', 'gfg-mute', 'Your rank: ' + (RANGO_TXT[g.miRango] || 'Member') + (g.creado ? ' · founded ' + fechaDe(g.creado) : '')));
    t.appendChild(boton('💬 Guild chat' + (est.noLeidos.gremio ? ' (' + est.noLeidos.gremio + ' new)' : ''), 'gfg-ancho', function () { abrirChat('gremio'); }));
    L.appendChild(t);

    if (gestiona && (g.solicitudes || []).length) {
      L.appendChild(seccion('Join requests (' + g.solicitudes.length + ')'));
      g.solicitudes.forEach(function (s) {
        L.appendChild(ui.filaJugador ? ui.filaJugador(s, { nuevo: true, sub: s.cuando ? ui.hace(s.cuando) : '', botones: [
          { icono: '✓', clase: 'ok', titulo: 'Accept', al: function () { accion('gremio:solicitud:responder', { playerName: s.playerName, aceptar: true }, 'gresp:' + s.playerName); } },
          { icono: '✕', clase: 'mal', titulo: 'Decline', al: function () { accion('gremio:solicitud:responder', { playerName: s.playerName, aceptar: false }, 'gresp:' + s.playerName); } }
        ] }) : el('div', 'gfa-fila', des(s.username)));
      });
    }

    L.appendChild(seccion('Members (' + g.miembros.length + '/' + g.max + ')'));
    g.miembros.forEach(function (m) {
      var ops = [];
      var suyo = RANGO_PESO[m.rango] || 1;
      if (m.playerName !== yo()) {
        if (lider) {
          if (m.rango === 'miembro') ops.push({ icono: '⭐', texto: 'Make officer', al: function () { accion('gremio:rango', { playerName: m.playerName, rango: 'oficial' }, 'grango:' + m.playerName); } });
          if (m.rango === 'oficial') ops.push({ icono: '⬇', texto: 'Make member', al: function () { accion('gremio:rango', { playerName: m.playerName, rango: 'miembro' }, 'grango:' + m.playerName); } });
          ops.push({ icono: '👑', texto: 'Hand over the guild', al: function () {
            ui.confirmar('Hand over [' + g.tag + '] ' + g.nombre + ' to ' + des(m.username) + '? You become an officer.', function () { accion('gremio:lider', { playerName: m.playerName }); }, 'Hand over', 'ok');
          } });
        }
        if (gestiona && suyo < mio) {
          ops.push({ icono: '✕', texto: 'Remove from guild', mal: true, al: function () {
            ui.confirmar('Remove ' + des(m.username) + ' from the guild?', function () { accion('gremio:expulsar', { playerName: m.playerName }, 'gexp:' + m.playerName); }, 'Remove');
          } });
        }
      }
      L.appendChild(filaMiembro(m, g.miembros, RANGO_TXT[m.rango] || 'Member', ops));
    });

    if (gestiona) {
      var inv = el('div', 'gfg-fila-inline');
      inv.appendChild(campo('gr-invitar', { max: 15, placeholder: 'Invite a player by name…', etiqueta: 'Player name', alEnter: invitarGremio }));
      inv.appendChild(boton('Invite', 'ok', invitarGremio, { ocupado: ocupado('gremio:invitar'), desactivado: g.miembros.length >= g.max }));
      L.appendChild(inv);
      if ((g.invitados || []).length) {
        L.appendChild(seccion('Invited (' + g.invitados.length + ')'));
        g.invitados.forEach(function (i) {
          L.appendChild(ui.filaJugador ? ui.filaJugador(i, { sub: 'invited ' + ui.hace(i.cuando), botones: [
            { icono: '✕', clase: 'mal', titulo: 'Cancel invitation', al: function () { accion('gremio:invitacion:cancelar', { playerName: i.playerName }, 'gcinv:' + i.playerName); } }
          ] }) : el('div', 'gfa-fila', des(i.username)));
        });
      }
    }

    if (lider) {
      L.appendChild(plegable('gr-ajustes', '⚙️ Guild settings', function (c) {
        c.appendChild(conEtiqueta('Description', campo('grc-desc', { max: (d.limites && d.limites.descripcion) || 160, multilinea: true, inicial: g.descripcion || '', etiqueta: 'Description' })));
        c.appendChild(conEtiqueta('Emblem', selectorEmblema('grc-emblema', d.emblemas || EMBLEMAS_DEF, g.emblema)));
        c.appendChild(conEtiqueta('Color', selectorColor('grc-color', d.colores || COLORES_DEF, g.color)));
        c.appendChild(conEtiqueta('Who can join', eleccion('grc-ingreso', [['abierto', 'Open'], ['solicitud', 'By request'], ['invitacion', 'Invite only']], g.ingreso)));
        c.appendChild(boton('Save changes', 'ok gfg-ancho', function () { guardarGremio(g); }, { ocupado: ocupado('gremio:editar') }));
      }));
    }

    var pie = el('div', 'gfg-pie');
    pie.appendChild(boton('Leave guild', 'mal', function () {
      ui.confirmar('Leave [' + g.tag + '] ' + g.nombre + '?' + (lider && g.miembros.length > 1 ? '\nAn officer (or the oldest member) becomes the leader.' : '') +
                   (g.miembros.length <= 1 ? '\nYou are the last one: the guild will be closed.' : ''),
        function () { accion('gremio:salir', {}); }, 'Leave');
    }, { ocupado: ocupado('gremio:salir') }));
    if (lider && g.miembros.length > 1) {
      pie.appendChild(boton('Disband', 'mal', function () {
        ui.confirmar('Disband [' + g.tag + '] ' + g.nombre + '? Everyone leaves and the chat is deleted.', function () { accion('gremio:disolver', {}); }, 'Disband');
      }, { ocupado: ocupado('gremio:disolver') }));
    }
    L.appendChild(pie);
  }

  function invitarGremio() {
    var n = String(borrador['gr-invitar'] || '').trim();
    if (n.length < 2) { aviso('Type the player’s name.', 'info'); return; }
    if (accion('gremio:invitar', { nombre: n })) borrador['gr-invitar'] = '';
  }

  function guardarGremio(g) {
    var datos = {};
    var desc = borrador['grc-desc'] != null ? String(borrador['grc-desc']).replace(/\s+/g, ' ').trim() : (g.descripcion || '');
    if (desc !== (g.descripcion || '')) datos.descripcion = desc;
    if (borrador['grc-emblema'] && borrador['grc-emblema'] !== g.emblema) datos.emblema = borrador['grc-emblema'];
    if (borrador['grc-color'] && borrador['grc-color'] !== g.color) datos.color = borrador['grc-color'];
    if (borrador['grc-ingreso'] && borrador['grc-ingreso'] !== g.ingreso) datos.ingreso = borrador['grc-ingreso'];
    if (!Object.keys(datos).length) { aviso('Nothing to change.', 'info'); return; }
    if (accion('gremio:editar', datos)) borrar('grc-');
  }

  /* ---------- LOS CHATS ---------- */

  function abrirChat(cual) {
    subvista = cual;
    est.noLeidos[cual] = 0;
    chatPegado[cual] = true;
    if (!est.chatPedido[cual]) pedirHistorial(cual);
    cerrarMenu();
    repintar('teams');
  }

  function burbuja(m) {
    var ui = amigos();
    var mio = m.de === yo();
    var b = el('div', 'gfa-burbuja ' + (mio ? 'mia' : 'suya'));
    if (!mio) {
      var n = el('span', 'gfg-de', des(m.deNombre || m.de));
      var c = colorSeguro(m.nameColor);
      if (c) n.style.color = c;
      b.appendChild(n);
    }
    var t = el('span', 'gfa-burbuja-txt', String(m.texto || ''));
    b.appendChild(t);
    b.appendChild(el('span', 't', horaDe(m.cuando)));
    if (global.GFTraductor && global.GFTraductor.traducirEn) {
      try { global.GFTraductor.traducirEn(t, String(m.texto || ''), { mio: mio }); } catch (e) {}
    }
    return b;
  }

  function pintarChat(L, cual) {
    var d = est[cual];
    var datos = d && d[cual];
    if (!datos) { subvista = null; pintarTodo(L); return; }
    var caja = el('div', 'gfg-chat');
    var cab = el('div', 'gfg-chat-cab');
    var volver = el('button', 'gfa-mini', '←');
    volver.type = 'button';
    volver.title = 'Back';
    volver.setAttribute('aria-label', 'Back');
    volver.addEventListener('click', function () { subvista = null; resetScroll = true; repintar('teams'); });
    cab.appendChild(volver);
    var titulo = el('div', 'gfa-nombre', cual === 'grupo' ? '👥 ' + datos.nombre : '🛡️ [' + datos.tag + '] ' + datos.nombre);
    titulo.style.flex = '1';
    cab.appendChild(titulo);
    cab.appendChild(el('span', 'gfg-mute', (datos.enLinea || 0) + '/' + datos.miembros.length + ' online'));
    caja.appendChild(cab);

    var msgs = el('div', 'gfg-chat-msgs');
    msgs.id = 'gfg-chat-msgs';
    var lista = est.chats[cual];
    if (!lista.length) msgs.appendChild(amigos().vacio(est.chatPedido[cual] ? 'No messages yet. Say hello to your ' + (cual === 'grupo' ? 'group' : 'guild') + '!' : 'Loading…'));
    else {
      var frag = doc.createDocumentFragment();
      lista.forEach(function (m) { frag.appendChild(burbuja(m)); });
      msgs.appendChild(frag);
    }
    msgs.addEventListener('scroll', function () { chatPegado[cual] = (msgs.scrollHeight - msgs.scrollTop - msgs.clientHeight) < 40; });
    caja.appendChild(msgs);

    var fila = el('div', 'gfa-chat-fila gfg-chat-fila');
    var entrada = campo('chat-' + cual, { max: 300, placeholder: 'Write to your ' + (cual === 'grupo' ? 'group' : 'guild') + '…', etiqueta: 'Message',
      alEnter: function () { enviarChat(cual); } });
    entrada.classList.remove('gfg-input');
    fila.appendChild(entrada);
    fila.appendChild(boton('Send', '', function () { enviarChat(cual); }));
    caja.appendChild(fila);
    L.appendChild(caja);
    setTimeout(function () { if (chatPegado[cual] && msgs.isConnected) msgs.scrollTop = msgs.scrollHeight; }, 0);
  }

  function enviarChat(cual) {
    var t = String(borrador['chat-' + cual] || '').replace(/\s+/g, ' ').trim();
    if (!t) return;
    if (enviar(cual + ':chat', { texto: t.slice(0, 300) })) {
      borrador['chat-' + cual] = '';
      chatPegado[cual] = true;
      var n = doc.querySelector('[data-gfg="chat-' + cual + '"]');
      if (n) n.value = '';
    }
  }

  // ── Pintar (lo llama gf-amigos) ──────────────────────────────────────────

  function pintarTodo(L) {
    L.appendChild(segmentado());
    if (vista === 'gremio') pintarGremio(L); else pintarGrupo(L);
  }

  function pintar(L, ui) {
    if (ui) U = ui;
    if (!L) return;
    estilos();
    // El foco y la selección del campo que se estaba escribiendo (repintar no lo debe robar).
    var foco = null, ae = doc.activeElement;
    if (ae && L.contains(ae) && ae.getAttribute && ae.getAttribute('data-gfg')) {
      foco = { k: ae.getAttribute('data-gfg'), a: ae.selectionStart, b: ae.selectionEnd };
    }
    var arriba = resetScroll ? 0 : L.scrollTop;
    resetScroll = false;
    L.textContent = '';
    if (subvista) pintarChat(L, subvista); else pintarTodo(L);
    L.scrollTop = arriba;
    if (foco) {
      var n = L.querySelector('[data-gfg="' + foco.k + '"]');
      if (n) {
        try {
          n.focus({ preventScroll: true });
          if (foco.a != null && n.setSelectionRange) n.setSelectionRange(foco.a, foco.b);
        } catch (e) {}
      }
    }
  }

  /** Lo llama gf-amigos al entrar en la pestaña (o al abrir el panel en ella). */
  function pedir() {
    resetScroll = true;
    pedirEstados();
    if (vista === 'grupo' && est.grupo && !est.grupo.grupo && Date.now() - est.publicosEn > PUBLICOS_CADA_MS) pedirPublicos();
    if (vista === 'gremio' && est.gremio && !est.gremio.gremio && !est.buscando) buscarGremios(String(borrador['gr-buscar'] || '').trim());
    if (subvista) { est.noLeidos[subvista] = 0; chapa(); }
  }

  // ── Estilos ──────────────────────────────────────────────────────────────
  //
  // Los de gf-amigos se reaprovechan (filas, botones, burbujas, menús); estos
  // son solo los de aquí, con la misma paleta.
  function estilos() {
    if (doc.getElementById('gfg-estilos')) return;
    var s = doc.createElement('style');
    s.id = 'gfg-estilos';
    s.textContent = [
      '.gfg-seg{display:flex;gap:3px;padding:3px;background:rgba(6,16,34,0.6);border:1px solid rgba(64,160,255,0.25);border-radius:11px;flex-shrink:0;}',
      '.gfg-seg button{flex:1;min-width:0;display:flex;align-items:center;justify-content:center;gap:6px;background:none;border:none;',
      '  color:#7ec8ff;font-size:12px;font-weight:700;padding:9px 6px;border-radius:8px;cursor:pointer;font-family:inherit;}',
      '.gfg-seg button:hover{background:rgba(64,160,255,0.14);}',
      '.gfg-seg button.on{background:rgba(30,80,150,0.7);color:#eaf5ff;box-shadow:inset 0 0 0 1px rgba(90,180,255,0.5);}',
      '.gfg-seg-mini button{font-size:11px;padding:7px 4px;font-weight:600;}',
      '.gfg-emoji{font-family:"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif;font-size:14px;}',
      '.gfg-pip{background:#ff5470;color:#fff;border-radius:9px;font-size:9px;min-width:16px;height:16px;padding:0 4px;',
      '  display:inline-flex;align-items:center;justify-content:center;}',
      '.gfg-seccion{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:4px;}',
      '.gfg-seccion .gfa-seccion{margin:0 2px;}',
      '.gfg-mini-btn{padding:3px 9px;font-size:12px;}',
      '.gfg-tarjeta{background:rgba(20,50,100,0.35);border:1px solid rgba(64,160,255,0.2);border-radius:12px;padding:12px;',
      '  display:flex;flex-direction:column;gap:8px;}',
      '.gfg-tarjeta.paid{border-color:rgba(255,206,84,0.45);box-shadow:inset 0 0 22px rgba(255,200,80,0.06);}',
      '.gfg-tit{display:flex;align-items:center;gap:9px;color:#dff0ff;font-size:13px;font-weight:700;min-width:0;}',
      '.gfg-tit-nombres{min-width:0;flex:1;}',
      '.gfg-nombre-grande{color:#eaf5ff;font-size:15px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;}',
      '.gfg-txt{color:#cfe6ff;font-size:12px;line-height:1.5;word-break:break-word;}',
      '.gfg-alerta{color:#ffd58a;}',
      '.gfg-mute{color:rgba(140,200,255,0.66);font-size:11px;line-height:1.45;}',
      '.gfg-centro{text-align:center;display:flex;justify-content:center;}',
      '.gfg-chip{display:inline-flex;align-items:center;font-size:9px;font-weight:800;letter-spacing:.6px;padding:2px 7px;border-radius:9px;',
      '  border:1px solid rgba(160,180,200,0.35);color:#c9d3e0;background:rgba(80,90,110,0.2);flex-shrink:0;vertical-align:1px;}',
      '.gfg-chip.free{color:#9df3c8;border-color:rgba(60,220,150,0.45);background:rgba(40,170,110,0.15);}',
      '.gfg-chip.paid{color:#ffe08a;border-color:rgba(255,206,84,0.6);background:rgba(160,120,20,0.25);}',
      '.gfg-ventajas{display:grid;grid-template-columns:1fr 1fr;gap:8px;}',
      '.gfg-col{background:rgba(6,16,34,0.5);border:1px solid rgba(64,160,255,0.2);border-radius:11px;padding:10px;display:flex;flex-direction:column;gap:6px;}',
      '.gfg-col.paid{border-color:rgba(255,206,84,0.4);}',
      '.gfg-col h4{margin:0;display:flex;justify-content:space-between;align-items:center;gap:6px;color:#dff0ff;font-size:12px;}',
      '.gfg-col ul,.gfg-perks{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:4px;color:#cfe6ff;font-size:11px;line-height:1.4;}',
      '.gfg-perks{flex-direction:row;flex-wrap:wrap;gap:5px;}',
      '.gfg-perks li{background:rgba(6,16,34,0.55);border:1px solid rgba(64,160,255,0.2);border-radius:8px;padding:3px 8px;}',
      '.gfg-precio{margin-top:auto;color:#ffe08a;font-size:11px;font-weight:700;}',
      '.gfg-form{display:flex;flex-direction:column;gap:9px;}',
      '.gfg-campo{display:flex;flex-direction:column;gap:4px;min-width:0;}',
      '.gfg-campo>span{color:rgba(120,190,255,0.72);font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;}',
      '.gfg-ayuda{color:rgba(140,200,255,0.55);font-size:10px;}',
      '.gfg-error{color:#ffb3c0;font-size:11px;}',
      '.gfg-input{width:100%;box-sizing:border-box;background:rgba(6,16,34,0.85);border:1px solid rgba(64,160,255,0.25);border-radius:8px;',
      '  color:#dff0ff;font-size:12px;padding:8px 10px;outline:none;font-family:inherit;resize:vertical;}',
      '.gfg-input:focus{border-color:rgba(64,160,255,0.6);}',
      '.gfg-input.mal{border-color:rgba(255,110,130,0.7);}',
      '.gfg-ancho{width:100%;padding:10px 12px;font-size:12px;}',
      '.gfg-dorado{background:rgba(160,120,20,0.3)!important;border-color:rgba(255,206,84,0.6)!important;color:#ffe9a8!important;}',
      '.gfg-fila-inline{display:flex;gap:6px;align-items:center;}',
      '.gfg-fila-inline .gfg-input{flex:1;min-width:0;}',
      '.gfg-pie{display:flex;gap:8px;justify-content:space-between;flex-wrap:wrap;margin-top:6px;padding-top:8px;border-top:1px solid rgba(64,160,255,0.14);}',
      '.gfg-sub-largo{white-space:normal;}',
      '.gfg-desc{color:rgba(190,220,255,0.7);font-size:10px;margin-top:2px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;',
      '  -webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word;}',
      '.gfg-fila-grupo .gfa-nombre{display:flex;align-items:center;gap:6px;}',
      '.gfa-fila.gfg-yo{border-color:rgba(120,200,255,0.4);}',
      '.gfg-escudo{width:34px;height:34px;border-radius:50%;border:2px solid #3498db;display:flex;align-items:center;justify-content:center;',
      '  font-size:17px;flex-shrink:0;font-family:"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif;}',
      '.gfg-escudo.grande{width:46px;height:46px;font-size:24px;}',
      /* min-width/min-height 0: styless.css pone 44 px a TODO botón en pantallas de
         menos de 768 px, y ocho de 44 no caben en un móvil (se salían por la derecha). */
      '.gfg-emblemas{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px;}',
      '.gfg-emblemas button{aspect-ratio:1;min-width:0;min-height:34px;font-size:17px;background:rgba(6,16,34,0.6);border:1px solid rgba(64,160,255,0.2);',
      '  border-radius:8px;cursor:pointer;padding:0;font-family:"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif;}',
      '.gfg-emblemas button.on{border-color:#7cc4ff;background:rgba(30,80,150,0.7);box-shadow:0 0 0 1px #7cc4ff;}',
      '.gfg-colores{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:6px;}',
      '.gfg-colores button{width:100%;max-width:36px;height:auto;aspect-ratio:1;min-width:0;min-height:0;justify-self:center;',
      '  border-radius:50%;border:2px solid rgba(0,0,0,0.35);cursor:pointer;padding:0;}',
      '.gfg-colores button.on{box-shadow:0 0 0 2px #fff,0 0 10px rgba(255,255,255,0.4);}',
      'details.gfg-plegable{background:rgba(20,50,100,0.25);border:1px solid rgba(64,160,255,0.16);border-radius:11px;padding:8px 11px;}',
      'details.gfg-plegable summary{cursor:pointer;color:#a8d8ff;font-size:12px;font-weight:700;list-style:none;outline:none;}',
      'details.gfg-plegable summary::-webkit-details-marker{display:none;}',
      'details.gfg-plegable summary::after{content:"▸";float:right;opacity:.7;}',
      'details.gfg-plegable[open] summary::after{content:"▾";}',
      '.gfg-plegable-cuerpo{display:flex;flex-direction:column;gap:9px;margin-top:9px;}',
      /* El chat ocupa la lista entera: los mensajes se desplazan, la lista no. */
      '.gfg-chat{flex:1 1 auto;min-height:0;height:100%;display:flex;flex-direction:column;gap:6px;}',
      '.gfg-chat-cab{display:flex;align-items:center;gap:8px;flex-shrink:0;}',
      '.gfg-chat-msgs{flex:1;min-height:120px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;padding:6px 2px;',
      '  -webkit-overflow-scrolling:touch;background:rgba(6,16,34,0.35);border-radius:10px;}',
      '.gfg-chat-fila{padding:6px 0 0!important;border-top:none!important;}',
      '.gfg-de{display:block;font-size:10px;font-weight:700;color:#9fd4ff;margin-bottom:2px;}',
      '@media (max-width:420px){ .gfg-ventajas{grid-template-columns:1fr;} .gfg-emblemas button{font-size:16px;} }'
    ].join('\n');
    doc.head.appendChild(s);
  }

  // ── Montaje ──────────────────────────────────────────────────────────────

  function montar(scene) {
    if (scene) escena = scene;
    estilos();
    enlazar();
    if (!global.__gfgVigilante) global.__gfgVigilante = setInterval(function () { enlazar(); }, 2000);
    return true;
  }

  function desmontar(scene) {
    if (!scene || escena === scene) { escena = null; cerrarMenu(); }
  }

  global.GFGremios = {
    montar: montar,
    desmontar: desmontar,
    pintar: pintar,
    pedir: pedir,
    pendientes: pendientes,
    cerrarFlotantes: cerrarMenu,
    abrir: function (cual) {
      if (cual === 'grupo' || cual === 'gremio') { vista = cual; subvista = null; guardarVista(); }
      if (global.GFAmigos && global.GFAmigos.abrir) global.GFAmigos.abrir('teams');
    },
    grupo: function () { return (est.grupo && est.grupo.grupo) || null; },
    gremio: function () { return (est.gremio && est.gremio.gremio) || null; },
    esDePago: function () { var g = est.grupo && est.grupo.grupo; return !!(g && g.tipo === 'paid'); },
    companero: function (playerName) {
      var g = est.grupo && est.grupo.grupo;
      if (!g || !playerName || playerName === yo()) return false;
      return g.miembros.some(function (m) { return m.playerName === playerName; });
    },
    _interno: {
      estado: function () { return est; },
      vista: function () { return { vista: vista, subvista: subvista }; },
      borrador: borrador,
      enviar: enviar,
      alPrecio: alPrecio, alBotin: alBotin, alBotinFuera: alBotinFuera, alAyuda: alAyuda,
      ESPACIO_MS: ESPACIO_MS
    }
  };
})(window);
