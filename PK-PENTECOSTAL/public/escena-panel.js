/* PK-PENTECOSTAL · Panel: 🎨 temas de pantalla, ✨ animaciones y 🎬 diseño de cada canción
 * Usa lo que control.js deja en window.PP (api, toast…). La salida dibuja todo con escena-salida.js.
 */
(() => {
  'use strict';
  const PP = window.PP;
  if (!PP) return;
  const { api, toast, esc, $, $$ } = PP;
  const st = () => PP.estado() || {};
  const t = (s) => (window.I18N ? window.I18N.t(s) : s);
  const hexA = (hex, a) => { const n = parseInt(String(hex || '#000000').slice(1), 16) || 0; return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };

  // ================================================================ 🎨 TEMAS
  let TEMAS = { fabrica: [], propios: [] };
  function mini(e) {
    // Vista en miniatura del tema (misma geometría que la salida)
    const g = window.PKEscena ? window.PKEscena.geometria(e) : null;
    const op = (+e.zonaOpacidad || 0) / 100, col = e.zonaColor || '#000000', ac = e.zonaAcento || '#f5b301';
    let z = '';
    if (g) {
      const pos = `top:${g.t}%;bottom:${g.b}%;left:${g.l}%;right:${g.r}%;`;
      if (g.z === 'franja') z = `<i class="tm-z" style="${pos}background:${hexA(col, op)};border-top:2px solid ${ac}"></i>`;
      else if (g.z === 'tarjeta') z = `<i class="tm-z" style="${pos}background:${hexA(col, op)};border:1px solid ${hexA(ac, 0.6)};border-radius:6px"></i>`;
      else if (g.z === 'marco') z = `<i class="tm-z" style="${pos}border:2px solid ${ac};background:${hexA(col, op * 0.35)}"></i>`;
      else if (g.z === 'cine') z = `<i class="tm-z" style="top:0;left:0;right:0;height:${g.t}%;background:#000"></i><i class="tm-z" style="bottom:0;left:0;right:0;height:${g.b}%;background:#000"></i>`;
      else if (g.z === 'lateral') z = `<i class="tm-z" style="${pos}background:linear-gradient(90deg,${hexA(col, Math.min(1, op * 1.1))},${hexA(col, op)} 70%,${hexA(col, 0)});border-left:3px solid ${ac}"></i>`;
      else if (g.z === 'titular') z = `<i class="tm-z" style="${pos}background:linear-gradient(180deg,${hexA(col, Math.min(1, op * 1.15))},${hexA(col, 0)})"></i><i class="tm-z" style="left:34%;right:34%;top:${100 - g.b - 9}%;height:2px;background:${ac}"></i>`;
    }
    const caja = g ? `top:${g.t}%;bottom:${g.b}%;left:${g.l}%;right:${g.r}%;` : 'inset:0;';
    const sombra = e.contorno ? '-1px -1px 0 #000,1px -1px 0 #000,-1px 1px 0 #000,1px 1px 0 #000' : e.sombra !== false ? '0 1px 3px rgba(0,0,0,.6)' : 'none';
    const txt = `<span class="tm-t" style="${caja}font-family:'${esc(e.fuente || 'Montserrat')}',sans-serif;font-weight:${esc(String(e.peso || 800))};color:${e.color || '#fff'};text-shadow:${sombra};text-transform:${e.mayusculas ? 'uppercase' : 'none'};justify-content:${e.alineacion === 'left' ? 'flex-start' : 'center'};text-align:${e.alineacion === 'left' ? 'left' : 'center'}">${esc(t('Cantaré de tu amor'))}</span>`;
    return `<div class="tema-mini">${z}${txt}</div>`;
  }
  function pintarTemas() {
    const actual = (st().estilo || {}).tema || '';
    const html = [...TEMAS.fabrica.map((x) => ({ ...x, propio: false })), ...TEMAS.propios.map((x) => ({ ...x, propio: true }))].map((x) =>
      `<button type="button" class="tema${x.id === actual ? ' sel' : ''}" data-tema="${esc(x.id)}" title="${esc(t(x.desc || x.nombre))}">${mini(x.estilo)}`
      + `<span class="tema-n">${x.propio ? '⭐ ' : ''}${esc(x.propio ? x.nombre : t(x.nombre))}${x.desc ? `<small>${esc(t(x.desc))}</small>` : ''}</span>`
      + (x.propio ? `<span class="tema-borrar" data-borrar="${esc(x.id)}" title="${esc(t('Eliminar este tema'))}">✕</span>` : '') + '</button>').join('');
    $('#temasGrid').innerHTML = html;
  }
  async function cargarTemas() {
    try { TEMAS = await api('/api/temas'); pintarTemas(); } catch (_) { /* sin temas */ }
  }
  $('#temasGrid').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-borrar]');
    if (b) {
      e.stopPropagation();
      if (!confirm(t('¿Eliminar este tema guardado?'))) return;
      try { await api('/api/temas?id=' + encodeURIComponent(b.dataset.borrar), { method: 'DELETE' }); await cargarTemas(); } catch (er) { toast('Error: ' + er.message); }
      return;
    }
    const x = e.target.closest('[data-tema]'); if (!x) return;
    const tema = [...TEMAS.fabrica, ...TEMAS.propios].find((y) => y.id === x.dataset.tema); if (!tema) return;
    try {
      await api('/api/estilo', { method: 'POST', body: { ...tema.estilo, tema: tema.id } });
      toast('🎨 ' + t('Tema aplicado') + ': ' + (TEMAS.propios.includes(tema) ? tema.nombre : t(tema.nombre)));
    } catch (er) { toast('Error: ' + er.message); }
  });
  $('#btnGuardarTema').addEventListener('click', async () => {
    const nombre = (prompt(t('Nombre para su tema (por ejemplo: «Culto de jóvenes»)')) || '').trim();
    if (!nombre) return;
    try {
      const r = await api('/api/temas', { method: 'POST', body: { nombre, estilo: st().estilo || {} } });
      await api('/api/estilo', { method: 'POST', body: { tema: r.tema.id } });
      await cargarTemas();
      toast('⭐ ' + t('Tema guardado'));
    } catch (er) { toast('Error: ' + er.message); }
  });
  // Si cambia algo a mano, el diseño ya no es exactamente el tema elegido
  let temaT;
  $('#formEstilo').addEventListener('input', (e) => {
    if (!e.target.dataset.k || !(st().estilo || {}).tema) return;
    clearTimeout(temaT); temaT = setTimeout(() => api('/api/estilo', { method: 'POST', body: { tema: '' } }).catch(() => {}), 300);
  });

  // ================================================================ ✨ ANIMACIONES
  let ANIM = { fabrica: [], propias: [], ajustes: {} }, sel = { tipo: 'luces', archivo: '' };
  const alAire = () => st().animacion || null;
  function pintarAnim() {
    const a = alAire();
    $('#animGrid').innerHTML = ANIM.fabrica.map((x) => `<button type="button" data-anim="${esc(x.id)}" class="${sel.tipo === x.id ? 'sel' : ''}" title="${esc(t(x.nombre))}">${window.PKIconos ? window.PKIconos.svg(x.id) : `<span>${x.icono}</span>`}${esc(t(x.nombre))}</button>`).join('');
    $('#animLista').innerHTML = ANIM.propias.length ? ANIM.propias.map((x) => `<div class="anim-it${sel.tipo === 'archivo' && sel.archivo === x.nombre ? ' sel' : ''}" data-arch="${esc(x.nombre)}">${window.PKIconos ? window.PKIconos.svg('archivo') : '<span>🎞️</span>'}<span class="grow pkv-no" title="${esc(x.nombre)}">${esc(x.nombre)}</span><button type="button" data-borrar-anim="${esc(x.nombre)}" class="danger" title="${esc(t('Eliminar'))}">🗑</button></div>`).join('')
      : `<p class="hint">${esc(t('Todavía no ha subido animaciones propias.'))}</p>`;
    const e = $('#animEstado');
    e.textContent = a ? '● ' + t('al aire') : t('apagada');
    e.classList.toggle('on', !!a);
    $('#animOff').disabled = !a;
  }
  async function cargarAnim() {
    try {
      ANIM = await api('/api/animaciones');
      const A = ANIM.ajustes || {};
      sel = { tipo: A.tipo || 'luces', archivo: A.archivo || '' };
      $('#animInt').value = A.intensidad ?? 50; $('#animIntTxt').textContent = $('#animInt').value;
      $('#animVel').value = A.velocidad ?? 1; $('#animVelTxt').textContent = $('#animVel').value;
      $('#animCapa').value = A.capa || 'encima';
      const fab = ANIM.fabrica.find((x) => x.id === sel.tipo);
      $('#animColor').value = A.color || (fab ? fab.color : '#ffffff');
      pintarAnim();
    } catch (_) { /* sin animaciones */ }
  }
  function cuerpoAnim() {
    return { tipo: sel.tipo, archivo: sel.archivo, intensidad: +$('#animInt').value, velocidad: +$('#animVel').value, capa: $('#animCapa').value, color: $('#animColor').value };
  }
  async function enviarAnim(encender) {
    try {
      await api('/api/animacion', { method: 'POST', body: { ...cuerpoAnim(), ...(encender ? {} : { soloAjustes: true }) } });
    } catch (er) { toast('Error: ' + er.message); }
  }
  let animT;
  const ajusteAnim = () => { clearTimeout(animT); animT = setTimeout(() => enviarAnim(false), 120); };
  $('#animGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-anim]'); if (!b) return;
    sel = { tipo: b.dataset.anim, archivo: '' };
    const fab = ANIM.fabrica.find((x) => x.id === sel.tipo);
    if (fab) $('#animColor').value = fab.color;
    pintarAnim();
    enviarAnim(!!alAire() || e.detail === 2);
  });
  $('#animGrid').addEventListener('dblclick', (e) => { if (e.target.closest('[data-anim]')) enviarAnim(true); });
  $('#animLista').addEventListener('click', async (e) => {
    const d = e.target.closest('[data-borrar-anim]');
    if (d) {
      if (!confirm(t('¿Eliminar esta animación?'))) return;
      try { await api('/api/animaciones?nombre=' + encodeURIComponent(d.dataset.borrarAnim), { method: 'DELETE' }); await cargarAnim(); } catch (er) { toast('Error: ' + er.message); }
      return;
    }
    const it = e.target.closest('[data-arch]'); if (!it) return;
    sel = { tipo: 'archivo', archivo: it.dataset.arch };
    pintarAnim();
    enviarAnim(!!alAire());
  });
  $('#animInt').addEventListener('input', (e) => { $('#animIntTxt').textContent = e.target.value; ajusteAnim(); });
  $('#animVel').addEventListener('input', (e) => { $('#animVelTxt').textContent = e.target.value; ajusteAnim(); });
  $('#animCapa').addEventListener('change', ajusteAnim);
  $('#animColor').addEventListener('input', ajusteAnim);
  $('#animOn').addEventListener('click', () => enviarAnim(true));
  $('#animOff').addEventListener('click', () => api('/api/animacion', { method: 'POST', body: { quitar: true } }).catch((er) => toast('Error: ' + er.message)));
  $('#animSubir').addEventListener('click', () => $('#animFile').click());
  $('#animFile').addEventListener('change', async (e) => {
    const files = [...e.target.files]; e.target.value = '';
    const p = $('#animProg'), i = p.querySelector('i'), s = p.querySelector('span');
    for (const f of files) {
      p.classList.remove('hidden'); s.textContent = f.name; i.style.width = '0';
      try {
        await new Promise((ok, mal) => {
          const x = new XMLHttpRequest();
          x.open('PUT', '/api/animaciones/subir?nombre=' + encodeURIComponent(f.name));
          let clave = ''; try { clave = localStorage.getItem('pk-clave') || window.__pkClave || ''; } catch (_) { clave = window.__pkClave || ''; }
          if (clave) x.setRequestHeader('x-pk-clave', clave);
          x.upload.onprogress = (ev) => { if (ev.lengthComputable) i.style.width = Math.round(ev.loaded / ev.total * 100) + '%'; };
          x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch (_) { /* nada */ } if (x.status < 300) ok(d); else mal(new Error(d.error || x.statusText)); };
          x.onerror = () => mal(new Error(t('No se pudo conectar con el programa')));
          x.send(f);
        });
        toast('✨ ' + t('Animación añadida') + ': ' + f.name);
      } catch (er) { toast('Error: ' + er.message); }
    }
    p.classList.add('hidden');
    await cargarAnim();
  });

  // ================================================================ 🎬 DISEÑO DE LA CANCIÓN (editor)
  const dlg = $('#dlgCancion');
  const NOMBRES = { ninguna: 'De una vez (sin animación)', lineas: 'Línea por línea', palabras: 'Palabra por palabra', maquina: 'Máquina de escribir', subir: 'Sube línea a línea', zoom: 'Zoom', desenfoque: 'Desenfoque suave', brillo: 'Brillo dorado' };
  function vistaDiseno() {
    const vista = $('#edDiVista'); if (!vista) return;
    const anim = $('#edDiAnim').value || (st().estilo || {}).animLetra || 'ninguna';
    const vel = $('#edDiAnim').value ? +$('#edDiVel').value : +((st().estilo || {}).animVel || 1);
    const lineas = String($('#edLe').value || t('Cantaré de tu amor por siempre')).split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 2);
    const d = document.createElement('div');
    d.className = 'ed-di-txt';
    d.innerHTML = lineas.map((l) => `<span class="l">${esc(l.replace(/^\[[^\]]*\]\s*/, ''))}</span>`).join('');
    vista.replaceChildren(d);
    if (window.PKEscena) window.PKEscena.animarLetra(d, anim, vel);
    $('#edDiResumen').textContent = $('#edDiAnim').value ? '· ' + t(NOMBRES[$('#edDiAnim').value] || '') : '(' + t('como en Estilo') + ')';
  }
  // Al abrir el editor: carga el diseño de esa canción
  new MutationObserver(() => {
    if (!dlg.open) return;
    const di = (dlg._s && dlg._s.di) || null;
    $('#edDiAnim').value = di ? di.anim : '';
    $('#edDiVel').value = di ? di.vel : 1; $('#edDiVelTxt').textContent = $('#edDiVel').value;
    vistaDiseno();
  }).observe(dlg, { attributes: true, attributeFilter: ['open'] });
  $('#edDiAnim').addEventListener('change', vistaDiseno);
  $('#edDiVel').addEventListener('input', (e) => { $('#edDiVelTxt').textContent = e.target.value; });
  $('#edDiVel').addEventListener('change', vistaDiseno);
  $('#edDiVista').addEventListener('click', vistaDiseno);
  $('#edDiVista').title = t('Clic para ver otra vez');

  window.PKEscenaPanel = {
    // Lo que se guarda con la canción (null = usa lo del Estilo)
    diseno: () => ($('#edDiAnim').value ? { anim: $('#edDiAnim').value, vel: +$('#edDiVel').value } : null),
    recargar: () => { cargarTemas(); cargarAnim(); },
  };

  // ================================================================ Estado
  let temaPrevio = null, animPrevia = null;
  const previo = PP.alEstado;
  PP.alEstado = (s) => {
    if (previo) previo(s);
    const tema = (s.estilo || {}).tema || '';
    if (tema !== temaPrevio) { temaPrevio = tema; $$('#temasGrid .tema').forEach((b) => b.classList.toggle('sel', b.dataset.tema === tema)); }
    $('.zona-ajustes')?.classList.toggle('off', ((s.estilo || {}).zona || 'centro') === 'centro');
    const ak = JSON.stringify(s.animacion || null);
    if (ak !== animPrevia) { animPrevia = ak; if (s.animacion) sel = { tipo: s.animacion.tipo, archivo: s.animacion.archivo || '' }; pintarAnim(); }
  };
  window.I18N?.alCambiar?.(() => { pintarTemas(); pintarAnim(); });
  cargarTemas();
  cargarAnim();
})();
