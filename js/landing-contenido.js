/* Generado desde Code.gs por scripts/construir_web.py */
window.LANDING = (function () {
var LANDING_ENTREGAS = [
  { proyecto: 'PROYECTO FORD RANGER', tipo: 'Premio mayor', premio: 'Ford Ranger 4x4 Diésel + Yamaha R15 + $10 millones', youtube: 'https://youtube.com/shorts/ybJ6mpDWmVo' },
  { proyecto: 'PROYECTO FORD RANGER', tipo: 'Doble oportunidad', premio: 'Yamaha FZ 3.0', youtube: 'https://youtu.be/1npZ1RFwtTQ' },
  { proyecto: 'PROYECTO TITANIO', tipo: 'Premio mayor', premio: 'Ford Ranger 4x4 Diésel + NMax roja + $10 millones', youtube: 'https://youtu.be/XR-mr5wazUk' },
  { proyecto: 'PROYECTO DIAMANTE', tipo: 'Premio mayor', premio: 'Nissan Frontier 4x4 Diésel + NMax plata + $10 millones', youtube: 'https://youtube.com/shorts/N8_N50Lj8Ys' },
  { proyecto: 'PROYECTO ONIX', tipo: 'Premio mayor', premio: 'Nissan Frontier 4x4 Turbo Diésel + MT 15 + $10 millones', proximamente: true }
];

// Canales oficiales que se muestran en la Landing (WhatsApp siempre sale; Instagram y Facebook solo si se escribe el enlace).
var LANDING_REDES = {
  instagram: 'https://www.instagram.com/rifaselitecolombia_/',
  facebook: 'https://www.facebook.com/rifaselitecolombia/',
  facebookPerfil: 'https://www.facebook.com/profile.php?id=61590179974545',
  whatsapp2: '573008803590',                 // segundo WhatsApp oficial
  ciudad: 'Chinchiná, Caldas'
};

// Proyectos que NO se muestran en la landing por ahora (para volver a mostrarlos, quitar el id de esta lista).
var LANDING_OCULTOS = ['platino'];

var LANDING_RIFAS = {
  frontier: {
    titulo: 'PROYECTO DRAGÓN', foto: 'frontier', moto: 'motoAzul',
    mayor: { titulo: 'MT 15 2027', sub: '0 KM', extra: '+ $10 millones de pesos', detalle: 'representados en tecnología' },
    obsequio: { titulo: 'Nissan Frontier 4x4', sub: 'Turbo diésel · Rojo mate' },
    sorteos: [
      { dia: '18', mes: 'NOV', etiqueta: 'Anticipado 1', monto: '$5 millones de pesos', detalle: 'representados en tecnología', loteria: 'Lotería de Manizales', condicion: 'mínimo 20.000 abonados' },
      { dia: '2',  mes: 'DIC', etiqueta: 'Anticipado 2', monto: '$15 millones de pesos', detalle: 'representados en tecnología', loteria: 'Lotería de Manizales', condicion: 'mínimo 40.000 abonados' },
      { dia: '16', mes: 'DIC', etiqueta: 'Premio mayor', monto: 'MT 15 + $10 millones', detalle: 'y obsequio Nissan Frontier', loteria: 'Lotería de Manizales', condicion: 'boleta 100% cancelada', principal: true }
    ]
  },
  platino: {
    titulo: 'COMBO PLATINO', foto: 'platino', moto: 'motoRoja',
    mayor: { titulo: 'Nissan Frontier 4x4', sub: 'Turbo diésel · Modelo 2022', extra: '+ motos 2027', detalle: '+ $5 millones en tecnología' },
    obsequio: { titulo: 'Scooter, Yamaha XTZ 150 y cuatrimoto', sub: 'Semiautomática 125cc' },
    sorteos: [
      { dia: '16', mes: 'ENE', etiqueta: 'Anticipado 1', monto: '$5 millones de pesos', detalle: 'representados en tecnología', loteria: 'Lotería de Boyacá', condicion: 'abono mínimo $20.000' },
      { dia: '30', mes: 'ENE', etiqueta: 'Anticipado 2', monto: '$15 millones de pesos', detalle: 'representados en tecnología', loteria: 'Lotería de Boyacá', condicion: 'abono mínimo $40.000' },
      { dia: '20', mes: 'FEB', etiqueta: 'Premio mayor', monto: 'Nissan Frontier 4x4 + motos 2027', detalle: '+ $5 millones en tecnología', loteria: 'Lotería de Boyacá', condicion: 'boleta 100% cancelada', principal: true }
    ]
  }
};

  return { entregas: LANDING_ENTREGAS, redes: LANDING_REDES, ocultos: LANDING_OCULTOS, rifas: LANDING_RIFAS };
})();
