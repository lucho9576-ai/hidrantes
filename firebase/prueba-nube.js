const{chromium,devices}=require(process.env.PW),a=require('assert');const E='http://127.0.0.1:';
(async()=>{const mk=async m=>(await(await fetch(E+'9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({email:m,password:'secreta1',returnSecureToken:true})})).json());
const base=E+'8085/v1/projects/demo-hidrantes/databases/(default)/documents/';await fetch(E+'8085/emulator/v1/projects/demo-hidrantes/databases/(default)/documents',{method:'DELETE'});await fetch(E+'9099/emulator/v1/projects/demo-hidrantes/accounts',{method:'DELETE'});
const j=await mk('jefe@x.co');await mk('otro@x.co');await fetch(base+'admins?documentId='+j.localId,{method:'POST',headers:{authorization:'Bearer owner','content-type':'application/json'},body:'{"fields":{"activo":{"booleanValue":true}}}'});
const b=await chromium.launch(),errs=[];const {defaultBrowserType,...ip}=devices['iPhone 13'];
const abrir=async(o,antes)=>{const c=await b.newContext({...o,permissions:['geolocation'],geolocation:{latitude:2.4425,longitude:-76.606,accuracy:4}});await c.route(/openstreetmap/,r=>r.fulfill({json:{address:{road:'Calle 4',city:'Popayán'}}}));const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>/Content Security/.test(m.text())&&errs.push(m.text()));if(antes){await p.goto('http://localhost:8089/sw.js');await p.evaluate(antes)}await p.goto('http://localhost:8089/');await p.waitForFunction(()=>listo,{timeout:15000});return{c,p}};
const go=(p,n)=>p.click(`#nav [data-go=${n}]`);const entrar=async(p,m,k)=>{await p.fill('#correo',m);await p.fill('#clave',k);await p.click('#admSi')};
const viejo=()=>new Promise(ok=>{const r=indexedDB.open('hidrantes',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>{const t=r.result.transaction('kv','readwrite');t.objectStore('kv').put({hidrantes:[{id:'viejo-1',codigo:'H-001',lat:2.44,lng:-76.61,estado:'funcional',acceso:'publico',metodo:'medido',caudal:'10',unidad:'lps',lpm:600,creado:1,actualizado:1}]},'datos');t.oncomplete=()=>{r.result.close();ok()}}});
const A=await abrir(ip,viejo),V=await abrir({viewport:{width:1280,height:800}});const p=A.p,v=V.p;
await go(p,'new');await entrar(p,'jefe@x.co','mala');await p.waitForFunction(()=>/incorrectos/.test(document.querySelector('#admErr').textContent));
await entrar(p,'otro@x.co','secreta1');await p.waitForFunction(()=>/no es de admin/.test(document.querySelector('#admErr').textContent));a(!await p.evaluate(()=>esAdmin));
await entrar(p,'jefe@x.co','secreta1');await p.waitForSelector('form.pad');await p.click('#cancelar');
await go(p,'data');await p.click('#migrar');await v.waitForSelector('.item');a.match(await v.textContent('.item'),/H-001/);a.equal(await p.locator('#migrar').count(),0);
await go(p,'new');await p.click('#gps');await p.waitForFunction(()=>document.querySelector('[name=direccion]').value);a.equal(await p.inputValue('[name=codigo]'),'H-002');await p.click('#guardarBtn');await p.waitForSelector('#llegar');await v.waitForFunction(()=>document.querySelectorAll('.item').length===2);
// consulta: ni interfaz ni escritura directa
await v.click('.item');a.equal(await v.locator('#editar').count(),0);a.equal(await v.evaluate(()=>{esAdmin=true;return guardar({hidrantes:db.hidrantes.map(h=>({...h,codigo:'X'}))}).then(()=>'guardó',e=>e.code)}),'permission-denied');await v.reload();await v.waitForSelector('.item');a(!/X/.test(await v.textContent('#items')));
// sin conexión
await A.c.setOffline(true);await go(p,'data');await p.fill('#tq','1.500');await p.click('#tqok');await p.waitForFunction(()=>/Se enviará/.test(document.querySelector('#toast').textContent),{timeout:9000});await A.c.setOffline(false);await go(v,'data');await v.waitForFunction(()=>/1.500 galones/.test(document.querySelector('#panel').textContent),{timeout:25000});
// sesión y datos tras reabrir
await p.reload();await p.waitForFunction(()=>esAdmin&&listo);await go(p,'list');a.equal(await p.locator('.item').count(),2);
await go(p,'data');await p.screenshot({path:'/tmp/shots/n1.png'});await p.click('#admSalir');await p.waitForTimeout(300);a.equal(await p.locator('#imp').count(),0);await go(p,'new');await p.screenshot({path:'/tmp/shots/n2.png'});
console.log('nube ok',errs);await b.close()})().catch(e=>{console.error(e);process.exit(1)});
