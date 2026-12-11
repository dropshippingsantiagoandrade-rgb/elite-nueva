/* Cargadores de las páginas públicas. Cada uno pide sus datos a Supabase, arma las variables que antes entregaba doGet() de Code.gs
 * y le pasa todo a la plantilla original (EliteTpl). */
(function (global) {
  'use strict';
  var T = function () { return global.EliteTpl; };
  var api = function () { return global.EliteGS.api; };

  var ruta = function () { return global.EliteRutas.actual(); };      // qué página es y con qué datos (ver js/rutas.js)
  var urlBase = function () { return global.EliteRutas.base(); };
  function formatoDinero(n) {
    n = parseFloat(String(n == null ? '' : n).replace(/\./g, '').replace(/,/g, ''));
    return isNaN(n) ? '0' : n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }
  function error(e) { T().mensaje('⚠️', 'No se pudo cargar', String((e && e.message) || e || 'Intenta de nuevo en un momento.').replace(/</g, '&lt;')); }

  // /boleta/<número>
  // Una boleta vendida solo se muestra si quien la abre escribe el celular con el que se registró (lo verifica el servidor).
  function boleta() {
    var r0 = ruta(), pid = r0.p || '', num = r0.boleto;
    function ver(tel) {
      return api().obtenerBoletaPublica(pid, num, tel).then(function (d) {
        if (!d || d.error) return T().mensaje('🔍', 'Boleta no disponible', (d && d.msg) || 'Revisa el enlace.');
        if (d.requiereTelefono || d.sinTelefono) return pedirTelefono(d, ver);
        d.abono1Str = formatoDinero(d.a1); d.abono2Str = formatoDinero(d.a2); d.abono3Str = formatoDinero(d.a3); d.abono4Str = formatoDinero(d.a4);
        d.urlApp = global.EliteRutas.boleta(null, d.proyectoId, d.numero);
        T().pintar('boleta', d);
      });
    }
    return ver(null).catch(error);
  }

  function pedirTelefono(d, ver) {
    var esc = T()._escapar, cuerpo = global.document.body;
    cuerpo.removeAttribute('style');
    cuerpo.style.cssText = 'margin:0;font-family:Montserrat,Arial,sans-serif;background:#fafafa';
    var aviso = d.msg ? '<div style="margin:14px 0 0;padding:10px 12px;border-radius:10px;font-size:13px;font-weight:600;' +
      (d.incorrecto || d.bloqueado ? 'background:#fdeeee;color:#c0392b' : 'background:#f3f3f3;color:#666') + '">' + esc(d.msg) + '</div>' : '';
    var form = d.sinTelefono ? '' :
      '<form id="fTel" style="margin-top:20px"><label for="tel" style="display:block;font-size:13px;color:#666;margin-bottom:8px;font-weight:600">Celular con el que se registró tu boleta</label>' +
      '<input id="tel" type="tel" inputmode="numeric" autocomplete="off" placeholder="Ej: 3001234567" ' + (d.bloqueado ? 'disabled ' : '') +
      'style="width:100%;box-sizing:border-box;padding:14px;border:2px solid #e3e3e3;border-radius:12px;font-size:18px;text-align:center;font-family:inherit;outline:none">' +
      '<button type="submit" ' + (d.bloqueado ? 'disabled ' : '') + 'style="margin-top:12px;width:100%;padding:14px;border:0;border-radius:12px;background:#d4af37;color:#111;font-weight:900;font-size:15px;letter-spacing:.5px;cursor:pointer;font-family:inherit">VER MI BOLETA</button></form>';
    cuerpo.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:20px"><div style="max-width:380px;width:100%;background:#fff;border-radius:20px;padding:28px 24px;box-shadow:0 10px 40px rgba(0,0,0,.08);text-align:center">' +
      '<div style="font-size:44px">🎫</div><h1 style="margin:8px 0 2px;font-size:22px;font-weight:900;color:#222">Boleta N° ' + esc(d.numero) + '</h1>' +
      '<div style="font-size:13px;color:#999;font-weight:700">' + esc(d.proyectoNombre || '') + '</div>' +
      (d.sinTelefono ? '' : '<p style="font-size:14px;color:#777;margin:16px 0 0;line-height:1.5">Para proteger tus datos, escribe el número de celular con el que se registró esta boleta.</p>') +
      aviso + form + '</div></div>';
    var f = global.document.getElementById('fTel');
    if (f) {
      var inp = global.document.getElementById('tel');
      if (inp && !d.bloqueado) inp.focus();
      f.addEventListener('submit', function (ev) {
        ev.preventDefault();
        var valor = inp.value.replace(/\D/g, '');
        if (valor.length < 7) { inp.style.borderColor = '#c0392b'; return; }
        f.querySelector('button').textContent = 'VERIFICANDO…';
        ver(valor).catch(error);
      });
    }
  }

  // /vendedor/<slug>
  function catalogo() {
    var r0 = ruta();
    return api().obtenerCatalogoVendedor(r0.p || '', r0.vendedor || '').then(function (d) {
      if (d.estado === 'cerrado') return T().mensaje('🔒', 'JUEGO CERRADO', 'Las ventas están cerradas por el momento.<br>¡Mucha suerte a todos!');
      if (d.estado !== 'ok') return T().mensaje('🔍', 'Catálogo no disponible', 'Este vendedor no tiene números en este sorteo.');
      d.numerosLibresJson = JSON.stringify(d.numerosLibres || []);
      d.incluirImagenCatalogo = function (id) { return T().imagenesCatalogo[String(id).replace(/[^a-z0-9_]/gi, '')] || ''; };
      T().pintar('catalogo', d);
    }).catch(error);
  }

  // /dinamicasdiarias/<vendedor>
  function dinamicas() {
    var r0 = ruta(), pid = r0.p || '', sala = r0.dd || '1';
    return Promise.all([api().obtenerProyectosPublicos(), api().obtenerConfigPublicaDD(pid, sala), api().obtenerEstadoDD(pid, sala)]).then(function (r) {
      var proy = (r[0] || []).filter(function (p) { return p.id === pid; })[0];
      if (!proy) return T().mensaje('🔍', 'Dinámica no disponible', 'Revisa el enlace.');
      var cfg = r[1] || {};
      T().pintar('dinamicas', {
        wppAdmin: cfg.wpp || (sala === 'Elite-LO' ? '573117162111' : '573043955700'), salaId: sala, proyectoId: proy.id, proyectoNombre: proy.nombre,
        estadosJson: JSON.stringify(r[2] || []), motivoDD: cfg.motivo || '', loteriaDD: cfg.loteria || ''
      });
    }).catch(error);
  }

  // Sin parámetros: la landing de los clientes
  function landing() {
    var L = global.LANDING || {};
    return Promise.all([api().obtenerInfoRifaPublica(), api().obtenerProyectosPublicos()]).then(function (r) {
      var info = r[0] || {}, activos = r[1] || [], ocultos = L.ocultos || [], rifasDef = L.rifas || {};
      var nombre = info.nombrePremio || 'Premio Principal', wpp = info.wppCompras || '573014809559';
      var rifas = activos.filter(function (x) { return rifasDef[x.id] && ocultos.indexOf(x.id) < 0; }).map(function (x) {
        var base = rifasDef[x.id], o = {}; for (var k in base) o[k] = base[k];
        o.id = x.id; o.color = x.color; o.precio = formatoDinero(x.precio);
        o.wppUrl = 'https://wa.me/' + wpp + '?text=' + encodeURIComponent('Hola, quiero comprar una boleta de ' + base.titulo);
        return o;
      });
      var seguro = function (o) { return JSON.stringify(o).replace(/</g, '\\u003c'); };
      T().pintar('landing', {
        nombrePremio: nombre, descPremio: info.descPremio || '', efectivo: info.efectivo || '', precioBoleta: info.precioBoleta || '80.000',
        fechaSorteo: info.fechaSorteo || '', loteria: info.loteria || '', ubicacion: info.ubicacion || '', fotoPremio: info.fotoPremio || '',
        wppCompras: wpp, wppUrl: 'https://wa.me/' + wpp + '?text=' + encodeURIComponent('Hola, quiero comprar una boleta de ' + nombre),
        premiosJson: info.premiosJson || '[]', empresaNombre: info.empresaNombre || 'Elite Colombia', urlBase: urlBase(),
        proyectoId: activos.length ? activos[0].id : '', rifasJson: seguro(rifas), entregasJson: seguro(L.entregas || []), redesJson: seguro(L.redes || {})
      });
    }).catch(error);
  }

  global.ElitePaginas = { boleta: boleta, catalogo: catalogo, dinamicas: dinamicas, landing: landing, formatoDinero: formatoDinero, urlBase: urlBase };
})(typeof window !== 'undefined' ? window : this);
