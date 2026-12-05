/* PK-PENTECOSTAL · Salida: lo que rodea al texto
 *   🎨 Zona del tema (franja, tarjeta, marco, cine, lateral, titular)
 *   ✨ Animaciones encima o detrás del texto (dibujadas aquí mismo, sin videos) y animaciones propias
 *   🎬 Entrada de la letra (línea por línea, palabra por palabra, máquina de escribir…)
 *   🎮 Pantalla del juego de preguntas bíblicas
 */
(() => {
  'use strict';
  const ZONAS = ['centro', 'franja', 'tarjeta', 'marco', 'cine', 'lateral', 'titular'];
  const num = (v, d, a, b) => { const n = +v; return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
  const hexOk = (v, d) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : d);
  function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // ================================================================ Zona del tema
  // Devuelve dónde va el cuadro del texto (en cqw / cqh) y el relleno interior
  function geometria(est) {
    const z = ZONAS.includes(est.zona) ? est.zona : 'centro';
    const m = num(est.margen, 6, 0, 20), A = num(est.zonaAlto, 34, 10, 70);
    switch (z) {
      case 'franja': return { z, t: 100 - A, b: 0, l: 0, r: 0, px: m, py: Math.min(4, A * 0.12) };
      case 'tarjeta': return { z, t: m, b: m, l: m, r: m, px: 3.2, py: 4.5 };
      case 'marco': return { z, t: m * 0.6, b: m * 0.6, l: m * 0.6, r: m * 0.6, px: 4.5, py: 6.5 };
      case 'cine': { const c = Math.min(A, 30); return { z, t: c, b: c, l: 0, r: 0, px: m, py: 2.5 }; }
      case 'lateral': return { z, t: 0, b: 0, l: 0, r: 100 - Math.max(30, A), px: 4, py: 7 };
      case 'titular': return { z, t: 0, b: 100 - A, l: 0, r: 0, px: m, py: Math.min(5, A * 0.12) };
      default: return null;
    }
  }
  let zonaKey = '';
  function zona(el, est, hayTexto, modo) {
    const g = modo === 'pantalla' ? geometria(est) : null;
    el.classList.toggle('on', !!g && hayTexto);
    const key = g ? JSON.stringify([g, est.zonaColor, est.zonaOpacidad, est.zonaAcento]) : '';
    if (key === zonaKey) return;
    zonaKey = key;
    el.innerHTML = '';
    el.className = el.className.replace(/\bz-\w+/g, '').trim();
    if (!g) return;
    el.classList.add('z-' + g.z);
    const col = hexOk(est.zonaColor, '#000000'), op = num(est.zonaOpacidad, 55, 0, 100) / 100, ac = hexOk(est.zonaAcento, '#f5b301');
    const d = document.createElement('div');
    d.className = 'zd';
    Object.assign(d.style, { top: g.t + 'cqh', bottom: g.b + 'cqh', left: g.l + 'cqw', right: g.r + 'cqw' });
    switch (g.z) {
      case 'franja':
        d.style.background = `linear-gradient(180deg, ${rgba(col, op * 0.82)}, ${rgba(col, Math.min(1, op * 1.08))})`;
        d.style.borderTop = `max(4px, .55cqh) solid ${ac}`;
        break;
      case 'tarjeta':
        d.style.background = rgba(col, op);
        d.style.border = `max(2px, .22cqh) solid ${rgba(ac, 0.55)}`;
        d.style.borderRadius = '2.6cqh';
        d.style.backdropFilter = 'blur(10px) saturate(1.15)';
        d.style.boxShadow = `0 2cqh 6cqh rgba(0,0,0,.35), inset 0 0 0 1px ${rgba('#ffffff', 0.06)}`;
        break;
      case 'marco':
        d.style.border = `max(2px, .3cqh) solid ${ac}`;
        d.style.outline = `max(1px, .12cqh) solid ${rgba(ac, 0.6)}`;
        d.style.outlineOffset = '-1.3cqh';
        d.style.background = op > 0 ? rgba(col, op * 0.35) : 'transparent';
        d.innerHTML = '<i class="esq a"></i><i class="esq b"></i><i class="esq c"></i><i class="esq d"></i>';
        d.querySelectorAll('.esq').forEach((x) => (x.style.borderColor = ac));
        break;
      case 'cine': {
        Object.assign(d.style, { top: 0, bottom: 0 });
        d.innerHTML = `<i class="banda" style="top:0;height:${g.t}cqh"></i><i class="banda" style="bottom:0;height:${g.b}cqh"></i>`;
        break;
      }
      case 'lateral':
        d.style.background = `linear-gradient(90deg, ${rgba(col, Math.min(1, op * 1.1))} 0%, ${rgba(col, op)} 70%, ${rgba(col, 0)} 100%)`;
        d.innerHTML = `<i class="barra-v" style="background:${ac}"></i>`;
        break;
      case 'titular':
        d.style.background = `linear-gradient(180deg, ${rgba(col, Math.min(1, op * 1.15))} 0%, ${rgba(col, op * 0.7)} 75%, ${rgba(col, 0)} 100%)`;
        d.innerHTML = `<i class="barra-h" style="background:${ac}"></i>`;
        break;
    }
    el.appendChild(d);
  }

  // ================================================================ Entrada de la letra
  const ANIMS = ['lineas', 'palabras', 'maquina', 'subir', 'zoom', 'desenfoque', 'brillo'];
  function partir(raiz, clase) {
    // Envuelve cada palabra (o letra) de los textos de la diapositiva, sin tocar números de versículo ni la referencia
    const piezas = [];
    const recorrer = (n) => {
      for (const h of [...n.childNodes]) {
        if (h.nodeType === 3) {
          const t = h.nodeValue; if (!t.trim()) continue;
          const frag = document.createDocumentFragment();
          const partes = clase === 'an-c' ? [...t] : t.split(/(\s+)/);
          for (const p of partes) {
            if (!p) continue;
            if (/^\s+$/.test(p)) { frag.appendChild(document.createTextNode(p)); continue; }
            const s = document.createElement('span'); s.className = clase; s.textContent = p; frag.appendChild(s); piezas.push(s);
          }
          h.replaceWith(frag);
        } else if (h.nodeType === 1 && !h.matches('sup, .ref, .encab')) recorrer(h);
      }
    };
    recorrer(raiz);
    return piezas;
  }
  // txt = el bloque de texto ya armado (antes de ajustar el tamaño)
  function animarLetra(txt, anim, vel) {
    if (!ANIMS.includes(anim)) return 0;
    const v = num(vel, 1, 0.3, 3);
    txt.classList.add('an', 'an-' + anim);
    const lineas = [...txt.querySelectorAll('.l:not(.vacia)')];
    let fin = 0;
    if (anim === 'palabras' || anim === 'maquina') {
      const piezas = partir(txt, anim === 'maquina' ? 'an-c' : 'an-w');
      // La máquina de escribir nunca tarda más de ~4 s por diapositiva
      let paso = (anim === 'maquina' ? 0.035 : 0.16) / v;
      if (piezas.length * paso > 4.2 / Math.sqrt(v)) paso = (4.2 / Math.sqrt(v)) / piezas.length;
      piezas.forEach((s, i) => { s.style.animationDelay = (0.15 + i * paso).toFixed(3) + 's'; s.style.animationDuration = (anim === 'maquina' ? 0.05 : 0.55 / v).toFixed(2) + 's'; });
      fin = 0.15 + piezas.length * paso + 0.6;
    } else {
      const paso = 0.42 / v, dur = (anim === 'brillo' ? 1.6 : 0.75) / v;
      lineas.forEach((l, i) => { l.style.animationDelay = (0.1 + i * paso).toFixed(3) + 's'; l.style.animationDuration = dur.toFixed(2) + 's'; });
      fin = 0.1 + lineas.length * paso + dur;
    }
    const ref = txt.querySelector('.ref');
    if (ref) { ref.classList.add('an-ref'); ref.style.animationDelay = Math.min(fin, 5).toFixed(2) + 's'; }
    return fin;
  }

  // ================================================================ Animaciones (partículas)
  const TAU = Math.PI * 2;
  const rnd = (a, b) => a + Math.random() * (b - a);
  let animEl = null, animCv = null, animCtx = null, animCfg = null, animKey = '', parts = [], rafA = 0, tPrev = 0, tAnim = 0, sprite = null;
  const W = () => animCv.width, H = () => animCv.height;

  function hacerSprite(color) {
    // Punto de luz suave reutilizable (más rápido que dibujar un degradado por partícula)
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, rgba(color, 1)); gr.addColorStop(0.25, rgba(color, 0.65)); gr.addColorStop(1, rgba(color, 0));
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return c;
  }
  const CONF = ['#f5b301', '#e53935', '#1e88e5', '#43a047', '#8e24aa', '#00acc1', '#ff7043', '#ffffff'];
  function nueva(tipo, inicio) {
    const w = W(), h = H(), k = h / 1080;
    switch (tipo) {
      case 'luces': return { x: rnd(0, w), y: inicio ? rnd(0, h) : h + 80 * k, r: rnd(30, 120) * k, vy: -rnd(8, 30) * k, vx: rnd(-8, 8) * k, a: rnd(0.15, 0.5), f: rnd(0, TAU) };
      case 'destellos': return { x: rnd(0, w), y: rnd(0, h), r: rnd(10, 34) * k, vida: rnd(1.2, 3), t: inicio ? rnd(0, 3) : 0, giro: rnd(0, TAU) };
      case 'fuego': return { x: rnd(-0.05, 1.05) * w, y: h + rnd(0, 60) * k, r: rnd(18, 55) * k, vy: -rnd(110, 260) * k, vx: rnd(-25, 25) * k, vida: rnd(1.4, 3.2), t: inicio ? rnd(0, 2) : 0, f: rnd(0, TAU) };
      case 'lluvia': return { x: rnd(-0.2, 1.1) * w, y: inicio ? rnd(-h, h) : rnd(-h * 0.3, -20 * k), l: rnd(40, 120) * k, v: rnd(700, 1300) * k, a: rnd(0.15, 0.55), g: rnd(0.8, 2.2) * k };
      case 'estrellas': return { x: rnd(0, w), y: rnd(0, h), r: rnd(0.6, 2.6) * k, f: rnd(0, TAU), s: rnd(0.6, 2.2) };
      case 'nieve': return { x: rnd(0, w), y: inicio ? rnd(0, h) : -20 * k, r: rnd(2, 7) * k, vy: rnd(40, 110) * k, f: rnd(0, TAU), am: rnd(10, 45) * k };
      case 'confeti': return { x: rnd(0, w), y: inicio ? rnd(-h, h) : rnd(-h * 0.2, -20 * k), w: rnd(8, 18) * k, vy: rnd(120, 260) * k, vx: rnd(-40, 40) * k, rot: rnd(0, TAU), vr: rnd(-4, 4), c: CONF[Math.floor(Math.random() * CONF.length)], f: rnd(0, TAU) };
      case 'burbujas': return { x: rnd(0, w), y: inicio ? rnd(0, h) : h + 40 * k, r: rnd(8, 34) * k, vy: -rnd(40, 120) * k, f: rnd(0, TAU), am: rnd(10, 30) * k };
      case 'palomas': return { x: rnd(0, w), y: inicio ? rnd(0, h) : -40 * k, l: rnd(26, 60) * k, vy: rnd(30, 70) * k, f: rnd(0, TAU), am: rnd(30, 80) * k, rot: rnd(-0.6, 0.6) };
      default: return null;
    }
  }
  function cuantas(tipo, inten) {
    const base = { luces: 34, destellos: 46, fuego: 130, lluvia: 160, estrellas: 260, nieve: 220, confeti: 160, burbujas: 50, palomas: 26, rayos: 1 }[tipo] || 40;
    return Math.max(1, Math.round(base * (0.15 + inten / 100 * 1.25)));
  }
  function dibujar(t, dt) {
    const g = animCtx, c = animCfg, w = W(), h = H(), k = h / 1080, v = c.velocidad || 1;
    const col = hexOk(c.color, '#ffffff'), inten = num(c.intensidad, 50, 5, 100) / 100;
    g.clearRect(0, 0, w, h);
    const objetivo = cuantas(c.tipo, inten * 100);
    while (parts.length < objetivo) parts.push(nueva(c.tipo, true));
    if (parts.length > objetivo) parts.length = objetivo;
    switch (c.tipo) {
      case 'rayos': {
        // Rayos de gloria que bajan desde arriba y giran despacio
        g.save(); g.globalCompositeOperation = 'lighter';
        const cx = w / 2, cy = -h * 0.18, n = 14, L = Math.hypot(w, h) * 1.2;
        for (let i = 0; i < n; i++) {
          const a = Math.PI / 2 + Math.sin(t * 0.07 * v + i) * 0.03 + (i - (n - 1) / 2) * 0.12 + Math.sin(t * 0.11 * v) * 0.08;
          const ancho = 0.035 + 0.025 * Math.sin(t * 0.5 * v + i * 1.7);
          const al = (0.05 + 0.07 * (0.5 + 0.5 * Math.sin(t * 0.6 * v + i * 2.3))) * (0.4 + inten);
          const gr = g.createLinearGradient(cx, cy, cx + Math.cos(a) * L * 0.7, cy + Math.sin(a) * L * 0.7);
          gr.addColorStop(0, rgba(col, al)); gr.addColorStop(1, rgba(col, 0));
          g.fillStyle = gr; g.beginPath(); g.moveTo(cx, cy);
          g.lineTo(cx + Math.cos(a - ancho) * L, cy + Math.sin(a - ancho) * L); g.lineTo(cx + Math.cos(a + ancho) * L, cy + Math.sin(a + ancho) * L);
          g.closePath(); g.fill();
        }
        const brillo = g.createRadialGradient(cx, 0, 0, cx, 0, h * 0.7);
        brillo.addColorStop(0, rgba(col, 0.25 * (0.4 + inten))); brillo.addColorStop(1, rgba(col, 0));
        g.fillStyle = brillo; g.fillRect(0, 0, w, h);
        g.restore();
        return;
      }
      case 'luces':
        g.globalCompositeOperation = 'lighter';
        for (const p of parts) {
          p.y += p.vy * dt * v; p.x += p.vx * dt * v + Math.sin(t * 0.4 + p.f) * 0.2 * k;
          if (p.y < -p.r * 2) Object.assign(p, nueva('luces', false));
          g.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(t * 0.9 * v + p.f)) * (0.5 + inten * 0.7);
          g.drawImage(sprite, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
        }
        break;
      case 'destellos':
        g.globalCompositeOperation = 'lighter';
        for (const p of parts) {
          p.t += dt * v;
          if (p.t > p.vida) Object.assign(p, nueva('destellos', false));
          const e = Math.sin(Math.PI * p.t / p.vida), r = p.r * e;
          g.globalAlpha = e * (0.55 + inten * 0.45);
          g.drawImage(sprite, p.x - r * 1.4, p.y - r * 1.4, r * 2.8, r * 2.8);
          g.save(); g.translate(p.x, p.y); g.rotate(p.giro + p.t * 0.6);
          g.fillStyle = rgba(col, 1); g.beginPath();
          for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.moveTo(0, 0); g.quadraticCurveTo(r * 0.12, r * 0.12, r * 1.6, 0); g.quadraticCurveTo(r * 0.12, -r * 0.12, 0, 0); }
          g.fill(); g.restore();
        }
        break;
      case 'fuego':
        // Lenguas de fuego: llamitas que suben desde abajo y se apagan
        g.globalCompositeOperation = 'lighter';
        for (const p of parts) {
          p.t += dt * v; p.y += p.vy * dt * v; p.x += (p.vx + Math.sin(t * 3 + p.f) * 30 * k) * dt * v;
          if (p.t > p.vida || p.y < -p.r) Object.assign(p, nueva('fuego', false));
          const q = p.t / p.vida, r = p.r * (1 - q * 0.6);
          g.globalAlpha = Math.max(0, (1 - q)) * (0.35 + inten * 0.5);
          g.drawImage(q < 0.35 ? sprite : spriteB, p.x - r, p.y - r * 1.3, r * 2, r * 2.6);
        }
        break;
      case 'lluvia':
        g.globalCompositeOperation = 'lighter';
        g.lineCap = 'round';
        for (const p of parts) {
          p.y += p.v * dt * v; p.x += p.v * 0.18 * dt * v;
          if (p.y - p.l > h) Object.assign(p, nueva('lluvia', false));
          const gr = g.createLinearGradient(p.x, p.y - p.l, p.x + p.l * 0.18, p.y);
          gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(1, rgba(col, p.a * (0.5 + inten * 0.6)));
          g.strokeStyle = gr; g.lineWidth = p.g; g.beginPath(); g.moveTo(p.x - p.l * 0.18, p.y - p.l); g.lineTo(p.x, p.y); g.stroke();
        }
        break;
      case 'estrellas':
        for (const p of parts) {
          const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * p.s * v + p.f));
          g.globalAlpha = a * (0.5 + inten * 0.5); g.fillStyle = col;
          g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill();
        }
        // Estrella fugaz de vez en cuando
        if (!dibujar.fugaz && Math.random() < dt * 0.12 * v) dibujar.fugaz = { x: rnd(0.1, 0.7) * w, y: rnd(0, 0.35) * h, t: 0 };
        if (dibujar.fugaz) {
          const f = dibujar.fugaz; f.t += dt * v;
          const x = f.x + f.t * 900 * k, y = f.y + f.t * 380 * k, gr = g.createLinearGradient(x - 220 * k, y - 93 * k, x, y);
          gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(1, rgba(col, 0.9 * (1 - f.t)));
          g.globalAlpha = 1; g.strokeStyle = gr; g.lineWidth = 2.5 * k; g.beginPath(); g.moveTo(x - 220 * k, y - 93 * k); g.lineTo(x, y); g.stroke();
          if (f.t > 1) dibujar.fugaz = null;
        }
        break;
      case 'nieve':
        g.fillStyle = col;
        for (const p of parts) {
          p.y += p.vy * dt * v; const x = p.x + Math.sin(t * 0.8 * v + p.f) * p.am;
          if (p.y > h + 10) Object.assign(p, nueva('nieve', false));
          g.globalAlpha = 0.55 + inten * 0.4; g.beginPath(); g.arc(x, p.y, p.r, 0, TAU); g.fill();
        }
        break;
      case 'confeti':
        for (const p of parts) {
          p.y += p.vy * dt * v; p.x += (p.vx + Math.sin(t * 2 + p.f) * 40 * k) * dt * v; p.rot += p.vr * dt * v;
          if (p.y > h + 30) Object.assign(p, nueva('confeti', false));
          g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.cos(t * 4 * v + p.f));
          g.globalAlpha = 0.6 + inten * 0.4; g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2); g.restore();
        }
        break;
      case 'burbujas':
        for (const p of parts) {
          p.y += p.vy * dt * v; const x = p.x + Math.sin(t * 1.1 * v + p.f) * p.am;
          if (p.y < -p.r * 2) Object.assign(p, nueva('burbujas', false));
          g.globalAlpha = 0.35 + inten * 0.4;
          g.strokeStyle = rgba(col, 0.9); g.lineWidth = Math.max(1, p.r * 0.08);
          g.fillStyle = rgba(col, 0.08);
          g.beginPath(); g.arc(x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
          g.fillStyle = rgba('#ffffff', 0.7); g.beginPath(); g.arc(x - p.r * 0.35, p.y - p.r * 0.35, p.r * 0.18, 0, TAU); g.fill();
        }
        break;
      case 'palomas':
        // Plumas blancas que caen meciéndose
        for (const p of parts) {
          p.y += p.vy * dt * v; const x = p.x + Math.sin(t * 0.7 * v + p.f) * p.am, rot = p.rot + Math.sin(t * 0.7 * v + p.f) * 0.5;
          if (p.y > h + p.l) Object.assign(p, nueva('palomas', false));
          g.save(); g.translate(x, p.y); g.rotate(rot); g.globalAlpha = 0.55 + inten * 0.4;
          g.fillStyle = rgba(col, 0.92); g.beginPath(); g.ellipse(0, 0, p.l * 0.2, p.l * 0.5, 0, 0, TAU); g.fill();
          g.strokeStyle = rgba('#b0b8c8', 0.8); g.lineWidth = Math.max(1, p.l * 0.03); g.beginPath(); g.moveTo(0, -p.l * 0.5); g.lineTo(0, p.l * 0.65); g.stroke();
          g.restore();
        }
        break;
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
  let spriteB = null;
  function bucle(ahora) {
    rafA = 0;
    if (!animCfg || !animCv || !animCv.isConnected) return;
    const dt = Math.min(0.05, (ahora - (tPrev || ahora)) / 1000); tPrev = ahora; tAnim += dt;
    // Tamaño: el del lienzo, sin pasar de 1920 de ancho (se ve igual y gasta mucho menos)
    const cw = animEl.clientWidth, ch = animEl.clientHeight, f = Math.min(1, 1920 / Math.max(1, cw));
    const tw = Math.max(2, Math.round(cw * f)), th = Math.max(2, Math.round(ch * f));
    if (animCv.width !== tw || animCv.height !== th) { animCv.width = tw; animCv.height = th; parts = []; }
    dibujar(tAnim, dt);
    rafA = requestAnimationFrame(bucle);
  }
  function animacion(el, a, modo) {
    animEl = el;
    const on = modo === 'pantalla' && !!a && !!a.tipo;
    el.classList.toggle('on', on);
    el.style.zIndex = on && a.capa === 'detras' ? '' : '4';
    const key = on ? JSON.stringify([a.tipo, a.url, a.color]) : '';
    if (on) animCfg = a;
    if (key === animKey) return;
    animKey = key;
    cancelAnimationFrame(rafA); rafA = 0;
    el.querySelectorAll('video').forEach((v) => { v.pause(); v.removeAttribute('src'); v.load(); });
    el.innerHTML = ''; parts = []; animCv = null; dibujar.fugaz = null;
    if (!on) { animCfg = null; return; }
    if (a.tipo === 'archivo') {
      if (!a.url) return;
      const video = /\.webm$/i.test(a.url);
      const m = document.createElement(video ? 'video' : 'img');
      if (video) Object.assign(m, { src: a.url, loop: true, muted: true, autoplay: true, playsInline: true });
      else m.src = a.url;
      m.className = 'anim-archivo';
      el.appendChild(m);
      if (video) m.play().catch(() => {});
      return;
    }
    animCv = document.createElement('canvas');
    el.appendChild(animCv);
    animCtx = animCv.getContext('2d');
    const col = hexOk(a.color, '#ffffff');
    sprite = hacerSprite(a.tipo === 'fuego' ? '#ffd27a' : col);
    spriteB = hacerSprite(a.tipo === 'fuego' ? '#ff4d00' : col);
    tPrev = 0;
    rafA = requestAnimationFrame(bucle);
  }

  // ================================================================ Juego de preguntas
  const FORMAS = ['▲', '◆', '●', '■'], LETRAS = ['A', 'B', 'C', 'D'];
  let jEl = null, jKey = '', jRaf = 0, jEst = null, relojDif = () => 0, suena = false, audio = null, ultimoTic = -1, finSonado = '', revelSonado = '', qrHtml = '', qrPedido = false;
  function tono(f, dur, vol = 0.18, tipo = 'triangle', cuando = 0) {
    if (!suena || !jEst || !jEst.sonido) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = audio.currentTime + cuando, o = audio.createOscillator(), g = audio.createGain();
      o.type = tipo; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(audio.destination); o.start(t0); o.stop(t0 + dur + 0.05);
    } catch (_) { /* sin audio */ }
  }
  async function pedirQR() {
    if (qrPedido) return; qrPedido = true;
    try {
      const info = await (await fetch('/api/info')).json();
      const ip = (info.ips || [])[0];
      const url = ip ? `http://${ip}:${info.puerto}/juego` : location.origin + '/juego';
      let svg = '';
      if (window.qrcode) { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); svg = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true, alt: '' }); }
      qrHtml = `<div class="j-qrcol"><div class="j-qr">${svg}</div><div class="j-url">${esc(url.replace(/^http:\/\//, ''))}</div></div>`;
      jKey = ''; if (jEst) juego(jEl, jEst);
    } catch (_) { qrPedido = false; }
  }
  const en = () => /^en/.test(document.documentElement.lang || '') || window.PK_IDIOMA_EN;
  function tamPregunta(t) { const n = String(t || '').length; return n > 140 ? 5.4 : n > 95 ? 6.4 : n > 60 ? 7.4 : 8.6; }
  function tamOpcion(o) { const n = Math.max(...o.map((x) => String(x).length)); return n > 60 ? 3.6 : n > 38 ? 4.4 : n > 22 ? 5.2 : 6.2; }
  function equiposHtml(J, grande) {
    if (!J.equipos || !J.equipos.length) return '';
    const max = Math.max(1, ...J.equipos.map((e) => e.puntos));
    return `<div class="j-equipos${grande ? ' grande' : ''}">` + J.equipos.map((e) => `<div class="j-eq"><span class="j-eq-n" style="background:${esc(e.color)}">${esc(e.nombre)}</span>`
      + (grande ? `<div class="j-eq-barra"><i style="width:${Math.max(2, e.puntos / max * 100).toFixed(1)}%;background:${esc(e.color)}"></i></div>` : '')
      + `<b>${e.puntos}</b></div>`).join('') + '</div>';
  }
  function juego(el, J) {
    jEl = el; jEst = J;
    const on = !!J && J.visible && !!J.fase;
    el.classList.toggle('on', on);
    document.body.classList.toggle('con-juego', on);
    if (!on) { cancelAnimationFrame(jRaf); jRaf = 0; jKey = ''; return; }
    if (J.publico && !qrHtml) pedirQR();
    const key = JSON.stringify([J.id, J.fase, J.n, J.correcta, J.conteo, J.equipos, J.ranking, J.jugadores, J.publico, qrHtml.length, Math.floor((J.respuestas || 0))]);
    if (key === jKey) return;
    jKey = key;
    const E = en();
    let h = `<div class="j-cab"><span class="j-logo">🎮 ${esc(J.titulo || '')}</span><span class="j-num">${J.fase === 'portada' || J.fase === 'final' ? '' : `${E ? 'Question' : 'Pregunta'} ${J.n} / ${J.total}`}</span></div>`;
    if (J.fase === 'portada') {
      h += `<div class="j-portada"><div class="j-tit">${esc(J.titulo || '')}</div>`
        + `<div class="j-sub">${J.total} ${E ? 'questions' : 'preguntas'} · ${J.dur} ${E ? 'seconds each' : 'segundos cada una'}</div>`
        + (J.publico ? `<div class="j-unete">${qrHtml}<div class="j-unete-t"><b>${E ? 'Play from your phone!' : '¡Juegue desde su celular!'}</b><span>${E ? 'Scan the code and type your name' : 'Escanee el código y escriba su nombre'}</span><span class="j-jug">👥 ${J.jugadores} ${E ? 'players' : (J.jugadores === 1 ? 'jugador' : 'jugadores')}</span></div></div>` : '')
        + equiposHtml(J, false) + '</div>';
    } else if (J.fase === 'pregunta' || J.fase === 'respuesta') {
      const q = J.pregunta || { p: '', o: [] };
      const rev = J.correcta != null;
      const totalResp = rev && J.conteo ? J.conteo.reduce((a, b) => a + b, 0) : 0;
      h += `<div class="j-cat">${esc(q.cat || '')}</div><div class="j-preg" style="font-size:${tamPregunta(q.p)}cqh">${esc(q.p)}</div>`
        + `<div class="j-ops" style="font-size:${tamOpcion(q.o)}cqh">` + q.o.map((o, i) => {
          const cls = rev ? (i === J.correcta ? ' ok' : ' mal') : '';
          const cnt = rev && J.publico && J.conteo ? `<span class="j-cnt">${J.conteo[i]}${totalResp ? '' : ''}</span>` : '';
          return `<div class="j-op o${i}${cls}"><span class="j-f">${FORMAS[i]}</span><span class="j-l">${LETRAS[i]}</span><span class="j-t">${esc(o)}</span>${rev && i === J.correcta ? '<span class="j-check">✔</span>' : ''}${cnt}</div>`;
        }).join('') + '</div>'
        + `<div class="j-pie">${!rev ? '<div class="j-reloj"><i></i><b></b></div>' : `<div class="j-ref">${q.ref ? '📖 ' + esc(q.ref) : ''}</div>`}`
        + (J.publico ? `<span class="j-resp">✋ ${J.respuestas} / ${J.jugadores}</span>` : '') + '</div>'
        + equiposHtml(J, false);
    } else if (J.fase === 'tabla' || J.fase === 'final') {
      const fin = J.fase === 'final';
      let ganador = '';
      if (fin) {
        const eqs = (J.equipos || []).slice().sort((a, b) => b.puntos - a.puntos);
        if (eqs.length && eqs[0].puntos > 0) ganador = eqs.length > 1 && eqs[0].puntos === eqs[1].puntos ? (E ? 'It\'s a tie!' : '¡Empate!') : eqs[0].nombre;
        else if (J.ranking && J.ranking.length) ganador = J.ranking[0].nombre;
      }
      h += `<div class="j-tabla">${fin ? `<div class="j-tit">🏆 ${ganador ? esc(ganador) : (E ? 'Well done!' : '¡Muy bien!')}</div><div class="j-sub">${E ? 'Final score' : 'Resultado final'}</div>` : `<div class="j-tit chico">${E ? 'Scoreboard' : 'Tabla de puntos'}</div>`}`
        + equiposHtml(J, true)
        + (J.ranking && J.ranking.length ? '<ol class="j-rank">' + J.ranking.map((r, i) => `<li><span class="j-pos">${['🥇', '🥈', '🥉'][i] || (i + 1)}</span><span class="j-rn">${esc(r.nombre)}</span><b>${r.puntos}</b></li>`).join('') + '</ol>' : '')
        + '</div><canvas class="j-confeti"></canvas>';
    }
    el.innerHTML = h;
    // Sonidos y efectos de una sola vez
    if (J.fase === 'respuesta' && revelSonado !== J.id + ':' + J.n) { revelSonado = J.id + ':' + J.n; [[659.3, 0], [880, 0.12]].forEach(([f, c]) => tono(f, 0.5, 0.2, 'triangle', c)); }
    if (J.fase === 'final' && finSonado !== String(J.id)) {
      finSonado = String(J.id);
      [[523.3, 0], [659.3, 0.12], [784, 0.24], [1046.5, 0.38]].forEach(([f, c]) => { tono(f, 0.9, 0.2, 'triangle', c); tono(f * 2, 0.5, 0.05, 'sine', c); });
      confeti(el.querySelector('.j-confeti'));
    }
    cancelAnimationFrame(jRaf); jRaf = 0;
    if (J.fase === 'pregunta') reloj();
  }
  function reloj() {
    jRaf = 0;
    const J = jEst; if (!J || J.fase !== 'pregunta' || !jEl) return;
    const r = jEl.querySelector('.j-reloj'); if (!r) return;
    const resta = Math.max(0, J.dur - (Date.now() + relojDif() - J.inicio) / 1000);
    r.querySelector('i').style.width = (resta / J.dur * 100).toFixed(2) + '%';
    const s = Math.ceil(resta);
    r.querySelector('b').textContent = s;
    r.classList.toggle('poco', resta <= 5);
    if (s !== ultimoTic && s <= 5 && s > 0) { ultimoTic = s; tono(1200, 0.08, 0.12, 'square'); }
    if (s === 0 && ultimoTic !== 0) { ultimoTic = 0; tono(220, 0.5, 0.18, 'sawtooth'); }
    if (resta > 0) jRaf = requestAnimationFrame(reloj); else r.classList.add('fin');
  }
  function confeti(cv) {
    if (!cv) return;
    const Wc = cv.width = cv.clientWidth, Hc = cv.height = cv.clientHeight, g = cv.getContext('2d');
    const P = Array.from({ length: 260 }, () => ({ x: Wc * rnd(0.1, 0.9), y: Hc * 0.4, vx: rnd(-0.5, 0.5) * Wc * 0.014, vy: -Hc * rnd(0.012, 0.03), r: rnd(0, TAU), vr: rnd(-0.15, 0.15), c: CONF[Math.floor(Math.random() * CONF.length)], w: Hc * rnd(0.008, 0.018) }));
    const ini = performance.now();
    const paso = (ahora) => {
      const t = (ahora - ini) / 1000;
      g.clearRect(0, 0, Wc, Hc);
      for (const p of P) { p.vy += Hc * 0.0005; p.x += p.vx; p.y += p.vy; p.r += p.vr; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - t / 5); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2); g.restore(); }
      if (t < 5 && cv.isConnected) requestAnimationFrame(paso); else g.clearRect(0, 0, Wc, Hc);
    };
    requestAnimationFrame(paso);
  }

  window.PKEscena = {
    geometria, zona, animarLetra, animacion, juego,
    iniciar(o) { suena = !!o.suena; if (o.relojDif) relojDif = o.relojDif; },
  };
})();
