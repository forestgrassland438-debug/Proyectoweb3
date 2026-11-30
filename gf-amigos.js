/* =============================================================================
 * GF AMIGOS — amistades, quién está conectado y mensajes privados
 * =============================================================================
 *
 * QUÉ HACE
 * ---------------------------------------------------------------------------
 * El botón redondo con las dos siluetas y el "+", justo debajo de Mail. Abre un
 * panel con cuatro apartados:
 *
 *   Friends    tus amigos, con su nivel y si están jugando ahora mismo
 *   Online     quién hay conectado EN TU CANAL, con su nivel, para agregarlo
 *   Requests   las solicitudes que te han mandado: aceptar, borrar o escribir
 *   Messages   los privados; los que llegan estando desconectado te esperan
 *
 * Y un buscador arriba: escribes un nombre y lo agregas, esté en el canal que
 * esté.
 *
 * POR QUÉ LAS AMISTADES NO SON DEL CANAL
 * ---------------------------------------------------------------------------
 * El mundo está partido en 10 canales de 50 jugadores (ver gf-canales.js). Eso
 * está bien para el mapa, pero para los amigos sería una cárcel: si tu amigo
 * está en el canal 4 y tú en el 1, hoy no existe para ti. Aquí la amistad es de
 * la CUENTA: le escribes desde donde estés, y si no está conectado el mensaje
 * le espera hasta que entre.
 *
 * DOS ESCENAS, UN SOLO PANEL
 * ---------------------------------------------------------------------------
 * GameScene y tiendajuego son escenas distintas de Phaser, pero el HUD es DOM
 * de la página y sobrevive al cambio. Así que el panel se construye UNA vez y
 * las dos escenas se limitan a llamar a `montar(this)`, que reengancha el botón
 * a la escena viva. Es el mismo patrón que usa el resto del HUD: los manejadores
 * se REEMPLAZAN, nunca se suman, para que un viaje al mapa y vuelta no acabe
 * abriendo el panel dos veces por clic.
 *
 * EL SOCKET NO ES DE ESTE MÓDULO
 * ---------------------------------------------------------------------------
 * `window.globalSocket` lo crea la escena y se comparte con el chat, el
 * movimiento y las batallas. Aquí solo se escucha, y se comprueba en cada
 * vuelta si el socket ha cambiado (una reconexión lo sustituye): sin esa
 * comprobación este módulo se quedaría hablando con un socket muerto y el panel
 * no volvería a enterarse de nada. Es el mismo cuidado que ya tienen
 * gf-canales.js y gf-clima.js, y por el mismo motivo.
 *
 * TODO EL TEXTO QUE VE EL JUGADOR ESTÁ EN INGLÉS. Los comentarios, no.
 *
 * API
 * ---------------------------------------------------------------------------
 *   GFAmigos.montar(scene) / desmontar(scene)
 *   GFAmigos.abrir(pestaña)          'friends' | 'online' | 'requests' | 'messages'
 *   GFAmigos.cerrar()
 *   GFAmigos.pedirAmistad(nombre)    lo usan /add_friend y el menú de jugador
 *   GFAmigos.abrirChatCon(playerName, nombreVisible)
 *   GFAmigos.esAmigo(playerName)
 *   GFAmigos.miNombre()              el Username visible de quien juega
 *   GFAmigos.aviso(texto, tipo)
 * ========================================================================== */
