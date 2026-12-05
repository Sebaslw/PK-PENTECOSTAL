// PK-PENTECOSTAL · 🎮 Juego de preguntas bíblicas
// Para jóvenes, escuela dominical, niños o una actividad de la iglesia:
//   · La pregunta sale en la pantalla con 4 opciones de colores y un reloj.
//   · Juegan por EQUIPOS (el operador suma puntos con un clic) y/o el PÚBLICO responde desde el celular
//     escaneando el código QR (/juego): gana más puntos el que responde bien y más rápido.
//   · Banco de preguntas propio de PK-PENTECOSTAL (lib/preguntas-biblicas.js) + las preguntas de la iglesia.
// La respuesta correcta NUNCA viaja a los celulares antes de mostrarla (se guarda solo aquí).
'use strict';
const crypto = require('crypto');
const { CATEGORIAS, PREGUNTAS } = require('./preguntas-biblicas');

const COLORES_EQUIPO = ['#e53935', '#1e88e5', '#43a047', '#f5b301', '#8e24aa', '#00acc1'];
const MAX_JUGADORES = 400;

module.exports = function crearJuego(c) {
  const { state, config, saveConfig, broadcast, readBody, sendJSON } = c;
  const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const CFG0 = { titulo: '¡Juego bíblico!', cats: [], dif: 0, cantidad: 10, tiempo: 20, equipos: ['Equipo rojo', 'Equipo azul'], publico: true, autoRevelar: true, sonido: true };
  config.juego = { ...CFG0, ...(config.juego || {}) };
  if (!Array.isArray(config.juego.propias)) config.juego.propias = [];

  // ---------------------------------------------------------------- Partida (privado)
  let P = null; // { id, preguntas:[{q, orden, correcta}], i, jugadores: Map(token -> jugador), timer }
  state.juego = { visible: false };

  const banco = () => [...PREGUNTAS, ...config.juego.propias.map((q) => ({ ...q, cat: 'propias' }))];
  function barajar(a) { for (let i = a.length - 1; i > 0; i--) { const j = crypto.randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  function equiposConTotal() {
    if (!P) return [];
    return P.equipos.map((e, i) => {
      let jug = 0;
      for (const j of P.jugadores.values()) if (j.equipo === i) jug += j.puntos;
      return { nombre: e.nombre, color: e.color, puntos: e.puntos + jug, manual: e.puntos, delPublico: jug };
    });
  }
  function ranking(n = 10) {
    if (!P) return [];
    return [...P.jugadores.values()].sort((a, b) => b.puntos - a.puntos || a.unido - b.unido).slice(0, n)
      .map((j) => ({ nombre: j.nombre, equipo: j.equipo, puntos: j.puntos }));
  }
  // Lo que ven todos (pantalla, panel y celulares)
  function publicar() {
    if (!P) { state.juego = { visible: false }; return; }
    const q = P.preguntas[P.i];
    const revelada = P.fase === 'respuesta' || (P.fase === 'tabla' && q && q.revelada) || (P.fase === 'final' && q && q.revelada);
    const conteo = [0, 0, 0, 0];
    let respuestas = 0;
    if (q) for (const j of P.jugadores.values()) { const r = j.resp[q.qid]; if (r) { respuestas++; conteo[r.i]++; } }
    state.juego = {
      visible: P.visible, id: P.id, fase: P.fase, titulo: P.titulo, n: P.i + 1, total: P.preguntas.length,
      publico: P.publico, sonido: P.sonido, dur: P.tiempo,
      pregunta: q && P.fase !== 'portada' ? { qid: q.qid, p: q.p, o: q.o, cat: CATEGORIAS[q.cat] || (q.cat === 'propias' ? 'De la iglesia' : ''), dif: q.dif, ref: revelada ? q.ref : '' } : null,
      inicio: q && P.fase === 'pregunta' ? q.inicio : 0,
      correcta: revelada ? q.correcta : null,
      conteo: revelada ? conteo : null,
      respuestas, jugadores: P.jugadores.size,
      equipos: equiposConTotal(),
      ranking: P.fase === 'tabla' || P.fase === 'final' || P.fase === 'respuesta' ? ranking(P.fase === 'respuesta' ? 5 : 10) : [],
    };
  }
  const listo = () => { publicar(); broadcast(); };

  function revelar() {
    if (!P || P.fase !== 'pregunta') return;
    clearTimeout(P.timer);
    const q = P.preguntas[P.i];
    q.revelada = true;
    // Puntos del público: 100 por acertar + hasta 100 por rapidez
    for (const j of P.jugadores.values()) {
      const r = j.resp[q.qid];
      if (r && r.i === q.correcta && !r.contado) {
        const usado = Math.max(0, (r.t - q.inicio) / 1000);
        r.ganados = 100 + Math.round(100 * Math.max(0, 1 - usado / P.tiempo));
        j.puntos += r.ganados; r.contado = true;
      }
    }
    P.fase = 'respuesta';
  }
  function siguiente() {
    if (!P) return;
    clearTimeout(P.timer);
    if (P.fase === 'pregunta') revelar();
    if (P.i + 1 >= P.preguntas.length) { P.fase = 'final'; return; }
    P.i++;
    const q = P.preguntas[P.i];
    q.inicio = Date.now();
    P.fase = 'pregunta';
    P.visible = true;
    // Al acabarse el tiempo se muestra la respuesta sola (si así se eligió)
    const id = P.id, n = P.i;
    P.timer = setTimeout(() => {
      if (!P || P.id !== id || P.i !== n || P.fase !== 'pregunta') return;
      if (P.autoRevelar) { revelar(); listo(); }
    }, P.tiempo * 1000 + 600);
  }

  function nuevaPartida(b) {
    const J = config.juego;
    const cats = Array.isArray(b.cats) ? b.cats.filter((x) => CATEGORIAS[x] || x === 'propias') : [];
    const dif = [0, 1, 2, 3].includes(+b.dif) ? +b.dif : 0;
    const cantidad = Math.max(1, Math.min(50, Math.round(+b.cantidad) || 10));
    const tiempo = Math.max(5, Math.min(120, Math.round(+b.tiempo) || 20));
    const equipos = (Array.isArray(b.equipos) ? b.equipos : []).map((e) => txt(e, 30)).filter(Boolean).slice(0, 6);
    Object.assign(J, { titulo: txt(b.titulo, 60) || CFG0.titulo, cats, dif, cantidad, tiempo, equipos, publico: b.publico !== false, autoRevelar: b.autoRevelar !== false, sonido: b.sonido !== false });
    saveConfig();
    let lista = banco().filter((q) => (!cats.length || cats.includes(q.cat)) && (!dif || q.dif === dif));
    if (!lista.length) throw new Error('No hay preguntas con esa categoría y dificultad');
    lista = barajar(lista.slice()).slice(0, cantidad);
    if (P) clearTimeout(P.timer);
    P = {
      id: Date.now(), titulo: J.titulo, tiempo, publico: J.publico, autoRevelar: J.autoRevelar, sonido: J.sonido,
      equipos: equipos.map((nombre, i) => ({ nombre, color: COLORES_EQUIPO[i % COLORES_EQUIPO.length], puntos: 0 })),
      jugadores: new Map(), i: -1, fase: 'portada', visible: true, timer: null,
      preguntas: lista.map((q, k) => {
        const o = barajar([q.ok, ...q.mal]);
        return { qid: P_ID() + k, p: q.p, o, correcta: o.indexOf(q.ok), ref: q.ref, cat: q.cat, dif: q.dif, inicio: 0 };
      }),
    };
  }
  const P_ID = () => crypto.randomBytes(3).toString('hex');

  // ---------------------------------------------------------------- Preguntas de la iglesia
  function limpiarPregunta(q) {
    const p = txt(q && q.p, 200), ok = txt(q && q.ok, 90);
    const mal = (Array.isArray(q && q.mal) ? q.mal : []).map((x) => txt(x, 90)).filter(Boolean).slice(0, 3);
    if (!p || !ok || mal.length !== 3) return null;
    if (new Set([ok, ...mal].map((x) => x.toLowerCase())).size !== 4) return null;
    return { id: 'p' + crypto.randomBytes(4).toString('hex'), dif: [1, 2, 3].includes(+q.dif) ? +q.dif : 2, p, ok, mal, ref: txt(q.ref, 40) };
  }

  // ---------------------------------------------------------------- Rutas
  // Las del público (unirse / responder) no piden la clave del celular: cualquiera en la red puede jugar
  const LIBRES = new Set(['/api/juego/unirse', '/api/juego/responder']);
  let avisoT = null;

  async function rutas(req, res, p, url, equipo) {
    // ---------- Público
    if (p === '/api/juego/unirse' && req.method === 'POST') {
      const b = await readBody(req, 4096);
      if (!P || !P.publico) return sendJSON(res, { error: 'No hay un juego abierto para el público' }, 409);
      // ¿Ya estaba? (recargó la página)
      const previo = b.token && P.jugadores.get(String(b.token));
      if (previo) return sendJSON(res, { ok: true, token: String(b.token), nombre: previo.nombre, equipo: previo.equipo, puntos: previo.puntos, partida: P.id });
      const nombre = txt(b.nombre, 24);
      if (nombre.length < 2) return sendJSON(res, { error: 'Escriba su nombre' }, 400);
      if (P.jugadores.size >= MAX_JUGADORES) return sendJSON(res, { error: 'El juego está lleno' }, 409);
      const eq = P.equipos.length ? Math.max(0, Math.min(P.equipos.length - 1, Math.round(+b.equipo) || 0)) : -1;
      let n = nombre, k = 2;
      const usados = new Set([...P.jugadores.values()].map((j) => j.nombre.toLowerCase()));
      while (usados.has(n.toLowerCase())) n = nombre + ' ' + k++;
      const token = crypto.randomBytes(12).toString('hex');
      P.jugadores.set(token, { nombre: n, equipo: eq, puntos: 0, resp: {}, unido: Date.now() });
      listo();
      return sendJSON(res, { ok: true, token, nombre: n, equipo: eq, puntos: 0, partida: P.id });
    }
    if (p === '/api/juego/responder' && req.method === 'POST') {
      const b = await readBody(req, 2048);
      const j = P && P.jugadores.get(String(b.token || ''));
      if (!j) return sendJSON(res, { error: 'Vuelva a entrar al juego', salir: true }, 404);
      const q = P.preguntas[P.i];
      if (P.fase !== 'pregunta' || !q || b.qid !== q.qid) return sendJSON(res, { error: 'Ya no se puede responder esta pregunta' }, 409);
      if (Date.now() > q.inicio + P.tiempo * 1000 + 1000) return sendJSON(res, { error: '¡Se acabó el tiempo!' }, 409);
      if (j.resp[q.qid]) return sendJSON(res, { ok: true, yaRespondio: true, i: j.resp[q.qid].i });
      const i = Math.round(+b.i);
      if (!(i >= 0 && i < 4)) return sendJSON(res, { error: 'Respuesta inválida' }, 400);
      j.resp[q.qid] = { i, t: Date.now() };
      // Agrupa los avisos: con 200 celulares respondiendo a la vez no se manda el estado 200 veces
      if (!avisoT) avisoT = setTimeout(() => { avisoT = null; listo(); }, 250);
      // Todos respondieron: se puede mostrar la respuesta ya
      let todos = P.jugadores.size > 0;
      for (const x of P.jugadores.values()) if (!x.resp[q.qid]) { todos = false; break; }
      if (todos && P.autoRevelar) setTimeout(() => { if (P && P.fase === 'pregunta' && P.preguntas[P.i] === q) { revelar(); listo(); } }, 1200);
      return sendJSON(res, { ok: true, i });
    }
    if (p === '/api/juego/yo' && req.method === 'GET') {
      const j = P && P.jugadores.get(String(url.searchParams.get('token') || ''));
      if (!j) return sendJSON(res, { dentro: false, abierto: !!(P && P.publico), equipos: P ? P.equipos.map((e) => ({ nombre: e.nombre, color: e.color })) : [] });
      const q = P.preguntas[P.i];
      const r = q && j.resp[q.qid];
      const pos = [...P.jugadores.values()].sort((a, b) => b.puntos - a.puntos || a.unido - b.unido).indexOf(j) + 1;
      return sendJSON(res, { dentro: true, nombre: j.nombre, equipo: j.equipo, puntos: j.puntos, puesto: pos, de: P.jugadores.size, respuesta: r ? r.i : null, ganados: r && r.ganados ? r.ganados : 0, qid: q ? q.qid : null, equipos: P.equipos.map((e) => ({ nombre: e.nombre, color: e.color })) });
    }
    // ---------- Operador
    if (p === '/api/juego' && req.method === 'GET') {
      const cuenta = {};
      for (const q of banco()) { const k = q.cat; cuenta[k] = (cuenta[k] || 0) + 1; }
      return sendJSON(res, { categorias: { ...CATEGORIAS, propias: 'De la iglesia' }, cuenta, total: banco().length, cfg: { ...config.juego, propias: undefined }, propias: config.juego.propias, juego: state.juego });
    }
    // La respuesta correcta, solo para el computador del operador (para dar puntos a los equipos de viva voz)
    if (p === '/api/juego/actual' && req.method === 'GET') {
      if (!equipo) return sendJSON(res, { error: 'Solo desde el computador' }, 403);
      const q = P && P.preguntas[P.i];
      return sendJSON(res, q ? { qid: q.qid, correcta: q.correcta, ref: q.ref } : { qid: null });
    }
    if (p === '/api/juego/partida' && req.method === 'POST') {
      const b = await readBody(req);
      try { nuevaPartida(b); } catch (e) { return sendJSON(res, { error: e.message }, 400); }
      listo();
      return sendJSON(res, { ok: true, juego: state.juego });
    }
    if (p === '/api/juego/accion' && req.method === 'POST') {
      const b = await readBody(req);
      if (!P) return sendJSON(res, { error: 'Primero empiece un juego' }, 409);
      switch (b.accion) {
        case 'siguiente': siguiente(); break;
        case 'revelar': revelar(); break;
        case 'tabla': if (P.fase === 'pregunta') revelar(); P.fase = 'tabla'; break;
        case 'portada': P.fase = 'portada'; break;
        case 'final': if (P.fase === 'pregunta') revelar(); P.fase = 'final'; clearTimeout(P.timer); break;
        case 'mostrar': P.visible = true; break;
        case 'ocultar': P.visible = false; break;
        case 'puntos': {
          const e = P.equipos[Math.round(+b.equipo)];
          if (!e) return sendJSON(res, { error: 'Equipo inválido' }, 400);
          e.puntos = Math.max(-9999, Math.min(9999, e.puntos + Math.max(-1000, Math.min(1000, Math.round(+b.delta) || 0))));
          break;
        }
        case 'terminar': clearTimeout(P.timer); P = null; break;
        default: return sendJSON(res, { error: 'Acción inválida' }, 400);
      }
      listo();
      return sendJSON(res, { ok: true, juego: state.juego });
    }
    if (p === '/api/juego/preguntas' && req.method === 'POST') {
      const b = await readBody(req, 512 * 1024);
      const lista = Array.isArray(b.lista) ? b.lista : [b];
      const buenas = lista.map(limpiarPregunta).filter(Boolean);
      if (!buenas.length) return sendJSON(res, { error: 'Cada pregunta necesita: la pregunta, la respuesta correcta y 3 respuestas incorrectas distintas' }, 400);
      config.juego.propias.push(...buenas);
      if (config.juego.propias.length > 2000) config.juego.propias.splice(0, config.juego.propias.length - 2000);
      saveConfig();
      return sendJSON(res, { ok: true, agregadas: buenas.length, descartadas: lista.length - buenas.length, propias: config.juego.propias });
    }
    if (p === '/api/juego/preguntas' && req.method === 'DELETE') {
      const id = String(url.searchParams.get('id') || '');
      const antes = config.juego.propias.length;
      config.juego.propias = id === '*' ? [] : config.juego.propias.filter((q) => q.id !== id);
      if (config.juego.propias.length === antes) return sendJSON(res, { error: 'No encontrada' }, 404);
      saveConfig();
      return sendJSON(res, { ok: true, propias: config.juego.propias });
    }
    return false;
  }

  return {
    rutas: (req, res, p, url, equipo) => p.startsWith('/api/juego') ? rutas(req, res, p, url, equipo) : false,
    libre: (p) => LIBRES.has(p),
  };
};
