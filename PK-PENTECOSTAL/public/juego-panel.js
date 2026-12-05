/* PK-PENTECOSTAL · Panel: 🎮 Juegos → ❓ Preguntas bíblicas
 * Prepara la partida, la maneja (siguiente, mostrar respuesta, tabla…) y suma puntos a los equipos.
 * El público responde desde el celular en /juego (juego.html).
 */
(() => {
  'use strict';
  const PP = window.PP;
  if (!PP) return;
  const { api, toast, esc, $, $$ } = PP;
  const t = (s) => (window.I18N ? window.I18N.t(s) : s);
  const st = () => PP.estado() || {};
  const LETRAS = ['A', 'B', 'C', 'D'];

  // ---------- Ruleta / Preguntas
  $('#juegoSeg').addEventListener('click', (e) => {
    const b = e.target.closest('[data-j]'); if (!b) return;
    $$('#juegoSeg button').forEach((x) => x.classList.toggle('active', x === b));
    $('#rulBox').classList.toggle('off', b.dataset.j !== 'ruleta');
    $('#pregBox').classList.toggle('off', b.dataset.j !== 'preguntas');
    if (b.dataset.j === 'preguntas') cargar();
  });

  const pane = $('#pregPane');
  pane.innerHTML = `
    <div class="jp-card" id="jpJuego">
      <h4>🎮 <span>Juego en pantalla</span></h4>
      <div class="jp-estado"><span class="jp-fase" id="jpFase">—</span><span id="jpN"></span><span class="grow"></span><span id="jpResp"></span></div>
      <div id="jpPreg"></div>
      <div class="jp-acciones">
        <button type="button" class="primary ancho" data-acc="siguiente" id="jpSig">▶ Siguiente pregunta</button>
        <button type="button" data-acc="revelar">✔ Mostrar respuesta</button>
        <button type="button" data-acc="tabla">🏆 Tabla de puntos</button>
        <button type="button" data-acc="portada">📱 Portada (QR)</button>
        <button type="button" data-acc="final">🎉 Terminar con ganador</button>
        <button type="button" data-acc="ocultar" id="jpVer">🙈 Ocultar</button>
        <button type="button" data-acc="terminar" class="danger">⏹ Cerrar juego</button>
      </div>
      <div id="jpEquipos"></div>
      <div class="jp-qr hidden" id="jpQr"></div>
    </div>
    <div class="jp-card">
      <h4>❓ <span>Nuevo juego</span></h4>
      <label for="jpTitulo">Título</label>
      <input id="jpTitulo" maxlength="60" placeholder="¡Juego bíblico!">
      <label>Categorías <small>(ninguna marcada = todas)</small></label>
      <div class="jp-cats" id="jpCats"></div>
      <div class="jp-num">
        <div><label for="jpDif">Dificultad</label><select id="jpDif"><option value="0">Todas</option><option value="1">Fácil</option><option value="2">Media</option><option value="3">Difícil</option></select></div>
        <div><label for="jpCant">Preguntas</label><input id="jpCant" type="number" min="1" max="50" value="10"></div>
        <div><label for="jpTiempo">Segundos</label><input id="jpTiempo" type="number" min="5" max="120" value="20"></div>
      </div>
      <label for="jpEq">Equipos <small>(uno por línea · vacío = sin equipos)</small></label>
      <textarea id="jpEq" rows="3" placeholder="Equipo rojo&#10;Equipo azul"></textarea>
      <div class="checks">
        <label title="Cada persona responde desde su celular escaneando el código QR de la pantalla"><input type="checkbox" id="jpPublico" checked> 📱 El público juega con el celular</label>
        <label><input type="checkbox" id="jpAuto" checked> Mostrar la respuesta al acabarse el tiempo</label>
        <label><input type="checkbox" id="jpSonido" checked> Sonido</label>
      </div>
      <button type="button" id="jpEmpezar" class="primary" style="width:100%;margin-top:8px">🎮 Empezar juego</button>
    </div>
    <details class="jp-card" id="jpPropiasBox">
      <summary><b>⭐ Preguntas de la iglesia</b> <small id="jpPropiasN"></small></summary>
      <p class="hint">Agregue preguntas de la predicación, de la escuela dominical o de su región. Se guardan en este computador.</p>
      <label for="jpP">Pregunta</label><input id="jpP" maxlength="200">
      <label for="jpOk">Respuesta correcta</label><input id="jpOk" maxlength="90">
      <label>Respuestas incorrectas</label>
      <input id="jpM1" maxlength="90" style="margin-bottom:4px"><input id="jpM2" maxlength="90" style="margin-bottom:4px"><input id="jpM3" maxlength="90">
      <div class="jp-num" style="grid-template-columns:1fr 1fr"><div><label for="jpRef">Cita (opcional)</label><input id="jpRef" maxlength="40" placeholder="Hechos 2:4"></div>
        <div><label for="jpPDif">Dificultad</label><select id="jpPDif"><option value="1">Fácil</option><option value="2" selected>Media</option><option value="3">Difícil</option></select></div></div>
      <button type="button" id="jpAgregar" class="primary" style="width:100%;margin-top:8px">➕ Agregar pregunta</button>
      <details style="margin-top:8px"><summary>📋 Pegar varias a la vez</summary>
        <p class="hint">Una por línea: <code>Pregunta | Correcta | Incorrecta | Incorrecta | Incorrecta | Cita</code></p>
        <textarea id="jpImport" rows="5" placeholder="¿Quién fue el primer rey de Israel? | Saúl | David | Salomón | Samuel | 1 Samuel 10:1"></textarea>
        <button type="button" id="jpImportar" style="width:100%">📥 Agregar todas</button>
      </details>
      <div id="jpPropias"></div>
    </details>`;

  let DATOS = null, correcta = null, correctaQid = null;
  async function cargar() {
    try { DATOS = await api('/api/juego'); } catch (e) { return toast('Error: ' + e.message); }
    const c = DATOS.cfg || {};
    $('#jpTitulo').value = c.titulo || '';
    $('#jpCats').innerHTML = Object.entries(DATOS.categorias).map(([k, n]) => `<label><input type="checkbox" value="${esc(k)}" ${(c.cats || []).includes(k) ? 'checked' : ''}> ${esc(t(n))}<small>${DATOS.cuenta[k] || 0}</small></label>`).join('');
    $('#jpDif').value = String(c.dif || 0);
    $('#jpCant').value = c.cantidad || 10;
    $('#jpTiempo').value = c.tiempo || 20;
    $('#jpEq').value = (c.equipos || []).join('\n');
    $('#jpPublico').checked = c.publico !== false; $('#jpAuto').checked = c.autoRevelar !== false; $('#jpSonido').checked = c.sonido !== false;
    pintarPropias();
    pintar(st().juego);
  }
  function pintarPropias() {
    const L = (DATOS && DATOS.propias) || [];
    $('#jpPropiasN').textContent = `(${L.length})`;
    $('#jpPropias').innerHTML = L.slice().reverse().map((q) => `<div class="jp-propia"><div class="grow pkv-no"><b>${esc(q.p)}</b><small>✔ ${esc(q.ok)} · ✗ ${esc(q.mal.join(' · '))}${q.ref ? ' · 📖 ' + esc(q.ref) : ''}</small></div><button type="button" class="danger" data-borrar="${esc(q.id)}" title="${esc(t('Eliminar'))}">🗑</button></div>`).join('');
  }

  $('#jpEmpezar').addEventListener('click', async () => {
    const body = {
      titulo: $('#jpTitulo').value, cats: $$('#jpCats input:checked').map((x) => x.value), dif: +$('#jpDif').value,
      cantidad: +$('#jpCant').value, tiempo: +$('#jpTiempo').value, equipos: $('#jpEq').value.split('\n').map((x) => x.trim()).filter(Boolean),
      publico: $('#jpPublico').checked, autoRevelar: $('#jpAuto').checked, sonido: $('#jpSonido').checked,
    };
    if (st().juego && st().juego.fase && st().juego.fase !== 'final' && !confirm(t('Hay un juego en curso. ¿Empezar uno nuevo?'))) return;
    try { await api('/api/juego/partida', { method: 'POST', body }); toast('🎮 ' + t('Juego listo: la portada está en pantalla')); } catch (e) { toast('Error: ' + e.message); }
  });
  pane.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-acc]');
    if (a) {
      let accion = a.dataset.acc;
      if (accion === 'ocultar' && st().juego && !st().juego.visible) accion = 'mostrar';
      if (accion === 'terminar' && !confirm(t('¿Cerrar el juego? Se pierden los puntos.'))) return;
      try { await api('/api/juego/accion', { method: 'POST', body: { accion } }); } catch (er) { toast('Error: ' + er.message); }
      return;
    }
    const p = e.target.closest('[data-pts]');
    if (p) { try { await api('/api/juego/accion', { method: 'POST', body: { accion: 'puntos', equipo: +p.dataset.eq, delta: +p.dataset.pts } }); } catch (er) { toast('Error: ' + er.message); } return; }
    const b = e.target.closest('[data-borrar]');
    if (b) {
      if (!confirm(t('¿Eliminar esta pregunta?'))) return;
      try { const r = await api('/api/juego/preguntas?id=' + encodeURIComponent(b.dataset.borrar), { method: 'DELETE' }); DATOS.propias = r.propias; pintarPropias(); } catch (er) { toast('Error: ' + er.message); }
    }
  });
  async function agregar(lista) {
    try {
      const r = await api('/api/juego/preguntas', { method: 'POST', body: { lista } });
      DATOS.propias = r.propias; pintarPropias();
      toast(`⭐ ${r.agregadas} ${t(r.agregadas === 1 ? 'pregunta agregada' : 'preguntas agregadas')}${r.descartadas ? ` · ${r.descartadas} ${t('con errores')}` : ''}`);
      const d = await api('/api/juego'); DATOS.cuenta = d.cuenta;
      return true;
    } catch (er) { toast('Error: ' + er.message); return false; }
  }
  $('#jpAgregar').addEventListener('click', async () => {
    const q = { p: $('#jpP').value, ok: $('#jpOk').value, mal: [$('#jpM1').value, $('#jpM2').value, $('#jpM3').value], ref: $('#jpRef').value, dif: +$('#jpPDif').value };
    if (await agregar([q])) ['#jpP', '#jpOk', '#jpM1', '#jpM2', '#jpM3', '#jpRef'].forEach((s) => ($(s).value = ''));
  });
  $('#jpImportar').addEventListener('click', async () => {
    const lista = $('#jpImport').value.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter((x) => x.length >= 5)
      .map((x) => ({ p: x[0], ok: x[1], mal: [x[2], x[3], x[4]], ref: x[5] || '', dif: 2 }));
    if (!lista.length) return toast(t('Escriba una pregunta por línea, separando con |'));
    if (await agregar(lista)) $('#jpImport').value = '';
  });

  // ---------- Pintar el juego en curso
  const FASES = { portada: 'Portada', pregunta: 'Pregunta', respuesta: 'Respuesta', tabla: 'Tabla', final: 'Final' };
  let qrListo = false;
  async function pintarQR() {
    if (qrListo) return; qrListo = true;
    try {
      const info = await api('/api/info');
      const ip = (info.ips || [])[0];
      const url = ip ? `http://${ip}:${info.puerto}/juego` : location.origin + '/juego';
      let svg = '';
      if (window.qrcode) { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); svg = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true, alt: '' }); }
      $('#jpQr').innerHTML = `<div class="jp-qr-svg">${svg}</div><div><b>${esc(t('Para jugar con el celular'))}</b><br><code class="pkv-no">${esc(url)}</code><br><small>${esc(t('También sale en la pantalla, en la portada.'))}</small></div>`;
    } catch (_) { qrListo = false; }
  }
  async function pedirCorrecta(J) {
    if (!J || !J.pregunta || J.pregunta.qid === correctaQid) return;
    correctaQid = J.pregunta.qid; correcta = null;
    try { const r = await api('/api/juego/actual'); if (r.qid === correctaQid) { correcta = r.correcta; pintar(st().juego); } } catch (_) { /* celular: no la ve */ }
  }
  function pintar(J) {
    const hay = !!(J && J.fase);
    $('#jpJuego').classList.toggle('hidden', !hay);
    if (!hay) return;
    $('#jpFase').textContent = t(FASES[J.fase] || J.fase);
    $('#jpFase').className = 'jp-fase ' + J.fase;
    $('#jpN').textContent = J.fase === 'portada' ? `${J.total} ${t('preguntas')}` : `${t('Pregunta')} ${J.n} / ${J.total}`;
    $('#jpResp').textContent = J.publico ? `📱 ${J.jugadores} · ✋ ${J.respuestas}` : '';
    const q = J.pregunta;
    if (q && (J.fase === 'pregunta' || J.fase === 'respuesta')) {
      pedirCorrecta(J);
      const ok = J.correcta != null ? J.correcta : correcta;
      $('#jpPreg').innerHTML = `<div class="jp-preg pkv-no">${esc(q.p)}</div><div class="jp-ops pkv-no">` + q.o.map((o, i) => `<div class="jp-op o${i}${i === ok ? ' ok' : ''}">${LETRAS[i]}. ${esc(o)}${J.conteo ? `<span class="jp-c">${J.conteo[i]}</span>` : ''}</div>`).join('') + '</div>';
    } else $('#jpPreg').innerHTML = '';
    const ultima = J.n >= J.total && J.fase !== 'portada';
    $('#jpSig').textContent = J.fase === 'portada' ? '▶ ' + t('Primera pregunta') : ultima ? '🎉 ' + t('Ver ganador') : '▶ ' + t('Siguiente pregunta');
    $('#jpVer').textContent = J.visible ? '🙈 ' + t('Ocultar') : '📺 ' + t('Mostrar');
    $('#jpEquipos').innerHTML = (J.equipos || []).map((e, i) => `<div class="jp-eq"><span class="jp-eq-n"><i style="background:${esc(e.color)}"></i><span class="pkv-no">${esc(e.nombre)}</span></span>`
      + `<button type="button" data-eq="${i}" data-pts="-50">−50</button><button type="button" data-eq="${i}" data-pts="50">+50</button><button type="button" data-eq="${i}" data-pts="100" class="primary">+100</button><b>${e.puntos}</b></div>`).join('');
    $('#jpQr').classList.toggle('hidden', !J.publico);
    if (J.publico) pintarQR();
  }

  const previo = PP.alEstado;
  let clave = '';
  PP.alEstado = (s) => {
    if (previo) previo(s);
    const k = JSON.stringify(s.juego || null);
    if (k === clave) return;
    clave = k;
    pintar(s.juego);
  };
})();
