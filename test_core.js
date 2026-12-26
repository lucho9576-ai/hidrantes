const C=require('./docs/core.js'),a=require('assert');
const near=(x,y,e)=>a(Math.abs(x-y)<=e,`${x} vs ${y}`);
near(C.caudalPitot(2.5,20,.9,1)/C.LPM_POR_GPM,750.6,.5);
near(C.minutos(1000,C.UNIDADES.gpm*500),2,1e-9);
a.equal(C.fmtMin(2),'2 min');a.equal(C.fmtMin(.5),'30 s');a.equal(C.fmtMin(59.999),'1 h');a.equal(C.fmtMin(95),'1 h 35 min');
for(const s of['2.4419, -76.6063','2,4419; -76,6063','2.4419 -76.6063','2,4419 -76,6063',C.fmtGMS(2.4419,-76.6063)]){const c=C.leerCoord(s);a(c,s);near(c.lat,2.4419,2e-5);near(c.lng,-76.6063,2e-5)}
for(const s of['','hola','95, 10','2.4419','2.44, -190','2°70\'0"N 76°0\'0"O','2°0\'0"N 3°0\'0"N'])a.equal(C.leerCoord(s),null,s);
near(C.distancia({lat:2,lng:-76},{lat:3,lng:-76}),111195,50);
const h={id:'a',lat:2,lng:-76,actualizado:1,codigo:'=x',estado:'<b>'};a.equal(C.limpiar(h).estado,'sinverificar');
let f=C.fusionar([C.limpiar(h)],[{...h,actualizado:2,borrado:true},{id:'b',lat:1,lng:1,actualizado:1},{id:'c'}]);a.deepEqual([f.nuevos,f.eliminados,f.invalidos,f.lista.length],[1,1,1,2]);
f=C.fusionar(f.lista,[h]);a(f.lista.find(x=>x.id==='a').borrado);
a(C.csv([C.limpiar(h)],1000).includes("'=x"));a.equal(C.cantidad('1.000'),1000);a.equal(C.cantidad('12.500'),12500);a.equal(C.cantidad('1.250,5'),1250.5);a.equal(C.cantidad('1.5'),1.5);a.equal(C.cantidad('0.500'),.5);near(C.minutos(5*C.VOLUMENES.m3,600),8.3333,.001);near(C.minutos(3000*C.VOLUMENES.l,600),5,1e-9);console.log('core ok');

// Direcciones de Popayán: el punto debe caer cerca del sitio real y «Norte» nunca se descarta.
{
  const D = require('./docs/direccion.js'), a = require('assert'); D.preparar(require('./docs/cruces.json'));
  const cerca = (t, lat, lng, m) => { const r = D.buscar(t)[0]; a(r, t); a(D.metros([r.lat, r.lng], [lat, lng]) < m, `${t}: ${Math.round(D.metros([r.lat, r.lng], [lat, lng]))} m`); };
  cerca('Calle 5 # 9-35', 2.44222, -76.60898, 40);
  cerca('Cl. 5 No. 9 - 35', 2.44222, -76.60898, 40);
  cerca('cra 6 #10N-142', 2.44973, -76.59994, 250);
  cerca('Calle 72N con Carrera 13', 2.48524, -76.56374, 80);
  a.deepEqual(D.leer('kra 9 # 18 norte 20'), { via: 'K9', cruce: 'C18n', placa: 20 });
  a.equal(D.leer('Avenida Carrera 9 con Cll 26B Norte').cruce, 'C26bn');
  a.equal(D.leer('Parque Caldas'), null); a.equal(D.leer('2.4419, -76.6063'), null);
  a(D.buscar('Carrera 15 # 15N-20').every(r => /Norte/.test(r.texto)));
  a(D.buscar('Carrera 9 # 18-20').some(r => /Norte/.test(r.texto)), 'ofrece la opción Norte');
  a(require('./docs/salud.js').every(s => s.lat > 2.4 && s.lat < 2.5 && s.lng < -76.5 && s.lng > -76.7));
  console.log('direcciones ok');
}
