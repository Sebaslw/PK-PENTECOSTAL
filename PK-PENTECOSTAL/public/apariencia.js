/* PK-PENTECOSTAL · Apariencia del panel: Azul PK (la de siempre), Oscuro, Claro o Automático (según Windows).
 * Solo cambia los colores del panel de control: lo que sale al proyector, a OBS y a los celulares de la
 * congregación no se toca. Se guarda en este equipo (localStorage 'pp.apariencia').
 * Se carga en el <head> para poner los colores ANTES de pintar (sin parpadeo).
 */
(() => {
  'use strict';
  const CLAVE = 'pp.apariencia';
  const OPCIONES = [
    { v: 'azul', ic: 'gota', t: 'Azul PK', d: 'Los colores de siempre' },
    { v: 'oscuro', ic: 'luna', t: 'Oscuro', d: 'Negro y gris, descansa la vista' },
    { v: 'claro', ic: 'sol', t: 'Claro', d: 'Fondo blanco, para salones con luz' },
    { v: 'auto', ic: 'pantalla', t: 'Automático', d: 'Oscuro o claro, igual que Windows' },
  ];
  const COLOR_BARRA = { azul: '#04162e', oscuro: '#0b0b0d', claro: '#eef2f7' };
  const sistemaOscuro = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;

  function leer() {
    try { const v = JSON.parse(localStorage.getItem(CLAVE)); if (OPCIONES.some((o) => o.v === v)) return v; } catch (_) { /* nada */ }
    return 'azul';
  }
  function guardar(v) { try { localStorage.setItem(CLAVE, JSON.stringify(v)); } catch (_) { /* sin almacenamiento */ } }
  // 'auto' se resuelve a oscuro o claro según el sistema
  const real = (v) => (v === 'auto' ? (sistemaOscuro && !sistemaOscuro.matches ? 'claro' : 'oscuro') : v);

  function aplicar(v, suave) {
    if (suave) { document.documentElement.classList.add('pk-cambiando'); clearTimeout(aplicar.t); aplicar.t = setTimeout(() => document.documentElement.classList.remove('pk-cambiando'), 400); }
    const r = real(v), html = document.documentElement;
    if (r === 'azul') html.removeAttribute('data-apariencia'); else html.setAttribute('data-apariencia', r);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', COLOR_BARRA[r]);
    pintarMenu();
  }

  // ---------- Botón y menú en la barra de arriba
  let btn = null, menu = null;
  function pintarMenu() {
    if (!menu) return;
    const v = leer();
    menu.querySelectorAll('[data-apariencia]').forEach((b) => {
      const on = b.dataset.apariencia === v;
      b.classList.toggle('sel', on); b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
  }
  function cerrar() { if (!menu || menu.classList.contains('hidden')) return; menu.classList.add('hidden'); btn.setAttribute('aria-expanded', 'false'); }
  function abrir() {
    const r = btn.getBoundingClientRect();
    menu.classList.remove('hidden');
    menu.style.top = Math.round(r.bottom + 6) + 'px';
    menu.style.left = Math.round(Math.max(8, Math.min(r.right - menu.offsetWidth, innerWidth - menu.offsetWidth - 8))) + 'px';
    btn.setAttribute('aria-expanded', 'true');
    (menu.querySelector('.sel') || menu.querySelector('button')).focus();
  }
  function montar() {
    const ctrl = document.querySelector('header.top .live-ctrl');
    if (!ctrl || document.getElementById('btnApariencia')) return;
    const ic = (n) => (window.PKIconos ? window.PKIconos.svg(n) : '');
    btn = document.createElement('button');
    btn.id = 'btnApariencia'; btn.type = 'button';
    btn.title = 'Apariencia del panel: azul, oscuro, claro o automático';
    btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = ic('apariencia');
    const apagar = document.getElementById('btnApagar');
    ctrl.insertBefore(btn, apagar || null);

    menu = document.createElement('div');
    menu.id = 'menuApariencia'; menu.className = 'menu-apariencia hidden'; menu.setAttribute('role', 'menu');
    menu.innerHTML = '<div class="ma-tit">Apariencia del panel</div>' + OPCIONES.map((o) =>
      `<button type="button" role="menuitemradio" data-apariencia="${o.v}">${ic(o.ic)}<span class="ma-txt"><b>${o.t}</b><small>${o.d}</small></span><span class="ma-ok">✓</span></button>`).join('') +
      '<div class="ma-nota">Solo cambia este panel. El proyector y OBS se ven igual.</div>';
    document.body.appendChild(menu);

    btn.addEventListener('click', (e) => { e.stopPropagation(); if (menu.classList.contains('hidden')) abrir(); else cerrar(); });
    menu.addEventListener('click', (e) => {
      const b = e.target.closest('[data-apariencia]');
      if (!b) return;
      guardar(b.dataset.apariencia); aplicar(b.dataset.apariencia, true); cerrar(); btn.focus();
    });
    menu.addEventListener('keydown', (e) => {
      const items = [...menu.querySelectorAll('button')], i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); }
      if (e.key === 'Escape') { e.stopPropagation(); cerrar(); btn.focus(); }
      e.stopPropagation(); // que las teclas del menú no lleguen a los atajos del panel (B, H, Esc…)
    });
    document.addEventListener('click', (e) => { if (!menu.contains(e.target)) cerrar(); });
    addEventListener('resize', cerrar);
    addEventListener('blur', cerrar);
    pintarMenu();
  }

  aplicar(leer());
  if (sistemaOscuro) {
    const alCambiarSistema = () => { if (leer() === 'auto') aplicar('auto'); };
    if (sistemaOscuro.addEventListener) sistemaOscuro.addEventListener('change', alCambiarSistema); else sistemaOscuro.addListener(alCambiarSistema);
  }
  // Si se cambia en otra ventana del mismo equipo, esta se pone igual
  addEventListener('storage', (e) => { if (e.key === CLAVE) aplicar(leer()); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();

  window.PKApariencia = { opciones: OPCIONES.map((o) => o.v), actual: leer, poner: (v) => { if (OPCIONES.some((o) => o.v === v)) { guardar(v); aplicar(v); } } };
})();
