/* PK-PENTECOSTAL · Pestaña ⛪ Iglesia
 *   📋 Asistencia: conteo en vivo con botones grandes. Varios celulares (ujieres, diáconos) pueden contar a
 *      la vez: los toques se suman en el computador. Historial, informe por mes y exportar a Excel.
 *   ⛪ Datos de la congregación: nombre, distrito, pastor… Se usan en la bienvenida, en los textos
 *      ({congregacion}, {pastor}, {fecha}…) y en el informe de asistencia.
 */
(() => {
  'use strict';
  const PP = window.PP, PK = window.PK;
  if (!PP || !PK) return;
  const { $, $$, esc, toast, api } = PP;
  const raiz = $('#iglesiaPane');
  if (!raiz) return;

  const idiomaEn = () => String(window.I18N?.idioma || 'es').startsWith('en');
  const loc = () => (idiomaEn() ? 'en-US' : 'es-CO');
  const t = (s) => (window.I18N ? window.I18N.t(s) : s);
  const fechaLarga = (iso) => { const d = iso ? new Date(iso + 'T12:00:00') : new Date(); return d.toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };
  const mayus = (s) => s.charAt(0).toUpperCase() + s.slice(1); // «Vie, 4 de dic» (no «Vie, 4 De Dic»)
  const fechaCorta = (iso) => mayus(new Date(iso + 'T12:00:00').toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', month: 'short' }));
  const mesDe = (iso) => mayus(new Date(iso.slice(0, 7) + '-15T12:00:00').toLocaleDateString(loc(), { month: 'long', year: 'numeric' }));
  const total = (c) => Object.values(c || {}).reduce((a, b) => a + (+b || 0), 0);

  let A = { grupos: [], cultos: [], registros: [], conteo: null };
  let perfil = {};

  // ================================================================ Datos de la congregación en los textos
  const CAMPOS = [
    ['congregacion', 'Congregación', 'Ej.: IPUC Natania 6° Etapa'],
    ['distrito', 'Distrito', 'Ej.: 8'],
    ['pastor', 'Pastor(es)', 'Ej.: Pastor Andrés Pérez'],
    ['ciudad', 'Ciudad', 'Ej.: San Andrés'],
    ['pais', 'País', 'Ej.: Colombia'],
    ['direccion', 'Dirección', 'Ej.: Barrio Natania, 6° etapa'],
    ['lema', 'Lema o versículo del año', 'Ej.: «Esforzaos y cobrad ánimo» Josué 1:9'],
  ];
  function reemplazar(texto) {
    if (!texto || !/\{[a-zñ]+\}/i.test(texto)) return texto;
    const p = perfil || {};
    const val = {
      congregacion: p.congregacion, iglesia: p.congregacion, distrito: p.distrito, pastor: p.pastor, ciudad: p.ciudad,
      pais: p.pais, direccion: p.direccion, horarios: p.horarios, lema: p.lema,
      fecha: fechaLarga(), hoy: fechaLarga(), hora: new Date().toLocaleTimeString(loc(), { hour: 'numeric', minute: '2-digit' }), año: String(new Date().getFullYear()), ano: String(new Date().getFullYear()),
    };
    return String(texto).replace(/\{([a-zñ]+)\}/gi, (m, k) => { const v = val[k.toLowerCase()]; return v ? v : m; });
  }
  window.PKIglesia = { reemplazar, perfil: () => perfil };

  // ================================================================ Pantalla
  function pintarTodo() {
    raiz.innerHTML = `
      <section class="ig-card" id="igConteo">
        <div class="ig-h"><b>📋 Asistencia</b><span class="ig-total" id="igTotal" title="Total contado">0</span></div>
        <div class="f2 ig-fc">
          <input type="date" id="igFecha" title="Fecha del culto">
          <select id="igCulto" class="grow" title="Tipo de culto"></select>
        </div>
        <div id="igGrupos"></div>
        <input id="igNota" class="ig-nota" maxlength="300" placeholder="Nota (opcional): bautismos, visitas especiales, clima…">
        <div class="row ig-acc">
          <button type="button" id="igGuardar" class="primary grow">💾 Guardar en el historial</button>
          <button type="button" id="igCero" title="Poner el conteo en cero">↺</button>
        </div>
        <p class="hint">📱 Varios celulares pueden contar a la vez (ujieres en cada puerta): conéctelos con <b>📱 Celular</b> y abran <b>⛪ Iglesia</b>. Todos los toques se suman aquí.</p>
      </section>

      <section class="ig-card">
        <div class="ig-h"><b>📊 Últimos cultos</b><button type="button" id="igInforme" class="small">Ver informe</button></div>
        <div id="igUltimos"></div>
      </section>

      <section class="ig-card">
        <div class="ig-h"><b>⛪ Datos de la congregación</b></div>
        <form id="igPerfil" autocomplete="off">
          ${CAMPOS.map(([k, l, ph]) => `<label for="igp-${k}">${l}</label><input id="igp-${k}" data-p="${k}" placeholder="${esc(ph)}">`).join('')}
          <label for="igp-horarios">Horarios de los cultos <small>(uno por línea)</small></label>
          <textarea id="igp-horarios" data-p="horarios" rows="4" placeholder="Domingo · Escuela dominical 9:00 a. m.&#10;Martes · Oración 7:00 p. m.&#10;Jueves · Estudio bíblico 7:00 p. m."></textarea>
          <div class="row ig-acc"><button type="submit" class="primary grow">💾 Guardar datos</button><button type="button" id="igBienvenida" title="Proyectar la bienvenida con estos datos">📽 Bienvenida</button></div>
        </form>
        <details class="ig-ayuda"><summary>Usar estos datos en los textos</summary>
          <p class="hint">En <b>✏️ Texto / Notas</b> escriba entre llaves y se cambia solo al cargar el texto:</p>
          <p class="hint"><code>{congregacion}</code> <code>{pastor}</code> <code>{distrito}</code> <code>{ciudad}</code> <code>{pais}</code> <code>{direccion}</code> <code>{horarios}</code> <code>{lema}</code> <code>{fecha}</code> <code>{hora}</code> <code>{año}</code></p>
          <p class="hint">Ejemplo: <code>¡Bienvenidos a {congregacion}! Hoy es {fecha}.</code></p>
        </details>
      </section>

      <section class="ig-card">
        <details id="igListas"><summary><b>⚙ Grupos y tipos de culto</b></summary>
          <label for="igLGrupos">Grupos que se cuentan <small>(uno por línea · máximo 12)</small></label>
          <textarea id="igLGrupos" rows="4"></textarea>
          <label for="igLCultos">Tipos de culto <small>(uno por línea)</small></label>
          <textarea id="igLCultos" rows="7"></textarea>
          <div class="row ig-acc"><button type="button" id="igLGuardar" class="primary grow">💾 Guardar listas</button></div>
        </details>
      </section>`;
    pintarConteo(true);
    pintarUltimos();
    pintarPerfil();
    pintarListas();
  }

  // ---------------------------------------------------------------- Conteo en vivo
  let pendiente = 0; // toques todavía no confirmados por el servidor (el número se ve al instante)
  function pintarConteo(forzar) {
    const C = A.conteo; if (!C || !$('#igGrupos')) return;
    const enfoque = document.activeElement;
    if (forzar || $('#igCulto').options.length !== A.cultos.length) {
      $('#igCulto').innerHTML = A.cultos.map((c) => `<option>${esc(c)}</option>`).join('');
      const grupos = [...A.grupos];
      $('#igGrupos').innerHTML = grupos.map((g, i) => `<div class="ig-g" data-g="${esc(g)}"><span class="ig-gn">${esc(g)}</span>
        <button type="button" class="ig-b menos" data-d="-1" aria-label="Restar uno">−</button>
        <input class="ig-n" type="number" min="0" max="100000" inputmode="numeric" aria-label="${esc(g)}" data-i="${i}">
        <button type="button" class="ig-b mas" data-d="1" aria-label="Sumar uno">＋</button></div>`).join('');
    }
    if (enfoque !== $('#igFecha')) $('#igFecha').value = C.fecha;
    if (enfoque !== $('#igCulto')) $('#igCulto').value = C.culto;
    if (enfoque !== $('#igNota')) $('#igNota').value = C.nota || '';
    $$('#igGrupos .ig-g').forEach((fila) => { const inp = fila.querySelector('.ig-n'); if (inp !== enfoque) inp.value = C.conteos[fila.dataset.g] || 0; });
    $('#igTotal').textContent = total(C.conteos);
  }
  const contar = (cuerpo) => api('/api/asistencia/conteo', { method: 'POST', body: cuerpo }).then((r) => { A.conteo = r.conteo; pintarConteo(); }).catch((e) => toast('Error: ' + e.message));
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('.ig-b');
    if (b) {
      const fila = b.closest('.ig-g'), g = fila.dataset.g, d = +b.dataset.d;
      const inp = fila.querySelector('.ig-n');
      inp.value = Math.max(0, (+inp.value || 0) + d);
      $('#igTotal').textContent = $$('#igGrupos .ig-n').reduce((a, x) => a + (+x.value || 0), 0);
      fila.classList.remove('pulso'); void fila.offsetWidth; fila.classList.add('pulso');
      // Vibración corta en el celular al contar (solo con un toque real: si no, el navegador avisa en la consola)
      if (e.isTrusted && navigator.vibrate && navigator.userActivation?.isActive) try { navigator.vibrate(15); } catch (_) { /* nada */ }
      pendiente++;
      contar({ grupo: g, delta: d }).finally(() => { pendiente--; });
    }
  });
  raiz.addEventListener('change', (e) => {
    const el = e.target;
    if (el.classList.contains('ig-n')) contar({ grupo: el.closest('.ig-g').dataset.g, valor: Math.max(0, Math.round(+el.value || 0)) });
    if (el.id === 'igCulto') contar({ culto: el.value });
    if (el.id === 'igFecha' && el.value) contar({ fecha: el.value });
    if (el.id === 'igNota') contar({ nota: el.value });
  });
  // Enter en un número = guardar ese número
  raiz.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.classList.contains('ig-n')) e.target.blur(); });

  async function guardarConteo(reemplazar) {
    try {
      const r = await api('/api/asistencia/registro', { method: 'POST', body: { desdeConteo: true, reemplazar: !!reemplazar } });
      toast(`✔ Guardado: ${r.registro.culto} · ${total(r.registro.conteos)} personas`);
      await cargar();
    } catch (e) {
      if (/Ya hay un registro/.test(e.message) && !reemplazar) {
        if (confirm(e.message + '\n\n¿Reemplazarlo con este conteo?')) return guardarConteo(true);
      } else toast('Error: ' + e.message, 5000);
    }
  }
  raiz.addEventListener('click', (e) => {
    const id = e.target.closest('button')?.id;
    if (id === 'igGuardar') guardarConteo(false);
    if (id === 'igCero' && confirm('¿Poner el conteo en cero? (lo que ya está guardado en el historial no se borra)')) contar({ reiniciar: true });
    if (id === 'igInforme') abrirInforme();
    if (id === 'igBienvenida') bienvenida();
    if (id === 'igLGuardar') guardarListas();
  });

  // ---------------------------------------------------------------- Últimos cultos
  function pintarUltimos() {
    const caja = $('#igUltimos'); if (!caja) return;
    const l = [...A.registros].sort((a, b) => b.fecha.localeCompare(a.fecha) || b.t - a.t).slice(0, 6);
    caja.innerHTML = l.map((r) => `<div class="ig-u"><span class="ig-uf">${esc(fechaCorta(r.fecha))}</span><span class="ig-uc">${esc(r.culto)}</span><b>${total(r.conteos)}</b></div>`).join('')
      || '<div class="hint">Todavía no hay cultos guardados. Cuente y pulse <b>💾 Guardar en el historial</b>.</div>';
  }

  // ---------------------------------------------------------------- Datos de la congregación
  function pintarPerfil() {
    $$('#igPerfil [data-p]').forEach((el) => { if (document.activeElement !== el) el.value = perfil[el.dataset.p] || ''; });
  }
  raiz.addEventListener('submit', async (e) => {
    if (e.target.id !== 'igPerfil') return;
    e.preventDefault();
    const datos = {};
    $$('#igPerfil [data-p]').forEach((el) => { datos[el.dataset.p] = el.value.trim(); });
    try { perfil = await api('/api/perfil', { method: 'PUT', body: datos }); pintarPerfil(); toast('✔ Datos de la congregación guardados'); }
    catch (er) { toast('Error: ' + er.message); }
  });
  function bienvenida() {
    const p = {};
    $$('#igPerfil [data-p]').forEach((el) => { p[el.dataset.p] = el.value.trim(); });
    if (!p.congregacion) { toast('Escriba primero el nombre de la congregación'); $('#igp-congregacion').focus(); return; }
    const d = [`${t('¡Bienvenidos!')}\n${p.congregacion}${p.ciudad ? '\n' + p.ciudad : ''}`];
    if (p.pastor) d.push(`${p.pastor}${p.distrito ? '\n' + t('Distrito') + ' ' + p.distrito : ''}`);
    if (p.lema) d.push(p.lema);
    if (p.horarios) d.push(`${t('Nuestros cultos')}\n${p.horarios}`);
    PK.abrirDiapositivas('texto', t('Bienvenida'), `${d.length} ${t('diapositivas')}`, d.map((texto) => ({ texto, titulo: p.congregacion, ref: p.congregacion })));
    PK.proyectar(0);
    toast(t('Bienvenida al aire. Use ↑ ↓ para pasar las diapositivas.'));
  }

  // ---------------------------------------------------------------- Grupos y cultos
  function pintarListas() {
    if ($('#igLGrupos') && document.activeElement !== $('#igLGrupos')) $('#igLGrupos').value = A.grupos.join('\n');
    if ($('#igLCultos') && document.activeElement !== $('#igLCultos')) $('#igLCultos').value = A.cultos.join('\n');
  }
  async function guardarListas() {
    const lineas = (s) => $(s).value.split('\n').map((x) => x.trim()).filter(Boolean);
    try {
      await api('/api/asistencia/listas', { method: 'PUT', body: { grupos: lineas('#igLGrupos'), cultos: lineas('#igLCultos') } });
      toast('✔ Listas guardadas');
      await cargar(true);
    } catch (e) { toast('Error: ' + e.message); }
  }

  // ================================================================ Informe de asistencia
  let dlg = null, filtroMes = '';
  function crearInforme() {
    dlg = document.createElement('dialog');
    dlg.id = 'dlgAsistencia';
    dlg.className = 'ig-informe';
    dlg.innerHTML = `<div class="dlg">
      <div class="ig-h"><h3 style="margin:0">📊 Informe de asistencia</h3><span class="grow"></span>
        <select id="ifMes" title="Mes"></select>
        <a class="btn" id="ifCsv" href="/api/asistencia.csv" download title="Abre en Excel">⬇ Excel (.csv)</a>
        <button type="button" id="ifCerrar">✕</button></div>
      <div id="ifCab" class="hint"></div>
      <div id="ifResumen" class="ig-resumen"></div>
      <div id="ifBarras" class="ig-barras"></div>
      <div class="ig-tabla-caja"><table class="ig-tabla" id="ifTabla"></table></div>
    </div>`;
    document.body.appendChild(dlg);
    $('#ifCerrar', dlg).addEventListener('click', () => dlg.close());
    $('#ifMes', dlg).addEventListener('change', (e) => { filtroMes = e.target.value; pintarInforme(); });
    $('#ifTabla', dlg).addEventListener('click', async (e) => {
      const b = e.target.closest('button[data-acc]'); if (!b) return;
      const r = A.registros.find((x) => x.id === b.dataset.id); if (!r) return;
      if (b.dataset.acc === 'borrar') {
        if (!confirm(`¿Borrar el registro de «${r.culto}» del ${fechaLarga(r.fecha)}?`)) return;
        try { await api('/api/asistencia/registro?id=' + encodeURIComponent(r.id), { method: 'DELETE' }); await cargar(); pintarInforme(); } catch (er) { toast('Error: ' + er.message); }
      }
      if (b.dataset.acc === 'editar') editarRegistro(r);
      if (b.dataset.acc === 'proyectar') proyectarRegistro(r);
    });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  }
  function abrirInforme() {
    if (!dlg) crearInforme();
    const meses = [...new Set(A.registros.map((r) => r.fecha.slice(0, 7)))].sort().reverse();
    if (filtroMes && !meses.includes(filtroMes)) filtroMes = '';
    $('#ifMes', dlg).innerHTML = `<option value="">${esc(t('Todos los meses'))}</option>` + meses.map((m) => `<option value="${m}">${esc(mesDe(m + '-01'))}</option>`).join('');
    $('#ifMes', dlg).value = filtroMes;
    pintarInforme();
    if (!dlg.open) dlg.showModal();
  }
  function pintarInforme() {
    if (!dlg) return;
    const regs = A.registros.filter((r) => !filtroMes || r.fecha.startsWith(filtroMes)).sort((a, b) => b.fecha.localeCompare(a.fecha) || b.t - a.t);
    const grupos = [...new Set([...A.grupos, ...regs.flatMap((r) => Object.keys(r.conteos))])];
    const p = perfil || {};
    $('#ifCab', dlg).textContent = [p.congregacion, p.distrito ? t('Distrito') + ' ' + p.distrito : '', p.pastor].filter(Boolean).join(' · ');
    // Resumen: cultos, total, promedio, el más concurrido y el promedio por tipo de culto
    const tot = regs.reduce((a, r) => a + total(r.conteos), 0);
    const max = regs.reduce((m, r) => (!m || total(r.conteos) > total(m.conteos) ? r : m), null);
    const porCulto = {};
    for (const r of regs) { const x = (porCulto[r.culto] ||= { n: 0, s: 0 }); x.n++; x.s += total(r.conteos); }
    const porGrupo = grupos.map((g) => [g, regs.reduce((a, r) => a + (r.conteos[g] || 0), 0)]).filter(([, n]) => n);
    $('#ifResumen', dlg).innerHTML = regs.length ? `
      <div class="ig-kpi"><b>${regs.length}</b><span>${esc(t('cultos'))}</span></div>
      <div class="ig-kpi"><b>${tot.toLocaleString(loc())}</b><span>${esc(t('asistencias en total'))}</span></div>
      <div class="ig-kpi"><b>${Math.round(tot / regs.length).toLocaleString(loc())}</b><span>${esc(t('promedio por culto'))}</span></div>
      <div class="ig-kpi"><b>${max ? total(max.conteos) : 0}</b><span>${esc(t('el más concurrido'))}${max ? `<br><small>${esc(max.culto)} · ${esc(fechaCorta(max.fecha))}</small>` : ''}</span></div>
      <div class="ig-kpi ancho"><span>${esc(t('Promedio por tipo de culto'))}</span>${Object.entries(porCulto).sort((a, b) => b[1].s / b[1].n - a[1].s / a[1].n).map(([c, x]) => `<div class="ig-pc"><span>${esc(c)}</span><b>${Math.round(x.s / x.n)}</b><small>${x.n}×</small></div>`).join('')}</div>
      ${porGrupo.length > 1 ? `<div class="ig-kpi ancho"><span>${esc(t('Por grupo'))}</span>${porGrupo.map(([g, n]) => `<div class="ig-pc"><span>${esc(g)}</span><b>${n.toLocaleString(loc())}</b><small>${Math.round((n / (tot || 1)) * 100)}%</small></div>`).join('')}</div>` : ''}`
      : `<div class="hint">${esc(t('Todavía no hay cultos guardados en este periodo.'))}</div>`;
    // Barras: promedio de cada mes (últimos 12) cuando se ven todos los meses; cada culto cuando se ve un mes
    let barras = [];
    if (!filtroMes) {
      const m = {};
      for (const r of A.registros) { const k = r.fecha.slice(0, 7); (m[k] ||= { n: 0, s: 0 }); m[k].n++; m[k].s += total(r.conteos); }
      barras = Object.keys(m).sort().slice(-12).map((k) => ({ et: new Date(k + '-15T12:00:00').toLocaleDateString(loc(), { month: 'short' }), v: Math.round(m[k].s / m[k].n), tip: `${mesDe(k + '-01')}: ${t('promedio')} ${Math.round(m[k].s / m[k].n)} (${m[k].n} ${t('cultos')})` }));
    } else barras = [...regs].reverse().map((r) => ({ et: new Date(r.fecha + 'T12:00:00').getDate() + '', v: total(r.conteos), tip: `${r.culto} · ${fechaCorta(r.fecha)}: ${total(r.conteos)}` }));
    const top = Math.max(1, ...barras.map((b) => b.v));
    $('#ifBarras', dlg).innerHTML = barras.length > 1 ? `<div class="ig-barras-t">${esc(filtroMes ? t('Asistencia de cada culto del mes') : t('Promedio por culto, mes a mes'))}</div><div class="ig-barras-g">${barras.map((b) => `<div class="ig-barra" title="${esc(b.tip)}"><span class="v">${b.v}</span><i style="height:${Math.max(3, Math.round((b.v / top) * 100))}%"></i><span class="et">${esc(b.et)}</span></div>`).join('')}</div>` : '';
    $('#ifTabla', dlg).innerHTML = regs.length ? `<thead><tr><th>${esc(t('Fecha'))}</th><th>${esc(t('Culto'))}</th>${grupos.map((g) => `<th class="n">${esc(g)}</th>`).join('')}<th class="n">${esc(t('Total'))}</th><th>${esc(t('Nota'))}</th><th></th></tr></thead><tbody>`
      + regs.map((r) => `<tr><td>${esc(fechaCorta(r.fecha))}</td><td>${esc(r.culto)}</td>${grupos.map((g) => `<td class="n">${r.conteos[g] || 0}</td>`).join('')}<td class="n"><b>${total(r.conteos)}</b></td><td class="nota">${esc(r.nota || '')}</td>
        <td class="acc"><button type="button" data-acc="proyectar" data-id="${esc(r.id)}" title="Proyectar este resumen">📽</button><button type="button" data-acc="editar" data-id="${esc(r.id)}" title="Corregir">✎</button><button type="button" data-acc="borrar" data-id="${esc(r.id)}" class="danger" title="Borrar">✕</button></td></tr>`).join('') + '</tbody>' : '';
  }
  async function editarRegistro(r) {
    const grupos = [...new Set([...A.grupos, ...Object.keys(r.conteos)])];
    const nuevos = {};
    for (const g of grupos) {
      const v = prompt(`${r.culto} · ${fechaLarga(r.fecha)}\n\n${g}:`, r.conteos[g] || 0);
      if (v === null) return;
      nuevos[g] = Math.max(0, Math.round(+v || 0));
    }
    const nota = prompt(t('Nota (opcional):'), r.nota || '');
    if (nota === null) return;
    try { await api('/api/asistencia/registro', { method: 'POST', body: { id: r.id, fecha: r.fecha, culto: r.culto, conteos: nuevos, nota } }); await cargar(); pintarInforme(); toast('✔ Registro corregido'); }
    catch (e) { toast('Error: ' + e.message); }
  }
  function proyectarRegistro(r) {
    const lineas = Object.entries(r.conteos).filter(([, n]) => n).map(([g, n]) => `${g}: ${n}`);
    const texto = `${r.culto}\n${fechaLarga(r.fecha)}\n\n${lineas.join('\n')}\n${t('Total')}: ${total(r.conteos)}`;
    dlg.close();
    PK.abrirDiapositivas('texto', t('Asistencia'), r.culto, [{ texto, titulo: t('Asistencia'), ref: perfil.congregacion || t('Asistencia') }]);
    PK.proyectar(0);
  }

  // ================================================================ Datos y tiempo real
  async function cargar(todo) {
    try {
      const [a, p] = await Promise.all([api('/api/asistencia'), api('/api/perfil')]);
      A = a; perfil = p || {};
      if (todo || !$('#igGrupos')) pintarTodo(); else { pintarConteo(true); pintarUltimos(); pintarPerfil(); pintarListas(); }
      if (dlg && dlg.open) pintarInforme();
    } catch (e) { raiz.innerHTML = `<div class="empty">⚠ ${esc(e.message)}</div>`; }
  }
  let asisRev = null;
  const prev = PP.alEstado;
  PP.alEstado = (s) => {
    if (prev) prev(s);
    if (s.perfil) perfil = s.perfil;
    // Otro celular contó: el número cambia al instante (si no hay toques propios en camino)
    if (s.conteo && A.conteo && !pendiente) { A.conteo = s.conteo; pintarConteo(); }
    if (asisRev !== null && s.asisRev !== asisRev) cargar();
    asisRev = s.asisRev;
  };
  window.I18N?.alCambiar(() => { if ($('#igGrupos')) { pintarUltimos(); if (dlg && dlg.open) pintarInforme(); } });
  cargar(true);
})();
