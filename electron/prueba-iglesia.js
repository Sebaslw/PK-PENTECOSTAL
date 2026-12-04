// PK-PENTECOSTAL · Prueba de la actualización de diciembre 2026 (npm run probar-iglesia)
//   🎸 acordes (librería, guardado, borrado)  🔎 buscador global  📋 asistencia  ⛪ perfil  🎸 vista de músicos
// Arranca el servidor real con una carpeta de datos temporal (no toca los datos del usuario) y lo reinicia
// para comprobar que todo se conserva.
'use strict';
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const DATOS = fs.mkdtempSync(path.join(os.tmpdir(), 'pk iglesia ñ '));
let fallos = 0, total = 0;
const ok = (c, t) => { total++; console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) fallos++; };
const A = require(path.join(RAIZ, 'PK-PENTECOSTAL', 'public', 'acordes.js'));

function pedir(port, metodo, ruta, cuerpo, crudo) {
  return new Promise((res) => {
    const datos = cuerpo ? Buffer.from(JSON.stringify(cuerpo)) : null;
    const r = http.request({ host: '127.0.0.1', port, path: ruta, method: metodo, headers: { 'Content-Type': 'application/json', ...(datos ? { 'Content-Length': datos.length } : {}) } }, (s) => {
      let d = ''; s.setEncoding('utf8'); s.on('data', (c) => (d += c));
      s.on('end', () => { let j = d; if (!crudo) try { j = JSON.parse(d); } catch (_) { /* texto */ } res({ code: s.statusCode, body: j, headers: s.headers }); });
    });
    r.on('error', (e) => res({ code: 0, body: { error: e.message } }));
    if (datos) r.write(datos); r.end();
  });
}
async function arrancar() {
  const env = { ...process.env, PK_DATA_ROOT: DATOS, PORT: String(19100 + Math.floor(Math.random() * 800)), PORT_WEB: '0', PK_CANC_ALT: path.join(DATOS, 'alt') };
  const ch = spawn(process.execPath, [path.join(RAIZ, 'PK-PENTECOSTAL', 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  ch.out = ''; ch.stdout.on('data', (d) => (ch.out += d)); ch.stderr.on('data', (d) => (ch.out += d));
  const m = await new Promise((res) => { ch.on('message', res); setTimeout(() => res(null), 30000); });
  ch.puerto = m && m.puerto;
  return ch;
}
const parar = (ch) => new Promise((res) => { ch.on('exit', res); try { ch.send({ tipo: 'apagar' }); } catch (_) { ch.kill(); } setTimeout(() => ch.kill(), 5000); });

(async () => {
  // ================================================================ Librería de acordes
  console.log('\n🎸 Librería de acordes');
  ok(['G', 'Am', 'D/F#', 'Bb', 'Ebmaj7', 'Csus4', 'E7(b9)', 'F#m7b5', 'A2', 'Do', 'Lam', 'Sol#m', 'SOL7', 'Re/Fa#'].every(A.esAcorde), 'Reconoce cifrado americano y latino (G, D/F#, Ebmaj7, Do, Lam, Sol#m, Re/Fa#…)');
  ok(!['la', 'mi', 'si', 'Dios', 'H', 'x2', '|', 'Amor', 'Señor'].some(A.esAcorde), 'No confunde palabras de la letra con acordes (la, mi, si, Dios, Amor, Señor)');
  ok(['G', 'D/F#', 'Em', 'C', 'Bb', 'F#m'].map((x) => A.transponer(x, { semitonos: 2 })).join(' ') === 'A E/G# F#m D C G#m', 'Transporta +2: G D/F# Em C Bb F#m → A E/G# F#m D C G#m');
  ok(['G', 'D', 'Em', 'C'].map((x) => A.transponer(x, { semitonos: -2 })).join(' ') === 'F C Dm Bb', 'Transporta −2 con bemoles al llegar a F: F C Dm Bb');
  ok(['G', 'Am', 'D/F#'].map((x) => A.transponer(x, { latino: true })).join(' ') === 'Sol Lam Re/Fa#', 'Cifrado latino: G Am D/F# → Sol Lam Re/Fa#');
  ok(A.transponer('Do', { semitonos: 7 }) === 'G' && A.transponer('Lam', { semitonos: 0, latino: true }) === 'Lam', 'Do Re Mi también se transporta (Do +7 → G)');
  const encima = 'G          D/F#\nAlgo está cayendo aquí\n   Em        C\nEs tan fuerte sobre mí\n\nG  D  Em  C  x2\n\nCoro sin acordes';
  const conv = A.convertir(encima);
  ok(conv.startsWith('[G]Algo está c[D/F#]ayendo aquí\nEs [Em]tan fuerte[C] sobre mí'), 'Convierte «acordes encima de la letra» a [G]letra');
  ok(conv.includes('[G] [D] [Em] [C] x2') && conv.endsWith('Coro sin acordes'), 'Intro solo con acordes (con x2) y estrofa sin acordes se conservan');
  ok(A.convertir(conv) === conv, 'Convertir dos veces no daña nada');
  ok(A.soloLetra(conv).split('\n')[0] === 'Algo está cayendo aquí', 'La letra sin acordes sale limpia');
  ok(A.html(conv).includes('pk-ac-c">D/F#') && !A.html(conv, { soloLetra: true }).includes('D/F#'), 'Dibuja la hoja de acordes y el modo «solo letra»');
  ok(A.html('[G]<b>x</b>').includes('&lt;b&gt;'), 'La hoja de acordes no deja pasar HTML');
  ok(A.distancia('G', 'A') === 2 && A.distancia('Em', 'Am') === 5, 'Distancia entre tonos (G→A = 2)');

  // ================================================================ Servidor
  let s = await arrancar();
  ok(!!s.puerto, '\nServidor arranca con datos temporales (puerto ' + s.puerto + ')');
  if (!s.puerto) { console.log(s.out); process.exit(1); }
  const P = () => s.puerto;
  const LIBRO = 'Mi Cancionero', L = encodeURIComponent(LIBRO);

  // ---------------------------------------------------------------- Acordes guardados
  console.log('\n🎸 Acordes en las canciones');
  const acordes = '[G]Cuan grande es [C]Él\n[D]Cuan grande es [G]Él';
  let r = await pedir(P(), 'POST', '/api/cancionero/' + L, { ti: 'Prueba acordes', tono: 'G', le: 'Cuan grande es Él\nCuan grande es Él', ac: acordes });
  ok(r.code === 200 && r.body.cancion && r.body.cancion.ac === acordes, 'Guardar canción con acordes → ' + (r.body.error || 'id ' + (r.body.cancion && r.body.cancion.id)));
  const idAc = r.body.cancion && r.body.cancion.id;
  let lista = (await pedir(P(), 'GET', '/api/cancionero/' + L)).body;
  let can = lista.find((x) => x.id === idAc);
  ok(can && can.ac === acordes && can.le === 'Cuan grande es Él\nCuan grande es Él', 'Al leer el cancionero trae los acordes y la letra queda sin acordes');
  const archivoAc = path.join(DATOS, 'cancioneros', 'acordes', LIBRO + '.json');
  ok(fs.existsSync(archivoAc) && JSON.parse(fs.readFileSync(archivoAc, 'utf8'))[idAc] === acordes, 'Los acordes van en archivo aparte (cancioneros/acordes/Mi Cancionero.json)');
  const js = fs.readFileSync(path.join(DATOS, 'cancioneros', LIBRO + '.js'), 'utf8');
  ok(!js.includes('[G]'), 'El cancionero .js del Proyektor no cambia de formato');
  r = await pedir(P(), 'POST', '/api/cancionero/' + L, { id: idAc, ti: 'Prueba acordes', tono: 'A', le: can.le });
  can = (await pedir(P(), 'GET', '/api/cancionero/' + L)).body.find((x) => x.id === idAc);
  ok(can && can.ac === acordes && can.tono === 'A', 'Editar sin tocar los acordes (otro editor / celular viejo) no los borra');
  r = await pedir(P(), 'POST', '/api/cancionero/' + L, { id: idAc, ti: 'Prueba acordes', le: can.le, ac: '' });
  can = (await pedir(P(), 'GET', '/api/cancionero/' + L)).body.find((x) => x.id === idAc);
  ok(can && !can.ac, 'Dejar los acordes vacíos los quita');
  await pedir(P(), 'POST', '/api/cancionero/' + L, { id: idAc, ti: 'Prueba acordes', le: can.le, ac: acordes });
  r = await pedir(P(), 'DELETE', `/api/cancionero/${L}?id=${encodeURIComponent(idAc)}`);
  ok(r.code === 200 && !JSON.parse(fs.readFileSync(archivoAc, 'utf8'))[idAc], 'Borrar la canción borra también sus acordes');
  r = await pedir(P(), 'POST', '/api/cancionero/' + L, { ti: 'Señor tú eres mi refugio', le: 'Señor tú eres mi refugio\nmi castillo fuerte', ac: '[D]Señor tú eres mi re[A]fugio\nmi cas[G]tillo fuerte' });
  const idRef = r.body.cancion.id;

  // ---------------------------------------------------------------- Buscador global
  console.log('\n🔎 Buscador global');
  const biblias = (await pedir(P(), 'GET', '/api/biblias')).body;
  const RV = biblias.find((b) => / - RV1960$/.test(b));
  const busca = async (q, v = RV) => (await pedir(P(), 'GET', `/api/buscar?q=${encodeURIComponent(q)}&v=${encodeURIComponent(v)}`)).body;
  r = await pedir(P(), 'GET', '/api/buscar/preparar');
  ok(r.code === 200 && r.body.faltan === biblias.length, `Al abrir la ventana de búsqueda se prepara el índice de las ${biblias.length} Biblias en segundo plano`);
  const tEst = Date.now(); const est = await pedir(P(), 'GET', '/api/estado');
  ok(est.code === 200 && Date.now() - tEst < 1500, `…sin trabar el programa mientras tanto (respondió en ${Date.now() - tEst} ms)`);
  await new Promise((res) => setTimeout(res, 4000));
  let b = await busca('de tal manera amo dios al mundo');
  ok(b.biblia && b.biblia[0] && b.biblia[0].b === 43 && b.biblia[0].c === 3 && b.biblia[0].v === 16, `«de tal manera amó Dios al mundo» → Juan 3:16 primero`);
  ok(b.ms < 500, `Con el índice listo, la primera búsqueda es rápida (${b.ms} ms en ${biblias.length} Biblias)`);
  b = await busca('tanto amo dios al mundo');
  const j316 = b.biblia.find((x) => x.b === 43 && x.c === 3 && x.v === 16);
  ok(j316 && j316.sigla === 'RV1960' && j316.otra && /de tal manera/.test(j316.texto), `Con palabras de otra traducción («tanto amó Dios») encuentra Juan 3:16 y lo muestra en RV1960 (≈ ${j316 && j316.otra})`);
  b = await busca('JEHOVÁ ES MI PASTOR');
  ok(b.biblia[0] && b.biblia[0].b === 19 && b.biblia[0].c === 23 && b.biblia[0].v === 1, 'Sin importar mayúsculas ni tildes: «JEHOVÁ ES MI PASTOR» → Salmos 23:1');
  b = await busca('jehova es mi pastor');
  ok(b.biblia[0] && b.biblia[0].b === 19 && b.biblia[0].c === 23, '«jehova» sin tilde también');
  b = await busca('"en el principio"');
  ok(b.biblia[0] && b.biblia[0].b === 1 && b.biblia[0].c === 1 && b.biblia[0].v === 1, '«"en el principio"» entre comillas = frase exacta → Génesis 1:1');
  b = await busca('refugio castillo');
  ok(b.canciones.some((x) => x.id === idRef && x.libro === LIBRO && x.ac), 'Encuentra canciones por la letra en todos los cancioneros (y avisa que tiene 🎸)');
  b = await busca('señor tu eres mi refugio');
  ok(b.canciones[0] && b.canciones[0].id === idRef && b.canciones[0].enTitulo, 'Las coincidencias en el título salen primero');
  b = await busca('orden del culto');
  ok(b.notas.length >= 1, 'Busca también en las notas guardadas');
  b = await busca('x');
  ok(b.biblia.length === 0 && b.canciones.length === 0, 'Una sola letra no busca (evita miles de resultados)');
  b = await busca('dios');
  ok(b.biblia.length === 60 && String(b.totalBiblia).includes('+') && b.ms < 3000, `Palabra muy común («dios») responde rápido y con límite (${b.totalBiblia}, ${b.ms} ms)`);
  b = await busca('<script>alert(1)</script>');
  ok(b && Array.isArray(b.biblia), 'Texto raro no rompe el buscador');

  // ---------------------------------------------------------------- Perfil
  console.log('\n⛪ Datos de la congregación');
  r = await pedir(P(), 'GET', '/api/perfil');
  ok(r.code === 200 && r.body.congregacion === '', 'Perfil vacío al empezar');
  r = await pedir(P(), 'PUT', '/api/perfil', { congregacion: 'IPUC Natania 6° Etapa', distrito: '8', pastor: 'Pastor Andrés Pérez', ciudad: 'San Andrés', horarios: 'Domingo 9:00\nMartes 7:00', raro: 'no', lema: 'x'.repeat(900) });
  ok(r.code === 200 && r.body.pastor === 'Pastor Andrés Pérez' && !('raro' in r.body) && r.body.lema.length === 200, 'Guardar perfil (campos desconocidos fuera, textos largos recortados)');
  const st = (await pedir(P(), 'GET', '/api/estado')).body;
  ok(st.perfil && st.perfil.congregacion === 'IPUC Natania 6° Etapa', 'El perfil llega a todas las pantallas (estado en vivo)');

  // ---------------------------------------------------------------- Asistencia
  console.log('\n📋 Asistencia');
  r = await pedir(P(), 'GET', '/api/asistencia');
  ok(r.body.grupos.join() === 'Hermanos,Niños,Visitas' && r.body.cultos.length >= 8 && r.body.registros.length === 0, 'Grupos y cultos de la IPUC de fábrica');
  const hoy = r.body.conteo.fecha;
  ok(/^\d{4}-\d{2}-\d{2}$/.test(hoy), 'El conteo empieza con la fecha de hoy (' + hoy + ')');
  // 3 «celulares» contando a la vez
  await Promise.all([...Array(30)].map((_, i) => pedir(P(), 'POST', '/api/asistencia/conteo', { grupo: ['Hermanos', 'Niños', 'Visitas'][i % 3], delta: 1 })));
  r = await pedir(P(), 'GET', '/api/asistencia');
  ok(r.body.conteo.conteos.Hermanos === 10 && r.body.conteo.conteos['Niños'] === 10 && r.body.conteo.conteos.Visitas === 10, '30 toques a la vez desde varios celulares: se suman todos (10 + 10 + 10)');
  await pedir(P(), 'POST', '/api/asistencia/conteo', { grupo: 'Visitas', delta: -50 });
  r = await pedir(P(), 'GET', '/api/asistencia');
  ok(!r.body.conteo.conteos.Visitas, 'Restar más de la cuenta deja en 0 (nunca negativo)');
  await pedir(P(), 'POST', '/api/asistencia/conteo', { grupo: 'Visitas', valor: 7 });
  await pedir(P(), 'POST', '/api/asistencia/conteo', { culto: 'Culto dominical', nota: 'Santa cena' });
  r = await pedir(P(), 'POST', '/api/asistencia/conteo', { grupo: 'Inventado', delta: 1 });
  ok(r.code === 400, 'Un grupo que no existe se rechaza');
  r = await pedir(P(), 'POST', '/api/asistencia/conteo', { culto: 'Culto inventado' });
  ok(r.body.conteo.culto === 'Culto dominical', 'Un culto que no está en la lista se ignora');
  r = await pedir(P(), 'POST', '/api/asistencia/registro', { desdeConteo: true });
  ok(r.code === 200 && r.body.registro.conteos.Hermanos === 10 && r.body.registro.conteos.Visitas === 7 && r.body.registro.nota === 'Santa cena', 'Guardar el conteo en el historial (27 personas, con su nota)');
  r = await pedir(P(), 'GET', '/api/asistencia');
  ok(Object.keys(r.body.conteo.conteos).length === 0 && r.body.conteo.culto === 'Culto dominical', 'Después de guardar, el conteo queda en cero (y recuerda el culto)');
  r = await pedir(P(), 'POST', '/api/asistencia/registro', { desdeConteo: true });
  ok(r.code === 400, 'Guardar un conteo en cero se rechaza');
  await pedir(P(), 'POST', '/api/asistencia/conteo', { grupo: 'Hermanos', valor: 50 });
  r = await pedir(P(), 'POST', '/api/asistencia/registro', { desdeConteo: true });
  ok(r.code === 409 && r.body.existe, 'Mismo culto el mismo día: avisa en vez de duplicar');
  r = await pedir(P(), 'POST', '/api/asistencia/registro', { desdeConteo: true, reemplazar: true });
  r = await pedir(P(), 'GET', '/api/asistencia');
  ok(r.body.registros.length === 1 && r.body.registros[0].conteos.Hermanos === 50, '…y si el usuario acepta, lo reemplaza');
  const reg = r.body.registros[0];
  await pedir(P(), 'POST', '/api/asistencia/registro', { fecha: '2026-11-01', culto: 'Culto de jóvenes', conteos: { Hermanos: 40, 'Niños': 3 } });
  await pedir(P(), 'POST', '/api/asistencia/registro', { fecha: '2026-11-08', culto: 'Culto de jóvenes', conteos: { Hermanos: 44 } });
  r = await pedir(P(), 'POST', '/api/asistencia/registro', { id: reg.id, fecha: reg.fecha, culto: reg.culto, conteos: { Hermanos: 52, Visitas: 4 }, nota: 'corregido' });
  ok(r.code === 200 && r.body.registro.id === reg.id && r.body.registro.conteos.Hermanos === 52, 'Corregir un registro guardado');
  r = await pedir(P(), 'POST', '/api/asistencia/registro', { fecha: '2026-13-45', culto: 'Culto dominical', conteos: { Hermanos: 1 } });
  ok(r.code === 400, 'Fecha imposible se rechaza');
  r = await pedir(P(), 'GET', '/api/asistencia.csv', null, true);
  const csv = r.body;
  ok(r.code === 200 && csv.charCodeAt(0) === 0xfeff && /text\/csv/.test(r.headers['content-type']) && /attachment/.test(r.headers['content-disposition']), 'Exportar a Excel (.csv con BOM para las tildes)');
  ok(csv.includes('IPUC Natania 6° Etapa · Distrito 8') && csv.includes('Fecha;Culto;Hermanos;Niños;Visitas;Total;Nota') && csv.includes('2026-11-01;Culto de jóvenes;40;3;0;43;'), 'El .csv trae la congregación, encabezados con «;» y los totales');
  ok(csv.indexOf('2026-11-01') < csv.indexOf('2026-11-08'), 'El .csv va en orden de fecha');
  r = await pedir(P(), 'PUT', '/api/asistencia/listas', { grupos: ['Hermanos', 'Niños', 'Visitas', 'Jóvenes', 'Hermanos'], cultos: ['Culto dominical', 'Vigilia'] });
  ok(r.code === 200 && r.body.grupos.length === 4 && r.body.cultos.length === 2, 'Cambiar grupos y cultos (sin repetidos)');
  r = await pedir(P(), 'PUT', '/api/asistencia/listas', { grupos: [], cultos: ['x'] });
  ok(r.code === 400, 'No deja quedarse sin grupos');
  r = await pedir(P(), 'DELETE', '/api/asistencia/registro?id=noexiste');
  ok(r.code === 404, 'Borrar un registro que no existe → 404');
  const nov8 = (await pedir(P(), 'GET', '/api/asistencia')).body.registros.find((x) => x.fecha === '2026-11-08');
  r = await pedir(P(), 'DELETE', '/api/asistencia/registro?id=' + nov8.id);
  ok(r.code === 200, 'Borrar un registro');
  await pedir(P(), 'POST', '/api/asistencia/conteo', { grupo: 'Jóvenes', delta: 5 });

  // ---------------------------------------------------------------- Vista de músicos
  console.log('\n🎸 Vista de músicos');
  r = await pedir(P(), 'GET', '/musicos', null, true);
  ok(r.code === 200 && /Músicos · PK-PENTECOSTAL/.test(r.body) && /acordes\.js/.test(r.body), '/musicos abre la página de los músicos');
  r = await pedir(P(), 'GET', '/acordes.js', null, true);
  ok(r.code === 200 && /PKAcordes/.test(r.body), 'La librería de acordes se sirve al navegador');
  r = await pedir(P(), 'POST', '/api/musicos', { libro: LIBRO, id: idRef, ti: 'Señor tú eres mi refugio' });
  ok(r.code === 200 && r.body.id === String(idRef), 'El panel avisa qué canción abrió');
  await pedir(P(), 'POST', '/api/vivo', { vivo: { tipo: 'cancion', titulo: 'Señor', texto: 'Señor tú eres mi refugio\nmi castillo fuerte', ref: 'Señor', cancion: { libro: LIBRO, id: idRef }, diapo: 0 } });
  let e = (await pedir(P(), 'GET', '/api/estado')).body;
  ok(e.vivo && e.vivo.cancion && e.vivo.cancion.id === String(idRef) && e.vivo.diapo === 0 && e.musicos && e.musicos.libro === LIBRO, 'Al proyectar, la canción va con su cancionero e id (los músicos la siguen)');
  await pedir(P(), 'POST', '/api/vivo', { vivo: { tipo: 'cancion', titulo: 'x', texto: 'y', cancion: { libro: 'x'.repeat(500), id: 'y'.repeat(500) }, diapo: -3 } });
  e = (await pedir(P(), 'GET', '/api/estado')).body;
  ok(e.vivo.cancion.libro.length === 120 && e.vivo.cancion.id.length === 40 && e.vivo.diapo === undefined, 'Datos de canción raros se recortan / ignoran');
  await pedir(P(), 'POST', '/api/vivo', { vivo: { tipo: 'biblia', titulo: 'Juan 3:16', texto: 'Porque…', ref: 'Juan 3:16' } });
  e = (await pedir(P(), 'GET', '/api/estado')).body;
  ok(!e.vivo.cancion, 'Un versículo no lleva canción');

  // ---------------------------------------------------------------- Reinicio: todo se conserva
  console.log('\n🔁 Reinicio del programa');
  await parar(s);
  s = await arrancar();
  ok(!!s.puerto, 'Vuelve a arrancar');
  r = await pedir(P(), 'GET', '/api/perfil');
  ok(r.body.pastor === 'Pastor Andrés Pérez' && r.body.horarios === 'Domingo 9:00\nMartes 7:00', 'El perfil se conserva');
  r = await pedir(P(), 'GET', '/api/asistencia');
  ok(r.body.registros.length === 2 && r.body.grupos.includes('Jóvenes') && r.body.cultos.join() === 'Culto dominical,Vigilia', 'El historial y las listas se conservan');
  ok(r.body.conteo.conteos['Jóvenes'] === 5, 'El conteo a medio culto no se pierde al cerrar el programa');
  can = (await pedir(P(), 'GET', '/api/cancionero/' + L)).body.find((x) => x.id === idRef);
  ok(can && /\[D\]Señor/.test(can.ac), 'Los acordes se conservan');
  ok(fs.existsSync(path.join(DATOS, 'BSPK', 'asistencia.json')), 'La asistencia vive en BSPK (entra en el respaldo)');
  // 💾 Respaldo .zip: lleva la asistencia y los acordes (nombres de archivo dentro del zip, sin comprimir el nombre)
  const zip = await new Promise((res) => http.get({ host: '127.0.0.1', port: P(), path: '/api/bspk/exportar' }, (rs) => { const b = []; rs.on('data', (c) => b.push(c)); rs.on('end', () => res({ code: rs.statusCode, buf: Buffer.concat(b) })); }));
  const nombres = zip.buf.toString('latin1');
  ok(zip.code === 200 && nombres.includes('BSPK/asistencia.json') && nombres.includes('cancioneros/acordes/Mi Cancionero.json'), 'El 💾 Respaldo .zip incluye la asistencia y los acordes');
  await parar(s);

  const errores = (s.out.match(/Error|TypeError|ReferenceError/g) || []).length;
  ok(errores === 0, 'Sin errores en la consola del servidor');
  try { fs.rmSync(DATOS, { recursive: true, force: true }); } catch (_) { /* nada */ }
  console.log(`\n${fallos ? '✘' : '✔'} ${total - fallos} de ${total} comprobaciones correctas`);
  process.exit(fallos ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
