// PK-PENTECOSTAL · Sugerencias de mejora y WhatsApp directo con el autor
// La sugerencia se guarda primero en este equipo (BSPK/sugerencias.json) y luego se envía al buzón de
// Google del autor. Si no hay internet queda pendiente y se reintenta sola: nunca se pierde.
// El número y el buzón vienen en lib/contacto.json, pero manda la copia de la página web
// (descargas/contacto.json): si el autor cambia el buzón, basta con publicar la página, sin otra versión.
// Solo se envía lo que la persona escribió, la versión del programa y el sistema (Windows, Mac o Linux).
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const TIPOS = ['mejora', 'error', 'otro'];
const MAX_COLA = 50;
const CADA_MS = 10 * 60 * 1000;
const WEB_CADA_MS = 6 * 60 * 60 * 1000;
const CONTACTO_WEB = process.env.PK_CONTACTO_WEB ?? (process.env.PK_BUZON ? '' : 'https://sebaslw.github.io/pk-pentecostal.io/descargas/contacto.json');
// En las pruebas el buzón falso es local; en la vida real solo se acepta un buzón de Google
const buzonValido = (u) => /^https:\/\/script\.google\.com\/\S+\/exec$/.test(u || '') || (!!process.env.PK_CONTACTO_WEB && /^http:\/\/127\.0\.0\.1:\d+\//.test(u || ''));
const txt = (v, n) => String(v == null ? '' : v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);

function leerContacto() {
  let c = {};
  try { c = JSON.parse(fs.readFileSync(path.join(__dirname, 'contacto.json'), 'utf8')); } catch (_) { /* sin datos */ }
  const buzon = process.env.PK_BUZON ?? (buzonValido(c.buzon) ? c.buzon : '');
  return { whatsapp: String(c.whatsapp || '').replace(/\D/g, ''), buzon };
}

module.exports = function crearSugerencias({ readBody, sendJSON, BSPK, version }) {
  const CONTACTO = leerContacto();
  const ARCHIVO = path.join(BSPK, 'sugerencias.json');
  const ARCHIVO_WEB = path.join(BSPK, 'contacto-web.json'); // última copia de la página (para abrir sin internet)
  const SISTEMA = { win32: 'Windows', darwin: 'Mac', linux: 'Linux' }[process.platform] || process.platform;

  let cola = [];
  try { const l = JSON.parse(fs.readFileSync(ARCHIVO, 'utf8')); if (Array.isArray(l)) cola = l.filter((s) => s && s.id && s.texto); } catch (_) { /* no hay pendientes */ }

  // Lo que publicó la página manda sobre lo que trae el programa
  function aplicarWeb(c) {
    if (!c || typeof c !== 'object') return false;
    if (buzonValido(c.buzon)) CONTACTO.buzon = c.buzon;
    const n = String(c.whatsapp || '').replace(/\D/g, '');
    if (n.length >= 10 && n.length <= 15) CONTACTO.whatsapp = n;
    return true;
  }
  let revisadoWeb = 0;
  if (CONTACTO_WEB) try { aplicarWeb(JSON.parse(fs.readFileSync(ARCHIVO_WEB, 'utf8'))); } catch (_) { /* primera vez */ }
  async function revisarWeb(forzar) {
    if (!CONTACTO_WEB || (!forzar && Date.now() - revisadoWeb < WEB_CADA_MS)) return;
    revisadoWeb = Date.now();
    try {
      const r = await fetch(CONTACTO_WEB, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!r.ok) return;
      const c = await r.json();
      if (aplicarWeb(c)) { fs.mkdirSync(BSPK, { recursive: true }); fs.writeFileSync(ARCHIVO_WEB, JSON.stringify(c)); }
    } catch (_) { /* sin internet: sigue con lo que tenía */ }
  }

  function guardar() {
    fs.mkdirSync(BSPK, { recursive: true });
    fs.writeFileSync(ARCHIVO + '.tmp', JSON.stringify(cola, null, 1));
    fs.renameSync(ARCHIVO + '.tmp', ARCHIVO);
  }

  async function mandar(s) {
    const r = await fetch(CONTACTO.buzon, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion: 'sugerencia', ...s }), signal: AbortSignal.timeout(15000),
    });
    // Google responde 200 también en sus páginas de error: solo vale un JSON con ok
    const j = await r.json();
    if (!j || j.ok !== true) throw new Error((j && j.error) || 'El buzón no aceptó la sugerencia');
  }

  // Un solo envío a la vez; quien llega mientras tanto espera a que se procese también lo suyo
  let cadena = Promise.resolve();
  function enviarPendientes() {
    cadena = cadena.then(async () => {
      if (!cola.length) return;
      await revisarWeb();
      if (!CONTACTO.buzon) return;
      for (const s of [...cola]) {
        // sin conexión o buzón cambiado: se pregunta a la página y se reintenta después
        try { await mandar(s); } catch (_) { revisadoWeb = Math.min(revisadoWeb, Date.now() - WEB_CADA_MS + CADA_MS); return; }
        cola = cola.filter((x) => x.id !== s.id);
        guardar();
      }
    }).catch((e) => console.log('  Sugerencias: ' + e.message));
    return cadena;
  }
  setTimeout(() => revisarWeb(true).then(enviarPendientes), 20000).unref();
  setInterval(() => { if (cola.length) enviarPendientes(); }, CADA_MS).unref();

  async function rutas(req, res, p) {
    if (p === '/api/contacto' && req.method === 'GET') {
      return sendJSON(res, { whatsapp: CONTACTO.whatsapp, buzon: !!CONTACTO.buzon, pendientes: cola.length });
    }
    if (p === '/api/sugerencia' && req.method === 'POST') {
      const b = await readBody(req, 64 * 1024);
      const texto = txt(b.texto, 2000);
      if (texto.length < 5) return sendJSON(res, { error: 'Escriba su sugerencia' }, 400);
      if (!CONTACTO.buzon) return sendJSON(res, { error: 'El buzón todavía no está activo. Use WhatsApp.' }, 503);
      if (cola.length >= MAX_COLA) return sendJSON(res, { error: 'Hay muchas sugerencias sin enviar. Conecte el computador a internet.' }, 429);
      const s = {
        id: crypto.randomUUID(), fecha: new Date().toISOString(), tipo: TIPOS.includes(b.tipo) ? b.tipo : 'otro', texto,
        nombre: txt(b.nombre, 80), iglesia: txt(b.iglesia, 120), contacto: txt(b.contacto, 80), version, sistema: SISTEMA,
      };
      cola.push(s);
      try { guardar(); } catch (e) { cola.pop(); throw e; }
      await enviarPendientes();
      return sendJSON(res, { ok: true, enviada: !cola.some((x) => x.id === s.id) });
    }
    return false;
  }
  return { rutas };
};
