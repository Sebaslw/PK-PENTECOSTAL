// PK-PENTECOSTAL · Culto organizado (2.4.0)
//   📋 Orden del culto: la lista del servicio (canciones, lecturas, notas, textos) armada antes y recorrida con ◀ ▶
//   ⭐ Favoritos: lo que más se usa, a un clic (barra encima de las diapositivas)
//   🚨 Alerta: un aviso encima de lo que se proyecta, sin quitarlo («Carro mal parqueado…»). Se quita sola.
//   🎤 Escenario: mensaje privado para el monitor del predicador o los cantantes (/escenario)
// El orden y los favoritos se guardan en config.json (entran en el respaldo .zip). La alerta y el mensaje no:
// al abrir el programa no hay ningún aviso en pantalla.
'use strict';
const crypto = require('crypto');

const TIPOS = ['biblia', 'cancion', 'nota', 'texto'];
const MAX_ORDEN = 80, MAX_FAV = 40;
const COLORES = ['rojo', 'amarillo', 'azul', 'verde'];
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n);
const entero = (v, min, max) => { const n = parseInt(v, 10); return Number.isInteger(n) && n >= min && n <= max ? n : null; };

// Un elemento del orden o de favoritos. Lo que no se entiende se descarta (null).
function limpiarItem(x) {
  if (!x || typeof x !== 'object' || !TIPOS.includes(x.tipo)) return null;
  const it = { id: /^[a-z0-9]{4,24}$/.test(String(x.id || '')) ? String(x.id) : Date.now().toString(36) + crypto.randomBytes(3).toString('hex'), tipo: x.tipo, titulo: txt(x.titulo, 200).trim() };
  if (x.tipo === 'biblia') {
    it.b = entero(x.b, 1, 66); it.c = entero(x.c, 1, 200);
    if (!it.b || !it.c) return null;
    const v1 = entero(x.v1, 1, 200), v2 = entero(x.v2, 1, 200);
    if (v1) { it.v1 = v1; if (v2 && v2 > v1) it.v2 = v2; }
    if (x.version) it.version = txt(x.version, 120);
  } else if (x.tipo === 'cancion') {
    it.libro = txt(x.libro, 120); it.cid = txt(x.cid, 40);
    if (!it.libro || !it.cid) return null;
  } else if (x.tipo === 'nota') {
    it.nid = txt(x.nid, 40);
    if (!it.nid) return null;
  } else {
    it.cuerpo = txt(x.cuerpo, 8000);
    if (!it.cuerpo.trim() && !it.titulo) return null;
  }
  if (!it.titulo) it.titulo = x.tipo === 'texto' ? it.cuerpo.split('\n')[0].slice(0, 60) : '(sin título)';
  if (x.sub) it.sub = txt(x.sub, 160);
  return it;
}
// Misma cosa (para no repetir un favorito)
const clave = (it) => it.tipo === 'biblia' ? `b|${it.b}|${it.c}|${it.v1 || ''}|${it.v2 || ''}`
  : it.tipo === 'cancion' ? `c|${it.libro}|${it.cid}` : it.tipo === 'nota' ? `n|${it.nid}` : `t|${it.titulo}|${it.cuerpo}`;

