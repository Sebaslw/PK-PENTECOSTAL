/* PK-PENTECOSTAL · Culto organizado (2.4.0)
 *   📋 Orden del culto (pestaña Culto): la lista del servicio armada antes (canciones, lecturas, notas, textos)
 *      y recorrida en el culto con ◀ ▶ o Ctrl+↓ / Ctrl+↑. Se ve igual en el computador y en los celulares.
 *   ⭐ Favoritos: la estrella junto al título guarda lo abierto; la barra de arriba lo abre con un clic.
 *   🚨 Aviso: un texto encima de lo que se proyecta, sin quitarlo, que se va solo («Carro mal parqueado…»).
 *   🎤 Escenario: monitor del predicador o los cantantes (/escenario) y mensajes privados («Quedan 5 minutos»).
 */
(() => {
  'use strict';
  const PP = window.PP, PK = window.PK;
  if (!PP || !PK) return;
  const { $, $$, esc, toast, api } = PP;
  const raiz = $('#cultoPane');
  if (!raiz) return;
  const t = (s) => (window.I18N ? window.I18N.t(s) : s);
  const ICONO = { biblia: '📖', cancion: '🎵', nota: '📝', texto: '💬' };
  const versionCorta = (n) => { const m = String(n || '').split(' - '); return (m[1] || m[0]).trim(); };

  let orden = { nombre: '', items: [], actual: -1 };
  let favoritos = [];
  let alerta = null, escenario = null;

  // ================================================================ Lo que está abierto en el centro
  function loAbierto() {
    const c = PK.ctx();
    if (!c) return null;
    if (c.tipo === 'biblia') {
      const s = PK.seleccion();
      const v2 = s && s.v2 > s.v1 ? s.v2 : undefined;
      return { tipo: 'biblia', b: c.libro, c: c.cap, v1: s ? s.v1 : undefined, v2,
        titulo: `${PK.nomLibro(c.libro)} ${c.cap}${s ? ':' + s.v1 + (v2 ? '-' + v2 : '') : ''}`, sub: versionCorta(PK.biblia()) };
    }
    if (c.tipo === 'cancion') {
      const s = PK.cancion();
      if (!s || s.enlinea || s.id == null) return null;
      return { tipo: 'cancion', libro: s.libro, cid: String(s.id), titulo: s.ti, sub: s.libro };
    }
    if (c.tipo === 'texto') {
      const n = PK.notaActual();
      if (n) return { tipo: 'nota', nid: n.id, titulo: n.titulo || t('Nota'), sub: t('Nota guardada') };
      const x = PK.textoActual();
      if (!x.cuerpo.trim()) return null;
      return { tipo: 'texto', titulo: x.titulo.trim() || x.cuerpo.trim().split('\n')[0].slice(0, 60), cuerpo: x.cuerpo };
    }
    return null;
  }
  const clave = (it) => it.tipo === 'biblia' ? `b|${it.b}|${it.c}|${it.v1 || ''}|${it.v2 || ''}`
    : it.tipo === 'cancion' ? `c|${it.libro}|${it.cid}` : it.tipo === 'nota' ? `n|${it.nid}` : `t|${it.titulo}|${it.cuerpo}`;

  // ================================================================ Abrir un elemento (del orden o de favoritos)
  const canCache = new Map(); // libro -> { t, lista }
  async function cancionDe(libro, id) {
    let c = canCache.get(libro);
    if (!c || Date.now() - c.t > 30000) { c = { t: Date.now(), lista: await api('/api/cancionero/' + encodeURIComponent(libro)) }; canCache.set(libro, c); }
    return c.lista.find((x) => String(x.id) === String(id)) || null;
  }
  const tabActual = () => ($('#tabs button.active') || {}).dataset?.tab || 'biblia';
  async function abrirItem(it, alAire) {
    const tab = tabActual();
    try {
      if (it.tipo === 'biblia') PK.abrirVersiculo(it.b, it.c, it.v1 || null, !!alAire && !!it.v1, it.v2 || null);
      else if (it.tipo === 'cancion') {
        const s = await cancionDe(it.libro, it.cid);
        if (!s) { toast(t('Esa canción ya no está en el cancionero') + ' (' + it.libro + ')', 3500); return false; }
        PK.abrirCancion({ ...s, libro: it.libro });
        if (alAire) PK.proyectar(0);
      } else if (it.tipo === 'nota') {
        if (!PK.abrirNota(it.nid)) { toast(t('Esa nota ya no existe'), 3000); return false; }
        if (alAire) PK.proyectar(0);
      } else {
        PK.cargarTexto(it.titulo, it.cuerpo);
        if (alAire) PK.proyectar(0);
      }
    } finally { if (tabActual() !== tab) PP.abrirTab(tab); } // se queda en la pestaña donde estaba
    return true;
  }

  // ================================================================ 📋 ORDEN DEL CULTO
  raiz.innerHTML = `
    <div class="cu-cab">
      <input id="cuNombre" class="grow" maxlength="120" placeholder="Nombre del culto (ej.: Culto dominical)">
    </div>
    <div class="cu-nav">
      <button id="cuAnt" title="Elemento anterior (Ctrl+↑)">◀</button>
      <div class="cu-ahora" id="cuAhora"></div>
      <button id="cuSig" class="primary" title="Siguiente elemento del culto (Ctrl+↓)">Siguiente ▶</button>
    </div>
    <div class="row cu-acc">
      <button id="cuAdd" class="primary grow" title="Añade la canción, el pasaje o la nota que está abierta en el centro">＋ Añadir lo abierto</button>
      <button id="cuTxt" title="Añadir un texto corto (anuncio, nombre del predicador…)">＋ Texto</button>
    </div>
    <form id="cuTxtForm" class="cu-txt hidden">
      <input id="cuTxtTi" maxlength="200" placeholder="Título (ej.: Bienvenida)">
      <textarea id="cuTxtCu" rows="3" placeholder="Texto (deje una línea en blanco para separar diapositivas)"></textarea>
      <div class="row"><button type="submit" class="primary grow">Añadir al orden</button><button type="button" id="cuTxtNo">Cancelar</button></div>
    </form>
    <div id="cuLista" class="cu-lista"></div>
    <div class="row cu-pie">
      <button id="cuEsc" class="grow" title="Monitor del predicador o los cantantes: lo que está al aire, lo que sigue, reloj y mensajes"><svg class="ic" aria-hidden="true"><use href="#i-escenario"/></svg> Vista de escenario</button>
      <button id="cuVaciar" class="danger" title="Quitar todo del orden del culto">🗑 Vaciar</button>
    </div>`;

  function pintarOrden() {
    const nom = $('#cuNombre');
    if (document.activeElement !== nom) nom.value = orden.nombre || '';
    const ya = orden.items[orden.actual];
    $('#cuAhora').innerHTML = ya ? `<small>${esc(t('Ahora'))} · ${orden.actual + 1}/${orden.items.length}</small><b>${esc(ya.titulo)}</b>`
      : `<small>${esc(orden.items.length ? t('Sin empezar') : t('Orden vacío'))}</small><b>${orden.items.length ? esc(t('Pulse Siguiente ▶ para empezar')) : '—'}</b>`;
    $('#cuAnt').disabled = orden.actual <= 0;
    $('#cuSig').disabled = orden.actual >= orden.items.length - 1;
    $('#cuLista').innerHTML = orden.items.map((it, i) => `
      <div class="cu-it${i === orden.actual ? ' ahora' : ''}${i < orden.actual ? ' hecho' : ''}" data-i="${i}" draggable="true">
        <span class="cu-n">${i + 1}</span><span class="cu-ic">${ICONO[it.tipo] || '•'}</span>
        <div class="cu-t" title="${esc(t('Clic: abrir · Doble clic: al aire'))}"><div class="t">${esc(it.titulo)}</div>${it.sub ? `<div class="s">${esc(it.sub)}</div>` : ''}</div>
        <span class="cu-b">
          <button data-a="aire" title="${esc(t('Abrir y poner al aire'))}">▶</button>
          <button data-a="sube" title="${esc(t('Subir'))}" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button data-a="baja" title="${esc(t('Bajar'))}" ${i === orden.items.length - 1 ? 'disabled' : ''}>↓</button>
          <button data-a="quita" class="danger" title="${esc(t('Quitar del orden'))}">✕</button>
        </span>
      </div>`).join('') || `<div class="hint cu-vacio">Arme aquí el culto antes de empezar: abra una canción, un pasaje o una nota y pulse <b>＋ Añadir lo abierto</b> (o el botón <b>📋＋</b> junto al título). En el culto, <b>Siguiente ▶</b> abre cada cosa en orden.</div>`;
  }

  async function guardarOrden(cambios) {
    const b = { nombre: orden.nombre, items: orden.items, ...cambios };
    try { orden = await api('/api/orden', { method: 'PUT', body: b }); pintarOrden(); }
    catch (e) { toast('Error: ' + e.message); }
  }
  async function irA(i, alAire) {
    if (i < 0 || i >= orden.items.length) return;
    try { const r = await api('/api/orden/actual', { method: 'POST', body: { i } }); orden.actual = r.actual; pintarOrden(); }
    catch (e) { return toast('Error: ' + e.message); }
    await abrirItem(orden.items[i], alAire);
  }
  function añadir(it) {
    if (!it) return toast(t('Abra primero una canción, un pasaje de la Biblia o una nota'), 3000);
    if (orden.items.length >= 80) return toast(t('El orden del culto ya tiene 80 elementos'));
    guardarOrden({ items: orden.items.concat(it) }).then(() => toast('📋 ' + t('Añadido al orden del culto') + ': ' + it.titulo));
  }
  $('#cuAdd').addEventListener('click', () => {
    const c = PK.ctx(), s = PK.cancion();
    if (c && c.tipo === 'cancion' && s && s.enlinea) return toast(t('Guarde primero la canción en su cancionero (💾) para añadirla'), 3500);
    añadir(loAbierto());
  });
  $('#cuTxt').addEventListener('click', () => { $('#cuTxtForm').classList.toggle('hidden'); $('#cuTxtTi').focus(); });
  $('#cuTxtNo').addEventListener('click', () => $('#cuTxtForm').classList.add('hidden'));
  $('#cuTxtForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const titulo = $('#cuTxtTi').value.trim(), cuerpo = $('#cuTxtCu').value;
    if (!cuerpo.trim()) return toast(t('Escriba algún texto'));
    añadir({ tipo: 'texto', titulo: titulo || cuerpo.trim().split('\n')[0].slice(0, 60), cuerpo });
    $('#cuTxtTi').value = ''; $('#cuTxtCu').value = ''; $('#cuTxtForm').classList.add('hidden');
  });
  let nomT;
  $('#cuNombre').addEventListener('input', (e) => { orden.nombre = e.target.value; clearTimeout(nomT); nomT = setTimeout(() => guardarOrden({}), 600); });
  $('#cuAnt').addEventListener('click', () => irA(orden.actual - 1));
  $('#cuSig').addEventListener('click', () => irA(orden.actual + 1));
  $('#cuVaciar').addEventListener('click', () => {
    if (!orden.items.length || !confirm(t('¿Quitar todo del orden del culto?'))) return;
    guardarOrden({ items: [], actual: -1 });
  });
  $('#cuLista').addEventListener('click', (e) => {
    const fila = e.target.closest('.cu-it'); if (!fila) return;
    const i = +fila.dataset.i;
    const a = e.target.closest('button[data-a]')?.dataset.a;
    const items = orden.items.slice();
    if (a === 'aire') return irA(i, true);
    if (a === 'sube' && i > 0) { [items[i - 1], items[i]] = [items[i], items[i - 1]]; return guardarOrden({ items }); }
    if (a === 'baja' && i < items.length - 1) { [items[i + 1], items[i]] = [items[i], items[i + 1]]; return guardarOrden({ items }); }
    if (a === 'quita') { items.splice(i, 1); return guardarOrden({ items }); }
    if (!a) irA(i, false);
  });
  $('#cuLista').addEventListener('dblclick', (e) => { const fila = e.target.closest('.cu-it'); if (fila && !e.target.closest('button')) irA(+fila.dataset.i, true); });
  // Arrastrar para reordenar
  let arrastre = -1;
  $('#cuLista').addEventListener('dragstart', (e) => { const f = e.target.closest('.cu-it'); if (!f) return; arrastre = +f.dataset.i; f.classList.add('arrastrando'); e.dataTransfer.effectAllowed = 'move'; });
  $('#cuLista').addEventListener('dragend', () => { arrastre = -1; $$('#cuLista .cu-it').forEach((x) => x.classList.remove('arrastrando', 'sobre')); });
  $('#cuLista').addEventListener('dragover', (e) => { const f = e.target.closest('.cu-it'); if (arrastre < 0 || !f) return; e.preventDefault(); $$('#cuLista .cu-it').forEach((x) => x.classList.toggle('sobre', x === f)); });
  $('#cuLista').addEventListener('drop', (e) => {
    const f = e.target.closest('.cu-it'); if (arrastre < 0 || !f) return;
    e.preventDefault();
    const a = arrastre, b = +f.dataset.i; arrastre = -1;
    if (a === b) return pintarOrden();
    const items = orden.items.slice(); const [x] = items.splice(a, 1); items.splice(b, 0, x);
    guardarOrden({ items });
  });
  // Ctrl+↓ / Ctrl+↑: siguiente / anterior del orden del culto (las flechas solas siguen moviendo las diapositivas)
  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || !orden.items.length || document.querySelector('dialog[open]')) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); irA(orden.actual + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); irA(Math.max(0, orden.actual - 1)); }
  }, true);

  // ================================================================ ⭐ FAVORITOS y 📋＋ junto al título
  const btnFav = $('#btnFav');
  btnFav.insertAdjacentHTML('afterend', `<button id="btnAlCulto" class="fav-btn hidden" title="Añadir al orden del culto"><svg class="ic" aria-hidden="true"><use href="#i-culto"/></svg><b>＋</b></button>`);
  const btnAlCulto = $('#btnAlCulto');
  function pintarBotones() {
    const it = loAbierto();
    btnFav.classList.toggle('hidden', !it);
    btnAlCulto.classList.toggle('hidden', !it);
    const es = !!it && favoritos.some((f) => clave(f) === clave(it));
    btnFav.classList.toggle('on', es);
    btnFav.title = t(es ? 'Quitar de favoritos' : 'Añadir a favoritos');
  }
  function pintarFavoritos() {
    const bar = $('#favBar');
    bar.classList.toggle('hidden', !favoritos.length);
    bar.innerHTML = `<span class="fav-et" title="${esc(t('Favoritos'))}"><svg class="ic" aria-hidden="true"><use href="#i-estrella"/></svg></span>` + favoritos.map((f, i) =>
      `<span class="fav-chip" data-i="${i}" title="${esc(f.titulo + (f.sub ? ' · ' + f.sub : '') + ' — ' + t('Clic: abrir · Doble clic: al aire'))}"><span class="fav-ic">${ICONO[f.tipo] || '•'}</span><span class="fav-t">${esc(f.titulo)}</span><button class="fav-x" data-x="${i}" title="${esc(t('Quitar de favoritos'))}">✕</button></span>`).join('');
    pintarBotones();
  }
  btnFav.addEventListener('click', async () => {
    const it = loAbierto(); if (!it) return;
    try {
      const r = await api('/api/favoritos', { method: 'POST', body: it });
      favoritos = r.items; pintarFavoritos();
      toast(r.favorito ? '⭐ ' + t('Añadido a favoritos') : t('Quitado de favoritos'));
    } catch (e) { toast('Error: ' + e.message); }
  });
  btnAlCulto.addEventListener('click', () => añadir(loAbierto()));
  let favClicT = null;
  $('#favBar').addEventListener('click', (e) => {
    const x = e.target.closest('[data-x]');
    if (x) {
      const items = favoritos.slice(); items.splice(+x.dataset.x, 1);
      return api('/api/favoritos', { method: 'PUT', body: { items } }).then((r) => { favoritos = r; pintarFavoritos(); }).catch((er) => toast('Error: ' + er.message));
    }
    const c = e.target.closest('.fav-chip'); if (!c) return;
    // Espera un momento por si es doble clic (al aire)
    clearTimeout(favClicT);
    favClicT = setTimeout(() => abrirItem(favoritos[+c.dataset.i], false), 220);
  });
  $('#favBar').addEventListener('dblclick', (e) => {
    const c = e.target.closest('.fav-chip'); if (!c || e.target.closest('[data-x]')) return;
    clearTimeout(favClicT); abrirItem(favoritos[+c.dataset.i], true);
  });
  // Lo abierto cambia con clics, teclas o el título del centro: se revisa la estrella
  const revisar = () => setTimeout(pintarBotones, 0);
  document.addEventListener('click', revisar, true);
  document.addEventListener('keyup', revisar, true);
  new MutationObserver(revisar).observe($('#cTitulo'), { childList: true, characterData: true, subtree: true });

  // ================================================================ 🚨 AVISO y 🎤 mensajes para el escenario
  const AVISOS = ['Se solicita al dueño del vehículo de placa ___ acercarse a la entrada', 'Se busca al acudiente del niño(a) ___', 'Llamado urgente para el hermano(a) ___', 'Favor silenciar los celulares', 'Los niños de la escuela dominical pueden pasar a su salón'];
  const MENSAJES = ['Quedan 5 minutos', 'Quedan 2 minutos', 'Ir terminando', 'Tiempo cumplido', 'Repetir el coro', 'Último coro', 'Más despacio', 'Subir el volumen'];
  let dlg = null;
  function crearDialogo() {
    dlg = document.createElement('dialog');
    dlg.id = 'dlgAviso'; dlg.className = 'dlg dlg-aviso';
    dlg.innerHTML = `<h3>🚨 Aviso en pantalla</h3>
      <div class="hint">Sale encima de lo que se está proyectando (sin quitarlo) y se va solo. Para emergencias o anuncios cortos.</div>
      <textarea id="avTxt" rows="2" maxlength="300" placeholder="Ej.: Se solicita al dueño del vehículo de placa ABC123 acercarse a la entrada"></textarea>
      <div class="av-chips" id="avChips">${AVISOS.map((a) => `<button type="button" data-av="${esc(a)}">${esc(a)}</button>`).join('')}</div>
      <div class="av-opc">
        <label>Color <select id="avColor"><option value="rojo">🔴 Rojo</option><option value="amarillo">🟡 Amarillo</option><option value="azul">🔵 Azul</option><option value="verde">🟢 Verde</option></select></label>
        <label>Dónde <select id="avPos"><option value="abajo">Abajo</option><option value="arriba">Arriba</option></select></label>
        <label>Tiempo <select id="avSeg"><option value="15">15 segundos</option><option value="30" selected>30 segundos</option><option value="60">1 minuto</option><option value="120">2 minutos</option><option value="0">Hasta quitarlo</option></select></label>
        <label class="chk"><input type="checkbox" id="avObs" checked> También en OBS (transmisión)</label>
      </div>
      <div class="av-estado" id="avEstado"></div>
      <div class="row"><button type="button" id="avMostrar" class="primary grow">🚨 Mostrar aviso</button><button type="button" id="avQuitar" class="danger">Quitar aviso</button></div>
      <hr>
      <h3>🎤 Mensaje para el escenario</h3>
      <div class="hint">Solo lo ven el predicador o los cantantes en la <b>vista de escenario</b>. Nunca sale en el proyector ni en la transmisión.</div>
      <div class="row"><input id="esTxt" class="grow" maxlength="200" placeholder="Ej.: Quedan 5 minutos"><button type="button" id="esEnviar" class="primary">Enviar</button><button type="button" id="esQuitar">Quitar</button></div>
      <div class="av-chips" id="esChips">${MENSAJES.map((a) => `<button type="button" data-es="${esc(a)}">${esc(a)}</button>`).join('')}</div>
      <div class="av-estado" id="esEstado"></div>
      <div class="row"><button type="button" id="avEsc" class="grow"><svg class="ic" aria-hidden="true"><use href="#i-escenario"/></svg> Abrir la vista de escenario</button><button type="button" id="avCerrar" class="grow">Cerrar</button></div>`;
    document.body.appendChild(dlg);
    $('#avChips', dlg).addEventListener('click', (e) => { const b = e.target.closest('[data-av]'); if (!b) return; const x = $('#avTxt', dlg); x.value = b.dataset.av; x.focus(); const i = x.value.indexOf('___'); if (i >= 0) x.setSelectionRange(i, i + 3); });
    $('#esChips', dlg).addEventListener('click', (e) => { const b = e.target.closest('[data-es]'); if (b) enviarEscenario(b.dataset.es); });
    $('#avMostrar', dlg).addEventListener('click', mostrarAlerta);
    $('#avTxt', dlg).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); mostrarAlerta(); } });
    $('#avQuitar', dlg).addEventListener('click', () => api('/api/alerta', { method: 'POST', body: { quitar: true } }).catch((e) => toast('Error: ' + e.message)));
    $('#esEnviar', dlg).addEventListener('click', () => enviarEscenario($('#esTxt', dlg).value));
    $('#esTxt', dlg).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); enviarEscenario($('#esTxt', dlg).value); } });
    $('#esQuitar', dlg).addEventListener('click', () => enviarEscenario(''));
    $('#avEsc', dlg).addEventListener('click', () => { dlg.close(); abrirEscenario(); });
    $('#avCerrar', dlg).addEventListener('click', () => dlg.close());
    window.I18N?.aplicar?.(dlg);
  }
  function mostrarAlerta() {
    const texto = $('#avTxt', dlg).value.trim();
    if (!texto) return toast(t('Escriba el aviso'));
    if (texto.includes('___')) return toast(t('Complete el espacio ___ del aviso'), 3000);
    api('/api/alerta', { method: 'POST', body: { texto, color: $('#avColor', dlg).value, posicion: $('#avPos', dlg).value, segundos: +$('#avSeg', dlg).value, obs: $('#avObs', dlg).checked } })
      .then(() => toast('🚨 ' + t('Aviso al aire'))).catch((e) => toast('Error: ' + e.message));
  }
  function enviarEscenario(texto) {
    if (dlg) $('#esTxt', dlg).value = texto;
    api('/api/escenario', { method: 'POST', body: { texto } }).then(() => { if (texto) toast('🎤 ' + t('Mensaje enviado al escenario')); }).catch((e) => toast('Error: ' + e.message));
  }
  let relojT = null;
  function pintarAviso() {
    $('#alertaDot').classList.toggle('hidden', !alerta && !escenario);
    $('#btnAlerta').classList.toggle('on', !!alerta);
    if (!dlg) return;
    const quedan = alerta && alerta.hasta ? Math.max(0, Math.round((alerta.hasta - Date.now()) / 1000)) : null;
    $('#avEstado', dlg).innerHTML = alerta ? `<span class="vivo">● ${esc(t('Al aire'))}</span> «${esc(alerta.texto)}»${quedan != null ? ` · ${esc(t('se quita en'))} ${quedan} s` : ''}` : '';
    $('#esEstado', dlg).innerHTML = escenario ? `<span class="vivo">● ${esc(t('En el escenario'))}</span> «${esc(escenario.texto)}»` : '';
    $('#avQuitar', dlg).disabled = !alerta;
    $('#esQuitar', dlg).disabled = !escenario;
    clearTimeout(relojT);
    if (alerta && alerta.hasta && dlg.open) relojT = setTimeout(pintarAviso, 1000);
  }
  $('#btnAlerta').addEventListener('click', () => { if (!dlg) crearDialogo(); pintarAviso(); dlg.showModal(); $('#avTxt', dlg).focus(); });

  // ================================================================ 🎤 Vista de escenario: QR para la tableta o el monitor
  let dlgEsc = null, info = null;
  function pintarQR(ip) {
    const url = `http://${ip}:${info.puerto}/escenario`;
    if (window.qrcode) {
      const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
      $('#esQr', dlgEsc).innerHTML = qr.createSvgTag({ cellSize: 6, margin: 4, scalable: true, alt: 'Código QR de la vista de escenario' });
    }
    $('#esUrl', dlgEsc).innerHTML = `<code>${esc(url)}</code>`;
  }
  async function abrirEscenario() {
    if (!dlgEsc) {
      dlgEsc = document.createElement('dialog');
      dlgEsc.id = 'dlgEscenario'; dlgEsc.className = 'dlg';
      dlgEsc.innerHTML = `<h3>🎤 Vista de escenario</h3>
        <div class="hint">Para el monitor del púlpito o la tableta del predicador y los cantantes: lo que está al aire en grande, el comienzo de lo que sigue, el reloj, «3 de 8», el orden del culto y sus mensajes (🚨 Aviso → Mensaje para el escenario). Solo muestra: no cambia nada.</div>
        <div id="esQr" class="mu-qr"></div>
        <div id="esUrl" class="mu-url"></div>
        <div id="esIpFila" class="row hidden"><label style="margin:0">Red:</label><select id="esIp" class="grow"></select></div>
        <ol class="hint">
          <li>En una tableta o celular: mismo <b>Wi-Fi</b> que este computador, abra la cámara y apunte al código.</li>
          <li>En un monitor conectado a este computador: <b>Abrir aquí</b>, arrastre la ventana a ese monitor y pulse ⛶.</li>
        </ol>
        <div class="row"><button type="button" id="esAbrir" class="grow">🖥 Abrir aquí en otra ventana</button><button type="button" id="esCerrar" class="primary grow">Cerrar</button></div>`;
      document.body.appendChild(dlgEsc);
      $('#esCerrar', dlgEsc).addEventListener('click', () => dlgEsc.close());
      $('#esAbrir', dlgEsc).addEventListener('click', () => window.open('/escenario' + (window.PK_VISOR > 1 ? '?canal=' + window.PK_VISOR : ''), 'pk-escenario', 'popup,width=1100,height=700'));
      $('#esIp', dlgEsc).addEventListener('change', () => pintarQR($('#esIp', dlgEsc).value));
      window.I18N?.aplicar?.(dlgEsc);
    }
    try { info = await api('/api/info'); } catch (e) { return toast('Error: ' + e.message); }
    const ips = info.ips || [];
    $('#esIpFila', dlgEsc).classList.toggle('hidden', ips.length < 2);
    $('#esIp', dlgEsc).innerHTML = ips.map((ip) => `<option>${esc(ip)}</option>`).join('');
    if (ips.length) pintarQR(ips[0]);
    else { $('#esQr', dlgEsc).innerHTML = `<p class="hint">${t('Este computador no está en ninguna red. Abra la vista aquí mismo o cree una red con 📱 Celular → 🛜 Wi-Fi propio.')}</p>`; $('#esUrl', dlgEsc).innerHTML = `<code>${esc(location.origin)}/escenario</code>`; }
    dlgEsc.showModal();
  }
  $('#cuEsc').addEventListener('click', abrirEscenario);

  // ================================================================ Estado en vivo (otro equipo o un celular cambió algo)
  let firmaOrden = '', firmaFav = '';
  function alEstado(s) {
    const fo = JSON.stringify(s.orden || null);
    if (fo !== firmaOrden && s.orden) { firmaOrden = fo; orden = s.orden; pintarOrden(); }
    const ff = JSON.stringify(s.favoritos || null);
    if (ff !== firmaFav && Array.isArray(s.favoritos)) { firmaFav = ff; favoritos = s.favoritos; pintarFavoritos(); }
    alerta = s.alerta || null; escenario = s.escenario || null;
    pintarAviso();
  }
  const prev = PP.alEstado;
  PP.alEstado = (s) => { if (prev) prev(s); alEstado(s); };
  const prevIdioma = PP.alIdioma;
  PP.alIdioma = () => { if (prevIdioma) prevIdioma(); pintarOrden(); pintarFavoritos(); };
  pintarOrden();
  if (PP.estado()) alEstado(PP.estado());
  window.PKCulto = { loAbierto, abrirItem, irA, orden: () => orden, favoritos: () => favoritos };
})();
