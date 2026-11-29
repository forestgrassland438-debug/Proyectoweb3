/* ===========================================================================
 * EL HUD SIN BOTONES ENCIMA DE OTROS                               (2026-10-11)
 *
 * "No quiero que en el HUD existan botones encima de otros, ni en teléfono ni
 * en PC ni al atacar."
 *
 * 1. LA COLUMNA DE BOTONES REDONDOS. gf-hud.css calcula su tamaño para que
 *    quepan TODOS entre su arriba y el borde de abajo. Lo calculaba para
 *    nueve; con "Skills" son diez y, en pantallas de 600 px de alto, "Store"
 *    se salía por abajo. Ahora el número lo pone esto (`--gfh-rb-n`), contando
 *    los que se ven: si mañana hay once, siguen cabiendo.
 *
 * 2. LOS BOTONES DE LA ESPADA (V, B, N y el de tajo en móvil). Su sitio lo
 *    pone su CSS; si en alguna pantalla cayeran encima de otro control, se
 *    suben (y si no hay hueco, se apartan a la izquierda) hasta no pisar nada.
 *
 * Se recoloca al cambiar el tamaño de la ventana, al aparecer o desaparecer
 * botones y al equipar la espada. Sin temporizadores sueltos: un solo
 * requestAnimationFrame por tanda de cambios.
 * ======================================================================== */
