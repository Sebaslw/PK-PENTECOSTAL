// PK-PENTECOSTAL · Pruebas de las funciones nuevas (npm run probar-extras)
// Presentaciones, música, karaoke, ruleta, chat, notas, títulos de los Salmos, fondos por sección y sonidos
// de fábrica. Usa una carpeta de datos temporal: no toca BSPK.
'use strict';
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');

const SERVER = path.join(__dirname, '..', 'PK-PENTECOSTAL', 'server.js');
const TMP = fs.mkdtempSync(path.join(require('os').tmpdir(), 'pk-extras-'));
let PORT = 0;
function pedir(metodo, p, cuerpo, tipo = 'application/json') {
  return new Promise((ok) => {
    const datos = cuerpo == null ? null : Buffer.isBuffer(cuerpo) ? cuerpo : Buffer.from(JSON.stringify(cuerpo));
    const r = http.request({ host: '127.0.0.1', port: PORT, path: p, method: metodo, timeout: 60000, headers: datos ? { 'Content-Type': tipo, 'Content-Length': datos.length } : {} }, (res) => {
      const t = []; res.on('data', (c) => t.push(c));
      res.on('end', () => { const b = Buffer.concat(t); let j = null; try { j = JSON.parse(b.toString('utf8')); } catch (_) { /* no es JSON */ } ok({ code: res.statusCode, json: j, buf: b, tipo: res.headers['content-type'] || '' }); });
    });
    r.on('error', (e) => ok({ code: 0, json: null, error: e.message }));
    if (datos) r.write(datos);
    r.end();
  });
}
let fallos = 0;
const ok = (c, t) => { console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) fallos++; };
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const datos = path.join(TMP, 'datos');
  const ch = spawn(process.execPath, [SERVER], { env: { ...process.env, PK_DATA_ROOT: datos, PORT_WEB: '0', PORT: '8961', PORT_PROYECTOR: '8962' }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  let out = ''; ch.stdout.on('data', (d) => (out += d)); ch.stderr.on('data', (d) => (out += d));
  const listo = await new Promise((r) => { ch.on('message', r); setTimeout(() => r(null), 20000); });
  if (!listo || !listo.puerto) { console.log('No arrancó:', out); process.exit(1); }
  PORT = listo.puerto;
  console.log('Servidor de prueba en el puerto ' + PORT);

  // ---------- Estilo por defecto
  const est = (await pedir('GET', '/api/estado')).json;
  ok(est.estilo.tituloSalmo === true, 'Estilo: «Título de los Salmos» encendido de fábrica');
  ok(est.estilo.fondosSeccion && est.estilo.fondosSeccion.on === false, 'Estilo: fondos por sección apagados de fábrica');
  ok(est.musica === null && Array.isArray(est.chat) && est.ruleta && est.ruleta.visible === false, 'Estado trae música, chat y ruleta');

  // ---------- Fondo por sección
  await pedir('POST', '/api/estilo', { fondosSeccion: { on: true, biblia: { tipo: 'color', valor: '#112233' } } });
  let e2 = (await pedir('GET', '/api/estado')).json.estilo.fondosSeccion;
  ok(e2.on && e2.biblia.valor === '#112233' && e2.cancion === null, 'Fondo por sección: se guarda el de la Biblia');
  await pedir('POST', '/api/estilo', { fondosSeccion: { biblia: null } });
  e2 = (await pedir('GET', '/api/estado')).json.estilo.fondosSeccion;
  ok(e2.biblia === null && e2.on === true, 'Fondo por sección: se puede quitar');

  // ---------- Títulos de los Salmos
  const rv = (await pedir('GET', '/api/salmos-titulos?v=RV1960')).json;
  ok(rv['3'] && /Absalón/.test(rv['3']) && rv['23'] === 'Salmo de David.', 'Títulos de los Salmos RV1960 (Sal 3, Sal 23)');
  ok(Object.keys((await pedir('GET', '/api/salmos-titulos?v=NVI')).json).length > 100, 'Títulos de los Salmos NVI');
  ok(Object.keys((await pedir('GET', '/api/salmos-titulos?v=KJV')).json).length === 0, 'KJV sin títulos (no se inventan)');
  await pedir('POST', '/api/vivo', { vivo: { tipo: 'biblia', titulo: 'Salmos 23:1', texto: 'Jehová es mi pastor', ref: 'Salmos 23:1', encabezado: 'Salmo de David.' } });
  ok((await pedir('GET', '/api/estado')).json.vivo.encabezado === 'Salmo de David.', 'El versículo al aire lleva el título del Salmo');

  // ---------- Notas
  const notas = (await pedir('GET', '/api/notas')).json;
  ok(Array.isArray(notas) && notas.some((n) => n.titulo === 'Orden del culto'), 'Notas de fábrica (Orden del culto…) → ' + notas.length);
  const nuevas = [{ titulo: 'Avisos del domingo', cuerpo: 'Bautismos a las 3 p. m.' }, ...notas];
  const g = await pedir('PUT', '/api/notas', nuevas);
  ok(g.code === 200 && g.json.length === notas.length + 1 && g.json[0].id, 'Guardar nota nueva (con id)');
  await espera(600);
  const cfg = JSON.parse(fs.readFileSync(path.join(datos, 'BSPK', 'config.json'), 'utf8'));
  ok(cfg.notas && cfg.notas[0].titulo === 'Avisos del domingo', 'Las notas quedan en BSPK/config.json (entran en el respaldo)');

  // ---------- Presentaciones
  const pres = await pedir('POST', '/api/presentaciones', { nombre: 'Informe misionero' });
  const id = pres.json && pres.json.id;
  ok(pres.code === 200 && /^[a-z0-9]{6,30}$/.test(id || ''), 'Crear presentación');
  const png = fs.readFileSync(path.join(__dirname, '..', 'PK-PENTECOSTAL', 'public', 'icono-64.png'));
  for (const n of ['002.png', '001.png', '010.png']) await pedir('PUT', `/api/presentaciones/diapositiva?id=${id}&nombre=${n}`, png, 'image/png');
  const lista = (await pedir('GET', '/api/presentaciones')).json;
  const p1 = lista.find((x) => x.id === id);
  ok(p1 && p1.diapositivas.length === 3 && /001\.png$/.test(p1.diapositivas[0]) && /010\.png$/.test(p1.diapositivas[2]), 'Diapositivas en orden (001, 002, 010)');
  const img = await pedir('GET', p1.diapositivas[0]);
  ok(img.code === 200 && img.tipo.startsWith('image/png') && img.buf.length === png.length, 'La diapositiva se sirve como imagen');
  ok((await pedir('PUT', `/api/presentaciones/diapositiva?id=${id}&nombre=x.exe`, png)).code === 400, 'Rechaza archivos que no son imágenes');
  ok((await pedir('GET', '/presentaciones/' + id + '/..%2F..%2Fconfig.json')).code !== 200, 'No deja salir de la carpeta de la presentación');
  await pedir('POST', '/api/vivo', { vivo: { tipo: 'imagen', imagen: p1.diapositivas[1], texto: '', titulo: 'Informe' } });
  ok((await pedir('GET', '/api/estado')).json.vivo.imagen === p1.diapositivas[1], 'Proyectar una diapositiva (vivo.imagen)');
  await pedir('POST', '/api/vivo', { vivo: { tipo: 'imagen', imagen: 'https://otro.sitio/x.png', texto: '' } });
  ok(!(await pedir('GET', '/api/estado')).json.vivo.imagen, 'No acepta imágenes de afuera');
  const ppt = await pedir('PUT', `/api/presentaciones/office?id=${id}&nombre=roto.pptx`, Buffer.from('esto no es un pptx'));
  ok((ppt.code === 422 && ppt.json.sinConversor) || (ppt.code === 200 && ppt.json.con), 'PowerPoint: se convierte con ' + ((ppt.json && ppt.json.con) || '—') + ' o explica cómo pasarlo a PDF → ' + ppt.code + ' ' + JSON.stringify(ppt.json).slice(0, 120));
  ok((await pedir('PUT', '/api/presentaciones?id=' + id, { nombre: 'Informe 2026' })).code === 200 && (await pedir('GET', '/api/presentaciones')).json.find((x) => x.id === id).nombre === 'Informe 2026', 'Cambiar el nombre');
  ok((await pedir('DELETE', '/api/presentaciones?id=' + id)).code === 200 && !fs.existsSync(path.join(datos, 'BSPK', 'presentaciones', id)), 'Eliminar presentación (y su carpeta)');
  const vend = await pedir('GET', '/vendor/pdfjs/pdf.min.mjs');
  ok(vend.code === 200 && /javascript/.test(vend.tipo), 'pdf.js se sirve como módulo JavaScript');

  // ---------- Música
  const wav = fs.readFileSync(path.join(__dirname, '..', 'PK-PENTECOSTAL', 'obs', 'sonidos-pk', 'PK Whoosh.wav'));
  const s1 = await pedir('PUT', '/api/musica/subir?nombre=' + encodeURIComponent('Alabanza 1.wav'), wav, 'audio/wav');
  const s2 = await pedir('PUT', '/api/musica/subir?nombre=' + encodeURIComponent('Alabanza 2.wav'), wav, 'audio/wav');
  ok(s1.code === 200 && s2.code === 200, 'Subir dos pistas');
  ok((await pedir('PUT', '/api/musica/subir?nombre=virus.exe', wav)).code === 400, 'Rechaza archivos que no son de audio');
  const ml = (await pedir('GET', '/api/musica')).json;
  ok(ml.pistas.length === 2 && ml.proyector === false, 'Lista de música (y avisa que no hay proyector abierto)');
  await pedir('POST', '/api/musica', { accion: 'play', url: s1.json.url });
  let m = (await pedir('GET', '/api/estado')).json.musica;
  ok(m && m.estado === 'play' && m.nombre === 'Alabanza 1.wav' && m.volumen === 80, 'Reproducir una pista');
  ok((await pedir('GET', '/api/estado?canal=2')).json.musica === null, 'La música suena solo en el visor 1 (no doble)');
  await pedir('POST', '/api/musica', { accion: 'duracion', id: m.id, duracion: 0.9 });
  await pedir('POST', '/api/musica', { accion: 'fin', id: m.id });
  m = (await pedir('GET', '/api/estado')).json.musica;
  ok(m && m.nombre === 'Alabanza 2.wav', 'Al terminar sigue con la siguiente');
  await pedir('POST', '/api/musica', { accion: 'ajustes', volumen: 35, repetir: 'una' });
  await pedir('POST', '/api/musica', { accion: 'fin', id: m.id });
  const m2 = (await pedir('GET', '/api/estado')).json.musica;
  ok(m2 && m2.nombre === 'Alabanza 2.wav' && m2.volumen === 35, 'Repetir la misma y volumen');
  await pedir('POST', '/api/musica', { accion: 'pausa' });
  ok((await pedir('GET', '/api/estado')).json.musica.estado === 'pausa', 'Pausa');
  await pedir('POST', '/api/musica', { accion: 'play' });
  await pedir('POST', '/api/musica', { accion: 'desvanecer', ms: 600 });
  ok(!!(await pedir('GET', '/api/estado')).json.musica.fade, 'Bajar suave: empieza a bajar');
  await espera(900);
  ok((await pedir('GET', '/api/estado')).json.musica.estado === 'pausa', 'Bajar suave: queda en pausa');
  ok((await pedir('POST', '/api/musica', { accion: 'play', url: '/musica/no-existe.mp3' })).code === 400, 'No reproduce una pista que no existe');
  await pedir('POST', '/api/musica', { accion: 'quitar' });
  ok((await pedir('GET', '/api/estado')).json.musica === null, 'Parar la música');

  // ---------- Karaoke
  const k = 'Corario IPUC castilla|12';
  await pedir('PUT', '/api/karaoke', { k, pista: s1.json.url, tiempos: [0, 12.5, 8, 30] });
  const kd = (await pedir('GET', '/api/karaoke?k=' + encodeURIComponent(k))).json;
  ok(kd.pista === s1.json.url && JSON.stringify(kd.tiempos) === '[0,12.5,12.5,30]', 'Karaoke: pista y tiempos guardados (siempre en orden)');
  await pedir('POST', '/api/musica', { accion: 'play', url: s1.json.url, karaoke: k });
  m = (await pedir('GET', '/api/estado')).json.musica;
  ok(m.karaoke === k, 'Karaoke: la pista suena marcada como karaoke');
  await pedir('POST', '/api/musica', { accion: 'fin', id: m.id });
  ok((await pedir('GET', '/api/estado')).json.musica === null, 'Karaoke: al terminar la pista no sigue con otra canción');
  await pedir('POST', '/api/vivo', { vivo: { tipo: 'cancion', texto: 'Letra', titulo: 'x', kara: { de: 0, a: 12.5 } } });
  ok((await pedir('GET', '/api/estado')).json.vivo.kara.a === 12.5, 'Karaoke: la diapositiva lleva su tramo (barra de avance)');
  ok((await pedir('DELETE', '/api/musica?nombre=' + encodeURIComponent('Alabanza 2.wav'))).code === 200 && (await pedir('GET', '/api/musica')).json.pistas.length === 1, 'Quitar una pista');

  // ---------- Ruleta
  ok((await pedir('POST', '/api/ruleta', { accion: 'mostrar', items: ['Solo uno'] })).code === 400, 'Ruleta: pide al menos 2 opciones');
  const nombres = ['María', 'José', 'Pedro'];
  await pedir('POST', '/api/ruleta', { accion: 'mostrar', titulo: 'Sorteo', items: nombres, sinRepetir: true });
  let r = (await pedir('GET', '/api/estado')).json.ruleta;
  ok(r.visible && r.items.length === 3 && r.titulo === 'Sorteo', 'Ruleta en pantalla');
  ok((await pedir('GET', '/api/estado?canal=2')).json.ruleta.visible === false, 'Ruleta solo en el visor 1');
  const gi = await pedir('POST', '/api/ruleta', { accion: 'girar' });
  r = gi.json.ruleta;
  ok(gi.code === 200 && r.giro && r.giro.i >= 0 && r.giro.i < 3 && r.ganadores.length === 1 && r.ganadores[0].texto === nombres[r.giro.i], 'Girar: el servidor elige un ganador → ' + (r.ganadores[0] || {}).texto);
  ok((await pedir('POST', '/api/ruleta', { accion: 'girar' })).code === 409, 'No se puede girar mientras gira');
  // Sin repetir: forzar el fin del giro y girar hasta agotar
  const vistos = new Set([r.giro.i]);
  for (let n = 0; n < 2; n++) {
    await espera(r.giro.inicio + r.giro.dur - Date.now() + 50);
    const x = await pedir('POST', '/api/ruleta', { accion: 'girar' }); r = x.json.ruleta; vistos.add(r.giro.i);
  }
  ok(vistos.size === 3, 'Sin repetir: salen los 3 sin repetirse');
  await espera(r.giro.inicio + r.giro.dur - Date.now() + 50);
  ok((await pedir('POST', '/api/ruleta', { accion: 'girar' })).code === 409, 'Sin repetir: avisa cuando ya salieron todos');
  await pedir('POST', '/api/ruleta', { accion: 'reiniciar' });
  ok((await pedir('GET', '/api/estado')).json.ruleta.ganadores.length === 0, 'Reiniciar la ruleta');
  await pedir('PUT', '/api/ruleta/config', { listas: [{ nombre: 'Jóvenes', items: ['A', 'B', ' ', 'C'] }] });
  const rc = (await pedir('GET', '/api/ruleta/config')).json;
  ok(rc.listas.length === 1 && rc.listas[0].items.length === 3, 'Guardar listas de la ruleta');
  await pedir('POST', '/api/ruleta', { accion: 'ocultar' });
  ok((await pedir('GET', '/api/estado')).json.ruleta.visible === false, 'Quitar la ruleta de la pantalla');

  // ---------- Chat
  await pedir('POST', '/api/chat', { de: 'Pastor', texto: 'Pon el Salmo 23 por favor' });
  await pedir('POST', '/api/chat', { de: 'Computador', texto: 'Listo' });
  const chat = (await pedir('GET', '/api/estado')).json.chat;
  ok(chat.length === 2 && chat[0].de === 'Pastor' && chat[0].cel === false && chat[1].id > chat[0].id, 'Chat: mensajes en orden');
  ok((await pedir('POST', '/api/chat', { texto: '   ' })).code === 400, 'Chat: no manda mensajes vacíos');
  for (let i = 0; i < 45; i++) await pedir('POST', '/api/chat', { de: 'x', texto: 'm' + i });
  ok((await pedir('GET', '/api/chat')).json.length === 40, 'Chat: guarda solo los últimos 40');
  await pedir('DELETE', '/api/chat');
  ok((await pedir('GET', '/api/chat')).json.length === 0, 'Chat: borrar todo');

  // ---------- Sonidos de fábrica para los stingers
  const stg = (await pedir('GET', '/api/stingers')).json;
  ok(stg.recursos.sonidos.includes('PK Entrada.wav') && stg.recursos.sonidos.length >= 10, 'Sonidos de fábrica en la biblioteca de stingers → ' + stg.recursos.sonidos.length);
  ok(stg.stingers[0].soundIn && stg.stingers[0].soundIn.src === 'lib:sonidos/PK Entrada.wav', 'Los stingers de fábrica ya traen sonido');
  const so = await pedir('GET', '/obs-lib/sonidos/' + encodeURIComponent('PK Entrada.wav'));
  ok(so.code === 200 && so.tipo.startsWith('audio/wav'), 'El sonido se sirve');
  // Si el usuario borra uno, no vuelve
  fs.unlinkSync(path.join(datos, 'obs', 'biblioteca', 'sonidos', 'PK Bajada.wav'));

  await espera(700); // los ajustes se guardan 300 ms después del último cambio
  ch.kill(); await new Promise((r) => ch.on('exit', r));
  const ch2 = spawn(process.execPath, [SERVER], { env: { ...process.env, PK_DATA_ROOT: datos, PORT_WEB: '0', PORT: '8961', PORT_PROYECTOR: '8962' }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  const l2 = await new Promise((rr) => { ch2.on('message', rr); setTimeout(() => rr(null), 20000); });
  PORT = l2.puerto;
  // En una carpeta de desarrollo con biblioteca OBS propia (ignorada por git y fuera del instalador), el servidor
  // vuelve a copiar desde ella lo que falte: ahí el sonido reaparece con razón y esta prueba no aplica.
  if (fs.existsSync(path.join(path.dirname(SERVER), 'obs', 'biblioteca', 'sonidos', 'PK Bajada.wav'))) console.log('  · Sonido borrado: prueba omitida (esta carpeta trae su propia biblioteca OBS)');
  else ok(!fs.existsSync(path.join(datos, 'obs', 'biblioteca', 'sonidos', 'PK Bajada.wav')), 'Un sonido de fábrica borrado no vuelve a aparecer');
  ok((await pedir('GET', '/api/notas')).json[0].titulo === 'Avisos del domingo', 'Las notas siguen después de reiniciar');
  ok((await pedir('GET', '/api/ruleta/config')).json.listas.length === 1, 'Las listas de la ruleta siguen después de reiniciar');
  ok((await pedir('GET', '/api/karaoke?k=' + encodeURIComponent(k))).json.tiempos.length === 4, 'Los tiempos del karaoke siguen después de reiniciar');
  ch2.kill(); await new Promise((rr) => ch2.on('exit', rr));

  if (/Error inesperado|Promesa rechazada/.test(out)) { console.log(out); fallos++; }
  try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (_) { /* nada */ }
  console.log(fallos ? `\n✘ ${fallos} prueba(s) fallaron` : '\n✔ Todas las pruebas de las funciones nuevas pasaron');
  process.exit(fallos ? 1 : 0);
})();
