// PK-PENTECOSTAL · Funciones nuevas (actualización de noviembre 2026)
//   📊 Presentaciones (PowerPoint / PDF / imágenes)   🎶 Música de fondo   🎤 Karaoke
//   🎡 Ruleta / sorteo   💬 Chat entre operadores   📝 Notas guardadas   📖 Títulos de los Salmos
//   🔊 Sonidos de fábrica para los stingers
// Todo lo del usuario vive en BSPK/ (presentaciones/, musica/ y config.json), así entra en el respaldo .zip.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const AUDIO_EXT = ['.mp3', '.m4a', '.ogg', '.wav', '.aac', '.flac', '.opus'];
const IMG_PRES = ['.jpg', '.jpeg', '.png', '.webp'];
const OFFICE_EXT = ['.pptx', '.ppt', '.pps', '.ppsx', '.odp'];

const NOTAS_FABRICA = () => [
  { titulo: 'Orden del culto', cuerpo: 'Orden del culto\n\n1. Oración de apertura\n2. Alabanzas\n3. Lectura de la Palabra\n4. Predicación\n5. Ofrendas y anuncios\n6. Oración final' },
  { titulo: 'Avisos de la semana', cuerpo: 'Avisos de la semana\n\nMartes: culto de oración · 7:00 p. m.\nJueves: estudio bíblico · 7:00 p. m.\nSábado: reunión de jóvenes · 4:00 p. m.\nDomingo: escuela dominical · 9:00 a. m.' },
  { titulo: 'Puntos de la predicación', cuerpo: 'Tema de hoy\n\n1. La fe que obedece\n\n2. La fe que espera\n\n3. La fe que vence' },
  { titulo: 'Bienvenida', cuerpo: '¡Bienvenidos a la casa de Dios!\n\n«Yo me alegré con los que me decían: A la casa de Jehová iremos.» Salmos 122:1' },
].map((n, i) => ({ id: 'n' + (i + 1), ...n, t: Date.now() }));

