/* PK-PENTECOSTAL · Panel: la barra de pestañas se adapta al ancho de la pantalla */
(() => {
  'use strict';
  const PP = window.PP;
  if (!PP) return;
  const { $ } = PP;
  // ---------- Barra de pestañas: si no caben (pantallas de 1366 px, inglés…), solo íconos
  function ajustarPestañas() {
    const cab = $('header.top'), tabs = $('#tabs');
    if (!cab || !tabs) return;
    cab.classList.remove('c1', 'c2', 'c3');
    if (innerWidth <= 760) return; // celular: las pestañas van en su propia fila y se deslizan
    for (const paso of ['c1', 'c2', 'c3']) {
      if (tabs.scrollWidth <= tabs.clientWidth + 2) break;
      cab.classList.add(paso);
    }
  }
  let tabsT, anchoCab = 0;
  const pedirAjuste = () => { clearTimeout(tabsT); tabsT = setTimeout(ajustarPestañas, 80); };
  addEventListener('resize', pedirAjuste);
  // El ancho de la cabecera manda (más confiable que el evento resize: maximizar, mover a otra pantalla…)
  if ('ResizeObserver' in window) new ResizeObserver((e) => { const w = Math.round(e[0].contentRect.width); if (w !== anchoCab) { anchoCab = w; pedirAjuste(); } }).observe(document.body);
  window.I18N?.alCambiar(() => setTimeout(ajustarPestañas, 50));
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(ajustarPestañas);
  ajustarPestañas();
  document.querySelector('#tabs').addEventListener('click', () => setTimeout(ajustarPestañas, 0));
})();
