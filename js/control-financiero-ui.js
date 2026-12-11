/* Control financiero más claro + eliminar proyecto con confirmación escrita + reglas de comisión editables (solo administradores).
 * Reemplaza renderizarAnalisisCF y confirmarEliminarProyectoCF de la plataforma. Los datos vienen de datos_cf (campo «detalle»). */
(function (global) {
  'use strict';
  var ultimo = null;            // última respuesta de datos_cf

  function api(nombre) {
    var a = global.EliteGS && global.EliteGS.api, args = Array.prototype.slice.call(arguments, 1);
    if (!a || typeof a[nombre] !== 'function') return Promise.reject(new Error('Función no disponible: ' + nombre));
    return Promise.resolve().then(function () { return a[nombre].apply(null, args); });
  }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function fmt(n) { return '$' + Math.round(n || 0).toLocaleString('es-CO'); }
  function aviso(msg, ok) { if (typeof global.mostrarToast === 'function') global.mostrarToast(msg, ok ? 'exito' : 'error'); }

  var CARD = 'background:#fff;border:1px solid var(--line);border-radius:14px;padding:14px 16px;margin-bottom:16px;';
  var TIT = 'font-size:12px;font-weight:800;color:var(--muted);letter-spacing:.8px;margin-bottom:4px;';
  var SUB = 'font-size:12px;color:#888;margin-bottom:10px;line-height:1.5;';
  function fila(a, b, o) {
    o = o || {};
    return '<div style="display:flex;justify-content:space-between;gap:12px;padding:6px 0;' + (o.linea ? 'border-top:1px solid var(--line);margin-top:4px;padding-top:10px;' : '') + '">' +
      '<span style="color:' + (o.fuerte ? 'var(--text)' : '#666') + ';font-size:13px;' + (o.fuerte ? 'font-weight:800;' : '') + '">' + a + '</span>' +
      '<span style="font-size:' + (o.fuerte ? '16' : '13') + 'px;font-weight:' + (o.fuerte ? '800' : '600') + ';color:' + (o.color || 'var(--text)') + ';text-align:right;">' + b + '</span></div>';
  }
  function nota(t) { return '<div style="font-size:12px;color:#7a5a00;background:#fff8e1;border-radius:8px;padding:8px 10px;margin-top:8px;line-height:1.5;">' + t + '</div>'; }

  function renderizar(res) {
    var el = global.document.getElementById('cf-analisis');
    if (!el) return;
    ultimo = res;
    var d = res.detalle, r = res.resultados || {}, g = res.reglas || {};
    if (!d) { el.innerHTML = ''; return; }
    var pg = d.pagadas, ab = d.abonadas, sp = d.separadas, lb = d.libres;
    var hoy = d.empresa_hoy, res_hoy = hoy - d.gastos;
    var html = '';

    // 1. Pagadas
    html += '<div style="' + CARD + '"><div style="' + TIT + '">✅ BOLETAS PAGADAS (CANCELADAS COMPLETAS)</div>' +
      '<div style="' + SUB + '">Boletas que ya pagaron los ' + fmt(d.precio) + ' completos.</div>' +
      fila('Cantidad de boletas pagadas', '<b>' + pg.cantidad + '</b>') +
      fila('Valor pagado por los clientes', fmt(pg.valor)) +
      fila('Para los vendedores (su comisión)', fmt(pg.vendedores), { color: '#a16207' }) +
      fila('Para la empresa', fmt(pg.empresa), { linea: true, fuerte: true, color: '#15803d' }) +
      '</div>';

    // 2. Abonadas
    html += '<div style="' + CARD + '"><div style="' + TIT + '">🟡 BOLETAS CON ABONO (AÚN NO COMPLETAS)</div>' +
      '<div style="' + SUB + '">Boletas que ya abonaron pero todavía deben un saldo.</div>' +
      fila('Cantidad de boletas con abono', '<b>' + ab.cantidad + '</b>') +
      fila('Abonos recibidos hasta hoy', fmt(ab.valor_abonado)) +
      fila('De esos abonos, para la empresa', fmt(ab.empresa_abonado), { color: '#15803d' }) +
      fila('De esos abonos, para los vendedores', fmt(ab.vendedores_abonado), { color: '#a16207' }) +
      fila('Falta que paguen los clientes (saldo)', fmt(ab.falta_por_pagar), { linea: true, fuerte: true, color: '#e65100' }) +
      nota('Si todos estos abonos terminan de pagar, a la empresa le corresponden <b>' + fmt(ab.empresa_falta) + '</b> más (en total ' + fmt(ab.empresa_abonado + ab.empresa_falta) + ' por estas ' + ab.cantidad + ' boletas).') +
      '</div>';

    // 3. Separadas y libres
    html += '<div style="' + CARD + '"><div style="' + TIT + '">🔵 SEPARADAS Y LIBRES</div>' +
      fila('Separadas sin abono', '<b>' + sp.cantidad + '</b> boletas · ' + fmt(sp.valor) + ' por cobrar') +
      fila('Si pagan, para la empresa', fmt(sp.empresa), { color: '#15803d' }) +
      fila('Boletas libres (sin vender)', '<b>' + lb.cantidad + '</b>') +
      '</div>';

    // 4. Resultado y escenarios
    var rc = res_hoy >= 0 ? '#15803d' : '#dc2626';
    var porcobrar = '';
    if (r.liquidado || r.porCobrar) porcobrar = '<div style="font-size:12px;color:#888;margin-top:6px;">De lo que ya le corresponde a la empresa: vendedores ya liquidaron <b>' + fmt(r.liquidado) + '</b> y falta por cobrarles <b>' + fmt(r.porCobrar) + '</b>.</div>';
    html += '<div style="' + CARD + '"><div style="' + TIT + '">📊 RESULTADO DEL PROYECTO (solo este proyecto, sin bases)</div>' +
      '<div style="' + SUB + '">Lo que le corresponde a la empresa menos los gastos del proyecto (incluye 4x1000).</div>' +
      fila('Le corresponde a la empresa hoy', fmt(hoy), { color: '#15803d' }) +
      fila('(−) Gastos del proyecto', '−' + fmt(d.gastos), { color: '#dc2626' }) +
      fila(res_hoy >= 0 ? 'Resultado hoy: ganancia' : 'Resultado hoy: pérdida por ahora', fmt(res_hoy), { linea: true, fuerte: true, color: rc }) +
      porcobrar +
      '<div style="font-size:12px;font-weight:800;color:var(--muted);letter-spacing:.8px;margin:16px 0 4px;">¿QUÉ PASARÍA SI…?</div>' +
      escenario('Todos los abonos terminan de pagar', d.empresa_si_abonos_pagan, d.gastos) +
      escenario('…y además pagan las separadas', d.empresa_si_separadas_pagan, d.gastos) +
      escenario('…y se venden y pagan todas las libres (a ' + fmt(d.empresa_por_boleta) + ' promedio para la empresa por boleta)', d.empresa_si_todo, d.gastos) +
      '</div>';

    html += reglas(g);
    el.innerHTML = html;
    // el botón viejo de eliminar sobra: ahora se elimina desde Editar proyecto (lápiz) → Zona de peligro
    var viejo = global.document.querySelector && global.document.querySelector('button.btn-cf-danger[onclick*="confirmarEliminarProyectoCF"]');
    if (viejo && viejo.style) viejo.style.display = 'none';
  }

  function escenario(texto, empresa, gastos) {
    var res = empresa - gastos;
    return fila(texto + '<div style="font-size:11px;color:#888;">Empresa recibiría ' + fmt(empresa) + ' − gastos ' + fmt(gastos) + '</div>',
      (res >= 0 ? 'Ganancia ' : 'Pérdida ') + fmt(res), { color: res >= 0 ? '#15803d' : '#dc2626' });
  }

  // ───────── Reglas de comisión (editables) ─────────
  var BTN = 'background:#fff;border:1px solid var(--line);border-radius:8px;padding:3px 9px;font-size:12px;cursor:pointer;margin-left:6px;';
  function reglas(g) {
    var h = '<div style="' + CARD + '"><div style="' + TIT + '">REGLAS DE COMISIÓN</div><div style="' + SUB + '">Con estas reglas se calcula lo que le corresponde a la empresa.</div>' +
      fila('General (todos los vendedores)', (g.porcentajeEmpresa || 70) + '% empresa · ' + (g.porcentajeVendedor || 30) + '% vendedor' +
        '<button style="' + BTN + '" onclick="EliteControlFinanciero.editarGeneral()">Cambiar</button>');
    (g.especiales || []).forEach(function (e) {
      h += fila(esc(e.nombre) + ' <span style="color:#aaa;font-size:11px;">(regla especial)</span>', esc(e.texto) +
        '<button style="' + BTN + '" onclick="EliteControlFinanciero.editarEspecial(\'' + esc(e.cedula) + '\')">Cambiar</button>' +
        '<button style="' + BTN + 'color:#dc2626;" onclick="EliteControlFinanciero.quitarEspecial(\'' + esc(e.cedula) + '\')">Quitar</button>');
    });
    h += '<div style="margin-top:8px;"><button style="' + BTN + 'margin-left:0;" onclick="EliteControlFinanciero.editarEspecial(\'\')">+ Regla especial para un vendedor</button></div></div>';
    return h;
  }

  // Ventana sencilla con campos (sin depender de bootstrap)
  function ventana(titulo, cuerpo, textoBoton, colorBoton, alAceptar, validarEnVivo, alExito) {
    var doc = global.document, fondo = doc.createElement('div');
    fondo.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:20000;display:flex;align-items:center;justify-content:center;padding:16px;';
    fondo.innerHTML = '<div style="background:#fff;border-radius:16px;max-width:440px;width:100%;padding:22px;max-height:90vh;overflow:auto;">' +
      '<h3 style="margin:0 0 12px;font-weight:800;font-size:18px;">' + titulo + '</h3><div>' + cuerpo + '</div>' +
      '<div id="cfv-error" style="color:#dc2626;font-size:13px;margin-top:8px;min-height:18px;"></div>' +
      '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:12px;">' +
      '<button id="cfv-no" style="background:#f1f3f5;border:0;border-radius:10px;padding:9px 16px;font-weight:700;cursor:pointer;">Cancelar</button>' +
      '<button id="cfv-si" style="background:' + colorBoton + ';color:#fff;border:0;border-radius:10px;padding:9px 16px;font-weight:700;cursor:pointer;">' + textoBoton + '</button></div></div>';
    doc.body.appendChild(fondo);
    var si = fondo.querySelector('#cfv-si'), no = fondo.querySelector('#cfv-no'), err = fondo.querySelector('#cfv-error');
    function cerrar() { if (fondo.parentNode) fondo.parentNode.removeChild(fondo); }
    function revisar() { if (validarEnVivo) { var ok = validarEnVivo(fondo); si.disabled = !ok; si.style.opacity = ok ? '1' : '.45'; si.style.cursor = ok ? 'pointer' : 'not-allowed'; } }
    fondo.addEventListener('input', revisar); revisar();
    no.onclick = cerrar;
    si.onclick = function () {
      if (si.disabled) return;
      si.disabled = true; si.textContent = 'Un momento…'; err.textContent = '';
      alAceptar(fondo).then(function (r) {
        if (r && r.exito) { cerrar(); aviso(r.msg || 'Listo', true); if (alExito) alExito(r); else recargar(); }
        else { err.textContent = (r && r.msg) || 'No se pudo completar.'; si.textContent = textoBoton; revisar(); }
      }).catch(function (e) { err.textContent = (e && e.message) || 'Error.'; si.textContent = textoBoton; revisar(); });
    };
    return fondo;
  }
  var INP = 'width:100%;padding:9px 11px;border:1px solid var(--line);border-radius:10px;font-size:15px;margin-top:4px;box-sizing:border-box;';
  function recargar() { if (typeof global.cargarDatosCF === 'function' && global.cfProyectoActual) global.cargarDatosCF(global.cfProyectoActual); }
  function idProyecto() {
    return api('obtenerProyectosAdmin').then(function (f) {
      var p = (f || []).filter(function (x) { return x.nombre === global.cfProyectoActual; })[0];
      if (!p) throw new Error('No encontré el proyecto en pantalla.');
      return p;
    });
  }

  function editarGeneral() {
    idProyecto().then(function (p) {
      var actual = Math.round((p.comision_empresa || 0.7) * 100);
      ventana('Comisión general de «' + esc(p.nombre) + '»',
        '<label style="font-size:13px;color:#555;">Porcentaje que se queda el <b>vendedor</b> por boleta pagada (%)</label>' +
        '<input id="cfv-pct" type="number" min="0" max="100" step="1" value="' + (100 - actual) + '" style="' + INP + '">' +
        '<div style="font-size:12px;color:#888;margin-top:6px;">El resto es para la empresa. Ejemplo: 30 → 70% empresa · 30% vendedor. Los vendedores con regla especial no cambian.</div>',
        'Guardar', '#16a34a', function (f) {
          var v = parseFloat(f.querySelector('#cfv-pct').value);
          if (isNaN(v) || v < 0 || v > 100) return Promise.resolve({ exito: false, msg: 'Escribe un número entre 0 y 100.' });
          return api('guardarComisionGeneral', p.id, Math.round((100 - v)) / 100);
        });
    }).catch(function (e) { aviso(e.message, false); });
  }

  function editarEspecial(cedula) {
    var g = (ultimo && ultimo.reglas && ultimo.reglas.especiales) || [], e = g.filter(function (x) { return x.cedula === cedula; })[0];
    var fijo = !e || /\$/.test(e.texto || '');
    ventana(cedula ? 'Regla de ' + esc(e ? e.nombre : cedula) : 'Regla especial para un vendedor',
      (cedula ? '' : '<label style="font-size:13px;color:#555;">Cédula del vendedor</label><input id="cfv-ced" inputmode="numeric" style="' + INP + '">') +
      '<label style="font-size:13px;color:#555;display:block;margin-top:10px;">Tipo de regla</label>' +
      '<select id="cfv-tipo" style="' + INP + '"><option value="fijo"' + (fijo ? ' selected' : '') + '>Se queda con un valor fijo por boleta</option>' +
      '<option value="porcentaje"' + (fijo ? '' : ' selected') + '>Se queda con un porcentaje</option></select>' +
      '<label style="font-size:13px;color:#555;display:block;margin-top:10px;" id="cfv-lbl">Valor</label>' +
      '<input id="cfv-val" type="number" min="0" step="1" style="' + INP + '">' +
      '<div style="font-size:12px;color:#888;margin-top:6px;" id="cfv-ayuda"></div>',
      'Guardar', '#16a34a', function (f) {
        var ced = cedula || f.querySelector('#cfv-ced').value.trim(), tipo = f.querySelector('#cfv-tipo').value, v = parseFloat(f.querySelector('#cfv-val').value);
        if (!ced) return Promise.resolve({ exito: false, msg: 'Escribe la cédula del vendedor.' });
        if (isNaN(v) || v < 0) return Promise.resolve({ exito: false, msg: 'Escribe un valor válido.' });
        if (tipo === 'porcentaje') { if (v > 100) return Promise.resolve({ exito: false, msg: 'El porcentaje va de 0 a 100.' }); v = (100 - v) / 100; }   // lo que escribe es la parte del VENDEDOR
        return api('guardarTarifaEspecial', ced, tipo, v);
      });
    var f = global.document.getElementById('cfv-tipo').parentNode;
    function ajustar() {
      var t = f.querySelector('#cfv-tipo').value;
      f.querySelector('#cfv-lbl').textContent = t === 'fijo' ? 'Pesos que se queda el vendedor por boleta' : 'Porcentaje que se queda el vendedor (%)';
      f.querySelector('#cfv-ayuda').textContent = t === 'fijo' ? 'Ejemplo: 30000 → el vendedor se queda con $30.000 por boleta y el resto es de la empresa.' : 'Ejemplo: 30 → 30% vendedor y 70% empresa.';
    }
    f.querySelector('#cfv-tipo').onchange = ajustar; ajustar();
  }

  function quitarEspecial(cedula) {
    if (typeof global.pedirConfirmacion !== 'function') return;
    global.pedirConfirmacion('¿Quitar regla especial?', 'Ese vendedor pasará a tener la comisión general del proyecto.', function () {
      api('quitarTarifaEspecial', cedula).then(function (r) { aviso(r.msg || (r.exito ? 'Listo' : 'Error'), r.exito); recargar(); }).catch(function (e) { aviso(e.message, false); });
    }, '#dc2626');
  }

  // ───────── Eliminar proyecto (hay que escribir la confirmación) ─────────
  function eliminarProyecto(p, despues) {
    var palabra = 'ELIMINAR ' + String(p.id).toUpperCase();
    ventana('⚠️ Eliminar proyecto',
      '<div style="font-size:14px;line-height:1.55;color:#333;">Vas a eliminar <b>' + esc(p.nombre) + '</b> con <b>todas sus boletas, abonos, comprobantes, gastos y liquidaciones</b>. <b>No se puede deshacer.</b></div>' +
      '<div style="font-size:13px;color:#666;margin-top:8px;">Si solo quieres cerrarlo, mejor marca otro proyecto como actual: este queda archivado (solo lectura) y no se borra nada.</div>' +
      '<label style="font-size:13px;color:#555;display:block;margin-top:12px;">Para confirmar escribe: <b style="user-select:all;">' + esc(palabra) + '</b></label>' +
      '<input id="cfv-conf" autocomplete="off" autocapitalize="characters" style="' + INP + '" placeholder="' + esc(palabra) + '">',
      'Eliminar para siempre', '#dc2626',
      function (f) { return api('eliminarProyecto', p.id, f.querySelector('#cfv-conf').value); },
      function (f) { return f.querySelector('#cfv-conf').value.trim().toUpperCase() === palabra; },
      function () { if (despues) despues(); else global.location.reload(); });
  }

  global.renderizarAnalisisCF = renderizar;
    global.EliteControlFinanciero = { eliminarProyecto: eliminarProyecto, editarGeneral: editarGeneral, editarEspecial: editarEspecial, quitarEspecial: quitarEspecial, _fmt: fmt };
})(typeof window !== 'undefined' ? window : this);