module.exports = function crearExtras(c) {
  const { state, config, saveConfig, broadcast, readBody, sendJSON, serveFile, safeJoin, BSPK, RES_ROOT, APP_DIR, OBS_LIB, clients } = c;
  const PRES = path.join(BSPK, 'presentaciones');
  const MUS = path.join(BSPK, 'musica');
  const uid = () => Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n);
  const limpiarNombre = (n) => path.basename(String(n || '')).replace(/[^\w.\- ()áéíóúñÁÉÍÓÚÑüÜ]/g, '_').slice(0, 120);

  // ---------------------------------------------------------------- Estado en vivo
  state.musica = null;   // { url, nombre, estado, pos, t, id, volumen, duracion, karaoke, fade }
  state.chat = [];       // últimos mensajes { id, de, texto, t, cel }
  state.ruleta = { visible: false, titulo: '', items: [], ganadores: [], giro: null, sonido: true, confeti: true, sinRepetir: false };
  if (!config.musica) config.musica = { volumen: 80, repetir: 'lista', aleatorio: false };
  if (!config.ruleta) config.ruleta = { listas: [], titulo: '¡Sorteo!', sinRepetir: true, sonido: true, confeti: true, ultima: '' };
  if (!config.karaoke || typeof config.karaoke !== 'object') config.karaoke = {};
  if (!Array.isArray(config.notas)) config.notas = NOTAS_FABRICA();
  for (const k of ['sonido', 'confeti', 'sinRepetir']) state.ruleta[k] = config.ruleta[k] !== false;
  state.ruleta.titulo = config.ruleta.titulo || '';

  // ---------------------------------------------------------------- Utilidades
  function recibirArchivo(req, destino, limite) {
    return new Promise((ok, mal) => {
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      const ws = fs.createWriteStream(destino);
      let size = 0, roto = false;
      req.on('data', (ch) => {
        size += ch.length;
        if (size > limite && !roto) { roto = true; req.unpipe(ws); ws.destroy(); fs.unlink(destino, () => {}); mal(new Error('El archivo es demasiado grande')); }
      });
      req.pipe(ws);
      ws.on('finish', () => { if (!roto) ok(size); });
      ws.on('error', (e) => { if (!roto) { roto = true; mal(e); } });
      req.on('error', (e) => { if (!roto) { roto = true; mal(e); } });
    });
  }
  const libre = (dir, nombre) => {
    const ext = path.extname(nombre);
    let dest = path.join(dir, nombre), n = 1;
    while (fs.existsSync(dest)) dest = path.join(dir, `${path.basename(nombre, ext)} (${n++})${ext}`);
    return dest;
  };
  const hayProyector = () => [...clients].some((r) => /^\/(proyector|visor)\b/.test(r._pagina || ''));

  // ================================================================ 📊 PRESENTACIONES
  const metaDe = (id) => path.join(PRES, id, 'meta.json');
  const idValido = (id) => /^[a-z0-9]{6,30}$/.test(String(id || ''));
  function leerPres(id) { try { return JSON.parse(fs.readFileSync(metaDe(id), 'utf8')); } catch (_) { return null; } }
  function guardarPres(m) { fs.mkdirSync(path.join(PRES, m.id), { recursive: true }); fs.writeFileSync(metaDe(m.id) + '.tmp', JSON.stringify(m, null, 1)); fs.renameSync(metaDe(m.id) + '.tmp', metaDe(m.id)); }
  const urlPres = (id, f) => `/presentaciones/${id}/${encodeURIComponent(f)}`;
  function listarPres() {
    let ids = [];
    try { ids = fs.readdirSync(PRES).filter(idValido); } catch (_) { return []; }
    return ids.map(leerPres).filter(Boolean).map((m) => ({ ...m, diapositivas: m.diapositivas.map((f) => urlPres(m.id, f)) }))
      .sort((a, b) => b.creada - a.creada);
  }
  // Las imágenes de las diapositivas, en orden, desde la carpeta (lo que haya exportado PowerPoint)
  function releerDiapositivas(m) {
    const dir = path.join(PRES, m.id);
    const nat = (a, b) => a.localeCompare(b, 'es', { numeric: true });
    m.diapositivas = fs.readdirSync(dir).filter((f) => IMG_PRES.includes(path.extname(f).toLowerCase())).sort(nat);
    guardarPres(m);
    return m;
  }
  // PowerPoint (Windows, si está instalado): exporta cada diapositiva como imagen 1920 px
  function convertirConPowerPoint(entrada, salidaDir) {
    return new Promise((ok) => {
      if (process.platform !== 'win32') return ok(false);
      const ps = [
        "$ErrorActionPreference='Stop'",
        'try {',
        '  $pp = New-Object -ComObject PowerPoint.Application',
        '  $p = $pp.Presentations.Open($env:PK_PPT_IN, -1, 0, 0)',
        '  $w = 1920; $h = [int](1920 * $p.PageSetup.SlideHeight / $p.PageSetup.SlideWidth)',
        '  $i = 0; foreach ($s in $p.Slides) { $i++; $s.Export((Join-Path $env:PK_PPT_OUT ("{0:D3}.png" -f $i)), "PNG", $w, $h) }',
        '  $p.Close(); if ($pp.Presentations.Count -eq 0) { $pp.Quit() }',
        '  Write-Output "OK $i"',
        '} catch { Write-Output ("ERR " + $_.Exception.Message) }',
      ].join('\n');
      require('child_process').execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', ps],
        { timeout: 240000, windowsHide: true, env: { ...process.env, PK_PPT_IN: entrada, PK_PPT_OUT: salidaDir } },
        (err, out) => { const s = String(out || ''); ok(/OK [1-9]/.test(s) ? true : false); });
    });
  }
  // LibreOffice (Windows, Mac o Linux): la convierte a PDF y el panel dibuja las páginas
  function buscarSoffice() {
    const c = process.platform === 'win32'
      ? [process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean).map((d) => path.join(d, 'LibreOffice', 'program', 'soffice.exe'))
      : process.platform === 'darwin' ? ['/Applications/LibreOffice.app/Contents/MacOS/soffice'] : ['/usr/bin/soffice', '/usr/bin/libreoffice', '/snap/bin/libreoffice', '/usr/local/bin/soffice'];
    return c.find((f) => { try { return fs.statSync(f).isFile(); } catch (_) { return false; } }) || null;
  }
  function convertirConLibreOffice(entrada, salidaDir) {
    return new Promise((ok) => {
      const so = buscarSoffice();
      if (!so) return ok(null);
      require('child_process').execFile(so, ['--headless', '--norestore', '--convert-to', 'pdf', '--outdir', salidaDir, entrada], { timeout: 240000, windowsHide: true }, () => {
        const pdf = path.join(salidaDir, path.basename(entrada, path.extname(entrada)) + '.pdf');
        ok(fs.existsSync(pdf) ? pdf : null);
      });
    });
  }

  async function rutasPres(req, res, p, url) {
    if (p === '/api/presentaciones' && req.method === 'GET') return sendJSON(res, listarPres());
    if (p === '/api/presentaciones' && req.method === 'POST') { // nueva (vacía): luego se suben las diapositivas
      const b = await readBody(req);
      const m = { id: uid(), nombre: txt(b.nombre, 120).trim() || 'Presentación', creada: Date.now(), diapositivas: [] };
      guardarPres(m);
      return sendJSON(res, { ok: true, id: m.id });
    }
    const id = url.searchParams.get('id') || '';
    if (p.startsWith('/api/presentaciones') && !idValido(id)) return sendJSON(res, { error: 'Presentación inválida' }, 400);
    const m = leerPres(id);
    if (p.startsWith('/api/presentaciones') && !m) return sendJSON(res, { error: 'La presentación ya no existe' }, 404);
    if (p === '/api/presentaciones' && req.method === 'PUT') { // cambiar el nombre
      const b = await readBody(req);
      m.nombre = txt(b.nombre, 120).trim() || m.nombre; guardarPres(m);
      return sendJSON(res, { ok: true });
    }
    if (p === '/api/presentaciones' && req.method === 'DELETE') {
      fs.rmSync(path.join(PRES, id), { recursive: true, force: true });
      return sendJSON(res, { ok: true });
    }
    if (p === '/api/presentaciones/diapositiva' && req.method === 'PUT') { // una imagen (página del PDF o imagen suelta)
      const n = limpiarNombre(url.searchParams.get('nombre'));
      if (!n || !IMG_PRES.includes(path.extname(n).toLowerCase())) return sendJSON(res, { error: 'Use imágenes .jpg, .png o .webp' }, 400);
      const dest = libre(path.join(PRES, id), n);
      try { await recibirArchivo(req, dest, 40 * 1024 * 1024); } catch (e) { return sendJSON(res, { error: e.message }, 400); }
      releerDiapositivas(m);
      return sendJSON(res, { ok: true, total: m.diapositivas.length });
    }
    if (p === '/api/presentaciones/office' && req.method === 'PUT') { // PowerPoint (.pptx…)
      const n = limpiarNombre(url.searchParams.get('nombre'));
      const ext = path.extname(n).toLowerCase();
      if (!OFFICE_EXT.includes(ext)) return sendJSON(res, { error: 'Use un archivo de PowerPoint (.pptx, .ppt) o .odp' }, 400);
      const dir = path.join(PRES, id);
      const entrada = path.join(dir, 'original' + ext);
      try { await recibirArchivo(req, entrada, 400 * 1024 * 1024); } catch (e) { return sendJSON(res, { error: e.message }, 400); }
      let r = { ok: false };
      if (await convertirConPowerPoint(entrada, dir)) { releerDiapositivas(m); r = { ok: true, total: m.diapositivas.length, con: 'PowerPoint' }; }
      else {
        const pdf = await convertirConLibreOffice(entrada, dir);
        if (pdf) r = { ok: true, pdf: urlPres(id, path.basename(pdf)), con: 'LibreOffice' };
      }
      try { fs.rmSync(entrada, { force: true }); } catch (_) { /* nada */ }
      if (!r.ok) {
        return sendJSON(res, { error: 'Para abrir PowerPoint aquí se necesita Microsoft PowerPoint o LibreOffice (gratis) en este computador. '
          + 'También puede guardarla como PDF (en PowerPoint: Archivo → Guardar como → PDF; en Canva o Google Presentaciones: Descargar → PDF) y subir ese PDF.', sinConversor: true }, 422);
      }
      return sendJSON(res, r);
    }
    return false;
  }

  // ================================================================ 🎶 MÚSICA DE FONDO (y pistas de karaoke)
  function listarMusica() {
    let l = [];
    try { l = fs.readdirSync(MUS).filter((f) => AUDIO_EXT.includes(path.extname(f).toLowerCase())); } catch (_) { return []; }
    return l.sort((a, b) => a.localeCompare(b, 'es', { numeric: true })).map((f) => {
      let tam = 0; try { tam = fs.statSync(path.join(MUS, f)).size; } catch (_) { /* nada */ }
      return { nombre: f, url: '/musica/' + encodeURIComponent(f), tam };
    });
  }
  const posM = (m, ahora = Date.now()) => (m.estado === 'play' ? m.pos + (ahora - m.t) / 1000 : m.pos);
  let fadeTimer = null;
  function tocar(url, extra = {}) {
    const pista = listarMusica().find((x) => x.url === url);
    if (!pista) throw new Error('Esa pista ya no está en la biblioteca de música');
    clearTimeout(fadeTimer);
    const ahora = Date.now();
    state.musica = { url, nombre: pista.nombre, estado: 'play', pos: 0, t: ahora, id: ahora, volumen: config.musica.volumen, duracion: 0, karaoke: extra.karaoke || '', fade: null };
  }
  function siguiente(delta = 1, porFin = false) {
    const m = state.musica; if (!m) return;
    const lista = listarMusica();
    if (m.karaoke) { if (porFin) state.musica = null; return; } // la pista del karaoke no sigue con otra
    if (porFin && config.musica.repetir === 'una') { m.pos = 0; m.t = Date.now(); m.estado = 'play'; return; }
    let i = lista.findIndex((x) => x.url === m.url);
    if (config.musica.aleatorio && lista.length > 1) {
      let j; do { j = crypto.randomInt(lista.length); } while (j === i);
      i = j;
    } else {
      i += delta;
      if (i >= lista.length) { if (porFin && config.musica.repetir === 'no') { state.musica = null; return; } i = 0; }
      if (i < 0) i = lista.length - 1;
    }
    if (lista[i]) tocar(lista[i].url); else state.musica = null;
  }

  async function rutasMusica(req, res, p, url) {
    if (p === '/api/musica' && req.method === 'GET') return sendJSON(res, { pistas: listarMusica(), cfg: config.musica, proyector: hayProyector() });
    if (p === '/api/musica/subir' && req.method === 'PUT') {
      const n = limpiarNombre(url.searchParams.get('nombre'));
      if (!n || !AUDIO_EXT.includes(path.extname(n).toLowerCase())) return sendJSON(res, { error: 'Use canciones .mp3, .m4a, .ogg, .wav, .aac o .flac' }, 400);
      fs.mkdirSync(MUS, { recursive: true });
      const dest = libre(MUS, n);
      try { await recibirArchivo(req, dest, 300 * 1024 * 1024); } catch (e) { return sendJSON(res, { error: e.message }, 400); }
      return sendJSON(res, { ok: true, nombre: path.basename(dest), url: '/musica/' + encodeURIComponent(path.basename(dest)) });
    }
    if (p === '/api/musica' && req.method === 'DELETE') {
      const n = limpiarNombre(url.searchParams.get('nombre'));
      const f = n && safeJoin(MUS, n);
      if (!f || !fs.existsSync(f)) return sendJSON(res, { error: 'Pista no encontrada' }, 404);
      if (state.musica && state.musica.nombre === n) state.musica = null;
      fs.unlinkSync(f); broadcast();
      return sendJSON(res, { ok: true });
    }
    if (p === '/api/musica' && req.method === 'POST') {
      const b = await readBody(req);
      const ahora = Date.now();
      const m = state.musica;
      const num = (x, a, z) => Math.min(z, Math.max(a, +x || 0));
      try {
        switch (b.accion) {
          case 'play':
            if (b.url) tocar(String(b.url), { karaoke: txt(b.karaoke, 200) });
            else if (m && m.estado !== 'play') { if (m.duracion && m.pos >= m.duracion - 0.05) m.pos = 0; m.t = ahora; m.estado = 'play'; }
            break;
          case 'pausa': if (m && m.estado === 'play') { m.pos = posM(m, ahora); m.t = ahora; m.estado = 'pausa'; } break;
          case 'ir': if (m) { m.pos = num(b.pos, 0, m.duracion || 86400); m.t = ahora; } break;
          case 'siguiente': siguiente(1); break;
          case 'anterior': if (m && posM(m, ahora) > 4) { m.pos = 0; m.t = ahora; } else siguiente(-1); break;
          case 'quitar': clearTimeout(fadeTimer); state.musica = null; break;
          case 'fin': if (m && +b.id === m.id) siguiente(1, true); break;
          case 'duracion': if (m && +b.id === m.id && +b.duracion > 0 && Number.isFinite(+b.duracion)) m.duracion = +(+b.duracion).toFixed(3); break;
          case 'desvanecer': // baja el volumen suave y para (fin de la alabanza, entra la oración)
            if (m && m.estado === 'play') {
              const dur = num(b.ms || 4000, 500, 15000);
              m.fade = { t: ahora, dur };
              clearTimeout(fadeTimer);
              fadeTimer = setTimeout(() => { if (state.musica === m) { m.pos = posM(m); m.t = Date.now(); m.estado = 'pausa'; m.fade = null; broadcast(); } }, dur);
            }
            break;
          case 'ajustes':
            if (b.volumen != null) { config.musica.volumen = num(b.volumen, 0, 100); if (m) m.volumen = config.musica.volumen; }
            if (['lista', 'una', 'no'].includes(b.repetir)) config.musica.repetir = b.repetir;
            if (typeof b.aleatorio === 'boolean') config.musica.aleatorio = b.aleatorio;
            saveConfig();
            break;
          default: return sendJSON(res, { error: 'Orden inválida' }, 400);
        }
      } catch (e) { return sendJSON(res, { error: e.message }, 400); }
      broadcast();
      return sendJSON(res, { ok: true, musica: state.musica, cfg: config.musica });
    }
    return false;
  }

  // ================================================================ 🎤 KARAOKE (tiempos de cada diapositiva)
  async function rutasKaraoke(req, res, p, url) {
    if (p !== '/api/karaoke') return false;
    if (req.method === 'GET') {
      const k = txt(url.searchParams.get('k'), 200);
      return sendJSON(res, config.karaoke[k] || { pista: '', tiempos: [] });
    }
    if (req.method === 'PUT') {
      const b = await readBody(req);
      const k = txt(b.k, 200);
      if (!k) return sendJSON(res, { error: 'Canción inválida' }, 400);
      const tiempos = (Array.isArray(b.tiempos) ? b.tiempos : []).slice(0, 400).map((x) => Math.max(0, +(+x || 0).toFixed(2)));
      for (let i = 1; i < tiempos.length; i++) if (tiempos[i] < tiempos[i - 1]) tiempos[i] = tiempos[i - 1];
      if (!b.pista && !tiempos.length) delete config.karaoke[k];
      else config.karaoke[k] = { pista: txt(b.pista, 400), tiempos };
      saveConfig();
      return sendJSON(res, { ok: true, karaoke: config.karaoke[k] || null });
    }
    return false;
  }

  // ================================================================ 🎡 RULETA / SORTEO
  async function rutasRuleta(req, res, p) {
    if (p === '/api/ruleta/config') {
      if (req.method === 'PUT') {
        const b = await readBody(req);
        const listas = (Array.isArray(b.listas) ? b.listas : []).slice(0, 60).map((l) => ({
          id: txt(l.id, 30) || uid(), nombre: txt(l.nombre, 80).trim() || 'Lista',
          items: (Array.isArray(l.items) ? l.items : []).map((x) => txt(x, 80).trim()).filter(Boolean).slice(0, 300),
        }));
        config.ruleta = { ...config.ruleta, listas, ultima: txt(b.ultima, 30) };
        saveConfig();
      }
      return sendJSON(res, config.ruleta);
    }
    if (p !== '/api/ruleta' || req.method !== 'POST') return false;
    const b = await readBody(req);
    const R = state.ruleta;
    const ahora = Date.now();
    const opciones = () => {
      for (const k of ['sonido', 'confeti', 'sinRepetir']) if (typeof b[k] === 'boolean') { R[k] = b[k]; config.ruleta[k] = b[k]; }
      if (b.titulo != null) { R.titulo = txt(b.titulo, 100); config.ruleta.titulo = R.titulo; }
      if (Array.isArray(b.items)) {
        const nuevos = b.items.map((x) => txt(x, 80).trim()).filter(Boolean).slice(0, 200);
        if (JSON.stringify(nuevos) !== JSON.stringify(R.items)) { R.items = nuevos; R.ganadores = []; R.giro = null; }
      }
      saveConfig();
    };
    if (b.accion === 'mostrar') { opciones(); if (R.items.length < 2) return sendJSON(res, { error: 'Escriba al menos 2 nombres u opciones' }, 400); R.visible = true; }
    else if (b.accion === 'opciones') opciones();
    else if (b.accion === 'ocultar') R.visible = false;
    else if (b.accion === 'reiniciar') { R.ganadores = []; R.giro = null; }
    else if (b.accion === 'girar') {
      opciones();
      if (R.items.length < 2) return sendJSON(res, { error: 'Escriba al menos 2 nombres u opciones' }, 400);
      if (R.giro && ahora < R.giro.inicio + R.giro.dur) return sendJSON(res, { error: 'La ruleta todavía está girando' }, 409);
      const ya = new Set(R.ganadores.map((g) => g.i));
      const quedan = R.items.map((_, i) => i).filter((i) => !R.sinRepetir || !ya.has(i));
      if (!quedan.length) return sendJSON(res, { error: 'Ya salieron todos. Pulse «Reiniciar» para empezar otra vez.' }, 409);
      const i = quedan[crypto.randomInt(quedan.length)];
      R.visible = true;
      R.giro = { id: ahora, i, inicio: ahora + 250, dur: 5600 + crypto.randomInt(1400), vueltas: 5 + crypto.randomInt(3), dentro: 0.18 + crypto.randomInt(64) / 100 };
      R.ganadores = [...R.ganadores, { i, texto: R.items[i], t: R.giro.inicio + R.giro.dur }].slice(-100);
    } else return sendJSON(res, { error: 'Orden inválida' }, 400);
    broadcast();
    return sendJSON(res, { ok: true, ruleta: R });
  }

  // ================================================================ 💬 CHAT ENTRE OPERADORES
  let ultimoChatId = 0; // siempre crece: dos mensajes en el mismo milisegundo quedan en orden
  async function rutasChat(req, res, p, equipo) {
    if (p !== '/api/chat') return false;
    if (req.method === 'POST') {
      const b = await readBody(req);
      const texto = txt(b.texto, 500).trim();
      if (!texto) return sendJSON(res, { error: 'Escriba un mensaje' }, 400);
      state.chat = [...state.chat, { id: (ultimoChatId = Math.max(Date.now() * 1000 + crypto.randomInt(1000), ultimoChatId + 1)), de: txt(b.de, 30).trim() || (equipo ? 'Computador' : 'Celular'), texto, t: Date.now(), cel: !equipo }].slice(-40);
      broadcast();
      return sendJSON(res, { ok: true });
    }
    if (req.method === 'DELETE') { state.chat = []; broadcast(); return sendJSON(res, { ok: true }); }
    return sendJSON(res, state.chat);
  }

  // ================================================================ 📝 NOTAS GUARDADAS (orden del culto, avisos…)
  async function rutasNotas(req, res, p) {
    if (p !== '/api/notas') return false;
    if (req.method === 'PUT') {
      const b = await readBody(req, 2 * 1024 * 1024);
      if (!Array.isArray(b)) return sendJSON(res, { error: 'Formato inválido' }, 400);
      config.notas = b.slice(0, 200).map((n) => ({ id: txt(n.id, 30) || uid(), titulo: txt(n.titulo, 120), cuerpo: txt(n.cuerpo, 20000), t: +n.t || Date.now() }))
        .filter((n) => n.cuerpo.trim() || n.titulo.trim());
      saveConfig(); state.notasRev = (state.notasRev || 0) + 1; broadcast();
    }
    return sendJSON(res, config.notas);
  }

  // ================================================================ 📖 TÍTULOS DE LOS SALMOS
  let titulos = null;
  function titulosSalmos(sigla) {
    if (!titulos) { try { titulos = JSON.parse(fs.readFileSync(path.join(RES_ROOT, 'biblias', 'titulos-salmos.json'), 'utf8')); } catch (_) { titulos = {}; } }
    const s = String(sigla || '').toUpperCase().replace(/^RVR/, 'RV');
    return titulos[s] || {};
  }

  // ================================================================ 🔊 Sonidos de fábrica para los stingers
  // Hechos por PK-PENTECOSTAL (electron/sonidos-fabrica.js): sin derechos de terceros. Se copian una vez a la
  // biblioteca de stingers; si el usuario borra uno, no se vuelve a poner.
  function sembrarSonidos() {
    const origen = path.join(APP_DIR, 'obs', 'sonidos-pk');
    const destino = path.join(OBS_LIB, 'sonidos');
    const marca = path.join(BSPK, 'sonidos-pk.json');
    let hechos = [];
    try { hechos = JSON.parse(fs.readFileSync(marca, 'utf8')); } catch (_) { /* primera vez */ }
    let lista = [];
    try { lista = fs.readdirSync(origen).filter((f) => f.endsWith('.wav')); } catch (_) { return; }
    const nuevos = lista.filter((f) => !hechos.includes(f));
    if (!nuevos.length) return;
    try {
      fs.mkdirSync(destino, { recursive: true });
      for (const f of nuevos) if (!fs.existsSync(path.join(destino, f))) fs.copyFileSync(path.join(origen, f), path.join(destino, f));
      fs.mkdirSync(BSPK, { recursive: true });
      fs.writeFileSync(marca, JSON.stringify([...hechos, ...nuevos]));
    } catch (e) { console.log('  No se pudieron copiar los sonidos de fábrica: ' + e.message); }
  }
  sembrarSonidos();

  // ================================================================ Rutas
  const PREFIJOS = /^\/(api\/(presentaciones|musica|karaoke|ruleta|chat|notas|salmos-titulos)|presentaciones\/|musica\/)/;
  async function rutas(req, res, p, url, equipo) {
    if (!PREFIJOS.test(p)) return false;
    if (p.startsWith('/presentaciones/')) {
      const [id, ...resto] = p.slice(16).split('/');
      const f = idValido(id) && resto.length === 1 ? safeJoin(path.join(PRES, id), resto[0]) : null;
      return f ? serveFile(req, res, f) : sendJSON(res, { error: 'No encontrado' }, 404);
    }
    if (p.startsWith('/musica/')) { const f = safeJoin(MUS, p.slice(8)); return f ? serveFile(req, res, f) : sendJSON(res, { error: 'No encontrado' }, 404); }
    if (p === '/api/salmos-titulos') return sendJSON(res, titulosSalmos(url.searchParams.get('v')));
    for (const fn of [rutasPres, rutasMusica, rutasKaraoke]) { const r = await fn(req, res, p, url); if (r !== false) return r; }
    { const r = await rutasRuleta(req, res, p); if (r !== false) return r; }
    { const r = await rutasChat(req, res, p, equipo); if (r !== false) return r; }
    { const r = await rutasNotas(req, res, p); if (r !== false) return r; }
    return false;
  }

  return { rutas, AUDIO_EXT };
};
