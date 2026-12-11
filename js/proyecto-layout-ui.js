/* Editor «Acomodar elementos de la boleta» (solo administradores). Se abre desde «Editar proyecto».
 * Muestra la imagen de la boleta del proyecto y encima una caja por cada elemento (nombre, teléfono, ciudad, vendedor, abonos, sello CANCELADO,
 * QR, N° de boleta y N° pequeño) que se arrastra y se estira. Lo que quede se guarda en proyectos.layout y lo usan la foto de la plataforma,
 * la página pública /boleta y la imagen de Conversa. Medidas en «unidades de diseño» (637 de ancho en el vertical, 1084 en el combo). */
(function (global) {
  'use strict';
  var ELEM = [
    { k: 'nombre', t: 'Nombre', c: '#1565c0', tipo: 'texto', ej: 'Nombre y apellido' },
    { k: 'telefono', t: 'Teléfono', c: '#2e7d32', tipo: 'texto', ej: '3001234567' },
    { k: 'direccion', t: 'Ciudad', c: '#6a1b9a', tipo: 'texto', ej: 'Ciudad' },
    { k: 'vendedor', t: 'Vendedor', c: '#ef6c00', tipo: 'texto', ej: 'Nombre del vendedor' },
    { k: 'abono', t: 'Abonos', c: '#c62828', tipo: 'caja', ej: 'ABONO  $20.000  $20.000' },
    { k: 'sello', t: 'Sello CANCELADO', c: '#ad1457', tipo: 'sello' },
    { k: 'qr', t: 'QR', c: '#37474f', tipo: 'qr' },
    { k: 'numero', t: 'N° de boleta', c: '#00838f', tipo: 'numero', ej: 'N° 0000' },
    { k: 'numero2', t: 'N° pequeño', c: '#795548', tipo: 'numero', ej: 'N° 0000' }
  ];
  var SELLO_URL = 'https://i.postimg.cc/RF0sgvPW/sello-cancelado.png';
  var L = null, sel = 'nombre', k = 1, proyecto = null, natural = null, stage = null;

  // Las funciones nuevas se llaman directo a la API (EliteGS.api): el GS() de la plataforma les agregaría el proyecto actual y la llave como primeros argumentos.
  function api(nombre) {
    var a = global.EliteGS && global.EliteGS.api, args = Array.prototype.slice.call(arguments, 1);
    if (!a || typeof a[nombre] !== 'function') return Promise.reject(new Error('Función no disponible: ' + nombre));
    return Promise.resolve().then(function () { return a[nombre].apply(null, args); });
  }

  function el(id) { return global.document.getElementById(id); }
  function clonar(o) { return JSON.parse(JSON.stringify(o)); }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function redondo(n) { return Math.round(n * 2) / 2; }
  function limitar(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // ── Medidas de fábrica del diseño → layout completo (mismo formato que proyectos.layout) ──
  function deFabrica(tipo, nat) {
    var f = global.EliteLayout && global.EliteLayout.fabrica();
    var B = clonar(tipo === 'combo' ? f.c : f.v);
    var h = tipo === 'combo' ? B.h : Math.round(nat.h * B.w / nat.w), dy = tipo === 'combo' ? 0 : h - B.h;
    function tx(n) { return { x: B[n].x, y: B[n].y + dy, w: B[n].max }; }
    var abono = { x: B.abono.x, y: B.abono.y + dy, w: B.abono.w, h: B.abono.h };
    var out = {
      tipo: tipo, w: B.w, h: h, fuente: B.fuente,
      nombre: tx('nombre'), telefono: tx('telefono'), direccion: tx('direccion'), vendedor: tx('vendedor'),
      qr: { x: B.qr.x, y: B.qr.y + dy, w: B.qr.w }, abono: abono, sello: clonar(abono),
      numero: { x: B.numero.x, y: B.numero.y + dy, w: B.numero.w, h: B.numero.h, fuente: B.numero.fuente || 27 },
      numero2: null
    };
    if (B.numero2) out.numero2 = { x: B.numero2.x, y: B.numero2.y + dy, w: B.numero2.w, h: B.numero2.h, fuente: B.numero2.fuente || 21 };
    else if (tipo === 'combo') out.numero2 = { x: 400, y: 598, w: 192, h: 32, fuente: 20 };
    return out;
  }
  function tipoDe(diseno, nat) { return diseno === 'combo' ? 'combo' : (diseno === 'vertical' || diseno === 'horizontal') ? 'vertical' : (nat.w > nat.h ? 'combo' : 'vertical'); }

  function alto(clave) { return clave === 'abono' || clave === 'sello' || clave === 'numero' || clave === 'numero2' ? L[clave].h : clave === 'qr' ? L.qr.w : L.fuente * 1.1; }

  // ── Dibujo ──
  function pintar() {
    if (!stage) return;
    k = stage.clientWidth / L.w;
    stage.style.height = Math.round(L.h * k) + 'px';
    stage.querySelectorAll('.le-caja').forEach(function (n) { n.parentNode.removeChild(n); });
    ELEM.forEach(function (e) {
      var c = L[e.k]; if (!c) return;
      var h = alto(e.k), esSel = e.k === sel;
      var d = global.document.createElement('div');
      d.className = 'le-caja'; d.setAttribute('data-k', e.k);
      var fs = e.tipo === 'texto' ? L.fuente : e.tipo === 'numero' ? c.fuente : Math.max(9, Math.min(c.h * 0.22, 16));
      d.style.cssText = 'position:absolute;box-sizing:border-box;left:' + (c.x * k) + 'px;top:' + (c.y * k) + 'px;width:' + (c.w * k) + 'px;height:' + (h * k) + 'px;' +
        'border:' + (esSel ? 3 : 1.5) + 'px solid ' + e.c + ';background:' + e.c + (esSel ? '33' : '1f') + ';cursor:move;touch-action:none;overflow:hidden;z-index:' + (esSel ? 5 : 2) + ';' +
        'font-size:' + (fs * k) + 'px;line-height:1.1;color:#111;white-space:nowrap;display:flex;align-items:center;' + (e.tipo === 'numero' ? 'justify-content:center;font-weight:900;font-family:Montserrat,Arial,sans-serif;' : 'font-family:Myfont,sans-serif;padding-left:2px;');
      if (e.tipo === 'sello') d.innerHTML = '<img src="' + SELLO_URL + '" style="width:100%;height:100%;object-fit:contain;opacity:.75;pointer-events:none;" crossorigin="anonymous">';
      else if (e.tipo === 'qr') d.innerHTML = '<div style="width:100%;height:100%;background:repeating-conic-gradient(#000 0% 25%,#fff 0% 50%) 0 0/' + Math.max(4, c.w * k / 11) + 'px ' + Math.max(4, c.w * k / 11) + 'px;opacity:.8;pointer-events:none;"></div>';
      else d.innerHTML = '<span style="pointer-events:none;">' + esc(e.ej) + '</span>';
      var etq = global.document.createElement('span');
      etq.textContent = e.t; etq.style.cssText = 'position:absolute;left:0;top:-15px;font:700 10px sans-serif;background:' + e.c + ';color:#fff;padding:1px 5px;border-radius:4px;white-space:nowrap;pointer-events:none;';
      if (esSel) {
        etq.style.top = '0'; etq.style.opacity = '.9';
        var asa = global.document.createElement('span');
        asa.className = 'le-asa'; asa.style.cssText = 'position:absolute;right:0;bottom:0;width:16px;height:16px;background:' + e.c + ';cursor:nwse-resize;touch-action:none;border-top-left-radius:6px;';
        d.appendChild(asa);
      }
      d.appendChild(etq);
      stage.appendChild(d);
    });
    pintarPanel();
  }

  function pintarPanel() {
    var e = ELEM.filter(function (x) { return x.k === sel; })[0], c = L[sel];
    var chips = ELEM.map(function (x) {
      var apagado = x.k === 'numero2' && !L.numero2;
      return '<span data-sel="' + x.k + '" style="cursor:pointer;display:inline-block;margin:2px;padding:5px 9px;border-radius:14px;font-size:12px;font-weight:700;border:2px solid ' + x.c + ';' + (x.k === sel ? 'background:' + x.c + ';color:#fff;' : 'color:' + x.c + ';') + (apagado ? 'opacity:.45;' : '') + '">' + x.t + '</span>';
    }).join('');
    var num = function (id, tit, v) { return '<label style="font-size:11px;color:#555;flex:1;">' + tit + '<input id="' + id + '" type="number" step="0.5" value="' + (v == null ? '' : redondo(v)) + '" style="width:100%;box-sizing:border-box;padding:6px;border:1px solid #ccc;border-radius:6px;font-size:13px;"></label>'; };
    var fino = c ? '<div style="display:flex;gap:6px;margin:8px 0;">' + num('le_x', 'X', c.x) + num('le_y', 'Y', c.y) + num('le_w', e.tipo === 'qr' ? 'Tamaño' : 'Ancho', c.w) + (c.h != null && e.k !== 'qr' ? num('le_h', 'Alto', c.h) : '') + '</div>' : '<div style="font-size:12px;color:#888;margin:8px 0;">Este elemento está oculto.</div>';
    var extra = '';
    if (e.tipo === 'texto') extra = '<label style="font-size:12px;color:#555;">Tamaño de letra de los datos: <b id="le_fv">' + L.fuente + '</b><input id="le_f" type="range" min="10" max="48" step="0.5" value="' + L.fuente + '" style="width:100%;"></label>';
    if (e.tipo === 'numero' && c) extra = '<label style="font-size:12px;color:#555;">Tamaño de letra del número: <b id="le_fv">' + c.fuente + '</b><input id="le_f" type="range" min="10" max="60" step="0.5" value="' + c.fuente + '" style="width:100%;"></label>';
    if (e.k === 'numero2') extra += '<label style="font-size:12px;color:#555;display:block;margin-top:6px;"><input id="le_mostrar2" type="checkbox"' + (L.numero2 ? ' checked' : '') + '> Mostrar el número pequeño</label>';
    el('le_panel').innerHTML = '<div style="margin-bottom:4px;">' + chips + '</div><div style="font-size:12px;color:#666;">Seleccionado: <b>' + e.t + '</b>. Arrástralo en la imagen, estíralo con la esquina o usa las flechas del teclado (Shift = más rápido).</div>' + fino + extra;
    ['le_x', 'le_y', 'le_w', 'le_h'].forEach(function (id) {
      var n = el(id); if (!n) return;
      n.addEventListener('change', function () {
        var v = parseFloat(n.value); if (isNaN(v)) return;
        var prop = id === 'le_x' ? 'x' : id === 'le_y' ? 'y' : id === 'le_w' ? 'w' : 'h';
        L[sel][prop] = redondo(prop === 'w' || prop === 'h' ? Math.max(8, v) : v); pintar();
      });
    });
    var f = el('le_f');
    if (f) f.addEventListener('input', function () {
      var v = parseFloat(f.value); el('le_fv').textContent = v;
      if (ELEM.filter(function (x) { return x.k === sel; })[0].tipo === 'texto') L.fuente = v; else L[sel].fuente = v;
      pintarSoloCajas();
    });
    var m2 = el('le_mostrar2');
    if (m2) m2.addEventListener('change', function () {
      L.numero2 = m2.checked ? (L.numero2 || { x: 400, y: Math.max(0, L.h - 40), w: 190, h: 30, fuente: 20 }) : null;
      pintar();
    });
  }
  function pintarSoloCajas() { var s = el('le_panel').innerHTML; pintar(); }

  // ── Arrastrar y estirar (ratón y dedo) ──
  function enlazarArrastre() {
    var accion = null;
    stage.addEventListener('pointerdown', function (e) {
      var asa = e.target.closest && e.target.closest('.le-asa'), caja = e.target.closest && e.target.closest('.le-caja');
      if (!caja) return;
      var clave = caja.getAttribute('data-k');
      if (clave !== sel) { sel = clave; pintar(); }
      accion = { k: clave, estirar: !!asa || (e.target.classList && e.target.classList.contains('le-asa')), x0: e.clientX, y0: e.clientY, c0: clonar(L[clave]) };
      try { stage.setPointerCapture(e.pointerId); } catch (x) { /* sin captura */ }
      e.preventDefault();
    });
    stage.addEventListener('pointermove', function (e) {
      if (!accion) return;
      var dx = (e.clientX - accion.x0) / k, dy = (e.clientY - accion.y0) / k, c = L[accion.k], o = accion.c0;
      if (accion.estirar) {
        c.w = redondo(Math.max(8, o.w + dx));
        if (accion.k === 'qr') { /* cuadrado: solo el ancho */ } else if (c.h != null) c.h = redondo(Math.max(8, o.h + dy));
      } else { c.x = redondo(o.x + dx); c.y = redondo(o.y + dy); }
      pintar();
    });
    var fin = function () { accion = null; };
    stage.addEventListener('pointerup', fin); stage.addEventListener('pointercancel', fin);
  }
  function teclas(e) {
    if (!el('modalLayout') || !L[sel]) return;
    var t = e.target && e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
    var paso = e.shiftKey ? 5 : 1, c = L[sel], hecho = true;
    if (e.key === 'ArrowLeft') c.x -= paso; else if (e.key === 'ArrowRight') c.x += paso; else if (e.key === 'ArrowUp') c.y -= paso; else if (e.key === 'ArrowDown') c.y += paso; else hecho = false;
    if (hecho) { e.preventDefault(); pintar(); }
  }

  // ── Guardar / abrir ──
  function cerrar() { var m = el('modalLayout'); if (m && m.parentNode) m.parentNode.removeChild(m); global.document.removeEventListener('keydown', teclas); stage = null; }

  function resultado() {
    var o = clonar(L);
    ['nombre', 'telefono', 'direccion', 'vendedor', 'qr', 'abono', 'sello', 'numero', 'numero2'].forEach(function (n) {
      if (!o[n]) return;
      Object.keys(o[n]).forEach(function (p) { if (typeof o[n][p] === 'number') o[n][p] = redondo(o[n][p]); });
    });
    return o;
  }
  function guardar(valor, textoOk) {
    var b = el('le_guardar'); if (b) { b.disabled = true; b.textContent = 'Guardando…'; }
    api('guardarLayoutProyecto', proyecto.id, valor).then(function (res) {
      if (res && res.exito) { cerrar(); if (global.mostrarAlerta) global.mostrarAlerta('✅ ' + res.msg, true); global.setTimeout(function () { global.location.reload(); }, 1500); }
      else { if (b) { b.disabled = false; b.textContent = 'Guardar posiciones'; } el('le_error').textContent = (res && res.msg) || 'No se pudo guardar.'; }
    }).catch(function (err) { if (b) { b.disabled = false; b.textContent = 'Guardar posiciones'; } el('le_error').textContent = err.message; });
  }

  function abrir(p, diseno) {
    cerrar(); proyecto = p;
    if (!p.fondo) { if (global.mostrarAlerta) global.mostrarAlerta('Primero sube o pega la imagen de la boleta de este proyecto y guarda los cambios.', false); return; }
    var im = new global.Image(); im.crossOrigin = 'anonymous';
    im.onerror = function () { if (global.mostrarAlerta) global.mostrarAlerta('No se pudo cargar la imagen de la boleta. Revisa el enlace.', false); };
    im.onload = function () {
      natural = { w: im.naturalWidth, h: im.naturalHeight };
      var tipo = p.layout && p.layout.tipo ? p.layout.tipo : tipoDe(diseno || p.diseno, natural);
      L = p.layout ? clonar(p.layout) : deFabrica(tipo, natural);
      sel = 'nombre';
      var m = global.document.createElement('div');
      m.id = 'modalLayout';
      m.style.cssText = 'position:fixed;inset:0;background:#fff;z-index:100000;overflow:auto;font-family:inherit;color:#222;';
      m.innerHTML =
        '<style>@font-face{font-family:Myfont;src:url(\'' + (global.BD_FUENTE || '') + '\') format(\'woff2\');}</style>' +
        '<div style="max-width:940px;margin:0 auto;padding:12px 12px 90px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;"><h3 style="margin:0;font-size:17px;">Acomodar la boleta · ' + esc(p.nombre) + '</h3>' +
        '<div style="display:flex;gap:8px;"><button type="button" id="le_cancelar" style="padding:9px 14px;border:0;border-radius:8px;background:#eee;cursor:pointer;">Cancelar</button>' +
        '<button type="button" id="le_guardar" style="padding:9px 16px;border:0;border-radius:8px;background:#222;color:#fff;font-weight:700;cursor:pointer;">Guardar posiciones</button></div></div>' +
        '<p style="font-size:12px;color:#666;margin:6px 0 10px;">Arrastra cada caja hasta su recuadro en la boleta. Los datos quedarán así en la foto de la plataforma, en la página del cliente y en la imagen de Conversa.</p>' +
        '<div id="le_stage" style="position:relative;width:100%;background:#eee;user-select:none;-webkit-user-select:none;"><img id="le_img" src="' + esc(p.fondo) + '" crossorigin="anonymous" style="position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;"></div>' +
        '<div id="le_panel" style="margin-top:12px;border:1px solid #ddd;border-radius:10px;padding:10px;"></div>' +
        '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;"><button type="button" id="le_reset" style="padding:9px 14px;border:0;border-radius:8px;background:#eee;cursor:pointer;">Restablecer las cajas</button>' +
        '<button type="button" id="le_original" style="padding:9px 14px;border:0;border-radius:8px;background:#fff3e0;color:#e65100;cursor:pointer;">Usar las medidas originales del diseño</button></div>' +
        '<div id="le_error" style="color:#c62828;font-size:13px;margin-top:8px;min-height:16px;"></div></div>';
      global.document.body.appendChild(m);
      stage = el('le_stage');
      el('le_cancelar').addEventListener('click', cerrar);
      el('le_guardar').addEventListener('click', function () { guardar(resultado()); });
      el('le_reset').addEventListener('click', function () { L = deFabrica(L.tipo, natural); pintar(); });
      el('le_original').addEventListener('click', function () {
        if (global.pedirConfirmacion) global.pedirConfirmacion('MEDIDAS ORIGINALES', 'Se quitará la personalización de este proyecto y la boleta volverá a las medidas originales de su diseño.', function () { guardar(null); }, '#e65100');
        else guardar(null);
      });
      el('le_panel').addEventListener('click', function (e) { var s = e.target.getAttribute && e.target.getAttribute('data-sel'); if (s) { sel = s; if (s === 'numero2' && !L.numero2) { L.numero2 = deFabrica(L.tipo, natural).numero2 || { x: 400, y: Math.max(0, L.h - 40), w: 190, h: 30, fuente: 20 }; } pintar(); } });
      enlazarArrastre();
      global.document.addEventListener('keydown', teclas);
      global.addEventListener('resize', pintar);
      pintar();
    };
    im.src = p.fondo;
  }

  global.EliteLayoutEditor = { abrir: abrir, _util: { deFabrica: deFabrica, tipoDe: tipoDe } };
})(typeof window !== 'undefined' ? window : this);
