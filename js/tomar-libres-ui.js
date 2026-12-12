/* Lupa («Buscar boletas»): solo para quien el admin autorizó (Usuarios y Accesos → «Puede ver y tomar boletas libres de otros vendedores»).
 * Botón flotante → dos pestañas: por número (libre o no, de qué vendedor y de qué cliente) o por nombre/celular del cliente (sus boletas y vendedor). Con un número libre → dice si está libre y de quién es → con un botón se pasa a la lista de quien lo pide (queda en la auditoría).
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
    var tabCss = 'flex:1;padding:9px;border:0;border-radius:10px;font-weight:800;cursor:pointer;';
    m.innerHTML = '<div style="background:#fff;border-radius:16px;max-width:440px;width:100%;max-height:92vh;overflow:auto;padding:20px;">' +
      '<h3 style="margin:0 0 10px;font-weight:800;font-size:18px;">🔎 Buscar boletas</h3>' +
      '<div style="display:flex;gap:8px;margin-bottom:12px;"><button id="tl_t1" style="' + tabCss + '">Por número</button><button id="tl_t2" style="' + tabCss + '">Por nombre o teléfono</button></div>' +
      '<div style="display:flex;gap:8px;"><input id="tl_num" style="flex:1;min-width:0;padding:10px;border:1px solid #ccc;border-radius:10px;font-size:18px;">' +
      '<button id="tl_buscar" style="padding:10px 16px;border:0;border-radius:10px;background:#222;color:#fff;font-weight:800;cursor:pointer;">Buscar</button></div>' +
      '<div id="tl_ayuda" style="font-size:12px;color:#777;margin-top:6px;"></div>' +
      '<div id="tl_res" style="margin-top:12px;font-size:14px;min-height:20px;"></div>' +
      '<div style="text-align:right;margin-top:14px;"><button id="tl_cerrar" style="padding:9px 16px;border:0;border-radius:10px;background:#eee;font-weight:700;cursor:pointer;">Cerrar</button></div></div>';
    doc.body.appendChild(m);
    var inp = el('tl_num'), res = el('tl_res'), ocupado = false, modo = 'numero';
    el('tl_cerrar').onclick = cerrar;
    function msg(html, color) { res.innerHTML = '<div style="padding:10px 12px;border-radius:10px;background:' + (color || '#f4f4f4') + ';line-height:1.5;">' + html + '</div>'; }
    function telVend(t) {
      var d = String(t || '').replace(/\D/g, ''); if (!d) return '';
      var w = d.length === 10 ? '57' + d : d;
      return '<br>Cel. vendedor: <a href="tel:+' + w + '" style="color:#1565c0;font-weight:700;">' + esc(t) + '</a> · <a href="https://wa.me/' + w + '" target="_blank" rel="noopener" style="color:#16a34a;font-weight:700;">WhatsApp</a>';
    }
    function pesos(v) { return '$' + Number(v || 0).toLocaleString('es-CO'); }
    function modoPon(x) {
      modo = x; res.innerHTML = '';
      el('tl_t1').style.background = x === 'numero' ? '#1565c0' : '#eee'; el('tl_t1').style.color = x === 'numero' ? '#fff' : '#333';
      el('tl_t2').style.background = x === 'texto' ? '#1565c0' : '#eee'; el('tl_t2').style.color = x === 'texto' ? '#fff' : '#333';
      if (x === 'numero') { inp.value = ''; inp.setAttribute('inputmode', 'numeric'); inp.setAttribute('maxlength', '5'); inp.placeholder = 'Ej: 1234'; inp.style.letterSpacing = '2px';
        el('tl_ayuda').textContent = 'Dice si está libre, de qué vendedor es y a nombre de quién está.'; }
      else { inp.value = ''; inp.setAttribute('inputmode', 'text'); inp.setAttribute('maxlength', '60'); inp.placeholder = 'Nombre o celular del cliente'; inp.style.letterSpacing = '0';
        el('tl_ayuda').textContent = 'Escribe parte del nombre (mín. 3 letras) o el celular. Muestra sus boletas y con qué vendedor están.'; }
      inp.focus();
    }
    function buscarNumero() {
      var n = parseInt((inp.value || '').replace(/\D/g, ''), 10);
      if (isNaN(n)) { msg('Escribe un número válido.', '#fff3e0'); return; }
      if (ocupado) return; ocupado = true; msg('Buscando…');
      api('consultarBoleta', proyecto(), n).then(function (r) {
        ocupado = false;
        if (!r || !r.exito) { msg(esc((r && r.msg) || 'No se pudo consultar.'), '#ffebee'); return; }
        if (!r.existe) { msg(esc(r.msg), '#ffebee'); return; }
        var cab = '<b>Boleta ' + esc(r.numero) + '</b> · ' + esc(r.estado) + '<br>Vendedor: <b>' + esc(r.vendedor) + '</b>' + (r.propia ? ' (tú)' : '') + telVend(r.vendedorTel);
        if (r.libre) {
          if (r.tomandola) { msg(cab + '<br>La está tomando <b>' + esc(r.tomandola) + '</b> en este momento.', '#fff3e0'); return; }
          if (r.propia) { msg(cab + '<br>Está libre y ya es tuya.', '#e8f5e9'); return; }
          msg(cab + '<br>Está <b>libre</b>.<br><button id="tl_tomar" style="margin-top:8px;width:100%;padding:10px;border:0;border-radius:10px;background:#16a34a;color:#fff;font-weight:800;cursor:pointer;">Pasarla a mi lista</button>', '#e8f5e9');
          el('tl_tomar').onclick = function () { tomar(n); };
          return;
        }
        msg(cab + '<br>Cliente: <b>' + esc(r.cliente) + '</b>' + (r.telefono ? '<br>Celular: ' + esc(r.telefono) : '') + (r.ciudad ? '<br>Ciudad: ' + esc(r.ciudad) : '') +
            '<br>Abonado: ' + pesos(r.abonado) + ' · Saldo: ' + pesos(r.saldo), '#e3f2fd');
      }).catch(function (e) { ocupado = false; msg(esc(e.message || 'Error'), '#ffebee'); });
    }
    function buscarTexto() {
      var t = (inp.value || '').trim();
      if (t.length < 3) { msg('Escribe al menos 3 letras del nombre o el celular.', '#fff3e0'); return; }
      if (ocupado) return; ocupado = true; msg('Buscando…');
      api('buscarCliente', proyecto(), t).then(function (r) {
        ocupado = false;
        if (!r || !r.exito) { msg(esc((r && r.msg) || 'No se pudo consultar.'), '#ffebee'); return; }
        if (!r.resultados || !r.resultados.length) { msg(esc(r.msg || 'No encontré ninguna boleta con ese dato.'), '#fff3e0'); return; }
        var h = '<div style="font-size:12px;color:#666;margin-bottom:6px;">' + r.total + ' boleta' + (r.total === 1 ? '' : 's') + (r.total > r.resultados.length ? ' (se muestran las primeras ' + r.resultados.length + ')' : '') + '</div>';
        r.resultados.forEach(function (x) {
          h += '<div style="padding:10px 12px;margin-bottom:6px;border-radius:10px;background:#e3f2fd;line-height:1.45;"><b>Boleta ' + esc(x.numero) + '</b> · ' + esc(x.cliente) +
               (x.telefono ? '<br>Celular: ' + esc(x.telefono) : '') + (x.ciudad ? ' · ' + esc(x.ciudad) : '') +
               '<br>Vendedor: <b>' + esc(x.vendedor) + '</b>' + telVend(x.vendedorTel) + '<br>Abonado: ' + pesos(x.abonado) + ' · Saldo: ' + pesos(x.saldo) + '</div>';
        });
        res.innerHTML = h;
      }).catch(function (e) { ocupado = false; msg(esc(e.message || 'Error'), '#ffebee'); });
    }
    function buscar() { if (modo === 'numero') buscarNumero(); else buscarTexto(); }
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
    el('tl_t1').onclick = function () { modoPon('numero'); };
    el('tl_t2').onclick = function () { modoPon('texto'); };
    modoPon('numero');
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
    b.title = 'Buscar boletas'; b.setAttribute('aria-label', 'Buscar boletas por número, nombre o teléfono');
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
