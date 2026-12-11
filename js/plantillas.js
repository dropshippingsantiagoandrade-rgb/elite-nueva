/* Motor de plantillas compatible con las de Apps Script: <?= expr ?> (escapa HTML), <?!= expr ?> (sin escapar) y <? código ?>.
 * Así Boleta, Catálogo, Landing y Dinámicas se portan sin reescribirlas: antes las armaba el servidor; ahora las arma el navegador
 * con los datos que trae de Supabase.
 */
(function (global) {
  'use strict';
  var plantillas = {}, cache = {};

  function escapar(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function crudo(v) { return (v === null || v === undefined) ? '' : String(v); }

  function compilar(src) {
    var re = /<\?(!=|=|)([\s\S]*?)\?>/g, pos = 0, m, codigo = 'var __o = [];\n';
    while ((m = re.exec(src)) !== null) {
      codigo += '__o.push(' + JSON.stringify(src.slice(pos, m.index)) + ');\n';
      if (m[1] === '=') codigo += '__o.push(__e(' + m[2] + '));\n';
      else if (m[1] === '!=') codigo += '__o.push(__r(' + m[2] + '));\n';
      else codigo += m[2] + '\n';
      pos = re.lastIndex;
    }
    codigo += '__o.push(' + JSON.stringify(src.slice(pos)) + ');\nreturn __o.join("");';
    var f = new Function('__v', '__e', '__r', 'with (__v) {\n' + codigo + '\n}');
    return function (vars) { return f(vars || {}, escapar, crudo); };
  }

  function render(nombre, vars) {
    if (!plantillas[nombre]) throw new Error('Plantilla no encontrada: ' + nombre);
    if (!cache[nombre]) cache[nombre] = compilar(plantillas[nombre]);
    return cache[nombre](vars);
  }

  // Reemplaza la página actual por la plantilla ya armada (sus <script> internos se ejecutan).
  function pintar(nombre, vars) {
    var html = render(nombre, vars);
    document.open();
    document.write(html);
    document.close();
  }

  // paginaMensaje() de Code.gs
  function htmlMensaje(icono, titulo, texto) {
    return '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + escapar(titulo) + '</title></head><body style="margin:0">' +
      "<div style='min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:Montserrat,Arial,sans-serif;text-align:center;background:#fafafa;padding:20px;'>" +
      "<div style='font-size:70px;'>" + icono + "</div><h1 style='color:#222;font-weight:900;margin:10px 0;'>" + escapar(titulo) + "</h1><p style='color:#888;font-size:15px;'>" + texto + '</p></div></body></html>';
  }
  function mensaje(icono, titulo, texto) { document.open(); document.write(htmlMensaje(icono, titulo, texto)); document.close(); }

  global.EliteTpl = {
    plantillas: plantillas, imagenesCatalogo: {},
    registrar: function (nombre, src) { plantillas[nombre] = src; delete cache[nombre]; },
    compilar: compilar, render: render, pintar: pintar, htmlMensaje: htmlMensaje, mensaje: mensaje, _escapar: escapar
  };
})(typeof window !== 'undefined' ? window : this);