(function (global) {
  'use strict';

  var doc = global.document;

  var socket   = null;
  var oyentesPuestos = [];   // [evento, fn] de lo enganchado al socket actual
  var escena   = null;
  var listo    = false;      // el DOM ya está construido
  var abierto  = false;
  var pestana  = 'friends';
  var chatCon  = null;       // playerName de la conversación abierta
  var chatFicha = null;

  var estado = { yo: null, amigos: [], entrantes: [], salientes: [], noLeidos: 0 };
  var enLinea = { canal: null, jugadores: [] };
  var buscados = null;       // null = no se ha buscado nada
  var bandeja = [];
  var conversacion = [];
  var limpiezaDM = 0;        // 0 = apagado; 24, 72 o 168 horas
  /* (2026-11-10) RESPONDER A UN PRIVADO CONCRETO, como en WhatsApp: el mensaje al que se
     está contestando (o null). En el teléfono se desliza la burbuja hacia la derecha; en el
     PC, el botón ↩ de la burbuja o doble clic. La cita que acompaña a la respuesta la
     copia el servidor del mensaje de verdad (`re` en friends:dm). */
  var respondeA = null;
  var DESLIZAR_UMBRAL = 46, DESLIZAR_TOPE = 70;

  /* CUÁNTOS MENSAJES SE TIENEN A LA VISTA.

     El servidor guarda 200 por conversación (DM_GUARDADOS_MAX) y el historial
     nunca devuelve más, así que 200 es exactamente lo que se puede llegar a
     ver de golpe. Lo que SÍ podía pasarse: dejar la conversación abierta y ir
     recibiendo. Cada mensaje entraba con un push y nadie quitaba nada, y como
     `pintarConversacion` REHACE la lista entera, el mensaje número 800 costaba
     ocho veces más que el primero — y con él sus ochocientas burbujas y sus
     mil seiscientos botones colgando del DOM. Un tirón que crece solo. */
  var TOPE_CONVERSACION = 200;

  /** Añade un mensaje a la conversación abierta, sin dejar que se desborde. */
  function apilar(m) {
    conversacion.push(m);
    if (conversacion.length > TOPE_CONVERSACION) {
      // Los que salen de la lista salen TAMBIÉN del DOM: dejarlos colgando
      // sería justo la fuga que el tope viene a cerrar.
      conversacion.splice(0, conversacion.length - TOPE_CONVERSACION)
                  .forEach(soltarBurbuja);
    }
  }

  /* Marcar como leído reaprovecha `friends:dm:history`, que es una consulta a
     la base de datos de hasta 200 documentos. Pedirla por CADA mensaje que
     entra es tirar el trabajo: en una conversación viva son cientos de
     consultas idénticas. Con el freno se marca igual de bien y se pide, como
     mucho, una cada tres segundos. */
  var LEIDO_FRENO_MS = 3000;
  var leidoUltimo = 0;
  var lecturaPendiente = null;

  function terminarLecturaPendiente(enviar) {
    if (!lecturaPendiente) return;
    var lectura = lecturaPendiente;
    lecturaPendiente = null;
    clearTimeout(lectura.reloj);
    if (enviar && lectura.socket === socket) {
      leidoUltimo = Date.now();
      lectura.socket.emit('friends:dm:history', { con: lectura.con });
    }
  }

  function marcarLeido() {
    if (!socket || !chatCon) return;
    var ahora = Date.now();
    if (ahora - leidoUltimo < LEIDO_FRENO_MS) {
      if (!lecturaPendiente) {
        lecturaPendiente = { socket: socket, con: chatCon };
        lecturaPendiente.reloj = setTimeout(function () { terminarLecturaPendiente(true); }, LEIDO_FRENO_MS - (ahora - leidoUltimo));
      }
      return;
    }
    terminarLecturaPendiente(false);
    leidoUltimo = ahora;
    socket.emit('friends:dm:history', { con: chatCon });
  }

  function log() {
    try { console.log.apply(console, ['[GFAmigos]'].concat([].slice.call(arguments))); }
    catch (e) {}
  }

  // ── Utilidades ────────────────────────────────────────────────────────────

  /** Un elemento con clase y texto. El texto SIEMPRE por textContent. */
  function el(tag, clase, texto) {
    var n = doc.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }

  /**
   * Deshace el escapado del servidor.
   *
   * El backend pasa los nombres y los mensajes privados por escapeHtml() antes
   * de guardarlos, así que llegan con &amp; y &#039;. Aquí todo se pinta con
   * textContent —que ya es seguro por sí mismo— y sin deshacer el escapado el
   * jugador vería literalmente "&#039;" en vez de un apóstrofo. Se hace con
   * reemplazos explícitos y NUNCA con innerHTML: interpretar HTML aquí volvería
   * a abrir justo el agujero que el escapado del servidor cierra.
   */
  function desescapar(t) {
    return String(t == null ? '' : t)
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;/g, "'")
      .replace(/&#x27;/gi, "'")
      .replace(/&amp;/g, '&');   // el último, o se re-expandirían los demás
  }

  /** '#rrggbb' válido, o null. El color de otro jugador nunca se pinta a ciegas. */
  function colorSeguro(c) {
    return (typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)) ? c : null;
  }

  /** "5 min ago", "2 h ago", "3 d ago". */
  function hace(iso) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return '';
    var s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 60)    return 'just now';
    if (s < 3600)  return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    return Math.floor(s / 86400) + ' d ago';
  }

  function hora(iso) {
    var t = Date.parse(iso);
    if (!isFinite(t)) return '';
    try { return new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); }
    catch (e) { return ''; }
  }

  /**
   * Un aviso corto. Se apoya en el sistema de notificaciones de la escena si lo
   * hay; si no, en una barra propia. No se usa `alert()` en ninguna parte: en
   * el móvil bloquea el juego entero y en el PC roba el foco al chat.
   */
  function aviso(texto, tipo) {
    try {
      if (escena && escena.notifications && typeof escena.notifications.show === 'function') {
        escena.notifications.show(texto, tipo || 'info');
        return;
      }
    } catch (e) {}
    var caja = doc.getElementById('gfa-aviso');
    if (!caja) {
      caja = el('div', 'gfa-aviso');
      caja.id = 'gfa-aviso';
      doc.body.appendChild(caja);
    }
    caja.textContent = texto;
    caja.className = 'gfa-aviso ' + (tipo === 'error' ? 'err' : (tipo === 'success' ? 'ok' : ''));
    caja.classList.add('ver');
    clearTimeout(caja._gfaTimer);
    caja._gfaTimer = setTimeout(function () { caja.classList.remove('ver'); }, 3200);
  }

  // ── Estilos ───────────────────────────────────────────────────────────────
  //
  // Van aquí y no en styless.css a propósito: así el módulo es una sola pieza y
  // no puede quedarse a medias si alguien mueve el CSS. La paleta está copiada
  // del panel de notificaciones para que los dos se vean como el mismo juego.
  function estilos() {
    if (doc.getElementById('gfa-estilos')) return;
    var s = doc.createElement('style');
    s.id = 'gfa-estilos';
    s.textContent = [
      '#gfa-panel{position:fixed;inset:0;background:rgba(0,10,30,0.78);display:none;',
      '  justify-content:center;align-items:center;z-index:10006;',
      '  font-family:"Segoe UI",system-ui,sans-serif;}',
      '#gfa-panel.abierto{display:flex;}',
      '.gfa-caja{background:linear-gradient(160deg,#0a1628 0%,#0d2040 40%,#0a2550 100%);',
      '  border:1.5px solid rgba(64,160,255,0.35);border-radius:16px;',
      '  width:95%;max-width:460px;height:min(78vh,640px);display:flex;flex-direction:column;',
      '  box-shadow:0 0 0 1px rgba(64,160,255,0.18),0 8px 32px rgba(0,80,180,0.40);overflow:hidden;}',

      '.gfa-cab{display:flex;justify-content:space-between;align-items:center;',
      '  padding:13px 16px;border-bottom:1px solid rgba(64,160,255,0.20);flex-shrink:0;gap:8px;}',
      '.gfa-titulo{color:#a8d8ff;font-size:14px;font-weight:700;letter-spacing:1px;',
      '  text-shadow:0 0 10px rgba(64,160,255,0.5);display:flex;align-items:center;gap:8px;}',
      '.gfa-cerrar{background:rgba(64,160,255,0.12);border:1px solid rgba(64,160,255,0.30);',
      '  color:#a8d8ff;font-size:15px;cursor:pointer;width:30px;height:30px;border-radius:50%;',
      '  display:flex;align-items:center;justify-content:center;flex-shrink:0;}',
      '.gfa-cerrar:hover{background:rgba(64,160,255,0.28);}',

      '.gfa-tabs{display:flex;gap:4px;padding:8px 10px 0;flex-shrink:0;}',
      '.gfa-tab{flex:1;background:rgba(20,50,100,0.30);border:1px solid rgba(64,160,255,0.18);',
      '  border-bottom:none;border-radius:9px 9px 0 0;color:#7ec8ff;font-size:11px;font-weight:600;',
      '  padding:8px 4px;cursor:pointer;position:relative;white-space:nowrap;',
      '  display:flex;align-items:center;justify-content:center;gap:4px;}',
      '.gfa-tab.on{background:rgba(30,80,150,0.55);color:#dff0ff;border-color:rgba(64,160,255,0.45);}',
      '.gfa-tab .gfa-pip{background:#ff5470;color:#fff;border-radius:9px;font-size:9px;',
      '  min-width:16px;height:16px;padding:0 4px;display:flex;align-items:center;justify-content:center;}',

      '.gfa-buscar{display:flex;gap:6px;padding:10px 12px 6px;flex-shrink:0;}',
      '.gfa-buscar input{flex:1;min-width:0;background:rgba(6,16,34,0.85);',
      '  border:1px solid rgba(64,160,255,0.25);border-radius:8px;color:#dff0ff;',
      '  font-size:12px;padding:8px 10px;outline:none;}',
      '.gfa-buscar input:focus{border-color:rgba(64,160,255,0.55);}',
      '.gfa-btn{background:rgba(64,160,255,0.15);border:1px solid rgba(64,160,255,0.35);',
      '  color:#a8d8ff;border-radius:8px;padding:7px 11px;font-size:11px;font-weight:600;',
      '  cursor:pointer;white-space:nowrap;transition:background .15s;}',
      '.gfa-btn:hover{background:rgba(64,160,255,0.30);}',
      '.gfa-btn:disabled{opacity:.45;cursor:default;}',
      '.gfa-btn.ok{background:rgba(40,170,110,0.20);border-color:rgba(60,220,150,0.40);color:#9df3c8;}',
      '.gfa-btn.ok:hover{background:rgba(40,170,110,0.38);}',
      '.gfa-btn.mal{background:rgba(190,60,80,0.18);border-color:rgba(255,110,130,0.38);color:#ffc0cc;}',
      '.gfa-btn.mal:hover{background:rgba(190,60,80,0.34);}',

      '.gfa-lista{overflow-y:auto;padding:8px 12px 12px;flex:1;display:flex;',
      '  flex-direction:column;gap:7px;-webkit-overflow-scrolling:touch;}',
      '.gfa-vacio{text-align:center;color:rgba(100,180,255,0.45);font-size:12px;padding:26px 10px;line-height:1.6;}',
      '.gfa-seccion{color:rgba(120,190,255,0.65);font-size:10px;font-weight:700;',
      '  letter-spacing:1px;text-transform:uppercase;margin:6px 2px 0;}',

      '.gfa-fila{background:rgba(20,50,100,0.35);border:1px solid rgba(64,160,255,0.18);',
      '  border-radius:10px;padding:9px 11px;display:flex;gap:9px;align-items:center;}',
      '.gfa-fila.nuevo{border-color:rgba(255,120,150,0.45);background:rgba(70,25,45,0.35);}',
      '.gfa-punto{width:9px;height:9px;border-radius:50%;flex-shrink:0;',
      '  background:#4a5a70;box-shadow:none;}',
      '.gfa-punto.on{background:#3ddc84;box-shadow:0 0 8px rgba(61,220,132,0.8);}',
      '.gfa-datos{flex:1;min-width:0;}',
      '.gfa-nombre{font-size:12px;font-weight:700;color:#dff0ff;white-space:nowrap;',
      '  overflow:hidden;text-overflow:ellipsis;}',
      '.gfa-sub{font-size:10px;color:rgba(140,200,255,0.62);margin-top:2px;',
      '  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.gfa-acciones{display:flex;gap:5px;flex-shrink:0;}',
      '.gfa-mini{background:rgba(64,160,255,0.14);border:1px solid rgba(64,160,255,0.30);',
      '  color:#a8d8ff;border-radius:7px;width:30px;height:30px;font-size:13px;cursor:pointer;',
      '  display:flex;align-items:center;justify-content:center;padding:0;}',
      '.gfa-mini:hover{background:rgba(64,160,255,0.30);}',
      '.gfa-mini.ok{border-color:rgba(60,220,150,0.40);color:#9df3c8;}',
      '.gfa-mini.mal{border-color:rgba(255,110,130,0.38);color:#ffc0cc;}',

      /* Conversación */
      '.gfa-chat{flex:1;display:flex;flex-direction:column;min-height:0;}',
      '.gfa-chat-cab{display:flex;align-items:center;gap:8px;padding:8px 12px;',
      '  border-bottom:1px solid rgba(64,160,255,0.18);flex-shrink:0;}',
      '.gfa-chat-msgs{flex:1;overflow-y:auto;padding:10px 12px;display:flex;',
      '  flex-direction:column;gap:6px;-webkit-overflow-scrolling:touch;}',
      '.gfa-burbuja{position:relative;max-width:80%;padding:7px 10px;border-radius:12px;',
      '  font-size:12px;line-height:1.45;word-break:break-word;',
      /* Las fuentes de emoji AL FINAL aquí: el texto normal lo pinta la del
         panel y solo los emojis caen a estas. */
      '  font-family:"Segoe UI",system-ui,sans-serif,"Segoe UI Emoji",',
      '  "Apple Color Emoji","Noto Color Emoji";}',
      '.gfa-burbuja.mia{align-self:flex-end;background:rgba(40,110,200,0.42);color:#eaf5ff;',
      '  border:1px solid rgba(90,180,255,0.35);border-bottom-right-radius:4px;}',
      '.gfa-burbuja.suya{align-self:flex-start;background:rgba(20,50,100,0.55);color:#d6ecff;',
      '  border:1px solid rgba(64,160,255,0.22);border-bottom-left-radius:4px;}',
      '.gfa-burbuja .t{display:block;font-size:9px;opacity:.55;margin-top:3px;text-align:right;}',
      /* Responder: la cita dentro de la burbuja y la barra encima del campo. */
      '.gfa-burbuja{touch-action:pan-y;transition:transform .16s ease-out;}',
      '.gfa-burbuja.desliza{transition:none;}',
      '.gfa-burbuja.listo{box-shadow:0 0 0 2px rgba(120,200,255,0.6);}',
      '.gfa-burbuja.destello{animation:gfaDestello 1.3s ease-out;}',
      '@keyframes gfaDestello{0%,35%{box-shadow:0 0 0 3px rgba(255,214,102,0.85);}100%{box-shadow:0 0 0 0 rgba(255,214,102,0);}}',
      '.gfa-cita{display:block;margin:0 0 5px;padding:3px 7px;border-left:3px solid #7cc4ff;border-radius:5px;',
      '  background:rgba(6,16,34,0.5);color:#cfe3f7;font-size:11px;line-height:1.3;cursor:pointer;',
      '  max-height:2.7em;overflow:hidden;}',
      '.gfa-cita b{display:block;color:#9fd4ff;font-weight:700;font-size:10px;}',
      '.gfa-responde{display:flex;align-items:center;gap:6px;margin:0 12px;padding:5px 6px 5px 9px;flex-shrink:0;',
      '  border-left:3px solid #7cc4ff;border-radius:6px;background:rgba(20,50,100,0.6);color:#d6e8fb;',
      '  font-size:11px;line-height:1.3;min-width:0;}',
      '.gfa-responde.oculto{display:none;}',
      '.gfa-responde-txt{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '.gfa-responde-txt b{color:#9fd4ff;margin:0 4px;}',
      '.gfa-chat-fila{display:flex;gap:6px;padding:9px 12px;border-top:1px solid rgba(64,160,255,0.18);',
      '  flex-shrink:0;}',
      '.gfa-chat-fila input{flex:1;min-width:0;background:rgba(6,16,34,0.85);',
      '  border:1px solid rgba(64,160,255,0.25);border-radius:8px;color:#dff0ff;',
      '  font-size:12px;padding:8px 10px;outline:none;}',

      /* ── Los privados: emojis, reacciones, editar y el menú ─────────── */

      /* Las acciones FLOTAN sobre la burbuja. Metidas en el flujo, aparecer al
         pasar el ratón cambiaría el alto del mensaje y la conversación entera
         daría un salto — que es justo lo que había que evitar. */
      '.gfa-msg-acc{position:absolute;top:-10px;display:flex;gap:3px;opacity:0;',
      '  transition:opacity .15s;pointer-events:none;background:rgba(6,14,30,0.92);',
      '  border:1px solid rgba(64,160,255,0.28);border-radius:8px;padding:1px 3px;}',
      '.gfa-burbuja.mia .gfa-msg-acc{right:4px;}',
      '.gfa-burbuja.suya .gfa-msg-acc{left:4px;}',
      '.gfa-burbuja:hover .gfa-msg-acc{opacity:1;pointer-events:auto;}',
      '.gfa-msg-bot{background:none;border:none;color:#a8d8ff;font-size:12px;',
      '  cursor:pointer;padding:2px 4px;border-radius:5px;line-height:1;}',
      '.gfa-msg-bot:hover{background:rgba(64,160,255,0.25);}',
      /* Sin `hover` (móvil) se quedan puestas pero muy discretas. */
      '@media (hover:none){ .gfa-msg-acc{opacity:.5;pointer-events:auto;}',
      '  .gfa-msg-bot{font-size:15px;padding:4px 7px;} }',

      '.gfa-editar{background:rgba(6,16,34,0.95);border:1px solid rgba(120,200,255,0.6);',
      '  border-radius:7px;color:#eaf5ff;font-size:12px;padding:4px 7px;outline:none;',
      '  width:min(62vw,240px);}',

      '.gfa-reacs{display:flex;flex-wrap:wrap;gap:4px;margin:-2px 2px 2px;}',
      '.gfa-reac{display:inline-flex;align-items:center;gap:3px;font-size:11px;',
      '  background:rgba(20,50,100,0.55);border:1px solid rgba(64,160,255,0.22);',
      '  color:#cfe6ff;border-radius:11px;padding:1px 7px;cursor:pointer;line-height:1.5;}',
      '.gfa-reac:hover{background:rgba(40,90,160,0.65);}',
      '.gfa-reac.mia{border-color:rgba(90,200,255,0.8);background:rgba(30,90,170,0.75);}',

      '.gfa-paleta{position:fixed;z-index:10045;display:flex;gap:2px;padding:5px 6px;',
      '  background:rgba(8,18,40,0.97);border:1px solid rgba(64,160,255,0.38);',
      '  border-radius:10px;box-shadow:0 6px 20px rgba(0,0,0,.55);}',
      '.gfa-paleta button{background:none;border:none;font-size:19px;line-height:1;',
      '  cursor:pointer;padding:3px 5px;border-radius:6px;}',
      '.gfa-paleta button:hover{background:rgba(64,160,255,0.22);}',

      /* El selector de emojis, encima de la fila de escribir. Tope de alto para
         que nunca se coma la conversación entera, que es lo que se está
         mirando. */
      '.gfa-emojis{flex-shrink:0;max-height:34vh;overflow-y:auto;padding:6px 10px;',
      '  border-top:1px solid rgba(64,160,255,0.18);background:rgba(6,14,32,0.6);',
      '  -webkit-overflow-scrolling:touch;}',
      '.gfa-emojis.oculto{display:none;}',
      '.gfa-emoji-cat{color:rgba(120,190,255,0.65);font-size:9px;font-weight:700;',
      '  letter-spacing:1px;text-transform:uppercase;margin:6px 0 3px;}',
      '.gfa-emoji-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(34px,1fr));',
      '  gap:2px;}',
      /* Fuente de emoji DELANTE en todo lo que es solo-emoji: si el navegador
         prueba antes una de texto puede pintar la versión en blanco y negro. */
      '.gfa-emoji-grid button,.gfa-paleta button,.gfa-reac,.gfa-msg-bot{',
      '  font-family:"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",',
      '  "Segoe UI Symbol",sans-serif;}',
      '.gfa-emoji-grid button{background:none;border:none;font-size:20px;line-height:1;',
      '  cursor:pointer;padding:5px 0;border-radius:7px;}',
      '.gfa-emoji-grid button:hover{background:rgba(64,160,255,0.22);}',

      '.gfa-menu-conv{position:fixed;z-index:10046;min-width:230px;padding:6px;',
      '  background:linear-gradient(160deg,#0a1628,#0d2040);border:1.5px solid ',
      '  rgba(64,160,255,0.38);border-radius:12px;box-shadow:0 8px 26px rgba(0,0,0,.6);}',
      '.gfa-menu-tit{color:rgba(120,190,255,0.7);font-size:9px;font-weight:700;',
      '  letter-spacing:1px;text-transform:uppercase;padding:7px 9px 4px;}',
      '.gfa-menu-item{display:flex;align-items:center;gap:9px;width:100%;background:none;',
      '  border:none;color:#dff0ff;font-size:12px;padding:8px 10px;border-radius:8px;',
      '  cursor:pointer;text-align:left;}',
      '.gfa-menu-item:hover{background:rgba(64,160,255,0.18);}',
      '.gfa-menu-item.on{color:#9df3c8;}',
      '.gfa-menu-item.mal{color:#ffc0cc;}',
      '.gfa-menu-pie{color:rgba(140,190,240,0.5);font-size:10px;line-height:1.45;',
      '  padding:6px 10px 4px;border-top:1px solid rgba(64,160,255,0.15);margin-top:4px;}',

      /* Chapa del botón redondo */
      '#friends-btn .gfa-chapa{position:absolute;top:-6px;right:-6px;min-width:18px;height:18px;',
      '  padding:0 4px;background:#ff5470;color:#fff;border-radius:9px;font-size:10px;',
      '  font-weight:700;display:none;align-items:center;justify-content:center;',
      '  box-shadow:0 0 8px rgba(255,84,112,0.7);pointer-events:none;z-index:3;}',
      '#friends-btn .gfa-chapa.ver{display:flex;}',

      /* Aviso propio, por si la escena no tiene notificaciones */
      '.gfa-aviso{position:fixed;left:50%;transform:translate(-50%,-14px);top:14px;',
      '  background:rgba(10,25,55,0.96);border:1px solid rgba(64,160,255,0.4);color:#dff0ff;',
      '  padding:9px 16px;border-radius:10px;font-size:12px;z-index:10020;opacity:0;',
      '  pointer-events:none;transition:opacity .2s,transform .2s;max-width:86vw;text-align:center;}',
      '.gfa-aviso.ver{opacity:1;transform:translate(-50%,0);}',
      '.gfa-aviso.err{border-color:rgba(255,110,130,0.6);color:#ffd2da;}',
      '.gfa-aviso.ok{border-color:rgba(60,220,150,0.6);color:#c6f7e0;}',

      /* Móvil: el panel ocupa la pantalla y las pestañas se aprietan */
      '@media (max-width:560px){',
      '  .gfa-caja{width:100%;height:100%;max-width:none;border-radius:0;border:none;}',
      '  .gfa-tab{font-size:10px;padding:9px 2px;}',
      '  .gfa-mini{width:34px;height:34px;font-size:15px;}',
      '  .gfa-fila{padding:11px;}',
      '}',
      /* Con el teclado del móvil abierto el panel se encoge en vez de irse
         debajo. --gf-teclado la mantiene GameScene (ver _seguirTecladoMovil). */
      'html.gf-teclado-abierto .gfa-caja{height:calc(100% - var(--gf-teclado,0px));}'
    ].join('\n');
    doc.head.appendChild(s);
  }

  // ── El DOM del panel ──────────────────────────────────────────────────────

  var nodos = {};

  function construir() {
    if (listo) return;
    estilos();

    var panel = el('div');
    panel.id = 'gfa-panel';

    var caja = el('div', 'gfa-caja');

    // Cabecera
    var cab = el('div', 'gfa-cab');
    var tit = el('div', 'gfa-titulo');
    tit.appendChild(el('span', null, '👥'));
    tit.appendChild(el('span', null, 'Friends'));
    var cerrar = el('button', 'gfa-cerrar', '✕');
    cerrar.type = 'button';
    cerrar.id = 'gfa-cerrar';
    cerrar.setAttribute('aria-label', 'Close friends panel');
    cerrar.addEventListener('click', function () { cerrarPanel(); });
    cab.appendChild(tit);
    cab.appendChild(cerrar);
    caja.appendChild(cab);

    // Pestañas
    var tabs = el('div', 'gfa-tabs');
    tabs.id = 'gfa-tabs';
    var pestanas = [['friends', 'Friends'], ['online', 'Online'],
                    ['requests', 'Requests'], ['messages', 'Messages']];
    // (2026-11-29) Gremios y grupos (gf-gremios.js): la quinta pestaña, si el módulo está.
    if (global.GFGremios) pestanas.push(['teams', 'Guilds']);
    pestanas.forEach(function (p) {
      var b = el('button', 'gfa-tab');
      b.type = 'button';
      b.setAttribute('data-tab', p[0]);
      b.appendChild(el('span', null, p[1]));
      var pip = el('span', 'gfa-pip');
      pip.style.display = 'none';
      b.appendChild(pip);
      b.addEventListener('click', function () { irA(p[0]); });
      tabs.appendChild(b);
    });
    caja.appendChild(tabs);

    // Buscador (solo en Friends y Online)
    var buscar = el('div', 'gfa-buscar');
    buscar.id = 'gfa-buscar';
    var campo = el('input');
    campo.id = 'gfa-buscar-campo';
    campo.type = 'search';
    campo.placeholder = 'Search a player by name...';
    campo.autocomplete = 'off';
    campo.maxLength = 15;
    // stopPropagation: si no, escribir en el campo mueve al personaje —el juego
    // escucha las teclas en el documento.
    campo.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); lanzarBusqueda(); }
      if (e.key === 'Escape') { e.preventDefault(); limpiarBusqueda(); }
    });
    campo.addEventListener('keyup', function (e) { e.stopPropagation(); });
    var botonB = el('button', 'gfa-btn', 'Search');
    botonB.type = 'button';
    botonB.id = 'gfa-buscar-btn';
    botonB.addEventListener('click', lanzarBusqueda);
    buscar.appendChild(campo);
    buscar.appendChild(botonB);
    caja.appendChild(buscar);

    // Lista
    var lista = el('div', 'gfa-lista');
    lista.id = 'gfa-lista';
    caja.appendChild(lista);

    // Conversación (se enseña en lugar de la lista)
    var chat = el('div', 'gfa-chat');
    chat.id = 'gfa-chat';
    chat.style.display = 'none';

    var chatCab = el('div', 'gfa-chat-cab');
    var volver = el('button', 'gfa-mini', '←');
    volver.type = 'button';
    volver.id = 'gfa-chat-volver';
    volver.setAttribute('aria-label', 'Back to messages');
    volver.addEventListener('click', function () { cerrarConversacion(); });
    var chatNom = el('div', 'gfa-nombre');
    chatNom.id = 'gfa-chat-nombre';
    chatNom.style.flex = '1';

    // El menú de la conversación: vaciar y limpiador automático.
    var menuBtn = el('button', 'gfa-mini', '⋯');
    menuBtn.type = 'button';
    menuBtn.id = 'gfa-chat-menu';
    menuBtn.title = 'Chat options';
    menuBtn.setAttribute('aria-label', 'Chat options');
    menuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      menuConversacion(menuBtn);
    });

    chatCab.appendChild(volver);
    chatCab.appendChild(chatNom);
    /* Traducir los mensajes (gf-traductor.js): el mismo ajuste que el 🌐 del
       chat general. */
    if (global.GFTraductor) {
      var tradBtn = global.GFTraductor.boton(null, 'gfa-mini gfa-trad');
      tradBtn.id = 'gfa-chat-trad';
      chatCab.appendChild(tradBtn);
    }
    chatCab.appendChild(menuBtn);
    chat.appendChild(chatCab);

    var msgs = el('div', 'gfa-chat-msgs');
    msgs.id = 'gfa-chat-msgs';
    chat.appendChild(msgs);

    // El selector de emojis vive ENCIMA de la fila de escribir, dentro de la
    // conversación: así no tapa la lista de mensajes al abrirse.
    var emojis = el('div', 'gfa-emojis oculto');
    emojis.id = 'gfa-emojis';
    chat.appendChild(emojis);

    // A quién se contesta: encima de la fila de escribir (oculta hasta que se elige un mensaje).
    var responde = el('div', 'gfa-responde oculto');
    responde.id = 'gfa-responde';
    responde.appendChild(el('div', 'gfa-responde-txt'));
    var respondeX = el('button', 'gfa-mini', '✕');
    respondeX.type = 'button';
    respondeX.title = 'Cancel reply (Esc)';
    respondeX.setAttribute('aria-label', 'Cancel reply');
    respondeX.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); cancelarRespuestaDM(); });
    responde.appendChild(respondeX);
    chat.appendChild(responde);

    var fila = el('div', 'gfa-chat-fila');

    var botonEmoji = el('button', 'gfa-mini', '😀');
    botonEmoji.type = 'button';
    botonEmoji.id = 'gfa-emoji-btn';
    botonEmoji.title = 'Emojis';
    botonEmoji.setAttribute('aria-label', 'Emojis');
    botonEmoji.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      alternarEmojis();
    });
    fila.appendChild(botonEmoji);

    var entrada = el('input');
    entrada.id = 'gfa-chat-input';
    entrada.type = 'text';
    entrada.placeholder = 'Write a private message...';
    entrada.autocomplete = 'off';
    entrada.maxLength = 300;
    entrada.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); enviarPrivado(); }
      // Esc deja de contestar (sin cerrar nada más).
      else if (e.key === 'Escape' && respondeA) { e.preventDefault(); cancelarRespuestaDM(); }
    });
    entrada.addEventListener('keyup', function (e) { e.stopPropagation(); });
    var enviar = el('button', 'gfa-btn', 'Send');
    enviar.type = 'button';
    enviar.id = 'gfa-chat-enviar';
    enviar.addEventListener('click', enviarPrivado);
    fila.appendChild(entrada);
    fila.appendChild(enviar);
    chat.appendChild(fila);

    caja.appendChild(chat);
    panel.appendChild(caja);

    // Tocar el fondo cierra. Dentro de la caja, no.
    panel.addEventListener('pointerdown', function (e) {
      if (e.target === panel) cerrarPanel();
    });

    doc.body.appendChild(panel);

    nodos = {
      panel: panel, caja: caja, tabs: tabs, lista: lista,
      buscar: buscar, campo: campo,
      chat: chat, chatNom: chatNom, msgs: msgs, entrada: entrada,
      emojis: emojis, responde: responde
    };

    // ESC cierra, esté donde esté el foco.
    doc.addEventListener('keydown', function (e) {
      if (!abierto) return;
      if (e.key === 'Escape') { e.stopPropagation(); cerrarPanel(); }
    });

    listo = true;
  }

  // ── El botón redondo ──────────────────────────────────────────────────────

  function botonRedondo() {
    return doc.getElementById('friends-btn');
  }

  /**
   * Engancha el botón. Se llama en cada `montar`, o sea en cada entrada a una
   * escena, y por eso REEMPLAZA el manejador en vez de sumar otro: el botón es
   * DOM de la página y sobrevive al cambio de escena, así que un
   * addEventListener suelto se acumularía y un solo clic abriría y cerraría el
   * panel en el mismo golpe.
   */
  function engancharBoton() {
    var b = botonRedondo();
    if (!b) return;
    if (b._gfaClic) b.removeEventListener('click', b._gfaClic);
    b._gfaClic = function (e) {
      if (e && e.stopPropagation) e.stopPropagation();
      alternar();
    };
    b.addEventListener('click', b._gfaClic);

    if (!b.querySelector('.gfa-chapa')) {
      var chapa = el('span', 'gfa-chapa', '0');
      chapa.id = 'gfa-chapa';
      b.appendChild(chapa);
    }
    pintarChapa();
  }

  /** Lo pendiente de gremios y grupos (invitaciones, solicitudes, chats sin leer). */
  function pendientesEquipo() {
    try { return (global.GFGremios && global.GFGremios.pendientes()) || 0; } catch (e) { return 0; }
  }

  /** El número rojo del botón: solicitudes + privados sin leer (+ gremios y grupos). */
  function pintarChapa() {
    var chapa = doc.getElementById('gfa-chapa');
    if (!chapa) return;
    var n = (estado.entrantes ? estado.entrantes.length : 0) + (estado.noLeidos || 0) + pendientesEquipo();
    chapa.textContent = n > 99 ? '99+' : String(n);
    chapa.classList.toggle('ver', n > 0);
  }

  // ── Socket ────────────────────────────────────────────────────────────────

  /**
   * Se engancha al socket vivo. Se comprueba CUÁL es, no una bandera: una
   * reconexión sustituye `window.globalSocket`, y sin esto el módulo se
   * quedaría escuchando a un socket muerto — el panel no volvería a enterarse
   * de una solicitud ni de un mensaje en toda la partida.
   */
  function enlazar() {
    var s = global.globalSocket || (escena && escena.socket) || null;
    if (!s) return false;
    if (socket === s) return true;

    /* Los del socket ANTERIOR se sueltan. Una reconexión sustituye
       `window.globalSocket`, y sin esto los manejadores del viejo se quedaban
       puestos: el socket muerto no se puede recoger mientras alguien cierre
       sobre él, y se van sumando uno por reconexión. */
    if (socket && oyentesPuestos.length) {
      oyentesPuestos.forEach(function (par) {
        try { socket.off(par[0], par[1]); } catch (e) {}
      });
    }
    oyentesPuestos.length = 0;

    socket = s;
    log('enganchado al socket', s.id || '(sin id)');

    /* Se apunta lo que se engancha. `s` sigue siendo el socket de verdad: los
       manejadores tienen que ver su `id` y su `connected` VIVOS, no una copia
       congelada del momento del enganche. */
    var poner = function (evento, fn) {
      s.on(evento, fn);
      oyentesPuestos.push([evento, fn]);
    };

    poner('friends:state', function (d) {
      if (!d || !d.ok) return;
      estado = {
        yo: d.yo || null,
        amigos: d.amigos || [],
        entrantes: d.entrantes || [],
        salientes: d.salientes || [],
        noLeidos: d.noLeidos || 0
      };
      if (typeof d.limpiezaDM === 'number') limpiezaDM = d.limpiezaDM;
      pintarChapa();
      if (abierto) pintar();
    });

    poner('friends:online', function (d) {
      if (!d || !d.ok) return;
      enLinea = { canal: d.canal, jugadores: d.jugadores || [] };
      if (abierto && pestana === 'online') pintar();
    });

    /* "IR CON EL": el servidor dice donde esta (mundo y punto) y GFViaje
       (gf-lands.js) hace el viaje. Si ya estamos en la misma escena, solo se
       mueve al jugador. */
    poner('friends:ir', function (d) {
      if (!d) return;
      var n = desescapar(d.nombre || d.playerName || 'That player');
      if (!d.ok) {
        /* (2026-10-20) EL VIAJE CUESTA BRONCE, según la distancia: el servidor
           dice el precio y aquí se pregunta; si se acepta, se vuelve a pedir
           pagando. */
        if (d.motivo === 'precio') {
          var precio = Math.floor(Number(d.precio) || 0), saldo = Math.floor(Number(d.saldo) || 0);
          if (saldo < precio) {
            aviso('Travelling to ' + n + ' costs ' + precio.toLocaleString('en-US') + ' Bronze. All your coins are worth ' + saldo.toLocaleString('en-US') + ' Bronze.', 'error');
            return;
          }
          // (2026-11-02) Si no llega el bronce, el servidor cambia lo justo de plata u oro.
          var conCambio = Number.isFinite(Number(d.bronce)) && Number(d.bronce) < precio;
          // (2026-11-29) A un compañero de un grupo de pago, a mitad de precio: se dice cuánto se ahorra.
          var rebaja = Math.floor(Number(d.rebajaGrupo) || 0);
          var irPagando = function () {
            if (enlazar()) socket.emit('friends:ir', { playerName: d.playerName, pagar: true, precio: precio });
          };
          /* La confirmación propia y no confirm(): en el móvil confirm() congela el
             juego (y el socket) hasta que se conteste. */
          confirmar('Travel to ' + n + ' for ' + precio.toLocaleString('en-US') + ' Bronze?\n(The farther away, the more it costs.)' +
                    (rebaja > 0 ? '\n👥 Paid group discount: −' + rebaja.toLocaleString('en-US') + ' Bronze.' : '') +
                    (conCambio ? '\nYou do not have enough Bronze: the exact value will be exchanged from your Silver or Gold, and the change comes back in Bronze.' : ''),
                    irPagando, 'Travel · ' + precio.toLocaleString('en-US'), 'ok');
          return;
        }
        var porque = {
          no_conectado: n + ' is not online right now.',
          otro_canal:   n + ' is playing in channel ' + d.canal + '. Switch to that channel to join them.',
          ocupado:      d.zona === 'battle' ? n + ' is in a battle right now.'
                                            : n + ' is on the move. Try again in a moment.',
          sin_bronce:   'Not enough coins to travel (' + Math.floor(Number(d.precio) || 0).toLocaleString('en-US') + ' Bronze needed).',
          isla_sin_vip: n + ' is on an island that is closed: its owner has no VIP.',
          // (2026-11-23) Muerto no se viaja; y los siete del este piden VIP (el de quien viaja).
          fantasma:     '👻 You are a ghost — revive to travel to other players.',
          reino_sin_vip: '👑 ' + n + ' is in the eastern kingdoms, which are for VIP players. Get VIP from Rosalind the VIP Merchant in Farmer Joe\'s house.',
          // (2026-10-22) Los mapas tienen nivel mínimo (gf-niveles-mapas.js); el viaje no se cobra.
          nivel:        '🔒 ' + n + ' is in a place that opens at level ' + Math.floor(Number(d.nivelMinimo) || 0) +
                        ' — you are level ' + Math.floor(Number(d.nivel) || 0) + '.'
        };
        aviso(porque[d.motivo] || 'Could not find ' + n + '.', 'error');
        return;
      }
      if (d.stats && global.GFBronce) global.GFBronce.adoptarStats(d.stats);
      if (d.stats && global.playerStats) { ['oro', 'plata', 'bronce'].forEach(function (k) { if (Number.isFinite(Number(d.stats[k]))) global.playerStats[k] = Number(d.stats[k]); }); }
      var V = global.GFViaje;
      var mundo = V && V.MUNDO_DE_ZONA[d.zona];
      if (!mundo) { aviso('You cannot travel there.', 'error'); return; }
      cerrarPanel();
      aviso('Travelling to ' + n + '…', 'info');
      if (!V.viajar({ mundo: mundo, x: d.x, y: d.y,
                      islaDe: d.islaDe, islaDeNombre: desescapar(d.islaDeNombre || '') })) {
        aviso('You cannot travel right now.', 'error');
      }
    });

    poner('friends:search', function (d) {
      if (!d || !d.ok) return;
      buscados = d.jugadores || [];
      if (abierto) pintar();
    });

    poner('friends:request:new', function (d) {
      var n = (d && d.de && d.de.username) || 'Someone';
      aviso(desescapar(n) + ' sent you a friend request', 'info');
      pedirEstado();
    });

    poner('friends:accepted', function (d) {
      var n = (d && d.por && d.por.username) || 'Someone';
      aviso(desescapar(n) + ' is now your friend', 'success');
      pedirEstado();
    });

    poner('friends:removed', function () { pedirEstado(); });

    poner('friends:presence', function (d) {
      if (!d || !d.playerName) return;
      for (var i = 0; i < estado.amigos.length; i++) {
        if (estado.amigos[i].playerName === d.playerName) {
          estado.amigos[i].online = !!d.online;
          estado.amigos[i].canal  = d.canal || null;
          break;
        }
      }
      if (abierto && pestana === 'friends') pintar();
    });

    poner('friends:unread', function (d) {
      estado.noLeidos = (d && d.noLeidos) || 0;
      pintarChapa();
    });

    poner('friends:inbox', function (d) {
      if (!d || !d.ok) return;
      bandeja = d.conversaciones || [];
      if (abierto && pestana === 'messages' && !chatCon) pintar();
    });

    poner('friends:dm:history', function (d) {
      if (!d || !d.ok) return;
      if (d.con !== chatCon) return;         // llegó tarde: es de otra conversación
      chatFicha = d.ficha || chatFicha;
      conversacion = d.mensajes || [];
      pintarConversacion();
    });

    /* UN PRIVADO QUE LLEGA. Si la conversación está abierta, se añade; si no,
       se avisa y sube el contador. El aviso sale SIEMPRE, aunque el panel esté
       cerrado: es lo que hace que un mensaje llegue de verdad y no se quede
       esperando a que a alguien se le ocurra abrir la pestaña. */
    poner('friends:dm', function (m) {
      if (!m) return;
      if (chatCon && m.de === chatCon && abierto) {
        apilar(m);
        anadirBurbuja(m);
        marcarLeido();
        return;
      }
      estado.noLeidos = (estado.noLeidos || 0) + 1;
      pintarChapa();
      aviso('✉ ' + desescapar(m.deNombre || 'A friend') + ': ' + desescapar(m.texto), 'info');
      if (abierto && pestana === 'messages') pedirBandeja();
    });

    poner('friends:dm:sent', function (m) {
      if (!m) return;
      if (chatCon && m.para === chatCon && abierto) {
        // Ya lo pintamos en optimista al enviarlo; solo se refresca si no está.
        for (var j = 0; j < conversacion.length; j++) if (conversacion[j].id === m.id) return;
        for (var i = 0; i < conversacion.length; i++) {
          if (conversacion[i]._pendiente && conversacion[i].texto === desescapar(m.texto)) {
            /* El eco del servidor sustituye la copia optimista. Se cambia SOLO
               esa burbuja --ahora ya tiene id, así que le salen los botones de
               reaccionar y editar-- y no la conversación entera. */
            var pendiente = conversacion[i];
            conversacion[i] = m;
            if (pendiente._nodo && pendiente._nodo.parentNode) {
              pendiente._nodo.parentNode.replaceChild(burbujaDe(m), pendiente._nodo);
            } else {
              pintarConversacion();
            }
            return;
          }
        }
        apilar(m);
        anadirBurbuja(m);
      }
    });

    poner('friends:dm:reaccion', function (d) {
      if (!d || !d.id) return;
      for (var i = 0; i < conversacion.length; i++) {
        if (conversacion[i].id === d.id) {
          var mr = conversacion[i];
          mr.reacciones = d.reacciones || [];
          // Solo esa burbuja: es lo único que ha cambiado.
          if (abierto && chatCon && mr._nodo && mr._nodo.parentNode) {
            pintarReaccionesDM(mr, mr._nodo);
          }
          return;
        }
      }
    });

    poner('friends:dm:editado', function (d) {
      if (!d || !d.id) return;
      for (var j = 0; j < conversacion.length; j++) {
        if (conversacion[j].id === d.id) {
          var me2 = conversacion[j];
          me2.texto = d.texto;
          me2.editado = true;
          /* Solo el texto y su hora. Rehacer la lista aquí además BORRABA la
             burbuja que el jugador acababa de editar y la volvía a crear, con
             lo que el desplazamiento daba un salto. */
          if (me2._txt) {
            me2._txt.textContent = desescapar(d.texto);
            if (global.GFTraductor) {
              try {
                var yo2 = (estado.yo && estado.yo.playerName) || null;
                global.GFTraductor.traducirEn(me2._txt, desescapar(d.texto),
                  { mio: yo2 ? (me2.de === yo2) : (me2.para === chatCon) });
              } catch (e) {}
            }
            var reloj = me2._nodo && me2._nodo.querySelector('.t');
            if (reloj) reloj.textContent = hora(me2.ts) + ' · edited';
          } else if (abierto && chatCon) {
            pintarConversacion();
          }
          return;
        }
      }
    });

    poner('friends:dm:editError', function (d) {
      var motivos = {
        no_existe:      'That message is no longer there.',
        no_es_tuyo:     'You can only edit your own messages.',
        ya_editado:     'You can only edit a message once.',
        fuera_de_plazo: 'Too late — messages can only be edited for 5 minutes.',
        vacio:          'The message cannot be empty.'
      };
      aviso(motivos[d && d.motivo] || 'The message could not be edited.', 'error');
    });

    poner('friends:dm:cleared', function (d) {
      if (!d) return;
      if (chatCon === d.con) { conversacion = []; pintarConversacion(); }
      aviso('Conversation cleared.', 'success');
      pedirBandeja();
    });

    poner('friends:dm:limpieza', function (d) {
      if (!d || !d.ok) return;
      limpiezaDM = d.horas || 0;
      var textos = { 0: 'Auto-clean turned off.', 24: 'Auto-clean set to 24 hours.',
                     72: 'Auto-clean set to 3 days.', 168: 'Auto-clean set to 1 week.' };
      aviso(textos[limpiezaDM] || 'Auto-clean updated.', 'success');
      if (chatCon && enlazar()) socket.emit('friends:dm:history', { con: chatCon });
    });

    poner('friends:ok', function (d) {
      var q = d && d.que;
      var n = d && d.nombre ? desescapar(d.nombre) : '';
      if (q === 'enviada')   aviso('Friend request sent' + (n ? ' to ' + n : ''), 'success');
      if (q === 'aceptada')  aviso('Friend added' + (n ? ': ' + n : ''), 'success');
      if (q === 'rechazada') aviso('Request removed', 'info');
      if (q === 'eliminada') aviso('Friend removed', 'info');
      pedirEstado();
    });

    poner('friends:error', function (d) {
      var m = d && d.motivo;
      var n = d && d.nombre ? desescapar(d.nombre) : 'that player';
      var textos = {
        sin_sesion:            'You need to be signed in to use friends.',
        no_existe:             'No player named "' + n + '" was found.',
        eres_tu:               'You cannot add yourself.',
        ya_amigos:             n + ' is already your friend.',
        ya_pedida:             'You already sent a request to ' + n + '.',
        lista_llena:           'Your friend list is full.',
        su_lista_llena:        n + "'s friend list is full.",
        demasiadas_pendientes: 'You have too many pending requests.',
        su_bandeja_llena:      n + ' has too many pending requests.',
        sin_solicitud:         'That request is no longer there.',
        no_es_amigo:           'You can only message friends, or someone with a pending request.',
        demasiado_rapido:      'Slow down a moment.',
        color_invalido:        'That colour is not valid.'
      };
      aviso(textos[m] || 'Something went wrong. Try again.', 'error');
    });

    /* EL COMANDO DEL CHAT. El servidor contesta `chatCommand` cuando alguien
       escribe /add_friend en el chat general — pasa cuando el cliente no lo
       interceptó (pestaña sin recargar). Se ejecuta igual. */
    poner('chatCommand', function (d) {
      if (d && d.que === 'add_friend' && d.nombre) pedirAmistad(d.nombre);
    });

    return true;
  }

  function pedirEstado()  { if (enlazar()) socket.emit('friends:state'); }

  /** Pregunta al servidor donde esta, y alli se va (ver 'friends:ir'). */
  function irCon(j) {
    if (!global.GFViaje) { aviso('Travelling is not available here.', 'error'); return; }
    // (2026-11-23) "Muerto no puede teletransportarse a un usuario" (a pie, sí). El
    // servidor lo mira también, antes de decir el precio.
    if (global.GFMuerte && global.GFMuerte.bloquear(escena, 'travel')) return;
    if (!enlazar()) { aviso('Not connected. Try again in a moment.', 'error'); return; }
    socket.emit('friends:ir', { playerName: j.playerName });
  }

  /** A su isla, aunque el no este en ella: se ve lo que ha construido. */
  function visitarIsla(j) {
    var V = global.GFViaje;
    if (!V) { aviso('Travelling is not available here.', 'error'); return; }
    if (global.GFMuerte && global.GFMuerte.bloquear(escena, 'travel')) return;
    var n = desescapar(j.username || j.playerName);
    // (2026-10-20) Una isla sin VIP está cerrada (también para las visitas).
    if (global.GFVip && !j.__vipVisto) {
      global.GFVip.islaAbierta(j.playerName).then(function (abierta) {
        if (!abierta) { aviso(n + "'s island is closed: its owner has no VIP.", 'error'); return; }
        j.__vipVisto = true; visitarIsla(j); j.__vipVisto = false;
      });
      return;
    }
    cerrarPanel();
    aviso('Visiting ' + n + "'s island…", 'info');
    if (!V.viajar({ mundo: 4, islaDe: j.playerName, islaDeNombre: n })) {
      aviso('You cannot travel right now.', 'error');
    }
  }

  function botonIrCon(j) {
    return { icono: '📍', clase: 'ok', titulo: 'Go to where they are',
             al: function () { irCon(j); } };
  }

  function botonVisitarIsla(j) {
    return { icono: '🏝', titulo: 'Visit their island',
             al: function () { visitarIsla(j); } };
  }
  function pedirEnLinea() { if (enlazar()) socket.emit('friends:online'); }
  function pedirBandeja() { if (enlazar()) socket.emit('friends:inbox'); }

  // ── Acciones ──────────────────────────────────────────────────────────────

  function pedirAmistad(nombre) {
    var n = String(nombre || '').trim();
    if (!n) return;
    if (!enlazar()) { aviso('No connection right now.', 'error'); return; }
    socket.emit('friends:request', { nombre: n });
  }

  function aceptar(playerName) { if (enlazar()) socket.emit('friends:accept', { playerName: playerName }); }
  function rechazar(playerName) { if (enlazar()) socket.emit('friends:reject', { playerName: playerName }); }

  function quitar(playerName, nombreVisible) {
    if (!enlazar()) return;
    confirmar('Remove ' + (nombreVisible || 'this player') + ' from your friends?', function () {
      socket.emit('friends:remove', { playerName: playerName });
    });
  }

  /**
   * Confirmación propia. No se usa `confirm()`: en el móvil congela el juego
   * (y con él el socket y las animaciones) hasta que se conteste, y en el PC
   * roba el foco. Además así se ve como el resto del juego.
   */
  function confirmar(texto, alSi, textoBoton, clase) {
    var anterior = doc.getElementById('gfa-confirmar');
    if (anterior) anterior.remove();
    var fondo = el('div');
    fondo.id = 'gfa-confirmar';
    fondo.style.cssText = 'position:fixed;inset:0;background:rgba(0,8,24,0.72);z-index:10030;' +
                          'display:flex;align-items:center;justify-content:center;padding:20px;';
    var caja = el('div');
    caja.style.cssText = 'background:linear-gradient(160deg,#0a1628,#0d2040);border:1.5px solid ' +
                         'rgba(64,160,255,0.35);border-radius:14px;padding:18px;max-width:320px;' +
                         'box-shadow:0 8px 32px rgba(0,60,150,.5);';
    var t = el('div', null, texto);
    // pre-line: los saltos de línea del texto se ven (precios, avisos de dos líneas).
    t.style.cssText = 'color:#dff0ff;font-size:13px;line-height:1.5;margin-bottom:14px;white-space:pre-line;' +
                      'font-family:"Segoe UI",system-ui,sans-serif;';
    var fila = el('div');
    fila.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;';
    var no = el('button', 'gfa-btn', 'Cancel');
    no.type = 'button';
    // `clase`: 'ok' para lo que no es borrar (pagar, aceptar); por defecto, rojo.
    var si = el('button', 'gfa-btn ' + (clase === 'ok' ? 'ok' : 'mal'), textoBoton || 'Remove');
    si.type = 'button';
    var quitarCaja = function () { if (fondo.parentNode) fondo.parentNode.removeChild(fondo); };
    no.addEventListener('click', quitarCaja);
    si.addEventListener('click', function () { quitarCaja(); try { alSi(); } catch (e) {} });
    fila.appendChild(no); fila.appendChild(si);
    caja.appendChild(t); caja.appendChild(fila);
    fondo.appendChild(caja);
    fondo.addEventListener('pointerdown', function (e) { if (e.target === fondo) quitarCaja(); });
    doc.body.appendChild(fondo);
  }

  function lanzarBusqueda() {
    if (!nodos.campo) return;
    var q = nodos.campo.value.trim();
    if (q.length < 2) { aviso('Type at least 2 characters.', 'info'); return; }
    if (!enlazar()) { aviso('No connection right now.', 'error'); return; }
    socket.emit('friends:search', { q: q });
  }

  function limpiarBusqueda() {
    buscados = null;
    if (nodos.campo) nodos.campo.value = '';
    pintar();
  }

  // ── Conversaciones privadas ───────────────────────────────────────────────

  function abrirChatCon(playerName, nombreVisible) {
    if (!playerName) return;
    terminarLecturaPendiente(true);
    leidoUltimo = 0;
    construir();
    cancelarRespuestaDM();
    chatCon = playerName;
    chatFicha = { playerName: playerName, username: nombreVisible || playerName };
    conversacion = [];
    pestana = 'messages';
    abrirPanel();
    if (enlazar()) socket.emit('friends:dm:history', { con: playerName });
    pintar();
    // El foco en el campo solo en PC: en el móvil abriría el teclado de golpe
    // y taparía la conversación que se acaba de abrir.
    if (!esMovil() && nodos.entrada) { try { nodos.entrada.focus(); } catch (e) {} }
  }

  function cerrarConversacion() {
    terminarLecturaPendiente(true);
    cerrarPaletaReaccion();
    cerrarMenuConversacion();
    alternarEmojis(false);
    cancelarRespuestaDM();
    chatCon = null;
    chatFicha = null;
    conversacion = [];
    pedirBandeja();
    pintar();
  }

  function enviarPrivado() {
    if (!chatCon || !nodos.entrada) return;
    var texto = nodos.entrada.value.trim();
    if (!texto) return;
    if (!enlazar()) { aviso('No connection right now.', 'error'); return; }

    var cita = respondeA && respondeA.id ? respondeA : null;
    socket.emit('friends:dm', cita ? { para: chatCon, texto: texto, re: cita.id } : { para: chatCon, texto: texto });

    /* Se pinta YA, sin esperar al servidor. El eco (`friends:dm:sent`) sustituye
       esta copia cuando llega; si no llegara, la marca `_pendiente` deja claro
       que aún no está confirmado en vez de fingir que sí. */
    apilar({
      id: null, _pendiente: true,
      de: (estado.yo && estado.yo.playerName) || '',
      para: chatCon,
      deNombre: (estado.yo && estado.yo.username) || 'You',
      texto: texto, ts: new Date().toISOString(),
      re: cita ? { id: cita.id, de: cita.de, deNombre: cita.deNombre, texto: cita.texto } : null
    });
    cancelarRespuestaDM();
    nodos.entrada.value = '';
    alternarEmojis(false);
    pintarConversacion();
  }

  // ── Responder a un privado ────────────────────────────────────────────────

  function recortarCita(t, n) {
    var pts = Array.from(String(t == null ? '' : t).replace(/\s+/g, ' ').trim());
    return pts.length > n ? pts.slice(0, n).join('') + '…' : pts.join('');
  }

  function nombreDeCita(de, deNombre) {
    var yo = estado.yo && estado.yo.playerName;
    if (yo && de === yo) return 'You';
    return desescapar(deNombre || (chatFicha && chatFicha.username) || '---');
  }

  function responderDM(m) {
    if (!m || !m.id || m._pendiente || !nodos.responde) return;
    respondeA = m;
    var txt = nodos.responde.firstChild;
    txt.textContent = '';
    txt.appendChild(doc.createTextNode('↩'));
    txt.appendChild(el('b', null, nombreDeCita(m.de, m.deNombre)));
    txt.appendChild(doc.createTextNode(recortarCita(desescapar(m.texto), 90)));
    nodos.responde.classList.remove('oculto');
    if (nodos.entrada) { try { nodos.entrada.focus(); } catch (e) {} }
    if (nodos.msgs) nodos.msgs.scrollTop = nodos.msgs.scrollHeight;
  }

  function cancelarRespuestaDM() {
    respondeA = null;
    if (nodos && nodos.responde) nodos.responde.classList.add('oculto');
  }

  /** Lleva al privado citado, si sigue en la conversación abierta. */
  function irAPrivado(id) {
    for (var i = 0; i < conversacion.length; i++) {
      var m = conversacion[i];
      if (m.id !== id || !m._nodo || !m._nodo.parentNode) continue;
      try { m._nodo.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { try { m._nodo.scrollIntoView(); } catch (x) {} }
      m._nodo.classList.remove('destello');
      void m._nodo.offsetWidth;
      m._nodo.classList.add('destello');
      (function (nodo) { setTimeout(function () { nodo.classList.remove('destello'); }, 1400); })(m._nodo);
      return;
    }
    aviso('That message is no longer in this conversation.', 'info');
  }

  /* Deslizar la burbuja a la derecha (dedo o lápiz) o doble clic (ratón): responder. Con el
     ratón no se arrastra: arrastrar en el PC es seleccionar texto. */
  function hacerDeslizable(b, alResponder) {
    var x0 = 0, y0 = 0, id = null, activo = false, dx = 0;
    var soltar = function () {
      id = null; activo = false;
      b.classList.remove('desliza', 'listo');
      b.style.transform = '';
    };
    b.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse') return;
      if (e.target && e.target.closest && e.target.closest('button, input, .gfa-msg-acc, .gfa-editar')) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; activo = false; dx = 0;
    });
    b.addEventListener('pointermove', function (e) {
      if (id === null || e.pointerId !== id) return;
      var mx = e.clientX - x0, my = e.clientY - y0;
      if (!activo) {
        if (Math.abs(my) > 12 && Math.abs(my) >= Math.abs(mx)) { id = null; return; }
        if (mx < 10 || mx < Math.abs(my) * 1.4) return;
        activo = true;
        b.classList.add('desliza');
        try { b.setPointerCapture(id); } catch (x) {}
      }
      dx = Math.max(0, Math.min(DESLIZAR_TOPE, mx));
      b.style.transform = 'translateX(' + dx + 'px)';
      b.classList.toggle('listo', dx >= DESLIZAR_UMBRAL);
    });
    b.addEventListener('pointerup', function (e) {
      if (id === null || e.pointerId !== id) return;
      var hecho = activo && dx >= DESLIZAR_UMBRAL;
      soltar();
      if (hecho) {
        try { if (global.navigator && global.navigator.vibrate) global.navigator.vibrate(12); } catch (x) {}
        alResponder();
      }
    });
    b.addEventListener('pointercancel', function (e) { if (id !== null && e.pointerId === id) soltar(); });
    b.addEventListener('dblclick', function (e) {
      if (e.target && e.target.closest && e.target.closest('button, input, .gfa-msg-acc, .gfa-editar, .gfa-cita')) return;
      try { var sel = global.getSelection && global.getSelection(); if (sel && sel.removeAllRanges) sel.removeAllRanges(); } catch (x) {}
      alResponder();
    });
  }

  function esMovil() {
    try { return global.matchMedia && global.matchMedia('(max-width:560px)').matches; }
    catch (e) { return false; }
  }

  // ── LOS PRIVADOS: EMOJIS, REACCIONES, EDITAR, VACIAR Y LIMPIADOR ──────────
  //
  // Aquí SÍ se puede editar, al revés que en el chat general. No es un
  // capricho: un mensaje público que cambia después de que lo haya leído medio
  // canal no es de fiar; en una conversación de dos, arreglar una errata no
  // engaña a nadie — y queda marcado como "(edited)".

  var EMOJIS_REAC = ['👍', '❤️', '😂', '😮', '😢', '🔥'];
  var DM_EDICION_PLAZO_MS = 5 * 60 * 1000;   // el mismo plazo que el servidor

  /**
   * Las categorías del selector: LAS MISMAS que el chat general, y ya
   * filtradas a lo que este equipo sabe dibujar.
   *
   * Lo segundo importa tanto como lo primero: la lista tiene emojis de Unicode
   * 13 y 14 que la fuente de Windows 10 no trae, y sin filtrar salen como un
   * cuadrado vacío. gf-chat-social los detecta dibujándolos en un lienzo.
   */
  function categoriasEmoji() {
    var G = global.GFChatSocial;
    if (G && G.categoriasEmojiUsables) return G.categoriasEmojiUsables();
    if (G && G.CATEGORIAS_EMOJI) return G.CATEGORIAS_EMOJI;
    // Respaldo mínimo por si el otro módulo no está cargado.
    return [{ nombre: 'Emojis', lista: EMOJIS_REAC.concat(['🙂', '😉', '🙏', '👋', '✅']) }];
  }

  /** La pila de fuentes de emoji, la misma que usa el chat general. */
  function fuenteEmoji() {
    var G = global.GFChatSocial;
    return (G && G.FUENTE_EMOJI) ||
           '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  }

  /** Mete el emoji donde esté el cursor del campo del privado. */
  function meterEmoji(emoji) {
    var campo = nodos.entrada;
    if (!campo) return;
    var max = 300;
    var ini = (typeof campo.selectionStart === 'number') ? campo.selectionStart : campo.value.length;
    var fin = (typeof campo.selectionEnd === 'number') ? campo.selectionEnd : campo.value.length;
    var nuevo = campo.value.slice(0, ini) + emoji + campo.value.slice(fin);
    if (nuevo.length > max) { aviso('Message is too long.', 'info'); return; }
    campo.value = nuevo;
    var pos = ini + emoji.length;
    try { campo.focus(); campo.setSelectionRange(pos, pos); } catch (e) {}
  }

  /**
   * El selector de emojis del privado.
   *
   * Se construye UNA vez y se enseña y esconde. En el móvil, al abrirlo se baja
   * el teclado: con los dos a la vez no queda sitio para ver la conversación,
   * que es justo lo que se estaba mirando.
   */
  function alternarEmojis(forzar) {
    var panel = nodos.emojis;
    if (!panel) return;
    var abierto = (typeof forzar === 'boolean') ? forzar : panel.classList.contains('oculto');
    panel.classList.toggle('oculto', !abierto);
    if (!abierto) return;

    if (!panel.dataset.gfaListo) {
      panel.dataset.gfaListo = '1';
      categoriasEmoji().forEach(function (cat) {
        panel.appendChild(el('div', 'gfa-emoji-cat', cat.nombre));
        var rejilla = el('div', 'gfa-emoji-grid');
        cat.lista.forEach(function (emoji) {
          var b = el('button', null, emoji);
          b.type = 'button';
          b.title = emoji;
          // pointerdown + preventDefault: el campo NO pierde el foco, así que
          // el cursor se queda donde estaba y en el móvil no se cierra nada.
          b.addEventListener('pointerdown', function (e) {
            e.preventDefault(); e.stopPropagation();
            meterEmoji(emoji);
          });
          rejilla.appendChild(b);
        });
        panel.appendChild(rejilla);
      });
    }
    try { if (esMovil()) nodos.entrada.blur(); } catch (e) {}
    panel.scrollTop = 0;
  }

  /** La paleta de seis reacciones, junto al mensaje que la abrió. */
  function paletaReaccion(idMensaje, anclaje) {
    cerrarPaletaReaccion();
    var p = el('div', 'gfa-paleta');
    p.id = 'gfa-paleta-reac';
    EMOJIS_REAC.forEach(function (e) {
      var b = el('button', null, e);
      b.type = 'button';
      b.title = 'React with ' + e;
      b.addEventListener('click', function (ev) {
        ev.stopPropagation();
        if (enlazar()) socket.emit('friends:dm:react', { id: idMensaje, emoji: e });
        cerrarPaletaReaccion();
      });
      p.appendChild(b);
    });
    doc.body.appendChild(p);

    var r = anclaje.getBoundingClientRect();
    var pr = p.getBoundingClientRect();
    var x = Math.max(6, Math.min(r.left, global.innerWidth - pr.width - 6));
    var y = r.top - pr.height - 6;
    if (y < 6) y = Math.min(r.bottom + 6, global.innerHeight - pr.height - 6);
    p.style.left = x + 'px';
    p.style.top = y + 'px';

    setTimeout(function () { if (doc.getElementById('gfa-paleta-reac') === p) doc.addEventListener('pointerdown', cerrarPaletaSiFuera, true); }, 0);
  }

  function cerrarPaletaSiFuera(e) {
    var p = doc.getElementById('gfa-paleta-reac');
    if (p && !p.contains(e.target)) cerrarPaletaReaccion();
  }

  function cerrarPaletaReaccion() {
    var p = doc.getElementById('gfa-paleta-reac');
    if (p && p.parentNode) p.parentNode.removeChild(p);
    doc.removeEventListener('pointerdown', cerrarPaletaSiFuera, true);
  }

  /** ¿Este privado es mío y todavía se puede editar? */
  function puedoEditarDM(m) {
    if (!m || !m.id || m._pendiente || m.editado) return false;
    var yo = estado.yo && estado.yo.playerName;
    if (!yo || m.de !== yo) return false;
    var t = Date.parse(m.ts);
    if (!isFinite(t)) return false;
    return (Date.now() - t) < DM_EDICION_PLAZO_MS;
  }

  /** Cambia el texto de la burbuja por un campo, y lo manda al aceptar. */
  function editarDM(m, burbuja, textoEl) {
    if (burbuja.querySelector('.gfa-editar')) return;
    var campo = doc.createElement('input');
    campo.type = 'text';
    campo.className = 'gfa-editar';
    campo.maxLength = 300;
    campo.value = desescapar(m.texto);

    textoEl.style.display = 'none';
    burbuja.insertBefore(campo, textoEl);

    var cerrar = function () {
      if (campo.parentNode) campo.parentNode.removeChild(campo);
      textoEl.style.display = '';
    };
    var guardar = function () {
      var t = campo.value.trim();
      cerrar();
      if (!t || t === desescapar(m.texto)) return;
      if (!enlazar()) { aviso('No connection right now.', 'error'); return; }
      socket.emit('friends:dm:edit', { id: m.id, texto: t });
    };

    // stopPropagation en todas: el juego escucha las teclas en el documento y
    // sin esto escribir la edición haría andar al personaje.
    campo.addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter')  { e.preventDefault(); guardar(); }
      if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
    });
    campo.addEventListener('keyup', function (e) { e.stopPropagation(); });
    campo.addEventListener('blur', cerrar);
    try { campo.focus(); campo.select(); } catch (e) {}
  }

  /** Los emojis con su cuenta, debajo de la burbuja. */
  function pintarReaccionesDM(m, burbuja) {
    /* La fila anterior se guarda en el propio mensaje (`m._reacs`) en vez de
       buscarla por atributo: el `querySelector` recorria toda la conversacion
       y esto se llama por cada reaccion que llega. Se comprueba que siga
       colgada, porque `pintarConversacion` vacia la caja de golpe. */
    var vieja = m._reacs;
    if (vieja && vieja.parentNode) vieja.parentNode.removeChild(vieja);
    m._reacs = null;
    var lista = m.reacciones || [];
    if (!lista.length) return;

    var fila = el('div', 'gfa-reacs');
    fila.setAttribute('data-reac', m.id);
    var yo = estado.yo && estado.yo.playerName;
    lista.forEach(function (r) {
      var mia = yo && (r.quienes || []).indexOf(yo) >= 0;
      var chip = el('button', 'gfa-reac' + (mia ? ' mia' : ''));
      chip.type = 'button';
      chip.appendChild(doc.createTextNode(r.emoji));
      chip.appendChild(el('span', null, String((r.quienes || []).length)));
      chip.addEventListener('click', function (e) {
        e.stopPropagation();
        if (enlazar()) socket.emit('friends:dm:react', { id: m.id, emoji: r.emoji });
      });
      fila.appendChild(chip);
    });
    // Del lado de su burbuja, para que se lea de quién es el mensaje.
    fila.style.alignSelf = burbuja.classList.contains('mia') ? 'flex-end' : 'flex-start';
    burbuja.parentNode.insertBefore(fila, burbuja.nextSibling);
    m._reacs = fila;
  }

  /**
   * El menú de la conversación: vaciar y limpiador automático.
   *
   * "Vaciar" borra SOLO DE TU LADO. Un privado es de dos, y quitarle a la otra
   * persona su copia no es asunto tuyo — además sería un regalo para quien
   * quiera decir algo y hacerlo desaparecer del historial ajeno.
   */
  function menuConversacion(anclaje) {
    cerrarMenuConversacion();
    var m = el('div', 'gfa-menu-conv');
    m.id = 'gfa-menu-conv';

    var cabecera = el('div', 'gfa-menu-tit', 'This conversation');
    m.appendChild(cabecera);

    var vaciar = el('button', 'gfa-menu-item mal');
    vaciar.type = 'button';
    vaciar.appendChild(el('span', null, '🗑'));
    vaciar.appendChild(el('span', null, 'Clear chat (only for me)'));
    vaciar.addEventListener('click', function (e) {
      e.stopPropagation();
      cerrarMenuConversacion();
      confirmar('Clear this conversation? It will disappear for you — the other player keeps their copy.',
        function () {
          if (enlazar()) socket.emit('friends:dm:clear', { con: chatCon });
        }, 'Clear');
    });
    m.appendChild(vaciar);

    m.appendChild(el('div', 'gfa-menu-tit', 'Auto-clean my messages'));
    [[0, 'Off'], [24, 'After 24 hours'], [72, 'After 3 days'], [168, 'After 1 week']]
      .forEach(function (op) {
        var b = el('button', 'gfa-menu-item' + (limpiezaDM === op[0] ? ' on' : ''));
        b.type = 'button';
        b.appendChild(el('span', null, limpiezaDM === op[0] ? '●' : '○'));
        b.appendChild(el('span', null, op[1]));
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          cerrarMenuConversacion();
          if (!enlazar()) { aviso('No connection right now.', 'error'); return; }
          socket.emit('friends:dm:limpieza', { horas: op[0] });
        });
        m.appendChild(b);
      });

    var pie = el('div', 'gfa-menu-pie',
      'Auto-clean only hides them for you. Your friend keeps their own copy.');
    m.appendChild(pie);

    doc.body.appendChild(m);
    var r = anclaje.getBoundingClientRect();
    var mr = m.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(r.left, global.innerWidth - mr.width - 8)) + 'px';
    m.style.top = Math.max(8, Math.min(r.bottom + 6, global.innerHeight - mr.height - 8)) + 'px';

    setTimeout(function () {
      if (doc.getElementById('gfa-menu-conv') !== m) return;
      doc.addEventListener('pointerdown', cerrarMenuConvSiFuera, true);
    }, 0);
  }

  function cerrarMenuConvSiFuera(e) {
    var m = doc.getElementById('gfa-menu-conv');
    if (m && !m.contains(e.target)) cerrarMenuConversacion();
  }

  function cerrarMenuConversacion() {
    var m = doc.getElementById('gfa-menu-conv');
    if (m && m.parentNode) m.parentNode.removeChild(m);
    doc.removeEventListener('pointerdown', cerrarMenuConvSiFuera, true);
  }

  // ── Pintado ───────────────────────────────────────────────────────────────

  /** Una fila de jugador con sus botones. */
  function filaJugador(j, opciones) {
    opciones = opciones || {};
    var f = el('div', 'gfa-fila' + (opciones.nuevo ? ' nuevo' : ''));

    var punto = el('span', 'gfa-punto' + (j.online ? ' on' : ''));
    punto.title = j.online ? 'Online' : 'Offline';
    f.appendChild(punto);

    var datos = el('div', 'gfa-datos');
    var nom = el('div', 'gfa-nombre', desescapar(j.username || j.playerName));
    var col = colorSeguro(j.nameColor);
    if (col) nom.style.color = col;
    datos.appendChild(nom);

    var partes = ['Lv. ' + (j.nivel || 0)];
    if (j.online && j.canal) partes.push('Channel ' + j.canal);
    else if (j.online) partes.push('Online');
    else partes.push('Offline');
    if (j.zona === 'shop') partes.push('in the shop');
    if (j.zona === 'mine') partes.push('in the mine');
    if (j.zona === 'wild') partes.push('in the wild lands');
    if (j.zona === 'cemetery') partes.push('in the cemetery');
    if (j.zona === 'desert') partes.push('in the desert');
    if (j.zona === 'tundra') partes.push('in the tundra');
    if (j.zona === 'glacier') partes.push('on the glacier');
    if (j.zona === 'caverns') partes.push('in the caverns');
    if (j.zona === 'meadow') partes.push('in the meadow');
    // (2026-11-21) Los siete del este (server2.js zonaDeSala).
    if (j.zona === 'harbor') partes.push('at Saltwind Harbor');
    if (j.zona === 'bog') partes.push('in the bog');
    if (j.zona === 'ruins') partes.push('in the ruins of Aldor');
    if (j.zona === 'highlands') partes.push('in the highlands');
    if (j.zona === 'jungle') partes.push('in the jungle');
    if (j.zona === 'caldera') partes.push('in the caldera');
    if (j.zona === 'hollow') partes.push('in Glowcap Hollow');
    if (j.zona === 'battle') partes.push('in a battle');
    if (j.zona === 'island') {
      partes.push(!j.islaDe || j.islaDe === j.playerName ? 'on their island'
        : 'on ' + desescapar(j.islaDeNombre || j.islaDe) + "'s island");
    }
    if (opciones.sub) partes.push(opciones.sub);
    datos.appendChild(el('div', 'gfa-sub', partes.join(' · ')));
    f.appendChild(datos);

    var acc = el('div', 'gfa-acciones');
    (opciones.botones || []).forEach(function (b) {
      var n = el('button', 'gfa-mini' + (b.clase ? ' ' + b.clase : ''), b.icono);
      n.type = 'button';
      n.title = b.titulo || '';
      n.setAttribute('aria-label', b.titulo || b.icono);
      // El botón va como argumento: un menú (⋯) se abre a su lado.
      n.addEventListener('click', function (e) { e.stopPropagation(); b.al(n); });
      acc.appendChild(n);
    });
    f.appendChild(acc);
    return f;
  }

  function vacio(texto) {
    var v = el('div', 'gfa-vacio');
    String(texto).split('\n').forEach(function (linea, i) {
      if (i) v.appendChild(doc.createElement('br'));
      v.appendChild(doc.createTextNode(linea));
    });
    return v;
  }

  function pintarPestanas() {
    if (!listo) return;
    var pips = { requests: estado.entrantes.length, messages: estado.noLeidos, teams: pendientesEquipo() };
    [].forEach.call(nodos.tabs.children, function (b) {
      var id = b.getAttribute('data-tab');
      b.classList.toggle('on', id === pestana);
      var pip = b.querySelector('.gfa-pip');
      if (!pip) return;
      var n = pips[id] || 0;
      pip.textContent = n > 99 ? '99+' : String(n);
      pip.style.display = n > 0 ? 'flex' : 'none';
    });
  }

  function pintar() {
    if (!listo) return;

    pintarPestanas();

    // Conversación abierta: manda sobre todo lo demás.
    if (pestana === 'messages' && chatCon) {
      nodos.lista.style.display = 'none';
      nodos.buscar.style.display = 'none';
      nodos.chat.style.display = 'flex';
      nodos.chatNom.textContent = desescapar((chatFicha && chatFicha.username) || chatCon);
      var c = colorSeguro(chatFicha && chatFicha.nameColor);
      nodos.chatNom.style.color = c || '';
      pintarConversacion();
      return;
    }

    nodos.chat.style.display = 'none';
    nodos.lista.style.display = 'flex';
    nodos.buscar.style.display = (pestana === 'friends' || pestana === 'online') ? 'flex' : 'none';

    var L = nodos.lista;

    /* (2026-11-29) Gremios y grupos: lo pinta gf-gremios.js, y ANTES de vaciar la
       lista —guarda el foco y el desplazamiento de lo que se estaba escribiendo. */
    if (pestana === 'teams') {
      if (global.GFGremios) { try { global.GFGremios.pintar(L, ui()); } catch (e) { console.warn('[GFAmigos] gremios', e); } }
      return;
    }

    L.textContent = '';

    if (pestana === 'friends')  pintarAmigos(L);
    if (pestana === 'online')   pintarEnLinea(L);
    if (pestana === 'requests') pintarSolicitudes(L);
    if (pestana === 'messages') pintarBandeja(L);
  }

  function pintarAmigos(L) {
    // Si hay una búsqueda hecha, va primero: es lo que el jugador acaba de pedir.
    if (buscados) {
      L.appendChild(el('div', 'gfa-seccion', 'Search results'));
      if (!buscados.length) {
        L.appendChild(vacio('No player found with that name.'));
      } else {
        buscados.forEach(function (j) {
          var botones = [];
          if (j.esAmigo) {
            botones.push({ icono: '✉', titulo: 'Send a private message',
                           al: function () { abrirChatCon(j.playerName, j.username); } });
          } else if (j.pendiente) {
            botones.push({ icono: '⏳', titulo: 'Request already sent', al: function () {
              aviso('Request already sent to ' + desescapar(j.username) + '.', 'info');
            } });
          } else if (j.tePidio) {
            botones.push({ icono: '✓', clase: 'ok', titulo: 'Accept their request',
                           al: function () { aceptar(j.playerName); } });
          } else {
            botones.push({ icono: '+', clase: 'ok', titulo: 'Add friend',
                           al: function () { pedirAmistad(j.username || j.playerName); } });
          }
          L.appendChild(filaJugador(j, { botones: botones }));
        });
      }
      var limpiar = el('button', 'gfa-btn', 'Clear search');
      limpiar.type = 'button';
      limpiar.style.margin = '4px 0 8px';
      limpiar.addEventListener('click', limpiarBusqueda);
      L.appendChild(limpiar);
    }

    L.appendChild(el('div', 'gfa-seccion',
      'My friends (' + estado.amigos.length + ')'));

    if (!estado.amigos.length) {
      L.appendChild(vacio('You have no friends yet.\nSearch for a player above, or check who is\nonline in your channel.'));
      return;
    }

    estado.amigos.forEach(function (a) {
      var botones = [];
      if (a.online) botones.push(botonIrCon(a));
      botones.push(botonVisitarIsla(a));
      botones.push({ icono: '✉', titulo: 'Send a private message',
                     al: function () { abrirChatCon(a.playerName, a.username); } });
      botones.push({ icono: '✕', clase: 'mal', titulo: 'Remove friend',
                     al: function () { quitar(a.playerName, desescapar(a.username)); } });
      L.appendChild(filaJugador(a, { botones: botones }));
    });
  }

  function pintarEnLinea(L) {
    var cab = el('div', 'gfa-seccion',
      enLinea.canal ? ('Online in channel ' + enLinea.canal +
                       ' (' + enLinea.jugadores.length + ')')
                    : 'Online players');
    L.appendChild(cab);

    var refrescar = el('button', 'gfa-btn', '↻ Refresh');
    refrescar.type = 'button';
    refrescar.style.margin = '2px 0 6px';
    refrescar.addEventListener('click', pedirEnLinea);
    L.appendChild(refrescar);

    if (!enLinea.jugadores.length) {
      L.appendChild(vacio('Nobody else is connected in your channel\nright now.'));
      return;
    }

    enLinea.jugadores.forEach(function (j) {
      // Los dos viajes van primero: es para lo que se abre esta pestaña.
      var botones = [botonIrCon(j), botonVisitarIsla(j)];
      if (j.esAmigo) {
        botones.push({ icono: '✉', titulo: 'Send a private message',
                       al: function () { abrirChatCon(j.playerName, j.username); } });
      } else if (j.pendiente) {
        botones.push({ icono: '⏳', titulo: 'Request already sent',
                       al: function () { aviso('Request already sent.', 'info'); } });
      } else if (j.tePidio) {
        botones.push({ icono: '✓', clase: 'ok', titulo: 'Accept their request',
                       al: function () { aceptar(j.playerName); } });
      } else {
        botones.push({ icono: '+', clase: 'ok', titulo: 'Add friend',
                       al: function () { pedirAmistad(j.username || j.playerName); } });
      }
      L.appendChild(filaJugador(j, { botones: botones }));
    });
  }

  function pintarSolicitudes(L) {
    L.appendChild(el('div', 'gfa-seccion',
      'Received (' + estado.entrantes.length + ')'));

    if (!estado.entrantes.length) {
      L.appendChild(vacio('No friend requests right now.'));
    } else {
      estado.entrantes.forEach(function (r) {
        L.appendChild(filaJugador(r, {
          nuevo: true,
          sub: r.desde ? hace(r.desde) : '',
          botones: [
            { icono: '✓', clase: 'ok', titulo: 'Accept',
              al: function () { aceptar(r.playerName); } },
            { icono: '✉', titulo: 'Send a private message',
              /* Se puede escribir SIN aceptar: te llega una solicitud y lo
                 primero que quieres es preguntar quién es. El servidor lo
                 permite porque hay una relación pendiente entre los dos (ver
                 la regla de `friends:dm`). */
              al: function () { abrirChatCon(r.playerName, r.username); } },
            { icono: '✕', clase: 'mal', titulo: 'Delete request',
              al: function () { rechazar(r.playerName); } }
          ]
        }));
      });
    }

    if (estado.salientes.length) {
      L.appendChild(el('div', 'gfa-seccion',
        'Sent (' + estado.salientes.length + ')'));
      estado.salientes.forEach(function (r) {
        L.appendChild(filaJugador(r, {
          sub: r.desde ? hace(r.desde) : '',
          botones: [
            // También se puede escribir a quien le has pedido amistad: sirve
            // para decirle de qué le conoces, que es lo que hace que acepte.
            { icono: '✉', titulo: 'Send a private message',
              al: function () { abrirChatCon(r.playerName, r.username); } },
            { icono: '✕', clase: 'mal', titulo: 'Cancel request',
              al: function () { rechazar(r.playerName); } }
          ]
        }));
      });
    }
  }

  function pintarBandeja(L) {
    L.appendChild(el('div', 'gfa-seccion', 'Conversations'));

    if (!bandeja.length) {
      L.appendChild(vacio('No messages yet.\nOpen a friend and write to them —\nif they are offline it will be waiting\nfor them when they come back.'));
      return;
    }

    bandeja.forEach(function (c) {
      var f = el('div', 'gfa-fila' + (c.noLeidos ? ' nuevo' : ''));
      var punto = el('span', 'gfa-punto' + (c.online ? ' on' : ''));
      f.appendChild(punto);

      var datos = el('div', 'gfa-datos');
      var nom = el('div', 'gfa-nombre', desescapar(c.username || c.playerName));
      var col = colorSeguro(c.nameColor);
      if (col) nom.style.color = col;
      datos.appendChild(nom);
      var texto = (c.mio ? 'You: ' : '') + desescapar(c.ultimo || '');
      datos.appendChild(el('div', 'gfa-sub', texto + ' · ' + hace(c.ts)));
      f.appendChild(datos);

      var acc = el('div', 'gfa-acciones');
      if (c.noLeidos) {
        var pip = el('span', 'gfa-pip', String(c.noLeidos));
        pip.style.cssText = 'background:#ff5470;color:#fff;border-radius:9px;font-size:9px;' +
                            'min-width:18px;height:18px;padding:0 5px;display:flex;' +
                            'align-items:center;justify-content:center;';
        acc.appendChild(pip);
      }
      var abrir = el('button', 'gfa-mini', '✉');
      abrir.type = 'button';
      abrir.title = 'Open conversation';
      abrir.addEventListener('click', function (e) {
        e.stopPropagation();
        abrirChatCon(c.playerName, c.username);
      });
      acc.appendChild(abrir);
      f.appendChild(acc);

      f.addEventListener('click', function () { abrirChatCon(c.playerName, c.username); });
      L.appendChild(f);
    });
  }

  /**
   * LA BURBUJA DE UN MENSAJE, ella sola.
   *
   * Se guarda en el propio mensaje (`m._nodo` y `m._txt`) para que reaccionar,
   * editar o podar puedan ir DIRECTOS a lo que cambia en vez de rehacer la
   * conversación entera. Ver el comentario de `anadirBurbuja`.
   */
  function burbujaDe(m) {
    var yo = (estado.yo && estado.yo.playerName) || null;
    var mio = yo ? (m.de === yo) : (m.para === chatCon);
    var b = el('div', 'gfa-burbuja ' + (mio ? 'mia' : 'suya'));

    // La cita, si contesta a otro mensaje: quién lo dijo y un trozo. Pulsarla lleva a él.
    if (m.re && m.re.id) {
      var cita = el('span', 'gfa-cita');
      cita.appendChild(el('b', null, nombreDeCita(m.re.de, m.re.deNombre)));
      cita.appendChild(doc.createTextNode(recortarCita(desescapar(m.re.texto), 120)));
      cita.title = 'Go to this message';
      cita.setAttribute('role', 'button');
      (function (idCitado) {
        cita.addEventListener('click', function (e) { e.stopPropagation(); irAPrivado(idCitado); });
      })(m.re.id);
      b.appendChild(cita);
    }

    // El texto en su propio nodo: sin él no se puede sustituir al editar.
    var textoEl = el('span', 'gfa-burbuja-txt', m._pendiente ? m.texto : desescapar(m.texto));
    b.appendChild(textoEl);

    var t = el('span', 't',
      hora(m.ts) + (m.editado ? ' · edited' : '') + (m._pendiente ? ' · sending…' : ''));
    b.appendChild(t);

    /* Las acciones del mensaje. Flotan sobre la burbuja y no dentro: metidas
       en el flujo, aparecer al pasar el ratón cambiaría el alto y la
       conversación entera daría un salto. */
    if (m.id && !m._pendiente) {
      var acciones = el('div', 'gfa-msg-acc');

      var resp = el('button', 'gfa-msg-bot', '↩');
      resp.type = 'button';
      resp.title = 'Reply';
      resp.setAttribute('aria-label', 'Reply to this message');
      resp.addEventListener('click', function (e) {
        e.stopPropagation();
        responderDM(m);
      });
      acciones.appendChild(resp);
      hacerDeslizable(b, function () { responderDM(m); });

      var reac = el('button', 'gfa-msg-bot', '☺');
      reac.type = 'button';
      reac.title = 'React';
      reac.addEventListener('click', function (e) {
        e.stopPropagation();
        paletaReaccion(m.id, reac);
      });
      acciones.appendChild(reac);

      if (puedoEditarDM(m)) {
        var lapiz = el('button', 'gfa-msg-bot', '✎');
        lapiz.type = 'button';
        lapiz.title = 'Edit (only once, within 5 minutes)';
        lapiz.addEventListener('click', function (e) {
          e.stopPropagation();
          editarDM(m, b, textoEl);
        });
        acciones.appendChild(lapiz);
      }
      b.appendChild(acciones);
    }

    m._nodo = b;
    m._txt  = textoEl;
    // Su traducción, si el 🌐 está encendido (las mías no).
    if (global.GFTraductor) {
      try { global.GFTraductor.traducirEn(textoEl, desescapar(m.texto), { mio: mio }); } catch (e) {}
    }
    return b;
  }

  /** ¿Está el jugador mirando el final de la conversación? */
  function alFinal(M) {
    return (M.scrollHeight - M.scrollTop - M.clientHeight) < 40;
  }

  /**
   * UN MENSAJE NUEVO AL FINAL, sin tocar los que ya están.
   *
   * POR QUÉ EXISTE: antes cada privado que entraba llamaba a
   * `pintarConversacion`, que vacía la lista y la reconstruye entera. Medido en
   * el banco: 3.8 ms por mensaje con 22 burbujas, 28.3 ms con 122 -- o sea, el
   * coste sube con lo que llevas hablado. Al tope de 200 son unos 46 ms: tres
   * cuadros perdidos por cada mensaje, justo cuando la otra persona escribe
   * seguido y más se nota.
   *
   * Colgar UNA burbuja cuesta lo mismo con dos mensajes que con doscientos.
   *
   * El desplazamiento solo baja si ya estabas abajo: si te habías subido a
   * releer algo, un mensaje nuevo no te tira de la pantalla.
   */
  function anadirBurbuja(m) {
    if (!nodos.msgs) return;
    var M = nodos.msgs;
    /* El cartel de "no messages yet" solo puede estar de PRIMERO y solo. Un
       `querySelector` recorreria las 200 burbujas para no encontrar nada. */
    var v = M.firstElementChild;
    if (v && v.className === 'gfa-vacio') M.removeChild(v);

    var pegado = alFinal(M);
    var b = burbujaDe(m);
    M.appendChild(b);
    if (m.reacciones && m.reacciones.length) pintarReaccionesDM(m, b);
    if (pegado) M.scrollTop = M.scrollHeight;
  }

  /** Quita del DOM la burbuja de un mensaje (y su fila de reacciones). */
  function soltarBurbuja(m) {
    if (!m) return;
    if (m._reacs && m._reacs.parentNode) m._reacs.parentNode.removeChild(m._reacs);
    if (m._nodo && m._nodo.parentNode) m._nodo.parentNode.removeChild(m._nodo);
    m._nodo  = null;
    m._txt   = null;
    m._reacs = null;
  }

  function pintarConversacion() {
    if (!nodos.msgs) return;
    var M = nodos.msgs;
    M.textContent = '';

    if (!conversacion.length) {
      M.appendChild(vacio('No messages yet. Say hello.'));
      return;
    }

    /* En un fragmento y de una vez: colgar 200 burbujas de una en una son 200
       recálculos de la caja, y aquí sí se construyen las 200 (es el historial
       completo, y eso pasa UNA vez al abrir la conversación). */
    var frag = doc.createDocumentFragment();
    conversacion.forEach(function (m) { frag.appendChild(burbujaDe(m)); });
    M.appendChild(frag);

    /* Las reacciones, después: `pintarReaccionesDM` se cuelga del PADRE de la
       burbuja, así que necesita que la burbuja ya esté puesta. */
    conversacion.forEach(function (m) {
      if (m.reacciones && m.reacciones.length && m._nodo) pintarReaccionesDM(m, m._nodo);
    });

    // Al final del todo: lo último es lo que importa.
    M.scrollTop = M.scrollHeight;
  }

  // ── Abrir y cerrar ────────────────────────────────────────────────────────

  function irA(cual) {
    if (cual === 'teams' && !global.GFGremios) cual = 'friends';
    pestana = cual;
    chatCon = null;
    buscados = null;
    if (cual === 'online')   pedirEnLinea();
    if (cual === 'messages') pedirBandeja();
    if (cual === 'friends' || cual === 'requests') pedirEstado();
    if (cual === 'teams') global.GFGremios.pedir();
    pintar();
  }

  function abrirPanel(cual) {
    construir();
    if (cual === 'teams' && !global.GFGremios) cual = 'friends';
    if (cual) pestana = cual;
    abierto = true;
    nodos.panel.classList.add('abierto');
    pedirEstado();
    if (pestana === 'online')   pedirEnLinea();
    if (pestana === 'messages' && !chatCon) pedirBandeja();
    if (pestana === 'teams' && global.GFGremios) global.GFGremios.pedir();
    pintar();
  }

  function cerrarPanel() {
    if (!listo) return;
    terminarLecturaPendiente(true);
    abierto = false;
    chatCon = null;
    buscados = null;
    // Los flotantes viven en <body>, no dentro del panel: si no se cierran a
    // mano se quedan sobre el juego después de cerrar el panel.
    cerrarPaletaReaccion();
    cerrarMenuConversacion();
    cerrarMenuJugador();
    alternarEmojis(false);
    if (global.GFGremios) { try { global.GFGremios.cerrarFlotantes(); } catch (e) {} }
    nodos.panel.classList.remove('abierto');
    /* Se le devuelve el foco al lienzo: si se queda en el campo de búsqueda, en
       el PC el personaje no se mueve porque las teclas se las come el input. */
    try {
      var lienzo = doc.querySelector('canvas');
      if (lienzo && lienzo.focus) lienzo.focus();
    } catch (e) {}
  }

  function alternar() {
    if (abierto) cerrarPanel(); else abrirPanel();
  }

  // ── MENÚ SOBRE UN JUGADOR (para escenas que no tienen el suyo) ────────────
  //
  // GameScene ya tiene su submenú completo (perfil, verificador, reporte) y ahí
  // solo se le añade una opción más. La TIENDA no tenía ninguno, y el encargo
  // era que agregar amigos funcionara igual en los dos sitios. Esto es ese menú
  // mínimo: agregar y escribir, que es lo que hace falta allí.
  //
  // Vive aquí y no en tiendajuego.js a propósito: si mañana hace falta en una
  // tercera escena se llama y ya está, en vez de copiar el mismo menú otra vez.

  function cerrarMenuJugador() {
    var m = doc.getElementById('gfa-menu-jugador');
    if (m && m.parentNode) m.parentNode.removeChild(m);
    doc.removeEventListener('pointerdown', cerrarMenuSiFuera, true);
    doc.removeEventListener('keydown', cerrarMenuConEsc);
  }

  function cerrarMenuSiFuera(e) {
    var m = doc.getElementById('gfa-menu-jugador');
    if (m && !m.contains(e.target)) cerrarMenuJugador();
  }

  function cerrarMenuConEsc(e) {
    if (e.key === 'Escape') cerrarMenuJugador();
  }

  /**
   * Abre el menú para un jugador remoto.
   *
   * @param info  { _playerName, _displayName } tal cual lo guarda la escena.
   *              `_playerName` es la CUENTA y la pone el servidor; `_displayName`
   *              es el nombre visible, que es lo que se manda para buscarlo.
   * @param ev    el evento del ratón o del dedo, para colocar el menú.
   */
  function menuJugador(scene, info, ev) {
    if (!info) return;
    construir();
    cerrarMenuJugador();

    var visible = desescapar(info._displayName || 'Player');
    var cuenta  = info._playerName || null;

    var menu = el('div');
    menu.id = 'gfa-menu-jugador';
    menu.style.cssText = 'position:fixed;z-index:10035;min-width:186px;padding:6px;' +
      'background:linear-gradient(160deg,#0a1628,#0d2040);border:1.5px solid ' +
      'rgba(64,160,255,0.38);border-radius:12px;box-shadow:0 8px 26px rgba(0,0,0,.6);' +
      'font-family:"Segoe UI",system-ui,sans-serif;';

    var cab = el('div', null, visible);
    cab.style.cssText = 'color:#a8d8ff;font-size:12px;font-weight:700;padding:6px 9px 8px;' +
      'border-bottom:1px solid rgba(64,160,255,0.18);margin-bottom:4px;' +
      'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;';
    menu.appendChild(cab);

    var opciones = [];
    var esAmigo = !!(cuenta && global.GFAmigos.esAmigo(cuenta));

    if (esAmigo) {
      opciones.push(['✉️', 'Send private message', function () {
        abrirChatCon(cuenta, visible);
      }]);
    } else {
      opciones.push(['➕', 'Add to my friends', function () {
        /* Sin nombre visible no hay a quién agregar: quien no ha fijado su
           nombre sigue siendo "---" para todos. Se le dice, en vez de mandar
           una solicitud que el servidor no puede resolver. */
        if (!visible || visible === '---' || visible === 'Player' || visible === 'Jugador') {
          aviso('That player has not chosen a name yet.', 'info');
          return;
        }
        pedirAmistad(visible);
      }]);
    }
    opciones.push(['\u{1F465}', 'Open friends panel', function () { abrirPanel('friends'); }]);

    opciones.forEach(function (o) {
      var b = el('button');
      b.type = 'button';
      b.style.cssText = 'display:flex;align-items:center;gap:9px;width:100%;background:none;' +
        'border:none;color:#dff0ff;font-size:12px;padding:9px 10px;border-radius:8px;' +
        'cursor:pointer;text-align:left;';
      b.addEventListener('mouseenter', function () { b.style.background = 'rgba(64,160,255,0.18)'; });
      b.addEventListener('mouseleave', function () { b.style.background = 'none'; });
      b.appendChild(el('span', null, o[0]));
      b.appendChild(el('span', null, o[1]));
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        cerrarMenuJugador();
        try { o[2](); } catch (err) { console.warn(err); }
      });
      menu.appendChild(b);
    });

    doc.body.appendChild(menu);

    var px = (ev && typeof ev.clientX === 'number') ? ev.clientX : global.innerWidth / 2;
    var py = (ev && typeof ev.clientY === 'number') ? ev.clientY : global.innerHeight / 2;
    var r = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(px, global.innerWidth  - r.width  - 8)) + 'px';
    menu.style.top  = Math.max(8, Math.min(py, global.innerHeight - r.height - 8)) + 'px';

    // Un tic después: si no, el mismo toque que lo abre lo cerraría.
    setTimeout(function () {
      if (doc.getElementById('gfa-menu-jugador') !== menu) return;
      doc.addEventListener('pointerdown', cerrarMenuSiFuera, true);
      doc.addEventListener('keydown', cerrarMenuConEsc);
    }, 0);
  }

  /**
   * Engancha el menú a un sprite de jugador remoto.
   *
   * Los dos gestos, los mismos que en el mapa:
   *   · ratón: botón derecho, que es lo que todo el mundo espera;
   *   · dedo: DOS toques seguidos. La pulsación larga no vale — mantener
   *     pulsado es andar, así que chocaría con el movimiento del personaje.
   *
   * `dameInfo` es una función y no el objeto directamente porque la escena
   * puede RECREAR el registro del jugador (pasa al reconectar): guardándose el
   * objeto, el menú acabaría enseñando los datos de un jugador que ya no está.
   */
  function habilitarEnSprite(scene, sprite, dameInfo) {
    if (!sprite || !sprite.setInteractive) return;
    var previa = sprite.__gfaInteraccion;
    if (previa && previa.scene === scene) { previa.dameInfo = dameInfo; return; }
    if (previa) previa.soltar();
    try { sprite.setInteractive({ useHandCursor: true }); } catch (e) { return; }
    var interaccion = { scene: scene, dameInfo: dameInfo };
    sprite.__gfaInteraccion = interaccion;

    // Área de toque generosa: el personaje es estrecho y con el dedo se falla.
    try {
      var w = sprite.width || 32, h = sprite.height || 48;
      sprite.input.hitArea = new global.Phaser.Geom.Rectangle(-18, -18, w + 36, h + 36);
    } catch (e) { /* si no se puede ampliar, se queda el área normal */ }

    var DOBLE_MS = 600, DOBLE_PX = 70;
    var ultimo = null;

    interaccion.onClic = function (pointer) {
      var info = null;
      try { info = interaccion.dameInfo(); } catch (e) {}
      if (!info) return;

      var ev = (pointer && pointer.event) ? pointer.event : null;

      if (pointer && typeof pointer.rightButtonDown === 'function' && pointer.rightButtonDown()) {
        menuJugador(interaccion.scene, info, ev);
        return;
      }

      var ahora = Date.now();
      var x = pointer ? pointer.x : 0, y = pointer ? pointer.y : 0;
      var doble = ultimo && (ahora - ultimo.t) < DOBLE_MS &&
                  (Math.abs(x - ultimo.x) + Math.abs(y - ultimo.y)) < DOBLE_PX;
      if (doble) {
        ultimo = null;
        menuJugador(interaccion.scene, info, ev || { clientX: x, clientY: y });
        return;
      }
      ultimo = { t: ahora, x: x, y: y };
    };
    interaccion.soltar = function () {
      sprite.off('pointerdown', interaccion.onClic);
      sprite.off('destroy', interaccion.soltar);
      var dueña = interaccion.scene;
      if (dueña && dueña.events) {
        dueña.events.off('shutdown', interaccion.soltar);
        dueña.events.off('destroy', interaccion.soltar);
      }
      if (sprite.__gfaInteraccion === interaccion) delete sprite.__gfaInteraccion;
      interaccion.scene = interaccion.dameInfo = null;
      ultimo = null;
    };
    sprite.on('pointerdown', interaccion.onClic);
    if (sprite.once) sprite.once('destroy', interaccion.soltar);
    if (scene && scene.events) {
      scene.events.once('shutdown', interaccion.soltar);
      scene.events.once('destroy', interaccion.soltar);
    }
  }

  // ── Montaje desde las escenas ─────────────────────────────────────────────

  /**
   * La llaman GameScene y tiendajuego en su create().
   *
   * Es idempotente y se puede llamar mil veces: el panel se construye una vez y
   * el botón se REENGANCHA (quitando el manejador anterior). Eso es justo lo
   * que hace falta, porque el HUD sobrevive al cambio de escena pero sus
   * manejadores apuntan a la escena que los puso — y esa puede estar ya muerta.
   */
  var ciclosEscena = new WeakMap();
  function montar(scene) {
    escena = scene || escena;
    if (scene?.events?.once && !ciclosEscena.has(scene)) {
      var soltar = function () {
        scene.events.off('shutdown', soltar); scene.events.off('destroy', soltar);
        ciclosEscena.delete(scene); desmontar(scene);
      };
      ciclosEscena.set(scene, soltar);
      scene.events.once('shutdown', soltar); scene.events.once('destroy', soltar);
    }
    construir();
    engancharBoton();
    enlazar();
    pedirEstado();
    // (2026-11-29) Gremios y grupos escuchan el mismo socket (y el botín del grupo, la escena).
    if (global.GFGremios) { try { global.GFGremios.montar(escena); } catch (e) { console.warn('[GFAmigos] gremios', e); } }

    arrancarVigilante();
    return true;
  }

  /* Vigilante: el socket puede llegar tarde (la escena lo crea después) o
     cambiar tras una reconexión. Barato — un `!==` cada dos segundos.
     FUERA de montar() a propósito (2026-10-11): dentro, su cierre compartía
     el contexto de `soltar`, que guarda `scene`, y el intervalo (que vive
     toda la partida) retenía para siempre la primera escena que lo montó. */
  function arrancarVigilante() {
    if (global.__gfaVigilante) return;
    global.__gfaVigilante = setInterval(function () {
      if (enlazar()) { /* enganchado */ }
    }, 2000);
  }

  function desmontar(scene) {
    /* NO se toca el socket ni se destruye el panel: los dos son de la PÁGINA y
       la siguiente escena los va a querer intactos. Lo único que se suelta es
       la referencia a la escena, para no dejar viva una escena muerta. */
    var soltar = scene && ciclosEscena.get(scene);
    if (soltar) { scene.events.off('shutdown', soltar); scene.events.off('destroy', soltar); ciclosEscena.delete(scene); }
    if (escena === scene) { escena = null; cerrarMenuJugador(); cerrarMenuConversacion(); cerrarPaletaReaccion(); }
    if (global.GFGremios) { try { global.GFGremios.desmontar(scene); } catch (e) {} }
  }

  /* Las piezas que se le prestan a gf-gremios.js (pinta su pestaña con ellas, para
     que se vea y se comporte igual que el resto del panel). */
  var piezas = null;
  function ui() {
    if (piezas) return piezas;
    piezas = {
      el: el, filaJugador: filaJugador, vacio: vacio, confirmar: confirmar, aviso: aviso,
      irCon: irCon, visitarIsla: visitarIsla, desescapar: desescapar, colorSeguro: colorSeguro,
      hace: hace, hora: hora, cerrarPanel: cerrarPanel,
      yo: function () { return estado.yo || null; }
    };
    return piezas;
  }

  // ── API ───────────────────────────────────────────────────────────────────

  global.GFAmigos = {
    montar: montar,
    desmontar: desmontar,
    abrir: abrirPanel,
    cerrar: cerrarPanel,
    alternar: alternar,
    pedirAmistad: pedirAmistad,
    abrirChatCon: abrirChatCon,
    menuJugador: menuJugador,
    habilitarEnSprite: habilitarEnSprite,
    cerrarMenuJugador: cerrarMenuJugador,
    aviso: aviso,
    esAmigo: function (playerName) {
      for (var i = 0; i < estado.amigos.length; i++) {
        if (estado.amigos[i].playerName === playerName) return true;
      }
      return false;
    },
    /** Los amigos que hay ahora mismo, copiados. Lo usan las escenas para
        saber a quién pintar como amigo sobre el mapa. */
    amigos: function () { return estado.amigos.slice(); },
    miNombre: function () { return (estado.yo && estado.yo.username) || null; },
    /** Refresca desde el servidor. La llaman las escenas al entrar. */
    refrescar: pedirEstado,
    // (2026-11-29) Para gf-gremios.js: repintar su pestaña, la chapa y las piezas del panel.
    _repintar: function () {
      pintarChapa();
      pintarPestanas();
      if (abierto && pestana === 'teams' && !chatCon) pintar();
    },
    _pintarChapa: function () { pintarChapa(); pintarPestanas(); },
    _pestana: function () { return abierto ? pestana : null; },
    _ui: ui,
    _interno: {
      estado: function () { return estado; },
      // (2026-11-23) Los dos viajes del panel (tools/viajes-vip-muerte.test.cjs).
      irCon: irCon,
      visitarIsla: visitarIsla,
      desescapar: desescapar,
      colorSeguro: colorSeguro,
      hace: hace
    }
  };

})(window);
