// PK-PENTECOSTAL · Prueba en el panel REAL de las funciones nuevas (npm run probar-extras)
// Abre el panel y la ventana del proyector (Electron) y usa los botones como una persona: presentación PDF,
// título del Salmo, fondo por sección, música, karaoke, ruleta, chat y notas. Guarda capturas de pantalla
// en la carpeta que se le pase (o en la temporal). Usa datos temporales: no toca BSPK.
'use strict';
const { app, BrowserWindow } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const CAPTURAS = process.argv.find((a) => a.startsWith('--capturas='))?.slice(11) || fs.mkdtempSync(path.join(os.tmpdir(), 'pk-capturas-'));
let fallos = 0;
const log = (t) => fs.writeSync(1, t + '\n');
const ok = (c, t) => { log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) fallos++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pk-ext-ud-')));

// Pista de prueba: tono suave de N segundos (WAV)
function tonoWav(seg, f = 440) {
  const sr = 22050, n = seg * sr, b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(2 * Math.PI * f * i / sr) * 9000), 44 + i * 2);
  return b;
}

app.whenReady().then(async () => {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'pk ext '));
  const srv = spawn('node', [path.join(RAIZ, 'PK-PENTECOSTAL', 'server.js')], { env: { ...process.env, PK_DATA_ROOT: datos, PORT_WEB: '0', PORT: '8971', PORT_PROYECTOR: '8972', ELECTRON_RUN_AS_NODE: '' }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  let m = null; srv.on('message', (x) => { if (!m) m = x; });
  let srvOut = ''; srv.stdout.on('data', (d) => (srvOut += d)); srv.stderr.on('data', (d) => (srvOut += d));
  for (let t = 0; !m && t < 150; t++) await sleep(100);
  const P = m.puerto, U = `http://127.0.0.1:${P}`;
  const estado = () => fetch(U + '/api/estado').then((r) => r.json());
  const esperar = async (fn, ms = 15000) => { for (let t = 0; t < ms / 150; t++) { let r; try { r = await fn(); } catch (_) { r = null; } if (r) return r; await sleep(150); } return null; };
  const errores = [];
  const ventana = (url, w = 1600, h = 900) => {
    // Dibujo fuera de pantalla: Chromium pinta igual aunque el monitor esté apagado o bloqueado
    const win = new BrowserWindow({ show: false, width: w, height: h, useContentSize: true, webPreferences: { offscreen: true, contextIsolation: true, sandbox: true, backgroundThrottling: false } });
    win.webContents.on('console-message', (e) => { if (e.level === 'error') errores.push(url + ' → ' + e.message); });
    const js = (c) => win.webContents.executeJavaScript(c).catch((e) => ({ error: String(e) }));
    return { win, js, cargar: () => win.loadURL(url) };
  };
  // La captura es solo para revisar a ojo: si la pantalla del equipo no está disponible (bloqueada, apagada) se salta
  const foto = async (v, nombre) => { try { const img = await v.win.webContents.capturePage(); fs.writeFileSync(path.join(CAPTURAS, nombre + '.png'), img.toPNG()); } catch (e) { log('    (sin captura ' + nombre + ': ' + e.message + ')'); } };
  // Soltar un archivo (bytes en base64) sobre un elemento, como si se arrastrara desde el Explorador
  const soltar = (v, sel, nombre, tipo, buf) => v.js(`(() => {
    const bin = atob(${JSON.stringify(buf.toString('base64'))}); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const dt = new DataTransfer(); dt.items.add(new File([u], ${JSON.stringify(nombre)}, { type: ${JSON.stringify(tipo)} }));
    document.querySelector(${JSON.stringify(sel)}).dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
    return true; })()`);
  const clic = (v, sel) => v.js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
  const tecla = (v, key) => v.js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true, cancelable: true })), true`);

  try {
    const panel = ventana(U + '/?quedarse=1');
    await panel.cargar();
    const proy = ventana(`http://127.0.0.1:${m.proyector || P + 1}/proyector`, 1920, 1080);
    await proy.cargar();
    await esperar(() => panel.js(`!!document.querySelector('#bibVersion option') && !!window.PKX`));
    await sleep(800);

    // ---------- Pestañas nuevas
    for (const tab of ['presentaciones', 'musica', 'ruleta']) {
      await clic(panel, `[data-tab="${tab}"]`);
      ok(await panel.js(`!document.querySelector('[data-pane="${tab}"]').classList.contains('hidden')`) === true, `Pestaña ${tab} se abre`);
    }

    // ---------- Título del Salmo + fondo por sección
    await fetch(U + '/api/estilo', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fondosSeccion: { on: true, biblia: { tipo: 'color', valor: '#123456' } } }) });
    await clic(panel, '[data-tab="biblia"]');
    await panel.js(`(() => { const i = document.querySelector('#refInput'); i.value = 'sal 23:1'; document.querySelector('#refForm').requestSubmit(); return true; })()`);
    const vSal = await esperar(async () => { const s = await estado(); return s.vivo && s.vivo.encabezado ? s.vivo : null; });
    ok(vSal && vSal.encabezado === 'Salmo de David.' && /Salmos 23:1/.test(vSal.ref), 'Salmo 23:1 sale con su título «Salmo de David.»');
    ok(await panel.js(`document.querySelector('#items .salmo-titulo')?.textContent`) === 'Salmo de David.', 'El panel muestra el título encima de los versículos');
    const enc = await esperar(() => proy.js(`document.querySelector('#stage .slide:last-child .encab')?.textContent || null`));
    ok(enc === 'Salmo de David.', 'El proyector muestra el título del Salmo');
    const bgB = await esperar(() => proy.js(`(() => { const c = [...document.querySelectorAll('#bg .capa')].pop(); return c && c.style.background.includes('18, 52, 86') ? c.style.background : null; })()`));
    ok(!!bgB, 'Fondo por sección: el versículo usa el fondo de la Biblia');
    await foto(proy, '01-proyector-salmo');
    await panel.js(`(() => { const i = document.querySelector('#refInput'); i.value = 'sal 23:2'; document.querySelector('#refForm').requestSubmit(); return true; })()`);
    const v2 = await esperar(async () => { const s = await estado(); return s.vivo && /23:2/.test(s.vivo.ref) ? s.vivo : null; });
    ok(v2 && !v2.encabezado, 'El versículo 2 ya no lleva el título');

    // ---------- Notas guardadas
    await clic(panel, '[data-tab="texto"]');
    const nNotas = await esperar(() => panel.js(`document.querySelectorAll('#txtGuardados .list-item').length || null`));
    ok(nNotas >= 4, 'Notas de fábrica en la lista → ' + nNotas);
    await panel.js(`[...document.querySelectorAll('#txtGuardados .list-item')].find((x) => /Orden del culto/.test(x.textContent))?.click()`);
    ok(await esperar(() => panel.js(`document.querySelectorAll('#items .slide').length >= 1 ? document.querySelector('#cTitulo').textContent : null`)) === 'Orden del culto', 'Abrir una nota la carga como diapositivas');
    await clic(panel, '#items .slide');
    const bgT = await esperar(() => proy.js(`(() => { const c = [...document.querySelectorAll('#bg .capa')].pop(); return c && !c.style.background.includes('18, 52, 86') ? true : null; })()`));
    ok(!!bgT, 'Fondo por sección: el texto usa el fondo general');
    await foto(panel, '02-panel-notas');

    // ---------- Presentación PDF (3 páginas hechas aquí mismo)
    const hoja = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
    await hoja.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent('<style>@page{size:1280px 720px;margin:0}body{margin:0;font:90px sans-serif}div{height:720px;display:flex;align-items:center;justify-content:center;page-break-after:always}</style><div style="background:#1e88e5;color:#fff">Diapositiva 1</div><div style="background:#43a047;color:#fff">Diapositiva 2</div><div style="background:#e53935;color:#fff">Diapositiva 3</div>'));
    const pdf = await hoja.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true });
    hoja.destroy();
    await clic(panel, '[data-tab="presentaciones"]');
    await soltar(panel, '#presLista', 'Informe misionero.pdf', 'application/pdf', pdf);
    const pres = await esperar(async () => { const l = await fetch(U + '/api/presentaciones').then((r) => r.json()); return l[0] && l[0].diapositivas.length === 3 ? l[0] : null; }, 40000);
    ok(!!pres, 'PDF de 3 páginas → presentación de 3 diapositivas');
    const nSl = await esperar(() => panel.js(`document.querySelectorAll('#items .slide.img').length || null`));
    ok(nSl === 3, 'Las 3 diapositivas se ven en el centro');
    await foto(panel, '03-panel-presentacion');
    await panel.js(`document.querySelectorAll('#items .slide.img')[1].click(), true`);
    const vP = await esperar(async () => { const s = await estado(); return s.vivo && s.vivo.imagen ? s.vivo : null; });
    ok(vP && vP.imagen === pres.diapositivas[1], 'Clic en la diapositiva 2 la proyecta');
    const imgOk = await esperar(() => proy.js(`(() => { const i = document.querySelector('#stage .slide.pres:last-child img'); return i && i.complete && i.naturalWidth > 1000 ? i.naturalWidth : null; })()`));
    ok(imgOk > 1000, 'El proyector muestra la diapositiva a pantalla completa (' + imgOk + ' px)');
    await tecla(panel, 'ArrowDown');
    ok(!!(await esperar(async () => { const s = await estado(); return s.vivo && s.vivo.imagen === pres.diapositivas[2]; })), 'Flecha ↓ pasa a la diapositiva 3');
    await foto(proy, '04-proyector-diapositiva');

    // ---------- Música
    await clic(panel, '[data-tab="musica"]');
    await soltar(panel, '#musLista', 'Alabanza suave.wav', 'audio/wav', tonoWav(3, 330));
    await soltar(panel, '#musLista', 'Pista karaoke.wav', 'audio/wav', tonoWav(9, 440));
    ok(await esperar(() => panel.js(`document.querySelectorAll('#musLista .mus-item').length === 2 || null`)), 'Dos pistas en la lista de música');
    await panel.js(`[...document.querySelectorAll('#musLista .mus-item')].find((x) => /Alabanza/.test(x.textContent)).click(), true`);
    const m1 = await esperar(async () => { const s = await estado(); return s.musica && s.musica.duracion ? s.musica : null; });
    ok(m1 && m1.nombre === 'Alabanza suave.wav' && Math.abs(m1.duracion - 3) < 0.2, 'El proyector reproduce la música y avisa su duración (' + (m1 && m1.duracion) + ' s)');
    ok(await panel.js(`!document.querySelector('#musPlayer').classList.contains('hidden') && /Alabanza/.test(document.querySelector('#musNombre').textContent)`) === true, 'El panel muestra lo que suena');
    await foto(panel, '05-panel-musica');
    const m2 = await esperar(async () => { const s = await estado(); return s.musica && s.musica.id !== m1.id ? s.musica : null; }, 9000);
    ok(m2 && m2.nombre === 'Pista karaoke.wav', 'Al terminar, el proyector pasa sola a la siguiente canción');
    await clic(panel, '#musQuitar');
    ok(!!(await esperar(async () => (await estado()).musica === null)), 'Parar la música');

    // ---------- Karaoke: marcar tiempos y cantar
    await clic(panel, '[data-tab="canciones"]');
    await esperar(() => panel.js(`document.querySelectorAll('#listaCanciones .list-item[data-k]').length > 5 || null`), 20000);
    await panel.js(`(() => { const it = [...document.querySelectorAll('#listaCanciones .list-item[data-k]')].find((x) => x.dataset.k.startsWith('Corario')) || document.querySelector('#listaCanciones .list-item[data-k]'); it.click(); return true; })()`);
    const nCan = await esperar(() => panel.js(`document.querySelectorAll('#items .slide').length >= 2 ? document.querySelectorAll('#items .slide').length : null`));
    ok(nCan >= 2, 'Canción abierta (' + nCan + ' diapositivas)');
    await clic(panel, '[data-act="karaoke"]');
    ok(await esperar(() => panel.js(`!document.querySelector('#karaBar').classList.contains('hidden') || null`)), 'Se abre la barra del karaoke');
    await panel.js(`(() => { const s = document.querySelector('#karPista'); s.value = [...s.options].find((o) => /karaoke/i.test(o.textContent)).value; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await sleep(300);
    await clic(panel, '#karMarcar');
    await esperar(async () => { const s = await estado(); return s.musica && s.musica.karaoke && s.musica.estado === 'play'; });
    const marcas = Math.min(3, nCan);
    for (let i = 0; i < marcas; i++) { await sleep(i === 0 ? 400 : 1400); await tecla(panel, ' '); }
    const vK = await esperar(async () => { const s = await estado(); return s.vivo && s.vivo.tipo === 'cancion' ? s.vivo : null; });
    ok(!!vK, 'Espacio proyecta cada diapositiva mientras suena la pista');
    await foto(panel, '06-panel-karaoke-marcando');
    await clic(panel, '#karFin');
    const kd = await esperar(async () => { const k = await panel.js(`fetch('/api/karaoke?k=' + encodeURIComponent(window.PK.cancion().libro + '|' + window.PK.cancion().id)).then((r) => r.json())`); return k.tiempos && k.tiempos.length === marcas ? k : null; });
    ok(kd && kd.tiempos[1] > kd.tiempos[0], 'Tiempos guardados → ' + (kd && kd.tiempos.join(', ')));
    await panel.js(`window.PK.limpiar(), true`);
    await sleep(500);
    await clic(panel, '#karCantar');
    const kAuto = await esperar(async () => { const s = await estado(); return s.vivo && s.vivo.kara && s.vivo.kara.a > s.vivo.kara.de ? s.vivo : null; }, 8000);
    ok(!!kAuto, 'Cantar: la letra se proyecta sola con su barra de avance');
    const cambio = await esperar(async () => { const s = await estado(); return s.vivo && s.vivo.kara && s.vivo.kara.de > 0 ? s.vivo.kara : null; }, 8000);
    ok(!!cambio, 'Cantar: pasa sola a la siguiente diapositiva al ritmo de la pista');
    const barra = await esperar(() => proy.js(`document.querySelector('#kbar').classList.contains('on') ? parseFloat(document.querySelector('#kbar i').style.width) : null`));
    ok(barra != null, 'El proyector muestra la barra del karaoke (' + barra + ' %)');
    await foto(proy, '07-proyector-karaoke');
    await clic(panel, '#karParar');
    ok(!!(await esperar(async () => (await estado()).musica === null)), 'Detener el karaoke para la pista');

    // ---------- Ruleta
    await clic(panel, '[data-tab="ruleta"]');
    await panel.js(`(() => { document.querySelector('#rulTitulo').value = '¡Sorteo de jóvenes!'; document.querySelector('#rulItems').value = 'María\\nJosé\\nPedro\\nAna\\nLucía\\nSamuel'; return true; })()`);
    await clic(panel, '#rulMostrar');
    ok(!!(await esperar(() => proy.js(`document.querySelector('#ruleta').classList.contains('on') || null`))), 'La ruleta aparece en el proyector');
    await clic(panel, '#rulGirar');
    const giro = await esperar(async () => { const s = await estado(); return s.ruleta.giro; });
    await sleep(1500);
    await foto(proy, '08-proyector-ruleta-girando');
    await sleep(giro.inicio + giro.dur - Date.now() + 900);
    const ganador = await proy.js(`document.querySelector('#ruleta .r-ganador.on b')?.textContent || null`);
    const esperado = (await estado()).ruleta.ganadores.slice(-1)[0].texto;
    ok(ganador === esperado, `La rueda se detiene en el ganador que eligió el programa (${ganador})`);
    // La flecha (arriba) apunta a la casilla del ganador: color del píxel bajo la flecha = color de esa casilla
    const casilla = await proy.js(`(() => { const cv = document.querySelector('#ruleta .r-rueda canvas'); const px = cv.getContext('2d').getImageData(600, 60, 1, 1).data; return [px[0], px[1], px[2]]; })()`);
    const COLR = ['#f5b301', '#1e88e5', '#e53935', '#43a047', '#8e24aa', '#fb8c00'];
    const c = COLR[giro.i % COLR.length].match(/\w\w/g).map((h) => parseInt(h, 16));
    ok(casilla && casilla.every((v, i) => Math.abs(v - c[i]) < 30), `La flecha apunta a la casilla del ganador (color ${casilla} ≈ ${c})`);
    ok(await esperar(() => panel.js(`document.querySelector('#rulGanadores .list-item')?.textContent.includes(${JSON.stringify(esperado)}) || null`)), 'El panel anota al ganador');
    await foto(proy, '09-proyector-ruleta-ganador');
    await foto(panel, '10-panel-ruleta');
    await clic(panel, '#rulOcultar');
    ok(!!(await esperar(() => proy.js(`!document.querySelector('#ruleta').classList.contains('on') || null`))), 'Quitar la ruleta');

    // ---------- Chat
    await clic(panel, '#btnChat');
    await panel.js(`(() => { document.querySelector('#chatNombre').value = 'Sebas'; document.querySelector('#chatTxt').value = 'Prueba del chat'; document.querySelector('#chatForm').requestSubmit(); return true; })()`);
    ok(!!(await esperar(() => panel.js(`document.querySelector('#chatMsgs .chat-msg.mio')?.textContent.includes('Prueba del chat') || null`))), 'Enviar un mensaje: aparece en el chat');
    await clic(panel, '#chatCerrar');
    await panel.js(`fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ de: 'Pastor', texto: 'Pon el Salmo 91' }) }), true`);
    ok(!!(await esperar(() => panel.js(`(() => { const b = document.querySelector('#chatBadge'); return !b.classList.contains('hidden') && b.textContent === '1' || null; })()`))), 'Mensaje de otro con el chat cerrado: aparece el aviso (1)');
    await clic(panel, '#btnChat');
    await sleep(300);
    await foto(panel, '11-panel-chat');
    ok(await panel.js(`document.querySelector('#chatBadge').classList.contains('hidden')`) === true, 'Al abrir el chat se quita el aviso');

    // ---------- Fondos por sección (panel)
    await clic(panel, '#chatCerrar');
    await clic(panel, '[data-tab="fondos"]');
    await panel.js(`document.querySelector('#secFondos').open = true, true`);
    await sleep(400);
    await foto(panel, '12-panel-fondos-seccion');
    ok(await panel.js(`document.querySelector('#secOn').checked`) === true, 'El panel muestra «Fondo distinto para cada sección» encendido');

    ok(!errores.length, 'Sin errores en la consola' + (errores.length ? ':\n    ' + errores.slice(0, 8).join('\n    ') : ''));
  } catch (e) { ok(false, 'Error en la prueba: ' + (e.stack || e)); }
  if (/Error inesperado|Promesa rechazada/.test(srvOut)) { ok(false, 'Errores del servidor:\n' + srvOut.slice(-1500)); }
  srv.kill();
  log(`\nCapturas: ${CAPTURAS}`);
  log(fallos ? `✘ ${fallos} prueba(s) fallaron` : '✔ Todas las pruebas del panel pasaron');
  app.exit(fallos ? 1 : 0);
});
