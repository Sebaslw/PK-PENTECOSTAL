// PK-PENTECOSTAL · Prueba del panel real y de la pantalla (npm run probar-escena)
//   🎨 temas y zonas  ✨ animaciones  🎬 entrada de la letra  🎮 juego (panel, pantalla y celular del público)
// Abre el panel, la salida del proyector y la página /juego en Electron (dibujo fuera de pantalla) con datos
// temporales y hace lo que haría el operador y el público. Guarda capturas.
'use strict';
const { app, BrowserWindow } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const CAPTURAS = process.env.PK_CAPTURAS || fs.mkdtempSync(path.join(os.tmpdir(), 'pk-capturas-'));
let fallos = 0, total = 0;
const ok = (c, t) => { total++; console.log((c ? '  ✔ ' : '  ✘ ') + t); if (!c) fallos++; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pk-esc-ud-')));
app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'pk esc panel '));
  const srv = spawn(process.env.PK_NODE || 'node', [path.join(RAIZ, 'PK-PENTECOSTAL', 'server.js')], { env: { ...process.env, PK_DATA_ROOT: datos, PORT_WEB: '0', PORT: String(19800 + Math.floor(Math.random() * 90)), PK_TEST_IPS: '192.168.1.50', ELECTRON_RUN_AS_NODE: '' }, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
  let salidaSrv = ''; srv.stdout.on('data', (d) => (salidaSrv += d)); srv.stderr.on('data', (d) => (salidaSrv += d));
  let m = null; srv.on('message', (x) => { if (!m) m = x; });
  for (let t = 0; !m && t < 300; t++) await sleep(100);
  if (!m) { console.log('El servidor no arrancó\n' + salidaSrv); app.exit(1); return; }
  const P = m.puerto, BASE = `http://127.0.0.1:${P}`;
  const api = async (ruta, op = {}) => { const r = await fetch(BASE + ruta, { ...op, headers: { 'Content-Type': 'application/json' }, body: op.body ? JSON.stringify(op.body) : undefined }); return r.json(); };
  const estado = () => api('/api/estado');

  const errores = [];
  const ventana = (w, h, zoom = 1) => {
    const v = new BrowserWindow({ show: false, width: w, height: h, webPreferences: { offscreen: true, backgroundThrottling: false, zoomFactor: zoom } });
    v.webContents.on('console-message', (e, nivel, msg, linea, fuente) => { if (nivel >= 3) errores.push(`${msg} (${fuente}:${linea})`); });
    return v;
  };
  const win = ventana(1500, 950);
  const js = (c, w = win) => w.webContents.executeJavaScript(c).catch((e) => ({ error: String(e) }));
  const esperar = async (fn, ms = 10000) => { for (let t = 0; t < ms / 120; t++) { const r = await fn(); if (r && !r.error) return r; await sleep(120); } return null; };
  const foto = async (nombre, w = win) => { try { const img = await w.webContents.capturePage(); fs.writeFileSync(path.join(CAPTURAS, nombre + '.png'), img.toPNG()); } catch (_) { /* sin captura */ } };
  const clic = (sel, w = win) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.click(); return true; })()`, w);
  const valor = (sel, v, w = win) => js(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return false; e.value = ${JSON.stringify(v)}; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`, w);

  try {
    await win.loadURL(BASE + '/?quedarse=1');
    await esperar(() => js(`document.querySelectorAll('#bibVersion option').length > 0 && /versículos/.test(document.querySelector('#cSub').textContent)`));
    await sleep(800);
    await js(`document.getElementById('bienvenida')?.remove(); window.__conf = window.confirm; window.confirm = () => true; window.__prompt = window.prompt; 1`);

    // ================================================================ 🎨 Temas
    console.log('\n🎨 Temas en la pestaña Estilo');
    await clic('#tabs [data-tab="estilo"]');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#temasGrid .tema').length === 12`))), 'La pestaña Estilo muestra los 12 temas con su miniatura');
    ok(await js(`[...document.querySelectorAll('#temasGrid .tema-mini')].every((m) => m.querySelector('.tm-t'))`), 'Cada tema tiene vista previa con texto de ejemplo');
    await clic('#temasGrid [data-tema="marco"]');
    await esperar(async () => (await estado()).estilo.zona === 'marco');
    let st = await estado();
    ok(st.estilo.zona === 'marco' && st.estilo.fuente === 'Lato', 'Clic en «Marco dorado» → zona marco y letra Lato');
    ok(!!(await esperar(() => js(`document.querySelector('#temasGrid [data-tema="marco"]').classList.contains('sel')`))), 'El tema elegido queda resaltado');
    ok(await js(`document.querySelector('#formEstilo [data-k="zona"]').value === 'marco'`), 'Los controles de Estilo muestran la zona del tema');
    await foto('01-estilo-temas');
    await valor('#formEstilo [data-k="zonaOpacidad"]', '70');
    ok(!!(await esperar(async () => (await estado()).estilo.tema === '', 3000)), 'Cambiar algo a mano quita el resaltado del tema (ya es un diseño propio)');
    await js(`window.prompt = () => 'Mi tema de prueba'; 1`);
    await clic('#btnGuardarTema');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#temasGrid .tema').length === 13 && /Mi tema de prueba/.test(document.querySelector('#temasGrid').textContent)`))), '💾 Guardar mi diseño como tema → aparece con ⭐');
    await clic('#temasGrid [data-borrar]');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#temasGrid .tema').length === 12`))), 'Eliminar el tema propio');

    // ================================================================ Salida del proyector
    const sal = ventana(1600, 900);
    await sal.loadURL(BASE + '/pantalla');
    await sleep(1800);
    await api('/api/estilo', { method: 'POST', body: { pantalla: 'auto' } });
    const temas = (await api('/api/temas')).fabrica;
    console.log('\n🖥️ Temas en la pantalla');
    await api('/api/vivo', { method: 'POST', body: { vivo: { tipo: 'cancion', texto: 'Cantaré de tu amor por siempre\noh Señor, tu fidelidad\nanunciaré a las naciones', ref: 'Salmos 89:1' } } });
    for (const id of ['clasico', 'franja', 'tarjeta', 'marco', 'cine', 'lateral', 'titular', 'pentecostes']) {
      const t = temas.find((x) => x.id === id);
      await api('/api/estilo', { method: 'POST', body: { ...t.estilo, animLetra: 'ninguna' } });
      await api('/api/vivo', { method: 'POST', body: { vivo: { tipo: 'biblia', texto: '[[1]] Las misericordias de Jehová cantaré perpetuamente; de generación en generación haré notoria tu fidelidad con mi boca.', ref: 'Salmos 89:1 · RV1960' } } });
      await sleep(1300);
      const r = await js(`(() => {
        const z = document.querySelector('#zona'), s = document.querySelector('#stage .slide.in'), b = s && s.querySelector('.box');
        if (!s || !b) return { sin: true };
        const rb = b.getBoundingClientRect(), d = z.querySelector('.zd'), rz = d ? d.getBoundingClientRect() : null;
        const txt = s.querySelector('.txt').getBoundingClientRect();
        const dentro = (a, c) => a.left >= c.left - 2 && a.right <= c.right + 2 && a.top >= c.top - 2 && a.bottom <= c.bottom + 2;
        return { on: z.classList.contains('on'), hayZona: !!d, txtEnCaja: dentro(txt, rb), cajaEnZona: rz ? dentro(rb, { left: rz.left, right: rz.right, top: rz.top, bottom: rz.bottom }) || ${JSON.stringify(id)} === 'cine' : true, alto: txt.height };
      })()`, sal);
      const conZona = t.estilo.zona !== 'centro';
      ok(r && !r.sin && r.on === conZona && r.hayZona === conZona && r.txtEnCaja && r.cajaEnZona && r.alto > 40, `«${t.nombre}»: ${conZona ? 'zona ' + t.estilo.zona + ' dibujada y ' : ''}el texto cabe dentro`);
      await foto('1' + ['clasico', 'franja', 'tarjeta', 'marco', 'cine', 'lateral', 'titular', 'pentecostes'].indexOf(id) + '-tema-' + id, sal);
    }
    await api('/api/vivo', { method: 'POST', body: { vivo: null } });
    await sleep(900);
    ok(await js(`!document.querySelector('#zona').classList.contains('on')`, sal), 'Sin texto al aire, la zona (franja, tarjeta…) se esconde');

    // ================================================================ 🎬 Entrada de la letra
    console.log('\n🎬 Entrada de la letra');
    await api('/api/estilo', { method: 'POST', body: { ...temas.find((x) => x.id === 'clasico').estilo } });
    const letra = 'Grande es tu fidelidad\noh Dios, mi Padre\nno hay sombra de duda\nen tu amor';
    for (const [anim, sel] of [['lineas', '.txt.an-lineas .l'], ['palabras', '.txt .an-w'], ['maquina', '.txt .an-c'], ['zoom', '.txt.an-zoom .l'], ['desenfoque', '.txt.an-desenfoque .l'], ['brillo', '.txt.an-brillo .l'], ['subir', '.txt.an-subir .l']]) {
      await api('/api/estilo', { method: 'POST', body: { animLetra: anim, animVel: 1.5 } });
      await api('/api/vivo', { method: 'POST', body: { vivo: { tipo: 'cancion', texto: letra + '\n' + anim } } });
      await sleep(350);
      const empieza = await js(`(() => { const e = [...document.querySelectorAll('#stage .slide.in ${sel}')]; if (!e.length) return -1; return +getComputedStyle(e[e.length - 1]).opacity; })()`, sal);
      if (anim === 'palabras') await foto('20-letra-palabras-a-mitad', sal);
      await sleep(4200);
      const termina = await js(`(() => { const e = [...document.querySelectorAll('#stage .slide.in ${sel}')]; return e.length ? +getComputedStyle(e[e.length - 1]).opacity : -1; })()`, sal);
      ok(empieza >= 0 && empieza < 0.5 && termina === 1, `«${anim}»: la última parte empieza escondida (${empieza.toFixed ? empieza.toFixed(2) : empieza}) y termina visible`);
    }
    const textoIgual = await js(`[...document.querySelectorAll('#stage .slide.in .txt .l')].map((l) => l.textContent).join(' ').replace(/\\s+/g, ' ').trim()`, sal);
    ok(textoIgual === (letra.replace(/\n/g, ' ') + ' subir').replace(/\s+/g, ' '), 'Animar no cambia ni una letra del texto');
    await api('/api/estilo', { method: 'POST', body: { animLetra: 'palabras', animTodo: false } });
    await api('/api/vivo', { method: 'POST', body: { vivo: { tipo: 'biblia', texto: '[[1]] En el principio creó Dios los cielos y la tierra.', ref: 'Génesis 1:1' } } });
    await sleep(600);
    ok(await js(`!document.querySelector('#stage .slide.in .an-w') && !!document.querySelector('#stage .slide.in sup')`, sal), 'Sin «también la Biblia», el versículo sale de una vez (y conserva su número)');
    await api('/api/estilo', { method: 'POST', body: { animTodo: true } });
    await api('/api/vivo', { method: 'POST', body: { vivo: { tipo: 'biblia', texto: '[[2]] Y la tierra estaba desordenada y vacía.', ref: 'Génesis 1:2' } } });
    await sleep(600);
    ok(await js(`!!document.querySelector('#stage .slide.in .an-w') && document.querySelector('#stage .slide.in sup').textContent === '2' && !document.querySelector('#stage .slide.in sup .an-w')`, sal), 'Con «también la Biblia» el versículo entra palabra por palabra; el número del versículo no se parte');
    await api('/api/estilo', { method: 'POST', body: { animLetra: 'ninguna', animTodo: false } });

    // Diseño propio de una canción (editor)
    await clic('#tabs [data-tab="canciones"]'); await sleep(300);
    await clic('#btnNuevaCancion'); await sleep(400);
    await valor('#edTi', 'Prueba diseño zoom'); await valor('#edLe', 'Primera línea con zoom\nSegunda línea');
    await js(`document.querySelector('#edDiBox').open = true; 1`);
    await valor('#edDiAnim', 'zoom'); await sleep(200);
    ok(await js(`!!document.querySelector('#edDiVista .an-zoom') && /Zoom/.test(document.querySelector('#edDiResumen').textContent)`), 'Editor: 🎬 Diseño de la canción con vista previa animada');
    await foto('21-editor-diseno');
    await clic('#edGuardar');
    const song = await esperar(async () => (await api('/api/cancionero/' + encodeURIComponent('Mi Cancionero'))).find((x) => x.ti === 'Prueba diseño zoom'));
    ok(song && song.di && song.di.anim === 'zoom', 'Guardar → la canción queda con entrada «zoom»');
    await js(`window.PK.abrirCancion(${JSON.stringify({ ...(song || {}), libro: 'Mi Cancionero' })}); window.PK.proyectar && window.PK.proyectar(0); 1`);
    await sleep(500);
    if (!(await estado()).vivo) await clic('#items .slide[data-i="0"]');
    await sleep(500);
    st = await estado();
    ok(st.vivo && st.vivo.anim && st.vivo.anim.anim === 'zoom', 'Al proyectar esa canción, la pantalla recibe su entrada propia');
    ok(!!(await esperar(() => js(`!!document.querySelector('#stage .slide.in .txt.an-zoom')`, sal), 3000)), 'La pantalla la anima con zoom aunque el Estilo diga «de una vez»');
    await clic('#tabs [data-tab="canciones"]');
    await js(`(() => { const s = ${JSON.stringify(song || {})}; return 1; })()`);
    // Reabrir el editor carga el diseño
    await js(`document.querySelector('#cActions [data-act="editar"]')?.click(); 1`); await sleep(400);
    ok(await js(`document.querySelector('#edDiAnim').value === 'zoom'`), 'Al volver a editarla, el editor muestra su diseño');
    await js(`document.querySelector('#dlgCancion').close('cancel'); 1`);

    // ================================================================ ✨ Animaciones
    console.log('\n✨ Animaciones');
    await api('/api/vivo', { method: 'POST', body: { vivo: { tipo: 'texto', texto: '¡Bienvenidos a la casa de Dios!' } } });
    await clic('#tabs [data-tab="fondos"]'); await sleep(300);
    await js(`document.querySelector('#animBox').open = true; 1`);
    ok(!!(await esperar(() => js(`document.querySelectorAll('#animGrid button').length === 10`))), 'Pestaña Fondos → ✨ Animación en pantalla con 10 animaciones');
    await clic('#animGrid [data-anim="fuego"]'); await sleep(500);
    ok((await estado()).animacion === null, 'Tocar una animación con todo apagado solo la elige (no sale sola al aire)');
    await clic('#animOn');
    ok(!!(await esperar(async () => ((await estado()).animacion || {}).tipo === 'fuego')), '▶ Encender → «Lenguas de fuego» al aire');
    ok(!!(await esperar(() => js(`document.querySelector('#animEstado').classList.contains('on')`))), 'El panel muestra «● al aire»');
    await foto('30-panel-animaciones');
    for (const tipo of ['luces', 'destellos', 'fuego', 'lluvia', 'rayos', 'estrellas', 'nieve', 'confeti', 'burbujas', 'palomas']) {
      await clic(`#animGrid [data-anim="${tipo}"]`);
      await esperar(async () => ((await estado()).animacion || {}).tipo === tipo, 3000);
      await sleep(1600);
      const pix = await js(`(() => { const c = document.querySelector('#anim canvas'); if (!c) return -1; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4 * 7) if (d[i] > 8) n++; return n; })()`, sal);
      const capa = await js(`getComputedStyle(document.querySelector('#anim')).zIndex`, sal);
      ok(pix > 40 && capa === '4', `«${tipo}» se dibuja en la pantalla (${pix} puntos visibles) encima del texto`);
      if (['fuego', 'rayos', 'lluvia', 'confeti'].includes(tipo)) await foto('3' + ['fuego', 'rayos', 'lluvia', 'confeti'].indexOf(tipo) + '-anim-' + tipo, sal);
    }
    await valor('#animCapa', 'detras');
    ok(!!(await esperar(() => js(`getComputedStyle(document.querySelector('#anim')).zIndex === 'auto'`, sal), 3000)), '«Detrás del texto» → la animación pasa detrás de la letra');
    await valor('#animInt', '90');
    ok(!!(await esperar(async () => ((await estado()).animacion || {}).intensidad === 90, 3000)), 'Mover la intensidad cambia la animación en vivo');
    await clic('#animOff');
    ok(!!(await esperar(() => js(`!document.querySelector('#anim').classList.contains('on') && !document.querySelector('#anim canvas')`, sal), 3000)), '⏹ Apagar → desaparece de la pantalla y deja de dibujar');

    // ================================================================ 🎮 Juego
    console.log('\n🎮 Juego de preguntas bíblicas');
    await clic('#tabs [data-tab="ruleta"]'); await sleep(300);
    ok(/Juegos/.test(await js(`document.querySelector('#tabs [data-tab="ruleta"]').textContent`)), 'La pestaña ahora se llama 🎮 Juegos');
    await clic('#juegoSeg [data-j="preguntas"]');
    ok(!!(await esperar(() => js(`!document.querySelector('#pregBox').classList.contains('off') && document.querySelector('#rulBox').classList.contains('off') && document.querySelectorAll('#jpCats input').length === 8`))), '❓ Preguntas bíblicas: 8 categorías para elegir (ruleta escondida)');
    await js(`document.querySelectorAll('#jpCats input').forEach((x) => (x.checked = ['ninos', 'milagros'].includes(x.value))); 1`);
    await valor('#jpTitulo', 'Juego de la escuela dominical'); await valor('#jpCant', '3'); await valor('#jpTiempo', '30'); await valor('#jpEq', 'Rojo\nAzul');
    await clic('#jpEmpezar');
    ok(!!(await esperar(async () => ((await estado()).juego || {}).fase === 'portada')), '🎮 Empezar juego → portada en la pantalla');
    ok(!!(await esperar(() => js(`document.querySelector('#juego').classList.contains('on') && !!document.querySelector('#juego .j-qr svg') && /192\\.168\\.1\\.50/.test(document.querySelector('#juego .j-url').textContent)`, sal), 6000)), 'La portada muestra el código QR para jugar con el celular');
    await foto('40-juego-portada', sal);
    // Celular del público
    const cel = ventana(390, 844);
    await cel.loadURL(BASE + '/juego');
    ok(!!(await esperar(() => js(`!!document.querySelector('#nom') && document.querySelectorAll('#eq option').length === 2`, cel))), 'Celular: pide el nombre y deja elegir equipo');
    await valor('#nom', 'Samuel', cel); await valor('#eq', '1', cel);
    await clic('#entrar', cel);
    ok(!!(await esperar(() => js(`/Listo, Samuel/.test(document.body.textContent)`, cel))), 'Celular: «¡Listo, Samuel!» esperando la primera pregunta');
    ok(!!(await esperar(() => js(`/👥 1 jugador/.test(document.querySelector('#juego').textContent)`, sal), 4000)), 'La pantalla cuenta 1 jugador');
    await foto('41-celular-entrar', cel);
    await clic('#jpSig');
    ok(!!(await esperar(async () => ((await estado()).juego || {}).fase === 'pregunta')), '▶ Primera pregunta');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#jpPreg .jp-op').length === 4 && document.querySelectorAll('#jpPreg .jp-op.ok').length === 1`))), 'El operador ve la pregunta y cuál es la correcta (marcada)');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#juego .j-op').length === 4 && !document.querySelector('#juego .j-op.ok') && !!document.querySelector('#juego .j-reloj')`, sal))), 'La pantalla muestra 4 opciones de colores y el reloj, SIN marcar la correcta');
    ok(!!(await esperar(() => js(`document.querySelectorAll('.op').length === 4`, cel))), 'El celular muestra los 4 botones');
    await foto('42-juego-pregunta', sal);
    await foto('43-celular-pregunta', cel);
    const correcta = await js(`[...document.querySelectorAll('#jpPreg .jp-op')].findIndex((x) => x.classList.contains('ok'))`);
    await clic(`.op[data-i="${correcta}"]`, cel);
    ok(!!(await esperar(() => js(`/Respuesta enviada/.test(document.body.textContent)`, cel))), 'El celular responde: «✔ Respuesta enviada»');
    ok(!!(await esperar(async () => ((await estado()).juego || {}).fase === 'respuesta', 4000)), 'Como respondieron todos, la respuesta sale sola');
    ok(!!(await esperar(() => js(`!!document.querySelector('#juego .j-op.ok') && document.querySelectorAll('#juego .j-op.mal').length === 3`, sal))), 'La pantalla marca la correcta ✔ y apaga las demás');
    ok(!!(await esperar(() => js(`/¡Correcto!/.test(document.body.textContent) && /puntos/.test(document.body.textContent)`, cel))), 'El celular dice «¡Correcto!» con los puntos ganados');
    await foto('44-juego-respuesta', sal);
    await foto('45-celular-correcto', cel);
    await clic('#jpEquipos [data-eq="0"][data-pts="100"]');
    ok(!!(await esperar(async () => ((await estado()).juego.equipos[0] || {}).puntos === 100)), '+100 al equipo Rojo desde el panel');
    await clic('#jpJuego [data-acc="tabla"]');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#juego .j-equipos.grande .j-eq').length === 2 && /Samuel/.test(document.querySelector('#juego .j-rank').textContent)`, sal))), '🏆 Tabla de puntos: equipos con barras y ranking del público');
    await foto('46-juego-tabla', sal);
    await clic('#jpJuego [data-acc="final"]');
    ok(!!(await esperar(() => js(`/🏆/.test(document.querySelector('#juego .j-tit').textContent)`, sal))), '🎉 Final con el ganador y confeti');
    await sleep(700);
    await foto('47-juego-final', sal);
    await clic('#jpJuego [data-acc="ocultar"]');
    ok(!!(await esperar(() => js(`!document.querySelector('#juego').classList.contains('on')`, sal))), '🙈 Ocultar el juego devuelve la pantalla normal');
    await clic('#jpJuego [data-acc="terminar"]');
    ok(!!(await esperar(() => js(`document.querySelector('#jpJuego').classList.contains('hidden')`))), '⏹ Cerrar juego');
    ok(!!(await esperar(() => js(`/Todavía no hay un juego/.test(document.body.textContent)`, cel))), 'El celular avisa que no hay juego');
    // Preguntas de la iglesia
    await js(`document.querySelector('#jpPropiasBox').open = true; 1`);
    await valor('#jpP', '¿En qué ciudad está nuestra iglesia?'); await valor('#jpOk', 'San Andrés'); await valor('#jpM1', 'Cali'); await valor('#jpM2', 'Bogotá'); await valor('#jpM3', 'Medellín');
    await clic('#jpAgregar');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#jpPropias .jp-propia').length === 1`))), '⭐ Agregar una pregunta de la iglesia');
    await valor('#jpImport', '¿Pregunta 1? | Sí | No | Tal vez | Nunca\n¿Pregunta 2? | Uno | Dos | Tres | Cuatro | Juan 1:1\nlínea mala');
    await clic('#jpImportar');
    ok(!!(await esperar(() => js(`document.querySelectorAll('#jpPropias .jp-propia').length === 3`))), '📋 Pegar varias a la vez (la línea mala se ignora)');
    await foto('48-panel-juego');
    cel.destroy();

    // ================================================================ Inglés
    console.log('\n🌐 Inglés');
    await api('/api/idioma', { method: 'POST', body: { idioma: 'en-US' } }); await sleep(900);
    ok(await js(`document.querySelector('#tabs [data-tab="ruleta"] .tl').textContent === 'Games'`), 'Pestaña «Games»');
    await clic('#tabs [data-tab="estilo"]'); await sleep(300);
    ok(/Screen themes/.test(await js(`document.querySelector('#formEstilo').textContent`)) && /Golden frame/.test(await js(`document.querySelector('#temasGrid').textContent`)), 'Temas en inglés («Screen themes», «Golden frame»)');
    await api('/api/idioma', { method: 'POST', body: { idioma: 'es' } }); await sleep(600);

    await js(`window.confirm = window.__conf; window.prompt = window.__prompt; 1`);
    ok(errores.length === 0, 'Panel, pantalla y celular sin errores en la consola' + (errores.length ? ': ' + errores.slice(0, 5).join(' | ') : ''));
  } catch (e) { ok(false, 'Excepción: ' + (e.stack || e)); }
  console.log(`\nCapturas: ${CAPTURAS}`);
  console.log(`${fallos ? '✘' : '✔'} ${total - fallos} de ${total} comprobaciones del panel correctas`);
  try { srv.send({ tipo: 'apagar' }); } catch (_) { srv.kill(); }
  setTimeout(() => app.exit(fallos ? 1 : 0), 800);
});
