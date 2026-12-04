/* PK-PENTECOSTAL · Acordes en el panel
 *   - Editor de canciones: sección «🎸 Acordes para los músicos» (vista previa, pegar con acordes encima,
 *     subir / bajar el tono)
 *   - Botón «🎸 Músicos»: código QR para abrir la vista de acordes en el celular o la tableta (/musicos)
 */
(() => {
  'use strict';
  const PP = window.PP, A = window.PKAcordes;
  if (!PP || !A) return;
  const { $, esc, toast } = PP;

  // ================================================================ Editor de canciones
  const ta = $('#edAc');
  if (ta) {
    const vista = $('#edAcVista');
    const tonoActual = () => $('#edTono').value.trim() || A.primerAcorde(ta.value);
    function pintar() {
      const t = ta.value;
      const hay = A.tieneAcordes(t);
      vista.innerHTML = hay ? A.html(t) : '';
      vista.classList.toggle('hidden', !hay);
      const n = A.acordesUsados(t).length;
      $('#edAcResumen').textContent = hay ? `(✔ ${n} acordes distintos · tono ${tonoActual() || '—'})` : A.pareceEncima(t) ? '(pulse «🔄 Acomodar acordes»)' : '(opcional · no salen en el proyector)';
      $('#edAcTono').textContent = tonoActual() || '—';
    }
    let t;
    ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(pintar, 120); });
    ta.addEventListener('pk-cargado', () => { pintar(); $('#edAcBox').open = A.tieneAcordes(ta.value); });
    $('#edTono').addEventListener('input', pintar);
    // Pegar una canción con los acordes ENCIMA de la letra: se acomoda sola
    ta.addEventListener('paste', () => setTimeout(() => {
      if (A.pareceEncima(ta.value)) { ta.value = A.convertir(ta.value); pintar(); toast('🎸 Acordes acomodados sobre la letra'); }
    }, 0));
    $('#edAcConvertir').addEventListener('click', () => {
      if (!A.pareceEncima(ta.value)) return toast(A.tieneAcordes(ta.value) ? 'Los acordes ya están acomodados' : 'No se encontraron líneas de acordes');
      ta.value = A.convertir(ta.value); pintar(); toast('🎸 Acordes acomodados sobre la letra');
    });
    $('#edAcLetra').addEventListener('click', () => {
      const le = $('#edLe').value.trim();
      if (!le) return toast('Escriba primero la letra de la canción');
      if (ta.value.trim() && !confirm('¿Reemplazar los acordes escritos por la letra sin acordes?')) return;
      ta.value = le; pintar(); ta.focus(); ta.setSelectionRange(0, 0);
    });
    // Subir / bajar el tono de verdad: cambia los acordes guardados y el campo «Tono»
    const mover = (d) => {
      if (!A.tieneAcordes(ta.value)) return toast('Esta canción todavía no tiene acordes');
      const tono = $('#edTono').value.trim();
      const dest = A.leer(tono || A.primerAcorde(ta.value));
      const bemoles = dest ? A.usaBemoles((dest.raiz + d + 12) % 12, dest.menor) : undefined;
      ta.value = ta.value.replace(/\[([^\]\n]{1,16})\]/g, (m, ac) => (A.esAcorde(ac) ? '[' + A.transponer(ac, { semitonos: d, bemoles, latino: /^(Do|Re|Mi|Fa|Sol|La|Si)/i.test(ac) }) + ']' : m));
      if (tono && A.esAcorde(tono)) $('#edTono').value = A.transponer(tono, { semitonos: d, bemoles, latino: /^(Do|Re|Mi|Fa|Sol|La|Si)/i.test(tono) });
      pintar();
    };
    $('#edAcMenos').addEventListener('click', () => mover(-1));
    $('#edAcMas').addEventListener('click', () => mover(1));
  }

  // ================================================================ Botón «🎸 Músicos»: QR de la vista de acordes
  let dlg = null;
  function crearDialogo() {
    dlg = document.createElement('dialog');
    dlg.id = 'dlgMusicos';
    dlg.className = 'dlg';
    dlg.innerHTML = `<h3>🎸 Vista para los músicos</h3>
      <div class="hint">Los músicos ven en su celular o tableta la canción con sus <b>acordes</b>. Cambia sola cuando usted abre o proyecta otra canción y marca la estrofa que está en pantalla. Cada músico puede subir o bajar el tono y poner capo en su propio teléfono, sin cambiar nada aquí.</div>
      <div id="muQr" class="mu-qr"></div>
      <div id="muUrl" class="mu-url"></div>
      <div id="muIpFila" class="row hidden"><label style="margin:0">Red:</label><select id="muIp" class="grow"></select></div>
      <ol class="hint">
        <li>El celular debe estar en el <b>mismo Wi-Fi</b> que este computador (o en el 🛜 Wi-Fi propio del botón 📱 Celular).</li>
        <li>Abra la cámara y apunte al código. No hace falta vincularlo: la vista de músicos solo lee, no cambia nada.</li>
      </ol>
      <div class="row"><button type="button" id="muAbrir" class="grow">🖥 Abrir aquí en otra ventana</button><button type="button" id="muCerrar" class="primary grow">Cerrar</button></div>`;
    document.body.appendChild(dlg);
    $('#muCerrar', dlg).addEventListener('click', () => dlg.close());
    $('#muAbrir', dlg).addEventListener('click', () => { window.open('/musicos', 'pk-musicos', 'popup,width=900,height=900'); });
    $('#muIp', dlg).addEventListener('change', () => pintarQR($('#muIp', dlg).value));
  }
  let info = null;
  function pintarQR(ip) {
    const url = `http://${ip}:${info.puerto}/musicos`;
    if (window.qrcode) {
      const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make();
      $('#muQr', dlg).innerHTML = qr.createSvgTag({ cellSize: 6, margin: 4, scalable: true, alt: 'Código QR de la vista para músicos' });
    }
    $('#muUrl', dlg).innerHTML = `<code>${esc(url)}</code>`;
  }
  async function abrir() {
    if (!dlg) crearDialogo();
    try { info = await PP.api('/api/info'); } catch (e) { return toast('Error: ' + e.message); }
    const ips = info.ips || [];
    $('#muIpFila', dlg).classList.toggle('hidden', ips.length < 2);
    $('#muIp', dlg).innerHTML = ips.map((ip) => `<option>${esc(ip)}</option>`).join('');
    if (ips.length) pintarQR(ips[0]);
    else { $('#muQr', dlg).innerHTML = '<p class="hint">Este computador no está en ninguna red. Use el botón <b>📱 Celular → 🛜 Wi-Fi propio</b> para crear una, o abra la vista aquí mismo.</p>'; $('#muUrl', dlg).innerHTML = `<code>${esc(location.origin)}/musicos</code>`; }
    dlg.showModal();
  }
  $('#cActions')?.addEventListener('click', (e) => { if (e.target.closest('[data-act="musicos"]')) abrir(); });
  window.PKAcordesPanel = { abrirMusicos: abrir };
})();
