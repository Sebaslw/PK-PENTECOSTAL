// PK-PENTECOSTAL · Sonidos de fábrica para los stingers (transiciones de OBS)
// Se GENERAN aquí con matemáticas (ruido filtrado, campanas, barridos): son propios de PK-PENTECOSTAL y no
// tienen derechos de terceros. Uso:  node electron/sonidos-fabrica.js   → PK-PENTECOSTAL/obs/sonidos-pk/*.wav
'use strict';
const fs = require('fs');
const path = require('path');

const SR = 44100;
const DEST = path.join(__dirname, '..', 'PK-PENTECOSTAL', 'obs', 'sonidos-pk');

// Ruido reproducible (mismo archivo en cada compilación)
let semilla = 20261129;
const azar = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296 * 2 - 1; };
const env = (t, a, d) => (t < a ? t / a : Math.exp(-(t - a) / d));
const muestras = (seg) => new Float32Array(Math.round(seg * SR));

function wav(datos) { // estéreo 16 bits: [izq, der]
  const [L, R] = datos, n = L.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
  let pico = 0; for (let i = 0; i < n; i++) pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i]));
  const k = pico > 0 ? 0.89 / pico : 1;
  for (let i = 0; i < n; i++) {
    const fin = Math.min(1, (n - i) / (SR * 0.02)); // sin chasquido al final
    buf.writeInt16LE(Math.round(L[i] * k * fin * 32767), 44 + i * 4);
    buf.writeInt16LE(Math.round(R[i] * k * fin * 32767), 46 + i * 4);
  }
  return buf;
}
const mono = (x) => [x, x];

// Ruido con filtro paso bajo que se abre y se cierra (whoosh), con paneo de izquierda a derecha
function whoosh(seg, pico = 0.45, abre = 0.9, invertir = false) {
  const L = muestras(seg), R = muestras(seg);
  let y1 = 0, y2 = 0;
  for (let i = 0; i < L.length; i++) {
    const t = i / L.length, u = invertir ? 1 - t : t;
    // Sube hasta el pico y baja después (curvas suaves)
    const forma = u < pico ? Math.pow(Math.sin(Math.PI / 2 * u / pico), 2) : Math.pow(Math.cos(Math.PI / 2 * (u - pico) / (1 - pico)), 2);
    const a = 0.01 + abre * forma * 0.35;
    y1 += a * (azar() - y1); y2 += a * (y1 - y2);
    const pan = u;
    L[i] = y2 * forma * (1 - pan * 0.7); R[i] = y2 * forma * (0.3 + pan * 0.7);
  }
  return [L, R];
}
function campana(seg, f0, brillo = 1) {
  const x = muestras(seg);
  const parciales = [[1, 1, 1.6], [2.76, 0.5 * brillo, 0.9], [5.4, 0.25 * brillo, 0.5], [8.93, 0.12 * brillo, 0.3], [0.5, 0.3, 2.2]];
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    let v = 0;
    for (const [m, a, d] of parciales) v += a * Math.sin(2 * Math.PI * f0 * m * t) * env(t, 0.004, d * seg / 2.5);
    x[i] = v;
  }
  return mono(x);
}
function impacto(seg) {
  const x = muestras(seg);
  let y = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR;
    const f = 42 + 70 * Math.exp(-t * 9);
    y += 0.08 * (azar() - y);
    x[i] = Math.sin(2 * Math.PI * f * t) * env(t, 0.003, 0.45) + y * 2.2 * env(t, 0.001, 0.08);
  }
  return mono(x);
}
function barrido(seg, f1, f2) {
  const L = muestras(seg), R = muestras(seg);
  let fase = 0, y = 0;
  for (let i = 0; i < L.length; i++) {
    const t = i / L.length;
    const f = f1 * Math.pow(f2 / f1, t);
    fase += 2 * Math.PI * f / SR;
    const vol = Math.pow(f2 > f1 ? t : 1 - t, 1.6) * (1 - Math.pow(t, 18));
    y += 0.05 * (azar() - y);
    const v = (Math.sin(fase) * 0.6 + Math.sin(fase * 1.5) * 0.25 + y * 3) * vol;
    L[i] = v * (1 - t * 0.4); R[i] = v * (0.6 + t * 0.4);
  }
  return [L, R];
}
function brillo(seg) {
  const x = muestras(seg);
  const notas = [1568, 1976, 2349, 2637, 3136, 3951];
  notas.forEach((f, k) => {
    const ini = k * 0.07;
    for (let i = Math.round(ini * SR); i < x.length; i++) { const t = i / SR - ini; x[i] += 0.5 * Math.sin(2 * Math.PI * f * t) * env(t, 0.003, 0.35); }
  });
  return mono(x);
}
const mezclar = (...capas) => {
  const n = Math.max(...capas.map(([[l], , ini = 0]) => l.length + Math.round(ini * SR)));
  const L = new Float32Array(n), R = new Float32Array(n);
  for (const [[l, r], vol = 1, ini = 0] of capas) {
    const o = Math.round(ini * SR);
    for (let i = 0; i < l.length; i++) { L[i + o] += l[i] * vol; R[i + o] += r[i] * vol; }
  }
  return [L, R];
};

const SONIDOS = {
  'PK Entrada.wav': mezclar([whoosh(1.1, 0.7)], [campana(2.6, 392), 0.55, 0.75], [campana(2.6, 587.3, 0.6), 0.35, 0.78]),
  'PK Salida.wav': mezclar([whoosh(1.0, 0.35, 0.9, true)], [campana(1.6, 293.7, 0.5), 0.3, 0.05]),
  'PK Whoosh.wav': whoosh(0.9, 0.6),
  'PK Whoosh largo.wav': whoosh(1.8, 0.65, 0.7),
  'PK Impacto.wav': mezclar([impacto(1.6)], [whoosh(0.5, 0.9), 0.4]),
  'PK Campana.wav': campana(3.2, 523.25),
  'PK Brillo.wav': brillo(1.4),
  'PK Subida.wav': barrido(1.8, 110, 1760),
  'PK Bajada.wav': barrido(1.4, 1500, 90),
  'PK Gloria.wav': mezclar([campana(3.4, 261.6), 0.6], [campana(3.4, 329.6), 0.5, 0.06], [campana(3.4, 392), 0.5, 0.12], [campana(3.4, 523.3, 0.7), 0.4, 0.18], [brillo(1.4), 0.3, 0.2]),
};

fs.mkdirSync(DEST, { recursive: true });
for (const [nombre, datos] of Object.entries(SONIDOS)) {
  const b = wav(datos);
  fs.writeFileSync(path.join(DEST, nombre), b);
  console.log(`  ✔ ${nombre}  ${(b.length / 1024).toFixed(0)} KB`);
}
