// PK-PENTECOSTAL · Prueba de sugerencias (npm run probar-sugerencias)
// Servidor real con datos temporales + un buzón falso que hace de Google (incluye su redirección 302),
// y el código de Apps Script (BASE DE DATOS/buzon-google.gs) ejecutado con una hoja de cálculo simulada.
'use strict';
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const RAIZ = path.join(__dirname, '..');
const DATOS = fs.mkdtempSync(path.join(os.tmpdir(), 'pk sugerencias ñ '));
let fallos = 0, total = 0;
const ok = (c, t) => { total++; console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) fallos++; };

async function arrancar(buzon, web) {
  const env = { ...process.env, PK_DATA_ROOT: DATOS, PORT: String(19100 + Math.floor(Math.random() * 800)), PORT_WEB: '0' };
  if (web) { env.PK_CONTACTO_WEB = web; delete env.PK_BUZON; } else env.PK_BUZON = buzon;
  const ch = spawn(process.execPath, [path.join(RAIZ, 'PK-PENTECOSTAL', 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  let salida = ''; ch.stdout.on('data', (d) => (salida += d)); ch.stderr.on('data', (d) => (salida += d));
  const m = await new Promise((res) => { ch.once('message', res); setTimeout(() => res(null), 30000).unref(); });
  if (!m) { console.log(salida); process.exit(1); }
  ch.pedir = async (ruta, cuerpo) => {
    const r = await fetch(`http://127.0.0.1:${m.puerto}${ruta}`, cuerpo ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) } : {});
    return { code: r.status, body: await r.json() };
  };
  return ch;
}
const parar = (ch) => new Promise((res) => { ch.on('exit', res); ch.kill(); });
const pendientes = () => { try { return JSON.parse(fs.readFileSync(path.join(DATOS, 'BSPK', 'sugerencias.json'), 'utf8')); } catch (_) { return []; } };

(async () => {
  // ---------------------------------------------------------------- Código de Google con hoja simulada
  console.log('\n📬 Código del buzón (Apps Script)');
  const filas = [], props = {};
  let hojaLista = false, creadas = 0;
  const hoja = {
    getLastRow: () => filas.length, setFrozenRows() {},
    appendRow: (f) => filas.push(f.map((v) => String(v).replace(/^'/, ''))),
    getRange: (a, b, n) => ({
      getDisplayValues: () => filas.slice(a - 1, a - 1 + n),
      createTextFinder: (t) => ({ matchEntireCell: () => ({ findNext: () => filas.slice(a - 1).find((f) => f[b - 1] === t) || null }) }),
    }),
  };
  const libro = { getSheetByName: () => (hojaLista ? hoja : null), insertSheet: () => { hojaLista = true; return hoja; } };
  const google = vm.createContext({
    SpreadsheetApp: { getActiveSpreadsheet: () => null, create: () => { creadas++; return { getId: () => 'H1', ...libro }; }, openById: (i) => (i === 'H1' ? libro : null) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    ContentService: { createTextOutput: (t) => ({ t, setMimeType() { return this; } }), MimeType: { JSON: 'json' } },
  });
  vm.runInContext(fs.readFileSync(path.join(RAIZ, 'BASE DE DATOS', 'buzon-google.gs'), 'utf8').replace('__CLAVE__', 'secreta'), google);
  const G = (cuerpo) => JSON.parse(google.doPost({ postData: { contents: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo) } }).t);
  const id = '11111111-1111-4111-8111-111111111111';
  ok(G({ accion: 'sugerencia', id, texto: '=IMPORTXML("x")', nombre: 'Ana' }).ok === true, 'Recibe una sugerencia');
  ok(G({ accion: 'sugerencia', id, texto: 'otra vez lo mismo' }).repetida === true && filas.length === 2, 'Un reintento con el mismo id no se repite');
  ok(G({ accion: 'leer', clave: 'mala' }).ok === false && !G({ accion: 'leer' }).sugerencias, 'Sin la clave no se puede leer nada');
  const l = G({ accion: 'leer', clave: 'secreta' });
  ok(l.sugerencias.length === 1 && l.sugerencias[0].nombre === 'Ana' && l.sugerencias[0].texto === '=IMPORTXML("x")', 'Con la clave entrega las sugerencias');
  ok(G('basura{').ok === false && G({ accion: 'sugerencia', id: 'x', texto: 'hola a todos' }).ok === false, 'Basura o id inválido → rechazado');
  props.cuenta = JSON.stringify({ dia: new Date().toISOString().slice(0, 10), n: 300 });
  ok(/lleno/.test(G({ accion: 'sugerencia', id: id.replace(/1/g, '2'), texto: 'una más por hoy' }).error), 'Tope diario contra abusos');
  delete props.cuenta;
  ok(creadas === 1 && props.hoja === 'H1', 'Proyecto suelto: crea su hoja una sola vez y la vuelve a usar');

  // ---------------------------------------------------------------- Servidor de PK con ese mismo buzón
  let modo = 'bien';
  const buzon = http.createServer((req, res) => {
    let d = ''; req.on('data', (c) => (d += c));
    req.on('end', () => {
      if (req.url === '/contacto.json') { buzon.consultas = (buzon.consultas || 0) + 1; res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify(buzon.web)); }
      if (req.url === '/respuesta') { res.setHeader('Content-Type', 'application/json'); return res.end(buzon.ultima); }
      if (modo === 'pagina') return res.end('<html>Error de Google</html>');
      buzon.ultima = JSON.stringify(G(d));
      res.writeHead(302, { Location: '/respuesta' }); res.end();
    });
  });
  await new Promise((r) => buzon.listen(0, '127.0.0.1', r));
  const URL_BUZON = `http://127.0.0.1:${buzon.address().port}/exec`;

  console.log('\n💡 Enviar desde PK-PENTECOSTAL');
  let s = await arrancar(URL_BUZON);
  let r = await s.pedir('/api/contacto');
  ok(r.body.whatsapp === '573175358547' && r.body.buzon === true && !JSON.stringify(r.body).includes('http'), 'Da el WhatsApp y si hay buzón (sin mostrar su dirección)');
  r = await s.pedir('/api/sugerencia', { tipo: 'mejora', texto: ' Más himnos, por favor ñ ', nombre: 'Luis', iglesia: 'Natania', contacto: '3001234567' });
  const f = filas[filas.length - 1];
  ok(r.body.enviada === true && f[4] === 'Más himnos, por favor ñ' && f[5] === 'Luis' && f[6] === 'Natania' && f[7] === '3001234567', 'Llega completa al buzón (con la redirección de Google)');
  ok(f[8] === require('../package.json').version && /Windows|Mac|Linux/.test(f[9]), 'Lleva versión y sistema');
  ok(pendientes().length === 0, 'Ya enviada, no queda copia pendiente');
  ok((await s.pedir('/api/sugerencia', { texto: ' a ' })).code === 400, 'Vacía o muy corta → se rechaza');
  await s.pedir('/api/sugerencia', { tipo: 'virus', texto: 'x'.repeat(5000) });
  ok(filas[filas.length - 1][3] === 'otro' && filas[filas.length - 1][4].length === 2000, 'Tipo desconocido → «otro»; texto recortado a 2000');

  console.log('\n📴 Sin conexión');
  modo = 'pagina';
  const antes = filas.length;
  r = await s.pedir('/api/sugerencia', { texto: 'Escrita sin internet' });
  ok(r.code === 200 && r.body.enviada === false && pendientes().length === 1, 'Si el buzón falla queda guardada en este equipo');
  await parar(s);
  s = await arrancar(URL_BUZON);
  ok((await s.pedir('/api/contacto')).body.pendientes === 1, 'Sigue pendiente después de reiniciar');
  modo = 'bien';
  await s.pedir('/api/sugerencia', { texto: 'Segunda sugerencia' });
  ok(filas.length === antes + 2 && filas[antes][4] === 'Escrita sin internet' && pendientes().length === 0, 'Al volver la conexión se envían todas, en orden');
  await parar(s);

  console.log('\n🌐 Buzón publicado en la página web');
  const WEB = URL_BUZON.replace('/exec', '/contacto.json');
  buzon.web = { whatsapp: '573000000000', buzon: URL_BUZON };
  s = await arrancar(null, WEB);
  const antesWeb = filas.length;
  r = await s.pedir('/api/sugerencia', { texto: 'Por el buzón de la página' });
  ok(r.body.enviada === true && filas.length === antesWeb + 1 && buzon.consultas === 1, 'Usa el buzón que dice la página (no el que trae el programa)');
  ok((await s.pedir('/api/contacto')).body.whatsapp === '573000000000', 'También el WhatsApp de la página');
  await parar(s);
  buzon.web = { buzon: 'https://malo.example/exec' };
  s = await arrancar(null, 'http://127.0.0.1:9/nada.json');
  ok((await s.pedir('/api/contacto')).body.whatsapp === '573000000000', 'Sin internet usa la última copia guardada de la página');
  await parar(s);

  console.log('\n📪 Buzón sin configurar');
  {
    s = await arrancar('');
    ok((await s.pedir('/api/contacto')).body.buzon === false, 'Avisa al panel que use WhatsApp');
    ok((await s.pedir('/api/sugerencia', { texto: 'Hola a todos' })).code === 503 && pendientes().length === 0, 'No promete un envío que no puede hacer');
    await parar(s);
  }

  buzon.close(); fs.rmSync(DATOS, { recursive: true, force: true });
  console.log(`\n${total - fallos} de ${total} pruebas OK`);
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
