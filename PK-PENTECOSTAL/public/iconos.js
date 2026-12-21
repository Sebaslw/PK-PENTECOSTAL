/* PK-PENTECOSTAL · Íconos de línea (dibujados para PK-PENTECOSTAL: 24×24, trazo redondeado)
 * Se insertan una sola vez como «sprite» SVG y se usan así: <svg class="ic"><use href="#i-biblia"/></svg>
 * window.PKIconos.svg('fuego') devuelve ese mismo código para el JavaScript del panel.
 */
(() => {
  'use strict';
  const P = {
    biblia: '<path d="M2.5 5.5C5 4 8.5 4 12 6c3.5-2 7-2 9.5-.5V19c-2.5-1.5-6-1.5-9.5.5-3.5-2-7-2-9.5-.5z"/><path d="M12 6v13.5"/><path d="M6.5 8.5v4M5 10h3"/>',
    canciones: '<path d="M9 18V5.5l11-2.5v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path d="M9 9.5l11-2.5"/>',
    texto: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/><path d="M14 20h6"/>',
    presentaciones: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/><path d="M7 12.5l3-3 2 2 4-4"/>',
    fondos: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="M21 15.5l-5-5L6 20"/>',
    videos: '<rect x="2.5" y="6" width="13.5" height="12" rx="2.5"/><path d="M16 10.5l5.5-3v9l-5.5-3z"/>',
    musica: '<path d="M3.5 17v-4a8.5 8.5 0 0 1 17 0v4"/><rect x="2.5" y="14" width="4.5" height="7" rx="1.8"/><rect x="17" y="14" width="4.5" height="7" rx="1.8"/>',
    juegos: '<rect x="2" y="7" width="20" height="11" rx="5.5"/><path d="M7 10.5v4M5 12.5h4"/><circle cx="15.5" cy="11.5" r=".6" fill="currentColor"/><circle cx="17.8" cy="14" r=".6" fill="currentColor"/>',
    estilo: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.7-.9 1.4-1.9-.4-1.2.4-2.1 1.6-2.1H17a4 4 0 0 0 4-4c0-5.5-4-10-9-10z"/><circle cx="7.5" cy="11" r=".9" fill="currentColor"/><circle cx="10.5" cy="7" r=".9" fill="currentColor"/><circle cx="15.5" cy="7.5" r=".9" fill="currentColor"/>',
    iglesia: '<path d="M12 2v4M10 4h4"/><path d="M6 21V11l6-5 6 5v10"/><path d="M3 21h18"/><path d="M10 21v-3.5a2 2 0 0 1 4 0V21"/><path d="M6 14H3.5v7M18 14h2.5v7"/>',
    culto: '<rect x="5" y="3.5" width="14" height="18" rx="2"/><path d="M9 3.5h6v2.5H9z"/><path d="M8.5 10.5h.01M11 10.5h4.5M8.5 14h.01M11 14h4.5M8.5 17.5h.01M11 17.5h3"/>',
    alerta: '<path d="M10.3 3.9L2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5M12 17h.01"/>',
    escenario: '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3z"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/>',
    estrella: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>',
    obs: '<circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8"/>',
    idiomas: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z"/>',
    buscar: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    chat: '<path d="M21 11.5a8 8 0 0 1-11.6 7.2L4 20l1.3-4.6A8 8 0 1 1 21 11.5z"/><path d="M8.5 11.5h.01M12.5 11.5h.01M16.5 11.5h.01"/>',
    celular: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    apagar: '<path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/>',
    ocultar: '<path d="M3 3l18 18"/><path d="M10.6 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.5 9.5 7a13 13 0 0 1-2.8 3.9M6.6 6.6C4.4 8 3 10.2 2.5 12c1 2.5 4.5 7 9.5 7 1.8 0 3.4-.6 4.8-1.4"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    negro: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><rect x="6.5" y="7.5" width="11" height="6" rx="1" fill="currentColor" stroke="none"/>',
    limpiar: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>',
    ruleta: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2"/><path d="M12 3v7M12 14v7M3 12h7M14 12h7"/>',
    preguntas: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7"/><path d="M12 17h.01"/>',
    // Animaciones
    luces: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    destellos: '<path d="M11 3l1.8 5.2L18 10l-5.2 1.8L11 17l-1.8-5.2L4 10l5.2-1.8z"/><path d="M19 14.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/>',
    fuego: '<path d="M12 22c4 0 7-2.8 7-7 0-3.5-2.5-6-4-8-.5 2-1.5 3-3 3.5C12 7 11 4.5 9 2c0 4-4 6.5-4 12 0 4.5 3 8 7 8z"/><path d="M12 22c-1.7 0-3-1.3-3-3.2 0-1.6 1.2-2.6 2-3.8.6 1 1.3 1.4 2 1.6.4-.6.7-1.3.8-2 1 1.2 1.2 2.4 1.2 3.8 0 2-1.3 3.6-3 3.6z"/>',
    lluvia: '<path d="M7 15a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 7.5a3.8 3.8 0 0 1-.5 7.5"/><path d="M8 18l-1 3M12 17l-1 4M16 18l-1 3"/>',
    rayos: '<path d="M12 3.5v4M4.9 7.4l2.8 2.8M19.1 7.4l-2.8 2.8M2 16h3M19 16h3"/><path d="M7 16a5 5 0 0 1 10 0"/><path d="M2 20h20"/>',
    estrellas: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    nieve: '<path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17"/><path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5"/>',
    confeti: '<path d="M4 20l4.5-12 7.5 7.5z"/><path d="M14 3.5l.5 2M19.5 9.5l2-.5M17 6.5l2.5-2.5M12 9.5c1.5-1.5 3-1.5 4 0"/>',
    burbujas: '<circle cx="9" cy="14" r="5"/><circle cx="17" cy="6.5" r="3"/><circle cx="18.5" cy="16" r="1.8"/><path d="M6.8 12.6a2.3 2.3 0 0 1 2-1.6"/>',
    palomas: '<path d="M20 4C13 4 7 9 7 16v4"/><path d="M20 4c0 8-5 13-13 13"/><path d="M7 17l-3 3M10.5 13H15"/>',
    archivo: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4"/>',
    apariencia: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" stroke="none"/>',
    idea: '<path d="M9 17.5h6M10 21h4"/><path d="M9 17.5c0-2-3-3.6-3-7.5a6 6 0 0 1 12 0c0 3.9-3 5.5-3 7.5"/>',
    whatsapp: '<path d="M3.5 20.5l1.3-4.4A8.7 8.7 0 1 1 8 19.3z"/><path d="M9 7.8c-1.6 1.6-.3 4.2 1.4 5.9s4.4 3 5.8 1.4l-2-1.7-1.3.8c-1-.5-1.9-1.4-2.4-2.4l.8-1.3z"/>',
    luna: '<path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"/>',
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    pantalla: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/><circle cx="12" cy="10.5" r="3"/><path d="M12 7.5a3 3 0 0 0 0 6z" fill="currentColor" stroke="none"/>',
    gota: '<path d="M12 2.8S5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.8 12 2.8z"/>',
  };
  const NS = 'http://www.w3.org/2000/svg';
  function poner() {
    if (document.getElementById('pk-iconos')) return;
    const s = document.createElementNS(NS, 'svg');
    s.id = 'pk-iconos'; s.setAttribute('aria-hidden', 'true');
    s.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    s.innerHTML = Object.entries(P).map(([k, d]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${d}</symbol>`).join('');
    document.body.prepend(s);
  }
  if (document.body) poner(); else document.addEventListener('DOMContentLoaded', poner);
  window.PKIconos = {
    svg: (n, clase = '') => `<svg class="ic ${clase}" aria-hidden="true"><use href="#i-${P[n] ? n : 'estrellas'}"/></svg>`,
    hay: (n) => !!P[n],
  };
})();
