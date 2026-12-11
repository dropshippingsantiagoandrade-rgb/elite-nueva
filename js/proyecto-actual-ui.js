/* Tarjeta «Proyecto actual» de la pantalla de Configuración (solo administradores).
 * El proyecto actual es el que está vendiendo: los enlaces sin proyecto (/boleta/0000...) y Conversa apuntan a él.
 * Al marcar uno, los demás quedan ARCHIVADOS (solo lectura, completos, sin borrar nada). Solo un admin puede cambiarlo (lo exige el servidor).
 * Usa las funciones de la plataforma (GS, pedirConfirmacion, mostrarAlerta...) y obtenerProyectosAdmin / marcarProyectoActual de gs-compat.js. */
(function (global) {
  'use strict';
  var proyectos = [];

  // Las funciones nuevas se llaman directo a la API (EliteGS.api): el GS() de la plataforma les agregaría el proyecto actual y la llave como primeros argumentos.
  function api(nombre) {
    var a = global.EliteGS && global.EliteGS.api, args = Array.prototype.slice.call(arguments, 1);
    if (!a || typeof a[nombre] !== 'function') return Promise.reject(new Error('Función no disponible: ' + nombre));
    return Promise.resolve().then(function () { return a[nombre].apply(null, args); });
  }

  function el(id) { return global.document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  function pintarTarjeta() {
    var t = el('tituloProyectoActual'), d = el('detalleProyectoActual');
    if (!t) return;
    var a = proyectos.filter(function (p) { return p.actual; })[0];
    t.textContent = a ? 'Proyecto actual: ' + a.nombre : 'Proyecto actual: (ninguno marcado)';
    if (d) {
      var arch = proyectos.filter(function (p) { return p.estado === 'archivado'; }).length;
      d.textContent = 'Es el proyecto que está vendiendo ahora. Al cambiarlo, los demás quedan archivados (solo lectura, sin borrar nada).' + (arch ? ' Archivados: ' + arch + '.' : '');
    }
  }

  function cargar() {
    api('obtenerProyectosAdmin').then(function (filas) { proyectos = filas || []; pintarTarjeta(); })
      .catch(function () { /* si falla, la tarjeta queda con su texto por defecto */ });
  }

  function cerrarModal() { var m = el('modalProyectoActual'); if (m && m.parentNode) m.parentNode.removeChild(m); }

  function elegir(id) {
    var p = proyectos.filter(function (x) { return x.id === id; })[0];
    if (!p || p.actual) { cerrarModal(); return; }
    cerrarModal();
    global.pedirConfirmacion('CAMBIAR PROYECTO ACTUAL',
      '«' + p.nombre + '» pasará a ser el proyecto actual y los demás quedarán ARCHIVADOS (solo lectura). Los enlaces sin proyecto y Conversa apuntarán a «' + p.nombre + '». Nada se borra y se puede volver a cambiar.',
      function () {
        global.mostrarCarga('Cambiando el proyecto actual...');
        api('marcarProyectoActual', id).then(function (res) {
          global.ocultarCarga();
          if (res && res.exito) {
            global.mostrarAlerta('✅ ' + res.msg, true);
            setTimeout(function () { global.location.reload(); }, 1500);        // la plataforma vuelve a cargar con el proyecto nuevo
          } else global.mostrarAlerta((res && res.msg) || 'No se pudo cambiar el proyecto.', false);
        }).catch(function (err) { global.ocultarCarga(); global.mostrarAlerta('Error: ' + err.message, false); });
      }, '#c62828');
  }

  function abrir() {
    cerrarModal();
    var filas = proyectos.map(function (p) {
      var marca = p.actual ? '<span style="background:#e8f5e9;color:#2e7d32;border-radius:10px;padding:2px 8px;font-size:11px;">ACTUAL</span>'
        : (p.estado === 'archivado' ? '<span style="background:#eee;color:#666;border-radius:10px;padding:2px 8px;font-size:11px;">archivado</span>' : '');
      return '<div data-id="' + esc(p.id) + '" style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:12px 14px;border:1px solid #ddd;border-radius:10px;margin-bottom:8px;cursor:' + (p.actual ? 'default' : 'pointer') + ';background:' + (p.actual ? '#f6fbf6' : '#fff') + ';">' +
        '<span style="font-size:14px;color:#222;">' + esc(p.nombre) + ' <small style="color:#999;">(' + esc(p.id) + ')</small></span>' + marca + '</div>';
    }).join('');
    var m = global.document.createElement('div');
    m.id = 'modalProyectoActual';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:99999;display:flex;align-items:center;justify-content:center;padding:16px;';
    m.innerHTML = '<div style="background:#fff;border-radius:14px;max-width:420px;width:100%;max-height:85vh;overflow:auto;padding:18px;font-family:inherit;">' +
      '<h3 style="margin:0 0 4px;font-size:17px;">Proyecto actual</h3>' +
      '<p style="margin:0 0 12px;font-size:12px;color:#666;">Elige el proyecto que va a vender. Los demás quedarán archivados (solo lectura).</p>' + (filas || '<p style="color:#999;">No hay proyectos.</p>') +
      '<button type="button" id="cerrarModalProyectoActual" style="margin-top:6px;width:100%;padding:10px;border:0;border-radius:10px;background:#eee;font-size:14px;cursor:pointer;">Cancelar</button></div>';
    global.document.body.appendChild(m);
    m.addEventListener('click', function (e) {
      if (e.target === m || e.target.id === 'cerrarModalProyectoActual') return cerrarModal();
      var fila = e.target.closest ? e.target.closest('[data-id]') : null;
      if (fila) elegir(fila.getAttribute('data-id'));
    });
  }

  // La tarjeta se actualiza cada vez que se abre la pantalla de Configuración.
  function enganchar() {
    var original = global.abrirModuloConfiguracion;
    if (typeof original === 'function' && !original._conProyectoActual) {
      global.abrirModuloConfiguracion = function () { var r = original.apply(this, arguments); cargar(); return r; };
      global.abrirModuloConfiguracion._conProyectoActual = true;
    }
  }

  global.EliteProyectoActual = { abrir: abrir, cargar: cargar, _pintar: pintarTarjeta, _poner: function (p) { proyectos = p; pintarTarjeta(); } };
  if (global.document) { if (global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', enganchar); else enganchar(); }
})(typeof window !== 'undefined' ? window : this);
