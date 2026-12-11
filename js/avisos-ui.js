/* AVISOS (solo administrador): bandeja donde queda cada cambio de datos de un cliente hecho por un vendedor con permiso
 * (nombre, teléfono o ciudad), con el dato de ANTES y el de DESPUÉS, quién lo cambió y cuándo.
 * Tarjeta «Avisos» en el panel de control con un globito rojo con los pendientes. El servidor es quien guarda los avisos
 * (el vendedor no puede borrarlos ni evitarlos); aquí solo se leen y se marcan como vistos. */
(function (global) {
  'use strict';
  var doc = global.document;
  function api(nombre) {
    var a = global.EliteGS && global.EliteGS.api, args = Array.prototype.slice.call(arguments, 1);
    if (!a || typeof a[nombre] !== 'function') return Promise.reject(new Error('Función no disponible: ' + nombre));
    return Promise.resolve().then(function () { return a[nombre].apply(null, args); });
  }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function el(id) { return doc.getElementById(id); }

  function pintarGlobo(n) {
    var g = el('avisosGlobo'); if (!g) return;
    g.textContent = n > 99 ? '99+' : String(n);
    g.style.display = n > 0 ? 'flex' : 'none';
  }
  function refrescarGlobo() {
    api('contarAvisos').then(function (r) { if (r && r.exito) pintarGlobo(r.pendientes || 0); }).catch(function () {});
  }

  function fechaBonita(iso) {
    try {
      return new Date(iso).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return String(iso || ''); }
  }
  function celda(titulo, antes, despues) {
    if (String(antes || '') === String(despues || '')) return '';
    return '<div style="display:flex;gap:6px;align-items:baseline;font-size:13px;margin-top:3px;flex-wrap:wrap;">' +
      '<b style="min-width:62px;color:#555;">' + titulo + '</b>' +
      '<span style="background:#ffebee;color:#b71c1c;padding:1px 7px;border-radius:6px;text-decoration:line-through;">' + (esc(antes) || '(vacío)') + '</span>' +
      '<span>→</span>' +
      '<span style="background:#e8f5e9;color:#1b5e20;padding:1px 7px;border-radius:6px;font-weight:700;">' + (esc(despues) || '(vacío)') + '</span></div>';
  }
  function tarjeta(a) {
    var d = a.detalle || {}, ant = d.antes || {}, des = d.despues || {};
    return '<div style="display:flex;gap:10px;align-items:flex-start;border:1px solid ' + (a.leido ? '#e5e5e5' : '#ffb74d') + ';background:' + (a.leido ? '#fff' : '#fff8e1') + ';border-radius:12px;padding:11px 13px;margin-bottom:9px;">' +
      '<input type="checkbox" class="av_chk" value="' + a.id + '" style="width:20px;height:20px;margin-top:2px;flex:none;cursor:pointer;">' +
      '<div style="flex:1;min-width:0;">' +
      '<div style="display:flex;justify-content:space-between;gap:8px;align-items:flex-start;">' +
        '<div style="font-weight:800;font-size:14px;line-height:1.35;">' + (a.leido ? '' : '🔔 ') + esc(a.titulo) + '</div>' +
        '<div style="font-size:11px;color:#777;white-space:nowrap;">' + esc(fechaBonita(a.fecha)) + '</div></div>' +
      '<div style="font-size:12px;color:#777;margin:2px 0 4px;">' + esc(d.proyectoNombre || a.proyectoId || '') + '</div>' +
      celda('Nombre', ant.nombre, des.nombre) + celda('Teléfono', ant.telefono, des.telefono) + celda('Ciudad', ant.ciudad, des.ciudad) +
      '</div></div>';
  }

  function cerrar() { var m = el('modalAvisos'); if (m && m.parentNode) m.parentNode.removeChild(m); refrescarGlobo(); }

  function abrir() {
    cerrar();
    var m = doc.createElement('div');
    m.id = 'modalAvisos';
    m.style.cssText = 'position:fixed;inset:0;background:#f4f5f7;z-index:20000;display:flex;flex-direction:column;';
    m.innerHTML = '<div style="background:#fff;border-bottom:1px solid #ddd;padding:12px 14px;display:flex;align-items:center;gap:10px;">' +
        '<span id="av_volver" class="material-icons" style="cursor:pointer;font-size:26px;">arrow_back</span>' +
        '<div style="font-weight:900;font-size:17px;flex:1;">🔔 Avisos</div>' +
        '<button id="av_leer" style="padding:8px 12px;border:0;border-radius:10px;background:#222;color:#fff;font-weight:800;font-size:12px;cursor:pointer;">Marcar todo como visto</button></div>' +
      '<div style="padding:10px 14px 0;font-size:12px;color:#666;">Aquí queda cada cambio que un vendedor hace a los datos de un cliente (nombre, teléfono o ciudad), con lo que había antes y lo que quedó. Los abonos no se pueden cambiar desde allí.</div>' +
      '<div style="padding:10px 14px 0;display:flex;align-items:center;gap:12px;flex-wrap:wrap;">' +
        '<label style="display:flex;align-items:center;gap:7px;font-weight:800;font-size:13px;cursor:pointer;"><input type="checkbox" id="av_todos" style="width:20px;height:20px;"> Seleccionar todos</label>' +
        '<button id="av_borrar" disabled style="padding:8px 12px;border:0;border-radius:10px;background:#c62828;color:#fff;font-weight:800;font-size:12px;cursor:pointer;opacity:.4;">🗑 Eliminar seleccionados (0)</button></div>' +
      '<div id="av_lista" style="padding:12px 14px;overflow:auto;flex:1;">Cargando…</div>';
    doc.body.appendChild(m);
    el('av_volver').onclick = cerrar;
    function cargar() {
      api('listarAvisos', false, 200).then(function (r) {
        if (!r || !r.exito) { el('av_lista').innerHTML = esc((r && r.msg) || 'No se pudieron cargar los avisos.'); return; }
        pintarGlobo(r.pendientes || 0);
        el('av_lista').innerHTML = (r.avisos && r.avisos.length) ? r.avisos.map(tarjeta).join('') :
          '<div style="text-align:center;color:#888;padding:40px 10px;">Sin avisos por ahora. Cuando un vendedor con permiso cambie los datos de un cliente, aparecerá aquí.</div>';
      }).catch(function (e) { el('av_lista').innerHTML = esc(e.message || 'Error'); });
    }
    function marcados() { return Array.prototype.slice.call(m.querySelectorAll('.av_chk:checked')).map(function (c) { return parseInt(c.value, 10); }); }
    function actualizarSel() {
      var n = marcados().length, total = m.querySelectorAll('.av_chk').length, b = el('av_borrar');
      b.disabled = n === 0; b.style.opacity = n ? '1' : '.4'; b.textContent = '🗑 Eliminar seleccionados (' + n + ')';
      el('av_todos').checked = total > 0 && n === total;
    }
    el('av_todos').onchange = function () {
      var v = el('av_todos').checked;
      Array.prototype.forEach.call(m.querySelectorAll('.av_chk'), function (c) { c.checked = v; });
      actualizarSel();
    };
    el('av_lista').addEventListener('change', function (e) { if (e.target.classList && e.target.classList.contains('av_chk')) actualizarSel(); });
    el('av_borrar').onclick = function () {
      var ids = marcados(); if (!ids.length) return;
      if (!global.confirm('¿Eliminar ' + ids.length + (ids.length === 1 ? ' aviso' : ' avisos') + '? No se puede deshacer.')) return;
      api('eliminarAvisos', ids).then(cargar).catch(function () {});
    };
    el('av_leer').onclick = function () {
      var ids = marcados();
      api('marcarAvisosLeidos', ids.length ? ids : null).then(function () { cargar(); }).catch(function () {});
    };
    cargar();
  }

  // El globito se actualiza cada vez que el panel de control aparece en pantalla y cada 60 s mientras está abierto.
  var visibleAntes = false, ultimo = 0;
  global.setInterval(function () {
    var p = el('pantallaDashboard'), v = !!p && global.getComputedStyle(p).display !== 'none';
    var ahora = Date.now();
    if (v && (!visibleAntes || ahora - ultimo > 60000)) { ultimo = ahora; refrescarGlobo(); }
    visibleAntes = v;
  }, 1000);

  global.EliteAvisos = { abrir: abrir, refrescar: refrescarGlobo };
})(typeof window !== 'undefined' ? window : this);
