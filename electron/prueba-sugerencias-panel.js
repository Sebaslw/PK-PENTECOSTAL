// PK-PENTECOSTAL · Prueba en el panel del botón de sugerencias y WhatsApp (parte de npm run probar-sugerencias)
'use strict';
const { app, BrowserWindow } = require('electron');
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const CAPTURAS = process.env.PK_CAPTURAS || fs.mkdtempSync(path.join(os.tmpdir(), 'pk-capturas-sugerencias-'));
let fallos = 0, total = 0;
const ok = (c, t) => { total++; console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) fallos++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pk-sugerencias-ud-')));
app.disableHardwareAcceleration();

async function servidor(buzon) {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'pk sugerencias panel '));
  const srv = spawn(process.env.PK_NODE || 'node', [path.join(RAIZ, 'PK-PENTECOSTAL', 'server.js')], { env: { ...process.env, PK_DATA_ROOT: datos, PORT_WEB: '0', PORT: String(19900 + Math.floor(Math.random() * 90)), PK_BUZON: buzon }, stdio: ['ignore', 'ignore', 'inherit', 'ipc'] });
  const m = await new Promise((res) => { srv.once('message', res); setTimeout(() => res(null), 30000); });
  if (!m) throw new Error('El servidor no arrancó');
  srv.base = `http://127.0.0.1:${m.puerto}`;
  return srv;
}

