/* Capa de compatibilidad: imita google.script.run de Apps Script sobre Supabase.
 * Así Index.html se porta sin reescribirlo: sigue llamando google.script.run.withSuccessHandler(...).registrarVentaMasiva(...)
 * y aquí cada nombre se traduce a la función SQL (RPC) equivalente. La identidad la da la sesión de Supabase Auth: los parámetros
 * de cédula/llave que enviaba la pantalla se ignoran (el servidor ya sabe quién eres).
 *
 * Uso en el navegador (ver scripts/construir_web.py):   EliteGS.instalar(supabase.createClient(URL, ANON_KEY), { urlFunciones })
 * Uso en pruebas: EliteGS.crearApi(clienteFalso, opciones)  → devuelve el objeto de funciones.
 */
(function (global) {
  'use strict';

  var dinero = function (v) { return parseInt(String(v == null ? '' : v).replace(/\./g, '').replace(/\D/g, ''), 10) || 0; };
  var ced = function (v) { return String(v == null ? '' : v).split('~')[0].trim(); };          // "123~llave" → "123"
  var nums = function (v) {                                                                    // "1, 0002\n3" o [1,"0002"] → [1,2,3]
    var a = Array.isArray(v) ? v : String(v == null ? '' : v).split(/[^0-9]+/);
    return a.map(function (x) { return parseInt(String(x).replace(/\D/g, ''), 10); }).filter(function (n) { return !isNaN(n); });
  };
  var cuatro = function (a) { a = a || []; return [dinero(a[0]), dinero(a[1]), dinero(a[2]), dinero(a[3])]; };
  var textos4 = function (a) { a = a || []; return [a[0] || '', a[1] || '', a[2] || '', a[3] || '']; };

  function sha256(texto) {
    if (typeof global.crypto === 'undefined' || !global.crypto.subtle) return Promise.reject(new Error('Este navegador no permite calcular la clave de forma segura.'));
    return global.crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)).then(function (b) {
      return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
    });
  }
  var yaNoAplica = function (que) { return Promise.resolve({ exito: false, msg: que + ' ya no aplica: la plataforma ahora funciona sobre Supabase y cada vendedor entra con su propio usuario.' }); };

  function crearApi(client, opc) {
    opc = opc || {};
    var hash = opc.sha256 || sha256;

    function rpc(nombre, params) {
      return client.rpc(nombre, params || {}).then(function (r) {
        if (r.error) throw new Error(r.error.message || String(r.error));
        return r.data;
      });
    }

    function sesion() { return rpc('mi_sesion'); }

    // Equivale a _datosIniciales de Code.gs. (El resumen global del admin y las Dinámicas Diarias aún no están portados.)
    function datosIniciales(s, proyectoId) {
      var lista = s.proyectos || [];
      if (!lista.length) { s.sinProyectos = true; return Promise.resolve(s); }
      var p = lista.filter(function (x) { return x.id === String(proyectoId || '').toLowerCase(); })[0] || lista[0];
      s.proyectoId = p.id;
      s.url = opc.urlApp || '';          // la pantalla usa res.url como base de los enlaces y códigos QR
      s.tieneAccesoDD = false;
      if (!s.isAdmin && p.cerrado) { s.cerrado = true; return Promise.resolve(s); }
      var dd = rpc('acceso_dd', { p_proyecto: p.id }).then(function (a) { s.tieneAccesoDD = !!(a && a.tieneAccesoDD); });
      if (s.isAdmin) return dd.then(function () { return rpc('resumen_global', { p_proyecto: p.id }); }).then(function (g) { s.resumenGlobal = g; return s; });
      return dd.then(function () { return rpc('datos_boletas', { p_proyecto: p.id }); }).then(function (b) { s.boletas = b; return s; });
    }

    function conMensajeTraslado(r) {
      if (r && r.exito) {
        r.mensaje = 'Se trasladaron ' + r.trasladados.length + ' boleta(s) correctamente.' +
          (r.rechazadas.length ? ' ' + r.rechazadas.length + ' boleta(s) con cliente registrado no se trasladaron.' : '');
      }
      return r;
    }

    var api = {
      // ── sesión ──
      loginYIniciar: function (cedula, clave, proyectoId) {
        return fetch(opc.urlFunciones + '/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'apikey': opc.anonKey || '', 'Authorization': 'Bearer ' + (opc.anonKey || '') },
          body: JSON.stringify({ cedula: ced(cedula).replace(/\D/g, ''), clave: String(clave) })
        }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (x) {
          if (!x.ok || !x.j.session) return { valido: false, msg: (x.j && x.j.msg) || 'Cédula o clave incorrecta.' };
          return client.auth.setSession(x.j.session).then(function (r) {
            if (r.error) return { valido: false, msg: r.error.message };
            return sesion().then(function (s) { return datosIniciales(s, proyectoId); }).then(function (s) {
              s.llave = 'supabase';   // la pantalla exige una "llave" guardada; la sesión real la maneja supabase-js
              return s;
            });
          });
        });
      },
      iniciarSesionApp: function (cedula, proyectoId) {
        return client.auth.getSession().then(function (r) {
          if (!r.data || !r.data.session) return { valido: false };
          return sesion().then(function (s) { return s.valido ? datosIniciales(s, proyectoId) : s; });
        });
      },
      verificarSesion: function () { return sesion(); },
      cerrarSesion: function () { return client.auth.signOut(); },
      obtenerMisProyectos: function () { return sesion().then(function (s) { return s.proyectos || []; }); },

      // ── lectura ──
      obtenerDatos: function (proyectoId, vendedor, isAdminCliente, modo) {
        if (modo === 'publico') return rpc('catalogo_publico_json', { p_proyecto: proyectoId });
        return rpc('datos_boletas', { p_proyecto: proyectoId });
      },
      obtenerDetalleCompleto: function (proyectoId, numero) { return rpc('detalle_boleta', { p_proyecto: proyectoId, p_numero: parseInt(numero, 10) }); },
      obtenerMisClientes: function (proyectoId, vendedorId) { return rpc('mis_clientes', { p_proyecto: proyectoId, p_vendedor: ced(vendedorId) }); },
      obtenerConteoAsignacion: function (proyectoId) { return rpc('conteo_asignacion', { p_proyecto: proyectoId }); },
      obtenerListaVendedoresAdmin: function (proyectoId) { return rpc('lista_vendedores', { p_proyecto: proyectoId }); },
      obtenerEstadoModoGlobal: function (proyectoId) {
        return sesion().then(function (s) {
          var p = (s.proyectos || []).filter(function (x) { return x.id === proyectoId; })[0];
          return !!(p && p.modoGlobal);   // la pantalla espera true/false (un objeto siempre contaba como «activado»)
        });
      },

      obtenerEstadoEnVivo: function (proyectoId) { return rpc('estado_en_vivo', { p_proyecto: proyectoId }); },
      obtenerResumenGlobal: function (proyectoId) { return rpc('resumen_global', { p_proyecto: proyectoId }); },
      obtenerControlBoleteria: function (proyectoId) { return rpc('control_boleteria', { p_proyecto: proyectoId }); },
      obtenerResumenPorLiquidar: function (proyectoId) { return rpc('resumen_por_liquidar', { p_proyecto: proyectoId }); },
      // Proyecto actual (solo admin): lista de TODOS los proyectos (también archivados) y cambio del actual.
      obtenerProyectosAdmin: function () {
        return client.from('proyectos').select('id,nombre,estado,actual,orden,precio,color,diseno,fondo,fondo_ligero,comision_empresa,layout').order('orden').order('id').then(function (r) { if (r.error) throw new Error(r.error.message); return r.data || []; });
      },
      crearProyecto: function (d) {
        return rpc('crear_proyecto', { p_id: d.id, p_nombre: d.nombre, p_precio: d.precio, p_color: d.color, p_diseno: d.diseno,
          p_fondo: d.fondo || null, p_fondo_ligero: d.fondoLigero || null, p_boletas: d.boletas, p_comision: d.comision });
      },
      guardarLayoutProyecto: function (proyectoId, layout) { return rpc('guardar_layout_proyecto', { p_id: proyectoId, p_layout: layout || null }); },
      editarProyecto: function (d) {
        return rpc('editar_proyecto', { p_id: d.id, p_nombre: d.nombre, p_precio: d.precio, p_color: d.color, p_diseno: d.diseno,
          p_fondo: d.fondo || null, p_fondo_ligero: d.fondoLigero || null, p_comision: d.comision });
      },
      buscarNumeroLibre: function (proyectoId, numero) { return rpc('buscar_numero_libre', { p_proyecto: proyectoId, p_numero: numero }); },
      crearPago: function (proyectoId, numeros, valor, comprobante) { return rpc('crear_pago', { p_proyecto: proyectoId, p_numeros: numeros, p_valor: valor, p_comprobante: comprobante || null }); },
      listarPagos: function (proyectoId, estado, limite) { return rpc('listar_pagos', { p_proyecto: proyectoId, p_estado: estado || null, p_limite: limite || 100 }); },
      resolverPago: function (id, accion, transferenciaId, nota) { return rpc('resolver_pago', { p_id: id, p_accion: accion, p_transferencia_id: transferenciaId || null, p_nota: nota || null }); },
      pagosDeMisBoletas: function (proyectoId) { return rpc('pagos_de_mis_boletas', { p_proyecto: proyectoId }); },
      consultarBoleta: function (proyectoId, numero) { return rpc('consultar_boleta', { p_proyecto: proyectoId, p_numero: numero }); },
      buscarCliente: function (proyectoId, texto) { return rpc('buscar_cliente', { p_proyecto: proyectoId, p_texto: texto }); },
      tomarBoletasLibres: function (proyectoId, numeros) { return rpc('tomar_boletas_libres', { p_proyecto: proyectoId, p_numeros: numeros }); },
      actualizarDatosCliente: function (proyectoId, numero, nombre, telefono, direccion) { return rpc('editar_datos_cliente', { p_proyecto: proyectoId, p_numero: parseInt(numero, 10), p_nombre: nombre, p_telefono: telefono, p_direccion: direccion }); },
      listarAvisos: function (soloPendientes, limite) { return rpc('listar_avisos', { p_solo_pendientes: !!soloPendientes, p_limite: limite || 200 }); },
      contarAvisos: function () { return rpc('contar_avisos', {}); },
      eliminarAvisos: function (ids) { return rpc('eliminar_avisos', { p_ids: ids && ids.length ? ids : null }); },
      marcarAvisosLeidos: function (ids) { return rpc('marcar_avisos_leidos', { p_ids: ids && ids.length ? ids : null }); },
      eliminarProyecto: function (id, confirmacion) { return rpc('eliminar_proyecto', { p_id: id, p_confirmacion: confirmacion }); },
      guardarTarifaEspecial: function (cedula, tipo, valor) { return rpc('guardar_tarifa_especial', { p_cedula: cedula, p_tipo: tipo, p_valor: valor }); },
      quitarTarifaEspecial: function (cedula) { return rpc('quitar_tarifa_especial', { p_cedula: cedula }); },
      guardarComisionGeneral: function (proyectoId, empresa) { return rpc('guardar_comision_general', { p_id: proyectoId, p_empresa: empresa }); },
      marcarProyectoActual: function (proyectoId) { return rpc('marcar_proyecto_actual', { p_proyecto: proyectoId }); },
      toggleJuegoCerrado: function (proyectoId, cerrar) { return rpc('cambiar_juego_cerrado', { p_proyecto: proyectoId, p_cerrar: !!cerrar }); },
      toggleModoGlobal: function (proyectoId, activar) { return rpc('cambiar_modo_global', { p_proyecto: proyectoId, p_activar: !!activar }); },

      // ── Control Financiero (el "proyecto" de estas funciones es el nombre o id del proyecto) ──
      obtenerProyectosCF: function (proyectoId) { return rpc('proyectos_cf', { p_proyecto: proyectoId }); },
      obtenerDatosCF: function (proyecto) { return rpc('datos_cf', { p_proyecto: proyecto }); },
      crearProyectoCF: function () { return Promise.resolve({ exito: true }); },     // cada proyecto ya trae sus finanzas
      eliminarProyectoCF: function () { return Promise.resolve({ exito: false, msg: 'No se puede eliminar: cada proyecto tiene su control financiero. Para cerrarlo, archiva el proyecto.' }); },
      renombrarProyectoCF: function (viejo, nuevo) { return rpc('renombrar_proyecto_cf', { p_viejo: viejo, p_nuevo: nuevo }); },
      guardarBaseInicialCF: function (proyecto, base) { return rpc('guardar_base_inicial_cf', { p_proyecto: proyecto, p_base: String(base) }); },
      registrarUtilidadCF: function (proyecto, santiago, laura) { return rpc('registrar_utilidad_cf', { p_proyecto: proyecto, p_santiago: String(santiago), p_laura: String(laura) }); },
      registrarGastoCF: function (proyecto, concepto, quien, cuenta, valor, fecha) {
        return rpc('registrar_gasto_cf', { p_proyecto: proyecto, p_concepto: concepto, p_quien: quien, p_cuenta: cuenta, p_valor: String(valor), p_fecha: fecha || null });
      },
      editarGastoCF: function (proyecto, indice, concepto, quien, cuenta, valor, fecha) {
        return rpc('editar_gasto_cf', { p_proyecto: proyecto, p_indice: parseInt(indice, 10), p_concepto: concepto, p_quien: quien, p_cuenta: cuenta, p_valor: String(valor), p_fecha: fecha || null });
      },
      eliminarGastoCF: function (proyecto, indice) { return rpc('eliminar_gasto_cf', { p_proyecto: proyecto, p_indice: parseInt(indice, 10) }); },
      registrarGasto: function () { return Promise.resolve({ exito: false, msg: 'Función retirada: usa el Control Financiero.' }); },
      obtenerGastos: function () { return Promise.resolve({ total: 0, lista: [] }); },

      // ── Usuarios y accesos ──
      listarUsuariosAdmin: function () { return rpc('listar_usuarios'); },
      guardarUsuarioAdmin: function (d) {
        d = d || {};
        var clave = String(d.clave || '').trim();
        if (d.nuevo && clave.length < 4) return Promise.resolve({ exito: false, msg: 'La clave debe tener al menos 4 caracteres.' });
        if (clave && clave.length < 4) return Promise.resolve({ exito: false, msg: 'La clave debe tener al menos 4 caracteres.' });
        var copia = {}; for (var k in d) if (k !== 'clave') copia[k] = d[k];
        return (clave ? hash(clave) : Promise.resolve(null)).then(function (h) { return rpc('guardar_usuario', { p_d: copia, p_clave_hash: h }); });
      },

      // ── Dinámicas Diarias (admin / operador) ──
      checkAccesoDD: function (proyectoId) { return rpc('acceso_dd', { p_proyecto: proyectoId }); },
      obtenerDatosAdminDD: function (proyectoId, ced_, sala) { return rpc('obtener_datos_admin_dd', { p_proyecto: proyectoId, p_sala: sala || '1' }); },
      liberarNumeroDDAdmin: function (proyectoId, numero, ced_, sala) { return rpc('liberar_numero_dd_admin', { p_proyecto: proyectoId, p_numero: parseInt(numero, 10), p_sala: sala || '1' }); },
      guardarDatosAdminDD: function (proyectoId, numero, nombre, ciudad, telefono, estado, ced_, sala) {
        return rpc('guardar_datos_admin_dd', { p_proyecto: proyectoId, p_numero: parseInt(numero, 10), p_nombre: nombre, p_ciudad: ciudad, p_telefono: telefono, p_estado: estado || 'Separado', p_sala: sala || '1' });
      },
      guardarGrupalDD: function (proyectoId, numeros, nombre, ciudad, telefono, estado, ced_, sala) {
        return rpc('guardar_grupal_dd', { p_proyecto: proyectoId, p_numeros: (numeros || []).map(String), p_nombre: nombre, p_ciudad: ciudad, p_telefono: telefono, p_estado: estado || 'Separado', p_sala: sala || '1' });
      },
      liberarSeparadosDDAdmin: function (proyectoId, ced_, sala) { return rpc('liberar_separados_dd_admin', { p_proyecto: proyectoId, p_sala: sala || '1' }); },
      liberarTodasDDAdmin: function (proyectoId, ced_, sala) { return rpc('liberar_todas_dd_admin', { p_proyecto: proyectoId, p_sala: sala || '1' }); },
      exportarBaseClientesDD: function (proyectoId, ced_, sala) { return rpc('exportar_base_clientes_dd', { p_proyecto: proyectoId, p_sala: sala || '1' }); },
      guardarConfigDD: function (proyectoId, motivo, loteria, ced_, sala, wpp) {
        return rpc('guardar_config_dd', { p_proyecto: proyectoId, p_motivo: motivo || '', p_loteria: loteria || '', p_sala: sala || '1', p_wpp: wpp === undefined ? null : String(wpp || '') });
      },
      obtenerConfigDD: function (proyectoId, ced_, sala) { return rpc('obtener_config_dd', { p_proyecto: proyectoId, p_sala: sala || '1' }); },
      obtenerOperadoresDD: function (proyectoId, ced_, sala) { return rpc('obtener_operadores_dd', { p_proyecto: proyectoId, p_sala: sala || '1' }); },
      setOperadorDD: function (proyectoId, operador, activar, ced_, sala) { return rpc('set_operador_dd', { p_proyecto: proyectoId, p_operador: ced(operador), p_activar: !!activar, p_sala: sala || '1' }); },

      // ── Dinámicas Diarias (públicas: la página de la dinámica) ──
      obtenerEstadoDD: function (proyectoId, sala) { return rpc('obtener_estado_dd', { p_proyecto: proyectoId, p_sala: sala || '1' }); },
      preReservarDD: function (proyectoId, numero, sala, clientId) { return rpc('pre_reservar_dd', { p_proyecto: proyectoId, p_numero: parseInt(numero, 10), p_sala: sala || '1', p_client: clientId || null }); },
      confirmarDatosDD: function (proyectoId, numero, nombre, ciudad, telefono, sala, clientId) {
        return rpc('confirmar_datos_dd', { p_proyecto: proyectoId, p_numero: parseInt(numero, 10), p_nombre: nombre, p_ciudad: ciudad, p_telefono: telefono, p_sala: sala || '1', p_client: clientId || null });
      },
      liberarNumeroDD_publica: function (proyectoId, numero, sala, clientId) { return rpc('liberar_numero_dd_publica', { p_proyecto: proyectoId, p_numero: parseInt(numero, 10), p_sala: sala || '1', p_client: clientId || null }); },
      recuperarSeleccionDD: function (proyectoId, numeros, clientId, sala) { return rpc('recuperar_seleccion_dd', { p_proyecto: proyectoId, p_numeros: (numeros || []).map(String), p_client: clientId || '', p_sala: sala || '1' }); },
      obtenerConfigPublicaDD: function (proyectoId, sala) { return rpc('config_publica_dd', { p_proyecto: proyectoId, p_sala: sala || '1' }); },

      // ── Clientes, landing y consultas ──
      buscarClientePorCelular: function (telefono) { return rpc('buscar_cliente_por_celular', { p_telefono: String(telefono || '') }); },
      obtenerInfoRifaPublica: function () { return rpc('info_rifa_publica'); },
      guardarInfoRifaPublica: function (params) { return rpc('guardar_info_rifa_publica', { p_params: params || {} }); },
      consultarNumeroPublico: function (proyectoId, numero) { return rpc('consultar_numero_publico', { p_proyecto: proyectoId, p_numero: parseInt(numero, 10) }); },
      consultarBoletasPorTelefono: function (telefono) { return rpc('consultar_boletas_por_telefono', { p_telefono: String(telefono || '') }); },

      // ── Reportes y herramientas del admin ──
      obtenerBoletasFisicasVendedor: function (proyectoId, cedula) { return rpc('boletas_fisicas_vendedor', { p_proyecto: proyectoId, p_cedula: ced(cedula) }); },
      previsualizarTraslado: function (proyectoId, numerosStr, cedulaDestino) { return rpc('previsualizar_traslado', { p_proyecto: proyectoId, p_numeros: nums(numerosStr), p_destino: ced(cedulaDestino) }); },
      obtenerControlPorFecha: function (proyectoId, ini, fin) { return rpc('control_por_fecha', { p_proyecto: proyectoId, p_ini: ini, p_fin: fin }); },
      obtenerDetalleAdminVendedor: function (proyectoId, cedula) { return rpc('detalle_admin_vendedor', { p_proyecto: proyectoId, p_cedula: ced(cedula) }); },
      ocuparTodasLasBoletasVacias: function (proyectoId, params) { return rpc('ocupar_boletas_vacias', { p_proyecto: proyectoId, p_params: params || {} }); },
      limpiarDuplicados: function () { return Promise.resolve({ exito: true, cantidad: 0 }); },     // la clave (proyecto, número) ya impide duplicados

      // ── Funciones del Sheet que ya no aplican ──
      exportarPlanillaVendedorASheet: function () { return yaNoAplica('Exportar la planilla a Google Sheets'); },
      crearAccesoSheetVendedor: function () { return yaNoAplica('Dar acceso a una hoja de Google Sheets'); },
      revocarAccesoSheetVendedor: function () { return yaNoAplica('Quitar el acceso a una hoja de Google Sheets'); },

      // ── Páginas públicas (sin sesión) ──
      obtenerBoletaPublica: function (proyectoId, numero, telefono) { return rpc('boleta_publica', { p_proyecto: proyectoId, p_numero: parseInt(numero, 10), p_telefono: telefono || null }); },
      obtenerCatalogoVendedor: function (proyectoId, vendedor) { return rpc('catalogo_vendedor', { p_proyecto: proyectoId || '', p_vendedor: vendedor || '' }); },
      obtenerLibres: function (proyectoId, vendedorId) { return rpc('libres_vendedor', { p_proyecto: proyectoId, p_vendedor: String(vendedorId || '') }); },
      obtenerProyectosPublicos: function () {
        return client.from('proyectos_publicos').select('*').order('orden').order('id').then(function (r) { if (r.error) throw new Error(r.error.message); return r.data || []; });
      },
      obtenerNumerosPublicos: function (proyectoId) { return rpc('numeros_publicos_json', { p_proyecto: proyectoId }); },
      obtenerVentasRecientes: function (proyectoId, desde) {
        return rpc('ventas_recientes', { p_proyecto: proyectoId }).then(function (filas) {
          var ahora = new Date().getTime(), d = parseInt(desde, 10) || 0;
          var ventas = (filas || []).map(function (f) { return { n: ('0000' + f.numero).slice(-4), t: ahora - f.hace_segundos * 1000 }; })
            .filter(function (x) { return x.t > d; });
          return { ahora: ahora, ventas: ventas };
        });
      },

      // ── ventas ──
      registrarVentaMasiva: function (proyectoId, listaNumeros, nombre, telefono, direccion, abono, vendedor, cedulaSesion, metodoPago, extra) {
        extra = extra || {};
        return rpc('registrar_venta', {
          p_proyecto: proyectoId, p_numeros: nums(listaNumeros), p_nombre: nombre, p_telefono: telefono, p_direccion: direccion,
          p_abono: dinero(abono), p_vendedor: ced(vendedor), p_metodo: metodoPago || null, p_ref: extra.ref || null, p_id_anuncio: extra.idAnuncio || null
        }).then(function (r) {
          if (r && r.exito) {
            var R = global.EliteRutas;
            r.links = (r.vendidas || []).map(function (n) {
              var url = R ? R.boleta(opc.urlApp || null, proyectoId, n) : (opc.urlApp || '') + '?p=' + proyectoId + '&boleto=' + parseInt(n, 10);
              return '🎫 *Boleta ' + parseInt(n, 10) + ':*\n' + url + '\n\n';
            }).join('');
          }
          return r;
        });
      },
      actualizarCliente: function (proyectoId, numero, nombre, telefono, direccion, a1, a2, a3, a4, cedulaSesion, m1, m2, m3, m4, extra) {
        extra = extra || {};
        return rpc('editar_cliente', {
          p_proyecto: proyectoId, p_numero: parseInt(numero, 10), p_nombre: nombre, p_telefono: telefono, p_direccion: direccion,
          p_abonos: cuatro([a1, a2, a3, a4]), p_metodos: textos4([m1, m2, m3, m4]), p_refs: textos4(extra.refs), p_id_anuncio: extra.idAnuncio || null
        });
      },
      agregarAbonoCliente: function (proyectoId, numero, a1, a2, a3, a4, cedulaSesion, m1, m2, m3, m4, extra) {
        extra = extra || {};
        return rpc('abonar', {
          p_proyecto: proyectoId, p_numero: parseInt(numero, 10), p_abonos: cuatro([a1, a2, a3, a4]), p_metodos: textos4([m1, m2, m3, m4]),
          p_refs: textos4(extra.refs), p_id_anuncio: extra.idAnuncio || null
        });
      },
      liberarBoletaSeparada: function (proyectoId, numero) { return rpc('liberar_separada', { p_proyecto: proyectoId, p_numero: parseInt(numero, 10) }); },
      solicitarBloqueoMasivo: function (proyectoId, numeros) { return rpc('solicitar_bloqueo', { p_proyecto: proyectoId, p_numeros: nums(numeros) }); },
      liberarBloqueoMasivo: function (proyectoId, numeros) { return rpc('liberar_bloqueo', { p_proyecto: proyectoId, p_numeros: nums(numeros) }); },

      // ── asignación y restauración (admin) ──
      asignarBoletasAVendedor: function (proyectoId, cantidad, vendedorId) {
        return rpc('asignar_boletas_aleatorio', { p_proyecto: proyectoId, p_cantidad: parseInt(cantidad, 10), p_vendedor: ced(vendedorId) });
      },
      asignarBoletasManual: function (proyectoId, texto, vendedorId) {
        return rpc('asignar_boletas_manual', { p_proyecto: proyectoId, p_numeros: nums(texto), p_vendedor: ced(vendedorId) });
      },
      trasladarBoletasManual: function (proyectoId, numerosStr, cedulaDestino) {
        return rpc('trasladar_boletas', { p_proyecto: proyectoId, p_numeros: nums(numerosStr), p_destino: ced(cedulaDestino) }).then(conMensajeTraslado);
      },
      trasladarBoletaVendida: function (proyectoId, numero, cedulaDestino) {
        return rpc('trasladar_boleta_vendida', { p_proyecto: proyectoId, p_numero: parseInt(numero, 10), p_destino: ced(cedulaDestino) });
      },
      desasignarNumeros: function (proyectoId, cedulaVendedor, cantidad) {
        return rpc('desasignar_numeros', { p_proyecto: proyectoId, p_vendedor: ced(cedulaVendedor), p_cantidad: parseInt(cantidad, 10) })
          .then(function (r) { if (r && r.exito) r.mensaje = 'Se desasignaron ' + r.desasignadas.length + ' número(s).'; return r; });
      },
      restaurarBoletas: function (proyectoId, params) {
        return rpc('restaurar_rifa', { p_proyecto: proyectoId, p_alcance: params.alcance, p_vendedor: ced(params.vendedorObjetivo) || null, p_solo_separadas: false });
      },
      limpiarBoletasSeparadas: function (proyectoId, params) {
        return rpc('restaurar_rifa', { p_proyecto: proyectoId, p_alcance: params.alcance, p_vendedor: ced(params.vendedorObjetivo) || null, p_solo_separadas: true });
      },

      // ── liquidación ──
      registrarPagoVendedor: function (proyectoId, cedula, valorPagado, nota, saldar) {
        return rpc('registrar_pago_vendedor', { p_proyecto: proyectoId, p_vendedor: ced(cedula), p_valor: dinero(valorPagado), p_nota: nota || null, p_saldar: !!saldar });
      }
    };
    return api;
  }

  // google.script.run.withSuccessHandler(ok).withFailureHandler(fallo).nombre(args…)
  function instalar(client, opc) {
    var api = crearApi(client, opc);
    function ejecutor(ok, fallo, usuario) {
      var o = {
        withSuccessHandler: function (f) { return ejecutor(f, fallo, usuario); },
        withFailureHandler: function (f) { return ejecutor(ok, f, usuario); },
        withUserObject: function (u) { return ejecutor(ok, fallo, u); }
      };
      return new Proxy(o, {
        get: function (t, nombre) {
          if (nombre in t) return t[nombre];
          return function () {
            var args = Array.prototype.slice.call(arguments);
            var p = typeof api[nombre] === 'function'
              ? Promise.resolve().then(function () { return api[nombre].apply(null, args); })
              : Promise.reject(new Error('Esta función aún no está portada a Supabase: ' + String(nombre)));
            p.then(function (r) { if (ok) ok(r, usuario); }, function (e) { if (fallo) fallo(e, usuario); else if (global.console) console.error(nombre, e); });
          };
        }
      });
    }
    global.google = { script: { run: ejecutor(null, null) } };
    global.EliteGS.api = api;
    global.EliteGS.client = client;
    // La web aprende cuál es el proyecto ACTUAL (para no ponerle prefijo a sus enlaces). Si falla, no pasa nada: las páginas públicas
    // mandan el proyecto vacío y el servidor usa el actual.
    try {
      if (global.EliteRutas && typeof api.obtenerProyectosPublicos === 'function') {
        Promise.resolve(api.obtenerProyectosPublicos()).then(function (filas) {
          var f = (filas || []).filter(function (x) { return x.actual; })[0] || (filas || [])[0];
          if (f && f.id) global.EliteRutas.fijarActual(f.id);
        }).catch(function () {});
      }
    } catch (e) { /* sin proyecto actual conocido */ }
    return api;
  }

  global.EliteGS = { crearApi: crearApi, instalar: instalar, _util: { dinero: dinero, ced: ced, nums: nums } };
})(typeof window !== 'undefined' ? window : this);
