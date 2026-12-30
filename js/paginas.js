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
    var LOGO = 'https://res.cloudinary.com/ztjo7my4/image/upload/v1797028981/Rifas_elite-Borde_negro_3d.png';
    cuerpo.style.cssText = 'margin:0;font-family:Montserrat,Arial,sans-serif;background:radial-gradient(ellipse at top,#2a2410 0%,#12121c 55%,#0a0a10 100%);color:#222';
    var aviso = d.msg ? '<div style="margin:16px 0 0;padding:11px 13px;border-radius:12px;font-size:13px;font-weight:700;line-height:1.4;' +
      (d.incorrecto || d.bloqueado ? 'background:#fdeeee;color:#c0392b;border:1px solid #f5c6c6' : 'background:#f6f4ea;color:#6b6140;border:1px solid #ece4c0') + '">' + esc(d.msg) + '</div>' : '';
    var form = d.sinTelefono ? '' :
      '<form id="fTel" style="margin-top:22px;text-align:left"><label for="tel" style="display:block;font-size:12px;color:#8a7a3a;margin-bottom:8px;font-weight:800;letter-spacing:.6px;text-transform:uppercase">Tu número de celular</label>' +
      '<input id="tel" type="tel" inputmode="numeric" autocomplete="off" placeholder="Ej: 3001234567" ' + (d.bloqueado ? 'disabled ' : '') +
      'style="width:100%;box-sizing:border-box;padding:15px;border:2px solid #eadfae;border-radius:14px;font-size:20px;font-weight:700;letter-spacing:1px;text-align:center;font-family:inherit;outline:none;background:#fffdf5;color:#222">' +
      '<button type="submit" ' + (d.bloqueado ? 'disabled ' : '') + 'style="margin-top:14px;width:100%;padding:16px;border:0;border-radius:14px;background:linear-gradient(135deg,#f3d36b,#d4af37 55%,#b8901f);color:#111;font-weight:900;font-size:15px;letter-spacing:1px;cursor:pointer;font-family:inherit;box-shadow:0 6px 18px rgba(212,175,55,.45)">VER MI BOLETA</button></form>';
    cuerpo.innerHTML = '<div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:22px"><div style="max-width:400px;width:100%">' +
      '<div style="background:#fff;border-radius:24px;padding:28px 24px 26px;box-shadow:0 20px 60px rgba(0,0,0,.55);text-align:center;border-top:5px solid #d4af37">' +
      '<img src="' + LOGO + '" alt="Rifas Elite Colombia" style="display:block;margin:0 auto 18px;height:92px;width:auto;max-width:100%">' +
      '<div style="display:inline-block;padding:8px 22px;border:2px dashed #d4af37;border-radius:14px;background:#fffbea"><div style="font-size:11px;font-weight:800;letter-spacing:2px;color:#9a8230;text-transform:uppercase">Boleta</div>' +
      '<div style="font-size:36px;font-weight:900;letter-spacing:3px;color:#1a1a1a;line-height:1.1">N° ' + esc(d.numero) + '</div></div>' +
      '<div style="margin-top:12px;font-size:13px;color:#777;font-weight:800;letter-spacing:.8px;text-transform:uppercase">' + esc(d.proyectoNombre || '') + '</div>' +
      (d.sinTelefono ? '' : '<p style="font-size:14px;color:#666;margin:16px 0 0;line-height:1.5">🔒 Para proteger tus datos, escribe el número de celular con el que se registró esta boleta.</p>') +
      aviso + form + '</div>' +
      '<div style="text-align:center;margin-top:18px;font-size:12px;color:#8d8a78">© Rifas Elite Colombia</div></div></div>';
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
    var r0 = ruta(), sala = r0.dd || '1';
    return api().obtenerProyectosPublicos().then(function (lista) {
      // El enlace sin proyecto es el del proyecto actual (aquí puede que la web aún no lo haya aprendido).
      var actuales = lista || [], proy = r0.p ? actuales.filter(function (p) { return p.id === r0.p; })[0]
        : (actuales.filter(function (p) { return p.actual; })[0] || actuales[0]);
      if (!proy) return T().mensaje('🔍', 'Dinámica no disponible', 'Revisa el enlace.');
      var pid = proy.id;
      return Promise.all([api().obtenerConfigPublicaDD(pid, sala), api().obtenerEstadoDD(pid, sala)]).then(function (r) {
      var cfg = r[0] || {};
      T().pintar('dinamicas', {
        wppAdmin: cfg.wpp || (sala === 'Elite-LO' ? '573117162111' : '573043955700'), salaId: sala, proyectoId: proy.id, proyectoNombre: proy.nombre,
        estadosJson: JSON.stringify(r[1] || []), motivoDD: cfg.motivo || '', loteriaDD: cfg.loteria || ''
      });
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