app.whenReady().then(async () => {
  const recibidas = [], abiertas = [], errores = [];
  const buzon = http.createServer((req, res) => { let d = ''; req.on('data', (c) => (d += c)); req.on('end', () => { recibidas.push(JSON.parse(d)); res.end('{"ok":true}'); }); });
  await new Promise((r) => buzon.listen(0, '127.0.0.1', r));
  let srv = null;
  try {
    const win = new BrowserWindow({ show: false, width: 1500, height: 950, webPreferences: { offscreen: true, backgroundThrottling: false } });
    win.webContents.on('console-message', (e, nivel, msg, linea, fuente) => { if (nivel >= 3) errores.push(`${msg} (${fuente}:${linea})`); });
    win.webContents.setWindowOpenHandler(({ url }) => { abiertas.push(url); return { action: 'deny' }; });
    const js = (c) => win.webContents.executeJavaScript(c, true);
    const esperar = async (c) => { for (let i = 0; i < 80; i++) { if (await js(c)) return true; await sleep(120); } return false; };
    const clic = (sel) => js(`document.querySelector(${JSON.stringify(sel)}).click(); 1`);
    const foto = async (n) => { win.webContents.invalidate(); await sleep(350); fs.writeFileSync(path.join(CAPTURAS, n + '.png'), (await win.webContents.capturePage()).toPNG()); };
    const visible = (sel) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); return !!e && e.getClientRects().length > 0; })()`);
    const cargar = async () => {
      await win.loadURL(srv.base + '/?quedarse=1');
      ok(await esperar(`document.querySelectorAll('#bibVersion option').length > 0 && !!document.getElementById('btnContacto')`), 'El panel abre con el botón nuevo');
      await js(`document.getElementById('bienvenida')?.remove(); 1`); await sleep(500);
    };

    console.log('\n💡 Con el buzón activo');
    srv = await servidor(`http://127.0.0.1:${buzon.address().port}/`);
    await cargar();
    ok(await js(`(() => { const c = document.querySelector('.live-ctrl'); return document.documentElement.scrollWidth <= innerWidth && c.getBoundingClientRect().right <= innerWidth; })()`), 'La barra de arriba no se desborda');
    await clic('#btnContacto');
    ok(await visible('#mcSugerir') && await visible('#mcWhatsapp'), 'El menú ofrece sugerencia y WhatsApp');
    ok(await js(`document.getElementById('mcWhatsapp').href.startsWith('https://wa.me/573175358547?text=')`), 'WhatsApp va al +57 317 535 8547');
    await foto('01-menu');
    await clic('#mcWhatsapp'); await sleep(300);
    ok(abiertas.length === 1 && abiertas[0].startsWith('https://wa.me/573175358547'), 'Se abre fuera del programa');
    await clic('#btnContacto'); await clic('#mcSugerir');
    ok(await esperar(`document.getElementById('dlgSugerencia')?.open`), 'Se abre el formulario');
    await clic('#sgEnviar');
    ok(await js(`document.getElementById('sgEstado').textContent === 'Escriba su sugerencia'`) && recibidas.length === 0, 'Vacío: pide escribir y no envía');
    await js(`document.getElementById('sgTexto').value = 'Quisiera más fondos de Navidad'; document.getElementById('sgTexto').dispatchEvent(new Event('input')); document.getElementById('sgNombre').value = 'Ana'; 1`);
    ok(await js(`document.getElementById('sgEstado').textContent === ''`), 'Al escribir se quita el aviso');
    await foto('02-formulario');
    await clic('#sgWhatsapp'); await sleep(300);
    ok(decodeURIComponent(abiertas[1] || '').includes('Quisiera más fondos de Navidad'), 'También puede ir por WhatsApp con el texto ya escrito');
    await clic('#sgEnviar');
    ok(await esperar(`/Gracias/.test(document.getElementById('sgEstado').textContent)`), 'Enviar: da las gracias');
    ok(recibidas.length === 1 && recibidas[0].texto === 'Quisiera más fondos de Navidad' && recibidas[0].nombre === 'Ana', 'El buzón la recibió');
    ok(await js(`document.getElementById('sgTexto').value === ''`), 'El texto queda limpio para no enviarla dos veces');
    await js(`fetch('/api/idioma', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"idioma":"en-US"}' }).then(() => I18N.set('en-US')).then(() => 1)`); await sleep(300);
    const ingles = await js(`document.getElementById('dlgSugerencia').innerText`);
    ok(/Send a suggestion/.test(ingles) && !/Iglesia|Enviar|Cerrar|Nada más/.test(ingles), 'En inglés el formulario queda traducido' + (/Iglesia|Enviar|Cerrar|Nada más/.test(ingles) ? ': ' + ingles : ''));
    await js(`fetch('/api/idioma', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"idioma":"es"}' }).then(() => I18N.set('es')).then(() => 1)`);
    await js(`document.getElementById('dlgSugerencia').close(); 1`);

    win.setSize(1100, 800); await sleep(400);
    ok(await js(`document.querySelector('.live-ctrl').getBoundingClientRect().right <= innerWidth`), 'En una pantalla pequeña (1100) la barra cabe');
    await foto('03-pantalla-1100');
    win.setSize(390, 800); await sleep(400);
    ok(await visible('#btnContacto') && await visible('#btnApariencia'), 'En el celular se ven los dos botones');
    ok(await js(`document.querySelector('.brand span').getBoundingClientRect().right <= document.getElementById('btnContacto').getBoundingClientRect().left`), 'En el celular no tapan el nombre');
    await js(`PKContacto.sugerir(); 1`); await sleep(400); await foto('04-celular');
    srv.kill();

    console.log('\n📪 Sin buzón');
    if (!require('../PK-PENTECOSTAL/lib/contacto.json').buzon) {
      win.setSize(1500, 950); srv = await servidor(''); await cargar();
      await js(`PKContacto.sugerir(); 1`); await sleep(400);
      ok(!(await visible('#sgEnviar')) && await visible('#sgWhatsapp'), 'El formulario envía por WhatsApp');
    } else console.log('  (ya está configurado: se omite)');
    ok(errores.length === 0, 'Sin errores en la consola' + (errores.length ? ':\n     ' + errores.join('\n     ') : ''));
  } catch (e) { ok(false, 'Error: ' + (e && e.stack || e)); }
  console.log(`\n${total - fallos} de ${total} pruebas OK · capturas en ${CAPTURAS}`);
  if (srv) srv.kill();
  app.exit(fallos ? 1 : 0);
});
