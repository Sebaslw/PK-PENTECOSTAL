// PK-PENTECOSTAL · Prueba de «Culto organizado» (npm run probar-culto)
//   📋 orden del culto  ⭐ favoritos  🚨 aviso encima de lo proyectado  🎤 vista de escenario
// Arranca el servidor real con una carpeta de datos temporal (no toca los datos del usuario) y lo reinicia
// para comprobar que el orden y los favoritos se conservan y que el aviso no.
'use strict';
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const DATOS = fs.mkdtempSync(path.join(os.tmpdir(), 'pk culto ñ '));
let fallos = 0, total = 0;
const ok = (c, t) => { total++; console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) fallos++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pedir(port, metodo, ruta, cuerpo, cabeceras = {}) {
  return new Promise((res) => {
    const datos = cuerpo ? Buffer.from(JSON.stringify(cuerpo)) : null;
    const r = http.request({ host: '127.0.0.1', port, path: ruta, method: metodo, headers: { 'Content-Type': 'application/json', ...(datos ? { 'Content-Length': datos.length } : {}), ...cabeceras } }, (s) => {
      let d = ''; s.setEncoding('utf8'); s.on('data', (c) => (d += c));
      s.on('end', () => { let j = d; try { j = JSON.parse(d); } catch (_) { /* texto */ } res({ code: s.statusCode, body: j, headers: s.headers }); });
    });
    r.on('error', (e) => res({ code: 0, body: { error: e.message } }));
    if (datos) r.write(datos); r.end();
  });
}
async function arrancar() {
  const env = { ...process.env, PK_DATA_ROOT: DATOS, PORT: String(19100 + Math.floor(Math.random() * 800)), PORT_WEB: '0' };
  const ch = spawn(process.execPath, [path.join(RAIZ, 'PK-PENTECOSTAL', 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  ch.out = ''; ch.stdout.on('data', (d) => (ch.out += d)); ch.stderr.on('data', (d) => (ch.out += d));
  const m = await new Promise((res) => { ch.on('message', res); setTimeout(() => res(null), 30000); });
  ch.puerto = m && m.puerto;
  return ch;
}
const parar = (ch) => new Promise((res) => { ch.on('exit', res); try { ch.send({ tipo: 'apagar' }); } catch (_) { ch.kill(); } setTimeout(() => ch.kill(), 5000); });

(async () => {
  // ================================================================ Limpieza de los elementos (sin servidor)
  console.log('\n🧹 Elementos del orden y de favoritos');
  const C = require(path.join(RAIZ, 'PK-PENTECOSTAL', 'lib', 'culto.js'))({ state: {}, config: {}, saveConfig() {}, broadcast() {}, readBody: async () => ({}), sendJSON() {} });
  const L = C._limpiarItem;
  ok(L({ tipo: 'biblia', b: 43, c: 3, v1: 16, v2: 18, titulo: 'Juan 3:16-18' }).v2 === 18, 'Pasaje con rango de versículos');
  ok(L({ tipo: 'biblia', b: 70, c: 1 }) === null && L({ tipo: 'biblia', b: 1 }) === null, 'Libro o capítulo inválido → se descarta');
  ok(L({ tipo: 'biblia', b: 19, c: 23, v1: 4, v2: 2 }).v2 === undefined, 'Un rango al revés (4-2) queda solo en el versículo 4');
  ok(L({ tipo: 'cancion', libro: 'Mi Cancionero', cid: '12', titulo: 'Cuán grande' }).cid === '12' && L({ tipo: 'cancion', libro: 'X' }) === null, 'Canción necesita cancionero e id');
  ok(L({ tipo: 'virus', titulo: 'x' }) === null && L(null) === null && L('texto') === null, 'Tipos desconocidos o basura → se descartan');
  ok(L({ tipo: 'texto', cuerpo: 'Bienvenidos\nhermanos' }).titulo === 'Bienvenidos', 'Texto sin título toma la primera línea');
  ok(L({ tipo: 'texto', titulo: 'x'.repeat(900), cuerpo: 'y' }).titulo.length === 200, 'Títulos muy largos se recortan (200)');
  ok(L({ tipo: 'nota', nid: 'abc', titulo: '<b>x</b>' }).titulo === '<b>x</b>', 'El texto se guarda tal cual (el panel lo escapa al dibujarlo)');

  // ================================================================ Servidor
  let s = await arrancar();
  ok(!!s.puerto, '\nServidor arranca con datos temporales (puerto ' + s.puerto + ')');
  if (!s.puerto) { console.log(s.out); process.exit(1); }
  const P = () => s.puerto;

  // ---------------------------------------------------------------- 📋 Orden del culto
  console.log('\n📋 Orden del culto');
  let r = await pedir(P(), 'GET', '/api/orden');
  ok(r.code === 200 && Array.isArray(r.body.items) && r.body.items.length === 0 && r.body.actual === -1, 'Empieza vacío y sin elemento en curso');
  const items = [
    { tipo: 'texto', titulo: 'Bienvenida', cuerpo: 'Bienvenidos a la casa de Dios' },
    { tipo: 'cancion', libro: 'Mi Cancionero', cid: '1', titulo: 'Cuán grande es Él', sub: 'Mi Cancionero' },
    { tipo: 'biblia', b: 19, c: 23, v1: 1, v2: 6, titulo: 'Salmos 23:1-6', sub: 'RV1960' },
    { tipo: 'nota', nid: 'n1', titulo: 'Anuncios' },
    { tipo: 'malo' },
  ];
  r = await pedir(P(), 'PUT', '/api/orden', { nombre: 'Culto dominical', items });
  ok(r.code === 200 && r.body.items.length === 4 && r.body.nombre === 'Culto dominical', 'Guardar el orden: 4 elementos válidos (el malo se descarta) y el nombre');
  ok(r.body.items.every((x) => /^[a-z0-9]{4,24}$/.test(x.id)), 'Cada elemento recibe su id');
  const ids = r.body.items.map((x) => x.id);
  r = await pedir(P(), 'POST', '/api/orden/actual', { i: 0 });
  ok(r.code === 200 && r.body.actual === 0 && r.body.item.titulo === 'Bienvenida', 'Ir al elemento 1 (Bienvenida)');
  r = await pedir(P(), 'POST', '/api/orden/actual', {});
  ok(r.body.actual === 1, 'Siguiente → elemento 2');
  r = await pedir(P(), 'POST', '/api/orden/actual', { delta: -1 });
  ok(r.body.actual === 0, 'Anterior → elemento 1');
  r = await pedir(P(), 'POST', '/api/orden/actual', { i: 9 });
  ok(r.code === 400, 'Ir a un elemento que no existe → error, sin romper nada');
  await pedir(P(), 'POST', '/api/orden/actual', { i: 1 });
  // Reordenar: el que estaba en curso sigue marcado
  const actuales = (await pedir(P(), 'GET', '/api/orden')).body.items;
  r = await pedir(P(), 'PUT', '/api/orden', { items: [actuales[1], actuales[0], actuales[2], actuales[3]] });
  ok(r.body.actual === 0 && r.body.items[0].id === ids[1], 'Al mover la canción en curso al primer lugar, sigue marcada como «ahora»');
  r = await pedir(P(), 'PUT', '/api/orden', { items: r.body.items.slice(1) });
  ok(r.body.actual === -1 && r.body.items.length === 3, 'Si se quita el elemento en curso, el orden queda «sin empezar»');
  r = await pedir(P(), 'PUT', '/api/orden', { items: Array.from({ length: 120 }, (_, i) => ({ tipo: 'texto', cuerpo: 'T' + i })) });
  ok(r.body.items.length === 80, 'Máximo 80 elementos');
  r = await pedir(P(), 'PUT', '/api/orden', { items: 'no' });
  ok(r.code === 400, 'Formato inválido → 400');
  await pedir(P(), 'PUT', '/api/orden', { nombre: 'Culto dominical', items, actual: 2 });
  let st = (await pedir(P(), 'GET', '/api/estado')).body;
  ok(st.orden && st.orden.items.length === 4 && st.orden.actual === 2, 'El orden va en el estado en vivo (panel, celulares y escenario lo ven)');

  // ---------------------------------------------------------------- ⭐ Favoritos
  console.log('\n⭐ Favoritos');
  const fav = { tipo: 'biblia', b: 43, c: 3, v1: 16, titulo: 'Juan 3:16', sub: 'RV1960' };
  r = await pedir(P(), 'POST', '/api/favoritos', fav);
  ok(r.code === 200 && r.body.favorito === true && r.body.items.length === 1, 'Estrella: añade Juan 3:16');
  r = await pedir(P(), 'POST', '/api/favoritos', { tipo: 'cancion', libro: 'Mi Cancionero', cid: '7', titulo: 'Santo' });
  ok(r.body.items.length === 2, 'Añade una canción');
  r = await pedir(P(), 'POST', '/api/favoritos', { ...fav, titulo: 'otro título' });
  ok(r.body.favorito === false && r.body.items.length === 1 && r.body.items[0].tipo === 'cancion', 'Estrella otra vez sobre Juan 3:16 → lo quita (aunque el título cambie)');
  r = await pedir(P(), 'PUT', '/api/favoritos', { items: [fav, fav, { tipo: 'cancion', libro: 'Mi Cancionero', cid: '7', titulo: 'Santo' }] });
  ok(Array.isArray(r.body) && r.body.length === 2, 'Guardar la lista: los repetidos se quitan');
  r = await pedir(P(), 'PUT', '/api/favoritos', { items: Array.from({ length: 60 }, (_, i) => ({ tipo: 'biblia', b: 1, c: i + 1, titulo: 'Gn ' + (i + 1) })) });
  ok(r.body.length === 40, 'Máximo 40 favoritos');
  r = await pedir(P(), 'POST', '/api/favoritos', { tipo: 'biblia', b: 2, c: 1, titulo: 'Éx 1' });
  ok(r.code === 400, 'Con 40 favoritos no deja añadir más (avisa)');
  await pedir(P(), 'PUT', '/api/favoritos', { items: [fav, { tipo: 'cancion', libro: 'Mi Cancionero', cid: '7', titulo: 'Santo' }] });
  st = (await pedir(P(), 'GET', '/api/estado')).body;
  ok(Array.isArray(st.favoritos) && st.favoritos.length === 2, 'Los favoritos van en el estado en vivo');

  // ---------------------------------------------------------------- 🚨 Aviso
  console.log('\n🚨 Aviso encima de lo proyectado');
  await pedir(P(), 'POST', '/api/vivo', { vivo: { tipo: 'texto', titulo: 'Bienvenida', texto: 'Bienvenidos' } });
  r = await pedir(P(), 'POST', '/api/alerta', { texto: '  Carro   placa ABC123  mal parqueado ', color: 'amarillo', posicion: 'arriba', segundos: 2, obs: false });
  ok(r.code === 200 && r.body.alerta.texto === 'Carro placa ABC123 mal parqueado', 'Mostrar aviso (espacios de sobra se limpian)');
  ok(r.body.alerta.color === 'amarillo' && r.body.alerta.posicion === 'arriba' && r.body.alerta.obs === false && r.body.alerta.hasta > Date.now(), 'Con color, posición, «no en OBS» y hora de fin');
  st = (await pedir(P(), 'GET', '/api/estado')).body;
  ok(st.alerta && st.vivo && st.vivo.texto === 'Bienvenidos', 'El aviso no quita lo que está al aire');
  await sleep(2400);
  st = (await pedir(P(), 'GET', '/api/estado')).body;
  ok(st.alerta === null, 'Se quita solo a los 2 segundos');
  r = await pedir(P(), 'POST', '/api/alerta', { texto: 'Hasta quitarlo', segundos: 0, color: 'morado' });
  ok(r.body.alerta.hasta === 0 && r.body.alerta.color === 'rojo' && r.body.alerta.obs === true, '«Hasta quitarlo» no tiene fin; color desconocido → rojo; OBS por defecto sí');
  r = await pedir(P(), 'POST', '/api/alerta', { texto: 'x'.repeat(1000) });
  ok(r.body.alerta.texto.length === 300, 'Avisos muy largos se recortan (300)');
  r = await pedir(P(), 'POST', '/api/alerta', { quitar: true });
  ok(r.body.alerta === null && (await pedir(P(), 'GET', '/api/estado')).body.alerta === null, 'Quitar aviso');
  r = await pedir(P(), 'POST', '/api/alerta', { texto: '   ' });
  ok(r.body.alerta === null, 'Un aviso vacío no sale');

  // ---------------------------------------------------------------- 🎤 Escenario
  console.log('\n🎤 Vista de escenario');
  r = await pedir(P(), 'GET', '/escenario');
  ok(r.code === 200 && /Escenario · PK-PENTECOSTAL/.test(r.body) && /api\/eventos/.test(r.body), 'La página /escenario abre');
  r = await pedir(P(), 'POST', '/api/escenario', { texto: 'Quedan 5 minutos' });
  ok(r.body.escenario && r.body.escenario.texto === 'Quedan 5 minutos', 'Mensaje privado para el escenario');
  st = (await pedir(P(), 'GET', '/api/estado')).body;
  ok(st.escenario.texto === 'Quedan 5 minutos' && st.alerta === null, 'Va en el estado, separado del aviso público');
  r = await pedir(P(), 'POST', '/api/escenario', { texto: '' });
  ok(r.body.escenario === null, 'Quitar el mensaje');
  await pedir(P(), 'POST', '/api/vivo', { vivo: { tipo: 'cancion', titulo: 'Santo', texto: 'Santo, santo, santo', sig: 'Dios todopoderoso', pos: { i: 3, total: 8 } } });
  st = (await pedir(P(), 'GET', '/api/estado')).body;
  ok(st.vivo.sig === 'Dios todopoderoso' && st.vivo.pos.i === 3 && st.vivo.pos.total === 8, 'Lo que está al aire trae «lo que sigue» y «3 de 8»');
  await pedir(P(), 'POST', '/api/vivo', { vivo: { tipo: 'cancion', titulo: 'x', texto: 'x', pos: { i: 9, total: 8 }, sig: 'y'.repeat(2000) } });
  st = (await pedir(P(), 'GET', '/api/estado')).body;
  ok(!st.vivo.pos && st.vivo.sig.length === 600, '«9 de 8» se descarta y «lo que sigue» se recorta (600)');
  // Visor 2: también ve el orden, el aviso y el mensaje
  await pedir(P(), 'POST', '/api/alerta', { texto: 'Aviso para todos', segundos: 0 });
  st = (await pedir(P(), 'GET', '/api/estado?canal=2')).body;
  ok(st.visor === 2 && st.alerta && st.alerta.texto === 'Aviso para todos' && st.orden.items.length === 4, 'El visor 2 también recibe el aviso y el orden');

  // ---------------------------------------------------------------- Celular sin vincular
  console.log('\n🔒 Seguridad');
  const ajeno = { 'X-Forwarded-For': '1.2.3.4', Origin: 'http://malo.example' };
  r = await pedir(P(), 'POST', '/api/alerta', { texto: 'hackeado' }, ajeno);
  ok(r.code === 403, 'Una página ajena no puede poner avisos (403)');
  r = await pedir(P(), 'PUT', '/api/orden', { items: [] }, ajeno);
  ok(r.code === 403, 'Ni cambiar el orden del culto (403)');

  // ---------------------------------------------------------------- Reinicio
  console.log('\n🔁 Al cerrar y volver a abrir');
  await parar(s);
  s = await arrancar();
  ok(!!s.puerto, 'El servidor vuelve a arrancar');
  r = await pedir(P(), 'GET', '/api/orden');
  ok(r.body.items.length === 4 && r.body.nombre === 'Culto dominical' && r.body.actual === 2, 'El orden del culto se conserva (con el elemento en curso)');
  r = await pedir(P(), 'GET', '/api/favoritos');
  ok(r.body.length === 2 && r.body[0].titulo === 'Juan 3:16', 'Los favoritos se conservan');
  st = (await pedir(P(), 'GET', '/api/estado')).body;
  ok(st.alerta === null && st.escenario === null, 'El aviso y el mensaje del escenario NO vuelven solos al abrir');
  const cfg = JSON.parse(fs.readFileSync(path.join(DATOS, 'BSPK', 'config.json'), 'utf8'));
  ok(cfg.orden && Array.isArray(cfg.favoritos) && !('alerta' in cfg), 'Se guardan en BSPK/config.json (entran en el respaldo .zip)');
  await parar(s);

  console.log(`\n${fallos ? '❌' : '✅'} ${total - fallos}/${total} pruebas correctas`);
  try { fs.rmSync(DATOS, { recursive: true, force: true }); } catch (_) { /* nada */ }
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
