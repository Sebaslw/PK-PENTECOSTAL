/* PK-PENTECOSTAL · Panel: funciones nuevas
 *   📊 Presentaciones (PDF, PowerPoint, imágenes)   🎶 Música de fondo   🎤 Karaoke
 *   🎡 Ruleta / sorteo   💬 Chat entre operadores
 * Usa lo que control.js deja en window.PP (api, toast…) y window.PK (diapositivas del centro).
 */
(() => {
  'use strict';
  const PP = window.PP, PK = window.PK;
  if (!PP || !PK) return;
  const { api, toast, esc, store, $, $$ } = PP;
  const st = () => PP.estado() || {};
  const ahoraSrv = () => Date.now() + (st()._dif || 0);
  const fmtT = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
  const t = (s) => (window.I18N ? window.I18N.t(s) : s);

  // Subida con barra de progreso (PUT con el archivo tal cual)
  function subir(url, cuerpo, alProgreso) {
    return new Promise((ok, mal) => {
      const x = new XMLHttpRequest();
      x.open('PUT', url);
      x.upload.onprogress = (e) => { if (e.lengthComputable && alProgreso) alProgreso(e.loaded / e.total); };
      x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch (_) { /* nada */ }
        if (x.status >= 200 && x.status < 300) ok(d); else { const er = new Error(d.error || x.statusText); er.datos = d; mal(er); } };
      x.onerror = () => mal(new Error('No se pudo conectar con el programa'));
      x.send(cuerpo);
    });
  }
  function barra(sel) {
    const p = $(sel), i = p.querySelector('i'), s = p.querySelector('span');
    return {
      ver(txt, frac) { p.classList.remove('hidden'); s.textContent = txt; if (frac != null) i.style.width = Math.round(frac * 100) + '%'; },
      fin() { p.classList.add('hidden'); i.style.width = '0'; },
    };
  }

  // ================================================================ 📊 PRESENTACIONES
  let PRES = [];
  let pdfjs = null;
  async function cargarPdfjs() {
    if (!pdfjs) {
      pdfjs = await import('/vendor/pdfjs/pdf.min.mjs');
      pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdfjs/pdf.worker.min.mjs';
    }
    return pdfjs;
  }
  async function cargarPres(abrirId) {
    try { PRES = await api('/api/presentaciones'); } catch (_) { return; }
    pintarPres();
    if (abrirId) { const p = PRES.find((x) => x.id === abrirId); if (p) abrirPres(p); }
  }
  let presAbierta = null;
  function pintarPres() {
    $('#presLista').innerHTML = PRES.map((p) => `<div class="list-item pres-item${presAbierta === p.id ? ' active' : ''}" data-id="${esc(p.id)}">
        <span class="pres-mini" style="${p.diapositivas[0] ? `background-image:url('${esc(p.diapositivas[0])}')` : ''}"></span>
        <span class="pres-txt"><div class="t">${esc(p.nombre)}</div><div class="s">${p.diapositivas.length} ${t('diapositivas')}</div></span>
        <span class="pres-acc"><button data-ren title="Cambiar el nombre">✎</button><button data-del class="danger" title="Eliminar">🗑</button></span>
      </div>`).join('') || '<div class="empty"><span class="big">📊</span>Todavía no hay presentaciones.<br>Pulse <b>➕ Añadir presentación</b> o arrastre aquí un PDF, un PowerPoint o imágenes.</div>';
  }
  function abrirPres(p) {
    presAbierta = p.id; pintarPres();
    if (!p.diapositivas.length) return toast('Esta presentación no tiene diapositivas');
    PK.abrirDiapositivas('presentacion', p.nombre, `📊 ${p.diapositivas.length} ${t('diapositivas')} · ${t('clic para proyectar')}`,
      p.diapositivas.map((u, i) => ({ imagen: u, titulo: p.nombre, texto: '', label: String(i + 1) })));
  }
  $('#presLista').addEventListener('click', async (e) => {
    const it = e.target.closest('.pres-item'); if (!it) return;
    const p = PRES.find((x) => x.id === it.dataset.id); if (!p) return;
    if (e.target.closest('[data-del]')) {
      if (!confirm(`¿Eliminar la presentación "${p.nombre}"?`)) return;
      await api('/api/presentaciones?id=' + p.id, { method: 'DELETE' }).catch((er) => toast('Error: ' + er.message));
      if (presAbierta === p.id) presAbierta = null;
      return cargarPres();
    }
    if (e.target.closest('[data-ren]')) {
      const n = prompt('Nombre de la presentación', p.nombre);
      if (n && n.trim()) { await api('/api/presentaciones?id=' + p.id, { method: 'PUT', body: { nombre: n.trim() } }).catch((er) => toast('Error: ' + er.message)); cargarPres(); }
      return;
    }
    abrirPres(p);
  });

  // PDF → una imagen JPG por página (se dibuja aquí, con pdf.js, y se guarda en el programa)
  async function pdfADiapositivas(id, origen, bar, nombre) {
    const lib = await cargarPdfjs();
    const doc = await lib.getDocument(origen).promise;
    for (let n = 1; n <= doc.numPages; n++) {
      bar.ver(`${nombre}: ${t('página')} ${n} / ${doc.numPages}…`, (n - 1) / doc.numPages);
      const pag = await doc.getPage(n);
      const v1 = pag.getViewport({ scale: 1 });
      const escala = Math.min(2400 / v1.width, 2400 / v1.height);
      const vp = pag.getViewport({ scale: escala });
      const cv = document.createElement('canvas');
      cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height);
      await pag.render({ canvasContext: g, viewport: vp }).promise;
      const blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.9));
      await subir(`/api/presentaciones/diapositiva?id=${id}&nombre=${String(n).padStart(3, '0')}.jpg`, blob);
      pag.cleanup();
    }
    const total = doc.numPages;
    doc.destroy();
    return total;
  }
  const sinExt = (n) => n.replace(/\.[^.]+$/, '');
  let subiendoPres = false;
  async function añadirPres(files) {
    const lista = [...files];
    const pdfs = lista.filter((f) => /\.pdf$/i.test(f.name));
    const office = lista.filter((f) => /\.(pptx?|ppsx?|odp)$/i.test(f.name));
    const imgs = lista.filter((f) => /\.(jpe?g|png|webp)$/i.test(f.name)).sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
    if (!pdfs.length && !office.length && !imgs.length) return toast('Use un PDF, un PowerPoint (.pptx) o imágenes (.jpg .png)');
    if (subiendoPres) return toast('Espere a que termine la anterior');
    subiendoPres = true; $('#btnAddPres').disabled = true;
    const bar = barra('#presProg');
    let ultima = null;
    const crear = async (nombre) => (await api('/api/presentaciones', { method: 'POST', body: { nombre } })).id;
    try {
      for (const f of pdfs) {
        const id = await crear(sinExt(f.name));
        try { await pdfADiapositivas(id, { data: await f.arrayBuffer() }, bar, f.name); ultima = id; }
        catch (e) { await api('/api/presentaciones?id=' + id, { method: 'DELETE' }).catch(() => {}); toast(`No se pudo leer «${f.name}»: ${e.message}`, 6000); }
      }
      for (const f of office) {
        const id = await crear(sinExt(f.name));
        try {
          const r = await subir(`/api/presentaciones/office?id=${id}&nombre=${encodeURIComponent(f.name)}`, f, (p) => bar.ver(`${f.name}: ${t('subiendo')} ${Math.round(p * 100)} %`, p * 0.5));
          bar.ver(`${f.name}: ${t('convirtiendo las diapositivas')}…`, 0.6);
          if (r.pdf) await pdfADiapositivas(id, { url: r.pdf }, bar, f.name);
          ultima = id;
        } catch (e) {
          await api('/api/presentaciones?id=' + id, { method: 'DELETE' }).catch(() => {});
          if (e.datos && e.datos.sinConversor) alert(e.message); else toast(`No se pudo convertir «${f.name}»: ${e.message}`, 7000);
        }
      }
      if (imgs.length) {
        const id = await crear(imgs.length === 1 ? sinExt(imgs[0].name) : `${t('Imágenes')} ${new Date().toLocaleDateString('es')}`);
        for (let i = 0; i < imgs.length; i++) {
          bar.ver(`${t('Imagen')} ${i + 1} / ${imgs.length}…`, i / imgs.length);
          const ext = (imgs[i].name.match(/\.[^.]+$/) || ['.jpg'])[0].toLowerCase();
          await subir(`/api/presentaciones/diapositiva?id=${id}&nombre=${String(i + 1).padStart(3, '0')}${ext}`, imgs[i]);
        }
        ultima = id;
      }
    } catch (e) { toast('Error: ' + e.message, 6000); }
    finally { subiendoPres = false; $('#btnAddPres').disabled = false; bar.fin(); }
    await cargarPres(ultima);
    if (ultima) toast('✔ Presentación lista: clic en una diapositiva para proyectarla');
  }
  $('#btnAddPres').addEventListener('click', () => $('#presFile').click());
  $('#presFile').addEventListener('change', (e) => { if (e.target.files.length) añadirPres(e.target.files); e.target.value = ''; });
  const zonaP = $('#presLista');
  zonaP.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); zonaP.classList.add('soltar'); } });
  zonaP.addEventListener('dragleave', (e) => { if (!zonaP.contains(e.relatedTarget)) zonaP.classList.remove('soltar'); });
  zonaP.addEventListener('drop', (e) => { e.preventDefault(); zonaP.classList.remove('soltar'); if (e.dataTransfer?.files?.length) añadirPres(e.dataTransfer.files); });

  // ================================================================ 🎶 MÚSICA DE FONDO
  let MUS = { pistas: [], cfg: { volumen: 80, repetir: 'lista', aleatorio: false }, proyector: true };
  const musica = () => st().musica || null;
  const posMus = (m) => (m.estado === 'play' ? m.pos + (ahoraSrv() - m.t) / 1000 : m.pos);
  const ordenMus = (body) => api('/api/musica', { method: 'POST', body }).catch((e) => toast('Error: ' + e.message));
  async function cargarMusica() {
    try { MUS = await api('/api/musica'); } catch (_) { return; }
    pintarMusica(); pintarKaraoke();
  }
  function pintarMusica() {
    const m = musica();
    $('#musLista').innerHTML = MUS.pistas.map((p) => `<div class="list-item mus-item${m && m.url === p.url ? ' sonando' : ''}" data-url="${esc(p.url)}">
        <span class="mus-ico">${m && m.url === p.url ? (m.estado === 'play' ? '🔊' : '⏸') : '▶'}</span><span class="t">${esc(p.nombre.replace(/\.[^.]+$/, ''))}</span>
        <button data-del="${esc(p.nombre)}" class="danger" title="Quitar de la lista">✕</button></div>`).join('')
      || '<div class="empty"><span class="big">🎶</span>Todavía no hay música.<br>Pulse <b>➕ Añadir música</b> o arrastre aquí sus .mp3.</div>';
    const c = MUS.cfg || {};
    if (document.activeElement !== $('#musVol')) { $('#musVol').value = c.volumen ?? 80; $('#musVolTxt').textContent = (c.volumen ?? 80) + ' %'; }
    $('#musRepetir').value = c.repetir || 'lista';
    $('#musAleatorio').checked = !!c.aleatorio;
    $('#musAviso').classList.toggle('aviso-proy', !MUS.proyector);
    pintarReproductor();
  }
  let arrastraMus = false;
  function pintarReproductor() {
    const m = musica();
    $('#musPlayer').classList.toggle('hidden', !m);
    if (!m) return;
    $('#musNombre').textContent = (m.karaoke ? '🎤 ' : '') + m.nombre.replace(/\.[^.]+$/, '');
    $('#musPlay').textContent = m.estado === 'play' ? '⏸ Pausa' : '▶ Reproducir';
    $('#musPlay').classList.toggle('primary', m.estado === 'play');
    relojMus();
  }
  function relojMus() {
    const m = musica(); if (!m) return;
    const d = m.duracion || 0, p = d ? Math.min(d, posMus(m)) : posMus(m);
    $('#musTiempo').textContent = `${fmtT(p)} / ${d ? fmtT(d) : '…'}`;
    if (!arrastraMus && d) $('#musBarra').value = Math.round((p / d) * 1000);
  }
  setInterval(() => { const m = musica(); if (m && m.estado === 'play') relojMus(); }, 300);
  $('#musLista').addEventListener('click', (e) => {
    const del = e.target.closest('[data-del]');
    if (del) {
      if (!confirm(`¿Quitar «${del.dataset.del}» de la música?`)) return;
      return api('/api/musica?nombre=' + encodeURIComponent(del.dataset.del), { method: 'DELETE' }).then(cargarMusica).catch((er) => toast('Error: ' + er.message));
    }
    const it = e.target.closest('.mus-item'); if (!it) return;
    const m = musica();
    if (m && m.url === it.dataset.url) ordenMus({ accion: m.estado === 'play' ? 'pausa' : 'play' });
    else { ordenMus({ accion: 'play', url: it.dataset.url }); if (!MUS.proyector) toast('🔇 Abra 📽 Proyectar: la música suena por el proyector', 5000); }
  });
  $('#musPlay').addEventListener('click', () => { const m = musica(); if (m) ordenMus({ accion: m.estado === 'play' ? 'pausa' : 'play' }); });
  $('#musSig').addEventListener('click', () => ordenMus({ accion: 'siguiente' }));
  $('#musAnt').addEventListener('click', () => ordenMus({ accion: 'anterior' }));
  $('#musQuitar').addEventListener('click', () => ordenMus({ accion: 'quitar' }));
  $('#musFade').addEventListener('click', () => ordenMus({ accion: 'desvanecer', ms: 4000 }));
  let volT;
  $('#musVol').addEventListener('input', (e) => { $('#musVolTxt').textContent = e.target.value + ' %'; clearTimeout(volT); volT = setTimeout(() => ordenMus({ accion: 'ajustes', volumen: +e.target.value }).then((r) => { if (r && r.cfg) MUS.cfg = r.cfg; }), 80); });
  $('#musRepetir').addEventListener('change', (e) => ordenMus({ accion: 'ajustes', repetir: e.target.value }).then((r) => { if (r && r.cfg) MUS.cfg = r.cfg; }));
  $('#musAleatorio').addEventListener('change', (e) => ordenMus({ accion: 'ajustes', aleatorio: e.target.checked }).then((r) => { if (r && r.cfg) MUS.cfg = r.cfg; }));
  $('#musBarra').addEventListener('input', () => { arrastraMus = true; const m = musica(); if (m && m.duracion) $('#musTiempo').textContent = `${fmtT($('#musBarra').value / 1000 * m.duracion)} / ${fmtT(m.duracion)}`; });
  $('#musBarra').addEventListener('change', () => { arrastraMus = false; const m = musica(); if (m && m.duracion) ordenMus({ accion: 'ir', pos: $('#musBarra').value / 1000 * m.duracion }); });
  let subiendoMus = false;
  async function añadirMusica(files, alTerminar) {
    const lista = [...files].filter((f) => /\.(mp3|m4a|ogg|wav|aac|flac|opus)$/i.test(f.name));
    if (!lista.length) return toast('Use canciones .mp3, .m4a, .ogg, .wav, .aac o .flac');
    if (subiendoMus) return toast('Espere a que termine de guardar las anteriores');
    subiendoMus = true;
    const bar = barra('#musProg');
    let ultima = null;
    try {
      for (let i = 0; i < lista.length; i++) {
        const f = lista[i], pre = lista.length > 1 ? `(${i + 1}/${lista.length}) ` : '';
        try { const r = await subir('/api/musica/subir?nombre=' + encodeURIComponent(f.name), f, (p) => bar.ver(`${pre}«${f.name}» ${Math.round(p * 100)} %`, p)); ultima = r; }
        catch (e) { toast(`No se pudo guardar «${f.name}»: ${e.message}`); }
      }
    } finally { subiendoMus = false; bar.fin(); }
    await cargarMusica();
    if (ultima) { toast('✔ Música guardada'); if (alTerminar) alTerminar(ultima); }
  }
  $('#btnAddMus').addEventListener('click', () => $('#musFile').click());
  $('#musFile').addEventListener('change', (e) => { if (e.target.files.length) añadirMusica(e.target.files, musFileDestino); musFileDestino = null; e.target.value = ''; });
  let musFileDestino = null;
  const zonaM = $('#musLista');
  zonaM.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.types || [])].includes('Files')) { e.preventDefault(); zonaM.classList.add('soltar'); } });
  zonaM.addEventListener('dragleave', (e) => { if (!zonaM.contains(e.relatedTarget)) zonaM.classList.remove('soltar'); });
  zonaM.addEventListener('drop', (e) => { e.preventDefault(); zonaM.classList.remove('soltar'); if (e.dataTransfer?.files?.length) añadirMusica(e.dataTransfer.files); });

  // ================================================================ 🎤 KARAOKE
  // Cada diapositiva de la canción tiene la hora de la pista en que empieza. Se marcan una vez (Espacio en
  // cada cambio) y después «Cantar» las va proyectando solas al ritmo de la pista, con una barra de avance.
  const KAR = { s: null, k: '', pista: '', tiempos: [], modo: null, marcados: [], actual: -2, esperando: false, abierta: false };
  const claveCancion = (s) => `${s.libro}|${s.id}`;
  const nSlides = () => (PK.ctx() && PK.ctx().tipo === 'cancion' ? PK.ctx().items.length : 0);
  async function abrirKaraoke(s) {
    if (KAR.abierta && KAR.s && claveCancion(KAR.s) === claveCancion(s)) return cerrarKaraoke();
    if (s.enlinea) return toast('Primero guarde la canción en su cancionero (💾) para usar el karaoke');
    detenerKaraoke(false);
    Object.assign(KAR, { s, k: claveCancion(s), abierta: true, modo: null });
    try { const d = await api('/api/karaoke?k=' + encodeURIComponent(KAR.k)); KAR.pista = d.pista || ''; KAR.tiempos = d.tiempos || []; } catch (_) { KAR.pista = ''; KAR.tiempos = []; }
    if (!MUS.pistas.length) await cargarMusica();
    pintarKaraoke();
  }
  function cerrarKaraoke() { detenerKaraoke(); KAR.abierta = false; pintarKaraoke(); }
  const guardarKaraoke = () => api('/api/karaoke', { method: 'PUT', body: { k: KAR.k, pista: KAR.pista, tiempos: KAR.tiempos } }).catch((e) => toast('Error: ' + e.message));
  function pintarKaraoke() {
    const bar = $('#karaBar');
    const cancionAbierta = PK.cancion() && KAR.s && claveCancion(PK.cancion()) === KAR.k;
    bar.classList.toggle('hidden', !KAR.abierta || !cancionAbierta);
    bar.classList.toggle('marcando', KAR.modo === 'marcar');
    if (!KAR.abierta || !cancionAbierta) return;
    const n = nSlides();
    const opciones = MUS.pistas.map((p) => `<option value="${esc(p.url)}" ${p.url === KAR.pista ? 'selected' : ''}>${esc(p.nombre.replace(/\.[^.]+$/, ''))}</option>`).join('');
    const listo = KAR.tiempos.length > 0;
    const estado = KAR.modo === 'marcar'
      ? `⏺ ${t('Pulse')} <kbd>Espacio</kbd> ${t('cuando empiece cada diapositiva')} · ${KAR.marcados.length} / ${n}`
      : KAR.modo === 'cantar' ? `▶ ${t('Cantando: la letra avanza sola con la pista')}`
      : !KAR.pista ? t('Elija la pista (mp3) de esta canción')
      : listo ? `✔ ${t('Tiempos listos')}: ${KAR.tiempos.length} ${t('de')} ${n} ${t('diapositivas')}`
      : t('Falta marcar los tiempos: pulse «⏺ Marcar tiempos» y siga la canción');
    bar.innerHTML = `<b>🎤 Karaoke</b>
      <select id="karPista" title="Pista de la canción"><option value="">— ${t('Pista')} —</option>${opciones}</select>
      <button id="karSubir" title="Añadir una pista mp3">＋ ${t('Pista')}</button>
      ${KAR.modo === 'marcar'
        ? `<button id="karSig" class="primary kara-grande">⏭ ${t('Siguiente diapositiva')}</button><button id="karFin">✔ ${t('Terminar')}</button>`
        : KAR.modo === 'cantar' ? `<button id="karParar" class="danger">⏹ ${t('Detener')}</button>`
        : `<button id="karMarcar" ${KAR.pista ? '' : 'disabled'}>⏺ ${t('Marcar tiempos')}</button><button id="karCantar" class="primary" ${KAR.pista && listo ? '' : 'disabled'}>▶ ${t('Cantar')}</button>`}
      <span class="kara-est">${estado}</span>
      <button class="kara-x" id="karCerrar" title="Cerrar el karaoke">✕</button>`;
  }
  function iniciarPista() {
    KAR.esperando = true; KAR.actual = -2;
    return ordenMus({ accion: 'play', url: KAR.pista, karaoke: KAR.k });
  }
  function marcar() {
    if (!KAR.pista) return toast('Elija primero la pista');
    KAR.modo = 'marcar'; KAR.marcados = [];
    PK.limpiar();
    iniciarPista();
    if (!MUS.proyector) toast('Abra 📽 Proyectar para oír la pista', 5000);
    pintarKaraoke();
  }
  function marcarSiguiente() {
    const m = musica();
    if (!m || m.karaoke !== KAR.k) return;
    const n = nSlides();
    if (KAR.marcados.length >= n) return terminarMarcado();
    KAR.marcados.push(+posMus(m).toFixed(2));
    PK.proyectar(KAR.marcados.length - 1);
    pintarKaraoke();
  }
  function terminarMarcado() {
    if (KAR.marcados.length) { KAR.tiempos = KAR.marcados.slice(); guardarKaraoke(); toast(`✔ ${KAR.tiempos.length} tiempos guardados. Pulse «▶ Cantar» para usarlos.`); }
    detenerKaraoke();
  }
  function cantar() {
    if (!KAR.tiempos.length) return toast('Primero marque los tiempos');
    KAR.modo = 'cantar';
    PK.limpiar();
    iniciarPista();
    if (!MUS.proyector) toast('Abra 📽 Proyectar para oír la pista', 5000);
    pintarKaraoke();
  }
  function detenerKaraoke(pintar = true) {
    const m = musica();
    if (KAR.modo && m && m.karaoke === KAR.k) ordenMus({ accion: 'quitar' });
    KAR.modo = null; KAR.esperando = false;
    if (pintar) pintarKaraoke();
  }
  // Avance automático al cantar
  setInterval(() => {
    if (!KAR.modo) return;
    const m = musica();
    const nuestra = m && m.karaoke === KAR.k;
    if (KAR.esperando) { if (nuestra) KAR.esperando = false; else return; }
    if (!nuestra) { // la pista terminó o la quitaron
      if (KAR.modo === 'marcar') terminarMarcado(); else { KAR.modo = null; pintarKaraoke(); }
      return;
    }
    if (KAR.modo !== 'cantar' || m.estado !== 'play') return;
    const pos = posMus(m), T = KAR.tiempos;
    let i = -1; for (let j = 0; j < T.length; j++) if (T[j] <= pos + 0.05) i = j;
    if (i !== KAR.actual) {
      KAR.actual = i;
      if (i >= 0) PK.proyectar(i, { kara: { de: T[i], a: T[i + 1] ?? Math.max(T[i] + 4, m.duracion || T[i] + 8) } });
    }
  }, 100);
  $('#karaBar').addEventListener('click', (e) => {
    const id = e.target.closest('button')?.id;
    if (id === 'karMarcar') marcar();
    if (id === 'karSig') marcarSiguiente();
    if (id === 'karFin') terminarMarcado();
    if (id === 'karCantar') cantar();
    if (id === 'karParar') detenerKaraoke();
    if (id === 'karCerrar') cerrarKaraoke();
    if (id === 'karSubir') { musFileDestino = (r) => { KAR.pista = r.url; guardarKaraoke(); pintarKaraoke(); }; $('#musFile').click(); }
  });
  $('#karaBar').addEventListener('change', (e) => {
    if (e.target.id !== 'karPista') return;
    const nueva = e.target.value;
    if (KAR.tiempos.length && nueva !== KAR.pista && !confirm('¿Cambiar la pista? Los tiempos marcados eran de la otra pista: habrá que marcarlos de nuevo.')) { e.target.value = KAR.pista; return; }
    if (nueva !== KAR.pista) KAR.tiempos = [];
    KAR.pista = nueva; guardarKaraoke(); pintarKaraoke();
  });

  // ================================================================ 🎡 RULETA / SORTEO
  let RCFG = { listas: [] };
  const R = () => st().ruleta || { items: [], ganadores: [] };
  const itemsRul = () => $('#rulItems').value.split('\n').map((x) => x.trim()).filter(Boolean);
  const opcionesRul = () => ({ titulo: $('#rulTitulo').value.trim(), items: itemsRul(), sinRepetir: $('#rulSinRepetir').checked, sonido: $('#rulSonido').checked, confeti: $('#rulConfeti').checked });
  const ordenRul = (accion) => api('/api/ruleta', { method: 'POST', body: { accion, ...opcionesRul() } }).catch((e) => toast(e.message, 4000));
  let rulCargada = false;
  async function cargarRuleta() {
    try { RCFG = await api('/api/ruleta/config'); } catch (_) { return; }
    // Solo la primera vez: después no se pisa lo que la persona esté escribiendo
    if (!rulCargada) {
      rulCargada = true;
      const r = R();
      if (!$('#rulTitulo').value) $('#rulTitulo').value = r.titulo || RCFG.titulo || '';
      $('#rulSinRepetir').checked = RCFG.sinRepetir !== false;
      $('#rulSonido').checked = RCFG.sonido !== false;
      $('#rulConfeti').checked = RCFG.confeti !== false;
      const ult = RCFG.listas.find((l) => l.id === RCFG.ultima);
      if (!$('#rulItems').value.trim()) $('#rulItems').value = (r.items && r.items.length ? r.items : ult ? ult.items : []).join('\n');
    }
    pintarListasRul();
    pintarRuleta();
  }
  function pintarListasRul() {
    $('#rulListas').innerHTML = `<option value="">— ${t('Listas guardadas')} —</option>` + RCFG.listas.map((l) => `<option value="${esc(l.id)}" ${l.id === RCFG.ultima ? 'selected' : ''}>${esc(l.nombre)} (${l.items.length})</option>`).join('');
  }
  function pintarRuleta() {
    const r = R(), ahora = ahoraSrv();
    const girando = !!(r.giro && ahora < r.giro.inicio + r.giro.dur);
    // Los ganadores aparecen aquí cuando la rueda se detiene (no antes, para no adelantar la sorpresa)
    const ya = (r.ganadores || []).filter((g) => g.t <= ahora);
    $('#rulGanadores').innerHTML = ya.slice().reverse().map((g, i) => `<div class="list-item"><div class="t">${i === 0 ? '🏆 ' : ''}${esc(g.texto)}</div></div>`).join('') || '<div class="hint">Todavía no hay ganadores.</div>';
    $('#rulEstado').textContent = girando ? '🎡 Girando…' : r.visible ? '📺 En pantalla' : 'No está en pantalla';
    $('#rulGirar').disabled = girando;
    $('#rulOcultar').disabled = !r.visible;
  }
  setInterval(() => { if (R().giro) pintarRuleta(); }, 500);
  $('#rulMostrar').addEventListener('click', () => ordenRul('mostrar'));
  $('#rulGirar').addEventListener('click', () => ordenRul('girar'));
  $('#rulOcultar').addEventListener('click', () => api('/api/ruleta', { method: 'POST', body: { accion: 'ocultar' } }));
  $('#rulReiniciar').addEventListener('click', () => { if (confirm('¿Volver a poner a todos en la ruleta? Se borra la lista de ganadores.')) api('/api/ruleta', { method: 'POST', body: { accion: 'reiniciar' } }); });
  let rulT;
  ['#rulTitulo', '#rulSinRepetir', '#rulSonido', '#rulConfeti'].forEach((s) => $(s).addEventListener(s === '#rulTitulo' ? 'input' : 'change', () => { clearTimeout(rulT); rulT = setTimeout(() => api('/api/ruleta', { method: 'POST', body: { accion: 'opciones', ...opcionesRul(), items: undefined } }).catch(() => {}), 300); }));
  const guardarRCFG = () => api('/api/ruleta/config', { method: 'PUT', body: { listas: RCFG.listas, ultima: RCFG.ultima } }).then((c) => { RCFG = c; pintarListasRul(); });
  $('#rulListas').addEventListener('change', (e) => {
    const l = RCFG.listas.find((x) => x.id === e.target.value); if (!l) return;
    $('#rulItems').value = l.items.join('\n'); RCFG.ultima = l.id; guardarRCFG();
  });
  $('#rulGuardar').addEventListener('click', () => {
    const items = itemsRul(); if (items.length < 2) return toast('Escriba al menos 2 nombres u opciones');
    const actual = RCFG.listas.find((x) => x.id === $('#rulListas').value);
    const nombre = prompt('Nombre de la lista', actual ? actual.nombre : ($('#rulTitulo').value.trim() || 'Mi lista'));
    if (!nombre || !nombre.trim()) return;
    let l = RCFG.listas.find((x) => x.nombre.toLowerCase() === nombre.trim().toLowerCase());
    if (l) l.items = items; else { l = { id: 'l' + Date.now().toString(36), nombre: nombre.trim(), items }; RCFG.listas.push(l); }
    RCFG.ultima = l.id; guardarRCFG().then(() => toast('Lista guardada'));
  });
  $('#rulBorrar').addEventListener('click', () => {
    const l = RCFG.listas.find((x) => x.id === $('#rulListas').value); if (!l) return toast('Elija una lista guardada');
    if (!confirm(`¿Eliminar la lista "${l.nombre}"?`)) return;
    RCFG.listas = RCFG.listas.filter((x) => x !== l); RCFG.ultima = ''; guardarRCFG();
  });

  // ================================================================ 💬 CHAT ENTRE OPERADORES
  let equipo = true, chatVisto = store.get('chatVisto', 0), chatAbierto = false, chatIds = '';
  api('/api/movil/estado').then((r) => { equipo = !!r.equipo; if (!$('#chatNombre').value) $('#chatNombre').value = store.get('chatNombre', equipo ? 'Computador' : 'Celular'); }).catch(() => {});
  $('#chatNombre').value = store.get('chatNombre', '');
  $('#chatNombre').addEventListener('change', (e) => store.set('chatNombre', e.target.value.trim()));
  const miNombre = () => $('#chatNombre').value.trim() || (equipo ? 'Computador' : 'Celular');
  const esMio = (m) => m.de === miNombre() && !!m.cel === !equipo;
  function pitido() {
    try {
      const a = new (window.AudioContext || window.webkitAudioContext)(), t0 = a.currentTime;
      [[880, 0], [1320, 0.12]].forEach(([f, d]) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(0.15, t0 + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.18); o.connect(g).connect(a.destination); o.start(t0 + d); o.stop(t0 + d + 0.2); });
      setTimeout(() => a.close(), 600);
    } catch (_) { /* sin sonido */ }
  }
  function pintarChat(lista) {
    const ids = lista.map((m) => m.id).join(',');
    const nuevos = lista.filter((m) => m.id > chatVisto && !esMio(m));
    if (chatAbierto) { if (lista.length) { chatVisto = lista[lista.length - 1].id; store.set('chatVisto', chatVisto); } }
    $('#chatBadge').textContent = nuevos.length;
    $('#chatBadge').classList.toggle('hidden', chatAbierto || !nuevos.length);
    if (ids !== chatIds) {
      const antes = chatIds; chatIds = ids;
      const box = $('#chatMsgs');
      const abajo = box.scrollHeight - box.scrollTop - box.clientHeight < 40;
      box.innerHTML = lista.map((m) => `<div class="chat-msg${esMio(m) ? ' mio' : ''}"><span class="de">${m.cel ? '📱 ' : '💻 '}${esc(m.de)}<span class="h">${new Date(m.t).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}</span></span>${esc(m.texto)}</div>`).join('')
        || '<div class="chat-vacio">Escriba aquí para avisarle algo al equipo: «pon el Salmo 23», «sube el volumen»…<br><br>Los celulares vinculados también lo ven.</div>';
      if (abajo || !antes) box.scrollTop = box.scrollHeight;
      // Aviso de mensaje nuevo (no al abrir el panel por primera vez)
      const ultimo = lista[lista.length - 1];
      if (antes && ultimo && !esMio(ultimo) && !antes.split(',').includes(String(ultimo.id))) {
        pitido();
        if (!chatAbierto) { toast(`💬 ${ultimo.de}: ${ultimo.texto}`, 6000); $('#btnChat').classList.remove('nuevo'); void $('#btnChat').offsetWidth; $('#btnChat').classList.add('nuevo'); }
      }
    }
  }
  function abrirChat(si) {
    chatAbierto = si ?? !chatAbierto;
    $('#chatPanel').classList.toggle('hidden', !chatAbierto);
    pintarChat(st().chat || []);
    if (chatAbierto) { $('#chatMsgs').scrollTop = $('#chatMsgs').scrollHeight; $('#chatTxt').focus(); }
  }
  const enviarChat = (texto) => { if (!texto.trim()) return; api('/api/chat', { method: 'POST', body: { de: miNombre(), texto } }).catch((e) => toast('Error: ' + e.message)); };
  $('#btnChat').addEventListener('click', () => abrirChat());
  $('#chatCerrar').addEventListener('click', () => abrirChat(false));
  $('#chatLimpiar').addEventListener('click', () => { if (confirm('¿Borrar todos los mensajes del chat?')) api('/api/chat', { method: 'DELETE' }); });
  $('#chatForm').addEventListener('submit', (e) => { e.preventDefault(); enviarChat($('#chatTxt').value); $('#chatTxt').value = ''; });
  $('#chatRapidos').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) enviarChat(b.textContent); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && chatAbierto && document.activeElement === $('#chatTxt')) abrirChat(false); });

  // ================================================================ Conexión con el panel
  let musKey = '';
  function alEstado(s) {
    const m = s.musica;
    const k = m ? `${m.id}|${m.estado}|${m.url}` : '';
    if (k !== musKey) { musKey = k; pintarMusica(); }
    else relojMus();
    pintarRuleta();
    pintarChat(s.chat || []);
  }
  const prev = PP.alEstado;
  PP.alEstado = (s) => { if (prev) prev(s); alEstado(s); };
  window.PKX = {
    karaoke: abrirKaraoke,
    alAbrirCancion: (s) => {
      if (KAR.modo && (!s || claveCancion(s) !== KAR.k)) detenerKaraoke(false);
      if (!s || (KAR.s && claveCancion(s) !== KAR.k)) KAR.abierta = false;
      pintarKaraoke();
    },
    tecla: (e) => {
      if (KAR.modo !== 'marcar') return false;
      if ([' ', 'ArrowRight', 'ArrowDown', 'Enter', 'PageDown'].includes(e.key)) { marcarSiguiente(); return true; }
      return false;
    },
  };
  // ---------- Barra de pestañas: si no caben (pantallas de 1366 px, inglés…), solo íconos
  function ajustarPestañas() {
    const cab = $('header.top'), tabs = $('#tabs');
    if (!cab || !tabs) return;
    cab.classList.remove('c1', 'c2', 'c3');
    if (innerWidth <= 760) return; // celular: las pestañas van en su propia fila y se deslizan
    for (const paso of ['c1', 'c2', 'c3']) {
      if (tabs.scrollWidth <= tabs.clientWidth + 2) break;
      cab.classList.add(paso);
    }
  }
  let tabsT, anchoCab = 0;
  const pedirAjuste = () => { clearTimeout(tabsT); tabsT = setTimeout(ajustarPestañas, 80); };
  addEventListener('resize', pedirAjuste);
  // El ancho de la cabecera manda (más confiable que el evento resize: maximizar, mover a otra pantalla…)
  if ('ResizeObserver' in window) new ResizeObserver((e) => { const w = Math.round(e[0].contentRect.width); if (w !== anchoCab) { anchoCab = w; pedirAjuste(); } }).observe(document.body);
  window.I18N?.alCambiar(() => setTimeout(ajustarPestañas, 50));
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(ajustarPestañas);
  ajustarPestañas();

  // Al entrar a cada pestaña se refresca su lista
  $('#tabs').addEventListener('click', (e) => {
    setTimeout(ajustarPestañas, 0);
    const tab = e.target.closest('[data-tab]')?.dataset.tab;
    if (tab === 'presentaciones') cargarPres();
    if (tab === 'musica') cargarMusica();
    if (tab === 'ruleta') cargarRuleta();
  });
  cargarPres(); cargarMusica(); cargarRuleta();
  if (PP.estado()) alEstado(PP.estado());
})();
