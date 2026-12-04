// PK-PENTECOSTAL · Prueba de videos con sonido (npm run probar-video)
// Crea un video de prueba CON audio (tono de 440 Hz), lo sube, lo proyecta desde la pestaña 🎬 Videos del
// panel real y comprueba en la ventana del proyector que suena: no silenciado, reproduciendo, con audio
// decodificado y señal real (RMS). El monitor del panel debe quedar en silencio (si no, se oiría doble).
// También: pausa, ir a un punto, volumen, fin del video y que los videos de FONDO sigan sin sonido.
// Usa datos temporales: no toca BSPK.
'use strict';
const { app, BrowserWindow } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
let fallos = 0;
// Se escribe sin búfer: si algo se cuelga, se ve hasta dónde llegó
const log = (t) => fs.writeSync(1, t + '\n');
const ok = (c, t) => { log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) fallos++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pk-vid-ud-')));

// Graba (en la página del panel) un video de N segundos: imagen que cambia + tono de 440 Hz, y lo sube.
// .webm = VP8 + Opus · .mp4 = H.264 + AAC (como los videos de WhatsApp / celular)
const crearYSubir = (seg, nombre) => `new Promise((ok) => {
  const mp4 = /\\.mp4$/i.test(${JSON.stringify(nombre)});
  const tipo = mp4 ? 'video/mp4;codecs=avc1.42E01E,mp4a.40.2' : 'video/webm;codecs=vp8,opus';
  if (!MediaRecorder.isTypeSupported(tipo)) return ok({ noSoportado: tipo });
  const c = document.createElement('canvas'); c.width = 320; c.height = 180; const g = c.getContext('2d');
  let n = 0; const pintar = () => { g.fillStyle = 'hsl(' + (n++ * 7 % 360) + ',70%,45%)'; g.fillRect(0, 0, 320, 180); g.fillStyle = '#fff'; g.font = '40px sans-serif'; g.fillText('INFORME ' + n, 20, 100); };
  pintar(); const iv = setInterval(pintar, 33);
  const ac = new AudioContext(); const osc = ac.createOscillator(); osc.frequency.value = 440;
  const dest = ac.createMediaStreamDestination(); osc.connect(dest); osc.start();
  const s = new MediaStream([...c.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const rec = new MediaRecorder(s, { mimeType: tipo }); const partes = [];
  rec.ondataavailable = (e) => partes.push(e.data);
  rec.onstop = async () => { clearInterval(iv); osc.stop(); ac.close(); const blob = new Blob(partes, { type: tipo.split(';')[0] });
    const r = await fetch('/api/subir?nombre=' + encodeURIComponent(${JSON.stringify(nombre)}), { method: 'PUT', body: blob }).then((r) => r.json());
    ok({ ...r, kb: Math.round(blob.size / 1024) }); };
  rec.start(250); setTimeout(() => rec.stop(), ${seg * 1000});
})`;

