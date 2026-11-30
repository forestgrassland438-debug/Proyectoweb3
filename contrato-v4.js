/* ===========================================================================
 * contrato-v4.js — LA CONSOLA DEL CONTRATO v4                     (2026-11-29)
 * ===========================================================================
 * "Haz a control-center.html con muchas mejoras compatible para ese contrato y
 *  pon todas las opciones (…) para una administración completa avanzada, segura."
 *
 * Todo se lee y se firma con la CARTERA del administrador (el servidor no
 * interviene): roles y dueño, pausa, tablas (límites, marcas, topes), jugadores
 * (inventario con casillas, congelar), contadores por uso (encender/apagar),
 * constructor de lotes con opId, NFT, migración (exportar/importar JSON y desde
 * la v2/v3), el tesoro (socios, repartos, multisend, retiros) y el despliegue.
 *
 * Seguridad de cada firma: revisión con todo lo que se va a enviar → simulación
 * (staticCall: el motivo del fallo se ve ANTES de pagar) → gas estimado +25 % →
 * tarifas con el margen de LitVM → el hash se apunta al momento (una tx enviada
 * nunca se envía dos veces) → se espera el recibo. Las acciones que no se
 * deshacen piden escribir una palabra. Nada de la cadena entra como HTML.
 * Los ABI salen de contrato-v4-abi.js (generado por Desktop/contrato-v4/compilar-v4.cjs).
 * ======================================================================== */
