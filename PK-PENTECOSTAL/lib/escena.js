// PK-PENTECOSTAL · Escena: lo que se ve alrededor del texto en la pantalla
//   ✨ Animaciones encima (o detrás) del texto: luces, destellos, lenguas de fuego, lluvia de luz…
//      Las de fábrica las dibuja la propia salida (no son videos: no pesan y se ven nítidas en cualquier
//      resolución). También se pueden subir animaciones propias con fondo transparente (.webm, .gif, .png).
//   🎨 Temas de pantalla: fuente, colores, zona del texto (franja, tarjeta, marco, cine…) y animación de la
//      letra, todo de una vez. Los de fábrica están aquí; los del usuario se guardan en config.json.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// ---------------------------------------------------------------- Animaciones de fábrica
const ANIMACIONES = [
  { id: 'luces', nombre: 'Luces suaves', icono: '🔆', color: '#ffe8a3' },
  { id: 'destellos', nombre: 'Destellos', icono: '✨', color: '#ffffff' },
  { id: 'fuego', nombre: 'Lenguas de fuego', icono: '🔥', color: '#ff8a00' },
  { id: 'lluvia', nombre: 'Lluvia de bendición', icono: '🌧️', color: '#9fd8ff' },
  { id: 'rayos', nombre: 'Rayos de gloria', icono: '🌅', color: '#fff4c2' },
  { id: 'estrellas', nombre: 'Cielo de estrellas', icono: '⭐', color: '#ffffff' },
  { id: 'nieve', nombre: 'Nieve', icono: '❄️', color: '#ffffff' },
  { id: 'confeti', nombre: 'Confeti (celebración)', icono: '🎉', color: '#f5b301' },
  { id: 'burbujas', nombre: 'Burbujas', icono: '🫧', color: '#bfe9ff' },
  { id: 'palomas', nombre: 'Plumas', icono: '🪶', color: '#ffffff' },
];
const TIPOS = ANIMACIONES.map((a) => a.id);
const ANIM_EXT = ['.webm', '.gif', '.png', '.apng', '.webp'];

// ---------------------------------------------------------------- Temas de fábrica
// Solo llevan las claves que cambian el aspecto: el tamaño de la pantalla, las líneas por diapositiva y el
// fondo del usuario se respetan (un tema nunca le borra su fondo).
const ZONAS = ['centro', 'franja', 'tarjeta', 'marco', 'cine', 'lateral', 'titular'];
const CLAVES_TEMA = ['fuente', 'peso', 'interlineado', 'color', 'refColor', 'alineacion', 'margen', 'posicionV', 'sombra', 'contorno',
  'mayusculas', 'oscurecerFondo', 'transicion', 'zona', 'zonaColor', 'zonaOpacidad', 'zonaAcento', 'zonaAlto', 'animLetra', 'animVel'];
const BASE = { fuente: 'Montserrat', peso: '800', interlineado: 1.18, color: '#ffffff', refColor: '#ffffff', alineacion: 'center', margen: 8, posicionV: 0,
  sombra: true, contorno: false, mayusculas: false, oscurecerFondo: 15, transicion: 400, zona: 'centro', zonaColor: '#000000', zonaOpacidad: 55,
  zonaAcento: '#f5b301', zonaAlto: 34, animLetra: 'ninguna', animVel: 1 };