module.exports = function crearCulto(c) {
  const { state, config, saveConfig, broadcast, readBody, sendJSON } = c;

  const orden = config.orden && typeof config.orden === 'object' ? config.orden : {};
  config.orden = {
    nombre: txt(orden.nombre, 120),
    items: (Array.isArray(orden.items) ? orden.items : []).map(limpiarItem).filter(Boolean).slice(0, MAX_ORDEN),
    actual: -1,
  };
  if (Number.isInteger(orden.actual) && orden.actual < config.orden.items.length) config.orden.actual = Math.max(-1, orden.actual);
  config.favoritos = (Array.isArray(config.favoritos) ? config.favoritos : []).map(limpiarItem).filter(Boolean).slice(0, MAX_FAV);
  state.orden = config.orden;
  state.favoritos = config.favoritos;
  state.alerta = null;     // { texto, color, posicion, obs, id, hasta }
  state.escenario = null;  // { texto, id }: mensaje privado para el monitor de escenario

  let alertaT = null;
  function quitarAlerta() { clearTimeout(alertaT); alertaT = null; if (state.alerta) { state.alerta = null; broadcast(); } }

  const PREFIJOS = /^\/api\/(orden|favoritos|alerta|escenario)(\/|$)/;
  async function rutas(req, res, p) {
    if (!PREFIJOS.test(p)) return false;
    const m = req.method;

    // ---------------------------------------------------------------- 📋 Orden del culto
    if (p === '/api/orden') {
      if (m === 'PUT') {
        const b = await readBody(req);
        if (!b || !Array.isArray(b.items)) return sendJSON(res, { error: 'Formato inválido' }, 400);
        const items = b.items.map(limpiarItem).filter(Boolean).slice(0, MAX_ORDEN);
        const antes = config.orden.items[config.orden.actual];
        config.orden.items = items;
        if (b.nombre != null) config.orden.nombre = txt(b.nombre, 120);
        // El elemento que estaba en curso sigue marcado aunque se haya movido
        const i = antes ? items.findIndex((x) => x.id === antes.id) : -1;
        config.orden.actual = Number.isInteger(b.actual) ? Math.min(items.length - 1, Math.max(-1, b.actual)) : i;
        saveConfig(); broadcast();
      }
      return sendJSON(res, config.orden);
    }
    if (p === '/api/orden/actual' && m === 'POST') {
      const b = await readBody(req);
      const n = config.orden.items.length;
      let i = Number.isInteger(b.i) ? b.i : config.orden.actual + (b.delta === -1 ? -1 : 1);
      if (i < -1 || i >= n) return sendJSON(res, { error: 'Fuera del orden', orden: config.orden }, 400);
      config.orden.actual = i;
      saveConfig(); broadcast();
      return sendJSON(res, { ok: true, actual: i, item: config.orden.items[i] || null });
    }

    // ---------------------------------------------------------------- ⭐ Favoritos
    if (p === '/api/favoritos') {
      if (m === 'PUT') {
        const b = await readBody(req);
        if (!b || !Array.isArray(b.items)) return sendJSON(res, { error: 'Formato inválido' }, 400);
        const vistos = new Set();
        config.favoritos = b.items.map(limpiarItem).filter((x) => x && !vistos.has(clave(x)) && vistos.add(clave(x))).slice(0, MAX_FAV);
        state.favoritos = config.favoritos;
        saveConfig(); broadcast();
      } else if (m === 'POST') { // alternar: si ya está se quita, si no se añade al final
        const it = limpiarItem(await readBody(req));
        if (!it) return sendJSON(res, { error: 'Formato inválido' }, 400);
        const k = clave(it);
        const i = config.favoritos.findIndex((x) => clave(x) === k);
        if (i >= 0) config.favoritos.splice(i, 1);
        else if (config.favoritos.length >= MAX_FAV) return sendJSON(res, { error: `Máximo ${MAX_FAV} favoritos` }, 400);
        else config.favoritos.push(it);
        state.favoritos = config.favoritos;
        saveConfig(); broadcast();
        return sendJSON(res, { ok: true, favorito: i < 0, items: config.favoritos });
      }
      return sendJSON(res, config.favoritos);
    }

    // ---------------------------------------------------------------- 🚨 Alerta encima de lo proyectado
    if (p === '/api/alerta') {
      if (m === 'POST') {
        const b = await readBody(req);
        const texto = txt(b && b.texto, 300).replace(/\s+/g, ' ').trim();
        if (!texto || b.quitar) { quitarAlerta(); return sendJSON(res, { ok: true, alerta: null }); }
        const seg = entero(b.segundos, 0, 3600) ?? 30; // 0 = hasta quitarla
        const ahora = Date.now();
        state.alerta = {
          texto, id: ahora,
          color: COLORES.includes(b.color) ? b.color : 'rojo',
          posicion: b.posicion === 'arriba' ? 'arriba' : 'abajo',
          obs: b.obs !== false,
          hasta: seg ? ahora + seg * 1000 : 0,
        };
        clearTimeout(alertaT);
        if (seg) alertaT = setTimeout(quitarAlerta, seg * 1000);
        broadcast();
      }
      return sendJSON(res, { alerta: state.alerta });
    }

    // ---------------------------------------------------------------- 🎤 Mensaje privado para el escenario
    if (p === '/api/escenario') {
      if (m === 'POST') {
        const b = await readBody(req);
        const texto = txt(b && b.texto, 200).replace(/\s+/g, ' ').trim();
        state.escenario = texto ? { texto, id: Date.now() } : null;
        broadcast();
      }
      return sendJSON(res, { escenario: state.escenario });
    }
    return sendJSON(res, { error: 'No encontrado' }, 404);
  }

  return { rutas, _limpiarItem: limpiarItem };
};
