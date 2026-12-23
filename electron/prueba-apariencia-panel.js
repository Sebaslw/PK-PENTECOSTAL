// PK-PENTECOSTAL · Prueba de la apariencia del panel (npm run probar-apariencia): Azul PK, Oscuro, Claro y Automático.
// Abre el panel en Electron (dibujo fuera de pantalla), cambia la apariencia con el menú como lo haría el operador
// y guarda capturas de varias pestañas en cada una en PK_CAPTURAS (o en una carpeta temporal).
'use strict';
const { app, BrowserWindow, nativeTheme } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const CAPTURAS = process.env.PK_CAPTURAS || fs.mkdtempSync(path.join(os.tmpdir(), 'pk-capturas-apariencia-'));
let fallos = 0, total = 0;
const ok = (c, t) => { total++; console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) fallos++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pk-apariencia-ud-')));
app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'pk apariencia panel '));
  const srv = spawn(process.env.PK_NODE || 'node', [path.join(RAIZ, 'PK-PENTECOSTAL', 'server.js')], { env: { ...process.env, PK_DATA_ROOT: datos, PORT_WEB: '0', PORT: String(19900 + Math.floor(Math.random() * 90)), PK_TEST_IPS: '192.168.1.50', ELECTRON_RUN_AS_NODE: '' }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  let salidaSrv = ''; srv.stdout.on('data', (d) => (salidaSrv += d)); srv.stderr.on('data', (d) => (salidaSrv += d));
  let m = null; srv.on('message', (x) => { if (!m) m = x; });
  for (let t = 0; !m && t < 300; t++) await sleep(100);
  if (!m) { console.log('El servidor no arrancó\n' + salidaSrv); app.exit(1); return; }
  const BASE = `http://127.0.0.1:${m.puerto}`;

  const win = new BrowserWindow({ show: false, width: 1500, height: 950, webPreferences: { offscreen: true, backgroundThrottling: false } });
  const errores = [];
  win.webContents.on('console-message', (e, nivel, msg, linea, fuente) => { if (nivel >= 3) errores.push(`${msg} (${fuente}:${linea})`); });
  const js = (c) => win.webContents.executeJavaScript(c).catch((e) => ({ error: String(e) }));
  const esperar = async (fn, ms = 10000) => { for (let t = 0; t < ms / 120; t++) { const r = await fn(); if (r && !r.error) return r; await sleep(120); } return null; };
  const foto = async (nombre) => { try { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(CAPTURAS, nombre + '.png'), img.toPNG()); } catch (_) { /* sin captura */ } };
  const clic = (sel) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`);
  const fondo = () => js(`getComputedStyle(document.body).backgroundColor`);
  const attr = () => js(`document.documentElement.getAttribute('data-apariencia') || 'azul'`);
  const cargar = async () => {
    await win.loadURL(BASE + '/?quedarse=1');
    await esperar(() => js(`document.querySelectorAll('#bibVersion option').length > 0 && !!document.getElementById('btnApariencia')`));
    await js(`document.getElementById('bienvenida')?.remove(); 1`);
    await sleep(700);
  };

  try {
    nativeTheme.themeSource = 'dark';
    await cargar();
    console.log('\n🎨 Apariencia del panel');
    ok(await attr() === 'azul', 'Por defecto queda Azul PK (no cambia nada para quien ya lo usa)');
    ok(await fondo() === 'rgb(4, 22, 46)', 'Azul PK: el fondo es el azul de siempre (#04162e)');
    ok(await js(`!!document.querySelector('header.top .live-ctrl #btnApariencia')`), 'El botón de apariencia está en la barra de arriba');
    ok(await js(`document.getElementById('btnApariencia').nextElementSibling?.id === 'btnApagar'`), 'Va justo antes del botón de apagar');
    ok(await clic('#btnApariencia'), 'Clic en el botón');
    ok(await js(`!document.getElementById('menuApariencia').classList.contains('hidden')`), 'Se abre el menú');
    ok(await js(`[...document.querySelectorAll('#menuApariencia [data-apariencia]')].map(b => b.dataset.apariencia).join() === 'azul,oscuro,claro,auto'`), 'Ofrece las 4 opciones: Azul PK, Oscuro, Claro, Automático');
    ok(await js(`document.querySelector('#menuApariencia .sel')?.dataset.apariencia === 'azul'`), 'Marca la apariencia actual');
    await foto('00-menu-apariencia');

    const FONDOS = { oscuro: 'rgb(11, 11, 13)', claro: 'rgb(238, 242, 247)', azul: 'rgb(4, 22, 46)' };
    const PESTAÑAS = ['biblia', 'canciones', 'estilo', 'obs', 'iglesia'];
    for (const ap of ['oscuro', 'claro', 'azul']) {
      if (await js(`document.getElementById('menuApariencia').classList.contains('hidden')`)) await clic('#btnApariencia');
      ok(await clic(`#menuApariencia [data-apariencia="${ap}"]`), `Elige «${ap}»`);
      await sleep(500);
      ok(await attr() === ap, `  la página queda en ${ap}`);
      ok(await fondo() === FONDOS[ap], `  el fondo cambia (${FONDOS[ap]})`);
      ok(await js(`document.getElementById('menuApariencia').classList.contains('hidden')`), '  el menú se cierra solo');
      ok(await js(`document.querySelector('meta[name=theme-color]').content`) === { oscuro: '#0b0b0d', claro: '#eef2f7', azul: '#04162e' }[ap], '  la barra del celular toma el color');
      ok(await js(`[...document.querySelectorAll('iframe')].every(f => getComputedStyle(f).colorScheme === 'normal')`), '  las vistas previas (OBS) siguen transparentes, sin fondo blanco');
      if (ap === 'claro') {
        ok(await js(`getComputedStyle(document.body).color === 'rgb(22, 32, 46)'`), '  Claro: letra oscura sobre fondo claro');
        ok(await js(`getComputedStyle(document.querySelector('#refInput')).backgroundColor === 'rgb(247, 249, 252)'`), '  Claro: las cajas de texto también son claras');
      }
      // Juan 3:16 abierto para que se vea contenido
      await js(`window.PK && PK.abrirVersiculo && PK.abrirVersiculo(43, 3, 16, false, 18); 1`);
      for (const p of PESTAÑAS) { await clic(`#tabs [data-tab="${p}"]`); await sleep(450); await foto(`${ap}-${p}`); }
      await clic('#tabs [data-tab="biblia"]');
    }

    // Se recuerda al volver a abrir
    await clic('#btnApariencia'); await clic('#menuApariencia [data-apariencia="claro"]'); await sleep(200);
    await cargar();
    ok(await attr() === 'claro', 'Al volver a abrir el panel recuerda la apariencia elegida (Claro)');

    // Automático: sigue al sistema
    await clic('#btnApariencia'); await clic('#menuApariencia [data-apariencia="auto"]'); await sleep(300);
    ok(await attr() === 'oscuro', 'Automático con Windows en modo oscuro → Oscuro');
    nativeTheme.themeSource = 'light'; await sleep(600);
    ok(await attr() === 'claro', 'Automático: Windows pasa a claro → el panel pasa a Claro solo');
    nativeTheme.themeSource = 'dark'; await sleep(600);
    ok(await attr() === 'oscuro', 'Automático: Windows vuelve a oscuro → Oscuro');

    // Teclado: Esc cierra el menú sin limpiar el proyector
    await clic('#btnApariencia'); await sleep(100);
    await js(`document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`);
    ok(await js(`document.getElementById('menuApariencia').classList.contains('hidden')`), 'Esc cierra el menú');
    // Clic afuera cierra
    await clic('#btnApariencia'); await sleep(100); await js(`document.querySelector('main').click(); 1`);
    ok(await js(`document.getElementById('menuApariencia').classList.contains('hidden')`), 'Clic afuera cierra el menú');

    // Inglés
    await js(`window.I18N && I18N.poner ? I18N.poner('en') : (localStorage.setItem('pp.idioma', JSON.stringify('en')), 0); 1`);
    await clic('#tabs [data-tab="idiomas"]'); await sleep(200);
    const enBtn = await js(`(() => { const b = [...document.querySelectorAll('[data-idioma], [data-lang]')].find(x => /en/i.test(x.dataset.idioma || x.dataset.lang || '')); if (b) { b.click(); window.__idiomaTrasClic = window.I18N.idioma; } return !!b; })()`);
    const enSeguida = await js(`window.__idiomaTrasClic`);
    ok(/^en/.test(enSeguida), 'El inglés queda puesto al instante, sin volver al español (' + enSeguida + ')');
    await sleep(500);
    if (enBtn) {
      await clic('#btnApariencia'); await sleep(300);
      ok(/Panel appearance/.test(await js(`document.getElementById('menuApariencia').textContent`)), 'En inglés el menú dice «Panel appearance»');
      await foto('en-menu-apariencia');
    }

    ok(errores.length === 0, 'Sin errores en la consola' + (errores.length ? ':\n     ' + errores.join('\n     ') : ''));
  } catch (e) { ok(false, 'Error: ' + (e && e.stack || e)); }

  console.log(`\n${total - fallos} de ${total} pruebas OK · capturas en ${CAPTURAS}`);
  srv.kill();
  app.exit(fallos ? 1 : 0);
});