const TEMAS = [
  { id: 'clasico', nombre: 'Clásico PK', desc: 'Letra grande y blanca en el centro', estilo: {} },
  { id: 'franja', nombre: 'Franja inferior', desc: 'Banda oscura abajo, el fondo se ve arriba', estilo: { zona: 'franja', zonaColor: '#0b1a33', zonaOpacidad: 80, zonaAcento: '#f5b301', refColor: '#f5b301', zonaAlto: 36, margen: 5 } },
  { id: 'tarjeta', nombre: 'Tarjeta de vidrio', desc: 'Cuadro translúcido con bordes redondeados', estilo: { zona: 'tarjeta', zonaColor: '#000000', zonaOpacidad: 42, zonaAcento: '#ffffff', fuente: 'Raleway', peso: '800', margen: 11 } },
  { id: 'marco', nombre: 'Marco dorado', desc: 'Marco fino dorado, letra elegante', estilo: { zona: 'marco', zonaAcento: '#d4af37', refColor: '#e9cc75', color: '#fffaf0', fuente: 'Lato', peso: '700', margen: 11, oscurecerFondo: 35 } },
  { id: 'cine', nombre: 'Cine', desc: 'Bandas negras arriba y abajo', estilo: { zona: 'cine', fuente: 'Source Sans 3', peso: '700', zonaAlto: 13, oscurecerFondo: 20, animLetra: 'desenfoque' } },
  { id: 'lateral', nombre: 'Panel lateral', desc: 'Texto a la izquierda, imagen a la derecha', estilo: { zona: 'lateral', alineacion: 'left', zonaColor: '#06111f', zonaOpacidad: 82, zonaAcento: '#1e88e5', refColor: '#64b5f6', zonaAlto: 52, margen: 5 } },
  { id: 'titular', nombre: 'Titular', desc: 'Texto arriba en mayúsculas, con línea de color', estilo: { zona: 'titular', mayusculas: true, peso: '900', zonaAcento: '#e53935', refColor: '#ff8a80', zonaAlto: 46, margen: 6, animLetra: 'subir' } },
  { id: 'contraste', nombre: 'Alto contraste', desc: 'Amarillo con contorno: se lee de lejos', estilo: { color: '#ffeb3b', refColor: '#ffffff', contorno: true, oscurecerFondo: 70, peso: '900' } },
  { id: 'elegante', nombre: 'Elegante', desc: 'Letra fina con entrada suave', estilo: { fuente: 'Raleway', peso: '700', refColor: '#e8c77a', interlineado: 1.25, oscurecerFondo: 30, animLetra: 'desenfoque', animVel: 0.8, transicion: 700 } },
  { id: 'jovenes', nombre: 'Jóvenes', desc: 'Mayúsculas, tarjeta neón, entrada con zoom', estilo: { zona: 'tarjeta', mayusculas: true, peso: '900', zonaColor: '#0a0020', zonaOpacidad: 55, zonaAcento: '#00e5ff', refColor: '#00e5ff', animLetra: 'zoom', margen: 9 } },
  { id: 'pentecostes', nombre: 'Pentecostés', desc: 'Franja de fuego, la letra sube línea a línea', estilo: { zona: 'franja', zonaColor: '#2b0a00', zonaOpacidad: 78, zonaAcento: '#ff6d00', refColor: '#ffab40', animLetra: 'lineas', zonaAlto: 38, margen: 5 } },
  { id: 'minimal', nombre: 'Minimal', desc: 'Sin sombra, letra redondeada', estilo: { fuente: 'Quicksand', peso: '700', sombra: false, oscurecerFondo: 45, interlineado: 1.24 } },
];
for (const t of TEMAS) t.estilo = { ...BASE, ...t.estilo, tema: t.id };

const esHex = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
function limpiarEstiloTema(e) {
  const o = {};
  if (!e || typeof e !== 'object') return o;
  for (const k of CLAVES_TEMA) {
    const v = e[k];
    if (v === undefined || v === null) continue;
    if (['color', 'refColor', 'zonaColor', 'zonaAcento'].includes(k)) { if (esHex(v)) o[k] = v; }
    else if (['sombra', 'contorno', 'mayusculas'].includes(k)) o[k] = !!v;
    else if (k === 'zona') { if (ZONAS.includes(v)) o[k] = v; }
    else if (k === 'alineacion') { if (['center', 'left', 'justify'].includes(v)) o[k] = v; }
    else if (k === 'fuente') o[k] = String(v).slice(0, 60);
    else if (k === 'peso') { if (['400', '700', '800', '900'].includes(String(v))) o[k] = String(v); }
    else if (k === 'animLetra') o[k] = String(v).slice(0, 20);
    else if (Number.isFinite(+v)) o[k] = +v;
  }
  return o;
}