(function (root) {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const E = () => root.ethers;
  const t = (s) => (root.GFAdminUI && typeof root.GFAdminUI.t === 'function' ? root.GFAdminUI.t(s) : s);
  const lang = () => (root.GFAdminUI && root.GFAdminUI.language) || document.documentElement.lang || 'en';
  const ABI = root.GF_CONTRATOS_V4_ABI || null;
  const NATIVE = '0x0000000000000000000000000000000000000000';
  const ROLES = [[1, 'Admin'], [2, 'Operator'], [4, 'Guardian']];
  const FLAGS = [[1, 'Paused'], [2, 'NFT'], [4, 'Player transfer'], [8, 'No minting'], [16, 'Soulbound']];
  const LEGACY_ABI = [
    'function CONTRACT_VERSION() view returns (uint256)',
    'function totalInvoicesEver() view returns (uint256)',
    'function owner() view returns (address)',
    'function isAdmin(address) view returns (bool)',
  ];
  const ERC20_ABI = [
    'function approve(address,uint256) returns (bool)',
    'function allowance(address,address) view returns (uint256)',
    'function decimals() view returns (uint8)',
    'function symbol() view returns (string)',
  ];
  const CLAVE_CFG = 'gf_v4_consola_v1';   // { [chainId]: { custom, tesoro, desplegado:{…} } }
  const CLAVE_DIARIO = 'gf_v4_diario_v1';  // las últimas transacciones de esta consola
  const MARGEN_GAS = (g) => (g * 5n) / 4n + 20000n;

  const S = {
    wallet: null, account: '', chainId: 0, provider: null, red: null,
    addr: '', source: 'server', version: 0, items: null, legacy: null,
    owner: '', pending: '', roles: 0, ext: '', stats: null, sealed: false, tracking: false, paused: false,
    p: { owner: false, admin: false, operator: false, guardian: false },
    tipos: [], tiposGen: -1,
    t: null, tAddr: '', tOwner: '', tRoles: 0, tp: { owner: false, admin: false, operator: false, guardian: false },
    gen: 0, busy: false, tab: 'resumen', parar: false, importar: null,
  };

  // ------------------------------------------------------------------ utilidades
  function el(tag, attrs, ...kids) {
    const n = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') n.className = v;
        else if (k === 'text') n.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
        else if (k === 'dataset') Object.assign(n.dataset, v);
        else n.setAttribute(k, v === true ? '' : String(v));
      }
    }
    for (const k of kids.flat(Infinity)) {
      if (k == null || k === false) continue;
      n.append(k instanceof Node ? k : document.createTextNode(String(k)));
    }
    return n;
  }
  const vaciar = (n, ...kids) => { n.replaceChildren(); for (const k of kids.flat(Infinity)) if (k) n.append(k); return n; };
  const corto = (a) => (a && a.length > 12 ? a.slice(0, 6) + '…' + a.slice(-4) : a || '—');
  function num(v) {
    if (v == null || v === '') return '—';
    try { return BigInt(v).toLocaleString(lang()); } catch (_) { return String(v); }
  }
  const fecha = (s) => { const n = Number(s); return n > 0 ? new Date(n * 1000).toLocaleString(lang(), { dateStyle: 'short', timeStyle: 'short' }) : '—'; };
  const ahora = (ms) => new Date(ms).toLocaleString(lang(), { dateStyle: 'short', timeStyle: 'medium' });
  function etiquetaUso(b) { try { return E().decodeBytes32String(b) || '—'; } catch (_) { return String(b).slice(0, 18) + '…'; } }
  function casilla(c) {
    c = Number(c);
    if (!c) return '—';
    if (c >= 10001 && c <= 19999) return t('Chest') + ' #' + (c - 10000);
    if (c <= 9999) return t('Inventory') + ' #' + c;
    return '#' + c;
  }
  function chip(texto, tipo) { return el('span', { class: 'v4-chip', dataset: tipo ? { kind: tipo } : undefined, text: t(texto) }); }
  function chipsRoles(mask, esDueno) {
    const out = [];
    if (esDueno) out.push(chip('Owner', 'ok'));
    for (const [b, n] of ROLES) if (Number(mask) & b) out.push(chip(n, b === 4 ? 'warn' : 'ok'));
    if (!out.length) out.push(chip('No role'));
    return out;
  }
  function chipsFlags(f) {
    const out = [];
    for (const [b, n] of FLAGS) if (Number(f) & b) out.push(chip(n, b === 1 ? 'warn' : b === 16 ? 'danger' : 'ok'));
    return out.length ? out : [el('span', { class: 'v4-muted', text: '—' })];
  }
  function linkDir(a) {
    const href = root.GFRed && root.GFRed.direccion ? root.GFRed.direccion(a) : '';
    const span = { class: 'v4-mono', title: a, 'data-no-translate': true, text: corto(a) };
    return href ? el('a', { ...span, href, target: '_blank', rel: 'noopener noreferrer' }) : el('span', span);
  }
  function linkTx(h) {
    const href = root.GFRed && root.GFRed.tx ? root.GFRed.tx(h) : '';
    const span = { class: 'v4-mono', title: h, 'data-no-translate': true, text: corto(h) };
    return href ? el('a', { ...span, href, target: '_blank', rel: 'noopener noreferrer' }) : el('span', span);
  }
  function leer(clave, def) { try { const v = JSON.parse(root.localStorage.getItem(clave) || 'null'); return v == null ? def : v; } catch (_) { return def; } }
  function guardar(clave, v) { try { root.localStorage.setItem(clave, JSON.stringify(v)); } catch (_) { /* sin almacenamiento: se sigue */ } }
  function cfg() { const todo = leer(CLAVE_CFG, {}); return (todo && todo[S.chainId]) || {}; }
  function setCfg(cambios) { const todo = leer(CLAVE_CFG, {}) || {}; todo[S.chainId] = { ...(todo[S.chainId] || {}), ...cambios }; guardar(CLAVE_CFG, todo); }
  /** BigInt → texto para JSON y para la revisión. */
  function plano(v) {
    if (typeof v === 'bigint') return v.toString();
    if (Array.isArray(v)) return Array.from(v, plano);
    if (v && typeof v === 'object' && typeof v.toArray === 'function') return plano(v.toArray());
    return v;
  }

  // ------------------------------------------------------------------ validar
  function direccion(v, campo) {
    const s = String(v || '').trim();
    if (!E().isAddress(s)) throw new Error(t('Invalid address') + (campo ? ' · ' + t(campo) : ''));
    return E().getAddress(s);
  }
  function entero(v, campo, min = 0n, max = null) {
    const s = String(v == null ? '' : v).trim().replace(/[_\s,]/g, '');
    if (!/^\d+$/.test(s)) throw new Error(t('Write a whole number') + ' · ' + t(campo));
    const b = BigInt(s);
    if (b < min || (max != null && b > max)) throw new Error(t('Number out of range') + ' · ' + t(campo));
    return b;
  }
  function cantidad(v, decimales, campo) {
    const s = String(v == null ? '' : v).trim().replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(s)) throw new Error(t('Write an amount like 1.5') + ' · ' + t(campo));
    const w = E().parseUnits(s, decimales);
    if (w <= 0n) throw new Error(t('The amount must be greater than zero') + ' · ' + t(campo));
    return w;
  }
  function texto(v, campo, max = 64, vacio = false) {
    const s = String(v == null ? '' : v).trim();
    if (!vacio && !s) throw new Error(t('This field is required') + ' · ' + t(campo));
    if (new TextEncoder().encode(s).length > max) throw new Error(t('Too long') + ' · ' + t(campo));
    return s;
  }
  function etiqueta32(v, campo) {
    const s = String(v == null ? '' : v).trim();
    if (!s) return E().ZeroHash;
    if (new TextEncoder().encode(s).length > 31) throw new Error(t('At most 31 characters') + ' · ' + t(campo));
    return E().encodeBytes32String(s);
  }
  const opIdNuevo = () => E().hexlify(E().randomBytes(32));

  // ------------------------------------------------------------------ avisos
  let avisoReloj = null;
  function aviso(msg, tipo) {
    const n = $('v4-notice');
    clearTimeout(avisoReloj);
    if (!msg) { n.hidden = true; return; }
    n.hidden = false; n.dataset.kind = tipo || ''; n.textContent = msg;
    if (tipo === 'ok') avisoReloj = setTimeout(() => { n.hidden = true; }, 9000);
  }
  const fallo = (e) => aviso(motivo(e), 'error');
  /** El motivo de un error, en palabras (decodifica los errores del contrato). */
  function motivo(e, ifaces) {
    if (!e) return t('Unknown error');
    if (e.code === 4001 || e.code === 'ACTION_REJECTED' || /user rejected|denied transaction/i.test(e.message || '')) return t('You rejected it in the wallet.');
    const lista = ifaces || [S.items && S.items.interface, S.t && S.t.interface].filter(Boolean);
    const datos = [e.data, e.info && e.info.error && e.info.error.data, e.error && e.error.data, e.revert && e.revert.data];
    let dec = e.revert && e.revert.name ? e.revert : null;
    for (const d of datos) {
      if (dec) break;
      const hex = typeof d === 'string' ? d : d && typeof d.data === 'string' ? d.data : null;
      if (!hex || hex === '0x') continue;
      for (const i of lista) { try { const p = i.parseError(hex); if (p) { dec = p; break; } } catch (_) { /* otra */ } }
      const abi = E().AbiCoder.defaultAbiCoder();
      if (!dec && hex.startsWith('0x08c379a0')) { try { return String(abi.decode(['string'], '0x' + hex.slice(10))[0]); } catch (_) { /* nada */ } }
      if (!dec && hex.startsWith('0x4e487b71')) { try { return t('Arithmetic or internal error') + ' (panic 0x' + abi.decode(['uint256'], '0x' + hex.slice(10))[0].toString(16) + ')'; } catch (_) { /* nada */ } }
    }
    if (dec) {
      if (dec.name === 'BatchCallFailed') {
        let dentro = '';
        try { dentro = motivo({ data: dec.args[1] }, lista); } catch (_) { /* nada */ }
        return t('Call') + ' #' + (Number(dec.args[0]) + 1) + ' ' + t('of the batch failed') + ': ' + dentro;
      }
      return explicar(dec.name, dec.args);
    }
    return e.shortMessage || e.reason || e.message || String(e);
  }
  const EXPLICAR = {
    Unauthorized: 'Your wallet does not have the role needed for this.',
    OwnableUnauthorizedAccount: 'Only the owner can do this.',
    ContractPaused: 'The contract is paused.',
    TipoNotConfigured: 'That table does not exist or is retired.',
    ExceedsTipoLimit: 'It goes over the table limit.',
    InvoiceWouldExceedPerInvoiceLimit: 'It goes over the per-invoice limit.',
    InsufficientQuantity: 'There is not enough quantity.',
    MigrationAlreadySealed: 'The migration is sealed: nothing more can be imported.',
    UserIsFrozen: 'That player is frozen.',
    ExceedsUserCap: 'It goes over the per-player cap of the table.',
    TooManyInvoices: 'The player already has the maximum number of invoices of that table.',
    NftMustBeOne: 'An NFT table must have 1 per invoice.',
    NftFlagLocked: 'The NFT flag only changes while the table is empty.',
    OpAlreadyExecuted: 'That operation id was already applied. For a different batch, press «New id».',
    StateMismatch: 'The invoice is no longer as expected; nothing was applied.',
    NestedBatch: 'A batch cannot contain another batch.',
    BatchTooLarge: 'Too many items in one transaction (maximum 200).',
    CannotRenounceOwnership: 'Ownership cannot be renounced.',
    BadRoles: 'Invalid roles.', BadFlags: 'Invalid flags.', BadExtension: 'That is not a v4 extension.',
    SharesTooHigh: 'The partner shares would add up to more than 100 %.',
    TooManyPartners: 'There are already 50 partners.',
    PartnerNotFound: 'That account is not a partner.',
    NothingToWithdraw: 'There is nothing to withdraw.',
    InsufficientFree: 'The free balance is not enough.',
    ValueMismatch: 'The amount sent must equal the sum of the payments.',
    ZeroAddress: 'An address is empty.', ZeroAmount: 'An amount is zero.', LengthMismatch: 'The lists have different lengths.',
    TipoLimitZero: 'The limit cannot be zero.', PerInvoiceLimitTooLow: 'The per-invoice limit cannot be zero.',
    RoyaltyTooHigh: 'Royalty above 100 %.', TipoIsPaused: 'That table is paused.', TipoMintClosed: 'That table does not mint anymore.',
    TipoIsSoulbound: 'That table is soulbound.', NotOwnerNorApproved: 'Not the owner nor approved.', TransferFailed: 'The transfer failed.',
  };
  function explicar(nombre, args) {
    const base = EXPLICAR[nombre] ? t(EXPLICAR[nombre]) : nombre;
    const extra = args && args.length ? ' (' + plano(Array.from(args)).map((x) => String(x)).join(', ').slice(0, 160) + ')' : '';
    return base + ' [' + nombre + ']' + extra;
  }

  // ------------------------------------------------------------------ cartera y red
  function carteraDisponible() {
    try { const s = root.GFAdminSession; if (s && typeof s.provider === 'function') { const p = s.provider(); if (p) return p; } } catch (_) { /* nada */ }
    return root.ethereum || null;
  }
  function pintarConexion(estado, detalle) {
    $('v4-dot').dataset.state = estado;
    $('v4-conn-state').textContent = t(estado === 'ok' ? 'Connected' : estado === 'warn' ? 'Wrong network' : estado === 'error' ? 'Not available' : 'Wallet not connected');
    $('v4-conn-detail').textContent = detalle || '';
  }
  async function conectar(interactivo) {
    const w = carteraDisponible();
    if (!w) { pintarConexion('error', t('No wallet detected. Install MetaMask or open this page from the control center.')); return false; }
    if (S.wallet !== w) {
      if (S.wallet && S.wallet.removeListener) { S.wallet.removeListener('accountsChanged', alCambiarCartera); S.wallet.removeListener('chainChanged', alCambiarCartera); }
      S.wallet = w;
      if (w.on) { w.on('accountsChanged', alCambiarCartera); w.on('chainChanged', alCambiarCartera); }
    }
    let cuentas = [];
    try { cuentas = await w.request({ method: interactivo ? 'eth_requestAccounts' : 'eth_accounts' }); }
    catch (e) { pintarConexion('error', motivo(e)); return false; }
    S.account = cuentas && cuentas[0] ? E().getAddress(cuentas[0]) : '';
    S.chainId = Number(await w.request({ method: 'eth_chainId' }));
    S.red = root.GFRed ? await root.GFRed.listo() : null;
    S.provider = new (E().BrowserProvider)(w, undefined, { cacheTimeout: -1 });
    const nombreRed = S.red ? S.red.nombre + ' (' + S.red.chainId + ')' : String(S.chainId);
    $('v4-connect').hidden = !!S.account;
    if (S.red && S.chainId !== S.red.chainId) {
      $('v4-switch').hidden = false;
      $('v4-switch').textContent = t('Switch to') + ' ' + S.red.nombre;
      pintarConexion('warn', t('The wallet is on chain') + ' ' + S.chainId + ' · ' + t('the game uses') + ' ' + nombreRed);
      return false;
    }
    $('v4-switch').hidden = true;
    pintarConexion(S.account ? 'ok' : 'idle', S.account ? corto(S.account) + ' · ' + nombreRed : t('Connect the wallet to read and sign.'));
    return !!S.account;
  }
  function alCambiarCartera() { S.gen++; S.items = null; S.t = null; arrancar(false); }
  async function cambiarRed() {
    if (!S.wallet || !S.red) return;
    try { await S.wallet.request({ method: 'wallet_switchEthereumChain', params: [{ chainId: S.red.chainIdHex }] }); }
    catch (e) {
      if (e && (e.code === 4902 || /unrecognized|not added/i.test(e.message || ''))) {
        try { await S.wallet.request({ method: 'wallet_addEthereumChain', params: [root.GFRed.paraWallet()] }); }
        catch (e2) { fallo(e2); return; }
      } else { fallo(e); return; }
    }
    await arrancar(false);
  }
  /** El firmante, comprobando que nada cambió desde que se preparó la operación. */
  async function firmante(gen) {
    if (gen !== S.gen) throw new Error(t('The wallet or the contract changed. Review it again.'));
    const cuentas = await S.wallet.request({ method: 'eth_accounts' });
    if (!cuentas || !cuentas[0] || E().getAddress(cuentas[0]) !== S.account) throw new Error(t('The wallet account changed.'));
    const cadena = Number(await S.wallet.request({ method: 'eth_chainId' }));
    if (cadena !== S.chainId || (S.red && cadena !== S.red.chainId)) throw new Error(t('The wallet network changed.'));
    if (root.GFRed && root.GFRed.asegurarRpcCartera) await root.GFRed.asegurarRpcCartera(S.wallet, { idioma: lang() === 'es' ? 'es' : 'en' });
    return S.provider.getSigner(S.account);
  }
  /* Las tarifas de LitVM (igual que colecciones.js): la base más alta de los últimos 20
     bloques ×4 (o el gasPrice ×3) con margen doble. Solo se paga la base real del bloque. */
  async function tarifas() {
    try {
      let base = 0n, gas = 0n, tip = 0n;
      try { const h = await S.provider.send('eth_feeHistory', ['0x14', 'latest', []]); for (const v of (h && h.baseFeePerGas) || []) { const b = BigInt(v); if (b > base) base = b; } } catch (_) { /* nada */ }
      try { gas = BigInt(await S.provider.send('eth_gasPrice', [])); } catch (_) { /* nada */ }
      try { tip = BigInt(await S.provider.send('eth_maxPriorityFeePerGas', [])); } catch (_) { /* nada */ }
      if (!base && !gas) return {};
      let max = base * 4n; if (gas * 3n > max) max = gas * 3n; if (max < 50000000n) max = 50000000n;
      return { maxFeePerGas: max * 2n + tip, maxPriorityFeePerGas: tip };
    } catch (_) { return {}; }
  }

  // ------------------------------------------------------------------ diario
  function diario() { const d = leer(CLAVE_DIARIO, []); return Array.isArray(d) ? d : []; }
  function apuntar(entrada) {
    const d = diario();
    const i = d.findIndex((x) => x.hash === entrada.hash);
    if (i >= 0) d[i] = { ...d[i], ...entrada }; else d.unshift(entrada);
    guardar(CLAVE_DIARIO, d.slice(0, 150));
    if (S.tab === 'actividad') pintarActividad();
  }

  // ------------------------------------------------------------------ revisar y enviar
  let revisarResolver = null;
  /** Diálogo con TODO lo que se va a firmar. `palabra`: hay que escribirla para seguir. */
  function revisar({ titulo, lista, args, peligro, palabra, ok }) {
    // La palabra de confirmación, en el idioma de la página (SEAL → SELLAR); se compara sin
    // mayúsculas ni espacios de más.
    palabra = palabra ? t(palabra).toUpperCase() : '';
    $('v4-review-title').textContent = titulo;
    vaciar($('v4-review-list'), (lista || []).flatMap(([k, v]) => [el('dt', { text: t(k) }), el('dd', { class: /^0x/.test(String(v)) ? 'v4-mono' : '', 'data-no-translate': /^0x/.test(String(v)) ? true : null, text: String(v) })]));
    $('v4-review-args').textContent = args === undefined ? '' : JSON.stringify(plano(args), null, 1).slice(0, 6000);
    $('v4-review-danger').hidden = !peligro; $('v4-review-danger').textContent = peligro ? t(peligro) : '';
    $('v4-review-word-wrap').hidden = !palabra;
    $('v4-review-word').value = '';
    $('v4-review-word-label').textContent = palabra ? t('To confirm, type') + ' ' + palabra : '';
    $('v4-review-ok').textContent = t(ok || 'Sign and send');
    $('v4-review-ok').disabled = !!palabra;
    $('v4-review').returnValue = '';
    $('v4-review').showModal();
    return new Promise((res) => { revisarResolver = { res, palabra }; });
  }
  const palabraEscrita = () => $('v4-review-word').value.trim().toUpperCase();
  $('v4-review-word').addEventListener('input', () => {
    const r = revisarResolver;
    $('v4-review-ok').disabled = !!(r && r.palabra && palabraEscrita() !== r.palabra);
  });
  $('v4-review').addEventListener('close', () => {
    const r = revisarResolver; revisarResolver = null;
    if (r) r.res($('v4-review').returnValue === 'ok' && (!r.palabra || palabraEscrita() === r.palabra));
  });

  function ocupado(si) {
    if (S.busy === si) return;
    S.busy = si;
    document.body.toggleAttribute('data-busy', si);
    // «Parar» sigue vivo: es lo único que se puede pulsar en mitad de una serie.
    document.querySelectorAll('.v4-panel .v4-btn:not(#v4-progress-stop), .v4-contract-bar .v4-btn').forEach((b) => { if (si) { b.dataset.wasDisabled = b.disabled ? '1' : ''; b.disabled = true; } else if (b.dataset.wasDisabled !== undefined) { b.disabled = b.dataset.wasDisabled === '1'; delete b.dataset.wasDisabled; } });
    if (!si) permisos();
  }
  function contrato(cual) { return cual === 'tesoro' ? S.t : cual && cual.target ? cual : S.items; }
  /** Lo mínimo para leer: cartera conectada y, si se pide, el contrato o el tesoro cargados. */
  function requiere(que) {
    if (!S.provider || !S.account) throw new Error(t('Connect the wallet first.'));
    if (que === 'items' && !S.items) throw new Error(t('Load a v4 contract first.'));
    if (que === 'tesoro' && !S.t) throw new Error(t('Load the treasury first.'));
  }
  /** Espera el recibo y lo apunta; un revert o un reemplazo hecho en la cartera también quedan apuntados. */
  async function esperar(tx) {
    let rc;
    try { rc = await tx.wait(1); } catch (e) {
      if (e && e.code === 'TRANSACTION_REPLACED' && !e.cancelled && e.receipt) rc = e.receipt;
      else if (e && e.code === 'TRANSACTION_REPLACED') {
        apuntar({ hash: tx.hash, estado: 'reverted', reemplazo: e.replacement ? e.replacement.hash : '' });
        throw new Error(t('The transaction was cancelled or replaced in the wallet.'));
      } else if (e && e.receipt) rc = e.receipt;
      else throw e;
    }
    apuntar({ hash: tx.hash, estado: rc.status === 1 ? 'ok' : 'reverted', bloque: rc.blockNumber, gas: String(rc.gasUsed),
      ...(rc.hash && rc.hash !== tx.hash ? { reemplazo: rc.hash } : {}), ...(rc.contractAddress ? { contrato: rc.contractAddress } : {}) });
    if (rc.status !== 1) throw new Error(t('The transaction reverted.'));
    S.tiposGen = -1;   // algo cambió en la cadena: la caché de tablas ya no vale
    return rc;
  }

  /** Simula, estima, firma y espera una llamada. Devuelve el recibo (o null si se cancela).
   *  `serie`: la llama enviarSerie, que ya revisó, bloqueó la página y fijó la generación. */
  async function enviar({ cual, fn, args = [], valor, titulo, detalle = [], peligro, palabra, sinRevisar, serie }) {
    if (S.busy && !serie) throw new Error(t('Another transaction is in progress.'));
    const c = contrato(cual);
    if (!c) throw new Error(t('Load a contract first.'));
    const gen = serie ? serie.gen : S.gen;
    const frag = c.interface.getFunction(fn);
    if (!frag) throw new Error('ABI: ' + fn);
    if (!sinRevisar) {
      const lista = [['Contract', c.target], ['Function', frag.format('sighash')], ['From', S.account], ['Network', S.red ? S.red.nombre + ' (' + S.chainId + ')' : String(S.chainId)], ...detalle];
      if (valor) lista.push(['Value sent', E().formatEther(valor) + ' ' + (S.red ? S.red.moneda.simbolo : '')]);
      if (!(await revisar({ titulo, lista, args, peligro, palabra }))) return null;
    }
    if (!serie) ocupado(true);
    try {
      const signer = await firmante(gen);
      const f = c.connect(signer).getFunction(fn);
      const extra = valor ? { value: valor } : {};
      try { await f.staticCall(...args, extra); } catch (e) { throw new Error(t('The simulation failed, nothing was sent') + ': ' + motivo(e)); }
      let gas;
      try { gas = await f.estimateGas(...args, extra); } catch (e) { throw new Error(t('The gas estimate failed') + ': ' + motivo(e)); }
      const tx = await f(...args, { ...extra, ...(await tarifas()), gasLimit: MARGEN_GAS(gas) });
      apuntar({ hash: tx.hash, titulo, fn: frag.name, contrato: c.target, chainId: S.chainId, estado: 'pending', en: Date.now() });
      aviso(t('Transaction sent') + ' · ' + corto(tx.hash) + ' · ' + t('waiting for the receipt…'));
      const rc = await esperar(tx);
      aviso(t('Confirmed in block') + ' ' + rc.blockNumber + ' · ' + titulo, 'ok');
      return rc;
    } finally { if (!serie) ocupado(false); }
  }

  /** Varias transacciones con UNA revisión (migraciones). Para si falla o se pulsa Parar.
   *  La página queda bloqueada toda la serie: nada se cuela entre dos pasos. */
  async function enviarSerie({ titulo, pasos, detalle = [], peligro, palabra, alPaso }) {
    if (S.busy) throw new Error(t('Another transaction is in progress.'));
    if (!pasos.length) { aviso(t('Nothing to send.'), 'ok'); return 0; }
    const serie = { gen: S.gen };
    const lista = [['Contract', contrato(pasos[0].cual).target], ['Transactions', String(pasos.length)], ['From', S.account], ...detalle];
    if (!(await revisar({ titulo, lista, args: pasos.slice(0, 3).map((p) => [p.fn, ...p.args.map((a) => (Array.isArray(a) && a.length > 4 ? '[' + a.length + ' items]' : a))]), peligro, palabra, ok: 'Sign them one by one' }))) return 0;
    S.parar = false;
    ocupado(true);
    progreso(0, pasos.length, '');
    let hechos = 0;
    try {
      for (let i = 0; i < pasos.length; i++) {
        if (S.parar) { aviso(t('Stopped by you at step') + ' ' + (i + 1) + '/' + pasos.length, 'error'); break; }
        const p = pasos[i];
        progreso(i, pasos.length, (p.etiqueta || p.fn) + '…');
        const rc = await enviar({ ...p, titulo: titulo + ' · ' + (i + 1) + '/' + pasos.length, sinRevisar: true, serie });
        if (!rc) break;
        hechos++;
        if (alPaso) alPaso(i, rc);
      }
    } catch (e) { aviso(t('Stopped at step') + ' ' + (hechos + 1) + '/' + pasos.length + ': ' + motivo(e), 'error'); }
    finally {
      ocupado(false);
      progreso(hechos, pasos.length, hechos + '/' + pasos.length + ' ' + t('done'));
      setTimeout(() => { $('v4-progress').hidden = true; }, 6000);
    }
    if (hechos === pasos.length) aviso(t('All transactions confirmed') + ' (' + hechos + ').', 'ok');
    return hechos;
  }
  function progreso(i, n, txt) {
    $('v4-progress').hidden = false;
    $('v4-progress-fill').style.width = (n ? Math.round((100 * i) / n) : 0) + '%';
    $('v4-progress-text').textContent = txt;
  }
  $('v4-progress-stop').addEventListener('click', () => { S.parar = true; });

  // ------------------------------------------------------------------ formulario genérico
  let formResolver = null;
  /** Pide datos. `validar(valores)` devuelve lo listo para enviar o lanza (el error se ve y el diálogo sigue). */
  function pedir({ titulo, campos, ok, validar }) {
    $('v4-form-title').textContent = titulo;
    $('v4-form-ok').textContent = t(ok || 'Continue');
    $('v4-form-error').hidden = true;
    const caja = $('v4-form-fields'); caja.replaceChildren();
    for (const c of campos) {
      let control;
      if (c.tipo === 'checkbox') {
        control = el('label', { class: 'v4-check' }, el('input', { type: 'checkbox', id: 'v4f-' + c.id, checked: !!c.valor }), ' ', t(c.etiqueta));
        caja.append(control);
      } else if (c.tipo === 'flags') {
        const fila = el('div', { class: 'v4-checks', id: 'v4f-' + c.id });
        for (const [b, n] of FLAGS) fila.append(el('label', null, el('input', { type: 'checkbox', value: String(b), checked: !!(Number(c.valor) & b) }), ' ', t(n)));
        caja.append(el('div', { class: 'v4-field' }, el('span', { text: t(c.etiqueta) }), fila));
      } else if (c.tipo === 'select') {
        const sel = el('select', { id: 'v4f-' + c.id });
        for (const [v, l] of c.opciones) sel.append(el('option', { value: v, selected: String(v) === String(c.valor), text: t(l) }));
        caja.append(el('label', { class: 'v4-field' }, el('span', { text: t(c.etiqueta) }), sel));
      } else {
        const atr = { id: 'v4f-' + c.id, value: c.valor == null ? '' : String(c.valor), class: c.mono ? 'v4-mono' : null, maxlength: c.max || null, inputmode: c.num ? 'numeric' : null, spellcheck: 'false', autocomplete: 'off', placeholder: c.ph || null };
        control = c.tipo === 'textarea' ? el('textarea', { ...atr, rows: 5 }) : el('input', atr);
        if (c.tipo === 'textarea') control.value = c.valor == null ? '' : String(c.valor);
        caja.append(el('label', { class: 'v4-field' }, el('span', { text: t(c.etiqueta) }), control));
      }
      if (c.ayuda) caja.append(el('p', { class: 'v4-small v4-muted', text: t(c.ayuda) }));
    }
    $('v4-form-dialog').returnValue = '';
    $('v4-form-dialog').showModal();
    return new Promise((res) => { formResolver = { res, campos, validar }; });
  }
  function valoresForm(campos) {
    const v = {};
    for (const c of campos) {
      const n = $('v4f-' + c.id);
      if (c.tipo === 'checkbox') v[c.id] = n.checked;
      else if (c.tipo === 'flags') v[c.id] = Array.from(n.querySelectorAll('input:checked')).reduce((a, x) => a | Number(x.value), 0);
      else v[c.id] = n.value;
    }
    return v;
  }
  $('v4-form-el').addEventListener('submit', (e) => {
    const r = formResolver;
    if (!r || !e.submitter || e.submitter.value !== 'ok') return;
    try { r.listo = r.validar ? r.validar(valoresForm(r.campos)) : valoresForm(r.campos); }
    catch (err) { e.preventDefault(); $('v4-form-error').hidden = false; $('v4-form-error').textContent = err.message || String(err); }
  });
  $('v4-form-dialog').addEventListener('close', () => {
    const r = formResolver; formResolver = null;
    if (r) r.res($('v4-form-dialog').returnValue === 'ok' ? r.listo : null);
  });

  // ------------------------------------------------------------------ permisos
  function permisos() {
    const p = S.p, tp = S.tp, hayItems = !!S.items, hayT = !!S.t;
    const nombre = { owner: 'Owner', admin: 'Admin', operator: 'Operator', guardian: 'Guardian' };
    document.querySelectorAll('[data-needs]').forEach((b) => {
      const ok = hayItems && p[b.dataset.needs];
      if (S.busy) return;
      b.disabled = !ok;
      b.title = ok ? '' : hayItems ? t('Needs the role') + ': ' + t(nombre[b.dataset.needs]) : t('Load a v4 contract first.');
    });
    document.querySelectorAll('[data-tneeds]').forEach((b) => {
      const ok = hayT && tp[b.dataset.tneeds];
      if (S.busy) return;
      b.disabled = !ok;
      b.title = ok ? '' : t('Needs the role') + ': ' + t(nombre[b.dataset.tneeds]);
    });
    if (!S.busy) {
      $('v4-owner-accept').disabled = !(hayItems && S.pending && S.account && S.pending === S.account);
      $('v4-roles-renounce').disabled = !(hayItems && S.roles);
      $('v4-imp-run').disabled = !(hayItems && p.owner && S.importar && !S.sealed);
      $('v4-to-withdraw').disabled = !hayT;
      $('v4-tr-deposit').disabled = !hayT;
      // Multisend desde la cartera = operador; pagar con el saldo libre del tesoro = admin.
      const libre = $('v4-ms-from').value === 'free';
      $('v4-ms-send').disabled = !(hayT && (libre ? tp.admin : tp.operator));
      $('v4-ms-send').title = $('v4-ms-send').disabled && hayT ? t('Needs the role') + ': ' + t(libre ? 'Admin' : 'Operator') : '';
    }
  }
  function calcularPermisos(owner, roles, account) {
    const o = !!account && owner === account;
    return { owner: o, admin: o || !!(roles & 1), operator: o || !!(roles & 3), guardian: o || !!(roles & 5) };
  }

  // ------------------------------------------------------------------ cargar el contrato
  function direccionElegida() {
    if (S.source === 'server') return S.red && S.red.contratos ? S.red.contratos.items : '';
    return String($('v4-address').value || '').trim();
  }
  async function cargarContrato() {
    const gen = ++S.gen;
    aviso('');
    S.items = null; S.legacy = null; S.version = 0; S.tipos = []; S.tiposGen = -1;
    S.p = calcularPermisos('', 0, '');
    permisos();
    const addr = direccionElegida();
    if (!S.provider || !S.account) { pintarResumen(); return; }
    if (!E().isAddress(addr)) { aviso(t('Write a valid contract address.'), 'error'); pintarResumen(); return; }
    S.addr = E().getAddress(addr);
    const code = await S.provider.getCode(S.addr);
    if (gen !== S.gen) return;
    if (!code || code === '0x') { aviso(t('There is no contract at this address on this network.'), 'error'); pintarResumen(); return; }
    const leg = new (E().Contract)(S.addr, LEGACY_ABI, S.provider);
    let v = 0;
    try { v = Number(await leg.CONTRACT_VERSION()); } catch (_) { v = 2; }
    if (gen !== S.gen) return;
    S.version = v; S.legacy = leg;
    if (v < 4) {
      aviso(t('This contract is version') + ' ' + v + '. ' + t('The v4 console needs a v4 contract: deploy one and migrate from this one (Migration tab).'), 'error');
      pintarResumen();
      return;
    }
    if (!ABI) { aviso(t('contrato-v4-abi.js did not load.'), 'error'); return; }
    S.items = new (E().Contract)(S.addr, ABI.InvoiceSystemV4.abi, S.provider);
    await refrescarEstado(gen);
  }
  async function refrescarEstado(gen = S.gen) {
    if (!S.items) return;
    const c = S.items;
    const [owner, pending, roles, ext, st, legacySrc] = await Promise.all([
      c.owner(), c.pendingOwner(), c.rolesOf(S.account), c.EXTENSION(), c.stats(), c.legacySource(),
    ]);
    if (gen !== S.gen) return;
    S.owner = E().getAddress(owner); S.pending = pending === NATIVE ? '' : E().getAddress(pending);
    S.roles = Number(roles); S.ext = ext; S.stats = st; S.legacySrc = legacySrc;
    S.sealed = !!st.sealed_; S.tracking = !!st.tracking; S.paused = !!st.isPaused;
    S.p = calcularPermisos(S.owner, S.roles, S.account);
    permisos();
    pintarResumen();
    await cargarPestana(S.tab);
  }

  // ------------------------------------------------------------------ RESUMEN
  function tarjeta(titulo, ...valor) { return el('div', { class: 'v4-card' }, el('span', { text: t(titulo) }), el('strong', null, ...valor)); }
  function cifra(titulo, v) { return el('div', { class: 'v4-stat' }, el('strong', { text: num(v) }), el('span', { text: t(titulo) })); }
  function pintarResumen() {
    const cards = $('v4-cards'), stats = $('v4-stats');
    if (!S.items) {
      vaciar(cards, tarjeta('Contract', S.addr ? linkDir(S.addr) : '—'), tarjeta('Version', S.version ? String(S.version) : '—'));
      vaciar(stats);
      if (S.legacy && S.version && S.version < 4) {
        S.legacy.totalInvoicesEver().then((n) => vaciar(stats, cifra('Invoices ever', n))).catch(() => {});
      }
      return;
    }
    const st = S.stats;
    vaciar(cards,
      tarjeta('Contract', linkDir(S.addr), ' ', chip(S.source === 'server' ? 'Server contract' : 'Custom address', S.source === 'server' ? 'ok' : 'warn')),
      tarjeta('Version', String(st.version), ' · ', el('span', { class: 'v4-muted v4-small', text: t('extension') + ' ' }), linkDir(S.ext)),
      tarjeta('Owner', linkDir(S.owner), S.pending ? el('span', { class: 'v4-small v4-muted' }, ' · ' + t('pending') + ' ', linkDir(S.pending)) : null),
      tarjeta('Connected wallet', linkDir(S.account), ' ', chipsRoles(S.roles, S.p.owner)),
      tarjeta('State', S.paused ? chip('Paused', 'danger') : chip('Running', 'ok')),
      tarjeta('Usage counter', S.tracking ? chip('On', 'ok') : chip('Off')),
      tarjeta('Migration', S.sealed ? chip('Sealed', 'ok') : chip('Open', 'warn'), S.legacySrc && S.legacySrc !== NATIVE ? el('span', { class: 'v4-small v4-muted' }, ' · ' + t('from') + ' ', linkDir(S.legacySrc)) : null));
    vaciar(stats,
      cifra('Invoices ever', st.invoicesEver), cifra('Accounts created', st.accounts), cifra('Transactions counted', st.txs),
      cifra('Operations counted', st.ops), cifra('Tables', st.tipos), cifra('Accounts with a role', st.roleHolders), cifra('Uses counted', st.usageTags));
    const txt = t(S.tracking ? 'Turn usage counter off' : 'Turn usage counter on');
    $('v4-tracking-toggle-1').textContent = txt;
    $('v4-tracking-toggle').textContent = t(S.tracking ? 'Turn off' : 'Turn on');
    $('v4-pause').hidden = S.paused; $('v4-unpause').hidden = !S.paused;
  }
  async function alternarContador() {
    const encender = !S.tracking;
    const rc = await enviar({ fn: 'setUsageTracking', args: [encender], titulo: t(encender ? 'Turn the usage counter on' : 'Turn the usage counter off') });
    if (rc) await refrescarEstado();
  }

  // ------------------------------------------------------------------ ROLES
  async function cargarRoles() {
    const [cuentas, roles] = await S.items.roleMembers();
    const body = $('v4-roles-body');
    const filas = Array.from(cuentas).map((a, i) => el('tr', null,
      el('td', null, linkDir(a)),
      el('td', null, chipsRoles(Number(roles[i]), false)),
      el('td', { class: 'v4-row-actions' },
        el('button', { class: 'v4-btn v4-mini', type: 'button', 'data-needs': 'owner', onclick: () => { $('v4-role-addr').value = a; marcarRoles(Number(roles[i])); $('v4-role-addr').focus(); }, text: t('Edit') }),
        ' ',
        el('button', { class: 'v4-btn v4-mini v4-danger', type: 'button', 'data-needs': 'owner', onclick: () => guardarRoles(a, 0).catch(fallo), text: t('Remove') }))));
    vaciar(body, filas.length ? filas : el('tr', { class: 'v4-empty' }, el('td', { colspan: 3, text: t('Only the owner, no other roles yet.') })));
    vaciar($('v4-owner-info'), el('dt', { text: t('Owner') }), el('dd', null, linkDir(S.owner)), el('dt', { text: t('Pending owner') }), el('dd', null, S.pending ? linkDir(S.pending) : '—'));
    permisos();
  }
  function marcarRoles(mask) { document.querySelectorAll('#v4-role-checks input').forEach((x) => { x.checked = !!(mask & Number(x.value)); }); }
  async function guardarRoles(addr, mask) {
    const a = direccion(addr, 'Account');
    const nombres = ROLES.filter(([b]) => mask & b).map(([, n]) => t(n)).join(', ') || t('none');
    const rc = await enviar({ fn: 'setRoles', args: [a, mask], titulo: t('Roles of') + ' ' + corto(a) + ': ' + nombres,
      peligro: mask === 0 ? 'This account will lose all its roles.' : mask & 1 ? 'An admin can change tables, freeze players and resume the contract.' : null });
    if (rc) { await refrescarEstado(); }
  }

  // ------------------------------------------------------------------ TABLAS
  async function cargarTipos(forzar) {
    if (!forzar && S.tiposGen === S.gen) return S.tipos;
    const n = Number(await S.items.tipoCount());
    const lista = [];
    for (let i = 0; i < n; i += 100) lista.push(...Array.from(await S.items.getTiposPage(i, 100)));
    S.tipos = lista.map((x) => ({
      name: x.name, limit: x.limit, perInvoiceLimit: x.perInvoiceLimit, totalQuantity: x.totalQuantity, invoiceCount: x.invoiceCount,
      totalBurned: x.totalBurned, totalMinted: x.totalMinted, maxPerUser: x.maxPerUser, flags: Number(x.flags),
      maxInvoicesPerUser: x.maxInvoicesPerUser, exists: x.exists, royaltyReceiver: x.royaltyReceiver, royaltyBps: Number(x.royaltyBps),
      createdAt: x.createdAt, updatedAt: x.updatedAt, ops: x.ops,
    }));
    S.tiposGen = S.gen;
    return S.tipos;
  }
  async function pintarTipos(forzar) {
    if (!S.items) return;
    await cargarTipos(forzar);
    const q = String($('v4-tipo-search').value || '').trim().toLowerCase();
    const lista = S.tipos.filter((x) => !q || x.name.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name));
    $('v4-tipo-count').textContent = lista.length + ' / ' + S.tipos.length + ' ' + t('tables');
    const filas = lista.map((x) => el('tr', null,
      el('td', { 'data-no-translate': true }, el('strong', { text: x.name })),
      el('td', null, x.exists ? chip('Active', 'ok') : chip('Retired', 'danger')),
      el('td', { class: 'v4-num' }, num(x.totalQuantity) + ' / ' + num(x.limit)),
      el('td', { class: 'v4-num', text: num(x.perInvoiceLimit) }),
      el('td', { class: 'v4-num', text: num(x.invoiceCount) }),
      el('td', { class: 'v4-num', text: num(x.totalBurned) }),
      el('td', { class: 'v4-num', text: num(x.totalMinted) }),
      el('td', null, chipsFlags(x.flags)),
      el('td', { class: 'v4-small' }, (x.maxInvoicesPerUser ? num(x.maxInvoicesPerUser) + ' ' + t('invoices') : '') + (x.maxInvoicesPerUser && x.maxPerUser ? ' · ' : '') + (x.maxPerUser ? num(x.maxPerUser) + ' ' + t('units') : '') || '—'),
      el('td', { class: 'v4-num', text: num(x.ops) }),
      el('td', { class: 'v4-small', text: fecha(x.updatedAt) }),
      el('td', { class: 'v4-row-actions' },
        el('button', { class: 'v4-btn v4-mini', type: 'button', 'data-needs': 'operator', onclick: () => editarLimites(x).catch(fallo), text: t('Limits') }), ' ',
        el('button', { class: 'v4-btn v4-mini', type: 'button', 'data-needs': 'admin', onclick: () => configurarTipo(x).catch(fallo), text: t('Configure') }), ' ',
        x.exists ? el('button', { class: 'v4-btn v4-mini v4-danger', type: 'button', 'data-needs': 'admin', onclick: () => retirarTipo(x).catch(fallo), text: t('Retire') }) : null)));
    vaciar($('v4-tipo-body'), filas.length ? filas : el('tr', { class: 'v4-empty' }, el('td', { colspan: 12, text: t('No tables.') })));
    permisos();
  }
  async function editarLimites(x) {
    const nuevo = !x;
    const r = await pedir({
      titulo: nuevo ? t('New table') : t('Limits of') + ' ' + x.name,
      campos: [
        { id: 'nombre', etiqueta: 'Table name', valor: nuevo ? '' : x.name, max: 64, ph: 'madera' },
        { id: 'limite', etiqueta: 'Total limit (all players)', valor: nuevo ? '' : String(x.limit), num: true },
        { id: 'por', etiqueta: 'Limit per invoice', valor: nuevo ? '' : String(x.perInvoiceLimit), num: true, ayuda: 'An operator can create tables and raise limits; lowering them or reactivating a retired table needs an admin.' },
      ],
      validar: (v) => ({ nombre: texto(v.nombre, 'Table name', 64), limite: entero(v.limite, 'Total limit', 1n), por: entero(v.por, 'Limit per invoice', 1n) }),
    });
    if (!r) return;
    const baja = x && (r.limite < x.limit || r.por < x.perInvoiceLimit);
    const rc = await enviar({ fn: 'setLimit', args: [r.nombre, r.limite, r.por], titulo: (nuevo ? t('Create table') : t('Change limits of')) + ' ' + r.nombre,
      detalle: x ? [['Before', num(x.limit) + ' / ' + num(x.perInvoiceLimit)], ['After', num(r.limite) + ' / ' + num(r.por)]] : [],
      peligro: baja ? 'You are LOWERING a limit. Invoices above it stay, but nothing new above the new limit.' : null });
    if (rc) await pintarTipos(true);
  }
  async function configurarTipo(x) {
    const r = await pedir({
      titulo: t('Configure') + ' ' + x.name,
      campos: [
        { id: 'flags', tipo: 'flags', etiqueta: 'Flags', valor: x.flags },
        { id: 'maxInv', etiqueta: 'Maximum invoices per player (0 = no cap)', valor: String(x.maxInvoicesPerUser), num: true },
        { id: 'maxQty', etiqueta: 'Maximum quantity per player (0 = no cap)', valor: String(x.maxPerUser), num: true, ayuda: 'NFT only while the table is empty, with 1 per invoice. Player transfer lets owners move their NFT; Soulbound forbids any transfer to another account.' },
      ],
      validar: (v) => ({ flags: v.flags, maxInv: entero(v.maxInv, 'Maximum invoices per player', 0n, 2n ** 64n - 1n), maxQty: entero(v.maxQty, 'Maximum quantity per player') }),
    });
    if (!r) return;
    const rc = await enviar({ fn: 'configureTipo', args: [x.name, r.flags, r.maxInv, r.maxQty], titulo: t('Configure') + ' ' + x.name,
      detalle: [['Flags', FLAGS.filter(([b]) => r.flags & b).map(([, n]) => t(n)).join(', ') || '—']] });
    if (rc) await pintarTipos(true);
  }
  async function retirarTipo(x) {
    const rc = await enviar({ fn: 'deprecateTipo', args: [x.name], titulo: t('Retire table') + ' ' + x.name,
      peligro: 'Nothing new can be created in this table. What players have can still be spent. Reactivating it needs an admin (Limits).', palabra: 'RETIRE' });
    if (rc) await pintarTipos(true);
  }

  // ------------------------------------------------------------------ JUGADORES
  async function pintarJugador() {
    requiere('items');
    const out = $('v4-player-out');
    const a = direccion($('v4-player-addr').value, 'Player wallet');
    vaciar(out, el('p', { class: 'v4-muted', text: t('Reading…') }));
    const [info, snap] = await Promise.all([S.items.userInfo(a), S.items.getUserInventorySnapshotWithSlots(a)]);
    const flags = Number(info.flags), congelado = !!(flags & 1), registrado = !!(flags & 2);
    const facturas = Array.from(snap.result || snap[0]), casillas = Array.from(snap.slots || snap[1]);
    const filas = facturas.map((f, i) => el('tr', null,
      el('td', { class: 'v4-num', text: String(f.id) }),
      el('td', { class: 'v4-mono', 'data-no-translate': true, text: f.manualId }),
      el('td', { 'data-no-translate': true, text: f.tipo }),
      el('td', { class: 'v4-num', text: num(f.cantidad) }),
      el('td', { text: casilla(casillas[i]) }),
      el('td', { class: 'v4-small', text: fecha(f.createdAt) })));
    vaciar(out,
      el('div', { class: 'v4-stats v4-stats-small' }, cifra('Active invoices', info.activeInvoices), cifra('Invoices ever', info.totalEver), cifra('NFT tokens', info.nftBalance), cifra('Last slot sequence', info.slotSeq)),
      el('p', null, linkDir(a), ' ', congelado ? chip('Frozen', 'danger') : chip('Not frozen', 'ok'), ' ', registrado ? chip('Counted as account', 'ok') : chip('Not counted as account')),
      el('div', { class: 'v4-actions' },
        el('button', { class: 'v4-btn' + (congelado ? '' : ' v4-danger'), type: 'button', 'data-needs': 'admin', text: t(congelado ? 'Unfreeze player' : 'Freeze player'),
          onclick: () => enviar({ fn: 'setUserFrozen', args: [a, !congelado], titulo: t(congelado ? 'Unfreeze player' : 'Freeze player') + ' ' + corto(a),
            peligro: congelado ? null : 'Nothing of this player can change (spend, transfer, slots, NFT) until you unfreeze it.' }).then((rc) => rc && pintarJugador()).catch(fallo) }),
        registrado ? null : el('button', { class: 'v4-btn', type: 'button', 'data-needs': 'operator', text: t('Count as account'),
          onclick: () => enviar({ fn: 'registerAccounts', args: [[a]], titulo: t('Count as account') + ' ' + corto(a) }).then((rc) => rc && pintarJugador()).catch(fallo) }),
        el('button', { class: 'v4-btn', type: 'button', text: t('Export player JSON'), onclick: () => exportar(a).catch(fallo) })),
      el('div', { class: 'v4-table-wrap' }, el('table', { class: 'v4-table' },
        el('thead', null, el('tr', null, ['ID', 'Manual ID', 'Table', 'Quantity', 'Slot', 'Created'].map((h) => el('th', { text: t(h) })))),
        el('tbody', null, filas.length ? filas : el('tr', { class: 'v4-empty' }, el('td', { colspan: 6, text: t('No active invoices.') }))))));
    permisos();
  }

  // ------------------------------------------------------------------ USOS Y LOTES
  async function cargarUsos() {
    const [tags, usos] = await S.items.getUsagePage(0, 200);
    const filas = Array.from(tags).map((tg, i) => {
      const u = usos[i];
      return el('tr', null, el('td', { 'data-no-translate': true }, el('strong', { text: etiquetaUso(tg) })), el('td', { class: 'v4-num', text: num(u.txs) }),
        el('td', { class: 'v4-num', text: num(u.ops) }), el('td', { class: 'v4-num', text: num(u.lastBlock) }), el('td', { class: 'v4-small', text: fecha(u.lastTime) }));
    });
    vaciar($('v4-usage-body'), filas.length ? filas : el('tr', { class: 'v4-empty' }, el('td', { colspan: 5, text: t('Nothing counted yet. Turn the counter on.') })));
    const st = S.stats;
    vaciar($('v4-usage-totals'), cifra('Transactions counted', st.txs), cifra('Operations counted', st.ops), cifra('Accounts created', st.accounts));
    const estado = $('v4-tracking-state');
    estado.textContent = t(S.tracking ? 'Counter on' : 'Counter off');
    estado.dataset.kind = S.tracking ? 'ok' : '';
    if (!$('v4-batch-op').value) $('v4-batch-op').value = opIdNuevo();
    if (!$('v4-batch-rows').children.length) filaLote();
  }
  function funcionesLote() {
    if (!S.items) return [];
    return S.items.interface.fragments.filter((f) => f.type === 'function' && (!['view', 'pure'].includes(f.stateMutability) || f.name === 'requireInvoiceState') && !/^multicall/.test(f.name))
      .map((f) => f.format('sighash')).sort();
  }
  function filaLote(sig, args) {
    requiere('items');
    const sel = el('select', { 'aria-label': t('Function') });
    for (const s of funcionesLote()) sel.append(el('option', { value: s, selected: s === sig, text: s }));
    const ta = el('textarea', { rows: 2, class: 'v4-mono', spellcheck: 'false', 'aria-label': t('Arguments (JSON list)'), placeholder: '["0x…", "madera", 5, "id"]' });
    ta.value = args || '';
    const fila = el('div', { class: 'v4-batch-row' }, sel, ta, el('button', { class: 'v4-btn v4-mini', type: 'button', 'aria-label': t('Remove call'), text: '×', onclick: () => fila.remove() }));
    $('v4-batch-rows').append(fila);
  }
  function datosLote() {
    requiere('items');
    const filas = Array.from($('v4-batch-rows').children);
    if (!filas.length) throw new Error(t('Add at least one call.'));
    if (filas.length > 200) throw new Error(t('At most 200 calls per batch.'));
    return filas.map((f, i) => {
      const sig = f.querySelector('select').value;
      let args;
      try { args = JSON.parse(f.querySelector('textarea').value.trim() || '[]'); } catch (_) { throw new Error(t('Call') + ' #' + (i + 1) + ': ' + t('the arguments must be a JSON list')); }
      if (!Array.isArray(args)) throw new Error(t('Call') + ' #' + (i + 1) + ': ' + t('the arguments must be a JSON list'));
      try { return { sig, args, data: S.items.interface.encodeFunctionData(sig, args) }; }
      catch (e) { throw new Error(t('Call') + ' #' + (i + 1) + ' (' + sig + '): ' + (e.shortMessage || e.message)); }
    });
  }
  function opcionesLote() {
    const op = String($('v4-batch-op').value || '').trim();
    if (op && !/^0x[0-9a-fA-F]{64}$/.test(op)) throw new Error(t('The operation id must be 0x + 64 hex characters (or empty).'));
    return { op: op || E().ZeroHash, tag: etiqueta32($('v4-batch-tag').value, 'Use (tag)'), atomico: $('v4-batch-atomic').checked };
  }
  function pintarResultadosLote(lote, ok, res) {
    const out = $('v4-batch-out'); out.replaceChildren();
    lote.forEach((l, i) => {
      let txt;
      if (ok[i]) {
        try { const d = S.items.interface.decodeFunctionResult(l.sig, res[i]); txt = '✓ ' + l.sig + (d.length ? ' → ' + JSON.stringify(plano(Array.from(d))) : ''); }
        catch (_) { txt = '✓ ' + l.sig; }
      } else txt = '✗ ' + l.sig + ' → ' + motivo({ data: res[i] });
      out.append(el('span', { class: 'v4-line', text: '#' + (i + 1) + ' ' + txt }));
    });
  }
  async function simularLote() {
    const lote = datosLote(), o = opcionesLote();
    const signer = await firmante(S.gen);
    try {
      const r = await S.items.connect(signer).multicallWithId.staticCall(o.op, o.tag, lote.map((l) => l.data), o.atomico);
      pintarResultadosLote(lote, Array.from(r[0]), Array.from(r[1]));
      aviso(t('Simulation finished: nothing was sent.'), 'ok');
    } catch (e) { vaciar($('v4-batch-out'), el('span', { class: 'v4-line', text: '✗ ' + motivo(e) })); }
  }
  async function enviarLote() {
    const lote = datosLote(), o = opcionesLote();
    const rc = await enviar({ fn: 'multicallWithId', args: [o.op, o.tag, lote.map((l) => l.data), o.atomico], titulo: t('Batch of') + ' ' + lote.length + ' ' + t('calls'),
      detalle: [['Atomic', t(o.atomico ? 'Yes: all or nothing' : 'No: failed calls are skipped')], ['Operation id', o.op]] });
    if (!rc) return;
    const ev = rc.logs.map((l) => { try { return S.items.interface.parseLog(l); } catch (_) { return null; } }).filter(Boolean);
    const hecho = ev.find((e) => e.name === 'OperationExecuted');
    const errores = ev.filter((e) => e.name === 'BatchCallError');
    // El id enviado se queda en su casilla: «¿Se aplicó este id?» responde por ESTE lote y
    // reenviarlo tal cual revierte (OpAlreadyExecuted) en la simulación, antes de firmar.
    // Para un lote distinto hace falta pulsar «Nuevo id» (antes se cambiaba solo y la
    // comprobación respondía «nunca» sobre el lote recién confirmado).
    vaciar($('v4-batch-out'), el('span', { class: 'v4-line', text: '✓ ' + t('Batch applied') + (hecho ? ': ' + hecho.args.calls + ' ' + t('calls') + ', ' + hecho.args.failed + ' ' + t('failed') : '') + (o.op !== E().ZeroHash ? ' · ' + t('Operation id') + ' ' + corto(o.op) : '') }),
      errores.map((e) => el('span', { class: 'v4-line', text: '✗ #' + (Number(e.args.index) + 1) + ' → ' + motivo({ data: e.args.reason }) })),
      o.op !== E().ZeroHash ? el('span', { class: 'v4-line v4-muted', text: t('For a different batch, press «New id».') }) : null);
    await refrescarEstado();
  }
  async function comprobarOp() {
    requiere('items');
    const o = opcionesLote();
    if (o.op === E().ZeroHash) throw new Error(t('Write an operation id.'));
    const b = await S.items.opExecutedAt(S.account, o.op);
    vaciar($('v4-batch-out'), el('span', { class: 'v4-line', text: Number(b) ? t('Applied in block') + ' ' + num(b) + ' (' + t('by your wallet') + ')' : t('Never applied by your wallet.') }));
  }
  async function anotarUsos() {
    const tag = etiqueta32($('v4-log-tag').value, 'Use (tag)');
    if (tag === E().ZeroHash) throw new Error(t('Write the use (tag).'));
    const txs = entero($('v4-log-txs').value || '0', 'Transactions', 0n, 2n ** 64n - 1n), ops = entero($('v4-log-ops').value || '0', 'Operations', 0n, 2n ** 64n - 1n);
    const rc = await enviar({ fn: 'logUsage', args: [[tag], [txs], [ops]], titulo: t('Add counts to') + ' ' + $('v4-log-tag').value.trim() });
    if (rc) await refrescarEstado();
  }

  // ------------------------------------------------------------------ NFT
  async function cargarNft() {
    const [nombre, simbolo] = await Promise.all([S.items.name(), S.items.symbol()]);
    let regalia = null;
    try { regalia = await S.items.royaltyInfo(0, 10000n); } catch (_) { /* nada */ }
    vaciar($('v4-nft-info'), el('dt', { text: t('Name') }), el('dd', { 'data-no-translate': true, text: nombre }), el('dt', { text: t('Symbol') }), el('dd', { 'data-no-translate': true, text: simbolo }),
      el('dt', { text: t('Standards') }), el('dd', { text: 'ERC-721 · ERC-2981 · ERC-165' }),
      el('dt', { text: t('Default royalty') }), el('dd', null, regalia && regalia[0] !== NATIVE ? [linkDir(regalia[0]), ' · ' + (Number(regalia[1]) / 100) + ' %'] : '—'));
    await cargarTipos(true);   // siempre de la cadena: la lista NFT cambia con cada escritura
    const nft = S.tipos.filter((x) => x.flags & 2);
    // La URI base y la de cada tabla NFT, tal como están guardadas (nftConfig): antes no se
    // veían en ningún sitio. Al menos una lectura, aunque no haya tablas, para la base.
    let base = '';
    const uris = [];
    try {
      for (let i = 0; i === 0 || i < nft.length; i += 200) {
        const r = await S.items.nftConfig(nft.slice(i, i + 200).map((x) => x.name));
        base = r[0]; uris.push(...Array.from(r[1]));
      }
    } catch (_) { /* nada: se pinta sin URIs */ }
    $('v4-nft-info').append(el('dt', { text: t('Base URI') }), el('dd', { class: 'v4-mono', 'data-no-translate': true, text: base || '—' }));
    const uriDe = (i) => uris[i] ? uris[i] + '…' : base ? base + '…' : '—';
    vaciar($('v4-nft-tables'), nft.length ? nft.map((x, i) => el('tr', null, el('td', { 'data-no-translate': true }, el('strong', { text: x.name })), el('td', { class: 'v4-num', text: num(x.invoiceCount) }), el('td', null, chipsFlags(x.flags)),
      el('td', null, x.royaltyBps ? [linkDir(x.royaltyReceiver), ' · ' + x.royaltyBps / 100 + ' %'] : '—'),
      el('td', { class: 'v4-mono v4-small', 'data-no-translate': true, title: uris[i] ? '' : t('Base URI'), text: uriDe(i) }))) : el('tr', { class: 'v4-empty' }, el('td', { colspan: 5, text: t('No NFT tables yet.') })));
    permisos();
  }
  async function verToken() {
    requiere('items');
    const id = entero($('v4-nft-id').value, 'Token id', 1n);
    const precio = $('v4-nft-price').value.trim() ? cantidad($('v4-nft-price').value, 18, 'Sale price') : E().parseEther('1');
    const dl = $('v4-nft-token');
    try {
      const [dueno, uri, aprobado, regalia, f] = await Promise.all([S.items.ownerOf(id), S.items.tokenURI(id).catch(() => ''), S.items.getApproved(id).catch(() => NATIVE), S.items.royaltyInfo(id, precio), S.items.getInvoicesV4([id])]);
      vaciar(dl, el('dt', { text: t('Owner') }), el('dd', null, linkDir(dueno)), el('dt', { text: t('Table') }), el('dd', { 'data-no-translate': true, text: f[0].tipo }),
        el('dt', { text: t('Metadata URI') }), el('dd', { class: 'v4-mono', 'data-no-translate': true, text: uri || '—' }),
        el('dt', { text: t('Approved') }), el('dd', null, aprobado !== NATIVE ? linkDir(aprobado) : '—'),
        el('dt', { text: t('Royalty for that price') }), el('dd', null, regalia[0] !== NATIVE ? [E().formatEther(regalia[1]), ' → ', linkDir(regalia[0])] : '—'));
    } catch (e) { vaciar(dl, el('dt', { text: t('Token') }), el('dd', { text: motivo(e) })); }
  }
  async function editarColeccion() {
    requiere('items');
    const [n, s] = await Promise.all([S.items.name(), S.items.symbol()]);
    const r = await pedir({ titulo: t('Collection name and symbol'), campos: [{ id: 'n', etiqueta: 'Name', valor: n, max: 64 }, { id: 's', etiqueta: 'Symbol', valor: s, max: 16 }],
      validar: (v) => ({ n: texto(v.n, 'Name', 64), s: texto(v.s, 'Symbol', 16) }) });
    if (r && await enviar({ fn: 'setCollectionInfo', args: [r.n, r.s], titulo: t('Collection name and symbol') })) await cargarNft();
  }
  async function editarUri() {
    requiere('items');
    await cargarTipos();
    const r = await pedir({ titulo: t('Metadata URI'), campos: [
      { id: 'tipo', tipo: 'select', etiqueta: 'Applies to', valor: '', opciones: [['', 'All tables (base URI)'], ...S.tipos.map((x) => [x.name, x.name])] },
      { id: 'uri', etiqueta: 'URI', valor: '', max: 512, mono: true, ph: 'https://…/', ayuda: 'Token URI = the table URI + id; a table without its own URI uses the base URI + id.' }],
      validar: (v) => ({ tipo: v.tipo, uri: texto(v.uri, 'URI', 512, true) }) });
    if (r && await enviar({ fn: 'setTokenURI', args: [r.tipo, r.uri], titulo: t('Metadata URI') + (r.tipo ? ' · ' + r.tipo : '') })) await cargarNft();
  }
  async function editarRegalias() {
    requiere('items');
    await cargarTipos();
    const r = await pedir({ titulo: t('Royalties'), campos: [
      { id: 'tipo', tipo: 'select', etiqueta: 'Applies to', valor: '', opciones: [['', 'Whole collection'], ...S.tipos.filter((x) => x.flags & 2).map((x) => [x.name, x.name])] },
      { id: 'rec', etiqueta: 'Receiver', valor: S.account, mono: true, max: 42 },
      { id: 'pct', etiqueta: 'Percent (0 to 100, 2 decimals)', valor: '5', ayuda: 'ERC-2981: marketplaces read it; it is information, the contract does not charge it.' }],
      validar: (v) => { const p = Number(String(v.pct).replace(',', '.')); if (!(p >= 0 && p <= 100)) throw new Error(t('Percent between 0 and 100')); return { tipo: v.tipo, rec: direccion(v.rec, 'Receiver'), bps: Math.round(p * 100) }; } });
    if (r && await enviar({ fn: 'setRoyalty', args: [r.tipo, r.rec, r.bps], titulo: t('Royalties') + ' · ' + (r.bps / 100) + ' %' })) await cargarNft();
  }
  async function hacerNft() {
    requiere('items');
    await cargarTipos(true);
    // Solo las que el contrato acepta: activas, sin la marca NFT y SIN facturas (NftFlagLocked).
    const vacias = S.tipos.filter((x) => x.exists && !(x.flags & 2) && x.invoiceCount === 0n);
    if (!vacias.length) { aviso(t('No empty table to convert. Create a new table first (Tables tab).')); return; }
    const r = await pedir({ titulo: t('Make a table NFT'), campos: [
      { id: 'tipo', tipo: 'select', etiqueta: 'Table (must be empty)', valor: vacias[0] ? vacias[0].name : '', opciones: vacias.map((x) => [x.name, x.name + ' (' + num(x.invoiceCount) + ')']) },
      { id: 'mover', tipo: 'checkbox', etiqueta: 'Players can transfer their tokens', valor: true },
      { id: 'ligada', tipo: 'checkbox', etiqueta: 'Soulbound (never leaves the player)', valor: false }],
      // Ligada al jugador = nunca se mueve: entonces no lleva «el jugador puede transferir».
      validar: (v) => { const x = S.tipos.find((y) => y.name === v.tipo); if (!x) throw new Error(t('Choose a table.')); if (x.invoiceCount > 0n) throw new Error(t('The table must be empty.')); return { x, flags: 2 | (v.ligada ? 16 : v.mover ? 4 : 0) }; } });
    if (!r) return;
    const flags = (r.x.flags & ~(4 | 16)) | r.flags;
    const titulo = t('Make a table NFT') + ' · ' + r.x.name;
    const ifz = S.items.interface;
    const configurar = [r.x.name, flags, r.x.maxInvoicesPerUser, r.x.maxPerUser];
    // Un NFT va de 1 en 1 (NftMustBeOne). Si hay que bajar «por factura», las dos llamadas van
    // en UN lote atómico: una firma, un fee, y la tabla nunca queda a medias (con el límite
    // cambiado pero sin la marca NFT), que es lo que pasaba si se rechazaba la segunda.
    const rc = r.x.perInvoiceLimit === 1n
      ? await enviar({ fn: 'configureTipo', args: configurar, titulo })
      : await enviar({ fn: 'multicall', args: [[ifz.encodeFunctionData('setLimit', [r.x.name, r.x.limit, 1n]), ifz.encodeFunctionData('configureTipo', configurar)]], titulo,
        detalle: [['1', t('Per invoice = 1 for') + ' ' + r.x.name], ['2', titulo]] });
    if (rc) await cargarNft();
  }

  // ------------------------------------------------------------------ MIGRACIÓN
  function pintarMigracion() {
    vaciar($('v4-mig-info'),
      el('dt', { text: t('Migration') }), el('dd', null, S.sealed ? chip('Sealed', 'ok') : chip('Open', 'warn')),
      el('dt', { text: t('Old contract (source)') }), el('dd', null, S.legacySrc && S.legacySrc !== NATIVE ? linkDir(S.legacySrc) : '—'),
      el('dt', { text: t('Invoices ever') }), el('dd', { text: num(S.stats && S.stats.invoicesEver) }));
    if (!$('v4-leg-addr').value && S.legacySrc && S.legacySrc !== NATIVE) $('v4-leg-addr').value = S.legacySrc;
    permisos();
  }
  const aObjeto = (x, campos) => Object.fromEntries(campos.map((k) => [k, plano(x[k])]));
  const CAMPOS_TIPO = ['name', 'limit', 'perInvoiceLimit', 'totalQuantity', 'invoiceCount', 'totalBurned', 'totalMinted', 'maxPerUser', 'flags', 'maxInvoicesPerUser', 'exists', 'royaltyReceiver', 'royaltyBps', 'createdAt', 'updatedAt', 'ops'];
  const CAMPOS_FACTURA = ['id', 'manualId', 'owner', 'tipo', 'cantidad', 'active', 'createdAt', 'slot'];
  function descargar(nombre, datos) {
    if (root.GFAdminUI && typeof root.GFAdminUI.download === 'function') { root.GFAdminUI.download(nombre, JSON.stringify(datos, null, 1)); return; }
    const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 1)], { type: 'application/json' }));
    const a = el('a', { href: url, download: nombre }); document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  /** Exporta todo (o un jugador) a un JSON que importan la v4 y la v5. */
  async function exportar(jugador) {
    requiere('items');
    const c = S.items;
    S.parar = false;
    const bloque = await S.provider.getBlockNumber();
    const st = await c.stats();
    progreso(0, 1, t('Reading tables…'));
    const tipos = (await cargarTipos(true)).map((x) => aObjeto(x, CAMPOS_TIPO));
    let ids = [];
    if (jugador) {
      for (let off = 0; ; off += 200) {
        const [lote, total] = await c.getActiveInvoiceIdsPage(jugador, off, 200);
        ids.push(...Array.from(lote));
        if (off + 200 >= Number(total)) break;
      }
    } else ids = Array.from({ length: Number(st.invoicesEver) }, (_, i) => BigInt(i + 1));
    const facturas = [];
    for (let i = 0; i < ids.length; i += 200) {
      if (S.parar) throw new Error(t('Export stopped.'));
      progreso(i, ids.length, t('Reading invoices') + ' ' + num(i) + ' / ' + num(ids.length));
      for (const f of Array.from(await c.getInvoicesV4(ids.slice(i, i + 200)))) if (f.active) facturas.push(aObjeto(f, CAMPOS_FACTURA));
    }
    const [tags, usos] = await c.getUsagePage(0, 200);
    const cuentas = [];
    if (!jugador) {
      for (let off = 0; ; off += 200) {
        const [lote, total] = await c.getAccountsPage(off, 200);
        cuentas.push(...Array.from(lote));
        if (off + 200 >= Number(total)) break;
      }
    }
    // Lo general que no son facturas (solo en la exportación completa): la colección NFT
    // (nombre, símbolo, URIs y regalía por defecto), los jugadores congelados y los roles.
    let coleccion, congelados, roles;
    if (!jugador) {
      progreso(0, 1, t('Reading the NFT collection and the frozen players…'));
      const nombres = tipos.map((x) => x.name);
      const [nombre, simbolo] = await Promise.all([c.name(), c.symbol()]);
      const uris = {};
      let base = '', rec = NATIVE, bps = 0;
      for (let i = 0; i === 0 || i < nombres.length; i += 200) {
        const nft = await c.nftConfig(nombres.slice(i, i + 200));
        base = nft.baseURI; rec = nft.defaultRoyaltyReceiver; bps = Number(nft.defaultRoyaltyBps);
        Array.from(nft.tipoURIs).forEach((u, j) => { if (u) uris[nombres[i + j]] = u; });
      }
      coleccion = { name: nombre, symbol: simbolo, baseURI: base, tipoURIs: uris, royaltyReceiver: rec, royaltyBps: bps };
      // Congelados: userInfo de cada cuenta, 200 por llamada (multicall leído con staticCall:
      // no escribe nada y funciona con el contrato en pausa).
      congelados = [];
      for (let i = 0; i < cuentas.length; i += 200) {
        if (S.parar) throw new Error(t('Export stopped.'));
        const trozo = cuentas.slice(i, i + 200);
        const res = await c.multicall.staticCall(trozo.map((a) => c.interface.encodeFunctionData('userInfo', [a])));
        Array.from(res).forEach((r, j) => { if (Number(c.interface.decodeFunctionResult('userInfo', r).flags) & 1) congelados.push(trozo[j]); });
      }
      const [cr, rr] = await c.roleMembers();
      roles = Array.from(cr).map((a, i) => ({ account: a, roles: Number(rr[i]) }));
    }
    const usados = new Set(facturas.map((f) => f.tipo));
    const datos = {
      format: 'grassland-forest/items-v4-export', formatVersion: 1, scope: jugador ? 'player' : 'all', player: jugador || undefined,
      chainId: S.chainId, contract: S.addr, contractVersion: Number(st.version), blockStart: bloque, blockEnd: await S.provider.getBlockNumber(),
      exportedAt: new Date().toISOString(), paused: !!st.isPaused,
      stats: { invoicesEver: plano(st.invoicesEver), accounts: plano(st.accounts), txs: plano(st.txs), ops: plano(st.ops), tipos: plano(st.tipos) },
      tipos: jugador ? tipos.filter((x) => usados.has(x.name)) : tipos,
      invoices: facturas,
      usage: jugador ? [] : Array.from(tags).map((tg, i) => ({ tag: tg, txs: plano(usos[i].txs), ops: plano(usos[i].ops), lastBlock: plano(usos[i].lastBlock), lastTime: plano(usos[i].lastTime) })),
      accounts: cuentas,
      // (desde 2026-11-29, opcionales: un archivo sin ellos se sigue importando)
      collection: coleccion, frozen: congelados, roles,
    };
    if (jugador) datos.userInfo = aObjeto(await c.userInfo(jugador), ['activeInvoices', 'totalEver', 'flags', 'nftBalance', 'slotSeq']);
    progreso(1, 1, t('Done'));
    setTimeout(() => { $('v4-progress').hidden = true; }, 3000);
    descargar('gf-items-v4-' + (jugador ? jugador.slice(2, 10) : 'todo') + '-' + S.chainId + '-' + bloque + '.json', datos);
    aviso(t('Exported') + ': ' + num(datos.tipos.length) + ' ' + t('tables') + ', ' + num(facturas.length) + ' ' + t('invoices') + (jugador ? '' : ', ' + num(cuentas.length) + ' ' + t('accounts') + ', ' + num(congelados.length) + ' ' + t('frozen players')) +
      (st.isPaused ? '' : ' · ' + t('the contract was not paused: for an exact snapshot, pause it first.')), 'ok');
  }
  /** Valida el archivo y prepara las transacciones (sin enviar nada). */
  function prepararImportacion(d) {
    if (!d || d.format !== 'grassland-forest/items-v4-export' || d.formatVersion !== 1) throw new Error(t('It is not a v4 export file.'));
    if (!Array.isArray(d.tipos) || !Array.isArray(d.invoices)) throw new Error(t('The file is incomplete.'));
    const tipo = (x) => [String(x.name), BigInt(x.limit), BigInt(x.perInvoiceLimit), BigInt(x.totalQuantity), BigInt(x.invoiceCount), BigInt(x.totalBurned), BigInt(x.totalMinted),
      BigInt(x.maxPerUser), BigInt(x.flags), BigInt(x.maxInvoicesPerUser), !!x.exists, E().getAddress(x.royaltyReceiver || NATIVE), Number(x.royaltyBps) || 0, BigInt(x.createdAt), BigInt(x.updatedAt), BigInt(x.ops)];
    const factura = (f) => [BigInt(f.id), String(f.manualId), E().getAddress(f.owner), String(f.tipo), BigInt(f.cantidad), true, BigInt(f.createdAt), Number(f.slot) || 0];
    const tipos = d.tipos.map(tipo), facturas = d.invoices.filter((f) => f.active !== false).map(factura);
    const usos = (d.usage || []).map((u) => ({ tag: u.tag, v: [BigInt(u.txs), BigInt(u.ops), BigInt(u.lastBlock), BigInt(u.lastTime)] }));
    const cuentas = (d.accounts || []).map((a) => E().getAddress(a));
    const trozo = Number(entero($('v4-imp-chunk').value || '40', 'Invoices per transaction', 1n, 200n));
    const pasos = [];
    for (let i = 0; i < tipos.length; i += 50) pasos.push({ fn: 'importTipos', args: [tipos.slice(i, i + 50)], etiqueta: t('tables') + ' ' + (i + 1) });
    for (let i = 0; i < facturas.length; i += trozo) pasos.push({ fn: 'importInvoicesV4', args: [facturas.slice(i, i + trozo)], etiqueta: t('invoices') + ' ' + (i + 1) });
    const st = d.stats || {};
    if (usos.length || cuentas.length || st.txs || st.ops) {
      for (let i = 0; i === 0 || i < cuentas.length; i += 200) {
        pasos.push({ fn: 'importCounters', args: [i === 0 ? usos.map((u) => u.tag) : [], i === 0 ? usos.map((u) => u.v) : [], BigInt(st.txs || 0), BigInt(st.ops || 0), cuentas.slice(i, i + 200)], etiqueta: t('counters') });
      }
    }
    if (d.scope === 'all' && st.invoicesEver) pasos.push({ fn: 'reserveInvoiceIds', args: [BigInt(st.invoicesEver)], etiqueta: t('reserve ids') });
    // Lo general de una exportación completa: la colección NFT y los congelados. Son muchas
    // escrituras pequeñas, así que van en lotes atómicos (multicall): 200 por transacción.
    // Un jugador suelto no trae nada de esto (su congelado se decide en el contrato viejo).
    const congelados = d.scope === 'all' ? (d.frozen || []).map((a) => E().getAddress(a)) : [];
    const col = d.scope === 'all' && d.collection ? d.collection : null;
    const extra = [];
    if (col || congelados.length) {
      const ifz = new (E().Interface)(ABI.InvoiceSystemV4.abi);
      if (col) {
        if (col.name && col.symbol) extra.push(ifz.encodeFunctionData('setCollectionInfo', [String(col.name), String(col.symbol)]));
        if (col.baseURI) extra.push(ifz.encodeFunctionData('setTokenURI', ['', String(col.baseURI)]));
        for (const [tp, uri] of Object.entries(col.tipoURIs || {})) if (tp && uri) extra.push(ifz.encodeFunctionData('setTokenURI', [String(tp), String(uri)]));
        const rec = E().getAddress(col.royaltyReceiver || NATIVE), bps = Number(col.royaltyBps) || 0;
        if (bps || rec !== NATIVE) extra.push(ifz.encodeFunctionData('setRoyalty', ['', rec, bps]));
      }
      for (const a of congelados) extra.push(ifz.encodeFunctionData('setUserFrozen', [a, true]));
      for (let i = 0; i < extra.length; i += 200) pasos.push({ fn: 'multicallWithId', args: [E().ZeroHash, etiqueta32('migration', 'Use (tag)'), extra.slice(i, i + 200), true], etiqueta: t('NFT collection and frozen players') });
    }
    const resumen = [num(tipos.length) + ' ' + t('tables'), num(facturas.length) + ' ' + t('invoices'), num(usos.length) + ' ' + t('uses'), num(cuentas.length) + ' ' + t('accounts')];
    if (col) resumen.push(t('NFT collection'));
    if (congelados.length) resumen.push(num(congelados.length) + ' ' + t('frozen players'));
    return { d, pasos, resumen: resumen.join(' · ') };
  }
  async function leerArchivo() {
    S.importar = null; permisos();
    const f = $('v4-imp-file').files && $('v4-imp-file').files[0];
    const out = $('v4-imp-summary');
    if (!f) { out.textContent = ''; return; }
    if (f.size > 64 * 1024 * 1024) { out.textContent = t('The file is too big.'); return; }
    try {
      S.importar = prepararImportacion(JSON.parse(await f.text()));
      const d = S.importar.d;
      out.textContent = t('File from chain') + ' ' + d.chainId + ' · ' + t('contract') + ' ' + d.contract + ' · ' + t('block') + ' ' + d.blockStart + '\n' + S.importar.resumen + '\n' + S.importar.pasos.length + ' ' + t('transactions');
    } catch (e) { out.textContent = '✗ ' + (e.message || String(e)); }
    permisos();
  }
  async function importar() {
    const imp = S.importar;
    if (!imp) return;
    // Los roles viajan en el archivo solo como información: darlos es decisión del dueño nuevo.
    const roles = imp.d.scope === 'all' && Array.isArray(imp.d.roles) && imp.d.roles.length ? [['Roles', t('not copied: give them again in Roles and ownership') + ' (' + num(imp.d.roles.length) + ')']] : [];
    const n = await enviarSerie({ titulo: t('Import into this contract'), pasos: imp.pasos.map((p) => ({ ...p, cual: 'items' })),
      detalle: [['Contents', imp.resumen], ['Origin', imp.d.contract + ' (' + imp.d.chainId + ')'], ...roles], peligro: 'Repeating is safe: invoices that already exist are skipped.' });
    if (n) await refrescarEstado();
  }
  async function fijarOrigen() {
    requiere('items');
    const a = direccion($('v4-leg-addr').value, 'Old contract');
    const leg = new (E().Contract)(a, LEGACY_ABI, S.provider);
    const total = await leg.totalInvoicesEver();
    const rc = await enviar({ fn: 'setLegacySource', args: [a], titulo: t('Old contract as source'), detalle: [['Invoices ever in the old contract', num(total)]],
      peligro: 'Its ids are reserved: new invoices here are born above them, so the two never collide.' });
    if (rc) await refrescarEstado();
  }
  async function importarRango() {
    requiere('items');
    const fuente = S.legacySrc && S.legacySrc !== NATIVE ? S.legacySrc : '';
    if (!fuente) throw new Error(t('First set the old contract as source (step 1).'));
    const leg = new (E().Contract)(fuente, LEGACY_ABI, S.provider);
    const total = Number(await leg.totalInvoicesEver());
    const desde = Number(entero($('v4-leg-from').value || '1', 'From id', 1n));
    const trozo = Number(entero($('v4-leg-chunk').value || '40', 'Ids per transaction', 1n, 200n));
    const pasos = [];
    for (let i = desde; i <= total; i += trozo) pasos.push({ cual: 'items', fn: 'importFromLegacyRange', args: [i, Math.min(trozo, total - i + 1)], etiqueta: 'ids ' + i });
    const n = await enviarSerie({ titulo: t('Import from the old contract'), pasos, detalle: [['Ids', desde + ' → ' + total]],
      alPaso: (i) => { $('v4-leg-from').value = String(desde + (i + 1) * trozo); } });
    if (n) await refrescarEstado();
  }
  async function importarJugadorViejo() {
    requiere('items');
    const u = direccion($('v4-leg-user').value, 'Player');
    if (!S.legacySrc || S.legacySrc === NATIVE) throw new Error(t('First set the old contract as source (step 1).'));
    const signer = await firmante(S.gen);
    const [, total] = await S.items.connect(signer).importFromLegacyUser.staticCall(u, 0, 1);
    const trozo = Number(entero($('v4-leg-chunk').value || '40', 'Ids per transaction', 1n, 200n));
    const pasos = [];
    for (let off = 0; off < Number(total); off += trozo) pasos.push({ cual: 'items', fn: 'importFromLegacyUser', args: [u, off, trozo], etiqueta: 'offset ' + off });
    const n = await enviarSerie({ titulo: t('Import player from the old contract'), pasos, detalle: [['Player', u], ['Active invoices there', num(total)]] });
    if (n) await refrescarEstado();
  }
  async function sellar() {
    const rc = await enviar({ fn: 'sealMigration', args: [], titulo: t('Seal migration'), palabra: 'SEAL',
      peligro: 'After sealing, nothing can ever be imported again into this contract (from a file or from the old contract).' });
    if (rc) await refrescarEstado();
  }

  // ------------------------------------------------------------------ TESORO
  async function cargarTesoro() {
    requiere();
    const v = String($('v4-t-addr').value || '').trim();
    S.t = null; $('v4-t-body').hidden = true; permisos();
    if (!v) return;
    const a = direccion(v, 'Treasury v4 address');
    // Se dice de cuál: el aviso del tesoro salía igual que el del contrato de objetos y parecía
    // que éste no había cargado.
    if ((await S.provider.getCode(a)) === '0x') throw new Error(t('Treasury') + ': ' + t('There is no contract at this address on this network.'));
    const c = new (E().Contract)(a, ABI.GrasslandTreasuryV4.abi, S.provider);
    let ver = 0;
    try { ver = Number(await c.CONTRACT_VERSION()); await c.MAX_PARTNERS(); } catch (_) { ver = 0; }
    if (ver !== 4) throw new Error(t('That address is not a v4 treasury.'));
    S.t = c; S.tAddr = a; setCfg({ tesoro: a });
    await pintarTesoro();
  }
  async function pintarTesoro() {
    const c = S.t;
    const [owner, roles, st, socios] = await Promise.all([c.owner(), c.rolesOf(S.account), c.stats(), c.partners()]);
    S.tOwner = E().getAddress(owner); S.tRoles = Number(roles); S.tp = calcularPermisos(S.tOwner, S.tRoles, S.account);
    const mon = S.red ? S.red.moneda.simbolo : '';
    const f = (w) => E().formatEther(w) + ' ' + mon;
    vaciar($('v4-t-stats'),
      el('div', { class: 'v4-stat' }, el('strong', { text: f(st.nativeFree) }), el('span', { text: t('Free balance') })),
      el('div', { class: 'v4-stat' }, el('strong', { text: f(st.nativeOwed) }), el('span', { text: t('Owed (to withdraw)') })),
      el('div', { class: 'v4-stat' }, el('strong', { text: f(st.nativeSent) }), el('span', { text: t('Sent in total') })),
      cifra('Partners', st.partnerCount),
      el('div', { class: 'v4-stat' }, el('strong', { text: (Number(st.shareBps) / 100) + ' %' }), el('span', { text: t('Shares assigned') })),
      cifra('Multisends', st.multisends), cifra('Payments', st.sends), cifra('Failed (credited)', st.failedSends),
      el('div', { class: 'v4-stat' }, el('strong', null, st.isPaused ? chip('Paused', 'danger') : chip('Running', 'ok')), el('span', null, linkDir(S.tOwner), ' ', chipsRoles(S.tRoles, S.tp.owner))));
    vaciar($('v4-t-partners'), socios.length ? Array.from(socios).map((s) => el('tr', null, el('td', null, linkDir(s.account)), el('td', { class: 'v4-num', text: (Number(s.shareBps) / 100) + ' %' }),
      el('td', { 'data-no-translate': true, text: s.label }), el('td', { class: 'v4-small', text: fecha(s.since) }),
      el('td', { class: 'v4-row-actions' },
        el('button', { class: 'v4-btn v4-mini', type: 'button', 'data-tneeds': 'admin', text: t('Edit'), onclick: () => { $('v4-tp-addr').value = s.account; $('v4-tp-share').value = String(Number(s.shareBps) / 100); $('v4-tp-label').value = s.label; } }), ' ',
        el('button', { class: 'v4-btn v4-mini v4-danger', type: 'button', 'data-tneeds': 'admin', text: t('Remove'),
          onclick: () => enviar({ cual: 'tesoro', fn: 'removePartner', args: [s.account], titulo: t('Remove partner') + ' ' + corto(s.account), peligro: 'What was already credited to it stays for it to withdraw.' }).then((rc) => rc && pintarTesoro()).catch(fallo) }))))
      : el('tr', { class: 'v4-empty' }, el('td', { colspan: 5, text: t('No partners yet.') })));
    $('v4-t-pause').hidden = st.isPaused; $('v4-t-unpause').hidden = !st.isPaused;
    $('v4-t-body').hidden = false;
    if (!$('v4-to-addr').value) $('v4-to-addr').value = S.account;
    permisos();
  }
  async function guardarSocio() {
    const a = direccion($('v4-tp-addr').value, 'Account');
    const p = Number(String($('v4-tp-share').value).replace(',', '.'));
    if (!(p > 0 && p <= 100)) throw new Error(t('Share between 0.01 and 100 %'));
    const etiqueta = texto($('v4-tp-label').value, 'Label', 64, true);
    if (await enviar({ cual: 'tesoro', fn: 'setPartner', args: [a, Math.round(p * 100), etiqueta], titulo: t('Partner') + ' ' + corto(a) + ' · ' + p + ' %' })) await pintarTesoro();
  }
  async function token(campo) {
    requiere('tesoro');
    const v = String($(campo).value || '').trim();
    if (!v) return { dir: NATIVE, dec: 18, sim: S.red ? S.red.moneda.simbolo : 'native' };
    const dir = direccion(v, 'Token');
    const erc = new (E().Contract)(dir, ERC20_ABI, S.provider);
    const [dec, sim] = await Promise.all([erc.decimals(), erc.symbol().catch(() => 'token')]);
    return { dir, dec: Number(dec), sim, erc };
  }
  function leerPagos(dec) {
    const lineas = String($('v4-ms-rows').value || '').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
    if (!lineas.length) throw new Error(t('Write at least one payment.'));
    if (lineas.length > 200) throw new Error(t('At most 200 payments per transaction.'));
    const vistos = new Set(), to = [], amounts = [];
    let total = 0n;
    lineas.forEach((l, i) => {
      const [a, m] = l.split(/[,;\t ]+/);
      let dir;
      try { dir = direccion(a); } catch (_) { throw new Error(t('Line') + ' ' + (i + 1) + ': ' + t('Invalid address')); }
      if (vistos.has(dir)) throw new Error(t('Line') + ' ' + (i + 1) + ': ' + t('repeated address'));
      vistos.add(dir);
      const w = cantidad(m, dec, t('Line') + ' ' + (i + 1));
      to.push(dir); amounts.push(w); total += w;
    });
    return { to, amounts, total };
  }
  async function resumenPagos() {
    try {
      const tk = await token('v4-ms-token'), p = leerPagos(tk.dec);
      $('v4-ms-summary').textContent = p.to.length + ' ' + t('payments') + ' · ' + t('total') + ' ' + E().formatUnits(p.total, tk.dec) + ' ' + tk.sim;
    } catch (e) { $('v4-ms-summary').textContent = $('v4-ms-rows').value.trim() ? '✗ ' + (e.message || e) : ''; }
  }
  async function multisend() {
    const tk = await token('v4-ms-token'), p = leerPagos(tk.dec), op = opIdNuevo();
    const libre = $('v4-ms-from').value === 'free';
    const detalle = [['Payments', String(p.to.length)], ['Total', E().formatUnits(p.total, tk.dec) + ' ' + tk.sim], ['Operation id', op]];
    let rc;
    if (libre) {
      rc = await enviar({ cual: 'tesoro', fn: tk.dir === NATIVE ? 'payNative' : 'payToken', args: tk.dir === NATIVE ? [p.to, p.amounts, op] : [tk.dir, p.to, p.amounts, op],
        titulo: t('Pay from the free balance'), detalle });
    } else if (tk.dir === NATIVE) {
      rc = await enviar({ cual: 'tesoro', fn: 'multisendNative', args: [p.to, p.amounts, op], valor: p.total, titulo: t('Multisend'), detalle });
    } else {
      const permitido = await tk.erc.allowance(S.account, S.tAddr);
      if (permitido < p.total) {
        const ap = await enviar({ cual: tk.erc, fn: 'approve', args: [S.tAddr, p.total], titulo: t('Allow the treasury to take') + ' ' + E().formatUnits(p.total, tk.dec) + ' ' + tk.sim });
        if (!ap) return;
      }
      rc = await enviar({ cual: 'tesoro', fn: 'multisendToken', args: [tk.dir, p.to, p.amounts, op], titulo: t('Multisend'), detalle });
    }
    if (!rc) return;
    const fallidos = rc.logs.map((l) => { try { return S.t.interface.parseLog(l); } catch (_) { return null; } }).filter((e) => e && e.name === 'SendFailedCredited');
    if (fallidos.length) aviso(fallidos.length + ' ' + t('payments were rejected by the receiver and are kept for it to withdraw.'), 'error');
    await pintarTesoro();
  }
  async function verDeuda() {
    const a = direccion($('v4-to-addr').value, 'Account');
    const tk = await token('v4-ms-token');
    const [deuda, socio] = await Promise.all([S.t.owed(tk.dir, a), S.t.partnerOf(a)]);
    $('v4-to-out').textContent = corto(a) + ': ' + E().formatUnits(deuda, tk.dec) + ' ' + tk.sim + ' ' + t('to withdraw') + (socio[0] ? ' · ' + t('partner') + ' ' + Number(socio[1]) / 100 + ' %' : '');
  }

  // ------------------------------------------------------------------ DESPLEGAR
  let codigo = null;
  function cargarCodigo() {
    if (root.GF_CONTRATOS_V4_CODIGO) return Promise.resolve(root.GF_CONTRATOS_V4_CODIGO);
    if (codigo) return codigo;
    codigo = new Promise((res, rej) => {
      const s = el('script', { src: './contrato-v4-codigo.js?v=' + encodeURIComponent((ABI && ABI.InvoiceSystemV4.sourceSha256.slice(0, 12)) || '1') });
      s.onload = () => (root.GF_CONTRATOS_V4_CODIGO ? res(root.GF_CONTRATOS_V4_CODIGO) : rej(new Error(t('contrato-v4-codigo.js did not load.'))));
      s.onerror = () => { codigo = null; rej(new Error(t('contrato-v4-codigo.js did not load.'))); };
      document.head.append(s);
    });
    return codigo;
  }
  function pintarDespliegue() {
    const d = cfg().desplegado || {};
    vaciar($('v4-dep-info'),
      el('dt', { text: t('Compiler') }), el('dd', { class: 'v4-mono', 'data-no-translate': true, text: ABI ? ABI.compilador : '—' }),
      el('dt', { text: t('Source (sha-256)') }), el('dd', { class: 'v4-mono', 'data-no-translate': true, text: ABI ? ABI.InvoiceSystemV4.sourceSha256.slice(0, 16) + '…' : '—' }),
      el('dt', { text: t('Network') }), el('dd', { text: S.red ? S.red.nombre + ' (' + S.chainId + ')' : '—' }));
    if (!$('v4-dep-owner').value) $('v4-dep-owner').value = S.account;
    $('v4-dep-ext-out').textContent = d.extension || '';
    $('v4-dep-core-out').textContent = d.items || '';
    $('v4-dep-tres-out').textContent = d.tesoro || '';
    $('v4-dep-ext').disabled = !S.account || S.busy;
    $('v4-dep-core').disabled = !S.account || S.busy || !d.extension;
    $('v4-dep-tres').disabled = !S.account || S.busy;
    $('v4-dep-role').disabled = !S.account || S.busy || !d.items;
    $('v4-dep-use').disabled = !d.items;
  }
  /** Lo apuntado de un despliegue anterior que ya no tiene código en esta red (una red local
   *  reiniciada, p. ej.) se olvida. Si no, «Usar los contratos nuevos» cargaba un tesoro que no
   *  existe y el paso 2 desplegaba contra una extensión vacía. Sólo se borra lo que sigue igual
   *  tras leer la cadena: un despliegue que termine mientras tanto no se pierde. */
  async function depurarDespliegue() {
    const d = cfg().desplegado || {};
    const claves = ['extension', 'items', 'tesoro'].filter((k) => d[k]);
    if (!claves.length || !S.provider) return;
    const red = S.chainId;
    const codigos = await Promise.all(claves.map((k) => S.provider.getCode(d[k]).catch(() => null)));
    if (S.chainId !== red) return;
    const ahora = { ...(cfg().desplegado || {}) };
    let cambio = false;
    claves.forEach((k, i) => {
      if (codigos[i] === '0x' && ahora[k] === d[k]) { delete ahora[k]; delete ahora[k + 'Bloque']; cambio = true; }
    });
    if (cambio) { setCfg({ desplegado: ahora }); pintarDespliegue(); }
  }
  async function desplegar(cual) {
    requiere();
    if (S.busy) throw new Error(t('Another transaction is in progress.'));
    const cod = await cargarCodigo();
    if (!ABI || cod.InvoiceSystemV4.sourceSha256 !== ABI.InvoiceSystemV4.sourceSha256) throw new Error(t('The ABI and the bytecode come from different builds. Copy both files from build/ again.'));
    const d = cfg().desplegado || {};
    const dueno = direccion($('v4-dep-owner').value, 'Owner of the new contracts');
    let abi, bytecode, args, titulo;
    if (cual === 'extension') { abi = cod.InvoiceSystemV4.extension.abi; bytecode = cod.InvoiceSystemV4.extension.bytecode; args = []; titulo = t('Deploy the extension'); }
    else if (cual === 'items') { abi = ABI.InvoiceSystemV4.abi; bytecode = cod.InvoiceSystemV4.bytecode; args = [dueno, direccion(d.extension, 'Extension')]; titulo = t('Deploy the items contract'); }
    else { abi = ABI.GrasslandTreasuryV4.abi; bytecode = cod.GrasslandTreasuryV4.bytecode; args = [dueno]; titulo = t('Deploy the treasury'); }
    const ok = await revisar({ titulo, lista: [['From', S.account], ['Network', S.red ? S.red.nombre + ' (' + S.chainId + ')' : String(S.chainId)], ['Code size', num((bytecode.length - 2) / 2) + ' bytes']], args,
      peligro: 'This creates a NEW contract. The game keeps using its current one until you change it in Network & RPC.' });
    if (!ok) return;
    const gen = S.gen;
    ocupado(true);
    try {
      const signer = await firmante(gen);
      const fabrica = new (E().ContractFactory)(abi, bytecode, signer);
      const req = await fabrica.getDeployTransaction(...args);
      let gas;
      try { gas = await signer.estimateGas(req); } catch (e) { throw new Error(t('The simulation failed, nothing was sent') + ': ' + motivo(e, [new (E().Interface)(abi)])); }
      const tx = await signer.sendTransaction({ ...req, ...(await tarifas()), gasLimit: MARGEN_GAS(gas) });
      apuntar({ hash: tx.hash, titulo, fn: 'deploy', contrato: '', chainId: S.chainId, estado: 'pending', en: Date.now() });
      aviso(t('Transaction sent') + ' · ' + corto(tx.hash) + ' · ' + t('waiting for the receipt…'));
      const rc = await esperar(tx);
      if (!rc.contractAddress) throw new Error(t('The deployment reverted.'));
      setCfg({ desplegado: { ...d, [cual]: rc.contractAddress, [cual + 'Bloque']: rc.blockNumber, en: Date.now() } });
      aviso(titulo + ': ' + rc.contractAddress, 'ok');
    } finally { ocupado(false); pintarDespliegue(); }
  }
  async function rolRelayer() {
    const d = cfg().desplegado || {};
    const rel = direccion($('v4-dep-relayer').value, 'Game relayer');
    const c = new (E().Contract)(direccion(d.items, 'Items contract'), ABI.InvoiceSystemV4.abi, S.provider);
    await enviar({ cual: c, fn: 'setRoles', args: [rel, 2], titulo: t('Operator role for the relayer'), detalle: [['Relayer', rel]] });
  }
  async function usarDesplegados() {
    await depurarDespliegue();
    const d = cfg().desplegado || {};
    if (!d.items) { aviso(t('The recorded contracts are not on this network any more. Deploy them again.'), 'error'); return; }
    setCfg({ custom: d.items, ...(d.tesoro ? { tesoro: d.tesoro } : {}) });
    $('v4-source').value = 'custom'; S.source = 'custom';
    $('v4-address').value = d.items; $('v4-address').readOnly = false;
    try { root.sessionStorage.setItem('gf_v4_fuente', 'custom'); } catch (_) { /* nada */ }
    if (d.tesoro) $('v4-t-addr').value = d.tesoro;
    await cargarContrato();
    if (d.tesoro) await cargarTesoro().catch(falloAdemas);
  }

  // ------------------------------------------------------------------ ACTIVIDAD
  function pintarActividad() {
    const d = diario();
    const estado = { ok: ['Confirmed', 'ok'], reverted: ['Rejected by the chain', 'danger'], pending: ['Waiting', 'warn'] };
    vaciar($('v4-act-body'), d.length ? d.map((x) => el('tr', null, el('td', { class: 'v4-small', text: ahora(x.en) }), el('td', null, x.titulo || x.fn, el('div', { class: 'v4-small v4-muted v4-mono', 'data-no-translate': true, text: x.fn + (x.contrato ? ' · ' + corto(x.contrato) : '') })),
      el('td', null, chip(...(estado[x.estado] || ['Waiting', 'warn']))), el('td', null, linkTx(x.hash)), el('td', { class: 'v4-num', text: x.bloque ? num(x.bloque) : '—' }), el('td', { class: 'v4-num', text: x.gas ? num(x.gas) : '—' })))
      : el('tr', { class: 'v4-empty' }, el('td', { colspan: 6, text: t('No transactions from this console yet.') })));
  }
  /** Las que quedaron "pendientes" al cerrar la página: se mira su recibo. */
  async function revisarPendientes() {
    if (!S.provider) return;
    for (const x of diario().filter((y) => y.estado === 'pending' && y.chainId === S.chainId)) {
      try { const rc = await S.provider.getTransactionReceipt(x.hash); if (rc) apuntar({ hash: x.hash, estado: rc.status === 1 ? 'ok' : 'reverted', bloque: rc.blockNumber, gas: String(rc.gasUsed) }); } catch (_) { /* luego */ }
    }
  }

  // ------------------------------------------------------------------ pestañas
  async function cargarPestana(tab) {
    try {
      if (tab === 'actividad') return pintarActividad();
      if (tab === 'desplegar') { pintarDespliegue(); await depurarDespliegue(); return; }
      if (tab === 'tesoro') { if (S.t) await pintarTesoro(); return; }
      if (!S.items) return;
      if (tab === 'roles') await cargarRoles();
      else if (tab === 'tablas') await pintarTipos(true);   // al abrirla o tras escribir: cifras de la cadena, no de la caché
      else if (tab === 'usos') await cargarUsos();
      else if (tab === 'nft') await cargarNft();
      else if (tab === 'migracion') pintarMigracion();
    } catch (e) { fallo(e); }
  }
  function abrirPestana(tab) {
    S.tab = tab;
    document.querySelectorAll('#v4-tabs [data-tab]').forEach((b) => { const si = b.dataset.tab === tab; b.classList.toggle('active', si); b.setAttribute('aria-selected', String(si)); });
    document.querySelectorAll('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== tab; });
    try { root.sessionStorage.setItem('gf_v4_pestana', tab); } catch (_) { /* nada */ }
    cargarPestana(tab);
  }

  // ------------------------------------------------------------------ arranque
  function pintarFuente() {
    const servidor = S.red && S.red.contratos ? S.red.contratos.items : '';
    if (S.source === 'server') { $('v4-address').value = servidor; $('v4-address').readOnly = true; }
    else { $('v4-address').readOnly = false; if (!$('v4-address').value || $('v4-address').value === servidor) $('v4-address').value = cfg().custom || ''; }
  }
  async function arrancar(interactivo) {
    try {
      if (!E()) { aviso(t('ethers did not load (vendor/ethers.umd.min.js).'), 'error'); return; }
      const listo = await conectar(interactivo);
      const c = cfg();
      pintarFuente();
      if (!$('v4-t-addr').value && c.tesoro) $('v4-t-addr').value = c.tesoro;
      if (!listo) { S.items = null; permisos(); pintarResumen(); return; }
      await cargarContrato();
      // Sin contrato cargado, refrescarEstado no repinta la pestaña abierta: Desplegar y
      // Actividad dependen de la red recién conectada y se quedaban vacías.
      if (!S.items) await cargarPestana(S.tab);
      if ($('v4-t-addr').value) await cargarTesoro().catch(falloAdemas);
      revisarPendientes();
    } catch (e) { fallo(e); }
  }
  /** Un segundo fallo se añade al aviso de error que ya hay en vez de taparlo (el del tesoro
   *  borraba el del contrato de objetos, que es el que importa). */
  function falloAdemas(e) {
    const n = $('v4-notice');
    if (n.hidden || n.dataset.kind !== 'error') { fallo(e); return; }
    aviso(n.textContent + ' · ' + motivo(e), 'error');
  }
  const accion = (fn) => () => { Promise.resolve().then(fn).catch(fallo); };

  $('v4-connect').addEventListener('click', accion(() => arrancar(true)));
  $('v4-switch').addEventListener('click', accion(cambiarRed));
  $('v4-source').addEventListener('change', () => {
    S.source = $('v4-source').value;
    try { root.sessionStorage.setItem('gf_v4_fuente', S.source); } catch (_) { /* nada */ }
    pintarFuente();
    if (S.source === 'server' || E().isAddress($('v4-address').value.trim())) cargarContrato().catch(fallo);
  });
  $('v4-use').addEventListener('click', accion(async () => { if (S.source === 'custom') setCfg({ custom: direccion($('v4-address').value, 'Address') }); await cargarContrato(); }));
  $('v4-reload').addEventListener('click', accion(async () => { await arrancar(false); }));
  document.querySelectorAll('#v4-tabs [data-tab]').forEach((b) => b.addEventListener('click', () => abrirPestana(b.dataset.tab)));
  $('v4-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const tabs = Array.from(document.querySelectorAll('#v4-tabs [data-tab]'));
    const i = tabs.findIndex((b) => b.dataset.tab === S.tab);
    const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
    n.focus(); abrirPestana(n.dataset.tab);
  });
  // Resumen
  $('v4-pause').addEventListener('click', accion(async () => { if (await enviar({ fn: 'pause', titulo: t('Pause contract'), peligro: 'Every write stops (create, spend, transfer, slots, NFT) until an admin resumes it.' })) await refrescarEstado(); }));
  $('v4-unpause').addEventListener('click', accion(async () => { if (await enviar({ fn: 'unpause', titulo: t('Resume contract') })) await refrescarEstado(); }));
  $('v4-tracking-toggle-1').addEventListener('click', accion(alternarContador));
  $('v4-tracking-toggle').addEventListener('click', accion(alternarContador));
  // Roles
  $('v4-role-save').addEventListener('click', accion(() => guardarRoles($('v4-role-addr').value, Array.from(document.querySelectorAll('#v4-role-checks input:checked')).reduce((a, x) => a | Number(x.value), 0))));
  $('v4-owner-transfer').addEventListener('click', accion(async () => {
    const a = direccion($('v4-owner-new').value, 'New owner');
    if (a === S.owner) throw new Error(t('That account is already the owner.'));
    if (await enviar({ fn: 'transferOwnership', args: [a], titulo: t('Start ownership transfer to') + ' ' + corto(a), palabra: 'TRANSFER',
      peligro: 'The new owner must accept it from its own wallet. Until then you are still the owner.' })) await refrescarEstado();
  }));
  $('v4-owner-accept').addEventListener('click', accion(async () => { if (await enviar({ fn: 'acceptOwnership', titulo: t('Accept ownership') })) await refrescarEstado(); }));
  $('v4-roles-renounce').addEventListener('click', accion(async () => { if (await enviar({ fn: 'renounceRoles', titulo: t('Renounce my roles'), palabra: 'RENOUNCE', peligro: 'Your wallet will lose its roles on this contract.' })) await refrescarEstado(); }));
  // Tablas
  $('v4-tipo-new').addEventListener('click', accion(() => editarLimites(null)));
  $('v4-tipo-search').addEventListener('input', accion(() => pintarTipos(false)));
  // Jugadores
  $('v4-player-load').addEventListener('click', accion(pintarJugador));
  $('v4-player-addr').addEventListener('keydown', (e) => { if (e.key === 'Enter') accion(pintarJugador)(); });
  // Usos y lotes
  $('v4-log-send').addEventListener('click', accion(anotarUsos));
  $('v4-batch-add').addEventListener('click', accion(() => filaLote()));
  $('v4-batch-newop').addEventListener('click', () => { $('v4-batch-op').value = opIdNuevo(); });
  $('v4-batch-sim').addEventListener('click', accion(simularLote));
  $('v4-batch-send').addEventListener('click', accion(enviarLote));
  $('v4-batch-check').addEventListener('click', accion(comprobarOp));
  // NFT
  $('v4-nft-collection').addEventListener('click', accion(editarColeccion));
  $('v4-nft-uri').addEventListener('click', accion(editarUri));
  $('v4-nft-royalty').addEventListener('click', accion(editarRegalias));
  $('v4-nft-make').addEventListener('click', accion(hacerNft));
  $('v4-nft-look').addEventListener('click', accion(verToken));
  // Migración
  $('v4-exp-all').addEventListener('click', accion(() => exportar(null)));
  $('v4-exp-one').addEventListener('click', accion(() => exportar(direccion($('v4-exp-addr').value, 'Only one player'))));
  $('v4-imp-file').addEventListener('change', accion(leerArchivo));
  $('v4-imp-chunk').addEventListener('change', accion(leerArchivo));
  $('v4-imp-run').addEventListener('click', accion(importar));
  $('v4-leg-set').addEventListener('click', accion(fijarOrigen));
  $('v4-leg-range').addEventListener('click', accion(importarRango));
  $('v4-leg-user-run').addEventListener('click', accion(importarJugadorViejo));
  $('v4-seal').addEventListener('click', accion(sellar));
  // Tesoro
  $('v4-t-use').addEventListener('click', accion(cargarTesoro));
  $('v4-t-pause').addEventListener('click', accion(async () => { if (await enviar({ cual: 'tesoro', fn: 'pause', titulo: t('Pause treasury'), peligro: 'Deposits and payments stop. Withdrawals keep working.' })) await pintarTesoro(); }));
  $('v4-t-unpause').addEventListener('click', accion(async () => { if (await enviar({ cual: 'tesoro', fn: 'unpause', titulo: t('Resume treasury') })) await pintarTesoro(); }));
  $('v4-t-roles').addEventListener('click', accion(async () => {
    const r = await pedir({ titulo: t('Treasury roles'), campos: [{ id: 'a', etiqueta: 'Account', mono: true, max: 42 }, { id: 'adm', tipo: 'checkbox', etiqueta: 'Admin' }, { id: 'op', tipo: 'checkbox', etiqueta: 'Operator (multisend)' }, { id: 'gu', tipo: 'checkbox', etiqueta: 'Guardian (pause)' }],
      validar: (v) => ({ a: direccion(v.a, 'Account'), m: (v.adm ? 1 : 0) | (v.op ? 2 : 0) | (v.gu ? 4 : 0) }) });
    if (r && await enviar({ cual: 'tesoro', fn: 'setRoles', args: [r.a, r.m], titulo: t('Treasury roles') + ' · ' + corto(r.a), peligro: r.m === 0 ? 'This account will lose all its roles.' : null })) await pintarTesoro();
  }));
  $('v4-tp-save').addEventListener('click', accion(guardarSocio));
  $('v4-tr-deposit').addEventListener('click', accion(async () => {
    const w = cantidad($('v4-tr-amount').value, 18, 'Amount');
    if (await enviar({ cual: 'tesoro', fn: 'depositRevenue', args: [], valor: w, titulo: t('Deposit and split among partners') })) await pintarTesoro();
  }));
  $('v4-tr-distribute').addEventListener('click', accion(async () => {
    const w = cantidad($('v4-tr-amount').value, 18, 'Amount');
    if (await enviar({ cual: 'tesoro', fn: 'distribute', args: [NATIVE, w], titulo: t('Split the free balance among partners') })) await pintarTesoro();
  }));
  $('v4-to-look').addEventListener('click', accion(verDeuda));
  $('v4-to-withdraw').addEventListener('click', accion(async () => {
    const tk = await token('v4-ms-token');
    if (await enviar({ cual: 'tesoro', fn: 'withdraw', args: [tk.dir], titulo: t('Withdraw what is owed to me') + ' (' + tk.sim + ')' })) { await pintarTesoro(); await verDeuda(); }
  }));
  $('v4-ms-rows').addEventListener('input', () => { clearTimeout(S.relojPagos); S.relojPagos = setTimeout(resumenPagos, 300); });
  $('v4-ms-token').addEventListener('change', resumenPagos);
  $('v4-ms-from').addEventListener('change', permisos);
  $('v4-ms-send').addEventListener('click', accion(multisend));
  $('v4-sw-send').addEventListener('click', accion(async () => {
    const tk = await token('v4-ms-token');
    const a = direccion($('v4-sw-to').value, 'Send to'), w = cantidad($('v4-sw-amount').value, tk.dec, 'Amount');
    if (await enviar({ cual: 'tesoro', fn: 'sweep', args: [tk.dir, a, w], titulo: t('Sweep') + ' ' + E().formatUnits(w, tk.dec) + ' ' + tk.sim + ' → ' + corto(a), palabra: 'SWEEP' })) await pintarTesoro();
  }));
  // Desplegar
  $('v4-dep-ext').addEventListener('click', accion(() => desplegar('extension')));
  $('v4-dep-core').addEventListener('click', accion(() => desplegar('items')));
  $('v4-dep-tres').addEventListener('click', accion(() => desplegar('tesoro')));
  $('v4-dep-role').addEventListener('click', accion(rolRelayer));
  $('v4-dep-use').addEventListener('click', accion(usarDesplegados));
  // Actividad
  $('v4-act-clear').addEventListener('click', () => { guardar(CLAVE_DIARIO, diario().filter((x) => x.estado === 'pending')); pintarActividad(); });
  root.addEventListener('gf-red', accion(() => arrancar(false)));
  root.addEventListener('gf-admin-preferences', () => { pintarResumen(); cargarPestana(S.tab); });

  try { S.source = root.sessionStorage.getItem('gf_v4_fuente') || 'server'; } catch (_) { S.source = 'server'; }
  $('v4-source').value = S.source;
  let pestana = 'resumen';
  try { pestana = root.sessionStorage.getItem('gf_v4_pestana') || 'resumen'; } catch (_) { /* nada */ }
  abrirPestana(document.querySelector('[data-panel="' + pestana + '"]') ? pestana : 'resumen');
  permisos();
  arrancar(false);
  root.GFContratoV4 = Object.freeze({ version: 1, estado: () => ({ cuenta: S.account, cadena: S.chainId, contrato: S.addr, version: S.version, roles: S.roles, dueno: S.owner, tesoro: S.tAddr }) });
})(window);
