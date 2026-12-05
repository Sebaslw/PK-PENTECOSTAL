// PK-PENTECOSTAL · Prueba de los puntos 5 a 8 (npm run probar-escena)
//   ✨ animaciones  🎨 temas de pantalla  🎮 juego de preguntas bíblicas  🎬 diseño (entrada de la letra) de cada canción
// Arranca el servidor real con una carpeta de datos temporal (no toca los datos del usuario), lo reinicia para
// comprobar que todo se conserva y lo vuelve a arrancar «como celular» para probar lo que puede hacer el público.
'use strict';
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const DATOS = fs.mkdtempSync(path.join(os.tmpdir(), 'pk escena ñ '));
let fallos = 0, total = 0;
const ok = (c, t) => { total++; console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) fallos++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function pedir(port, metodo, ruta, cuerpo, extra = {}) {
  return new Promise((res) => {
    const datos = cuerpo == null ? null : Buffer.isBuffer(cuerpo) ? cuerpo : Buffer.from(JSON.stringify(cuerpo));
    const r = http.request({ host: '127.0.0.1', port, path: ruta, method: metodo, headers: { 'Content-Type': 'application/json', ...(datos ? { 'Content-Length': datos.length } : {}), ...extra } }, (s) => {
      let d = ''; s.setEncoding('utf8'); s.on('data', (c) => (d += c));
      s.on('end', () => { let j = d; try { j = JSON.parse(d); } catch (_) { /* texto */ } res({ code: s.statusCode, body: j, headers: s.headers }); });
    });
    r.on('error', (e) => res({ code: 0, body: { error: e.message } }));
    if (datos) r.write(datos); r.end();
  });
}
async function arrancar(env2 = {}) {
  const env = { ...process.env, PK_DATA_ROOT: DATOS, PORT: String(19100 + Math.floor(Math.random() * 800)), PORT_WEB: '0', PK_CANC_ALT: path.join(DATOS, 'alt'), ...env2 };
  const ch = spawn(process.execPath, [path.join(RAIZ, 'PK-PENTECOSTAL', 'server.js')], { env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  ch.out = ''; ch.stdout.on('data', (d) => (ch.out += d)); ch.stderr.on('data', (d) => (ch.out += d));
  const m = await new Promise((res) => { ch.on('message', res); setTimeout(() => res(null), 30000); });
  ch.puerto = m && m.puerto;
  return ch;
}
const parar = (ch) => new Promise((res) => { ch.on('exit', res); try { ch.send({ tipo: 'apagar' }); } catch (_) { ch.kill(); } setTimeout(() => ch.kill(), 5000); });

(async () => {
  let s = await arrancar();
  ok(!!s.puerto, 'Servidor arranca con datos temporales (puerto ' + s.puerto + ')');
  if (!s.puerto) { console.log(s.out); process.exit(1); }
  const P = () => s.puerto;
  const estado = async () => (await pedir(P(), 'GET', '/api/estado')).body;
  let r;

  // ================================================================ 🎨 Temas
  console.log('\n🎨 Temas de pantalla');
  r = await pedir(P(), 'GET', '/api/temas');
  const ZONAS = r.body.zonas || [];
  ok(r.code === 200 && r.body.fabrica.length === 12, `12 temas de fábrica (${(r.body.fabrica || []).map((t) => t.nombre).join(', ')})`);
  ok(r.body.fabrica.every((t) => ZONAS.includes(t.estilo.zona) && /^#[0-9a-f]{6}$/i.test(t.estilo.color) && t.estilo.tema === t.id), 'Cada tema tiene zona válida, colores válidos y su identificador');
  ok(new Set(r.body.fabrica.map((t) => t.estilo.zona)).size === 7, 'Los temas usan las 7 zonas: ' + ZONAS.join(', '));
  ok(r.body.fabrica.every((t) => !('fondo' in t.estilo) && !('pantalla' in t.estilo) && !('lineasMax' in t.estilo)), 'Un tema nunca cambia el fondo, la resolución ni las líneas por diapositiva');
  const franja = r.body.fabrica.find((t) => t.id === 'franja');
  const fondoAntes = (await estado()).estilo.fondo;
  await pedir(P(), 'POST', '/api/estilo', { ...franja.estilo });
  let e = await estado();
  ok(e.estilo.zona === 'franja' && e.estilo.tema === 'franja' && e.estilo.zonaAcento === franja.estilo.zonaAcento, 'Aplicar «Franja inferior» cambia la zona y el acento');
  ok(JSON.stringify(e.estilo.fondo) === JSON.stringify(fondoAntes), 'Aplicar un tema deja el fondo como estaba');
  r = await pedir(P(), 'POST', '/api/temas', { nombre: '', estilo: { color: '#ffffff' } });
  ok(r.code === 400, 'Guardar un tema sin nombre: rechazado');
  r = await pedir(P(), 'POST', '/api/temas', { nombre: 'Culto de jóvenes', estilo: { ...e.estilo, color: 'rojo<script>', zona: 'inventada', pantalla: '1x1', fondo: { tipo: 'color', valor: 'red' } } });
  const tp = r.body.tema || { estilo: {} };
  ok(r.code === 200 && tp.nombre === 'Culto de jóvenes' && /^u[0-9a-f]{8}$/.test(tp.id), 'Guardar «Culto de jóvenes» como tema propio');
  ok(!('color' in tp.estilo) && !('zona' in tp.estilo) && !('pantalla' in tp.estilo) && !('fondo' in tp.estilo) && tp.estilo.zonaAcento === franja.estilo.zonaAcento, 'El tema guardado se limpia: sin colores inválidos, zonas inventadas, resolución ni fondo');
  r = await pedir(P(), 'POST', '/api/temas', { nombre: 'culto de JÓVENES', estilo: { color: '#00ff00' } });
  ok(r.body.tema && r.body.tema.id === tp.id && (await pedir(P(), 'GET', '/api/temas')).body.propios.length === 1, 'Guardar con el mismo nombre lo actualiza (no lo duplica)');
  await pedir(P(), 'POST', '/api/temas', { nombre: 'Para borrar', estilo: { color: '#123456' } });
  const borrar = (await pedir(P(), 'GET', '/api/temas')).body.propios.find((t) => t.nombre === 'Para borrar');
  r = await pedir(P(), 'DELETE', '/api/temas?id=' + borrar.id);
  ok(r.code === 200 && (await pedir(P(), 'GET', '/api/temas')).body.propios.length === 1, 'Eliminar un tema propio');
  ok((await pedir(P(), 'DELETE', '/api/temas?id=nada')).code === 404, 'Eliminar un tema que no existe: 404');

  // ================================================================ ✨ Animaciones
  console.log('\n✨ Animaciones');
  r = await pedir(P(), 'GET', '/api/animaciones');
  ok(r.code === 200 && r.body.fabrica.length === 10 && r.body.propias.length === 0 && r.body.alAire === null, `10 animaciones de fábrica, empieza apagada (${r.body.fabrica.map((a) => a.nombre).join(', ')})`);
  r = await pedir(P(), 'POST', '/api/animacion', { tipo: 'fuego', intensidad: 500, velocidad: 0.01, capa: 'detras' });
  e = await estado();
  ok(r.code === 200 && e.animacion && e.animacion.tipo === 'fuego' && e.animacion.capa === 'detras', 'Encender «Lenguas de fuego» detrás del texto');
  ok(e.animacion.intensidad === 100 && e.animacion.velocidad === 0.3 && e.animacion.color === '#ff8a00', 'Intensidad y velocidad se limitan (500 → 100, 0.01 → 0.3) y toma el color de fábrica');
  const id1 = e.animacion.id;
  await pedir(P(), 'POST', '/api/animacion', { intensidad: 40, color: '#00ff00' });
  e = await estado();
  ok(e.animacion.id === id1 && e.animacion.intensidad === 40 && e.animacion.color === '#00ff00', 'Cambiar intensidad y color en vivo sin reiniciar la animación');
  await pedir(P(), 'POST', '/api/animacion', { tipo: 'inventada' });
  ok((await estado()).animacion.tipo === 'fuego', 'Un tipo de animación inventado se ignora');
  await pedir(P(), 'POST', '/api/animacion', { quitar: true });
  ok((await estado()).animacion === null, 'Apagar la animación');
  await pedir(P(), 'POST', '/api/animacion', { tipo: 'nieve', soloAjustes: true });
  ok((await estado()).animacion === null && (await pedir(P(), 'GET', '/api/animaciones')).body.ajustes.tipo === 'nieve', 'Elegir otra con la animación apagada solo guarda el ajuste (no la enciende)');
  r = await pedir(P(), 'POST', '/api/animacion', { tipo: 'archivo' });
  ok(r.code === 400, 'Animación propia sin archivo: rechazada');
  r = await pedir(P(), 'PUT', '/api/animaciones/subir?nombre=virus.exe', Buffer.from('MZ'));
  ok(r.code === 400, 'Subir un .exe como animación: rechazado');
  const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(3000, 7)]);
  r = await pedir(P(), 'PUT', '/api/animaciones/subir?nombre=' + encodeURIComponent('Paloma ñ (alfa).webm'), webm);
  ok(r.code === 200 && r.body.nombre === 'Paloma ñ (alfa).webm', 'Subir una animación propia .webm (nombre con ñ y paréntesis)');
  r = await pedir(P(), 'PUT', '/api/animaciones/subir?nombre=' + encodeURIComponent('Paloma ñ (alfa).webm'), webm);
  ok(r.body.nombre === 'Paloma ñ (alfa) (1).webm', 'Subir otra con el mismo nombre no pisa la anterior');
  r = await pedir(P(), 'GET', '/animaciones/' + encodeURIComponent('Paloma ñ (alfa).webm'));
  ok(r.code === 200 && Number(r.headers['content-length'] || r.body.length) === webm.length, 'La animación propia se sirve completa');
  ok((await pedir(P(), 'GET', '/animaciones/..%2FBSPK%2Fconfig.json')).code === 404 && (await pedir(P(), 'GET', '/animaciones/../config.json')).code === 404, 'No deja leer archivos fuera de la carpeta de animaciones');
  r = await pedir(P(), 'POST', '/api/animacion', { tipo: 'archivo', archivo: 'Paloma ñ (alfa).webm', capa: 'encima' });
  e = await estado();
  ok(r.code === 200 && e.animacion.tipo === 'archivo' && e.animacion.url === '/animaciones/' + encodeURIComponent('Paloma ñ (alfa).webm'), 'Poner al aire la animación propia');
  await pedir(P(), 'DELETE', '/api/animaciones?nombre=' + encodeURIComponent('Paloma ñ (alfa).webm'));
  ok((await estado()).animacion === null && (await pedir(P(), 'GET', '/api/animaciones')).body.propias.length === 1, 'Eliminar la animación que está al aire la apaga');

  // ================================================================ 🎬 Diseño de la canción
  console.log('\n🎬 Entrada de la letra (diseño de cada canción)');
  const LIBRO = encodeURIComponent('Mi Cancionero');
  r = await pedir(P(), 'POST', '/api/cancionero/' + LIBRO, { ti: 'Prueba diseño', tono: 'G', le: 'Gloria a Dios\nen las alturas', di: { anim: 'palabras', vel: 9 } });
  const idD = r.body.cancion && r.body.cancion.id;
  ok(r.code === 200 && r.body.cancion.di && r.body.cancion.di.anim === 'palabras' && r.body.cancion.di.vel === 3, 'Guardar canción con «palabra por palabra» (velocidad 9 → 3)');
  let lista = (await pedir(P(), 'GET', '/api/cancionero/' + LIBRO)).body;
  ok(lista.find((x) => x.id === idD).di.anim === 'palabras', 'El cancionero devuelve el diseño de la canción');
  const archDis = path.join(DATOS, 'cancioneros', 'disenos', 'Mi Cancionero.json');
  ok(fs.existsSync(archDis) || fs.existsSync(path.join(DATOS, 'alt', 'disenos', 'Mi Cancionero.json')), 'Se guarda aparte en cancioneros/disenos (el .js del Proyektor no cambia)');
  await pedir(P(), 'POST', '/api/cancionero/' + LIBRO, { id: idD, ti: 'Prueba diseño', le: 'Gloria a Dios\nen las alturas', tono: 'A' });
  lista = (await pedir(P(), 'GET', '/api/cancionero/' + LIBRO)).body;
  ok(lista.find((x) => x.id === idD).di.anim === 'palabras', 'Editar sin mandar el diseño (celular viejo) no lo borra');
  await pedir(P(), 'POST', '/api/cancionero/' + LIBRO, { id: idD, ti: 'Prueba diseño', le: 'Gloria a Dios\nen las alturas', di: { anim: '<script>' } });
  lista = (await pedir(P(), 'GET', '/api/cancionero/' + LIBRO)).body;
  ok(!lista.find((x) => x.id === idD).di, 'Una animación inventada se descarta (queda «como en Estilo»)');
  await pedir(P(), 'POST', '/api/cancionero/' + LIBRO, { id: idD, ti: 'Prueba diseño', le: 'Gloria a Dios\nen las alturas', di: { anim: 'maquina', vel: 1 } });
  r = await pedir(P(), 'POST', '/api/vivo', { vivo: { tipo: 'cancion', texto: 'Gloria a Dios', anim: { anim: 'maquina', vel: 99 } } });
  e = await estado();
  ok(e.vivo.anim && e.vivo.anim.anim === 'maquina' && e.vivo.anim.vel === 3, 'Al proyectar, la diapositiva lleva la entrada de su canción (velocidad limitada)');
  await pedir(P(), 'POST', '/api/vivo', { vivo: { tipo: 'cancion', texto: 'x', anim: { anim: 'x"><img src=x>' } } });
  ok(!(await estado()).vivo.anim, 'Una entrada con caracteres raros no llega a la pantalla');
  await pedir(P(), 'POST', '/api/estilo', { animLetra: 'lineas', animVel: 1.4, animTodo: true });
  e = await estado();
  ok(e.estilo.animLetra === 'lineas' && e.estilo.animVel === 1.4 && e.estilo.animTodo === true, 'Entrada general en 🎨 Estilo (línea por línea, también Biblia)');
  await pedir(P(), 'DELETE', '/api/cancionero/' + LIBRO + '?id=' + idD);
  const dis = JSON.parse(fs.readFileSync(fs.existsSync(archDis) ? archDis : path.join(DATOS, 'alt', 'disenos', 'Mi Cancionero.json'), 'utf8'));
  ok(!dis[idD], 'Eliminar la canción borra también su diseño');

  // ================================================================ 🎮 Juego
  console.log('\n🎮 Juego de preguntas bíblicas');
  r = await pedir(P(), 'GET', '/api/juego');
  ok(r.code === 200 && r.body.total >= 130 && Object.keys(r.body.categorias).length === 8, `Banco de fábrica: ${r.body.total} preguntas en ${Object.keys(r.body.categorias).length - 1} categorías + «De la iglesia»`);
  const bancoOk = require(path.join(RAIZ, 'PK-PENTECOSTAL', 'lib', 'preguntas-biblicas.js')).PREGUNTAS;
  ok(bancoOk.every((q) => new Set([q.ok, ...q.mal]).size === 4 && q.p.endsWith('?') && [1, 2, 3].includes(q.dif)), 'Cada pregunta de fábrica: 4 opciones distintas, signo de pregunta y dificultad');
  r = await pedir(P(), 'POST', '/api/juego/preguntas', { lista: [{ p: '¿Cómo se llama nuestra iglesia?', ok: 'IPUC', mal: ['Otra', 'Ninguna', 'No sé'], ref: '', dif: 1 }, { p: 'Mala', ok: 'A', mal: ['A', 'B', 'C'] }] });
  ok(r.code === 200 && r.body.agregadas === 1 && r.body.descartadas === 1, 'Preguntas de la iglesia: agrega la buena y descarta la de opciones repetidas');
  r = await pedir(P(), 'POST', '/api/juego/partida', { cats: ['propias'], cantidad: 5, tiempo: 10, equipos: [] });
  ok(r.code === 200 && r.body.juego.total === 1, 'Juego solo con las preguntas de la iglesia');
  r = await pedir(P(), 'POST', '/api/juego/partida', { cats: ['ninos'], dif: 3, cantidad: 5 });
  ok(r.code === 400, 'Categoría y dificultad sin preguntas: avisa en vez de empezar vacío');
  r = await pedir(P(), 'POST', '/api/juego/partida', { titulo: 'Juego de <b>jóvenes</b>', cats: ['ninos', 'iglesia'], dif: 0, cantidad: 4, tiempo: 30, equipos: ['Rojo', 'Azul', '', 'Verde'], publico: true, autoRevelar: true });
  let J = r.body.juego;
  ok(r.code === 200 && J.fase === 'portada' && J.total === 4 && J.equipos.length === 3 && J.visible, 'Empezar juego: portada en pantalla, 4 preguntas, 3 equipos (la línea vacía no cuenta)');
  ok(!/</.test(J.titulo) && J.pregunta === null && J.correcta === null, 'El título se limpia y la portada no muestra preguntas');
  const unir = (nombre, equipo) => pedir(P(), 'POST', '/api/juego/unirse', { nombre, equipo });
  const a1 = (await unir('Ana', 0)).body, a2 = (await unir('ana', 1)).body;
  ok(a1.ok && a2.ok && a2.nombre === 'ana 2' && a1.token !== a2.token, 'Dos personas entran; el nombre repetido queda «ana 2»');
  ok((await unir('A', 0)).code === 400, 'Nombre de una letra: rechazado');
  ok((await pedir(P(), 'POST', '/api/juego/unirse', { token: a1.token })).body.nombre === 'Ana', 'Si recarga la página, vuelve a entrar con su misma cuenta');
  await pedir(P(), 'POST', '/api/juego/accion', { accion: 'siguiente' });
  e = await estado(); J = e.juego;
  const pq = J.pregunta || {};
  ok(J.fase === 'pregunta' && J.n === 1 && pq.o.length === 4 && J.inicio > 0, 'Primera pregunta en pantalla con 4 opciones y reloj');
  ok(J.correcta === null && pq.ref === '' && Object.keys(pq).sort().join() === 'cat,dif,o,p,qid,ref', 'La respuesta correcta NO viaja a los celulares antes de mostrarla');
  const act = (await pedir(P(), 'GET', '/api/juego/actual')).body;
  ok(act.qid === pq.qid && act.correcta >= 0 && act.correcta < 4, 'El computador del operador sí ve cuál es la correcta');
  ok((await pedir(P(), 'POST', '/api/juego/responder', { token: 'falso', qid: pq.qid, i: 0 })).code === 404, 'Responder con un token falso: rechazado');
  ok((await pedir(P(), 'POST', '/api/juego/responder', { token: a1.token, qid: 'otra', i: 0 })).code === 409, 'Responder una pregunta que no está en pantalla: rechazado');
  ok((await pedir(P(), 'POST', '/api/juego/responder', { token: a1.token, qid: pq.qid, i: 7 })).code === 400, 'Opción 7: rechazada');
  await pedir(P(), 'POST', '/api/juego/responder', { token: a1.token, qid: pq.qid, i: act.correcta });
  r = await pedir(P(), 'POST', '/api/juego/responder', { token: a1.token, qid: pq.qid, i: (act.correcta + 1) % 4 });
  ok(r.body.yaRespondio && r.body.i === act.correcta, 'No se puede cambiar la respuesta después de enviarla');
  await pedir(P(), 'POST', '/api/juego/responder', { token: a2.token, qid: pq.qid, i: (act.correcta + 1) % 4 });
  await sleep(1700);
  J = (await estado()).juego;
  ok(J.fase === 'respuesta' && J.correcta === act.correcta, 'Cuando todos respondieron, la respuesta se muestra sola');
  ok(J.conteo.reduce((x, y) => x + y, 0) === 2 && J.conteo[act.correcta] === 1, 'Cuenta cuántos eligieron cada opción');
  const y1 = (await pedir(P(), 'GET', '/api/juego/yo?token=' + a1.token)).body, y2 = (await pedir(P(), 'GET', '/api/juego/yo?token=' + a2.token)).body;
  ok(y1.puntos >= 150 && y1.puntos <= 200 && y1.ganados === y1.puntos && y1.puesto === 1, `Acertó rápido: ${y1.puntos} puntos (100 + rapidez), puesto 1`);
  ok(y2.puntos === 0 && y2.puesto === 2 && y2.de === 2, 'Falló: 0 puntos, puesto 2 de 2');
  ok(J.equipos[0].puntos === y1.puntos && J.equipos[1].puntos === 0, 'Los puntos del público suman a su equipo');
  await pedir(P(), 'POST', '/api/juego/accion', { accion: 'puntos', equipo: 2, delta: 100 });
  await pedir(P(), 'POST', '/api/juego/accion', { accion: 'puntos', equipo: 2, delta: 999999 });
  J = (await estado()).juego;
  ok(J.equipos[2].puntos === 1100, 'El operador suma puntos a un equipo (+100; un número exagerado se limita a +1000)');
  ok((await pedir(P(), 'POST', '/api/juego/accion', { accion: 'puntos', equipo: 9, delta: 5 })).code === 400, 'Equipo que no existe: rechazado');
  await pedir(P(), 'POST', '/api/juego/accion', { accion: 'tabla' });
  J = (await estado()).juego;
  ok(J.fase === 'tabla' && J.ranking[0].nombre === 'Ana', 'Tabla de puntos con el ranking');
  await pedir(P(), 'POST', '/api/juego/accion', { accion: 'siguiente' });
  J = (await estado()).juego;
  const q2 = J.pregunta.qid;
  ok(J.n === 2 && J.fase === 'pregunta', 'Siguiente pregunta');
  ok((await pedir(P(), 'POST', '/api/juego/responder', { token: a2.token, qid: pq.qid, i: 0 })).code === 409, 'Ya no se puede responder la pregunta anterior');
  await pedir(P(), 'POST', '/api/juego/accion', { accion: 'revelar' });
  ok((await estado()).juego.fase === 'respuesta', 'Mostrar la respuesta a mano');
  ok((await pedir(P(), 'POST', '/api/juego/responder', { token: a2.token, qid: q2, i: 0 })).code === 409, 'Después de mostrar la respuesta ya no se puede responder');
  for (let i = 0; i < 4; i++) await pedir(P(), 'POST', '/api/juego/accion', { accion: 'siguiente' });
  J = (await estado()).juego;
  ok(J.fase === 'final' && J.ranking.length === 2, 'Al pasar la última pregunta sale el final con el ganador');
  await pedir(P(), 'GET', '/api/estado?canal=2').then((x) => ok(x.body.juego && x.body.juego.visible === false, 'El juego sale solo en el visor 1 (los otros proyectores no lo muestran)'));
  // Reloj: se muestra sola al acabarse el tiempo
  await pedir(P(), 'POST', '/api/juego/partida', { cats: ['libros'], cantidad: 2, tiempo: 5, equipos: ['A', 'B'], publico: false });
  await pedir(P(), 'POST', '/api/juego/accion', { accion: 'siguiente' });
  await sleep(6200);
  J = (await estado()).juego;
  ok(J.fase === 'respuesta' && J.correcta != null, 'Al acabarse el tiempo (5 s) la respuesta sale sola');
  ok((await pedir(P(), 'POST', '/api/juego/unirse', { nombre: 'Pedro' })).code === 409, 'Juego solo por equipos: el público no puede entrar');
  await pedir(P(), 'POST', '/api/juego/accion', { accion: 'ocultar' });
  ok((await estado()).juego.visible === false, 'Ocultar el juego (vuelve la letra) sin perder los puntos');
  await pedir(P(), 'POST', '/api/juego/accion', { accion: 'terminar' });
  ok(!(await estado()).juego.fase, 'Cerrar el juego');
  ok((await pedir(P(), 'GET', '/juego')).code === 200 && /Juego bíblico/.test((await pedir(P(), 'GET', '/juego')).body), 'La página del público /juego abre');

  // ================================================================ Se conserva al reiniciar
  console.log('\n🔁 Reinicio');
  await parar(s);
  s = await arrancar();
  e = await estado();
  ok(e.estilo.zona === 'franja' && e.estilo.animLetra === 'lineas', 'El tema aplicado y la entrada de la letra se conservan al reiniciar');
  ok((await pedir(P(), 'GET', '/api/temas')).body.propios[0].nombre.toLowerCase() === 'culto de jóvenes', 'Los temas propios se conservan');
  ok((await pedir(P(), 'GET', '/api/juego')).body.propias.length === 1, 'Las preguntas de la iglesia se conservan');
  ok(e.animacion === null && (await pedir(P(), 'GET', '/api/animaciones')).body.ajustes.tipo === 'archivo', 'Al abrir el programa ninguna animación queda encendida sola (los ajustes sí se recuerdan)');
  await pedir(P(), 'POST', '/api/juego/partida', { cats: ['nt'], cantidad: 3, tiempo: 20, equipos: [], publico: true });
  await parar(s);

  // ================================================================ «Celular» sin vincular
  console.log('\n📱 Desde un celular del público (sin la clave del panel)');
  s = await arrancar({ PK_TEST_REMOTO: '1' });
  r = await pedir(P(), 'POST', '/api/juego/unirse', { nombre: 'María' });
  ok(r.code === 409, 'Un celular sin clave sí llega al juego (responde «no hay juego abierto», no «teléfono no vinculado»)');
  ok((await pedir(P(), 'POST', '/api/juego/partida', { cats: [] })).code === 403, 'Un celular sin clave NO puede empezar un juego');
  ok((await pedir(P(), 'POST', '/api/juego/accion', { accion: 'siguiente' })).code === 403, 'Un celular sin clave NO puede pasar las preguntas');
  ok((await pedir(P(), 'POST', '/api/animacion', { tipo: 'fuego' })).code === 403 && (await pedir(P(), 'POST', '/api/temas', { nombre: 'x', estilo: { color: '#000000' } })).code === 403, 'Ni encender animaciones ni guardar temas');
  const clave = JSON.parse(fs.readFileSync(path.join(DATOS, 'BSPK', 'config.json'), 'utf8')).movil.clave;
  r = await pedir(P(), 'POST', '/api/juego/partida', { cats: ['nt'], cantidad: 2, tiempo: 20, equipos: ['A'], publico: true }, { 'X-PK-Clave': clave });
  ok(r.code === 200, 'Un celular vinculado (con la clave) sí maneja el juego');
  ok((await pedir(P(), 'GET', '/api/juego/actual', null, { 'X-PK-Clave': clave })).code === 403, 'La respuesta correcta solo se ve en el computador');
  r = await pedir(P(), 'POST', '/api/juego/unirse', { nombre: 'María', equipo: 0 });
  ok(r.code === 200 && r.body.token, 'Ahora el público entra desde su celular sin vincularlo');
  await pedir(P(), 'POST', '/api/juego/accion', { accion: 'siguiente' }, { 'X-PK-Clave': clave });
  const qid = (await estado()).juego.pregunta.qid;
  ok((await pedir(P(), 'POST', '/api/juego/responder', { token: r.body.token, qid, i: 1 })).code === 200, '… y responde');
  const muchos = await Promise.all(Array.from({ length: 60 }, (_, i) => pedir(P(), 'POST', '/api/juego/unirse', { nombre: 'Jugador ' + i })));
  ok(muchos.every((x) => x.code === 200) && (await estado()).juego.jugadores === 61, '60 celulares entrando a la vez: entran todos');
  await parar(s);

  try { fs.rmSync(DATOS, { recursive: true, force: true }); } catch (_) { /* nada */ }
  console.log(`\n${fallos ? '✘' : '✔'} ${total - fallos} de ${total} comprobaciones correctas`);
  process.exit(fallos ? 1 : 0);
})();
