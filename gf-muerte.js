/* ===========================================================================
 * MUERTE DEL JUGADOR Y RESURRECCIÓN
 *
 * QUÉ HACE
 *   Cuando la vida llega a 0 el personaje se vuelve FANTASMA — pase lo que
 *   pase, sea de día o de noche — y aparece un panel con un botón «Revive».
 *
 * EL PRECIO LO PONE EL SERVIDOR
 *   30 de plata la primera muerte y el doble en cada una siguiente; pasadas
 *   24 h desde la primera, el contador vuelve a cero y el precio a 30. Todo
 *   eso se calcula en el backend (precioRevivir / normalizarVentanaMuertes).
 *   Aquí solo se PINTA lo que diga. Si el precio saliera de este archivo,
 *   cualquiera reviviría siempre por 30.
 *
 * SIENDO FANTASMA
 *   El personaje se ve translúcido y azulado, y los animales dejan de atacarle
 *   (lo comprueba gf-animales.js con `jugadorFantasma`). No se le bloquea el
 *   movimiento a propósito: puede volver andando adonde quiera antes de pagar.
 *
 * CÓMO SE ENGANCHA
 *   GameScene.create():  window.GFMuerte && window.GFMuerte.montar(this);
 *   Necesita gf-mascota.js cargado (es quien habla con /api/pet y /api/player).
 * ======================================================================== */