module.exports = function crearEscena(c) {
  const { state, config, saveConfig, broadcast, readBody, sendJSON, serveFile, safeJoin, BSPK } = c;
  const DIR = path.join(BSPK, 'animaciones');
  const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, '').slice(0, n);
  const limpiarNombre = (n) => path.basename(String(n || '')).replace(/[^\w.\- ()áéíóúñÁÉÍÓÚÑüÜ]/g, '_').slice(0, 120);

  // Ajustes de la animación (se recuerdan) y la animación al aire (no: al abrir el programa empieza apagada)
  const AJ = { tipo: 'luces', intensidad: 50, velocidad: 1, capa: 'encima', color: '', archivo: '' };
  config.animacion = { ...AJ, ...(config.animacion || {}) };
  state.animacion = null; // { id, tipo, intensidad, velocidad, capa, color, url }

  function listarPropias() {
    try {
      return fs.readdirSync(DIR).filter((f) => ANIM_EXT.includes(path.extname(f).toLowerCase()))
        .map((f) => ({ nombre: f, url: '/animaciones/' + encodeURIComponent(f), tam: fs.statSync(path.join(DIR, f)).size }));
    } catch (_) { return []; }
  }

  function recibir(req, destino, limite) {
    return new Promise((ok, mal) => {
      fs.mkdirSync(path.dirname(destino), { recursive: true });
      const tmp = destino + '.subiendo';
      const ws = fs.createWriteStream(tmp);
      let size = 0, roto = false;
      const fallo = (e) => { if (roto) return; roto = true; try { req.unpipe(ws); } catch (_) { /* nada */ } ws.destroy(); fs.unlink(tmp, () => {}); mal(e); };
      req.on('data', (ch) => { size += ch.length; if (size > limite) fallo(new Error('El archivo es demasiado grande (máximo ' + Math.round(limite / 1048576) + ' MB)')); });
      req.pipe(ws);
      ws.on('finish', () => { if (roto) return; try { fs.renameSync(tmp, destino); ok(size); } catch (e) { fallo(e); } });
      ws.on('error', fallo); req.on('error', fallo);
    });
  }

  function poner(b) {
    const A = config.animacion;
    if (b.tipo !== undefined) { const t = String(b.tipo); if (TIPOS.includes(t) || t === 'archivo') A.tipo = t; }
    if (b.intensidad !== undefined) A.intensidad = Math.max(5, Math.min(100, Math.round(+b.intensidad) || 50));
    if (b.velocidad !== undefined) A.velocidad = Math.max(0.3, Math.min(3, Math.round((+b.velocidad || 1) * 10) / 10));
    if (b.capa !== undefined) A.capa = b.capa === 'detras' ? 'detras' : 'encima';
    if (b.color !== undefined) A.color = esHex(b.color) ? b.color : '';
    if (b.archivo !== undefined) { const n = limpiarNombre(b.archivo); A.archivo = n && fs.existsSync(path.join(DIR, n)) ? n : ''; }
    saveConfig();
    if (A.tipo === 'archivo' && !A.archivo) throw new Error('Elija una animación propia');
    const fab = ANIMACIONES.find((a) => a.id === A.tipo);
    state.animacion = {
      id: (state.animacion && state.animacion.tipo === A.tipo && state.animacion.archivo === A.archivo) ? state.animacion.id : Date.now(),
      tipo: A.tipo, intensidad: A.intensidad, velocidad: A.velocidad, capa: A.capa, color: A.color || (fab ? fab.color : ''),
      archivo: A.tipo === 'archivo' ? A.archivo : '', url: A.tipo === 'archivo' ? '/animaciones/' + encodeURIComponent(A.archivo) : '',
    };
  }

  async function rutas(req, res, p, url) {
    if (p.startsWith('/animaciones/')) {
      const f = safeJoin(DIR, p.slice(13));
      return f && fs.existsSync(f) ? serveFile(req, res, f) : sendJSON(res, { error: 'No encontrado' }, 404);
    }
    // ---------- Animaciones
    if (p === '/api/animaciones' && req.method === 'GET') return sendJSON(res, { fabrica: ANIMACIONES, propias: listarPropias(), ajustes: config.animacion, alAire: state.animacion });
    if (p === '/api/animaciones/subir' && req.method === 'PUT') {
      const n = limpiarNombre(url.searchParams.get('nombre'));
      if (!n || !ANIM_EXT.includes(path.extname(n).toLowerCase())) return sendJSON(res, { error: 'Use animaciones con fondo transparente: .webm, .gif, .png animado o .webp' }, 400);
      let dest = path.join(DIR, n), i = 1;
      while (fs.existsSync(dest)) dest = path.join(DIR, `${path.basename(n, path.extname(n))} (${i++})${path.extname(n)}`);
      try { await recibir(req, dest, 200 * 1024 * 1024); } catch (e) { return sendJSON(res, { error: e.message }, 400); }
      return sendJSON(res, { ok: true, nombre: path.basename(dest), url: '/animaciones/' + encodeURIComponent(path.basename(dest)) });
    }
    if (p === '/api/animaciones' && req.method === 'DELETE') {
      const n = limpiarNombre(url.searchParams.get('nombre'));
      const f = n && safeJoin(DIR, n);
      if (!f || !fs.existsSync(f)) return sendJSON(res, { error: 'No encontrada' }, 404);
      try { fs.unlinkSync(f); } catch (e) { return sendJSON(res, { error: e.message }, 500); }
      if (state.animacion && state.animacion.archivo === n) { state.animacion = null; broadcast(); }
      if (config.animacion.archivo === n) { config.animacion.archivo = ''; saveConfig(); }
      return sendJSON(res, { ok: true });
    }
    if (p === '/api/animacion' && req.method === 'POST') {
      const b = await readBody(req);
      if (b.quitar) { state.animacion = null; broadcast(); return sendJSON(res, { ok: true, animacion: null }); }
      // soloAjustes: guarda los ajustes; si la animación no estaba al aire, no la enciende
      const estaba = !!state.animacion;
      try { poner(b); } catch (e) { return sendJSON(res, { error: e.message }, 400); }
      if (b.soloAjustes && !estaba) state.animacion = null;
      broadcast();
      return sendJSON(res, { ok: true, animacion: state.animacion, ajustes: config.animacion });
    }
    // ---------- Temas
    if (p === '/api/temas' && req.method === 'GET') return sendJSON(res, { fabrica: TEMAS, propios: config.temas || [], zonas: ZONAS });
    if (p === '/api/temas' && req.method === 'POST') {
      const b = await readBody(req);
      const nombre = txt(b.nombre, 40).trim();
      if (!nombre) return sendJSON(res, { error: 'Escriba un nombre para el tema' }, 400);
      const estilo = limpiarEstiloTema(b.estilo);
      if (!Object.keys(estilo).length) return sendJSON(res, { error: 'Tema vacío' }, 400);
      if (!Array.isArray(config.temas)) config.temas = [];
      const previo = config.temas.find((t) => t.nombre.toLowerCase() === nombre.toLowerCase());
      const id = previo ? previo.id : 'u' + crypto.randomBytes(4).toString('hex');
      const tema = { id, nombre, estilo: { ...estilo, tema: id } };
      if (previo) Object.assign(previo, tema); else config.temas.push(tema);
      if (config.temas.length > 40) config.temas.splice(0, config.temas.length - 40);
      saveConfig();
      return sendJSON(res, { ok: true, tema });
    }
    if (p === '/api/temas' && req.method === 'DELETE') {
      const id = String(url.searchParams.get('id') || '');
      const antes = (config.temas || []).length;
      config.temas = (config.temas || []).filter((t) => t.id !== id);
      if (config.temas.length === antes) return sendJSON(res, { error: 'No encontrado' }, 404);
      saveConfig();
      return sendJSON(res, { ok: true });
    }
    return false;
  }

  const PREF = /^\/(api\/(animaciones|animacion|temas)(\/|$)|animaciones\/)/;
  return { rutas: (req, res, p, url, equipo) => PREF.test(p) ? rutas(req, res, p, url, equipo) : false, TEMAS, ANIMACIONES, limpiarEstiloTema };
};
module.exports.TEMAS = TEMAS;
module.exports.ANIMACIONES = ANIMACIONES;
module.exports.limpiarEstiloTema = limpiarEstiloTema;