(function () {
  'use strict';
  // Sin DOM de verdad (las herramientas de tools/ cargan esto en Node), nada.
  if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
  if (window.GFHudAjuste && window.GFHudAjuste.destroy) window.GFHudAjuste.destroy();

  // Lo que se aparta (en este orden) y de lo que hay que apartarse.
  // (2026-10-21) Primero los botones de pescar y de bajar del bote (centrados
  // encima de la barra: solo suben), luego los poderes, que ya los esquivan.
  var MOVIBLES = ['#gf-pesca-btn', '#gf-bote-btn', '#gf-espada-poderes', '#gf-tajo-btn'];
  var CENTRADOS = ['#gf-pesca-btn', '#gf-bote-btn'];
  // (2026-10-21) + los botones de pescar y de bajar del bote: en pantallas
  // estrechas el panel de poderes caía encima de ellos.
  var OBSTACULOS = '#round-buttons-container .round-btn, #quick-slots-bar, #open-chat-btn, #gf-espada-btn, ' +
    '#inv-shortcut-btn, .corner-box, #toggle-hud-btn, #gf-jefe-mina, #gf-serpiente-barra, #gf-pesca-btn, #gf-bote-btn, #gf-poderes-libres, ' +
    // (2026-11-28) Y el cartel del tutorial: los poderes de la espada también lo tapaban.
    '#gf-tutorial-banner';

  function visible(el) {
    if (!el || !el.isConnected || el.hidden || el.closest('[hidden]')) return false;
    var cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) < 0.05) return false;
    for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      var c = getComputedStyle(p);
      if (c.display === 'none' || c.visibility === 'hidden') return false;
    }
    var r = el.getBoundingClientRect();
    return r.width >= 4 && r.height >= 4;
  }

  function pisa(a, b) {
    var ix = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    var iy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return ix > 2 && iy > 2;
  }

  /* ── 1. Cuántos botones redondos hay ── */
  function contarRedondos() {
    var c = document.getElementById('round-buttons-container');
    if (!c) return;
    var n = 0;
    for (var i = 0; i < c.children.length; i++) {
      var b = c.children[i];
      if (!b.classList || !b.classList.contains('round-btn') || b.hidden) continue;
      if (getComputedStyle(b).display === 'none') continue;
      n++;
    }
    n = String(Math.max(1, n));
    if (c.style.getPropertyValue('--gfh-rb-n') !== n) {
      c.style.setProperty('--gfh-rb-n', n);
      c.style.setProperty('--gfh-rb-filas', String(Math.ceil(Number(n) / 2)));
    }
  }

  /* ── 2. Apartar lo que pise a otro ── */
  function apartar(sel, yaColocados) {
    var el = document.querySelector(sel);
    if (!el) return;
    // Primero, al sitio que dice su CSS (sin lo que se le movió la última vez).
    el.style.removeProperty('bottom');
    el.style.removeProperty('right');
    // El botón de golpe va DENTRO del panel de poderes (el abanico del
    // móvil, 2026-10-11): se mueve con él, no por su cuenta.
    if (sel !== '#gf-espada-poderes' && el.closest('#gf-espada-poderes')) return;
    if (!visible(el)) return;
    var obst = Array.prototype.filter.call(document.querySelectorAll(OBSTACULOS), function (o) {
      return visible(o) && !el.contains(o) && !o.contains(el);
    }).map(function (o) { return o.getBoundingClientRect(); }).concat(yaColocados);
    var r0 = el.getBoundingClientRect();
    var choca = function (dx, dy) {
      var r = { left: r0.left - dx, right: r0.right - dx, top: r0.top - dy, bottom: r0.bottom - dy };
      if (r.top < 8 || r.left < 8) return true;
      for (var i = 0; i < obst.length; i++) if (pisa(r, obst[i])) return true;
      return false;
    };
    if (!choca(0, 0)) { yaColocados.push(r0); return; }
    var cs = getComputedStyle(el);
    var bottom = parseFloat(cs.bottom) || 0, right = parseFloat(cs.right) || 0;
    // Hacia arriba primero (el pulgar sigue llegando); si no, hacia la izquierda.
    for (var dy = 8; dy <= window.innerHeight * 0.6; dy += 8) {
      if (!choca(0, dy)) {
        el.style.setProperty('bottom', (bottom + dy) + 'px');
        yaColocados.push(el.getBoundingClientRect());
        return;
      }
    }
    // Los centrados (left: 50%) no se mueven con `right` (se estirarían): solo suben.
    if (CENTRADOS.indexOf(sel) >= 0) return;
    for (var dx = 8; dx <= window.innerWidth * 0.6; dx += 8) {
      if (!choca(dx, 0)) {
        el.style.setProperty('right', (right + dx) + 'px');
        yaColocados.push(el.getBoundingClientRect());
        return;
      }
    }
    /* (2026-10-21) Arriba Y a la izquierda a la vez. En una ventana estrecha
       los poderes tienen encima la columna de botones redondos y a la
       izquierda los botones de pescar y del bote: ni subir solo ni ir a la
       izquierda solo los sacaba, y se quedaban encima. */
    for (var dy2 = 8; dy2 <= window.innerHeight * 0.6; dy2 += 8) {
      for (var dx2 = 8; dx2 <= window.innerWidth * 0.6; dx2 += 8) {
        if (!choca(dx2, dy2)) {
          el.style.setProperty('bottom', (bottom + dy2) + 'px');
          el.style.setProperty('right', (right + dx2) + 'px');
          yaColocados.push(el.getBoundingClientRect());
          return;
        }
      }
    }
  }

  function ajustar() {
    contarRedondos();
    var colocados = [];
    MOVIBLES.forEach(function (s) { apartar(s, colocados); });
  }

  /* ── 3. El cartel del tutorial (2026-11-28) ──
     GameScene y tiendajuego lo ponen a lo ancho (min(92vw, 760px)) encima de la barra rápida.
     En los teléfonos llegaba hasta la columna de botones redondos y el botón del chat: los
     tapaba y su ✕ caía encima de "Skills". Si pisa alguno, se estrecha al hueco que dejan. Lo
     llama la escena cada vez que lo coloca (cada 700 ms): se mide primero a lo ancho. */
  var ESTORBOS_CARTEL = '#round-buttons-container .round-btn, #open-chat-btn, #inv-shortcut-btn';
  var ANCHO_CARTEL = 'min(92vw,760px)';
  function encajarCartel(el) {
    if (!el || !el.isConnected) return;
    el.style.left = '50%';
    el.style.transform = 'translateX(-50%)';
    el.style.width = ANCHO_CARTEL;
    var r = el.getBoundingClientRect();
    if (r.width < 10 || r.height < 4) return;
    // Se estrecha DENTRO de su ancho de siempre: si se aparta por un lado, el otro no crece.
    var W = window.innerWidth, izq0 = Math.max(8, r.left), der0 = Math.min(W - 8, r.right);
    var izq = izq0, der = der0, medio = (r.left + r.right) / 2;
    var lista = document.querySelectorAll(ESTORBOS_CARTEL);
    for (var i = 0; i < lista.length; i++) {
      var o = lista[i];
      if (!visible(o)) continue;
      var b = o.getBoundingClientRect();
      if (!pisa(r, b)) continue;
      if ((b.left + b.right) / 2 >= medio) der = Math.min(der, b.left - 8);
      else izq = Math.max(izq, b.right + 8);
    }
    // Los poderes C/X: si al cartel le sobra ancho, les deja su sitio preferido (en el teléfono
    // apaisado, encima del chat); si no (teléfono vertical), son ellos los que suben encima del
    // cartel (gf-poderes.js, hueco()). `data-sitio` es su sitio preferido, no el final.
    var pod = document.getElementById('gf-poderes-libres');
    var sitio = pod && visible(pod) ? String(pod.getAttribute('data-sitio') || '').split(',').map(Number) : [];
    if (sitio.length === 4 && sitio.every(isFinite)) {
      var pr = { left: sitio[0], top: sitio[1], right: sitio[2], bottom: sitio[3] };
      if (pisa(r, pr)) {
        var i2 = izq, d2 = der;
        if ((pr.left + pr.right) / 2 >= medio) d2 = Math.min(d2, pr.left - 8);
        else i2 = Math.max(i2, pr.right + 8);
        if (d2 - i2 >= Math.max(420, W * 0.55)) { izq = i2; der = d2; }
      }
    }
    if (izq === izq0 && der === der0) return;
    el.style.left = izq + 'px';
    el.style.transform = 'none';
    el.style.width = Math.max(160, der - izq) + 'px';
  }

  var pedido = 0, montado = false, observadorCuerpo = null;
  function pronto() {
    if (!montado || pedido) return;
    pedido = requestAnimationFrame(function () { pedido = 0; ajustar(); });
  }

  var vigilados = new WeakSet();
  var observador = new MutationObserver(function (cambios) {
    // Los cambios de estilo que hacemos NOSOTROS no cuentan (si no, bucle).
    for (var i = 0; i < cambios.length; i++) {
      var c = cambios[i];
      if (c.type === 'attributes' && c.attributeName === 'style' &&
          MOVIBLES.some(function (s) { return c.target.matches && c.target.matches(s); })) continue;
      if (c.type === 'attributes' && c.attributeName === 'style' && c.target.id === 'round-buttons-container') continue;
      // Reescribir un atributo con el MISMO valor (la espada repinta sus
      // botones cada 250 ms) no cambia nada.
      if (c.type === 'attributes' && c.oldValue === c.target.getAttribute(c.attributeName)) continue;
      pronto();
      return;
    }
  });

  function vigilar() {
    // El HUD y los botones de la espada nacen tarde (los crea cada escena):
    // se mira de vez en cuando si hay alguno nuevo que vigilar.
    ['round-buttons-container', 'gf-espada-poderes', 'gf-tajo-btn', 'quick-slots-bar', 'game-hud', 'gf-pesca-btn', 'gf-bote-btn'].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el || vigilados.has(el)) return;
      vigilados.add(el);
      observador.observe(el, { attributes: true, attributeOldValue: true, attributeFilter: ['hidden', 'class', 'style'], childList: true });
      pronto();
    });
  }

  function delHud(e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('#game-hud, #quick-slots-bar, #gf-espada-poderes, #gf-tajo-btn')) pronto();
  }
  function alSalir(e) { if (!e.persisted) destroy(); }
  function montar() {
    if (montado || !document.body) return;
    montado = true;
    vigilar();
    window.addEventListener('resize', pronto);
    window.addEventListener('orientationchange', pronto);
    window.addEventListener('pagehide', alSalir);
    // Los botones redondos ENTRAN con una animación (crecen desde pequeños):
    // medidos a mitad, no pisan nada y luego sí. Se vuelve a mirar cuando
    // termina una animación o transición del HUD (no las del resto del juego).
    document.addEventListener('animationend', delHud, true);
    document.addEventListener('transitionend', delHud, true);
    // Los botones de la espada se crean al montar cada escena: el cuerpo
    // avisa cuando entra un hijo nuevo (solo hijos directos: barato).
    observadorCuerpo = new MutationObserver(function () { if (montado) { vigilar(); pronto(); } });
    observadorCuerpo.observe(document.body, { childList: true });
    ajustar();
  }

  function destroy() {
    montado = false;
    if (pedido) cancelAnimationFrame(pedido);
    pedido = 0;
    observador.disconnect();
    if (observadorCuerpo) observadorCuerpo.disconnect();
    observadorCuerpo = null;
    vigilados = new WeakSet();
    window.removeEventListener('resize', pronto);
    window.removeEventListener('orientationchange', pronto);
    window.removeEventListener('pagehide', alSalir);
    document.removeEventListener('animationend', delHud, true);
    document.removeEventListener('transitionend', delHud, true);
    document.removeEventListener('DOMContentLoaded', montar);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar, { once: true });
  else montar();

  window.GFHudAjuste = { ajustar: ajustar, montar: montar, destroy: destroy, encajarCartel: encajarCartel };
})();
