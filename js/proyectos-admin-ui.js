/* Crear y editar proyectos desde la pantalla «¿En qué proyecto trabajas?» (solo administradores).
 * Antes todo esto se hacía en el Sheet (una fila en «Proyectos», el color en una celda, una hoja de boletas por proyecto).
 * Campos: nombre, código (para las direcciones), precio, color (selector), diseño de boleta, imagen de la boleta (subir archivo o pegar un enlace),
 * cantidad de boletas y comisión. El servidor (crear_proyecto / editar_proyecto) valida todo y solo deja a un admin.
 * La imagen subida se reduce aquí mismo (canvas): una versión completa para las pantallas y una liviana para que el servidor dibuje la boleta de Conversa. */
(function (global) {
  'use strict';
  var DISENOS = [
    ['vertical', 'Vertical (como Proyecto Dragón)'],
    ['combo', 'Horizontal «combo» (como Combo Platino)'],
    ['auto', 'Automático (según la forma de la imagen)']
  ];
  var PALETA = ['#d4af37', '#caf0f8', '#c62828', '#2e7d32', '#1565c0', '#6a1b9a', '#ef6c00', '#00838f', '#ad1457', '#37474f'];
  var datos = [];            // proyectos completos (para editar)

  // Las funciones nuevas se llaman directo a la API (EliteGS.api): el GS() de la plataforma les agregaría el proyecto actual y la llave como primeros argumentos.
  function api(nombre) {
    var a = global.EliteGS && global.EliteGS.api, args = Array.prototype.slice.call(arguments, 1);
    if (!a || typeof a[nombre] !== 'function') return Promise.reject(new Error('Función no disponible: ' + nombre));
    return Promise.resolve().then(function () { return a[nombre].apply(null, args); });
  }

  function el(id) { return global.document.getElementById(id); }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  // ── Utilidades puras (con pruebas en tests/proyectos-admin.test.js) ──
  function slug(texto) {
    var s = String(texto || '').toLowerCase();
    if (s.normalize) s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
    s = s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return s.slice(0, 30);
  }
  // Devuelve '' si todo está bien, o el mensaje para el usuario (el servidor vuelve a validar igual).
  function validar(d, creando) {
    if (String(d.nombre || '').trim().length < 3) return 'Escribe el nombre del proyecto (mínimo 3 letras).';
    if (creando && !/^[a-z0-9][a-z0-9_-]{1,29}$/.test(d.id || '')) return 'El código debe tener de 2 a 30 letras minúsculas, números o guiones (ej: platino).';
    var p = parseInt(d.precio, 10);
    if (!(p >= 1000 && p <= 10000000)) return 'El precio de la boleta debe estar entre $1.000 y $10.000.000.';
    if (!/^#[0-9a-fA-F]{6}$/.test(d.color || '')) return 'Elige un color.';
    if (creando) { var n = parseInt(d.boletas, 10); if (!(n >= 1 && n <= 100000)) return 'La cantidad de boletas debe estar entre 1 y 100.000.'; }
    if (d.fondoUrl && !/^https:\/\//.test(d.fondoUrl)) return 'El enlace de la imagen debe empezar por https://';
    var c = parseFloat(d.comision); if (!(c >= 0 && c <= 1)) return 'La comisión de la empresa debe estar entre 0 y 1 (ej: 0.7).';
    return '';
  }

  // ── Imagen: reducir en el navegador y subir a Storage («fondos») ──
  function cargarImagen(archivo) {
    return new Promise(function (ok, fallo) {
      var url = global.URL.createObjectURL(archivo), im = new global.Image();
      im.onload = function () { ok(im); };
      im.onerror = function () { fallo(new Error('No se pudo leer esa imagen. Usa un archivo JPG, PNG o WEBP.')); };
      im.src = url;
    });
  }
  function reducir(im, anchoMax, calidad) {
    return new Promise(function (ok, fallo) {
      var ancho = Math.min(im.naturalWidth, anchoMax), alto = Math.round(im.naturalHeight * ancho / im.naturalWidth);
      var c = global.document.createElement('canvas'); c.width = ancho; c.height = alto;
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, ancho, alto); g.drawImage(im, 0, 0, ancho, alto);
      c.toBlob(function (b) { b ? ok(b) : fallo(new Error('No se pudo preparar la imagen.')); }, 'image/jpeg', calidad);
    });
  }
  function subir(blob, ruta) {
    var cli = global.EliteGS && global.EliteGS.client;
    if (!cli) return Promise.reject(new Error('No hay conexión con Supabase.'));
    return cli.storage.from('fondos').upload(ruta, blob, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' }).then(function (r) {
      if (r.error) throw new Error('No se pudo subir la imagen: ' + r.error.message);
      return cli.storage.from('fondos').getPublicUrl(ruta).data.publicUrl;
    });
  }
  // → { fondo, fondoLigero }
  function prepararImagen(archivo, id, diseno) {
    return cargarImagen(archivo).then(function (im) {
      var sello = Date.now(), ligero = diseno === 'combo' ? 1084 : 900;
      return Promise.all([reducir(im, 2400, 0.92), reducir(im, ligero, 0.9)]).then(function (b) {
        return Promise.all([subir(b[0], id + '/fondo-' + sello + '.jpg'), subir(b[1], id + '/fondo-ligero-' + sello + '.jpg')]);
      }).then(function (u) { return { fondo: u[0], fondoLigero: u[1] }; });
    });
  }

  // ── Datos ──
  function cargar() {
    return new Promise(function (ok) {
      api('obtenerProyectosAdmin').then(function (f) { datos = f || []; ok(datos); }).catch(function () { ok([]); });
    });
  }

  // ── Formulario ──
  function cerrar() { var m = el('modalProyectoAdmin'); if (m && m.parentNode) m.parentNode.removeChild(m); }
  var campo = 'width:100%;box-sizing:border-box;padding:10px;border:1px solid #ccc;border-radius:8px;font-size:14px;font-family:inherit;';
  var etiqueta = 'display:block;font-size:12px;font-weight:700;color:#555;margin:12px 0 4px;';

  function abrirFormulario(p) {
    cerrar();
    var creando = !p;
    p = p || { id: '', nombre: '', precio: 80000, color: '#d4af37', diseno: 'vertical', fondo: '', fondo_ligero: '', comision_empresa: 0.7 };
    var opcionesDiseno = DISENOS.slice();
    if (p.diseno === 'horizontal') opcionesDiseno.push(['horizontal', 'Horizontal (antiguo)']);
    var m = global.document.createElement('div');
    m.id = 'modalProyectoAdmin';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:99999;display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto;';
    m.innerHTML =
      '<div style="background:#fff;border-radius:14px;max-width:440px;width:100%;padding:18px 18px 16px;margin:auto;font-family:inherit;color:#222;">' +
      '<h3 style="margin:0 0 2px;font-size:18px;">' + (creando ? 'Crear proyecto' : 'Editar proyecto') + '</h3>' +
      '<p style="margin:0;font-size:12px;color:#777;">' + (creando ? 'Se crea con todas sus boletas libres. Después das acceso a los vendedores y, cuando quieras, lo marcas como proyecto actual.' : 'Código: <b>' + esc(p.id) + '</b>') + '</p>' +
      '<label style="' + etiqueta + '">Nombre del proyecto</label><input id="pa_nombre" type="text" maxlength="80" style="' + campo + '" value="' + esc(p.nombre) + '" placeholder="Ej: Gran Combo Platino">' +
      (creando ? '<label style="' + etiqueta + '">Código (para las direcciones y reportes)</label><input id="pa_id" type="text" maxlength="30" style="' + campo + '" value="" placeholder="ej: platino"><div style="font-size:11px;color:#888;margin-top:3px;">Minúsculas, números y guiones. No se puede cambiar después.</div>' : '') +
      '<label style="' + etiqueta + '">Precio de la boleta ($)</label><input id="pa_precio" type="number" inputmode="numeric" min="1000" step="1000" style="' + campo + '" value="' + esc(p.precio) + '">' +
      '<label style="' + etiqueta + '">Color del proyecto</label>' +
      '<div style="display:flex;gap:10px;align-items:center;"><input id="pa_color" type="color" value="' + esc(p.color || '#d4af37') + '" style="width:54px;height:40px;border:1px solid #ccc;border-radius:8px;padding:2px;background:#fff;">' +
      '<div id="pa_paleta" style="display:flex;flex-wrap:wrap;gap:6px;flex:1;">' + PALETA.map(function (c) { return '<span data-c="' + c + '" style="width:22px;height:22px;border-radius:50%;background:' + c + ';border:2px solid #fff;box-shadow:0 0 0 1px #bbb;cursor:pointer;"></span>'; }).join('') + '</div></div>' +
      '<label style="' + etiqueta + '">Diseño de la boleta</label><select id="pa_diseno" style="' + campo + '">' + opcionesDiseno.map(function (d) { return '<option value="' + d[0] + '"' + (d[0] === p.diseno ? ' selected' : '') + '>' + d[1] + '</option>'; }).join('') + '</select>' +
      '<label style="' + etiqueta + '">Imagen de la boleta (el fondo con los recuadros en blanco)</label>' +
      '<input id="pa_archivo" type="file" accept="image/png,image/jpeg,image/webp" style="' + campo + 'padding:8px;">' +
      '<div style="font-size:11px;color:#888;margin:3px 0 6px;">Súbela aquí, o pega un enlace https:// abajo.' + (p.fondo ? ' <a href="' + esc(p.fondo) + '" target="_blank" rel="noopener" style="color:#1565c0;">Ver imagen actual</a>' : '') + '</div>' +
      '<input id="pa_fondo" type="text" style="' + campo + '" value="' + esc(p.fondo || '') + '" placeholder="https://...  (opcional si subes un archivo)">' +
      (creando ? '<div style="font-size:12px;color:#1565c0;background:#e3f2fd;border-radius:8px;padding:8px 10px;margin-top:12px;">Después de crear el proyecto, ábrelo con el lápiz para <b>acomodar</b> dónde va cada dato en la boleta.</div>'
               : '<button type="button" id="pa_acomodar" style="width:100%;margin-top:12px;padding:11px;border:2px solid #1565c0;border-radius:10px;background:#fff;color:#1565c0;font-weight:800;font-size:14px;cursor:pointer;">🎯 Acomodar elementos de la boleta</button>') +
      (creando ? '<label style="' + etiqueta + '">Cantidad de boletas</label><input id="pa_boletas" type="number" min="1" max="100000" style="' + campo + '" value="10000"><div style="font-size:11px;color:#888;margin-top:3px;">10.000 = de la 0000 a la 9999.</div>' : '') +
      '<details style="margin-top:12px;"><summary style="font-size:12px;color:#666;cursor:pointer;">Avanzado</summary>' +
      '<label style="' + etiqueta + '">Comisión de la empresa (0 a 1)</label><input id="pa_comision" type="number" min="0" max="1" step="0.01" style="' + campo + '" value="' + esc(p.comision_empresa != null ? p.comision_empresa : 0.7) + '"></details>' +
      (creando ? '' : '<details style="margin-top:8px;"><summary style="font-size:12px;color:#c62828;cursor:pointer;">Zona de peligro</summary>' +
        '<div style="font-size:12px;color:#666;margin:8px 0;line-height:1.5;">Eliminar borra el proyecto con todas sus boletas, abonos, comprobantes, gastos y liquidaciones. No se puede deshacer. No se puede eliminar el proyecto actual.</div>' +
        '<button type="button" id="pa_eliminar" style="width:100%;padding:10px;border:1px solid #ffd9d9;border-radius:10px;background:#fff5f5;color:#c62828;font-weight:800;font-size:13px;cursor:pointer;">🗑️ Eliminar este proyecto…</button></details>') +
      '<div id="pa_error" style="color:#c62828;font-size:13px;margin-top:10px;min-height:16px;"></div>' +
      '<div style="display:flex;gap:10px;margin-top:6px;"><button type="button" id="pa_cancelar" style="flex:1;padding:12px;border:0;border-radius:10px;background:#eee;font-size:14px;cursor:pointer;">Cancelar</button>' +
      '<button type="button" id="pa_guardar" style="flex:2;padding:12px;border:0;border-radius:10px;background:#222;color:#fff;font-size:14px;font-weight:700;cursor:pointer;">' + (creando ? 'Crear proyecto' : 'Guardar cambios') + '</button></div></div>';
    global.document.body.appendChild(m);

    if (!creando) el('pa_eliminar').addEventListener('click', function () {
      if (!global.EliteControlFinanciero || !global.EliteControlFinanciero.eliminarProyecto) { el('pa_error').textContent = 'Función no disponible, recarga la página.'; return; }
      var proy = p; cerrar(); global.EliteControlFinanciero.eliminarProyecto({ id: proy.id, nombre: proy.nombre });
    });
    if (creando) {
      var tocado = false;
      el('pa_id').addEventListener('input', function () { tocado = true; });
      el('pa_nombre').addEventListener('input', function () { if (!tocado) el('pa_id').value = slug(el('pa_nombre').value); });
    }
    el('pa_paleta').addEventListener('click', function (e) { var c = e.target.getAttribute && e.target.getAttribute('data-c'); if (c) el('pa_color').value = c; });
    if (!creando) el('pa_acomodar').addEventListener('click', function () {
      if (el('pa_archivo').files && el('pa_archivo').files[0]) { el('pa_error').textContent = 'Primero guarda los cambios del proyecto (la imagen nueva) y luego acomoda la boleta.'; return; }
      var d = el('pa_diseno').value, quedarse = Object.assign({}, p); cerrar();
      global.EliteLayoutEditor.abrir(quedarse, d);
    });
    el('pa_cancelar').addEventListener('click', cerrar);
    el('pa_guardar').addEventListener('click', function () { guardar(p, creando); });
  }

  function guardar(p, creando) {
    var d = {
      id: creando ? el('pa_id').value.trim().toLowerCase() : p.id, nombre: el('pa_nombre').value.trim(), precio: el('pa_precio').value,
      color: el('pa_color').value, diseno: el('pa_diseno').value, fondoUrl: el('pa_fondo').value.trim(),
      boletas: creando ? el('pa_boletas').value : null, comision: el('pa_comision').value
    };
    var archivo = el('pa_archivo').files && el('pa_archivo').files[0];
    var msg = validar(d, creando), err = el('pa_error'), btn = el('pa_guardar');
    if (msg) { err.textContent = msg; return; }
    err.textContent = ''; btn.disabled = true; btn.textContent = archivo ? 'Subiendo imagen…' : 'Guardando…';
    var imagen = archivo ? prepararImagen(archivo, d.id, d.diseno) : Promise.resolve({ fondo: d.fondoUrl || '', fondoLigero: (d.fondoUrl && d.fondoUrl === (p.fondo || '')) ? (p.fondo_ligero || '') : '' });
    imagen.then(function (img) {
      btn.textContent = 'Guardando…';
      var datosEnvio = { id: d.id, nombre: d.nombre, precio: parseInt(d.precio, 10), color: d.color, diseno: d.diseno, fondo: img.fondo, fondoLigero: img.fondoLigero, comision: parseFloat(d.comision) };
      if (creando) datosEnvio.boletas = parseInt(d.boletas, 10);
      return api(creando ? 'crearProyecto' : 'editarProyecto', datosEnvio).then(fin);
    }).catch(falla);
    function falla(e) { btn.disabled = false; btn.textContent = creando ? 'Crear proyecto' : 'Guardar cambios'; err.textContent = (e && e.message) || 'No se pudo guardar.'; }
    function fin(res) {
      if (res && res.exito) {
        cerrar();
        if (global.mostrarAlerta) global.mostrarAlerta('✅ ' + res.msg, true);
        global.setTimeout(function () { global.location.reload(); }, 1600);       // la plataforma vuelve a cargar con el cambio
      } else falla(new Error((res && res.msg) || 'No se pudo guardar.'));
    }
  }

  function crear() { abrirFormulario(null); }
  function editar(id) {
    var buscar = function () { return datos.filter(function (x) { return x.id === id; })[0]; };
    if (buscar()) return abrirFormulario(buscar());
    cargar().then(function () { var p = buscar(); if (p) abrirFormulario(p); else if (global.mostrarAlerta) global.mostrarAlerta('No se encontró el proyecto.', false); });
  }

  // ── Botones en la pantalla de selección (solo admin) ──
  function esAdmin() { try { return !!global._esAdminSel || (typeof _esAdminSel !== 'undefined' && !!_esAdminSel); } catch (e) { return false; } }
  function decorar() {
    if (!esAdmin()) return;
    var cont = el('listaProyectosUI'); if (!cont) return;
    cargar();                                                                       // trae los datos completos para editar
    Array.prototype.forEach.call(cont.children, function (card) {
      var m = /elegirProyecto\('([^']+)'\)/.exec(card.getAttribute('onclick') || '');
      if (!m || card.querySelector('.el-editar-proyecto')) return;
      var b = global.document.createElement('span');
      b.className = 'el-editar-proyecto material-icons'; b.textContent = 'edit'; b.title = 'Editar proyecto';
      b.style.cssText = 'color:#999;font-size:20px;padding:8px;cursor:pointer;flex-shrink:0;';
      b.addEventListener('click', function (e) { e.stopPropagation(); editar(m[1]); });
      card.insertBefore(b, card.lastElementChild);
    });
    if (!el('btnCrearProyecto')) {
      var nuevo = global.document.createElement('div');
      nuevo.id = 'btnCrearProyecto';
      nuevo.style.cssText = 'cursor:pointer;border:2px dashed #bbb;border-radius:14px;padding:14px 18px;margin-bottom:12px;display:flex;align-items:center;gap:10px;color:#555;font-weight:800;font-size:14px;';
      nuevo.innerHTML = '<span class="material-icons" style="color:#888;">add_circle_outline</span> Crear proyecto nuevo';
      nuevo.addEventListener('click', crear);
      cont.appendChild(nuevo);
    }
  }
  function enganchar() {
    var original = global.mostrarSelectorProyectos;
    if (typeof original === 'function' && !original._conAdmin) {
      global.mostrarSelectorProyectos = function () { var r = original.apply(this, arguments); try { decorar(); } catch (e) { /* sin botones, la pantalla sigue funcionando */ } return r; };
      global.mostrarSelectorProyectos._conAdmin = true;
    }
  }

  global.EliteProyectosAdmin = { crear: crear, editar: editar, _util: { slug: slug, validar: validar } };
  if (global.document) { if (global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', enganchar); else enganchar(); }
})(typeof window !== 'undefined' ? window : this);
