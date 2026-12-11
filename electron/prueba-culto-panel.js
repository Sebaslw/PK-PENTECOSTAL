// PK-PENTECOSTAL · Prueba del panel real (npm run probar-culto): 📋 orden del culto, ⭐ favoritos, 🚨 aviso, 🎤 escenario
// Abre el panel en Electron (dibujo fuera de pantalla) con datos temporales y hace lo que haría el operador.
// Guarda capturas en PK_CAPTURAS (o en una carpeta temporal).
'use strict';
const { app, BrowserWindow } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const CAPTURAS = process.env.PK_CAPTURAS || fs.mkdtempSync(path.join(os.tmpdir(), 'pk-capturas-culto-'));
let fallos = 0, total = 0;
const ok = (c, t) => { total++; console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) fallos++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pk-culto-ud-')));
app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'pk culto panel '));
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
  const vigilar = (w) => w.webContents.on('console-message', (e, nivel, msg, linea, fuente) => { if (nivel >= 3) errores.push(`${msg} (${fuente}:${linea})`); });
  vigilar(win);
  const js = (c, w = win) => w.webContents.executeJavaScript(c).catch((e) => ({ error: String(e) }));
  const esperar = async (fn, ms = 10000) => { for (let t = 0; t < ms / 120; t++) { const r = await fn(); if (r && !r.error) return r; await sleep(120); } return null; };
  const foto = async (nombre, w = win) => { try { const img = await w.webContents.capturePage(); fs.writeFileSync(path.join(CAPTURAS, nombre + '.png'), img.toPNG()); } catch (_) { /* sin captura */ } };
  const clic = (sel, w = win) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`, w);
  const valor = (sel, v, w = win) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`, w);
  const texto = (sel, w = win) => js(`(document.querySelector(${JSON.stringify(sel)}) || {}).textContent || ''`, w);

  try {
    // Una canción propia para el orden
    const LIBRO = 'Mi Cancionero';
    const can = await api('/api/cancionero/' + encodeURIComponent(LIBRO), { method: 'POST', body: { ti: 'Santo, santo, santo', le: 'Santo, santo, santo\nSeñor omnipotente\n\nSiempre el labio mío\nloores te dará' } });
    const cid = can.cancion && can.cancion.id;
    ok(cid != null, 'Canción de prueba creada (' + cid + ')');

    await win.loadURL(BASE + '/?quedarse=1');
    await esperar(() => js(`document.querySelectorAll('#bibVersion option').length > 0 && /versículos/.test(document.querySelector('#cSub').textContent)`));
    await sleep(800);

    // ================================================================ 📋 Orden del culto
    console.log('\n📋 Pestaña Culto');
    ok(await clic('#tabs [data-tab="culto"]'), 'La pestaña 📋 Culto existe');
    ok(/Arme aquí el culto/.test(await texto('#cuLista')), 'Vacía: explica cómo armar el culto');
    ok(await js(`document.querySelector('#cuSig').disabled && document.querySelector('#cuAnt').disabled`), '◀ y Siguiente ▶ desactivados sin elementos');
    // Juan 3:16-18 seleccionado (sin proyectar)
    await js(`PK.abrirVersiculo(43, 3, 16, false, 18); 1`);
    await sleep(300);
    ok(await js(`!document.querySelector('#btnFav').classList.contains('hidden') && !document.querySelector('#btnAlCulto').classList.contains('hidden')`), 'Con un pasaje abierto aparecen ⭐ y 📋＋ junto al título');
    await clic('#cuAdd');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#cuLista .cu-it').length === 1`))), '＋ Añadir lo abierto → 1 elemento');
    ok(/Juan 3:16-18/.test(await texto('#cuLista')), 'El elemento dice «Juan 3:16-18» con la versión');
    // Canción
    await js(`PK.recargarCanciones(); 1`); await sleep(800);
    await js(`(async () => { const l = await (await fetch('/api/cancionero/' + encodeURIComponent(${JSON.stringify(LIBRO)}))).json(); const s = l.find((x) => String(x.id) === ${JSON.stringify(String(cid))}); PK.abrirCancion({ ...s, libro: ${JSON.stringify(LIBRO)} }); return 1; })()`);
    await sleep(400);
    await clic('#btnAlCulto');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#cuLista .cu-it').length === 2`))), '📋＋ junto al título añade la canción');
    // Texto rápido
    await clic('#cuTxt');
    await valor('#cuTxtTi', 'Bienvenida'); await valor('#cuTxtCu', 'Bienvenidos a la casa de Dios\n\nHoy predica el pastor');
    await js(`document.querySelector('#cuTxtForm').requestSubmit(); 1`);
    ok(!!(await esperar(() => js(`document.querySelectorAll('#cuLista .cu-it').length === 3`))), '＋ Texto añade un anuncio');
    // Subir el texto al primer lugar
    await clic('#cuLista .cu-it[data-i="2"] [data-a="sube"]'); await sleep(400);
    await clic('#cuLista .cu-it[data-i="1"] [data-a="sube"]');
    ok(!!(await esperar(() => js(`/Bienvenida/.test(document.querySelector('#cuLista .cu-it[data-i="0"]').textContent)`))), '↑ sube la Bienvenida al primer lugar');
    await valor('#cuNombre', 'Culto dominical'); await sleep(900);
    let o = await api('/api/orden');
    ok(o.items.map((x) => x.tipo).join(',') === 'texto,biblia,cancion' && o.nombre === 'Culto dominical', 'El servidor guardó: texto, pasaje, canción y el nombre');
    await foto('1-orden-del-culto');

    // Recorrer el culto (desde la pestaña Culto, como en el culto real)
    await clic('#tabs [data-tab="culto"]');
    await clic('#cuSig');
    ok(!!(await esperar(() => js(`/Bienvenida/.test(document.querySelector('#cTitulo').textContent) && document.querySelector('#cuLista .cu-it.ahora')?.dataset.i === '0'`))), 'Siguiente ▶ abre la Bienvenida y la marca «ahora»');
    await clic('#cuSig');
    ok(!!(await esperar(() => js(`/Juan 3/.test(document.querySelector('#cTitulo').textContent) && document.querySelectorAll('#items .verse.sel').length === 3`))), 'Siguiente ▶ abre Juan 3 con los versículos 16-18 seleccionados');
    ok(await js(`!document.querySelector('[data-pane="culto"]').classList.contains('hidden')`), 'Recorriendo el orden, la pestaña Culto sigue a la vista');
    await js(`(() => { const v = document.querySelector('#items .verse.sel'); if (v) v.click(); return 1; })()`); await sleep(900);
    await foto('1b-panel-culto');
    await api('/api/vivo', { method: 'POST', body: { vivo: null } }); await sleep(300);
    // Ctrl+↓ → canción
    await js(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', ctrlKey: true, bubbles: true, cancelable: true })); 1`);
    ok(!!(await esperar(() => js(`/Santo, santo, santo/.test(document.querySelector('#cTitulo').textContent)`))), 'Ctrl+↓ pasa a la canción');
    let st = await estado();
    ok(st.orden.actual === 2 && !st.vivo, 'Abrir no pone nada al aire (el operador decide)');
    ok(await js(`document.querySelector('#cuSig').disabled`), 'En el último elemento, Siguiente ▶ se desactiva');
    // ▶ de la fila = al aire
    await clic('#cuLista .cu-it[data-i="1"] [data-a="aire"]');
    ok(!!(await esperar(async () => { const s = await estado(); return s.vivo && /Juan 3:16-18/.test(s.vivo.titulo) ? s : null; })), '▶ en la fila pone Juan 3:16-18 al aire');
    st = await estado();
    ok(st.vivo.pos && st.vivo.pos.i === 18 && st.vivo.pos.total >= 36 && st.vivo.sig && /^19 /.test(st.vivo.sig), 'Lleva «versículo 18 de N» y lo que sigue (el 19) para el escenario');

    // ================================================================ ⭐ Favoritos
    console.log('\n⭐ Favoritos');
    ok(await js(`document.querySelector('#favBar').classList.contains('hidden')`), 'Sin favoritos la barra no se ve');
    await clic('#btnFav');
    ok(!!(await esperar(() => js(`!document.querySelector('#favBar').classList.contains('hidden') && document.querySelectorAll('#favBar .fav-chip').length === 1 && document.querySelector('#btnFav').classList.contains('on')`))), '⭐ guarda Juan 3:16-18 y aparece la barra');
    await js(`PK.abrirVersiculo(19, 23, null, false); 1`); await sleep(300);
    ok(await js(`!document.querySelector('#btnFav').classList.contains('on')`), 'Otro pasaje: la estrella vuelve a estar vacía');
    await clic('#favBar .fav-chip');
    ok(!!(await esperar(() => js(`/Juan 3/.test(document.querySelector('#cTitulo').textContent) && document.querySelector('#btnFav').classList.contains('on')`))), 'Clic en el favorito abre Juan 3:16-18');
    await foto('2-favoritos');
    await clic('#btnFav');
    ok(!!(await esperar(() => js(`document.querySelector('#favBar').classList.contains('hidden')`))), '⭐ otra vez lo quita');

    // ================================================================ 🚨 Aviso
    console.log('\n🚨 Aviso');
    const salida = ventana(1280, 720); vigilar(salida);
    await salida.loadURL(BASE + '/proyector');
    const obsW = ventana(1280, 720); vigilar(obsW);
    await obsW.loadURL(BASE + '/obs');
    await sleep(1200);
    await clic('#btnAlerta');
    ok(await js(`!!document.querySelector('#dlgAviso[open]')`), 'El botón 🚨 Aviso abre la ventana');
    await clic('#avChips [data-av]');
    await clic('#avMostrar');
    ok(/___/.test(await js(`document.querySelector('#avTxt').value`)) && !(await estado()).alerta, 'Con «___» sin llenar no sale (pide completarlo)');
    await valor('#avTxt', 'Se solicita al dueño del vehículo de placa XYZ789 acercarse a la entrada principal del templo porque está bloqueando la salida');
    await valor('#avSeg', '0'); await js(`document.querySelector('#avObs').checked = false; 1`);
    await clic('#avMostrar');
    ok(!!(await esperar(async () => (await estado()).alerta)), 'Mostrar aviso → al aire');
    ok(!!(await esperar(() => js(`document.querySelector('#alerta').classList.contains('si')`, salida))), 'El proyector muestra la franja del aviso');
    ok(!!(await esperar(() => js(`document.querySelector('#alerta').classList.contains('corre')`, salida))), 'Texto largo: corre de derecha a izquierda');
    ok(await js(`!document.querySelector('#alerta').classList.contains('si')`, obsW), 'Sin «También en OBS» no sale en la transmisión');
    ok(!!(await esperar(() => js(`document.querySelector('#stage').textContent.length > 0`, salida))), 'Lo proyectado sigue debajo');
    ok(await js(`document.querySelector('#btnAlerta').classList.contains('on') && !document.querySelector('#alertaDot').classList.contains('hidden')`), 'El botón Aviso queda encendido mientras hay aviso');
    await foto('3-aviso-ventana');
    // Para la foto, se detiene el texto que corre con el comienzo del aviso a la vista
    await js(`(() => { const t = document.querySelector('#alerta .al-txt'), W = document.querySelector('#alerta').clientWidth, T = t.scrollWidth - W;
      const d = parseFloat(getComputedStyle(t).animationDuration) || 14; t.style.animationDelay = (-d * (W - 160) / (W + T)) + 's'; t.style.animationPlayState = 'paused'; })()`, salida);
    await sleep(700); await foto('4-aviso-proyector', salida);
    await clic('#avQuitar');
    ok(!!(await esperar(() => js(`!document.querySelector('#alerta').classList.contains('si')`, salida))), 'Quitar aviso → se va del proyector');
    // Aviso corto, en OBS, arriba
    await valor('#avTxt', 'Favor silenciar los celulares'); await valor('#avPos', 'arriba'); await valor('#avSeg', '15'); await js(`document.querySelector('#avObs').checked = true; 1`);
    await clic('#avMostrar');
    ok(!!(await esperar(() => js(`(() => { const a = document.querySelector('#alerta'); return a.classList.contains('si') && a.classList.contains('arriba') && !a.classList.contains('corre'); })()`, obsW))), 'Con «También en OBS»: sale en OBS, arriba y quieto (cabe)');
    await api('/api/alerta', { method: 'POST', body: { quitar: true } });

    // ================================================================ 🎤 Escenario
    console.log('\n🎤 Vista de escenario');
    await clic('#esChips [data-es]');
    ok(!!(await esperar(async () => { const s = await estado(); return s.escenario && s.escenario.texto === 'Quedan 5 minutos' ? 1 : null; })), 'Mensaje rápido «Quedan 5 minutos» enviado');
    await clic('#avCerrar');
    const esc = ventana(1280, 720); vigilar(esc);
    await esc.loadURL(BASE + '/escenario');
    ok(!!(await esperar(() => js(`/Juan 3/.test(document.querySelector('#ref').textContent)`, esc))), 'El escenario muestra la referencia al aire');
    ok(/^18 de \d+$/.test(await texto('#pos', esc)), 'Muestra «18 de 36» (versículo 18 del capítulo)');
    ok(/^19/.test((await texto('#sig', esc)).trim()), 'Muestra lo que sigue (versículo 19)');
    ok((await texto('#mensaje', esc)) === 'Quedan 5 minutos' && await js(`document.querySelector('#mensaje').classList.contains('si')`, esc), 'Muestra el mensaje privado en amarillo');
    ok(/Ahora:.*Juan 3/.test(await texto('#orden', esc)) && /Después:.*Santo, santo, santo/.test(await texto('#orden', esc)), 'Muestra «Ahora» y «Después» del orden del culto');
    ok(/\d/.test(await texto('#reloj', esc)), 'Muestra el reloj');
    const tam = await js(`parseFloat(document.querySelector('#txt').style.fontSize)`, esc);
    ok(tam > 30, 'Letra grande ajustada a la pantalla (' + Math.round(tam) + ' px)');
    await sleep(600); await foto('5-escenario', esc);
    // El mensaje no sale en el proyector
    ok(!/Quedan 5 minutos/.test(await js(`document.body.textContent`, salida)), 'El mensaje del escenario NO sale en el proyector');
    await clic('#bMayus', esc);
    ok(await js(`document.body.classList.contains('mayus')`, esc), 'ABC: todo en mayúsculas (se recuerda en ese equipo)');
    // Proyectar una canción desde el panel: el escenario sigue
    await clic('#cuLista .cu-it[data-i="2"] [data-a="aire"]');
    ok(!!(await esperar(() => js(`/Santo, santo/.test(document.querySelector('#txt').textContent) && /Siempre el labio/.test(document.querySelector('#sig').textContent)`, esc))), 'Canción al aire: el escenario muestra la estrofa y el comienzo de la siguiente');
    await api('/api/escenario', { method: 'POST', body: { texto: '' } });
    ok(!!(await esperar(() => js(`!document.querySelector('#mensaje').classList.contains('si')`, esc))), 'Quitar el mensaje lo borra del escenario');
    // QR del escenario
    await clic('#tabs [data-tab="culto"]');
    await clic('#cuEsc');
    ok(!!(await esperar(() => js(`!!document.querySelector('#dlgEscenario[open] #esQr svg') && /192\\.168\\.1\\.50:\\d+\\/escenario/.test(document.querySelector('#esUrl').textContent)`))), 'Vista de escenario → código QR con la dirección para la tableta');
    await foto('6-escenario-qr');
    await clic('#esCerrar');

    // ================================================================ Inglés
    console.log('\n🌐 English');
    await api('/api/idioma', { method: 'POST', body: { idioma: 'en-US' } });
    ok(!!(await esperar(() => js(`/Service/.test(document.querySelector('#tabs [data-tab="culto"]').textContent) && /Next/.test(document.querySelector('#cuSig').textContent)`))), 'Panel en inglés: «Service», «Next ▶»');
    ok(!!(await esperar(() => js(`/ON AIR/.test(document.querySelector('#estado').textContent) && /of/.test(document.querySelector('#pos').textContent)`, esc))), 'Escenario en inglés: «ON AIR», «3 of 8»');
    await api('/api/idioma', { method: 'POST', body: { idioma: 'es' } });

    // ================================================================ Celular (pantalla pequeña)
    console.log('\n📱 Celular');
    const cel = ventana(390, 844); vigilar(cel);
    await cel.loadURL(BASE + '/?quedarse=1');
    await esperar(() => js(`document.querySelectorAll('#bibVersion option').length > 0`, cel));
    await js(`document.querySelector('#bienvenida')?.remove(); 1`, cel); // la bienvenida se quita sola; aquí no se espera
    await clic('#tabs [data-tab="culto"]', cel);
    ok(!!(await esperar(() => js(`document.querySelectorAll('#cuLista .cu-it').length === 3`, cel))), 'En el celular se ve el mismo orden del culto');
    await sleep(500); await foto('7-celular-culto', cel);

    const propios = errores.filter((e) => !/favicon|ERR_|net::|Failed to load resource/.test(e));
    ok(propios.length === 0, 'Sin errores de JavaScript' + (propios.length ? ':\n     ' + propios.slice(0, 5).join('\n     ') : ''));
  } catch (e) {
    ok(false, 'Error inesperado: ' + (e.stack || e));
  }
  console.log(`\n${fallos ? '❌' : '✅'} ${total - fallos}/${total} pruebas correctas · capturas en ${CAPTURAS}`);
  try { srv.send({ tipo: 'apagar' }); } catch (_) { srv.kill(); }
  await sleep(600);
  app.exit(fallos ? 1 : 0);
});
