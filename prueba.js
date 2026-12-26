const pw=process.env.PW||'playwright';const {chromium,devices}=require(pw),a=require('assert'),fs=require('fs');
const tile=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mO8+Z/hPwAHfQL9x0oZWQAAAABJRU5ErkJggg==','base64');
const out=process.env.OUT||'/tmp/shots';fs.mkdirSync(out,{recursive:true});
async function ctx(b,o,url){const c=await b.newContext({serviceWorkers:url.includes('8088')?'allow':'block',locale:'es-CO',timezoneId:'America/Bogota',permissions:['geolocation'],geolocation:{latitude:2.44251,longitude:-76.60614,accuracy:4},acceptDownloads:true,...o});
 await c.route('https://tile.openstreetmap.org/**',r=>r.fulfill({contentType:'image/png',body:tile}));
 await c.route('https://nominatim.openstreetmap.org/**',r=>r.fulfill({json:r.request().url().includes('/search')?[{lat:'2.45',lon:'-76.6',display_name:'Lugar'}]:{address:{road:'Calle 4',suburb:'Centro',city:'Perímetro Urbano Popayán'}}}));
 // estas pruebas cubren el modo sin base compartida
 await c.route('**/config.js',r=>r.fulfill({contentType:'text/javascript',body:'const NUBE = null;'}));
 const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push(e.message));p.on('console',m=>m.type()==='error'&&p.errs.push(m.text()));await p.goto(url);await p.waitForTimeout(500);return{c,p}}
const go=(p,n)=>p.click(`#nav [data-go=${n}]`);
const CL='clave-de-prueba';async function crear(p){await p.fill('#clave',CL);await p.fill('#clave2',CL);await p.click('#admSi');await p.waitForSelector('#adm',{state:'hidden'})}
async function registrar(p,o){await go(p,'new');if(await p.isVisible('#adm'))await crear(p);await p.click('#gps');await p.waitForFunction(()=>document.querySelector('[name=direccion]').value,{timeout:8000});
 await p.check(`[name=estado][value=${o.estado}]`,{force:true});await p.check(`[name=acceso][value=${o.acceso}]`,{force:true});
 if(o.presion){await p.check('[name=metodo][value=calculado]',{force:true});await p.fill('[name=presion]',o.presion)}
 if(o.caudal){await p.check('[name=metodo][value=medido]',{force:true});await p.fill('[name=caudal]',o.caudal);if(o.reserva)await p.fill('[name=reserva]',o.reserva)}}
