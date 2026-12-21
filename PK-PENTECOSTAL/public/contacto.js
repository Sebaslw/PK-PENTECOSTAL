/* PK-PENTECOSTAL · Sugerencias y WhatsApp: botón en la barra de arriba con dos opciones.
 *   Enviar una sugerencia → formulario corto; llega a la base de datos del autor (lib/sugerencias.js)
 *   Escribir por WhatsApp → abre el chat directo con el autor
 */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const ic = (n) => (window.PKIconos ? window.PKIconos.svg(n) : '');
  const t = (s) => (window.I18N ? window.I18N.t(s) : s);
  let datos = { whatsapp: '', buzon: false };
  let btn = null, menu = null, dlg = null;

  const enlaceWa = (texto) => `https://wa.me/${datos.whatsapp}?text=${encodeURIComponent(texto)}`;
  const SALUDO = 'Hola Sebastián, le escribo desde PK-PENTECOSTAL. ';

  // ---------- Menú
  function cerrar() { if (!menu || menu.classList.contains('hidden')) return; menu.classList.add('hidden'); btn.setAttribute('aria-expanded', 'false'); }
  function abrir() {
    const r = btn.getBoundingClientRect();
    menu.classList.remove('hidden');
    menu.style.top = Math.round(r.bottom + 6) + 'px';
    menu.style.left = Math.round(Math.max(8, Math.min(r.right - menu.offsetWidth, innerWidth - menu.offsetWidth - 8))) + 'px';
    btn.setAttribute('aria-expanded', 'true');
    $('button', menu).focus();
  }
  function montar() {
    const ctrl = $('header.top .live-ctrl');
    if (!ctrl || $('#btnContacto')) return;
    btn = document.createElement('button');
    btn.id = 'btnContacto'; btn.type = 'button'; btn.title = 'Sugerencias y WhatsApp';
    btn.setAttribute('aria-haspopup', 'menu'); btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = ic('idea');
    ctrl.insertBefore(btn, $('#btnApariencia') || $('#btnApagar'));

    menu = document.createElement('div');
    menu.id = 'menuContacto'; menu.className = 'menu-apariencia hidden'; menu.setAttribute('role', 'menu');
    menu.innerHTML = `<div class="ma-tit">Ayude a mejorar PK-PENTECOSTAL</div>
      <button type="button" role="menuitem" id="mcSugerir">${ic('idea')}<span class="ma-txt"><b>Enviar una sugerencia</b><small>Una mejora, un error o una idea</small></span></button>
      <a role="menuitem" id="mcWhatsapp" target="_blank" rel="noopener" tabindex="0">${ic('whatsapp')}<span class="ma-txt"><b>Escribir por WhatsApp</b><small>Chat directo con Sebastián</small></span></a>`;
    document.body.appendChild(menu);
    ponerEnlaces();

    btn.addEventListener('click', (e) => { e.stopPropagation(); if (menu.classList.contains('hidden')) abrir(); else cerrar(); });
    $('#mcSugerir', menu).addEventListener('click', () => { cerrar(); sugerir(); });
    $('#mcWhatsapp', menu).addEventListener('click', cerrar);
    menu.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); (document.activeElement.id === 'mcSugerir' ? $('#mcWhatsapp') : $('#mcSugerir')).focus(); }
      if (e.key === 'Escape') { cerrar(); btn.focus(); }
      e.stopPropagation(); // que no lleguen a los atajos del panel (B, H, Esc…)
    });
    document.addEventListener('click', (e) => { if (!menu.contains(e.target)) cerrar(); });
    addEventListener('resize', cerrar);
    addEventListener('blur', cerrar);
  }
  function ponerEnlaces() {
    const a = $('#mcWhatsapp');
    if (!a) return;
    a.href = enlaceWa(SALUDO);
    a.classList.toggle('hidden', !datos.whatsapp);
  }

  // ---------- Formulario
  function crearDialogo() {
    dlg = document.createElement('dialog');
    dlg.id = 'dlgSugerencia';
    dlg.innerHTML = `<form class="dlg sg-form" novalidate>
      <h3>Enviar una sugerencia</h3>
      <label>¿De qué se trata?
        <select id="sgTipo"><option value="mejora">Una mejora</option><option value="error">Algo que falla</option><option value="otro">Otra cosa</option></select></label>
      <label>Su sugerencia
        <textarea id="sgTexto" rows="6" maxlength="2000" placeholder="Cuéntenos qué le gustaría que tuviera PK-PENTECOSTAL"></textarea></label>
      <div class="sg-dos">
        <label>Su nombre (opcional)<input id="sgNombre" maxlength="80" autocomplete="name"></label>
        <label>Iglesia (opcional)<input id="sgIglesia" maxlength="120" autocomplete="organization"></label>
      </div>
      <label>WhatsApp o correo, si quiere respuesta (opcional)<input id="sgContacto" maxlength="80"></label>
      <p class="hint">Se envía lo que escriba aquí, la versión del programa y si usa Windows, Mac o Linux. Nada más.</p>
      <p class="sg-estado" id="sgEstado" role="status"></p>
      <div class="row sg-botones">
        <button type="button" id="sgWhatsapp">${ic('whatsapp')} <span>Enviar por WhatsApp</span></button>
        <span class="grow"></span>
        <button type="button" id="sgCerrar">Cerrar</button>
        <button type="submit" class="primary" id="sgEnviar">Enviar</button>
      </div></form>`;
    document.body.appendChild(dlg);
    $('form', dlg).addEventListener('submit', enviar);
    $('#sgTexto', dlg).addEventListener('input', () => estado(''));
    $('#sgCerrar', dlg).addEventListener('click', () => dlg.close());
    $('#sgWhatsapp', dlg).addEventListener('click', porWhatsapp);
  }
  function estado(texto, clase = '') { const e = $('#sgEstado', dlg); e.className = 'sg-estado ' + clase; e.textContent = t(texto); }
  const valor = (id) => $(id, dlg).value.trim();
  function falta() {
    if (valor('#sgTexto').length >= 5) return false;
    estado('Escriba su sugerencia', 'mal'); $('#sgTexto', dlg).focus();
    return true;
  }
  function porWhatsapp() {
    if (falta()) return;
    const tipo = { mejora: 'Mejora', error: 'Algo que falla', otro: 'Otra cosa' }[valor('#sgTipo')];
    const quien = [valor('#sgNombre'), valor('#sgIglesia')].filter(Boolean).join(' · ');
    window.open(enlaceWa(`*Sugerencia para PK-PENTECOSTAL* (${tipo})\n${valor('#sgTexto')}${quien ? '\n\n' + quien : ''}`), '_blank', 'noopener');
  }
  async function enviar(e) {
    e.preventDefault();
    if (falta()) return;
    const b = $('#sgEnviar', dlg);
    b.disabled = true; estado('Enviando…');
    try {
      // clave.js agrega la clave cuando el panel está abierto en un celular vinculado
      const r = await fetch('/api/sugerencia', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        tipo: valor('#sgTipo'), texto: valor('#sgTexto'), nombre: valor('#sgNombre'), iglesia: valor('#sgIglesia'), contacto: valor('#sgContacto') }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'No se pudo enviar');
      $('#sgTexto', dlg).value = '';
      estado(j.enviada ? '¡Gracias! Su sugerencia fue enviada.' : 'Guardada. Se enviará sola cuando haya internet.', 'bien');
    } catch (err) { estado(err.message, 'mal'); } finally { b.disabled = false; }
  }
  async function cargar() {
    try { datos = await (await fetch('/api/contacto', { cache: 'no-store' })).json(); ponerEnlaces(); } catch (_) { /* servidor cerrado */ }
  }
  async function sugerir() {
    if (!dlg) crearDialogo();
    await cargar();
    // Mientras el buzón no esté configurado, la sugerencia sale por WhatsApp
    $('#sgEnviar', dlg).classList.toggle('hidden', !datos.buzon);
    $('#sgWhatsapp', dlg).classList.toggle('primary', !datos.buzon);
    $('#sgWhatsapp', dlg).classList.toggle('hidden', !datos.whatsapp);
    estado('');
    if (!dlg.open) dlg.showModal();
    $('#sgTexto', dlg).focus();
  }

  montar();
  cargar();
  window.PKContacto = { sugerir };
})();
