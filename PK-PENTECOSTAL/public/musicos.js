/* PK-PENTECOSTAL · Vista de músicos (/musicos)
 * Sigue la canción que el operador abre o proyecta y marca la estrofa que está en pantalla.
 * Solo lee: no necesita vincular el teléfono. Tono, capo, cifrado y tamaño se guardan en cada teléfono.
 */
(() => {
  'use strict';
  const A = window.PKAcordes;
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const store = {
    get(k, d) { try { const v = localStorage.getItem('pkmu.' + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem('pkmu.' + k, JSON.stringify(v)); } catch (_) { /* sin almacenamiento */ } },
  };

  const op = { capo: store.get('capo', 0), latino: store.get('latino', false), tam: store.get('tam', 22), letra: store.get('letra', false), claro: store.get('claro', false) };
  let estado = null;          // último estado del servidor
  let manual = null;          // { libro, id } elegida a mano (deja de seguir al operador)
  let actual = null;          // { libro, id, s (canción), clave }
  let ultimaEstrofa = -1;
  const libros = new Map();   // cancionero -> { t, canciones }

  async function cancionero(libro, fresco) {
    const c = libros.get(libro);
    if (c && !fresco && Date.now() - c.t < 20000) return c.canciones;
    const r = await fetch('/api/cancionero/' + encodeURIComponent(libro), { cache: 'no-store' });
    if (!r.ok) throw new Error('No se pudo leer el cancionero');
    const canciones = await r.json();
    libros.set(libro, { t: Date.now(), canciones });
    return canciones;
  }
  const claveDe = (x) => x ? x.libro + '|' + x.id : '';
  const transp = () => (actual ? store.get('t.' + actual.clave, 0) : 0);

  // ---------------------------------------------------------------- Qué canción mostrar
  function objetivo() {
    if (manual) return { ...manual, como: 'manual' };
    const v = estado && estado.vivo;
    if (v && v.tipo === 'cancion' && v.cancion) return { ...v.cancion, como: 'vivo' };
    if (estado && estado.musicos) return { ...estado.musicos, como: 'abierta' };
    return null;
  }
  let pidiendo = '';
  async function actualizar() {
    const o = objetivo();
    const clave = claveDe(o);
    pintarEstado(o);
    pintarAviso(o);
    if (!o) { if (actual) { actual = null; pintarVacio(); } return; }
    if (actual && actual.clave === clave) { marcarVivo(); return; }
    if (pidiendo === clave) return;
    pidiendo = clave;
    try {
      const lista = await cancionero(o.libro, true);
      const s = lista.find((x) => String(x.id) === String(o.id));
      if (claveDe(objetivo()) !== clave) return; // ya cambió otra vez
      if (!s) { actual = null; pintarVacio('No se encontró la canción en ' + o.libro); return; }
      actual = { libro: o.libro, id: o.id, s, clave };
      ultimaEstrofa = -1;
      pintarCancion();
      window.scrollTo({ top: 0 });
      marcarVivo();
    } catch (e) { pintarVacio('⚠ ' + e.message); }
    finally { if (pidiendo === clave) pidiendo = ''; }
  }

  function pintarEstado(o) {
    const e = $('#estado');
    const vivoAqui = o && estado && estado.vivo && estado.vivo.cancion && claveDe(estado.vivo.cancion) === claveDe(o);
    e.className = 'estado' + (vivoAqui ? ' vivo' : o && o.como === 'abierta' ? ' abierta' : '');
    e.textContent = vivoAqui ? '● En pantalla' : o && o.como === 'manual' ? '📌 Elegida aquí' : o ? '◌ Abierta, aún no en pantalla' : 'Sin canción';
  }
  // Avisos: elegida a mano (volver a seguir) · el operador ya abrió la siguiente
  function pintarAviso(o) {
    const a = $('#aviso');
    let html = '';
    if (manual) html = '📌 Está viendo una canción elegida en este teléfono. <button id="avSeguir">↩ Seguir al operador</button>';
    else if (o && o.como === 'vivo' && estado.musicos && claveDe(estado.musicos) !== claveDe(o)) html = `⏭ Siguiente: <b>${esc(estado.musicos.ti || 'otra canción')}</b> <button id="avVer">Ver</button>`;
    a.innerHTML = html;
    a.classList.toggle('hidden', !html);
  }
  document.addEventListener('click', (e) => {
    if (e.target.id === 'avSeguir') { manual = null; actualizar(); }
    if (e.target.id === 'avVer' && estado.musicos) { manual = { libro: estado.musicos.libro, id: estado.musicos.id }; actualizar(); }
  });

  function pintarVacio(msg) {
    $('#titulo').textContent = 'Esperando una canción…';
    $('#sub').textContent = '';
    $('#hoja').innerHTML = `<div class="vacio"><span class="big">🎸</span>${esc(msg || 'Cuando el operador abra o proyecte una canción, aparece aquí con sus acordes.')}</div>`;
    document.title = 'Músicos · PK-PENTECOSTAL';
  }

  function tonoOriginal(s) { return (s.tono && A.esAcorde(s.tono) ? s.tono : '') || A.primerAcorde(s.ac || ''); }
  function pintarCancion() {
    const s = actual.s;
    const t = transp();
    const orig = tonoOriginal(s);
    const latino = op.latino;
    let tonoTxt = '';
    if (orig) {
      const suena = A.transponer(orig, { semitonos: t, latino });
      tonoTxt = `Tono <span class="tono">${esc(suena)}</span>` + (t ? ` <small>(original ${esc(A.transponer(orig, { latino }))})</small>` : '')
        + (op.capo ? ` · Capo ${op.capo}: forma <span class="tono">${esc(A.transponer(orig, { semitonos: t - op.capo, latino }))}</span>` : '');
    } else if (s.tono) tonoTxt = 'Tono ' + esc(s.tono);
    $('#titulo').textContent = s.ti;
    $('#sub').innerHTML = [esc(actual.libro), tonoTxt].filter(Boolean).join(' · ');
    document.title = s.ti + ' · Músicos';
    $('#tVal').textContent = (t > 0 ? '+' : '') + t;
    $('#cVal').textContent = op.capo;
    const conAc = !!s.ac;
    const hoja = $('#hoja');
    hoja.classList.toggle('solo-letra', op.letra);
    hoja.innerHTML = (conAc || op.letra ? '' : '<p class="sin-acordes">Esta canción todavía no tiene acordes. Se pueden agregar en el computador: Canciones → ✎ Editar → 🎸 Acordes.</p>')
      + A.html(conAc ? s.ac : s.le, { semitonos: t - op.capo, latino, soloLetra: op.letra });
    ultimaEstrofa = -1;
  }

  // ---------------------------------------------------------------- La estrofa que está en pantalla
  function marcarVivo() {
    const hoja = $('#hoja');
    hoja.querySelectorAll('.activa, .vivo').forEach((x) => x.classList.remove('activa', 'vivo'));
    const v = estado && estado.vivo;
    if (!actual || !v || !v.cancion || claveDe(v.cancion) !== actual.clave) return;
    const lineasVivas = String(v.texto || '').split('\n').map(norm).filter(Boolean);
    if (!lineasVivas.length) return;
    // El proyector puede partir una línea larga en dos renglones: se compara por palabras, no línea por línea
    const todo = ' ' + lineasVivas.join(' ') + ' ';
    const vivas = { has: (t) => !!t && (todo.includes(' ' + t + ' ') || lineasVivas.some((x) => x.length > 8 && (' ' + t + ' ').includes(' ' + x + ' '))) };
    const estrofas = [...hoja.querySelectorAll('.pk-ac-est')];
    const lineasDe = (el) => [...el.querySelectorAll('.pk-ac-l')];
    // Texto de la línea sin los acordes
    const textoDe = (l) => norm(l.classList.contains('con') ? [...l.querySelectorAll('.pk-ac-t')].map((x) => x.textContent).join('') : l.textContent);
    const puntos = estrofas.map((el) => lineasDe(el).filter((l) => vivas.has(textoDe(l))).length);
    const max = Math.max(0, ...puntos);
    if (!max) return;
    // Coro repetido: se elige la siguiente aparición después de la última marcada
    const candidatas = puntos.map((p, i) => (p === max ? i : -1)).filter((i) => i >= 0);
    const i = candidatas.find((x) => x >= ultimaEstrofa) ?? candidatas[0];
    ultimaEstrofa = i;
    const el = estrofas[i];
    el.classList.add('activa');
    lineasDe(el).forEach((l) => { if (vivas.has(textoDe(l))) l.classList.add('vivo'); });
    const r = el.getBoundingClientRect(), cab = $('.cab').getBoundingClientRect().bottom;
    if (r.top < cab + 10 || r.bottom > innerHeight - 20) window.scrollTo({ top: scrollY + r.top - cab - 16, behavior: 'smooth' });
  }

  // ---------------------------------------------------------------- Controles (se guardan en este teléfono)
  function aplicarOpciones() {
    document.body.classList.toggle('claro', op.claro);
    $('#hoja').style.setProperty('--tam', op.tam + 'px');
    $('#bLatino').classList.toggle('on', op.latino);
    $('#bLetra').classList.toggle('on', op.letra);
    $('#bClaro').classList.toggle('on', op.claro);
    for (const k of Object.keys(op)) store.set(k, op[k]);
    if (actual) { pintarCancion(); marcarVivo(); }
  }
  const tono = (d) => { if (!actual) return; const t = Math.max(-11, Math.min(11, transp() + d)); store.set('t.' + actual.clave, t); aplicarOpciones(); };
  $('#tMenos').addEventListener('click', () => tono(-1));
  $('#tMas').addEventListener('click', () => tono(1));
  $('#tVal').addEventListener('click', () => { if (actual) { store.set('t.' + actual.clave, 0); aplicarOpciones(); } });
  $('#cMenos').addEventListener('click', () => { op.capo = Math.max(0, op.capo - 1); aplicarOpciones(); });
  $('#cMas').addEventListener('click', () => { op.capo = Math.min(9, op.capo + 1); aplicarOpciones(); });
  $('#aMenos').addEventListener('click', () => { op.tam = Math.max(12, op.tam - 2); aplicarOpciones(); });
  $('#aMas').addEventListener('click', () => { op.tam = Math.min(60, op.tam + 2); aplicarOpciones(); });
  $('#bLatino').addEventListener('click', () => { op.latino = !op.latino; aplicarOpciones(); });
  $('#bLetra').addEventListener('click', () => { op.letra = !op.letra; aplicarOpciones(); });
  $('#bClaro').addEventListener('click', () => { op.claro = !op.claro; aplicarOpciones(); });

  // ---------------------------------------------------------------- Elegir otra canción (sin cambiar nada al operador)
  let todas = null;
  async function abrirLista() {
    $('#lista').classList.remove('hidden');
    $('#lBuscar').value = ''; $('#lBuscar').focus();
    if (!todas) {
      $('#lItems').innerHTML = '<div class="vacio">Cargando canciones…</div>';
      try {
        const nombres = await (await fetch('/api/cancioneros', { cache: 'no-store' })).json();
        const listas = await Promise.all(nombres.map((n) => cancionero(n).then((l) => l.map((s) => ({ libro: n, id: s.id, ti: s.ti, ac: !!s.ac, n: norm(s.ti + ' ' + s.le) }))).catch(() => [])));
        todas = listas.flat().sort((a, b) => (b.ac - a.ac) || a.ti.localeCompare(b.ti, 'es'));
      } catch (e) { $('#lItems').innerHTML = `<div class="vacio">⚠ ${esc(e.message)}</div>`; return; }
    }
    filtrar();
  }
  function filtrar() {
    const q = norm($('#lBuscar').value);
    const w = q.split(' ').filter(Boolean);
    const l = (w.length ? todas.filter((s) => w.every((x) => s.n.includes(x))) : todas).slice(0, 200);
    $('#lItems').innerHTML = l.map((s) => `<div class="it" data-l="${esc(s.libro)}" data-i="${esc(s.id)}">${s.ac ? '<span class="g">🎸</span>' : ''}${esc(s.ti)}<small>${esc(s.libro)}</small></div>`).join('') || '<div class="vacio">Sin resultados</div>';
  }
  $('#bLista').addEventListener('click', abrirLista);
  $('#lCerrar').addEventListener('click', () => $('#lista').classList.add('hidden'));
  $('#lBuscar').addEventListener('input', filtrar);
  $('#lItems').addEventListener('click', (e) => {
    const it = e.target.closest('.it'); if (!it) return;
    manual = { libro: it.dataset.l, id: it.dataset.i };
    $('#lista').classList.add('hidden');
    actualizar();
  });

  // ---------------------------------------------------------------- Conexión en vivo
  function conectar() {
    const es = new EventSource('/api/eventos');
    es.addEventListener('estado', (e) => {
      $('#conn').classList.add('hidden');
      const antes = estado;
      estado = JSON.parse(e.data);
      // El operador guardó cambios en la canción (p. ej. le puso acordes): se vuelve a leer
      if (actual && antes && estado.version !== antes.version && estado.musicos && antes.musicos && estado.musicos.t !== antes.musicos.t && claveDe(estado.musicos) === actual.clave) actual = null;
      actualizar();
    });
    es.onerror = () => $('#conn').classList.remove('hidden');
  }
  // La pantalla del teléfono no se apaga mientras se toca (donde el navegador lo permite)
  async function noApagar() { try { if (navigator.wakeLock && document.visibilityState === 'visible') await navigator.wakeLock.request('screen'); } catch (_) { /* no disponible por http */ } }
  document.addEventListener('visibilitychange', noApagar);
  noApagar();
  aplicarOpciones();
  conectar();
})();