(async()=>{const b=await chromium.launch();
 let c,p;const cual=process.argv[2];
 if(cual!=='pc'){({c,p}=await ctx(b,{...devices['iPhone 13'],defaultBrowserType:undefined},'http://localhost:8088/'));
 await p.screenshot({path:out+'/i1-inicio.png'});a((await p.textContent('#empty')).includes('Agregar a inicio'));
 await registrar(p,{estado:'funcional',acceso:'publico',presion:'20'});await p.screenshot({path:out+'/i2-form.png'});
 await p.locator('#tiempo').scrollIntoViewIfNeeded();await p.screenshot({path:out+'/i3-form.png'});a.match(await p.textContent('#tiempo'),/1 min 20 s/);a.equal(await p.inputValue('[name=ciudad]'),'Popayán');
 await p.click('#guardarBtn');await p.waitForSelector('#llegar');await p.waitForTimeout(300);await p.screenshot({path:out+'/i4-detalle.png'});
 await c.setGeolocation({latitude:2.4460,longitude:-76.6010,accuracy:30});
 await registrarPick(p);
 await go(p,'near');await p.waitForSelector('.item .d',{timeout:20000});await p.screenshot({path:out+'/i5-cercano.png'});a.equal(await p.locator('.item').count(),1,'no funcional excluido');
 await p.reload();await p.waitForTimeout(500);await go(p,'list');a.equal(await p.locator('.item').count(),2,'persistencia IndexedDB');
 // modo de consulta tras reabrir
 await p.click('.item');await p.waitForSelector('#llegar');a.equal(await p.locator('#editar,#borrar').count(),0,'consulta sin editar');
 a.equal(await p.evaluate(()=>guardar({tanqueGal:5}).then(()=>'guardó',e=>e.message)),'solo administrador');
 await go(p,'data');a.equal(await p.locator('#imp,#tqok').count(),0,'consulta sin configurar');await p.screenshot({path:out+'/i7-consulta.png'});
 await go(p,'new');await p.fill('#clave','equivocada');await p.click('#admSi');await p.waitForFunction(()=>document.querySelector('#admErr').textContent.includes('incorrecta'));await p.screenshot({path:out+'/i8-clave.png'});a.equal(await p.isVisible('form.pad'),false);
 await p.fill('#clave',CL);await p.click('#admSi');await p.waitForSelector('form.pad');await p.click('#cancelar');
 await go(p,'data');await p.click('#admSalir');a.equal(await p.locator('#imp').count(),0);await p.click('#admEntrar');await p.click('#admNo');a.equal(await p.evaluate(()=>esAdmin),false,'cancelar no da permiso');
 await go(p,'data');await p.evaluate(()=>{delete Navigator.prototype.canShare});const[d]=await Promise.all([p.waitForEvent('download'),p.click('#exp')]);await d.saveAs('/tmp/copia-nueva.json');a(!/huella|admin/.test(fs.readFileSync('/tmp/copia-nueva.json','utf8')),'la copia no lleva la clave');a.equal(JSON.parse(fs.readFileSync('/tmp/copia-nueva.json')).hidrantes.length,2);
 a.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);
 await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();await p.waitForTimeout(500);await c.setOffline(true);await p.reload();await p.waitForTimeout(500);await go(p,'list');a.equal(await p.locator('.item').count(),2,'sin conexión');

 // calculadora en modo de consulta y sin conexión
 await go(p,'calc');await p.fill('[name=cap]','3.000');await p.selectOption('[name=capU]','l');await p.selectOption('[name=de]','');await p.fill('[name=q]','10');await p.selectOption('[name=qU]','lps');a.equal(await p.textContent('#kres .big'),'5 min');
 await p.fill('[name=cap]','1.000');await p.selectOption('[name=capU]','gal');await p.selectOption('[name=de]','prom');a.equal(await p.textContent('#kres .big'),'1 min 20 s');await p.selectOption('[name=qU]','gpm');a.equal(await p.textContent('#kres .big'),'1 min 20 s');await p.screenshot({path:out+'/i9-calc.png'});
 await p.fill('[name=q]','500');a.equal(await p.inputValue('[name=de]'),'');a.equal(await p.textContent('#kres .big'),'2 min');await p.fill('[name=q]','0');a.match(await p.textContent('#kres'),/mayores que cero/);
 a.equal(await p.evaluate(()=>document.documentElement.scrollWidth),390);await p.setViewportSize({width:320,height:568});a(await p.evaluate(()=>[...document.querySelectorAll('#nav button')].every(b=>b.scrollWidth<=b.clientWidth)),'menú en pantalla pequeña');await p.screenshot({path:out+'/i10-320.png'});
 console.log('iphone ok',p.errs);await c.close()}
 if(cual!=='iphone'){
 ({c,p}=await ctx(b,{viewport:{width:1280,height:800}},'http://127.0.0.1:47321/'));
 await go(p,'data');await p.click('#admEntrar');await crear(p);await p.setInputFiles('#file',__dirname+'/ejemplo-prueba.json');await p.waitForSelector('#toast.show');a.match(await p.textContent('#toast'),/2 nuevos/);
 await registrar(p,{estado:'funcional',acceso:'privado',caudal:'10',reserva:'5000'});a.match(await p.textContent('#cercaAviso'),/Ya hay un hidrante/);
 await p.fill('[name=codigo]','H-001');await p.click('#guardarBtn');a.match(await p.textContent('#err'),/ya existe/);await p.fill('[name=codigo]','H-003');await p.fill('[name=coord]','2,4400; -76,6100');
 await p.fill('[name=notas]','<img src=x onerror=alert(1)>');await p.click('#guardarBtn');await p.waitForSelector('#llegar');await p.waitForTimeout(400);await p.screenshot({path:out+'/p1-detalle.png'});a.match(await p.textContent('.time'),/6 min 19 s.*31 min 33 s/s);await p.click('#otra');a.equal(await p.textContent('#kres .big'),'6 min 19 s');await p.fill('[name=cap]','3.000');a.equal(await p.textContent('#kres .big'),'18 min 56 s');await p.screenshot({path:out+'/p3-calc.png'});
 await go(p,'list');await p.waitForTimeout(400);await p.screenshot({path:out+'/p2-lista.png'});await p.reload();await p.waitForTimeout(500);a.equal(await p.locator('.item').count(),3,'persistencia archivo');await go(p,'data');await p.click('#admEntrar');await p.fill('#clave',CL);await p.click('#admSi');await p.waitForSelector('#imp');await go(p,'list');
 await p.fill('#q','zzz');a.equal(await p.locator('.item').count(),0);await p.fill('#q','');
 await go(p,'data');const[x]=await Promise.all([p.waitForEvent('download'),p.click('#csv')]);await x.saveAs('/tmp/t.csv');console.log(fs.readFileSync('/tmp/t.csv','utf8'));
 await go(p,'list');await p.click('.item');await p.click('#borrar');await p.click('#dlgYes');await p.waitForTimeout(400);a.equal(await p.locator('.item').count(),2,'eliminar');
 await go(p,'new');await p.fill('[name=referencia]','x');await go(p,'list');a(await p.evaluate(()=>document.querySelector('#dlg').open));await p.click('#dlgNo');a(await p.isVisible('form'));
 console.log('pc ok',p.errs)}await b.close()})().catch(e=>{console.error(e);process.exit(1)});
async function registrarPick(p){await go(p,'new');await p.click('#ajustar');await p.mouse.move(200,300);await p.mouse.down();await p.mouse.move(120,220,{steps:5});await p.mouse.up();await p.waitForTimeout(500);await p.screenshot({path:out+'/i6-mapa.png'});await p.click('#pickOk');await p.waitForTimeout(1500);await p.check('[name=estado][value=nofuncional]',{force:true});await p.click('#guardarBtn');await p.waitForSelector('#llegar')}
