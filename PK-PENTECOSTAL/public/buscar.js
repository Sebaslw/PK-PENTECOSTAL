/* PK-PENTECOSTAL · 🔎 Buscador global (Ctrl+Shift+F o el botón «Buscar»)
 * Una palabra o frase busca a la vez en TODAS las Biblias, todos los cancioneros y las notas guardadas,
 * sin importar tildes ni mayúsculas. «Entre comillas» busca la frase exacta. Si se escribe una cita
 * («Juan 3:16», «sal 23») aparece primero para ir directo.
 * Teclado: ↑ ↓ para moverse · Enter = abrir y proyectar el versículo / abrir la canción · Shift+Enter = solo abrir
 */
(() => {
  'use strict';
  const PP = window.PP, PK = window.PK;
  if (!PP || !PK) return;
  const { $, esc, toast, api } = PP;

  const dlg = document.createElement('dialog');
  dlg.id = 'dlgBuscar';
  dlg.setAttribute('aria-label', 'Buscar');
  dlg.className = 'pk-buscar';
  dlg.innerHTML = `<div class="bq-cab">
      <span class="bq-lupa">🔎</span>
      <input id="bqInput" autocomplete="off" spellcheck="false" placeholder="Buscar en todas las Biblias, canciones y notas…  (Ej.: «el señor es mi pastor» · gracia · Juan 3:16)">
      <button type="button" id="bqCerrar" title="Cerrar (Esc)">✕</button>
    </div>
    <div class="bq-filtros" id="bqFiltros">
      <button type="button" data-f="todo" class="active">Todo</button>
      <button type="button" data-f="biblia">📖 Biblia <span class="pill" id="bqNB">0</span></button>
      <button type="button" data-f="canciones">🎵 Canciones <span class="pill" id="bqNC">0</span></button>
      <button type="button" data-f="notas">📝 Notas <span class="pill" id="bqNN">0</span></button>
      <span class="grow"></span><span class="bq-info" id="bqInfo"></span>
    </div>
    <div class="bq-res" id="bqRes"><div class="bq-vacio">Escriba al menos 2 letras. Busca en <b>todas</b> las versiones de la Biblia a la vez: aunque recuerde el versículo con las palabras de otra traducción, lo encuentra.</div></div>
    <div class="bq-pie"><span><kbd>↑</kbd><kbd>↓</kbd> moverse</span><span><kbd>Enter</kbd> abrir y proyectar el versículo · abrir la canción</span><span><kbd>Shift</kbd>+<kbd>Enter</kbd> solo abrir</span><span><kbd>Esc</kbd> cerrar</span></div>`;
  document.body.appendChild(dlg);

  const input = $('#bqInput', dlg), cont = $('#bqRes', dlg);
  let filtro = 'todo', items = [], sel = 0, pedido = 0, t = null, ultimo = null;

  // Resalta las palabras buscadas sin importar tildes (á, é… y ñ)
  function resaltar(texto, palabras) {
    let h = esc(texto);
    for (const w of palabras || []) {
      if (!w || w.length < 2) continue;
      const patron = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/[aeiou]/g, (c) => `[${c}${'áéíóú'['aeiou'.indexOf(c)]}${c === 'u' ? 'ü' : ''}]`).replace(/n/g, '[nñ]').replace(/ /g, '[\\s,.;:¡!¿?«»"\'-]+');
      // Solo al comienzo de una palabra («al» no se marca dentro de «tal»); fuera de las etiquetas <mark> ya puestas.
      // Si la palabra solo aparece dentro de otra (búsqueda por parte de palabra), se marca donde esté.
      try {
        const inicio = new RegExp('(?<![\\p{L}\\p{N}])(' + patron + ')(?![^<]*>)', 'giu');
        const nuevo = h.replace(inicio, '<mark>$1</mark>');
        h = nuevo !== h ? nuevo : h.replace(new RegExp('(' + patron + ')(?![^<]*>)', 'gi'), '<mark>$1</mark>');
      } catch (_) { /* patrón raro: sin resaltar */ }
    }
    return h;
  }
  const ref = (r) => `${PK.nomLibro(r.b)} ${r.c}:${r.h > r.v ? `${r.v}-${r.h}` : r.v}`;

  function pintar() {
    const r = ultimo;
    items = [];
    if (!r) return;
    let html = '';
    const ver = (f) => filtro === 'todo' || filtro === f;
    // Cita escrita directamente («Juan 3:16»)
    const cita = /\d/.test(input.value) ? PK.parsearRef(input.value) : null; // solo si trae números («gracia» no es una cita)
    if (cita && ver('biblia')) {
      items.push({ tipo: 'cita', ...cita });
      html += `<div class="bq-grupo">Ir a la cita</div><div class="bq-it" data-i="${items.length - 1}"><div class="bq-t pkv-no">📖 ${esc(PK.nomLibro(cita.libro))} ${cita.cap}${cita.v1 ? ':' + cita.v1 + (cita.v2 ? '-' + cita.v2 : '') : ''}</div><div class="bq-s pkv-no">Abrir en ${esc(PK.biblia() || 'la Biblia')}</div></div>`;
    }
    const lim = filtro === 'todo' ? 12 : 200;
    if (ver('biblia') && r.biblia.length) {
      html += `<div class="bq-grupo">📖 Biblia · ${r.totalBiblia} versículo${r.totalBiblia === 1 ? '' : 's'}${filtro === 'todo' && r.biblia.length > lim ? ` <button type="button" class="bq-mas" data-f="biblia">ver todos</button>` : ''}</div>`;
      for (const x of r.biblia.slice(0, lim)) {
        items.push({ tipo: 'verso', ...x });
        const otras = x.versiones.filter((v) => v !== x.sigla);
        html += `<div class="bq-it" data-i="${items.length - 1}"><div class="bq-t pkv-no">${esc(ref(x))} <span class="bq-ver">${esc(x.sigla)}</span>${x.otra ? ` <span class="bq-ver otra" title="Las palabras coinciden en la ${esc(x.otra)}">≈ ${esc(x.otra)}</span>` : otras.length ? ` <span class="bq-ver otras" title="También coincide en: ${esc(otras.join(', '))}">+${otras.length}</span>` : ''}</div><div class="bq-s larga pkv-no">${resaltar(x.texto, r.palabras)}</div></div>`;
      }
    }
    if (ver('canciones') && r.canciones.length) {
      html += `<div class="bq-grupo">🎵 Canciones · ${r.totalCanciones}${filtro === 'todo' && r.canciones.length > lim ? ` <button type="button" class="bq-mas" data-f="canciones">ver todas</button>` : ''}</div>`;
      for (const x of r.canciones.slice(0, lim)) {
        items.push({ tipo: 'cancion', ...x });
        html += `<div class="bq-it" data-i="${items.length - 1}"><div class="bq-t pkv-no">${resaltar(x.ti, r.palabras)}${x.ac ? ' <span title="Con acordes">🎸</span>' : ''}${x.tono ? ` <span class="bq-ver">${esc(x.tono)}</span>` : ''}</div><div class="bq-s pkv-no">${esc(x.libro)}${x.linea ? ' · ' + resaltar(x.linea, r.palabras) : ''}</div></div>`;
      }
    }
    if (ver('notas') && r.notas.length) {
      html += `<div class="bq-grupo">📝 Notas guardadas · ${r.notas.length}</div>`;
      for (const x of r.notas) {
        items.push({ tipo: 'nota', ...x });
        html += `<div class="bq-it" data-i="${items.length - 1}"><div class="bq-t pkv-no">${resaltar(x.titulo || 'Sin título', r.palabras)}</div><div class="bq-s pkv-no">${resaltar(x.linea, r.palabras)}</div></div>`;
      }
    }
    $('#bqNB', dlg).textContent = r.totalBiblia; $('#bqNC', dlg).textContent = r.totalCanciones; $('#bqNN', dlg).textContent = r.notas.length;
    $('#bqInfo', dlg).textContent = r.ms != null ? `${r.ms} ms` : '';
    cont.innerHTML = html || `<div class="bq-vacio">Sin resultados para «${esc(r.q)}».${filtro !== 'todo' ? ' Pruebe en «Todo».' : ''}</div>`;
    sel = 0; marcarSel();
  }
  function marcarSel(scroll) {
    cont.querySelectorAll('.bq-it').forEach((el) => el.classList.toggle('sel', +el.dataset.i === sel));
    if (scroll) cont.querySelector('.bq-it.sel')?.scrollIntoView({ block: 'nearest' });
  }

  async function buscar() {
    const q = input.value.trim();
    if (q.length < 2) { ultimo = null; items = []; cont.innerHTML = '<div class="bq-vacio">Escriba al menos 2 letras.</div>'; return; }
    const n = ++pedido;
    $('#bqInfo', dlg).textContent = 'Buscando…';
    if (!ultimo) cont.innerHTML = '<div class="bq-vacio">⏳ Buscando…</div>';
    try {
      const r = await api(`/api/buscar?q=${encodeURIComponent(q)}&v=${encodeURIComponent(PK.biblia() || '')}`);
      if (n !== pedido) return;
      ultimo = r; pintar();
    } catch (e) { if (n === pedido) { $('#bqInfo', dlg).textContent = ''; cont.innerHTML = `<div class="bq-vacio">⚠ ${esc(e.message)}</div>`; } }
  }

  async function elegir(i, soloAbrir) {
    const it = items[i]; if (!it) return;
    dlg.close();
    try {
      if (it.tipo === 'cita') PK.abrirVersiculo(it.libro, it.cap, it.v1, !soloAbrir && !!it.v1);
      else if (it.tipo === 'verso') PK.abrirVersiculo(it.b, it.c, it.v, !soloAbrir);
      else if (it.tipo === 'nota') { if (!PK.abrirNota(it.id)) toast('Esa nota ya no existe'); }
      else if (it.tipo === 'cancion') {
        const lista = await api('/api/cancionero/' + encodeURIComponent(it.libro));
        const s = lista.find((x) => String(x.id) === String(it.id));
        if (!s) return toast('Esa canción ya no está en ' + it.libro);
        PK.abrirCancion({ ...s, libro: it.libro });
      }
    } catch (e) { toast('Error: ' + e.message); }
  }

  input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(buscar, 220); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (items.length) { sel = (sel + 1) % items.length; marcarSel(true); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (items.length) { sel = (sel - 1 + items.length) % items.length; marcarSel(true); } }
    else if (e.key === 'Enter') { e.preventDefault(); clearTimeout(t); if (items.length) elegir(sel, e.shiftKey); else buscar(); }
  });
  cont.addEventListener('click', (e) => {
    const mas = e.target.closest('.bq-mas');
    if (mas) { ponerFiltro(mas.dataset.f); return; }
    const it = e.target.closest('.bq-it'); if (it) elegir(+it.dataset.i, e.shiftKey);
  });
  cont.addEventListener('mousemove', (e) => { const it = e.target.closest('.bq-it'); if (it && +it.dataset.i !== sel) { sel = +it.dataset.i; marcarSel(); } });
  function ponerFiltro(f) {
    filtro = f;
    dlg.querySelectorAll('#bqFiltros [data-f]').forEach((b) => b.classList.toggle('active', b.dataset.f === f));
    pintar(); input.focus();
  }
  $('#bqFiltros', dlg).addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) ponerFiltro(b.dataset.f); });
  $('#bqCerrar', dlg).addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }); // clic fuera de la ventana

  let preparado = false;
  function abrir(texto) {
    if (!preparado) { preparado = true; api('/api/buscar/preparar').catch(() => { preparado = false; }); } // índice listo mientras se escribe
    if (!dlg.open) dlg.showModal();
    if (texto != null) { input.value = texto; buscar(); }
    input.focus(); input.select();
  }
  $('#btnBuscarTodo')?.addEventListener('click', () => abrir());
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'f') { e.preventDefault(); e.stopPropagation(); abrir(); }
  }, true);
  window.PKBuscar = { abrir };
})();
