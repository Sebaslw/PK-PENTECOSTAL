/* PK-PENTECOSTAL · Acordes para los músicos
 * Formato guardado: la letra con el acorde entre corchetes justo antes de la sílaba donde cae
 *   "[G]Algo está ca[Am]yendo a[D]quí"
 * Se entiende también el formato de siempre (acordes en una línea ENCIMA de la letra) y se convierte solo.
 * Acepta cifrado americano (C D E F G A B) y latino (Do Re Mi Fa Sol La Si), con #, b, ♯ y ♭.
 * Lo usan el panel (editor de canciones) y la vista de músicos (/musicos). También corre en Node (pruebas).
 */
(function (raiz) {
  'use strict';
  const SOST = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const BEM = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const LAT_S = ['Do', 'Do#', 'Re', 'Re#', 'Mi', 'Fa', 'Fa#', 'Sol', 'Sol#', 'La', 'La#', 'Si'];
  const LAT_B = ['Do', 'Reb', 'Re', 'Mib', 'Mi', 'Fa', 'Solb', 'Sol', 'Lab', 'La', 'Sib', 'Si'];
  const BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11, DO: 0, RE: 2, MI: 4, FA: 5, SOL: 7, LA: 9, SI: 11 };
  // Tonalidades que se escriben con bemoles (mayores y menores). F# y C#m van con sostenidos (lo usual en alabanza).
  const CON_BEMOLES = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Dm', 'Gm', 'Cm', 'Fm', 'Bbm', 'Ebm']);

  // Raíz: primero el cifrado latino (para que «La» no se lea como «L» + «a» ni «Do» como «D» + «o»).
  // En latino solo con mayúscula inicial (Do, Sol) o todo en mayúsculas (DO, SOL): «la», «mi», «si» en
  // minúscula son palabras de la letra, no acordes.
  const RAIZ = '(Sol|Do|Re|Mi|Fa|La|Si|SOL|DO|RE|MI|FA|LA|SI|[A-H])([#♯b♭]?)';
  // Lo que puede ir después de la raíz: m, maj7, sus4, add9, dim, aug, º, +, 7, 9, 11, 13, (b9)…
  const SUFIJO = '((?:maj|min|dim|aug|sus|add|m|M|º|°|ø|\\+|-|[#♯b♭](?=\\d)|\\d{1,2}|\\(|\\)|,)*)';
  const RE_ACORDE = new RegExp('^' + RAIZ + SUFIJO + '(?:\\/' + RAIZ + ')?$');

  const alt = (s) => (s === '#' || s === '♯' ? 1 : s === 'b' || s === '♭' ? -1 : 0);
  const semitono = (raiz, a) => (BASE[raiz.toUpperCase()] + alt(a) + 12) % 12;

  // Analiza un acorde: { raiz (0-11), sufijo, bajo (0-11 o null), menor } o null si no es acorde
  function leer(txt) {
    const t = String(txt || '').trim();
    if (!t || t.length > 16) return null;
    const m = RE_ACORDE.exec(t);
    if (!m) return null;
    // «Hm» se usa en algunos cancioneros alemanes, pero una «H» suelta casi siempre es una letra de la canción
    if (m[1] === 'H' && !m[3]) return null;
    const suf = m[3] || '';
    return { raiz: semitono(m[1], m[2]), sufijo: suf, bajo: m[4] ? semitono(m[4], m[5]) : null, menor: /^(m(?!aj)|min|-)/.test(suf) };
  }
  const esAcorde = (t) => !!leer(t);

  // ¿Este tono se escribe con bemoles? (tono destino, p. ej. "Bb" o "Dm")
  const usaBemoles = (raiz, menor) => CON_BEMOLES.has(BEM[raiz] + (menor ? 'm' : ''));
  function nombre(n, op) {
    const tabla = op.latino ? (op.bemoles ? LAT_B : LAT_S) : (op.bemoles ? BEM : SOST);
    return tabla[((n % 12) + 12) % 12];
  }
  // Transporta un acorde. op: { semitonos, latino, bemoles (true/false/undefined = automático) }
  function transponer(txt, op = {}) {
    const a = leer(txt);
    if (!a) return txt;
    const s = op.semitonos || 0;
    const r = (a.raiz + s + 120) % 12;
    const bem = op.bemoles != null ? op.bemoles : usaBemoles(r, a.menor);
    return nombre(r, { latino: op.latino, bemoles: bem }) + a.sufijo +(a.bajo != null ? '/' + nombre(a.bajo + s + 120, { latino: op.latino, bemoles: bem }) : '');
  }
  // Nombre de un tono (para mostrar «Tono: G → A»). tono = "G", "Em", "Sol", "Mim"…
  function nombreTono(tono, op = {}) { return leer(tono) ? transponer(tono, op) : String(tono || ''); }

  // ---------------------------------------------------------------- Formato «acordes encima de la letra»
  const fichas = (linea) => { const out = []; const re = /\S+/g; let m; while ((m = re.exec(linea))) out.push({ t: m[0], col: m.index }); return out; };
  const RELLENO = /^(\||\/|-|–|\.|x\d+|\(x?\d+\)|\*|%)$/i;
  // Una línea es «de acordes» si TODAS sus palabras son acordes (o separadores como | y x2)
  function esLineaDeAcordes(linea) {
    if (/\[[^\]]+\]/.test(linea)) return false;
    const f = fichas(linea);
    const ac = f.filter((x) => !RELLENO.test(x.t));
    return ac.length > 0 && ac.every((x) => esAcorde(x.t.replace(/^\(|\)$/g, '')));
  }
  // Inserta los acordes en la línea de letra según la columna donde estaban
  function unir(lineaAcordes, letra) {
    const ac = fichas(lineaAcordes).filter((x) => !RELLENO.test(x.t));
    let l = letra || '';
    for (let i = ac.length - 1; i >= 0; i--) {
      const { t, col } = ac[i];
      if (col > l.length) l = l + ' '.repeat(col - l.length);
      l = l.slice(0, col) + '[' + t.replace(/^\(|\)$/g, '') + ']' + l.slice(col);
    }
    return l.replace(/\s+$/, '');
  }
  // Convierte un texto con acordes encima de la letra al formato [G]letra. Lo que ya viene con [ ] se deja igual.
  function convertir(texto) {
    const L = String(texto || '').replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n');
    const out = [];
    for (let i = 0; i < L.length; i++) {
      const l = L[i];
      if (esLineaDeAcordes(l)) {
        const sig = L[i + 1];
        if (sig != null && sig.trim() && !esLineaDeAcordes(sig)) { out.push(unir(l, sig)); i++; }
        else out.push(fichas(l).map((x) => (RELLENO.test(x.t) ? x.t : '[' + x.t.replace(/^\(|\)$/g, '') + ']')).join(' ')); // intro / interludio: solo acordes
      } else out.push(l.replace(/\s+$/, ''));
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  const tieneAcordes = (texto) => /\[[^\]\n]{1,16}\]/.test(String(texto || ''));
  const pareceEncima = (texto) => String(texto || '').split(/\r?\n/).some(esLineaDeAcordes);

  // ---------------------------------------------------------------- Lectura del formato [G]letra
  // Devuelve estrofas → líneas → segmentos { ac, tx }
  function analizar(texto) {
    const est = [];
    let actual = [];
    for (const linea of String(texto || '').replace(/\r\n?/g, '\n').split('\n')) {
      if (!linea.trim()) { if (actual.length) { est.push(actual); actual = []; } continue; }
      const segs = [];
      const re = /\[([^\]\n]{1,16})\]/g;
      let m, ult = 0, ac = null;
      while ((m = re.exec(linea))) {
        const antes = linea.slice(ult, m.index);
        if (antes || ac !== null) segs.push({ ac, tx: antes });
        ac = m[1].trim(); ult = re.lastIndex;
      }
      const resto = linea.slice(ult);
      if (resto || ac !== null) segs.push({ ac, tx: resto });
      actual.push(segs);
    }
    if (actual.length) est.push(actual);
    return est;
  }
  // La letra sola (sin acordes): para reconocer qué estrofa está proyectada
  const soloLetra = (texto) => String(texto || '').replace(/\[[^\]\n]{1,16}\]/g, '').split('\n').map((l) => l.replace(/\s{2,}/g, ' ').trimEnd()).join('\n');
  // Primer acorde de la canción (para adivinar el tono si no se escribió)
  function primerAcorde(texto) { const m = /\[([^\]\n]{1,16})\]/.exec(String(texto || '')); return m && esAcorde(m[1]) ? m[1] : ''; }
  // Todos los acordes distintos, en el orden en que aparecen
  function acordesUsados(texto) {
    const s = new Set(); const re = /\[([^\]\n]{1,16})\]/g; let m;
    while ((m = re.exec(String(texto || '')))) if (esAcorde(m[1])) s.add(m[1].trim());
    return [...s];
  }
  // Diferencia en semitonos entre dos tonos ("G" → "A" = 2). null si alguno no es válido.
  function distancia(de, a) {
    const x = leer(de), y = leer(a);
    if (!x || !y) return null;
    return (y.raiz - x.raiz + 12) % 12;
  }

  // ---------------------------------------------------------------- Hoja de acordes (HTML)
  // Cada acorde queda encima de su sílaba; las palabras no se cortan al pasar al renglón siguiente.
  // op: { semitonos, latino, bemoles, soloLetra }
  const escH = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
  function lineaHTML(segs, op) {
    if (op.soloLetra || !segs.some((s) => s.ac)) return `<div class="pk-ac-l">${escH(segs.map((s) => s.tx).join('').replace(/\s{2,}/g, ' ')) || '&nbsp;'}</div>`;
    const piezas = [];
    for (const s of segs) {
      const m = /^(\S*\s*)([\s\S]*)$/.exec(s.tx);
      piezas.push({ ac: s.ac, tx: m[1] });
      for (const w of m[2].match(/\S+\s*|\s+/g) || []) piezas.push({ ac: null, tx: w });
    }
    // Una palabra con acorde en medio («ca[Am]yendo») va junta: no se parte en dos renglones
    const palabras = [];
    for (const p of piezas) {
      const ult = palabras[palabras.length - 1];
      if (ult && !/\s$/.test(ult[ult.length - 1].tx) && ult[ult.length - 1].tx !== '') ult.push(p); else palabras.push([p]);
    }
    const pieza = (p) => `<span class="pk-ac-s"><b class="pk-ac-c">${p.ac ? escH(esAcorde(p.ac) ? transponer(p.ac, op) : p.ac) : ''}</b><span class="pk-ac-t">${escH(p.tx)}</span></span>`;
    return `<div class="pk-ac-l con">${palabras.map((w) => `<span class="pk-ac-w">${w.map(pieza).join('')}</span>`).join('')}</div>`;
  }
  function html(texto, op = {}) {
    return analizar(texto).map((est, i) => `<div class="pk-ac-est" data-e="${i}">${est.map((segs) => lineaHTML(segs, op)).join('')}</div>`).join('');
  }

  const API = { leer, esAcorde, transponer, nombreTono, convertir, esLineaDeAcordes, tieneAcordes, pareceEncima, analizar, soloLetra, primerAcorde, acordesUsados, distancia, usaBemoles, html };
  if (typeof module === 'object' && module.exports) module.exports = API;
  else raiz.PKAcordes = API;
})(typeof window !== 'undefined' ? window : globalThis);