app.whenReady().then(async () => {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'pk vid '));
  const srv = spawn('node', [path.join(RAIZ, 'PK-PENTECOSTAL', 'server.js')], { env: { ...process.env, PK_DATA_ROOT: datos, PORT_WEB: '0', ELECTRON_RUN_AS_NODE: '' }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  let m = null; srv.on('message', (x) => { if (!m) m = x; });
  for (let t = 0; !m && t < 150; t++) await sleep(100);
  const P = m.puerto, U = `http://127.0.0.1:${P}`;
  // Las órdenes salen desde la página del panel (el servidor rechaza las que no vienen del programa)
  let panel = null;
  const post = (p, body) => panel.js(`fetch(${JSON.stringify(p)}, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: ${JSON.stringify(JSON.stringify(body))} }).then((r) => r.json())`);
  const estado = () => fetch(U + '/api/estado').then((r) => r.json());
  const esperar = async (fn, ms = 15000) => { for (let t = 0; t < ms / 150; t++) { const r = await fn(); if (r && !r.error) return r; await sleep(150); } return null; };
  const errores = [];
  // Ventanas como las abre el programa: el proyector es una ventana hija SIN clic del usuario (autoplay)
  const ventana = (url, show) => {
    const w = new BrowserWindow({ show, width: 1280, height: 720, webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false } });
    w.webContents.on('console-message', (e) => { if (e.level === 'error') errores.push(e.message); });
    const js = (c) => w.webContents.executeJavaScript(c).catch((e) => ({ error: String(e) }));
    const cargar = async () => { for (let i = 0; ; i++) { try { return await w.loadURL(url); } catch (e) { log('    (reintento de carga: ' + e.message + ')'); if (i >= 3) throw e; await sleep(800); } } };
    return { w, js, cargar };
  };
  // Lo que suena en el proyector: elemento de video del reproductor (o del fondo) y su señal
  const sonido = (sel) => `new Promise((ok) => {
    const v = document.querySelector(${JSON.stringify(sel)});
    if (!v) return ok({ hay: false });
    const r = { hay: true, muted: v.muted, volume: v.volume, paused: v.paused, t0: v.currentTime };
    let rms = 0;
    try {
      const ac = new AudioContext(); const an = ac.createAnalyser(); an.fftSize = 2048;
      ac.createMediaStreamSource(v.captureStream()).connect(an);
      const d = new Float32Array(an.fftSize);
      setTimeout(() => { an.getFloatTimeDomainData(d); rms = Math.sqrt(d.reduce((a, x) => a + x * x, 0) / d.length);
        ok({ ...r, t1: v.currentTime, bytesAudio: v.webkitAudioDecodedByteCount, rms: +rms.toFixed(3) }); ac.close(); }, 700);
    } catch (e) { ok({ ...r, error: String(e) }); }
  })`;
  const audible = (s) => s && s.hay && !s.muted && s.volume > 0 && !s.paused && s.t1 > s.t0 && s.bytesAudio > 0 && s.rms > 0.05;

  try {
    log('Creando video de prueba con audio (6 s)…');
    panel = ventana(U + '/?quedarse=1', false);
    await panel.cargar();
    const sub = await panel.js(crearYSubir(6, 'Informe misionero prueba.webm'));
    ok(sub.ok && sub.tipo === 'video', `Video subido (${sub.kb} KB) → ${sub.url}`);

    const proy = ventana(U + '/salida?modo=pantalla&proyector=1', true);
    await proy.cargar();
    await sleep(800);

    // 1) Video como FONDO: sigue en silencio y en bucle (es decoración, no debe sonar)
    await post('/api/estilo', { fondo: { tipo: 'video', valor: sub.url } });
    await esperar(() => proy.js(`!!document.querySelector('#bg video') && !document.querySelector('#bg video').paused`));
    const f = await proy.js(sonido('#bg video'));
    ok(f.hay && f.muted, `Video de fondo: se ve y va en silencio (como siempre) → muted=${f.muted}`);
    await post('/api/estilo', { fondo: { tipo: 'color', valor: '#000000' } });

    // 2) Panel real: pestaña 🎬 Videos → clic en el video
    await panel.js('location.reload(); 1'); await sleep(1500);
    const tab = await esperar(() => panel.js(`!!document.querySelector('#tabs [data-tab="videos"]')`), 8000);
    ok(!!tab, 'El panel tiene la pestaña 🎬 Videos');
    if (!tab) throw new Error('Sin pestaña de videos: no se puede seguir');
    await panel.js(`document.querySelector('#tabs [data-tab="videos"]').click(); 1`);
    const tarjeta = await esperar(() => panel.js(`[...document.querySelectorAll('#videosGrid .fondo')].find(x => /Informe misionero prueba/.test(x.title)) ? 1 : 0`));
    ok(!!tarjeta, 'El video aparece en la lista de Videos');
    await panel.js(`[...document.querySelectorAll('#videosGrid .fondo')].find(x => /Informe misionero prueba/.test(x.title)).click(); 1`);
    const st1 = await esperar(async () => { const s = await estado(); return s.media ? s : null; });
    ok(st1 && st1.media && st1.media.estado === 'play', 'Al hacer clic el video sale al aire → ' + JSON.stringify(st1 && st1.media));
    ok(st1 && st1.ocultarTexto === true, 'Mientras suena el video se ocultan las letras');

    // 3) En el proyector SUENA
    await esperar(() => proy.js(`(() => { const v = document.querySelector('#media video'); return v && !v.paused && v.currentTime > 0.3; })()`));
    // El video .webm hecho en el navegador puede empezar con un instante de silencio: se mide hasta 4 veces
    let s1; for (let k = 0; k < 4; k++) { s1 = await proy.js(sonido('#media video')); if (audible(s1)) break; await sleep(400); }
    ok(audible(s1), 'El proyector reproduce el video CON SONIDO → ' + JSON.stringify(s1));

    // 4) El monitor del panel lo muestra pero en silencio (si no, se oye doble)
    const mon = await esperar(() => panel.js(`(() => { const f = document.querySelector('iframe[src*="modo=pantalla"]'); const v = f && f.contentDocument.querySelector('#media video'); return v ? { muted: v.muted } : null; })()`));
    ok(mon && mon.muted === true, 'El monitor del panel muestra el video en silencio → ' + JSON.stringify(mon));

    // 5) Controles del panel
    const tiempo = await esperar(() => panel.js(`/\\d:\\d\\d \\/ 0:0[56]/.test(document.querySelector('#vidTiempo').textContent) && document.querySelector('#vidTiempo').textContent`), 8000);
    ok(!!tiempo, 'El panel muestra tiempo y duración → ' + tiempo);
    await panel.js(`document.querySelector('#vidPlay').click(); 1`);
    await esperar(async () => (await estado()).media?.estado === 'pausa');
    await esperar(() => proy.js(`document.querySelector('#media video')?.paused`));
    const p1 = await proy.js(`document.querySelector('#media video').currentTime`); await sleep(700);
    const p2 = await proy.js(`document.querySelector('#media video').currentTime`);
    ok(p1 === p2, `⏸ Pausa: el proyector se detiene (${p1.toFixed(2)} s → ${p2.toFixed(2)} s)`);

    await post('/api/media', { ir: 1 });
    await post('/api/media', { accion: 'play' });
    await esperar(() => proy.js(`!document.querySelector('#media video').paused`));
    const p3 = await proy.js(`document.querySelector('#media video').currentTime`);
    ok(p3 >= 0.9 && p3 < 2.2, `Ir a 0:01 y ▶ seguir → el proyector va en ${p3.toFixed(2)} s`);

    await panel.js(`{ const r = document.querySelector('#vidVol'); r.value = 30; r.dispatchEvent(new Event('input')); } 1`);
    const vol = await esperar(() => proy.js(`(() => { const v = document.querySelector('#media video'); return Math.abs(v.volume - 0.3) < 0.01 ? v.volume : 0; })()`));
    ok(!!vol, 'Volumen 30 % desde el panel → proyector volume=' + vol);

    // 6) Al terminar: se quita solo y las letras vuelven
    const fin = await esperar(async () => { const s = await estado(); return !s.media ? s : null; }, 12000);
    ok(!!fin, 'Al terminar el video se quita solo del aire');
    ok(fin && fin.ocultarTexto === false, 'Y las letras vuelven a mostrarse');
    await esperar(() => proy.js(`!document.querySelector('#media video')`), 3000);
    ok(await proy.js(`!document.querySelector('#media video')`), 'El proyector ya no tiene el video');

    // 7) ⏹ Quitar a mano
    await panel.js(`[...document.querySelectorAll('#videosGrid .fondo')].find(x => /Informe misionero prueba/.test(x.title)).click(); 1`);
    await esperar(async () => (await estado()).media);
    await panel.js(`document.querySelector('#vidQuitar').click(); 1`);
    ok(!!(await esperar(async () => !(await estado()).media)), '⏹ Quitar detiene el video');

    // 8) MP4 (H.264 + AAC), el formato de WhatsApp y de los celulares, con 🔁 Repetir
    const mp4 = await panel.js(crearYSubir(4, 'Informe WhatsApp.mp4'));
    if (mp4.noSoportado) log('  · (este Electron no graba ' + mp4.noSoportado + ': se omite el caso MP4)');
    else {
      ok(mp4.ok, `MP4 subido (${mp4.kb} KB) → ${mp4.url}`);
      await post('/api/media', { url: mp4.url, nombre: 'Informe WhatsApp.mp4', bucle: true });
      await esperar(() => proy.js(`(() => { const v = document.querySelector('#media video'); return v && /WhatsApp/.test(decodeURIComponent(v.src)) && !v.paused && v.currentTime > 0.3; })()`));
      let s2; for (let k = 0; k < 4; k++) { s2 = await proy.js(sonido('#media video')); if (audible(s2)) break; await sleep(400); }
      ok(audible(s2), 'MP4: el proyector lo reproduce CON SONIDO → ' + JSON.stringify(s2));
      await sleep(5000);
      const st2 = await estado();
      const t2 = await proy.js(`document.querySelector('#media video')?.currentTime`);
      ok(st2.media && st2.media.estado === 'play' && t2 < 3.5, `🔁 Repetir: al terminar vuelve a empezar (sigue al aire, va en ${(+t2 || 0).toFixed(2)} s)`);
      await post('/api/media', { accion: 'quitar' });
    }

    ok(!errores.length, 'Sin errores en la consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
  } catch (e) { ok(false, 'Error: ' + (e.stack || e)); }
  srv.kill();
  try { fs.rmSync(datos, { recursive: true, force: true }); } catch (_) { /* Windows */ }
  log(fallos ? `\n✘ ${fallos} prueba(s) fallaron` : '\n✔ Todo bien');
  app.exit(fallos ? 1 : 0);
});
