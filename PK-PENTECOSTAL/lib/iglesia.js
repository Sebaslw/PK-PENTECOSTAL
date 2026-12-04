// PK-PENTECOSTAL · Funciones de la actualización de diciembre 2026
//   🔎 Buscador global: una palabra busca a la vez en TODAS las Biblias, todos los cancioneros y las notas
//   📋 Asistencia: conteo en vivo compartido (varios celulares cuentan a la vez), historial e informe
//   ⛪ Perfil de la congregación: nombre, distrito, pastor… para la bienvenida, los textos y los informes
//   🎸 Músicos: la canción que el operador abrió, para la vista de acordes (/musicos)
// Lo del usuario vive en BSPK/ (asistencia.json y config.json): entra en el respaldo .zip.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Nombres de los cultos de la IPUC (se pueden cambiar en el programa)
const CULTOS_FABRICA = ['Culto dominical', 'Escuela dominical', 'Culto de oración', 'Estudio bíblico', 'Culto de jóvenes', 'Culto de damas Dorcas', 'Culto de caballeros', 'Culto de niños', 'Culto de evangelismo', 'Vigilia'];
const GRUPOS_FABRICA = ['Hermanos', 'Niños', 'Visitas'];
const PERFIL_CAMPOS = { congregacion: 120, distrito: 40, pastor: 120, ciudad: 80, pais: 60, direccion: 160, horarios: 400, lema: 200 };

const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n);
const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const fechaValida = (f) => /^\d{4}-\d{2}-\d{2}$/.test(String(f || '')) && !Number.isNaN(Date.parse(f + 'T12:00:00'));

