/* PAGOS · etapa 1.
 * Cliente avisa un pago → «Pendiente de confirmación» → quien tenga el permiso «Puede ver y aprobar pagos» (siempre el admin) lo aprueba
 * mirando la transferencia que llegó al banco (o a mano) → en la boleta del vendedor aparece el chulo ✓ y, al tocarlo, se abre el cuadro de la
 * boleta con el abono ya escrito (valor y «Bancolombia»); el vendedor solo guarda y copia el mensaje.
 * El servidor revisa todo otra vez (permisos, valor de la transferencia, que no se use dos veces). */
(function (global) {
  'use strict';
  var doc = global.document, puede = false;
  function api(nombre) {
    var a = global.EliteGS && global.EliteGS.api, args = Array.prototype.slice.call(arguments, 1);
    if (!a || typeof a[nombre] !== 'function') return Promise.reject(new Error('Función no disponible: ' + nombre));
    return Promise.resolve().then(function () { return a[nombre].apply(null, args); });
  }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function el(id) { return doc.getElementById(id); }
  function proyecto() { return global.proyectoActual || ''; }
  function pesos(v) { return v == null ? '—' : '$' + Number(v).toLocaleString('es-CO'); }
  function fecha(iso) { try { return new Date(iso).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
  function alerta(t, ok) { if (typeof global.mostrarAlerta === 'function') global.mostrarAlerta(t, !!ok); else global.alert(t); }

  /* ── Chips en las boletas del vendedor ── */
  var mapa = {}, ultimaCarga = 0;
  function cargarMapa() {
    if (!proyecto() || !global.EliteGS) return;
    ultimaCarga = Date.now();
    api('pagosDeMisBoletas', proyecto()).then(function (r) {
      var m = {};
      if (r && r.exito) (r.pagos || []).forEach(function (g) { (g.numeros || []).forEach(function (n) { if (!(g.estado === 'aprobado' && g.aplicado)) m[n] = g; }); });
      mapa = m; decorar();
      var pend = (r && r.exito ? r.pagos : []).filter(function (g) { return g.estado === 'pendiente'; }).length;
      var gl = el('pagosGlobo'); if (gl) { gl.textContent = pend; gl.style.display = pend > 0 && puede ? 'inline-flex' : 'none'; }
    }).catch(function () {});
  }
  function decorar() {
    var ns = Object.keys(mapa); if (!ns.length) { quitarViejos({}); return; }
    ns.forEach(function (n) {
      var c = doc.querySelector('.card-num[data-num="' + n + '"]'); if (!c) return;
      var g = mapa[n], ap = g.estado === 'aprobado', ya = c.querySelector('.chip-pago');
      if (ya && ya.getAttribute('data-e') === g.estado) return;
      if (ya) ya.parentNode.removeChild(ya);
      var ch = doc.createElement('div'); ch.className = 'chip-pago'; ch.setAttribute('data-e', g.estado);
      ch.textContent = ap ? '✓ PAGO APROBADO' : '⏳ PENDIENTE';
      ch.style.cssText = 'margin-top:3px;font-size:9px;font-weight:900;letter-spacing:.3px;padding:2px 6px;border-radius:6px;white-space:nowrap;' + (ap ? 'background:#16a34a;color:#fff;' : 'background:#fff3cd;color:#8a6d00;');
      ch.addEventListener('click', function () { if (ap) global._pagoPrefill = { num: n, valor: g.porBoleta || g.valor, ts: Date.now() }; }, true);
      c.appendChild(ch);
    });
    quitarViejos(mapa);
  }
  function quitarViejos(m) {
    var cs = doc.querySelectorAll('.chip-pago');
    for (var i = 0; i < cs.length; i++) { var c = cs[i].closest('.card-num'); if (!c || !m[c.getAttribute('data-num')]) cs[i].parentNode.removeChild(cs[i]); }
  }
  // Al abrir el cuadro de la boleta tocando el chulo: escribe el abono (valor + Bancolombia) en el primer espacio libre.
  function prefill() {
    var p = global._pagoPrefill; if (!p) return;
    if (Date.now() - p.ts > 8000) { global._pagoPrefill = null; return; }
    var form = el('formEdit'), num = el('editNum');
    if (!form || !num || form.style.display === 'none' || String(num.textContent) !== String(p.num)) return;
    for (var k = 1; k <= 4; k++) {
      var inp = el('editAbono' + k);
      if (inp && !inp.readOnly && !inp.value) {
        inp.value = String(p.valor || ''); inp.dispatchEvent(new global.Event('input', { bubbles: true }));
        var me = el('metodo' + k); if (me) { me.disabled = false; me.value = 'Bancolombia'; me.dispatchEvent(new global.Event('change', { bubbles: true })); }
        break;
      }
    }
    global._pagoPrefill = null;
  }
  global.setInterval(function () {
    prefill();
    var p = el('pantallaApp'), v = !!p && global.getComputedStyle(p).display !== 'none';
    if (v) { if (Date.now() - ultimaCarga > 10000) cargarMapa(); else decorar(); }
  }, 1500);

  /* ── Pantalla de Pagos ── */
  function cerrar() { var m = el('modalPagos'); if (m && m.parentNode) m.parentNode.removeChild(m); cargarMapa(); }
  var estadoSel = 'pendiente';
  var cajaCss = 'background:var(--card,#fff);border:1px solid var(--line,#eceef2);border-radius:14px;box-shadow:var(--sombra-sm,none);padding:12px 14px;margin-bottom:10px;';
  var btnCss = 'padding:9px 14px;border:0;border-radius:12px;font-weight:800;cursor:pointer;font-size:13px;';
  function copiarBtn(t) { var d = String(t || '').replace(/\D/g, ''); return d ? ' <button type="button" class="pg_copiar" data-t="' + esc(d) + '" style="margin-left:4px;padding:1px 8px;border:1px solid var(--line,#eceef2);border-radius:8px;background:var(--card,#fff);font-size:11px;font-weight:700;cursor:pointer;">📋 Copiar</button>' : ''; }

  function tarjeta(g) {
    var ns = (g.numeros || []).join(', ');
    var h = '<div style="' + cajaCss + '"><div style="display:flex;justify-content:space-between;gap:8px;"><div style="font-weight:900;font-size:15px;">Boleta' + ((g.numeros || []).length > 1 ? 's ' : ' ') + esc(ns) + '</div><div style="font-weight:900;font-size:15px;">' + pesos(g.valor) + '</div></div>' +
      '<div style="font-size:13px;margin-top:4px;line-height:1.5;">Cliente: <b>' + esc(g.cliente) + '</b>' + (g.telefono ? '<br>Celular: ' + esc(g.telefono) + copiarBtn(g.telefono) : '') +
      '<br>Vendedor: <b>' + esc(g.vendedor || '—') + '</b>' + (g.vendedorTel ? ' · ' + esc(g.vendedorTel) + copiarBtn(g.vendedorTel) : '') +
      '<br><span style="color:var(--muted,#8a909b);font-size:12px;">Avisado ' + esc(fecha(g.creado)) + (g.origen === 'conversa' ? ' · por Conversa' : '') + '</span></div>';
    if (g.comprobante) h += '<div style="margin-top:6px;"><a href="' + esc(g.comprobante) + '" target="_blank" rel="noopener" style="font-weight:700;">🧾 Ver comprobante</a></div>';
    if (g.estado === 'pendiente') {
      (g.candidatas || []).forEach(function (t) {
        h += '<div style="margin-top:8px;padding:8px 10px;border-radius:12px;background:#ecfdf3;border:1px solid #b7ebc9;font-size:13px;">🏦 Llegó <b>' + pesos(t.valor) + '</b> de <b>' + esc(t.pagador) + '</b> · ' + esc(fecha(t.fecha)) +
          '<br><button class="pg_ok" data-id="' + g.id + '" data-t="' + t.id + '" style="' + btnCss + 'margin-top:6px;background:#16a34a;color:#fff;">✓ Aprobar con esta transferencia</button></div>';
      });
      if (!(g.candidatas || []).length) h += '<div style="margin-top:8px;font-size:12px;color:var(--muted,#8a909b);">Aún no hay una transferencia del banco con ese valor.</div>';
      h += '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;"><button class="pg_ok" data-id="' + g.id + '" data-t="" style="' + btnCss + 'background:var(--card,#fff);border:1px solid var(--line,#eceef2);">Aprobar a mano</button>' +
        '<button class="pg_no" data-id="' + g.id + '" style="' + btnCss + 'background:#fff5f5;border:1px solid #ffd9d9;color:#d33;">✕ Rechazar</button></div>';
    } else {
      h += '<div style="margin-top:8px;font-size:12px;font-weight:700;color:' + (g.estado === 'aprobado' ? '#16a34a' : '#d33') + ';">' + (g.estado === 'aprobado' ? '✓ Aprobado' : '✕ Rechazado') + ' por ' + esc(g.resueltoPor || '—') + ' · ' + esc(fecha(g.resueltoEn)) +
        (g.estado === 'aprobado' ? (g.sinTransferencia ? ' · a mano (sin transferencia)' : g.transferencia ? ' · transferencia de ' + esc(g.transferencia.pagador) : '') : '') + (g.nota ? '<br>Nota: ' + esc(g.nota) : '') + '</div>';
    }
    return h + '</div>';
  }
  function tarjetaMia(g) {
    var ap = g.estado === 'aprobado';
    return '<div style="' + cajaCss + '"><div style="display:flex;justify-content:space-between;"><b>Boleta' + ((g.numeros || []).length > 1 ? 's ' : ' ') + esc((g.numeros || []).join(', ')) + '</b><b>' + pesos(g.valor) + '</b></div>' +
      '<div style="margin-top:6px;font-weight:800;color:' + (ap ? '#16a34a' : '#8a6d00') + ';">' + (ap ? (g.aplicado ? '✓ Pago aprobado y ya aplicado' : '✓ Pago aprobado — toca el chulo en la boleta para aplicarlo') : '⏳ Pendiente de confirmación') + '</div></div>';
  }

  function abrir() {
    cerrar();
    var m = doc.createElement('div'); m.id = 'modalPagos';
    m.style.cssText = 'position:fixed;inset:0;background:var(--bg,#f4f5f7);color:var(--text,#1d2129);z-index:20000;display:flex;flex-direction:column;';
    var tab = 'flex:1;padding:9px 6px;border-radius:12px;font-weight:800;font-size:13px;cursor:pointer;border:1px solid var(--line,#eceef2);';
    m.innerHTML = '<div style="background:var(--card,#fff);border-bottom:1px solid var(--line,#eceef2);padding:12px 14px;display:flex;align-items:center;gap:10px;">' +
      '<span id="pg_volver" class="material-icons" style="cursor:pointer;font-size:26px;">arrow_back</span><div style="font-weight:900;font-size:17px;flex:1;">💳 Pagos</div>' +
      '<button id="pg_nuevo" style="' + btnCss + 'background:var(--acc,#d4af37);color:var(--on-acc,#1a1a1a);">＋ Avisar pago</button></div>' +
      (puede ? '<div style="display:flex;gap:8px;padding:10px 14px 0;"><button id="pg_t_pendiente" style="' + tab + '">Pendientes</button><button id="pg_t_aprobado" style="' + tab + '">Aprobados</button><button id="pg_t_rechazado" style="' + tab + '">Rechazados</button></div>' : '') +
      '<div id="pg_lista" style="flex:1;overflow:auto;padding:12px 14px 30px;max-width:640px;width:100%;margin:0 auto;"></div>';
    doc.body.appendChild(m);
    el('pg_volver').onclick = cerrar;
    el('pg_nuevo').onclick = nuevo;
    m.addEventListener('click', function (e) {
      var t = e.target; if (!t || !t.closest) return;
      var c = t.closest('.pg_copiar'); if (c) { var v = c.getAttribute('data-t'); (global.navigator.clipboard ? global.navigator.clipboard.writeText(v) : Promise.reject()).then(function () { c.textContent = '✓ Copiado'; global.setTimeout(function () { c.textContent = '📋 Copiar'; }, 1500); }).catch(function () {}); return; }
      var ok = t.closest('.pg_ok'); if (ok) { resolver(+ok.getAttribute('data-id'), 'aprobar', ok.getAttribute('data-t') ? +ok.getAttribute('data-t') : null); return; }
      var no = t.closest('.pg_no'); if (no) { resolver(+no.getAttribute('data-id'), 'rechazar', null); }
    });
    ['pendiente', 'aprobado', 'rechazado'].forEach(function (k) { var b = el('pg_t_' + k); if (b) b.onclick = function () { estadoSel = k; cargar(); }; });
    cargar();
  }
  function cargar() {
    var l = el('pg_lista'); if (!l) return; l.innerHTML = '<div style="text-align:center;color:var(--muted,#8a909b);padding:30px;">Cargando…</div>';
    ['pendiente', 'aprobado', 'rechazado'].forEach(function (k) { var b = el('pg_t_' + k); if (!b) return; var on = k === estadoSel; b.style.background = on ? 'var(--acc,#d4af37)' : 'var(--card,#fff)'; b.style.color = on ? 'var(--on-acc,#1a1a1a)' : 'inherit'; });
    var p = puede ? api('listarPagos', proyecto(), estadoSel, 100) : api('pagosDeMisBoletas', proyecto());
    p.then(function (r) {
      if (!r || !r.exito) { l.innerHTML = '<div style="padding:20px;color:#d33;">' + esc((r && r.msg) || 'No se pudo cargar.') + '</div>'; return; }
      var arr = r.pagos || [];
      if (!arr.length) { l.innerHTML = '<div style="text-align:center;color:var(--muted,#8a909b);padding:40px 10px;">' + (puede ? 'No hay pagos ' + (estadoSel === 'pendiente' ? 'pendientes.' : estadoSel === 'aprobado' ? 'aprobados.' : 'rechazados.') : 'No tienes pagos en proceso.') + '</div>'; return; }
      l.innerHTML = arr.map(puede ? tarjeta : tarjetaMia).join('');
    }).catch(function (e) { l.innerHTML = '<div style="padding:20px;color:#d33;">' + esc(e.message || 'Error') + '</div>'; });
  }
  function resolver(id, accion, tId) {
    var nota = null;
    if (accion === 'rechazar') { nota = global.prompt('Motivo del rechazo (opcional):'); if (nota === null) return; }
    else if (!tId && !global.confirm('Vas a aprobar SIN una transferencia del banco que lo respalde. ¿Confirmas que ya verificaste que el dinero llegó?')) return;
    api('resolverPago', id, accion, tId, nota).then(function (r) {
      if (!r || !r.exito) { alerta((r && r.msg) || 'No se pudo.', false); return; }
      cargar(); cargarMapa();
    }).catch(function (e) { alerta(e.message || 'Error', false); });
  }
  function nuevo() {
    var n = global.prompt('Número(s) de boleta del pago (separados por coma):'); if (!n) return;
    var nums = n.split(/[\s,;]+/).map(function (x) { return parseInt(x, 10); }).filter(function (x) { return !isNaN(x); });
    if (!nums.length) { alerta('Escribe al menos un número de boleta.', false); return; }
    var v = global.prompt('Valor total que dice el cliente que pagó (solo números):'); if (v === null) return;
    var valor = parseInt(String(v).replace(/\D/g, ''), 10); if (isNaN(valor) || valor <= 0) { alerta('Escribe un valor válido.', false); return; }
    var c = global.prompt('Enlace del comprobante (opcional):') || '';
    api('crearPago', proyecto(), nums, valor, c).then(function (r) {
      if (!r || !r.exito) { alerta((r && r.msg) || 'No se pudo.', false); return; }
      alerta('Pago avisado: quedó pendiente de confirmación.', true); cargar(); cargarMapa();
    }).catch(function (e) { alerta(e.message || 'Error', false); });
  }

  function sesion(res) { puede = !!(res && res.puedeVerPagos); cargarMapa(); }
  global.ElitePagos = { abrir: abrir, sesion: sesion };
})(typeof window !== 'undefined' ? window : this);
