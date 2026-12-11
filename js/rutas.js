/* Rutas limpias de la plataforma.
 *   /                              landing (clientes)
 *   /boleta/0000                   boleta de un cliente
 *   /vendedor/santiago-andrade     catálogo público de un vendedor
 *   /dinamicasdiarias/santiago-andrade   dinámicas diarias (sala del vendedor)
 *   /vendedor                      la plataforma de ventas y registros (login)
 * El proyecto no va en el enlace cuando es el ACTUAL (lo marca el admin en Supabase; la web lo aprende con EliteRutas.fijarActual).
 * Un proyecto que no es el actual lleva su prefijo:  /cx30/boleta/0000 , /cx30/vendedor/santiago-andrade ...
 * Los enlaces antiguos (?p=frontier&boleto=0000, ?vendedor=..., ?dd=..., ?login=1) siguen funcionando.
 */
(function (global) {
  'use strict';
  var RESERVADAS = ['boleta', 'vendedor', 'dinamicasdiarias'];
  // Sala de dinámicas ↔ nombre en el enlace. (SA = Santiago Andrade, LO = Laura Ocampo.) Se puede ampliar en ELITE_CONFIG.salas.
  var SALAS = { 'santiago-andrade': 'Elite-SA', 'laura-ocampo': 'Elite-LO' };

  function cfg() { return (global.ELITE_CONFIG || {}); }
  function salas() { var s = {}, k, extra = cfg().salas || {}; for (k in SALAS) s[k] = SALAS[k]; for (k in extra) s[k] = extra[k]; return s; }
  // El proyecto «actual» lo decide el servidor (Supabase: proyectos.actual, lo marca un admin). La web lo aprende al cargar (fijarActual) y
  // los enlaces del proyecto actual no llevan prefijo. ELITE_CONFIG.proyectoPredeterminado ya NO se usa (un valor fijo ahí rompería el cambio de proyecto).
  var _actual = '';
  function predeterminado() { return _actual; }

  function consulta(search) {
    var out = {}, s = String(search || '').replace(/^\?/, '');
    if (!s) return out;
    s.split('&').forEach(function (par) {
      if (!par) return;
      var i = par.indexOf('='), k = decodeURIComponent((i < 0 ? par : par.slice(0, i)).replace(/\+/g, ' '));
      out[k] = i < 0 ? '' : decodeURIComponent(par.slice(i + 1).replace(/\+/g, ' '));
    });
    return out;
  }

  // Dirección base de la plataforma (siempre con "/" al final). ELITE_CONFIG.urlPublica la fija a mano si hiciera falta.
  function base() {
    var u = cfg().urlPublica;
    if (u) return String(u).replace(/\/*$/, '/');
    return (global.location && global.location.origin ? global.location.origin : '') + '/';
  }
  function prefijo(p) { return (!p || String(p) === predeterminado()) ? '' : String(p) + '/'; }
  function slugDeSala(sala) {
    var s = salas(), k;
    for (k in s) if (s[k] === sala) return k;
    return String(sala || '').toLowerCase();
  }

  // Constructores de enlaces (b = base; p = proyecto)
  var rutas = {
    base: base,
    fijarActual: function (id) { _actual = String(id || ''); },
    proyectoActual: function () { return _actual; },
    boleta: function (b, p, numero) { return (b || base()) + prefijo(p) + 'boleta/' + ('0000' + parseInt(numero, 10)).slice(-4); },
    catalogo: function (b, p, slug) { return (b || base()) + prefijo(p) + 'vendedor/' + encodeURIComponent(slug); },
    dinamicas: function (b, p, sala) { return (b || base()) + prefijo(p) + 'dinamicasdiarias/' + slugDeSala(sala); },
    app: function (b) { return (b || base()) + 'vendedor'; },

    // Dado el camino y la consulta de la barra de direcciones, ¿qué página es y con qué datos?
    // → { pagina: 'boleta'|'catalogo'|'dinamicas'|'app'|'landing'|'noEncontrada', p, boleto, vendedor, dd }
    resolver: function (pathname, search) {
      var q = consulta(search), seg = String(pathname || '/').split('/').filter(Boolean).filter(function (s) { return !/\.html?$/i.test(s); });
      var proyecto = q.p || '';
      if (seg.length && RESERVADAS.indexOf(seg[0]) < 0) proyecto = seg.shift();                 // /cx30/boleta/0000
      var r = { pagina: 'landing', p: proyecto || predeterminado() };
      var ruta = seg[0];
      if (ruta === 'boleta' && seg[1]) { r.pagina = 'boleta'; r.boleto = decodeURIComponent(seg[1]); }
      else if (ruta === 'vendedor' && seg[1]) { r.pagina = 'catalogo'; r.vendedor = decodeURIComponent(seg[1]); }
      else if (ruta === 'vendedor') { r.pagina = 'app'; }
      else if (ruta === 'dinamicasdiarias' && seg[1]) { var s = salas(); r.pagina = 'dinamicas'; r.dd = s[decodeURIComponent(seg[1])] || decodeURIComponent(seg[1]); }
      else if (ruta) { r.pagina = 'noEncontrada'; }
      else if (q.boleto) { r.pagina = 'boleta'; r.boleto = q.boleto; }                          // enlaces antiguos
      else if (q.vendedor) { r.pagina = 'catalogo'; r.vendedor = q.vendedor; r.p = q.p || ''; }  // (sin ?p= el catálogo elige el proyecto del vendedor)
      else if (q.dd) { r.pagina = 'dinamicas'; r.dd = q.dd; }
      else if (q.login !== undefined) { r.pagina = 'app'; }
      return r;
    },
    actual: function () { return rutas.resolver(global.location.pathname, global.location.search); },
    _consulta: consulta
  };
  global.EliteRutas = rutas;
})(typeof window !== 'undefined' ? window : this);
