// PK-PENTECOSTAL · Prueba del panel real (npm run probar-iglesia): ⛪ Iglesia, 🔎 buscador, 🎸 acordes y /musicos
// Abre el panel en Electron (dibujo fuera de pantalla: funciona aunque la pantalla del PC esté apagada) con datos
// temporales y hace lo que haría el operador: tocar botones, escribir, pegar, proyectar. Guarda capturas.
'use strict';
const { app, BrowserWindow } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const CAPTURAS = process.env.PK_CAPTURAS || fs.mkdtempSync(path.join(os.tmpdir(), 'pk-capturas-'));
let fallos = 0, total = 0;
const ok = (c, t) => { total++; console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) fallos++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pk-igl-ud-')));
app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'pk igl panel '));
  const srv = spawn(process.env.PK_NODE || 'node', [path.join(RAIZ, 'PK-PENTECOSTAL', 'server.js')], { env: { ...process.env, PK_DATA_ROOT: datos, PORT_WEB: '0', PORT: String(19900 + Math.floor(Math.random() * 90)), PK_TEST_IPS: '192.168.1.50', ELECTRON_RUN_AS_NODE: '' }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  let salidaSrv = ''; srv.stdout.on('data', (d) => (salidaSrv += d)); srv.stderr.on('data', (d) => (salidaSrv += d));
  let m = null; srv.on('message', (x) => { if (!m) m = x; });
  for (let t = 0; !m && t < 300; t++) await sleep(100);
  if (!m) { console.log('El servidor no arrancó\n' + salidaSrv); app.exit(1); return; }
  const P = m.puerto, BASE = `http://127.0.0.1:${P}`;
  const api = async (ruta, op = {}) => { const r = await fetch(BASE + ruta, { ...op, headers: { 'Content-Type': 'application/json' }, body: op.body ? JSON.stringify(op.body) : undefined }); return r.json(); };
  const estado = () => api('/api/estado');

  const ventana = (w, h) => new BrowserWindow({ show: false, width: w, height: h, webPreferences: { offscreen: true, backgroundThrottling: false } });
  const win = ventana(1500, 950);
  const errores = [];
  win.webContents.on('console-message', (e, nivel, msg, linea, fuente) => { if (nivel >= 3) errores.push(`${msg} (${fuente}:${linea})`); });
  const js = (c, w = win) => w.webContents.executeJavaScript(c).catch((e) => ({ error: String(e) }));
  const esperar = async (fn, ms = 10000) => { for (let t = 0; t < ms / 120; t++) { const r = await fn(); if (r && !r.error) return r; await sleep(120); } return null; };
  const foto = async (nombre, w = win) => { try { const img = await w.webContents.capturePage(); fs.writeFileSync(path.join(CAPTURAS, nombre + '.png'), img.toPNG()); } catch (_) { /* sin captura */ } };
  const clic = (sel, w = win) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`, w);
  const valor = (sel, v, w = win) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`, w);
  const tecla = (key, extra = {}, sel = 'document') => js(`(() => { const t = ${sel === 'document' ? 'document' : `document.querySelector(${JSON.stringify(sel)})`}; t.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true, ...${JSON.stringify(extra)} })); return true; })()`);

  try {
    await win.loadURL(BASE + '/?quedarse=1');
    await esperar(() => js(`document.querySelectorAll('#bibVersion option').length > 0 && /versículos/.test(document.querySelector('#cSub').textContent)`));
    await sleep(800);

    // ================================================================ ⛪ Iglesia
    console.log('\n⛪ Pestaña Iglesia');
    ok(await clic('#tabs [data-tab="iglesia"]'), 'La pestaña ⛪ Iglesia existe');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#igGrupos .ig-g').length === 3`))), 'Muestra los 3 contadores (Hermanos, Niños, Visitas)');
    for (let i = 0; i < 3; i++) { await clic('#igGrupos .ig-g[data-g="Hermanos"] .mas'); await sleep(120); }
    await sleep(500);
    let st = await estado();
    ok(st.conteo.conteos.Hermanos === 3, 'Tres toques en ＋ Hermanos → el programa cuenta 3');
    ok(await js(`document.querySelector('#igTotal').textContent === '3'`), 'El total en pantalla dice 3');
    // Otro celular cuenta al mismo tiempo
    await api('/api/asistencia/conteo', { method: 'POST', body: { grupo: 'Niños', delta: 2 } });
    ok(!!(await esperar(() => js(`document.querySelector('#igTotal').textContent === '5' && document.querySelector('.ig-g[data-g="Niños"] .ig-n').value === '2'`), 3000)), 'Un celular suma 2 niños → el panel lo muestra al instante (total 5)');
    await clic('#igGrupos .ig-g[data-g="Niños"] .menos'); await sleep(400);
    ok((await estado()).conteo.conteos['Niños'] === 1, 'El botón − resta');
    await valor('#igGrupos .ig-g[data-g="Visitas"] .ig-n', '12'); await sleep(400);
    ok((await estado()).conteo.conteos.Visitas === 12, 'Escribir el número directamente también sirve (12 visitas)');
    await valor('#igCulto', 'Culto de jóvenes'); await sleep(300);
    await foto('1-iglesia-conteo');
    await js(`window.__conf = window.confirm; window.confirm = () => true; 1`);
    await clic('#igGuardar');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#igUltimos .ig-u').length === 1 && document.querySelector('#igTotal').textContent === '0'`))), 'Guardar → aparece en «Últimos cultos» y el conteo vuelve a 0');
    ok(/Culto de jóvenes/.test(await js(`document.querySelector('#igUltimos').textContent`)) && /16/.test(await js(`document.querySelector('#igUltimos').textContent`)), 'El registro dice «Culto de jóvenes · 16»');
    await api('/api/asistencia/registro', { method: 'POST', body: { fecha: '2026-11-01', culto: 'Culto dominical', conteos: { Hermanos: 80, 'Niños': 20, Visitas: 5 } } });
    await api('/api/asistencia/registro', { method: 'POST', body: { fecha: '2026-10-04', culto: 'Culto dominical', conteos: { Hermanos: 70, 'Niños': 18 } } });
    await sleep(600);
    await clic('#igInforme');
    ok(!!(await esperar(() => js(`document.querySelector('#dlgAsistencia')?.open && document.querySelectorAll('#ifTabla tbody tr').length === 3`))), 'El informe muestra los 3 cultos');
    ok(await js(`document.querySelectorAll('#ifBarras .ig-barra').length === 3 && /promedio por culto/i.test(document.querySelector('#ifResumen').textContent)`), 'Con resumen (promedio por culto) y barras mes a mes');
    ok(await js(`document.querySelector('#ifCsv').getAttribute('href') === '/api/asistencia.csv'`), 'Botón para descargar a Excel');
    await foto('2-informe-asistencia');
    await clic('#ifTabla button[data-acc="proyectar"]');
    await sleep(600);
    st = await estado();
    ok(st.vivo && /Total: 16/.test(st.vivo.texto), 'Proyectar el resumen de un culto (📽)');
    // Datos de la congregación
    await valor('#igp-congregacion', 'IPUC Natania 6° Etapa'); await valor('#igp-pastor', 'Pastor Andrés Pérez'); await valor('#igp-distrito', '8');
    await valor('#igp-horarios', 'Domingo 9:00 a. m.\nMartes 7:00 p. m.');
    await js(`document.querySelector('#igPerfil').requestSubmit(); 1`);
    await sleep(600);
    ok((await api('/api/perfil')).pastor === 'Pastor Andrés Pérez', 'Guardar los datos de la congregación');
    await clic('#igBienvenida'); await sleep(600);
    st = await estado();
    ok(st.vivo && /IPUC Natania 6° Etapa/.test(st.vivo.texto) && /Bienvenidos/.test(st.vivo.texto), '📽 Bienvenida pone al aire el nombre de la congregación');
    ok(await js(`document.querySelectorAll('#items .slide').length === 3`), 'La bienvenida trae 3 diapositivas (nombre, pastor, horarios)');
    // {congregacion} en los textos
    await clic('#tabs [data-tab="texto"]');
    await valor('#txtTitulo', 'Aviso'); await valor('#txtCuerpo', 'Hoy {fecha} en {congregacion}\nPredica: {pastor}');
    await clic('#btnTxtCargar'); await sleep(300);
    const txtSlide = await js(`[...document.querySelectorAll('#items .slide')].map((x) => x.textContent).join(' | ')`);
    ok(/IPUC Natania 6° Etapa/.test(txtSlide) && /Pastor Andrés Pérez/.test(txtSlide) && !/\{fecha\}/.test(txtSlide), 'En ✏️ Texto, {congregacion} {pastor} {fecha} se cambian solos');

    // ================================================================ 🔎 Buscador
    console.log('\n🔎 Buscador global');
    await tecla('F', { ctrlKey: true, shiftKey: true });
    ok(!!(await esperar(() => js(`document.querySelector('#dlgBuscar').open`), 2000)), 'Ctrl+Shift+F abre el buscador');
    await valor('#bqInput', 'jehova es mi pastor');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#bqRes .bq-it').length > 0 && /Salmos 23:1/.test(document.querySelector('#bqRes .bq-it').textContent)`))), 'Escribir «jehova es mi pastor» → Salmos 23:1 primero');
    ok(await js(`!!document.querySelector('#bqRes mark')`), 'Las palabras encontradas se resaltan');
    await foto('3-buscador');
    await tecla('Enter', {}, '#bqInput'); await sleep(900);
    st = await estado();
    ok(st.vivo && /Salmos 23:1/.test(st.vivo.ref) && await js(`document.querySelector('#tabs .active').dataset.tab === 'biblia'`), 'Enter proyecta el versículo y abre la Biblia ahí');
    await clic('#btnBuscarTodo');
    await valor('#bqInput', 'tanto amo dios al mundo');
    ok(!!(await esperar(() => js(`[...document.querySelectorAll('#bqRes .bq-it')].some(x => /Juan 3:16/.test(x.textContent) && /≈/.test(x.textContent))`))), 'Con las palabras de otra traducción también lo encuentra (marca ≈ NVI/DHH…)');
    await valor('#bqInput', 'cuan grande es el');
    ok(!!(await esperar(() => js(`[...document.querySelectorAll('#bqRes .bq-grupo')].some(g => /Canciones/.test(g.textContent))`))), 'También busca en los cancioneros');
    const iCan = await js(`(() => { const g = [...document.querySelectorAll('#bqRes .bq-grupo')].find((x) => /Canciones/.test(x.textContent)); return [...document.querySelectorAll('#bqRes .bq-it')].indexOf(g.nextElementSibling); })()`);
    const tituloCan = await js(`document.querySelectorAll('#bqRes .bq-it')[${iCan}].querySelector('.bq-t').textContent.trim()`);
    await js(`document.querySelectorAll('#bqRes .bq-it')[${iCan}].click(); 1`);
    ok(!!(await esperar(() => js(`document.querySelector('#tabs .active').dataset.tab === 'canciones' && document.querySelectorAll('#items .slide').length > 0`))), `Clic en una canción la abre en 🎵 Canciones («${tituloCan}»)`);
    await tecla('Escape');

    // ================================================================ 🎸 Acordes
    console.log('\n🎸 Acordes');
    await clic('#tabs [data-tab="canciones"]');
    await clic('#btnNuevaCancion'); await sleep(300);
    await valor('#edTi', 'Algo está cayendo aquí'); await valor('#edTono', 'G');
    await valor('#edLe', 'Algo está cayendo aquí\nEs tan fuerte sobre mí\n\nMis manos levantaré\nY su gloria tocaré');
    const pegado = 'G             D/F#\nAlgo está cayendo aquí\n   Em          C\nEs tan fuerte sobre mí\n\nG        D\nMis manos levantaré\n  Em         C\nY su gloria tocaré';
    await js(`(() => { const t = document.querySelector('#edAc'); document.querySelector('#edAcBox').open = true; t.value = ${JSON.stringify(pegado)}; t.dispatchEvent(new Event('paste')); t.dispatchEvent(new Event('input')); return 1; })()`);
    await sleep(500);
    ok(/^\[G\]Algo está/.test(await js(`document.querySelector('#edAc').value`)), 'Pegar con los acordes encima de la letra → se acomodan solos ([G]Algo está…)');
    ok(await js(`document.querySelectorAll('#edAcVista .pk-ac-c').length > 4`), 'Vista previa con los acordes encima de la letra');
    await foto('4-editor-acordes');
    await clic('#edAcMas'); await clic('#edAcMas'); await sleep(200);
    ok(await js(`document.querySelector('#edTono').value === 'A' && /^\\[A\\]Algo/.test(document.querySelector('#edAc').value) && /\\[E\\/G#\\]/.test(document.querySelector('#edAc').value)`), '♯ +½ dos veces: la canción pasa de G a A (D/F# → E/G#)');
    await clic('#edAcMenos'); await clic('#edAcMenos'); await sleep(200);
    await js(`document.querySelector('#edGuardar').click(); 1`);
    await sleep(1200);
    const mi = await api('/api/cancionero/' + encodeURIComponent('Mi Cancionero'));
    const nueva = mi.find((x) => x.ti === 'Algo está cayendo aquí');
    ok(nueva && /^\[G\]Algo está/.test(nueva.ac) && nueva.tono === 'G', 'Guardar la canción con sus acordes');
    ok(!!(await esperar(() => js(`document.querySelector('#cTitulo').textContent === 'Algo está cayendo aquí' && /con acordes/.test(document.querySelector('#cSub').textContent)`))), 'La canción abierta dice «🎸 con acordes»');
    ok(await js(`!!document.querySelector('#cActions [data-act="musicos"]')`), 'Tiene el botón 🎸 Músicos');
    await clic('#cActions [data-act="musicos"]'); await sleep(500);
    ok(await js(`document.querySelector('#dlgMusicos').open && !!document.querySelector('#muQr svg') && /192\\.168\\.1\\.50:\\d+\\/musicos/.test(document.querySelector('#muUrl').textContent)`), 'La ventana 🎸 Músicos muestra el QR con la dirección de la red (…/musicos)');
    await foto('5-qr-musicos');
    await clic('#muCerrar');
    st = await estado();
    ok(st.musicos && st.musicos.ti === 'Algo está cayendo aquí', 'Al abrir la canción, los músicos ya la ven (antes de proyectarla)');

    // ---------------------------------------------------------------- Vista de músicos
    console.log('\n🎸 Vista de músicos (/musicos)');
    const mu = ventana(420, 860); // tamaño de celular
    const erroresMu = [];
    mu.webContents.on('console-message', (e, nivel, msg) => { if (nivel >= 3) erroresMu.push(msg); });
    await mu.loadURL(BASE + '/musicos');
    ok(!!(await esperar(() => js(`document.querySelector('#titulo').textContent === 'Algo está cayendo aquí'`, mu))), 'El celular del músico muestra la canción que abrió el operador');
    ok(await js(`/Abierta/.test(document.querySelector('#estado').textContent)`, mu), 'Dice «Abierta, aún no en pantalla»');
    ok(await js(`[...document.querySelectorAll('.pk-ac-c')].map(x => x.textContent).filter(Boolean).slice(0,4).join(' ') === 'G D/F# Em C'`, mu), 'Acordes encima de la letra: G D/F# Em C');
    await clic('#items .slide[data-i="1"]'); await sleep(900);
    ok(!!(await esperar(() => js(`/En pantalla/.test(document.querySelector('#estado').textContent) && document.querySelectorAll('.pk-ac-est.activa').length === 1 && document.querySelector('.pk-ac-est.activa').dataset.e === '1'`, mu))), 'El operador proyecta la estrofa 2 → el músico la ve marcada en rojo');
    await clic('#items .slide[data-i="0"]'); await sleep(700);
    ok(!!(await esperar(() => js(`document.querySelector('.pk-ac-est.activa')?.dataset.e === '0'`, mu))), 'Pasa a la estrofa 1 → la marca se mueve');
    await clic('#tMas', mu); await clic('#tMas', mu); await sleep(200);
    ok(await js(`document.querySelector('.pk-ac-c').textContent === 'A' && /Tono A/.test(document.querySelector('#sub').textContent)`, mu), 'El músico sube 2 semitonos en SU teléfono: G → A');
    ok((await api('/api/cancionero/' + encodeURIComponent('Mi Cancionero'))).find((x) => x.ti === 'Algo está cayendo aquí').tono === 'G', '…sin cambiar la canción en el computador');
    await clic('#cMas', mu); await clic('#cMas', mu); await sleep(200);
    ok(await js(`document.querySelector('.pk-ac-c').textContent === 'G' && /Capo 2: forma G/.test(document.querySelector('#sub').textContent)`, mu), 'Con capo 2 muestra las formas (suena en A, toca forma G)');
    await clic('#bLatino', mu); await sleep(200);
    ok(await js(`document.querySelector('.pk-ac-c').textContent === 'Sol'`, mu), 'Cifrado latino: Sol, Re/Fa#…');
    await foto('6-vista-musicos', mu);
    await clic('#bLetra', mu); await sleep(200);
    ok(await js(`!document.querySelector('.pk-ac-c') && /Algo está cayendo aquí/.test(document.querySelector('#hoja').textContent)`, mu), '«Solo letra» para los coristas (sin acordes)');
    await clic('#bLetra', mu);
    await clic('#bLista', mu); await sleep(1500);
    ok(await js(`document.querySelectorAll('#lItems .it').length > 50`, mu), '📚 El músico puede ver la lista de canciones');
    await valor('#lBuscar', 'cuan grande es el', mu);
    await sleep(300);
    await js(`document.querySelector('#lItems .it').click(); 1`, mu); await sleep(800);
    ok(await js(`/Elegida aquí/.test(document.querySelector('#estado').textContent) && !!document.querySelector('#avSeguir')`, mu), 'Elegir una canción a mano deja de seguir al operador (con botón para volver)');
    await clic('#avSeguir', mu); await sleep(500);
    ok(await js(`/En pantalla/.test(document.querySelector('#estado').textContent)`, mu), '↩ Seguir al operador');
    // Canción sin acordes: muestra la letra con el aviso
    await clic('#bqCerrar');
    await js(`window.PK.abrirCancion(${JSON.stringify({ id: '1', ti: 'Sin acordes', le: 'Primera línea\nSegunda línea', libro: 'Mi Cancionero' })}); 1`);
    await sleep(300);
    ok(erroresMu.length === 0, 'Vista de músicos sin errores' + (erroresMu.length ? ': ' + erroresMu.join(' | ') : ''));
    mu.destroy();

    // ================================================================ Inglés
    console.log('\n🌐 Inglés');
    await api('/api/idioma', { method: 'POST', body: { idioma: 'en-US' } }); await sleep(800);
    ok(await js(`document.querySelector('#tabs [data-tab="iglesia"] .tl').textContent === 'Church' && document.querySelector('#btnBuscarTodo .tl').textContent === 'Search'`), 'Pestaña «Church» y botón «Search» en inglés');
    await clic('#tabs [data-tab="iglesia"]'); await sleep(300);
    ok(/Save to history/.test(await js(`document.querySelector('#igGuardar').textContent`)), 'Botones de asistencia en inglés');
    await api('/api/idioma', { method: 'POST', body: { idioma: 'es' } }); await sleep(600);

    // ================================================================ Celular (pantalla angosta)
    console.log('\n📱 Pantalla de celular');
    win.setSize(400, 860); await sleep(800);
    await clic('#tabs [data-tab="iglesia"]'); await sleep(400);
    const anchoBoton = await js(`document.querySelector('.ig-g .mas').getBoundingClientRect().width`);
    const visible = await js(`(() => { const r = document.querySelector('#igGuardar').getBoundingClientRect(); return r.width > 100; })()`);
    ok(anchoBoton >= 40 && visible, `Los contadores se pueden tocar con el dedo en un celular (botón de ${Math.round(anchoBoton)} px)`);
    await foto('7-celular-asistencia');
    await js(`window.confirm = window.__conf; 1`);
    ok(errores.length === 0, 'Panel sin errores en la consola' + (errores.length ? ': ' + errores.slice(0, 5).join(' | ') : ''));
  } catch (e) { ok(false, 'Excepción: ' + (e.stack || e)); }
  console.log(`\nCapturas: ${CAPTURAS}`);
  console.log(`${fallos ? '✘' : '✔'} ${total - fallos} de ${total} comprobaciones del panel correctas`);
  try { srv.send({ tipo: 'apagar' }); } catch (_) { srv.kill(); }
  setTimeout(() => app.exit(fallos ? 1 : 0), 800);
});