(function () {
  'use strict';

  var REVISION_MS = 1500;      // cada cuánto se mira si la vida llegó a 0
  var TINTE_FANTASMA = 0x9fd8ff;
  var ALFA_FANTASMA  = 0.45;

  var montado = null;

  function log() {
    if (!window.GF_MUERTE_DEBUG) return;
    var a = Array.prototype.slice.call(arguments);
    a.unshift('[muerte]');
    console.log.apply(console, a);
  }

  function mascota() { return window.GFMascota || null; }

  function esFantasma() {
    var m = mascota();
    return !!(m && m.estado && m.estado().ghost);
  }

  /** Vida del jugador según lo que tenga la escena o el estado global. */
  function vidaActual(scene) {
    if (scene && typeof scene.vidaPorcentaje === 'number') return scene.vidaPorcentaje;
    if (window.playerStats && typeof window.playerStats.vida === 'number') {
      return window.playerStats.vida;
    }
    return null;
  }

  // ------------------------------------------------------------------ botón
  /* NADA DE PANEL A PANTALLA COMPLETA.

     Antes había una cortina oscura con una tarjeta enorme en medio. El jugador
     pidió lo contrario: siendo fantasma quiere poder MOVERSE y ver el mundo, y
     un botón cómodo tanto en PC como en móvil. Así que es una píldora pequeña
     abajo del todo, que no tapa nada y se pulsa igual con el dedo.  */
  function estilos() {
    if (document.getElementById('gf-muerte-css')) return;
    var css = document.createElement('style');
    css.id = 'gf-muerte-css';
    css.textContent = [
      // width:max-content: con left:50% el ancho "encogido" sería medio móvil y
      // los dos botones (pagar y el gratis del grupo) se partirían en dos líneas.
      '#gf-death{position:fixed;left:50%;bottom:104px;transform:translateX(-50%);',
      'width:max-content;max-width:calc(100vw - 24px);',
      'display:none;z-index:100000;font-family:system-ui,-apple-system,Segoe UI,',
      'Roboto,sans-serif;text-align:center;pointer-events:none}',
      '#gf-death-fila{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}',
      '#gf-death.abierto{display:block}',
      '#gf-death-tag{display:block;font-size:11px;letter-spacing:2px;color:#cfd8ee;',
      'text-shadow:0 1px 3px rgba(0,0,0,.9);margin:0 0 5px}',
      // 44 px de alto: el mínimo que se pulsa cómodo con el dedo.
      '#gf-death-btn{pointer-events:auto;min-height:44px;padding:9px 22px;',
      'border-radius:24px;border:2px solid #7fe08d;background:rgba(22,42,28,.94);',
      'color:#eafbe9;font-size:15px;font-weight:600;cursor:pointer;',
      'box-shadow:0 6px 22px rgba(0,0,0,.55);white-space:nowrap}',
      '#gf-death-btn:hover{background:rgba(32,60,40,.96)}',
      '#gf-death-btn:disabled{opacity:.55;cursor:not-allowed}',
      '#gf-death-precio{font-weight:400;color:#b7d8bb;margin-left:6px}',
      // (2026-11-29) El revivir gratis del grupo (uno al día): azul, al lado del de pagar.
      '#gf-death-free{pointer-events:auto;min-height:44px;padding:9px 18px;',
      'border-radius:24px;border:2px solid #7cc4ff;background:rgba(16,34,62,.94);',
      'color:#e6f3ff;font-size:15px;font-weight:600;cursor:pointer;',
      'box-shadow:0 6px 22px rgba(0,0,0,.55);white-space:nowrap}',
      '#gf-death-free:hover{background:rgba(26,52,92,.96)}',
      '#gf-death-free:disabled{opacity:.55;cursor:not-allowed}',
      '#gf-death-free-sub{font-weight:400;color:#b5d6f5;margin-left:6px;font-size:12px}',
      '@media (max-width:420px){#gf-death-btn,#gf-death-free{padding:9px 14px;font-size:14px}}',
      '#gf-death-aviso{pointer-events:none;margin:6px 0 0;font-size:12px;',
      'color:#f0c95e;text-shadow:0 1px 3px rgba(0,0,0,.9);min-height:15px}',
      // Al intentar trabajar siendo fantasma, el botón de revivir da un salto.
      '#gf-death.llamar #gf-death-btn{animation:gfdeath-llamar .6s ease}',
      '@keyframes gfdeath-llamar{0%,100%{transform:scale(1)}30%{transform:scale(1.12)}',
      '60%{transform:scale(.97)}}'
    ].join('');
    document.head.appendChild(css);
  }

  function panel() {
    var p = document.getElementById('gf-death');
    if (p) return p;
    estilos();
    p = document.createElement('div');
    p.id = 'gf-death';
    // Todo el texto que ve el jugador va en INGLÉS.
    p.innerHTML =
      '<span id="gf-death-tag">YOU DIED</span>' +
      '<div id="gf-death-fila">' +
      '<button id="gf-death-btn">Revive<span id="gf-death-precio">30 silver</span></button>' +
      '<button id="gf-death-free" style="display:none">🤝 Free revive<span id="gf-death-free-sub">group · 1/day</span></button>' +
      '</div>' +
      '<p id="gf-death-aviso"></p>';
    document.body.appendChild(p);
    // Envueltos: el clic trae el evento, y pagarRevivir(evento) gastaría el gratis.
    p.querySelector('#gf-death-btn').addEventListener('click', function () { pagarRevivir(false); });
    var libre = p.querySelector('#gf-death-free');
    if (libre) libre.addEventListener('click', function () { pagarRevivir(true); });
    return p;
  }

  /** Un aviso del juego (el de la escena si lo hay; si no, la línea de la píldora). */
  function avisoJuego(texto, tipo) {
    try {
      var sc = montado && montado.scene;
      if (sc && sc.notifications && typeof sc.notifications.show === 'function') { sc.notifications.show(texto, tipo || 'info'); return; }
    } catch (e) {}
    aviso(texto);
  }

  function aviso(t) {
    var e = document.getElementById('gf-death-aviso');
    if (e) e.textContent = t || '';
  }

  function pintar() {
    var m = mascota();
    if (!m) return;
    var e = m.estado();
    var p = panel();
    p.classList.toggle('abierto', !!e.ghost);
    var precio = document.getElementById('gf-death-precio');
    if (precio) {
      precio.textContent = e.reviveCost + ' silver' +
        (e.deaths > 1 ? ' · #' + e.deaths : '');
    }
    // (2026-11-29) El gratis del grupo solo se enseña si el servidor dice que queda.
    var libre = document.getElementById('gf-death-free');
    if (libre) libre.style.display = (e.ghost && e.freeRevive) ? '' : 'none';
  }

  /** grupo = true: el revivir gratis del grupo (uno al día). Si no, se paga en plata. */
  function pagarRevivir(grupo) {
    var m = mascota();
    if (!m || !m.revivirJugador) return;
    var gratis = grupo === true;
    var btn = document.getElementById('gf-death-btn');
    var libre = document.getElementById('gf-death-free');
    if (btn) btn.disabled = true;
    if (libre) libre.disabled = true;
    aviso('');
    m.revivirJugador(gratis ? { grupo: true } : undefined).then(function (r) {
      if (btn) btn.disabled = false;
      if (libre) libre.disabled = false;
      if (r.ok) {
        log('revivido por', r.pagado, 'de plata', r.gratis ? '(el gratis del grupo)' : '');
        // El HUD PRIMERO: si se repinta antes de actualizar la vida, el
        // vigilante la ve todavia en 0 y vuelve a declarar la muerte.
        if (r.stats && montado) refrescarHud(montado.scene, r.stats);
        aplicarVisual(false);
        pintar();
        if (r.gratis) avisoJuego('💖 Revived for free — your group revive for today is used.', 'success');
        return;
      }
      if (r.error === 'sin_revivir_gratis') {
        aviso('Your free group revive is not available (once a day, in a group of 2+).');
        pintar();
      } else if (r.error === 'plata_insuficiente') {
        aviso('Not enough silver. You need ' + r.precio + ' and you have ' + r.plata + '.');
      } else if (r.error === 'no_estas_muerto') {
        aplicarVisual(false); pintar();
      } else {
        aviso('Could not revive. Try again in a moment.');
      }
    });
  }

  /** Copia a la escena y al HUD los valores que devolvió el servidor. */
  function refrescarHud(scene, st) {
    try {
      // Mismo motivo que en el mordisco: asignar el número no repinta nada.
      if (typeof scene._adoptarVitalesDelServidor === 'function') {
        scene._adoptarVitalesDelServidor(st);
      } else if (typeof st.vida === 'number') {
        scene.vidaPorcentaje = st.vida;
        if (window.playerStats) window.playerStats.vida = st.vida;
      }
      /* (2026-11-25) "Cuando me muero y pago la resurrección me cobra pero mis monedas
         no se actualizan." Aquí solo se copiaba la plata a la escena: nadie repintaba el
         HUD (#info-text-right) y, encima, statsSync.set() se la reenviaba al servidor
         por /stats/update como si la hubiera cambiado el cliente. El saldo lo puso el
         servidor: se adopta como canónico (descarta escrituras de monedas viejas en
         cola) y GFBronce pinta oro, plata y bronce en el HUD y en los paneles. */
      if (scene.statsSync && typeof scene.statsSync.adoptCanonical === 'function') {
        scene.statsSync.adoptCanonical(st);
      } else if (window.GFBronce && typeof window.GFBronce.adoptarStats === 'function') {
        window.GFBronce.adoptarStats(st);
      } else if (typeof st.plata === 'number') {
        scene.moneda_plata = st.plata;
        if (window.playerStats) window.playerStats.plata = st.plata;
        var der = document.getElementById('info-text-right');
        if (der) der.textContent = String(st.plata);
      }
      if (typeof scene.actualizarBarras === 'function') scene.actualizarBarras();
    } catch (e) { log('no se pudo refrescar el HUD:', e && e.message); }
  }

  // ----------------------------------------------------- el mundo en gris
  /* Siendo fantasma el mundo entero se ve en gris: las casas, los árboles,
     todo. Es lo que hace que se note que estás muerto sin tapar la pantalla.

     Se hace con el ColorMatrix de la CÁMARA (Phaser 3.60+), que tiñe todo lo
     que se dibuja de una vez. Pintar cada sprite a mano sería imposible: hay
     cientos, y algunos los crea el juego después.

     postFX necesita WebGL. Si el juego va en canvas no existe, así que se cae
     a una cortina gris suave — no desatura, pero apaga el mundo lo suficiente
     para que se entienda. */
  function grisear(scene, activar) {
    var propietaria = scene && scene.__gfMuerte;
    if (!propietaria) return;
    var cam = scene.cameras && scene.cameras.main;
    if (!cam) return;
    try {
      if (cam.postFX && typeof cam.postFX.addColorMatrix === 'function') {
        if (activar) {
          if (!propietaria.matriz) {
            propietaria.matriz = cam.postFX.addColorMatrix();
            propietaria.matriz.grayscale(1);
          }
        } else if (propietaria.matriz) {
          cam.postFX.remove(propietaria.matriz);
          propietaria.matriz = null;
        }
        return;
      }
    } catch (e) { /* sin postFX: se usa la cortina */ }

    if (activar) {
      if (!propietaria.cortina && scene.add.rectangle) {
        propietaria.cortina = scene.add.rectangle(
          cam.width / 2, cam.height / 2, cam.width, cam.height, 0x8a8f9c, 0.42);
        propietaria.cortina.setScrollFactor(0);
        propietaria.cortina.setDepth(8500);       // sobre el mundo, bajo el HUD
      }
    } else if (propietaria.cortina) {
      propietaria.cortina.destroy();
      propietaria.cortina = null;
    }
  }

  // --------------------------------------------------------- aspecto fantasma
  function aplicarVisual(fantasma) {
    if (!montado) return;
    var scene = montado.scene;
    var partes = [scene.player, scene.usuariox,
                  scene.dog && scene.dog.sprite].filter(Boolean);
    for (var i = 0; i < partes.length; i++) {
      var s = partes[i];
      if (fantasma) {
        if (s.setAlpha) s.setAlpha(ALFA_FANTASMA);
        if (s.setTint) s.setTint(TINTE_FANTASMA);
      } else {
        if (s.setAlpha) s.setAlpha(1);
        // OJO: al perro no se le quita el tinte aquí. Si está muerto, lo tiñe
        // de gris gf-mascota.js, y limpiarlo desde aquí lo devolvería a color
        // aunque siguiera tumbado.
        if (s.clearTint && s !== (scene.dog && scene.dog.sprite)) s.clearTint();
      }
    }
    grisear(scene, !!fantasma);
    montado.pintadoComoFantasma = !!fantasma;
  }

  // --------------------------------------------------------------- vigilancia
  function revisar() {
    if (!montado) return;
    var m = mascota();
    if (!m) return;
    var e = m.estado();

    // La vida puede llegar a 0 por un mordisco, pero también talando o minando.
    // Si el servidor todavía no lo sabe, se le avisa.
    var vida = vidaActual(montado.scene);
    if (!e.ghost && vida !== null && vida <= 0 && m.declararMuerte) {
      log('vida a 0 → declarando muerte');
      m.declararMuerte();
    }

    var fantasma = !!e.ghost;
    if (fantasma !== !!montado.pintadoComoFantasma) {
      aplicarVisual(fantasma);
      pintar();
      return;
    }

    /* Y SE REAFIRMA, no solo se cambia.

       FALLO QUE ESTO ARREGLA — "vuelvo de la tienda y ya no estoy fantasma":
       el aspecto se pintaba UNA vez, cuando el estado cambiaba. Pero el alfa y
       el tinte del personaje los toca mucha más gente que este módulo — el
       cambio de personaje Soulbound, el parpadeo de daño, el resaltado al pasar
       el ratón, la recreación del sprite al entrar en la escena. En cuanto
       alguno de esos los devolvía a la normalidad, el fantasma se quedaba
       visible como si estuviera vivo y aquí nadie se enteraba, porque para el
       vigilante el estado no había cambiado.

       Comprobar un número cada segundo y medio no cuesta nada y cierra la clase
       entera de fallos, venga de donde venga el borrado. */
    if (fantasma) {
      var p = montado.scene && montado.scene.player;
      if (p && typeof p.alpha === 'number' && p.alpha > ALFA_FANTASMA + 0.05) {
        aplicarVisual(true);
      }
      pintar();
    }
  }

  // ------------------------------------------------------------------ montaje
  function montar(scene) {
    if (!scene || !scene.add) return null;
    if (scene.__gfMuerte) return scene.__gfMuerte;
    if (!mascota()) {
      console.warn('[muerte] falta gf-mascota.js: no se monta.');
      return null;
    }

    var st = { scene: scene, pintadoComoFantasma: false,
               matriz: null, cortina: null };
    scene.__gfMuerte = st;
    montado = st;

    st.timer = setInterval(function(){if(montado===st)revisar();}, REVISION_MS);
    st.quitarOyente = mascota().alCambiar(function () { if(montado===st){revisar();pintar();} });

    st.onApagar = function () { desmontar(scene); };
    scene.events.once('shutdown', st.onApagar);
    scene.events.once('destroy', st.onApagar);

    // Al entrar a la escena se pregunta el estado: si te fuiste muerto, sigues
    // muerto al volver.
    mascota().sincronizar('entrar en ' + (scene.scene && scene.scene.key))
      .then(function () { if (scene.__gfMuerte === st && montado === st) { revisar(); pintar(); } });

    log('montado');
    return st;
  }

  function desmontar(scene) {
    var st = scene && scene.__gfMuerte;
    if (!st) return;
    if (st.timer) clearInterval(st.timer);
    if (st.quitarOyente) st.quitarOyente();      // si no, el oyente sobrevive
    if (st.onApagar) {
      scene.events.off('shutdown', st.onApagar);
      scene.events.off('destroy', st.onApagar);
    }
    // Quitar el gris antes de irse: si no, la escena siguiente nacería en
    // blanco y negro sin que nadie sepa por qué.
    try { grisear(scene, false); } catch (e) {}
    var p = document.getElementById('gf-death');
    if (p) p.classList.remove('abierto');
    scene.__gfMuerte = null;
    if (montado === st) montado = null;
    st.scene = st.onApagar = st.quitarOyente = null;
  }

  // ------------------------------------------------- lo que un fantasma NO hace
  /* SIENDO FANTASMA NO SE PRODUCE NADA.

     FALLO QUE ESTO ARREGLA (2026-10-02): muerto y en modo fantasma se podía
     seguir sembrando, regando, cortando y cosechando, talando, minando,
     crafteando, usando el horno, cogiendo agua y completando misiones. Morir
     no costaba nada: se seguía trabajando igual y se revivía al acabar.

     Cada acción pregunta aquí ANTES de empezar (y antes de cobrar vitales o
     quemar nada en la cadena). El servidor tiene su propia puerta (responde
     423 'fantasma' en /consume, /gather/claim, el horno, las misiones, el agua
     y los cultivos): esto es para avisar bien
     y no gastar una transacción, aquello es lo que de verdad no se puede saltar.

     Moverse, mirar el mundo, abrir paneles, vender y revivir SÍ se puede. */
  var QUE = {
    plant: 'plant', water: 'water crops', harvest: 'harvest', cut: 'cut crops',
    chop: 'chop trees', mine: 'mine', craft: 'craft', mission: 'complete missions',
    furnace: 'use the furnace', collect: 'collect water', buy: 'get new items',
    attack: 'fight', torch: 'light a torch',
    // (2026-11-23) "Muerto no puede viajar por el botón map ni teletransportarse a un
    // usuario" (a pie entre mapas, sí: eso no pregunta aquí).
    travel: 'travel by the map or to other players', ferry: 'take the ferry'
  };
  var avisadoEn = 0;

  /** ¿Está muerto? El estado del servidor, o la vida ya a 0 aunque aún no lo
      sepa. La vida se lee igual que en revisar(): si no, "bloqueado" y
      "muerto" podrían discrepar un instante. */
  function muerto(scene) {
    if (esFantasma()) return true;
    var vida = vidaActual(scene || (montado && montado.scene));
    return vida !== null && vida <= 0;
  }

  /**
   * Devuelve true (y avisa) si la acción NO se puede hacer porque eres un
   * fantasma. Uso: `if (GFMuerte.bloquear(this, 'chop')) return;`
   */
  function bloquear(scene, accion) {
    if (!muerto(scene)) return false;
    var ahora = Date.now();
    if (ahora - avisadoEn > 2200) {
      avisadoEn = ahora;
      var txt = '👻 You are a ghost — revive to ' + (QUE[accion] || 'do that') + '.';
      var n = scene && scene.notifications;
      if (n && typeof n.show === 'function') n.show(txt, 'warning');
      else aviso(txt);
      // Y se señala el botón de revivir, que es la salida.
      var p = document.getElementById('gf-death');
      if (p) {
        p.classList.remove('llamar');
        void p.offsetWidth;
        p.classList.add('llamar');
      }
    }
    return true;
  }

  window.GFMuerte = {
    montar: montar,
    desmontar: desmontar,
    esFantasma: esFantasma,
    muerto: muerto,
    bloquear: bloquear,
    pintar: pintar,
    _interno: { revisar: revisar, aplicarVisual: aplicarVisual,
                vidaActual: vidaActual, grisear: grisear }
  };
})();
