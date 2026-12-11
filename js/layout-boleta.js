/* Posiciones de la boleta POR PROYECTO (proyectos.layout; ver migración 0035 y el editor «Acomodar elementos de la boleta»).
 * El diseño de la boleta (BoletaDiseno.html) lee sus medidas de dos objetos globales: BD_VERT (vertical) y BD_COMBO (horizontal).
 * eliteAplicarLayout(layout, diseno) los deja con las medidas del proyecto elegido: primero restaura las de fábrica y luego pone las del proyecto.
 * layout = null  →  medidas de fábrica. Se llama al elegir un proyecto y al dibujar la boleta pública. */
(function (global) {
  'use strict';
  var fabrica = null;

  function clonar(o) { return JSON.parse(JSON.stringify(o)); }
  function guardarFabrica() {
    if (fabrica) return true;
    if (typeof global.BD_VERT === 'undefined' || typeof global.BD_COMBO === 'undefined') return false;
    fabrica = { v: clonar(global.BD_VERT), c: clonar(global.BD_COMBO) };
    return true;
  }
  function restaurar(destino, origen) {
    var c = clonar(origen);
    Object.keys(destino).forEach(function (k) { delete destino[k]; });
    Object.keys(c).forEach(function (k) { destino[k] = c[k]; });
  }
  function xywh(o) { return { x: o.x, y: o.y, w: o.w, h: o.h }; }

  function aplicar(layout, diseno) {
    if (!guardarFabrica()) return false;
    restaurar(global.BD_VERT, fabrica.v);
    restaurar(global.BD_COMBO, fabrica.c);
    if (typeof global.BD_BASE !== 'undefined') restaurar(global.BD_BASE, fabrica.v);            // copia que usa el ajuste de alto del vertical
    if (!layout || typeof layout !== 'object') return true;
    var combo = layout.tipo === 'combo', T = combo ? global.BD_COMBO : global.BD_VERT;
    T.w = layout.w; T.h = layout.h; T.fuente = layout.fuente;
    ['nombre', 'telefono', 'direccion', 'vendedor'].forEach(function (k) { if (layout[k]) T[k] = { x: layout[k].x, y: layout[k].y, max: layout[k].w }; });
    if (layout.qr) T.qr = { x: layout.qr.x, y: layout.qr.y, w: layout.qr.w };
    if (layout.abono) T.abono = xywh(layout.abono);
    if (layout.sello) T.sello = xywh(layout.sello);
    if (layout.numero) T.numero = { x: layout.numero.x, y: layout.numero.y, w: layout.numero.w, h: layout.numero.h, fuente: layout.numero.fuente };
    if (layout.numero2) T.numero2 = { x: layout.numero2.x, y: layout.numero2.y, w: layout.numero2.w, h: layout.numero2.h, fuente: layout.numero2.fuente };
    else if (!combo) T.numero2.oculto = true;                    // en el vertical siempre existe; «oculto» evita dibujarlo
    else delete T.numero2;
    if (!combo && typeof global.BD_BASE !== 'undefined') restaurar(global.BD_BASE, global.BD_VERT);   // el alto de la imagen ya viene en el layout
    return true;
  }

  // Recuadro del sello cuando el proyecto lo ubica aparte del de los abonos (lo usa el diseño parcheado).
  function cajaSello(s) { return 'position:absolute;left:' + s.x + 'px;top:' + s.y + 'px;width:' + s.w + 'px;height:' + s.h + 'px;'; }

  // «N° 0000» pequeño del diseño combo (el original solo traía el grande).
  function numero2Combo(V, d) {
    var c = V.numero2; if (!c) return '';
    var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
    return '<div style="position:absolute;left:' + c.x + 'px;top:' + c.y + 'px;width:' + c.w + 'px;height:' + c.h + 'px;display:flex;align-items:center;justify-content:center;font-family:Montserrat,Arial,sans-serif;font-weight:900;font-size:' + (c.fuente || 20) + 'px;letter-spacing:1px;color:#0d0d0d;white-space:nowrap;z-index:3;">N° ' + esc(d.numero) + '</div>';
  }

  // En la plataforma: cada vez que se elige un proyecto se aplican sus posiciones.
  function enganchar() {
    var original = global.fijarProyecto;
    if (typeof original === 'function' && !original._conLayout) {
      global.fijarProyecto = function (id) {
        var r = original.apply(this, arguments);
        try { var p = typeof global.proyectoObj === 'function' ? global.proyectoObj() : null; aplicar(p && p.layout, p && p.diseno); } catch (e) { /* medidas de fábrica */ }
        return r;
      };
      global.fijarProyecto._conLayout = true;
    }
  }

  global.eliteAplicarLayout = aplicar;
  global.eliteCajaSello = cajaSello;
  global.eliteNumero2 = numero2Combo;
  global.EliteLayout = { aplicar: aplicar, fabrica: function () { guardarFabrica(); return fabrica; }, _fabrica: function () { return fabrica; } };
  if (global.document) { if (global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', enganchar); else enganchar(); }
})(typeof window !== 'undefined' ? window : this);