module.exports = function crearIglesia(c) {
  const { state, config, saveConfig, broadcast, readBody, sendJSON, BSPK, listBibles, loadBible, listSongbooks, loadSongbookCached } = c;
  const uid = () => Date.now().toString(36) + crypto.randomBytes(3).toString('hex');

  // ================================================================ ⛪ PERFIL DE LA CONGREGACIÓN
  function limpiarPerfil(p) {
    const out = {};
    for (const [k, n] of Object.entries(PERFIL_CAMPOS)) out[k] = txt(p && p[k], n).trim();
    return out;
  }
  config.perfil = limpiarPerfil(config.perfil || {});
  state.perfil = config.perfil;

  // ================================================================ 📋 ASISTENCIA
  const ASIS = path.join(BSPK, 'asistencia.json');
  let asis = null;
  function leerAsis() {
    if (asis) return asis;
    let d = {};
    try { d = JSON.parse(fs.readFileSync(ASIS, 'utf8')); } catch (_) { /* primera vez */ }
    asis = {
      grupos: Array.isArray(d.grupos) && d.grupos.length ? d.grupos : GRUPOS_FABRICA.slice(),
      cultos: Array.isArray(d.cultos) && d.cultos.length ? d.cultos : CULTOS_FABRICA.slice(),
      registros: Array.isArray(d.registros) ? d.registros : [],
      conteo: d.conteo && typeof d.conteo === 'object' ? d.conteo : null,
    };
    return asis;
  }
  let asisT = null;
  function guardarAsis(ya) {
    clearTimeout(asisT);
    const escribir = () => {
      try {
        fs.mkdirSync(BSPK, { recursive: true });
        fs.writeFileSync(ASIS + '.tmp', JSON.stringify(asis, null, 1));
        fs.renameSync(ASIS + '.tmp', ASIS);
      } catch (e) { console.log('  No se pudo guardar la asistencia: ' + e.message); }
    };
    if (ya) escribir(); else asisT = setTimeout(escribir, 400);
  }
  const conteoVacio = () => ({ fecha: hoy(), culto: leerAsis().cultos[0] || '', conteos: {}, nota: '', rev: 0 });
  // El conteo en vivo va en el estado (lo ven todos los celulares al instante) y en el archivo (no se
  // pierde si se cierra el programa a mitad del culto)
  leerAsis();
  state.conteo = asis.conteo || conteoVacio();
  state.asisRev = 0;
  const limpiarConteos = (o, grupos) => {
    const out = {};
    for (const g of grupos) { const n = Math.round(+(o && o[g]) || 0); if (n > 0) out[g] = Math.min(n, 100000); }
    return out;
  };
  const limpiarLista = (l, n, max) => [...new Set((Array.isArray(l) ? l : []).map((x) => txt(x, n).trim()).filter(Boolean))].slice(0, max);
  const total = (r) => Object.values(r.conteos || {}).reduce((a, b) => a + (+b || 0), 0);

  function csv() {
    const A = leerAsis();
    const grupos = [...new Set([...A.grupos, ...A.registros.flatMap((r) => Object.keys(r.conteos || {}))])];
    const celda = (v) => { const s = String(v == null ? '' : v); return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const filas = [['Fecha', 'Culto', ...grupos, 'Total', 'Nota']];
    for (const r of [...A.registros].sort((a, b) => a.fecha.localeCompare(b.fecha) || a.t - b.t)) {
      filas.push([r.fecha, r.culto, ...grupos.map((g) => r.conteos[g] || 0), total(r), r.nota || '']);
    }
    const p = config.perfil || {};
    const cab = p.congregacion ? [[p.congregacion + (p.distrito ? ' · Distrito ' + p.distrito : '')], []] : [];
    // Excel en español usa «;» como separador; el BOM hace que abra bien las tildes
    return '﻿' + [...cab, ...filas].map((f) => f.map(celda).join(';')).join('\r\n') + '\r\n';
  }

  async function rutasAsistencia(req, res, p, url) {
    const A = leerAsis();
    if (p === '/api/asistencia' && req.method === 'GET') {
      if (!total(state.conteo) && state.conteo.fecha !== hoy()) state.conteo.fecha = hoy();
      return sendJSON(res,{ grupos: A.grupos, cultos: A.cultos, registros: A.registros, conteo: state.conteo });
    }
    if (p === '/api/asistencia.csv' && req.method === 'GET') {
      const nombre = 'asistencia-' + hoy() + '.csv';
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${nombre}"`, 'Cache-Control': 'no-store' });
      return res.end(csv());
    }
    if (p === '/api/asistencia/listas' && req.method === 'PUT') {
      const b = await readBody(req);
      const grupos = limpiarLista(b.grupos, 40, 12), cultos = limpiarLista(b.cultos, 60, 40);
      if (!grupos.length) return sendJSON(res, { error: 'Deje al menos un grupo para contar' }, 400);
      if (!cultos.length) return sendJSON(res, { error: 'Deje al menos un tipo de culto' }, 400);
      A.grupos = grupos; A.cultos = cultos;
      state.conteo.conteos = limpiarConteos(state.conteo.conteos, grupos);
      if (!cultos.includes(state.conteo.culto)) state.conteo.culto = cultos[0];
      A.conteo = state.conteo; state.asisRev++;
      guardarAsis(); broadcast();
      return sendJSON(res, { ok: true, grupos, cultos });
    }
    // Conteo en vivo: +1 / −1 desde cualquier celular (se suman, no se pisan)
    if (p === '/api/asistencia/conteo' && req.method === 'POST') {
      const b = await readBody(req);
      const C = state.conteo;
      if (b.reiniciar) Object.assign(C, { conteos: {}, nota: '' });
      if (!total(C) && b.fecha == null) C.fecha = hoy(); // conteo nuevo: con la fecha de hoy (el programa pudo quedar abierto de un día para otro)
      if (b.grupo != null) {
        const g = txt(b.grupo, 40);
        if (!A.grupos.includes(g)) return sendJSON(res, { error: 'Ese grupo ya no existe' }, 400);
        if (b.delta != null) C.conteos[g] = Math.max(0, Math.min(100000, (C.conteos[g] || 0) + Math.max(-1000, Math.min(1000, Math.round(+b.delta || 0)))));
        if (b.valor != null) C.conteos[g] = Math.max(0, Math.min(100000, Math.round(+b.valor || 0)));
        if (!C.conteos[g]) delete C.conteos[g];
      }
      if (b.culto != null && A.cultos.includes(txt(b.culto, 60))) C.culto = txt(b.culto, 60);
      if (b.fecha != null && fechaValida(b.fecha)) C.fecha = b.fecha;
      if (b.nota != null) C.nota = txt(b.nota, 300);
      C.rev = (C.rev || 0) + 1;
      A.conteo = C;
      guardarAsis(); broadcast();
      return sendJSON(res, { ok: true, conteo: C });
    }
    // Guardar (o corregir) un registro. Sin id: nuevo. Con «desdeConteo»: guarda el conteo en vivo y lo pone en cero.
    if (p === '/api/asistencia/registro' && req.method === 'POST') {
      const b = await readBody(req);
      const fuente = b.desdeConteo ? state.conteo : b;
      const fecha = fechaValida(fuente.fecha) ? fuente.fecha : null;
      if (!fecha) return sendJSON(res, { error: 'Fecha inválida' }, 400);
      const culto = txt(fuente.culto, 60).trim();
      if (!culto) return sendJSON(res, { error: 'Elija el tipo de culto' }, 400);
      const grupos = [...new Set([...A.grupos, ...Object.keys(fuente.conteos || {}).map((g) => txt(g, 40))])];
      const reg = { id: txt(b.id, 30) || uid(), fecha, culto, conteos: limpiarConteos(fuente.conteos, grupos), nota: txt(fuente.nota, 300).trim(), t: Date.now() };
      if (!total(reg)) return sendJSON(res, { error: 'El conteo está en cero: no hay nada que guardar' }, 400);
      const i = A.registros.findIndex((r) => r.id === reg.id);
      // Mismo culto el mismo día (p. ej. se guardó dos veces): se reemplaza en vez de duplicar
      const j = i >= 0 ? i : A.registros.findIndex((r) => r.fecha === reg.fecha && r.culto === reg.culto);
      if (j >= 0 && !b.id && !b.reemplazar) return sendJSON(res, { error: `Ya hay un registro de «${culto}» el ${fecha}.`, existe: A.registros[j] }, 409);
      if (j >= 0) { reg.id = A.registros[j].id; A.registros[j] = reg; } else A.registros.push(reg);
      A.registros = A.registros.slice(-5000);
      if (b.desdeConteo) { state.conteo = Object.assign(conteoVacio(), { culto: state.conteo.culto, rev: (state.conteo.rev || 0) + 1 }); A.conteo = state.conteo; }
      state.asisRev++;
      guardarAsis(true); broadcast();
      return sendJSON(res, { ok: true, registro: reg });
    }
    if (p === '/api/asistencia/registro' && req.method === 'DELETE') {
      const id = txt(url.searchParams.get('id'), 30);
      const antes = A.registros.length;
      A.registros = A.registros.filter((r) => r.id !== id);
      if (A.registros.length === antes) return sendJSON(res, { error: 'Registro no encontrado' }, 404);
      state.asisRev++;
      guardarAsis(true); broadcast();
      return sendJSON(res, { ok: true });
    }
    return false;
  }

  // ================================================================ 🔎 BUSCADOR GLOBAL
  // Índice en memoria, hecho la primera vez que se busca: ~31.000 versículos por Biblia. Las Biblias no
  // cambian mientras el programa está abierto; los cancioneros se vuelven a leer solo si cambiaron.
  // Índice compacto por Biblia: UN texto normalizado con todos los versículos (" palabras del versiculo \n")
  // y arreglos numéricos con la cita y dónde empieza cada versículo. El texto para mostrar se saca del texto
  // de la Biblia que ya está en memoria (lib/biblias.js lo guarda), así no se duplica.
  const BIB = new Map();   // nombre -> { sigla, n, normal, ini (Int32Array), b, c, v, h, crudo, tIni, tFin }
  function indiceBiblia(nombre) {
    if (BIB.has(nombre)) return BIB.get(nombre);
    const crudo = loadBible(nombre) || '';
    // Tildes y mayúsculas fuera de una sola vez (mucho más rápido que versículo por versículo)
    const sinTildes = crudo.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const lineasN = sinTildes.split('\n'), lineasC = crudo.split('\n');
    const max = lineasC.length;
    const B = new Uint8Array(max), C = new Uint8Array(max), V = new Uint16Array(max), H = new Uint16Array(max);
    const ini = new Int32Array(max + 1), tIni = new Int32Array(max), tFin = new Int32Array(max);
    const partes = [];
    let n = 0, pos = 0, posC = 0;
    for (let i = 0; i < max; i++) {
      const lc = lineasC[i], ln = lineasN[i] || '';
      const inicioLinea = posC; posC += lc.length + 1;
      const a = lc.indexOf('|'), b2 = lc.indexOf('|', a + 1), c3 = lc.indexOf('|', b2 + 1);
      if (a < 0 || b2 < 0 || c3 < 0) continue;
      const [v, h] = lc.slice(b2 + 1, c3).split('-').map((x) => parseInt(x, 10));
      const ini3 = ln.split('|', 3).join('|').length + 1; // la normalización no cambia los números ni los «|»
      const tn = ' ' + ln.slice(ini3).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
      if (!v || tn.length < 3) continue;
      B[n] = +lc.slice(0, a); C[n] = +lc.slice(a + 1, b2); V[n] = v; H[n] = h > v ? h : v;
      tIni[n] = inicioLinea + c3 + 1; tFin[n] = inicioLinea + lc.replace(/\r$/, '').length;
      ini[n] = pos; partes.push(tn); pos += tn.length + 1; n++;
    }
    ini[n] = pos;
    // latin1: un byte por letra (el texto normalizado solo tiene a-z, 0-9 y espacios): la mitad de memoria
    const e = { sigla: (nombre.split(' - ')[1] || nombre).trim(), n, normal: Buffer.from(partes.join('\n'), 'latin1').toString('latin1'), ini, b: B, c: C, v: V, h: H, crudo, tIni, tFin };
    BIB.set(nombre, e);
    return e;
  }
  const textoVerso = (e, i) => e.crudo.slice(e.tIni[i], e.tFin[i]).trim();
  // Versículo que contiene la posición p del texto normalizado (búsqueda binaria)
  function versoEn(e, p) {
    let lo = 0, hi = e.n - 1;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if (e.ini[m] <= p) lo = m; else hi = m - 1; }
    return lo;
  }
  // Recorre solo los versículos donde aparece la palabra más larga (la más rara): rápido aun con «dios»
  function* candidatos(e, Q) {
    const ancla = Q.palabras.reduce((a, w) => (w.length > a.length ? w : a), '');
    let p = e.normal.indexOf(ancla), ult = -1;
    while (p >= 0) {
      const i = versoEn(e, p);
      if (i !== ult) { ult = i; yield i; }
      p = e.normal.indexOf(ancla, e.ini[i + 1]); // salta al siguiente versículo
    }
  }
  const CANC = new Map();  // cancionero -> { mtime, canciones: [{ id, ti, le, tono, ac, n, l }] }
  function indiceCancionero(nombre) {
    const e = loadSongbookCached(nombre);
    if (!e) return [];
    const ya = CANC.get(nombre);
    if (ya && ya.mtime === e.mtime) return ya.canciones;
    let lista = [];
    try { lista = JSON.parse(e.json); } catch (_) { /* nada */ }
    const canciones = lista.map((s) => ({ id: s.id, ti: s.ti, le: s.le, tono: s.tono || '', ac: !!s.ac,
      n: ' ' + norm(s.ti + ' ' + (s.tien || '')) + ' ', l: ' ' + norm(s.le + ' ' + (s.leen || '')) + ' ' }));
    CANC.set(nombre, { mtime: e.mtime, canciones });
    return canciones;
  }
  // Palabras a buscar: «entre comillas» = frase exacta
  function consulta(q) {
    const frase = norm(q);
    const comillas = /^["«“].*["»”]$/.test(String(q).trim());
    const palabras = comillas ? [frase] : frase.split(' ').filter((w) => w.length > 1 || frase.length <= 2);
    return { frase, palabras: palabras.length ? palabras : [frase] };
  }
  // Puntos: frase completa > palabras completas > pedazos de palabra
  function puntos(hay, Q) {
    let s = 0;
    for (const w of Q.palabras) { const i = hay.indexOf(w); if (i < 0) return -1; s += hay[i - 1] === ' ' && hay[i + w.length] === ' ' ? 2 : 1; }
    if (Q.palabras.length > 1 && hay.includes(' ' + Q.frase + ' ')) s += 6;
    else if (Q.palabras.length > 1 && hay.includes(Q.frase)) s += 4;
    return s;
  }
  function primeraLinea(le, Q) {
    const lineas = String(le || '').split('\n').map((l) => l.trim()).filter(Boolean);
    return lineas.find((l) => { const n = ' ' + norm(l) + ' '; return Q.palabras.some((w) => n.includes(w)); }) || lineas[0] || '';
  }

  function buscar(q, preferida, limites = {}) {
    const t0 = Date.now();
    const Q = consulta(q);
    if (Q.frase.length < 2) return { q, biblia: [], canciones: [], notas: [], ms: 0 };
    // ---- Biblia: la versión elegida primero; si un versículo solo se encuentra con las palabras de otra
    // traducción, igual aparece (con la sigla de esa traducción)
    const biblias = listBibles();
    const orden = [preferida, ...biblias.filter((b) => b !== preferida)].filter((b) => biblias.includes(b));
    const refs = new Map();
    const MAX_REF = 400;
    const clave = (e, i) => e.b[i] * 1e6 + e.c[i] * 1e3 + e.v[i];
    for (const nombre of orden) {
      const e = indiceBiblia(nombre);
      for (const i of candidatos(e, Q)) {
        const s = puntos(e.normal.slice(e.ini[i], e.ini[i + 1] - 1), Q);
        if (s < 0) continue;
        const k = clave(e, i);
        const r = refs.get(k);
        if (r) { if (!r.versiones.includes(e.sigla)) r.versiones.push(e.sigla); if (s > r.puntos) r.puntos = s; continue; }
        if (refs.size >= MAX_REF) continue;
        refs.set(k, { b: e.b[i], c: e.c[i], v: e.v[i], h: e.h[i], texto: textoVerso(e, i), sigla: e.sigla, versiones: [e.sigla], puntos: s + (nombre === preferida ? 1 : 0) });
      }
    }
    // El texto que se muestra es el de la versión elegida (aunque las palabras coincidieran en otra)
    const pref = preferida && biblias.includes(preferida) ? indiceBiblia(preferida) : null;
    const biblia = [...refs.values()].sort((a, b) => b.puntos - a.puntos || a.b - b.b || a.c - b.c || a.v - b.v).slice(0, limites.biblia || 60);
    if (pref) {
      const pos = new Map();
      for (let i = 0; i < pref.n; i++) pos.set(clave(pref, i), i);
      for (const r of biblia) {
        const i = pos.get(r.b * 1e6 + r.c * 1e3 + r.v);
        if (i != null && r.sigla !== pref.sigla) { r.otra = r.sigla; r.texto = textoVerso(pref, i); r.sigla = pref.sigla; }
      }
    }
    // ---- Canciones (todos los cancioneros): título primero, luego letra
    const canciones = [];
    for (const libro of listSongbooks()) {
      for (const s of indiceCancionero(libro)) {
        const st = puntos(s.n, Q), sl = st < 0 ? puntos(s.l, Q) : -1;
        if (st < 0 && sl < 0) continue;
        canciones.push({ libro, id: s.id, ti: s.ti, tono: s.tono, ac: s.ac, enTitulo: st >= 0, linea: st >= 0 ? '' : primeraLinea(s.le, Q), puntos: st >= 0 ? 100 + st : sl });
      }
    }
    canciones.sort((a, b) => b.puntos - a.puntos || a.ti.localeCompare(b.ti, 'es'));
    // ---- Notas guardadas
    const notas = (Array.isArray(config.notas) ? config.notas : []).map((n) => {
      const s = puntos(' ' + norm(n.titulo + ' ' + n.cuerpo) + ' ', Q);
      return s < 0 ? null : { id: n.id, titulo: n.titulo, linea: primeraLinea(n.cuerpo, Q), puntos: s };
    }).filter(Boolean).sort((a, b) => b.puntos - a.puntos).slice(0, 15);
    return { q, palabras: Q.palabras, biblia, totalBiblia: refs.size >= MAX_REF ? MAX_REF + '+' : refs.size,
      canciones: canciones.slice(0, limites.canciones || 40), totalCanciones: canciones.length, notas, ms: Date.now() - t0 };
  }

  // ================================================================ 🎸 MÚSICOS
  state.musicos = null; // { libro, id, ti, t }: canción abierta en el panel (la vista de músicos la sigue)

  // ================================================================ Rutas
  const PREFIJOS = /^\/api\/(perfil|asistencia|buscar|musicos)/;
  async function rutas(req, res, p, url) {
    if (!PREFIJOS.test(p)) return false;
    if (p === '/api/perfil') {
      if (req.method === 'PUT') {
        config.perfil = state.perfil = limpiarPerfil(await readBody(req));
        saveConfig(); broadcast();
      }
      return sendJSON(res, config.perfil);
    }
    // Al abrir la ventana de búsqueda: prepara el índice de las Biblias de a una, sin trabar el programa
    if (p === '/api/buscar/preparar') {
      const faltan = listBibles().filter((n) => !BIB.has(n));
      const una = () => { const n = faltan.shift(); if (!n) return; try { indiceBiblia(n); } catch (_) { /* se intenta al buscar */ } setImmediate(una); };
      setImmediate(una);
      return sendJSON(res, { ok: true, faltan: faltan.length });
    }
    if (p === '/api/buscar' && req.method === 'GET') {
      const q = txt(url.searchParams.get('q'), 120).trim();
      try { return sendJSON(res, buscar(q, txt(url.searchParams.get('v'), 200))); }
      catch (e) { return sendJSON(res, { error: 'No se pudo buscar: ' + e.message }, 500); }
    }
    if (p === '/api/musicos') {
      if (req.method === 'POST') {
        const b = await readBody(req);
        state.musicos = b && b.libro && b.id != null ? { libro: txt(b.libro, 120), id: txt(b.id, 40), ti: txt(b.ti, 200), t: Date.now() } : null;
        broadcast();
      }
      return sendJSON(res, state.musicos);
    }
    if (p.startsWith('/api/asistencia')) { const r = await rutasAsistencia(req, res, p, url); if (r !== false) return r; }
    return sendJSON(res, { error: 'No encontrado' }, 404);
  }

  // Al cerrar el programa no se pierde el conteo pendiente
  const alSalir = () => { if (asisT) guardarAsis(true); };
  process.on('exit', alSalir);

  return { rutas, buscar, csv, _hoy: hoy };
};
