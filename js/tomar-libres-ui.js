/* «Boleta libre de otro vendedor»: solo para quien el admin autorizó (Usuarios y Accesos → «Puede ver y tomar boletas libres de otros vendedores»).
 * Botón flotante → se escribe un número → dice si está libre y de quién es → con un botón se pasa a la lista de quien lo pide (queda en la auditoría).
 * Al pasarla no se muestra ninguna pantalla de confirmación: se cierra la ventana y se actualiza la lista sola.
 * El servidor revisa todo otra vez: solo pasan boletas libres y sin cliente, y nunca se duplica una boleta. */
(function (global) {
  'use strict';
  function api(nombre) {
    var a = global.EliteGS && global.EliteGS.api, args = Array.prototype.slice.call(arguments, 1);
    if (!a || typeof a[nombre] !== 'function') return Promise.reject(new Error('Función no disponible: ' + nombre));
    return Promise.resolve().then(function () { return a[nombre].apply(null, args); });
  }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var doc = global.document;
  function el(id) { return doc.getElementById(id); }
  function proyecto() { return global.proyectoActual || ''; }

  function cerrar() { var m = el('modalTomarLibres'); if (m && m.parentNode) m.parentNode.removeChild(m); }

  function abrir() {
    cerrar();
    var m = doc.createElement('div');
    m.id = 'modalTomarLibres';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:20000;display:flex;align-items:center;justify-content:center;padding:16px;';
    m.innerHTML = '<div style="background:#fff;border-radius:16px;max-width:420px;width:100%;padding:22px;">' +
      '<h3 style="margin:0 0 4px;font-weight:800;font-size:18px;">🔎 Boleta libre de otro vendedor</h3>' +
      '<div style="font-size:13px;color:#666;margin-bottom:12px;">Escribe el número. Si está libre, puedes pasarla a tu lista para venderla.</div>' +
      '<div style="display:flex;gap:8px;"><input id="tl_num" inputmode="numeric" maxlength="5" placeholder="Ej: 1234" style="flex:1;padding:10px;border:1px solid #ccc;border-radius:10px;font-size:18px;letter-spacing:2px;">' +
      '<button id="tl_buscar" style="padding:10px 16px;border:0;border-radius:10px;background:#222;color:#fff;font-weight:800;cursor:pointer;">Buscar</button></div>' +
      '<div id="tl_res" style="margin-top:14px;font-size:14px;min-height:20px;"></div>' +
      '<div style="text-align:right;margin-top:14px;"><button id="tl_cerrar" style="padding:9px 16px;border:0;border-radius:10px;background:#eee;font-weight:700;cursor:pointer;">Cerrar</button></div></div>';
    doc.body.appendChild(m);
    var inp = el('tl_num'), res = el('tl_res'), ocupado = false;
    el('tl_cerrar').onclick = cerrar;
    function msg(html, color) { res.innerHTML = '<div style="padding:10px 12px;border-radius:10px;background:' + (color || '#f4f4f4') + ';line-height:1.5;">' + html + '</div>'; }
    function buscar() {
      var n = parseInt((inp.value || '').replace(/\D/g, ''), 10);
      if (isNaN(n)) { msg('Escribe un número válido.', '#fff3e0'); return; }
      if (ocupado) return; ocupado = true; msg('Buscando…');
      api('buscarNumeroLibre', proyecto(), n).then(function (r) {
        ocupado = false;
        if (!r || !r.exito) { msg(esc((r && r.msg) || 'No se pudo consultar.'), '#ffebee'); return; }
        if (!r.disponible) { msg('<b>' + esc(r.numero) + '</b>: ' + esc(r.msg), '#ffebee'); return; }
        if (r.propia) { msg('<b>' + esc(r.numero) + '</b> está libre y <b>ya es tuya</b>.', '#e8f5e9'); return; }
        msg('<b>' + esc(r.numero) + '</b> está <b>libre</b> y es de <b>' + esc(r.dueno) + '</b>.<br>' +
            '<button id="tl_tomar" style="margin-top:8px;width:100%;padding:10px;border:0;border-radius:10px;background:#16a34a;color:#fff;font-weight:800;cursor:pointer;">Pasarla a mi lista</button>', '#e8f5e9');
        el('tl_tomar').onclick = function () { tomar(n); };
      }).catch(function (e) { ocupado = false; msg(esc(e.message || 'Error'), '#ffebee'); });
    }
    function tomar(n) {
      if (ocupado) return; ocupado = true; msg('Pasándola a tu lista…');
      api('tomarBoletasLibres', proyecto(), [n]).then(function (r) {
        ocupado = false;
        if (r && r.exito) {
          // sin pantallas de confirmación: se cierra la ventana y la lista se actualiza sola
          cerrar();
          // actualización silenciosa de la lista (sin la pantalla «Cargando proyecto…»)
          api('iniciarSesionApp', global.vendedorActual, proyecto()).then(function (s) {
            if (s && s.boletas && typeof global.procesarDatosIniciales === 'function') global.procesarDatosIniciales(s.boletas);
            else if (typeof global.recargarSesion === 'function') global.recargarSesion();
          }).catch(function () { if (typeof global.recargarSesion === 'function') global.recargarSesion(); });
        } else {
          var motivo = (r && r.rechazadas && r.rechazadas[0] && r.rechazadas[0].razon) || (r && r.msg) || 'No se pudo.';
          msg('No se pudo: ' + esc(motivo), '#ffebee');
        }
      }).catch(function (e) { ocupado = false; msg(esc(e.message || 'Error'), '#ffebee'); });
    }
    el('tl_buscar').onclick = buscar;
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') buscar(); });
    setTimeout(function () { inp.focus(); }, 50);
  }

  // Botón flotante, solo para quien tiene el permiso (los administradores ya traspasan desde su panel).
  function sesion(res) {
    var f = el('franjaTomarLibres'); if (f && f.parentNode) f.parentNode.removeChild(f);      // por si quedó la versión anterior
    var b = el('btnTomarLibres');
    var visible = !!(res && res.puedeTomarLibres && !res.isAdmin);
    if (!visible) { if (b && b.parentNode) b.parentNode.removeChild(b); return; }
    if (b) return;
    b = doc.createElement('button');
    b.id = 'btnTomarLibres';
    b.textContent = '🔎';
    b.title = 'Boleta libre de otros vendedores'; b.setAttribute('aria-label', 'Buscar boleta libre de otros vendedores');
    b.style.cssText = 'position:fixed;left:14px;bottom:14px;z-index:9000;width:48px;height:48px;padding:0;border:0;border-radius:50%;background:#1565c0;color:#fff;font-size:22px;line-height:48px;text-align:center;box-shadow:0 3px 10px rgba(0,0,0,.3);cursor:pointer;opacity:.92;';
    b.onclick = abrir;
    doc.body.appendChild(b);
    acomodar();
  }

  // El botón solo se ve en la pantalla principal de boletas (no en Dinámicas, catálogo, cobros, etc.).
  function acomodar() {
    var b = el('btnTomarLibres'); if (!b) return;
    var p = el('pantallaApp');
    var enPrincipal = !!p && global.getComputedStyle(p).display !== 'none';
    b.style.display = enPrincipal ? '' : 'none';
  }
  global.setInterval(acomodar, 300);

  global.EliteTomarLibres = { sesion: sesion, abrir: abrir };
})(typeof window !== 'undefined' ? window : this);
