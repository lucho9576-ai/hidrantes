'use strict';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const { fmtMin, minutos, fmtDist, distancia, ESTADO, ACCESO } = Core;
const POPAYAN = { lat: 2.4419, lng: -76.6063, zoom: 14 };
const panel = $('#panel');

/* ---------- Almacenamiento: archivo en el computador, IndexedDB en el celular ---------- */
const PC = location.hostname === '127.0.0.1';
const instalada = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const idb = (modo, op) => new Promise((ok, no) => {
  const a = indexedDB.open('hidrantes', 1);
  a.onupgradeneeded = () => a.result.createObjectStore('kv');
  a.onerror = () => no(a.error);
  a.onsuccess = () => {
    const t = a.result.transaction('kv', modo), q = op(t.objectStore('kv'));
    t.oncomplete = () => { a.result.close(); ok(q.result); };
    t.onabort = t.onerror = () => { a.result.close(); no(t.error); };
  };
});
const store = PC ? {
  async load() {
    const r = await fetch('/api/data', { cache: 'no-store' }); if (!r.ok) throw new Error('lectura');
    const t = await r.text(); return t ? JSON.parse(t) : {};
  },
  async save(o) {
    const r = await fetch('/api/data', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) });
    if (!r.ok) throw new Error('escritura');
  }
} : {
  load: async () => (await idb('readonly', k => k.get('datos'))) || {},
  save: o => idb('readwrite', k => k.put(o, 'datos'))
};
let db = { hidrantes: [], tanqueGal: 1000, admin: null }, listo = false, esAdmin = false;
const vivos = () => db.hidrantes.filter(h => !h.borrado);
let cola = Promise.resolve();
// Solo se acepta el cambio en pantalla si quedó escrito en disco.
const guardar = sig => cola = cola.catch(() => {}).then(async () => {
  if (!listo) throw new Error('sin datos');
  if (!esAdmin) throw new Error('solo administrador');
  if (NUBE) return nube.guardar(sig);
  const n = { version: 1, ...db, ...sig };
  await store.save(n); db = n; pintar();
  if (!PC && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
});
const errGuardar = () => toast(NUBE ? 'La base compartida no aceptó el cambio. Revise la conexión y que su cuenta sea de administrador.' : !PC ? 'No se pudo guardar. Revise el espacio libre del celular e intente de nuevo.' : 'No se pudo guardar. Cierre esta ventana, abra de nuevo el programa e intente otra vez.', true);

/* ---------- Administrador: sin su contraseña el programa queda en modo de consulta ---------- */
let admFin = null, fallos = 0, usado = Date.now();
function pedirClave(crear, titulo, texto) {
  $('#admTitulo').textContent = titulo; $('#admTexto').textContent = texto; $('#admErr').textContent = '';
  $('#clave').value = $('#clave2').value = ''; $('#clave').autocomplete = crear ? 'new-password' : 'current-password';
  $('#clave2Caja').style.display = crear ? '' : 'none'; $('#correoCaja').style.display = $('#olvido').style.display = NUBE ? '' : 'none'; $('#admSi').textContent = crear ? 'Guardar contraseña' : 'Entrar';
  $('#adm').showModal(); (NUBE && !$('#correo').value ? $('#correo') : $('#clave')).focus();
  return new Promise(ok => { admFin = ok; $('#admForm').onsubmit = e => { e.preventDefault(); validarClave(crear); }; });
}
async function validarClave(crear) {
  const c = $('#clave').value, b = $('#admSi'), mal = t => { $('#admErr').textContent = t; };
  if (b.disabled) return;
  if (crear && c.length < 6) return mal('Use al menos 6 caracteres.');
  if (crear && c !== $('#clave2').value) return mal('Las dos contraseñas no coinciden.');
  if (NUBE && (!$('#correo').value.trim() || !c)) return mal('Escriba el correo y la contraseña.');
  b.disabled = true; mal('');
  try {
    if (NUBE) {
      try { if (!await nube.entrar($('#correo').value.trim(), c)) return mal('Esta cuenta no es de administrador.'); }
      catch (e) {
        $('#clave').value = '';
        return mal(e.code === 'auth/network-request-failed' || e.code === 'unavailable' ? 'Sin conexión. Para entrar se necesita internet.' : e.code === 'auth/too-many-requests' ? 'Demasiados intentos. Espere unos minutos.' : 'Correo o contraseña incorrectos.');
      }
    } else
    if (crear) {
      const previo = esAdmin, admin = await Core.crearClave(c);
      esAdmin = true;
      try { await guardar({ admin }); } catch { esAdmin = previo; return mal('No se pudo guardar la contraseña. Intente de nuevo.'); }
    } else if (!await Core.probarClave(c, db.admin)) {
      await new Promise(r => setTimeout(r, Math.min(30000, 500 * 2 ** fallos++)));
      $('#clave').value = ''; return mal('Contraseña incorrecta.');
    }
    fallos = 0; esAdmin = true; usado = Date.now(); cerrarAdm(true);
  } finally { b.disabled = false; }
}
function cerrarAdm(v) { const f = admFin; admFin = null; $('#clave').value = $('#clave2').value = ''; if ($('#adm').open) $('#adm').close(); if (f) f(v); }
$('#admNo').onclick = () => cerrarAdm(false);
$('#olvido').onclick = async () => {
  const c = $('#correo').value.trim(); if (!c) { $('#admErr').textContent = 'Escriba primero su correo.'; return; }
  try { await FB.sendPasswordResetEmail(nube.auth, c); } catch (e) { if (e.code === 'auth/network-request-failed') { $('#admErr').textContent = 'Sin conexión.'; return; } }
  $('#admErr').textContent = 'Si ese correo es de administrador, recibirá un mensaje para cambiar la contraseña.';
};
$('#adm').onclose = () => cerrarAdm(false);
// Devuelve true si quien usa el programa es el administrador; si no lo es, pide la contraseña.
async function exigirAdmin() {
  if (!listo) return false;
  if (esAdmin) return true;
  if ($('#adm').open) return false;
  return db.admin || NUBE ? pedirClave(false, 'Solo el administrador', 'Escriba la contraseña para hacer cambios.')
    : pedirClave(true, 'Cree la contraseña de administrador', 'Con ella se registran, editan y eliminan hidrantes y se cambia la configuración en este equipo. Anótela: no se puede recuperar.');
}
function salirAdmin(m) { esAdmin = false; if (NUBE) FB.signOut(nube.auth).catch(() => {}); if (vista === 'data') verDatos(); else if (vista === 'detail') ver(sel); toast(m); }
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (Date.now() - usado > 18e5) revisarSesion(); usado = Date.now(); }, true);
// Tras 30 minutos sin uso se cierra la sesión, salvo que haya un formulario abierto.
function revisarSesion() { if (!NUBE && esAdmin && vista !== 'form' && !$('#dlg').open && Date.now() - usado > 18e5) salirAdmin('Sesión de administrador cerrada por inactividad'); }
setInterval(revisarSesion, 30000);

/* ---------- Base compartida (Firebase): todos consultan, solo el administrador escribe ---------- */
const nube = {
  local: [], pendientes: 0, conectada: false,
  iniciar() {
    const app = FB.initializeApp(NUBE);
    this.auth = FB.initializeAuth(app, { persistence: FB.indexedDBLocalPersistence });
    this.fs = FB.initializeFirestore(app, { localCache: FB.persistentLocalCache({ tabManager: FB.persistentMultipleTabManager() }) });
    if (NUBE.emulador) { FB.connectAuthEmulator(this.auth, 'http://127.0.0.1:9099', { disableWarnings: true }); FB.connectFirestoreEmulator(this.fs, '127.0.0.1', 8085); }
    let primera = true;
    FB.onSnapshot(FB.collection(this.fs, 'hidrantes'), { includeMetadataChanges: true }, s => {
      db.hidrantes = s.docs.map(d => Core.limpiar(d.data())).filter(Boolean);
      this.conectada = !s.metadata.fromCache; this.pendientes = s.docs.filter(d => d.metadata.hasPendingWrites).length;
      listo = true; refrescarVista(primera && db.hidrantes.length > 0); if (db.hidrantes.length) primera = false;
    }, () => { listo = true; toast('No se pudo leer la base compartida. Revise la conexión y abra de nuevo el programa.', true); refrescarVista(false); });
    FB.onSnapshot(FB.doc(this.fs, 'config', 'general'), s => { const g = s.exists() && s.data().tanqueGal; if (g > 0) { db.tanqueGal = g; refrescarVista(false); } }, () => {});
    FB.onAuthStateChanged(this.auth, async u => {
      if (!u) { if (esAdmin) { esAdmin = false; refrescarVista(false); } return; }
      try { if (await this.esAdmin(u)) { esAdmin = true; refrescarVista(false); } } catch { /* sin conexión y sin copia local: sigue en consulta */ }
    });
  },
  esAdmin(u) { return FB.getDoc(FB.doc(this.fs, 'admins', u.uid)).then(d => d.exists()); },
  async entrar(correo, clave) {
    const c = await FB.signInWithEmailAndPassword(this.auth, correo, clave);
    if (await this.esAdmin(c.user)) return true;
    await FB.signOut(this.auth); return false;
  },
  // Escribe solo lo que cambió. Sin conexión queda en cola en este equipo y se envía después.
  async guardar({ hidrantes, tanqueGal }) {
    const antes = new Map(db.hidrantes.map(h => [h.id, h])), cambios = (hidrantes || []).filter(h => antes.get(h.id) !== h), envios = [];
    for (let i = 0; i < cambios.length; i += 400) {
      const b = FB.writeBatch(this.fs);
      for (const h of cambios.slice(i, i + 400)) b.set(FB.doc(this.fs, 'hidrantes', h.id), h);
      envios.push(b.commit());
    }
    if (tanqueGal) { const b = FB.writeBatch(this.fs); b.set(FB.doc(this.fs, 'config', 'general'), { tanqueGal }); envios.push(b.commit()); }
    let espera = true;
    const todo = Promise.all(envios).then(() => true);
    todo.catch(() => { if (!espera) toast('La base compartida rechazó un cambio hecho sin conexión. Revise el registro e intente de nuevo.', true); });
    const r = await Promise.race([todo, new Promise(ok => setTimeout(ok, 5000, false))]);
    espera = false;
    if (hidrantes) db.hidrantes = hidrantes;
    if (tanqueGal) db.tanqueGal = tanqueGal;
    pintar();
    if (!r) setTimeout(() => toast('Guardado en este equipo. Se enviará a la base compartida cuando haya conexión.'), 50);
  }
};
// Redibuja lo que está en pantalla sin tocar formularios ni lo que se esté escribiendo.
function refrescarVista(encuadrar) {
  pintar();
  if (vista === 'list' && $('#items')) items();
  else if (vista === 'data' && !(document.activeElement && document.activeElement.id === 'tq')) { const y = panel.scrollTop; verDatos(); panel.scrollTop = y; }
  else if (vista === 'emer') resultadosE();
  else if (vista === 'detail' && sel) { const y = panel.scrollTop; ver(sel, false, true); panel.scrollTop = y; }
  if (encuadrar && vista === 'emer') encuadrarE();
  else if (encuadrar && vista !== 'form' && vista !== 'detail') encuadre();
}
function encuadre() { const l = vivos(); if (l.length) map.fitBounds(l.map(h => [h.lat, h.lng]), { padding: [50, 50], maxZoom: 16 }); }

let tt;
function toast(m, err) { const t = $('#toast'); t.textContent = m; t.className = 'show' + (err ? ' err' : ''); clearTimeout(tt); tt = setTimeout(() => t.className = '', err ? 8000 : 4000); }

/* ---------- Mapa ---------- */
const map = L.map('map', { zoomControl: false }).setView([POPAYAN.lat, POPAYAN.lng], POPAYAN.zoom);
L.control.zoom({ position: 'topright', zoomInTitle: 'Acercar', zoomOutTitle: 'Alejar' }).addTo(map);
map.attributionControl.setPrefix('');
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© colaboradores de OpenStreetMap' }).addTo(map);
const grupo = L.markerClusterGroup({ maxClusterRadius: 45, showCoverageOnHover: false, disableClusteringAtZoom: 17, iconCreateFunction: c => L.divIcon({ html: String(c.getChildCount()), className: 'cl', iconSize: [42, 42] }) }).addTo(map);
const COLOR = { funcional: '#19713f', nofuncional: '#b4261a', sinverificar: '#5a6874' };
const GLIFO = { funcional: '<path d="M9 16.500l5 5 9-10"/>', nofuncional: '<path d="M10 10l12 12M22 10 10 22"/>', sinverificar: '<path d="M12 12.500a4 4 0 1 1 5.500 3.700c-1 .5-1.500 1-1.500 2.300M16 23v.1"/>' };
const svg = (h, sel) => `<svg viewBox="0 0 32 32" width="${sel ? 40 : 32}" height="${sel ? 40 : 32}">${h.acceso === 'privado' ? `<rect x="2" y="2" width="28" height="28" rx="4" fill="${COLOR[h.estado]}" stroke="#fff" stroke-width="2.500"/>` : `<circle cx="16" cy="16" r="14" fill="${COLOR[h.estado]}" stroke="#fff" stroke-width="2.500"/>`}<g fill="none" stroke="#fff" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round">${GLIFO[h.estado]}</g></svg>`;
const nombre = h => h.codigo || 'Sin código';
let sel = null;
function pintar() {
  grupo.clearLayers();
  grupo.addLayers(filtrados().map(h => {
    const s = h.id === sel, t = s ? 40 : 32;
    return L.marker([h.lat, h.lng], { icon: L.divIcon({ html: svg(h, s), className: 'pin', iconSize: [t, t] }), title: `${nombre(h)}, ${ESTADO[h.estado]}, ${ACCESO[h.acceso]}`, keyboard: true, zIndexOffset: s ? 1000 : 0 }).on('click', () => ver(h.id));
  }));
  document.body.classList.toggle('isempty', listo && !vivos().length);
}
let yo = null, capaYo = L.layerGroup().addTo(map);
function marcarYo(p) {
  yo = p; capaYo.clearLayers();
  L.circle([p.lat, p.lng], { radius: p.precision, color: '#0a6ebd', weight: 1, fillOpacity: .12, interactive: false }).addTo(capaYo);
  L.circleMarker([p.lat, p.lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#0a6ebd', fillOpacity: 1, interactive: false }).addTo(capaYo);
}

/* ---------- GPS: escucha varios segundos y conserva la lectura más precisa ---------- */
let gps = null;
function pararGPS() { if (gps) gps.fin(); }
function ubicar({ meta = 5, tope = 25000, paso } = {}) {
  pararGPS();
  return new Promise((ok, no) => {
    if (!navigator.geolocation) return no(new Error('Este equipo no ofrece ubicación.'));
    let mejor = null, hecho = false, w, t, ultimo = '';
    const fin = () => {
      if (hecho) return; hecho = true;
      navigator.geolocation.clearWatch(w); clearTimeout(t); if (gps === yoMismo) gps = null;
      mejor ? ok(mejor) : no(new Error(ultimo || 'No llegó señal de ubicación. Salga a cielo abierto e intente de nuevo.'));
    };
    const yoMismo = gps = { fin };
    t = setTimeout(fin, tope);
    w = navigator.geolocation.watchPosition(p => {
      const c = p.coords;
      if (hecho || (mejor && c.accuracy >= mejor.precision)) return;
      mejor = { lat: c.latitude, lng: c.longitude, precision: c.accuracy };
      marcarYo(mejor); if (paso) paso(mejor);
      if (c.accuracy <= meta) fin();
    }, e => {
      if (e.code === 1) { ultimo = !PC ? (iOS ? 'No hay permiso de ubicación. En el iPhone abra Ajustes > Privacidad y seguridad > Localización > Sitios web de Safari, elija «Al usar la app» y active «Ubicación exacta».' : 'No hay permiso de ubicación. Actívelo en los ajustes del navegador para este sitio.') : 'No hay permiso de ubicación. Actívelo en Windows (Configuración > Privacidad > Ubicación) y acéptelo en esta ventana.'; fin(); }
      else ultimo = 'No se pudo obtener la ubicación. Revise que el GPS esté encendido.';
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: tope });
  });
}
$('#locate').onclick = async () => {
  toast('Buscando su ubicación…');
  try { const p = await ubicar({ meta: 20, tope: 15000 }); map.setView([p.lat, p.lng], 18); toast(`Precisión aproximada: ${Math.round(p.precision)} m`); }
  catch (e) { toast(e.message, true); }
};

/* ---------- Direcciones (Nominatim, máximo una consulta por segundo) ---------- */
let prox = 0;
async function nomi(ruta, q) {
  const espera = Math.max(0, prox - Date.now()); prox = Date.now() + espera + 1100;
  if (espera) await new Promise(r => setTimeout(r, espera));
  const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/${ruta}?` + new URLSearchParams({ format: 'jsonv2', addressdetails: '1', 'accept-language': 'es', ...q }), { signal: c.signal });
    if (!r.ok) throw new Error(); return await r.json();
  } finally { clearTimeout(t); }
}
async function direccionDe(lat, lng) {
  const a = (await nomi('reverse', { lat, lon: lng, zoom: 18 })).address || {};
  const via = a.road || a.pedestrian || a.footway || a.path || '', barrio = a.neighbourhood || a.suburb || a.quarter || a.city_district || a.village || '';
  return { direccion: [via + (via && a.house_number ? ' # ' + a.house_number : ''), barrio].filter(Boolean).join(', '), ciudad: (a.city || a.town || a.municipality || a.village || a.county || '').replace(/^Perímetro Urbano (de )?/i, ''), exacta: !!(via && a.house_number) };
}

/* ---------- Vistas ---------- */
const F = { q: '', estado: '', acceso: '', cerca: null };
let vista = 'list', pila = 'map';
const movil = () => matchMedia('(max-width:760px)').matches;
function filtrados() {
  const n = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), q = n(F.q.trim());
  let l = vivos().filter(h => (!F.estado || h.estado === F.estado) && (!F.acceso || h.acceso === F.acceso) && (!q || n([h.codigo, h.direccion, h.ciudad, h.referencia].join(' ')).includes(q)));
  if (F.cerca) l = l.filter(h => h.estado !== 'nofuncional').map(h => [distancia(F.cerca, h), h]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  else l.sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
  return l;
}
function mostrar(v) {
  if (v !== 'form') pararGPS();
  vista = v; document.body.dataset.view = v; document.body.classList.remove('picking');
  for (const b of document.querySelectorAll('#nav button')) b.classList.toggle('on', b.dataset.go === ({ form: 'new', detail: pila }[v] || v));
  panel.scrollTop = 0;
  setTimeout(() => map.invalidateSize(), 0);
}
function opciones(o, v, todo) { return `<option value="">${todo}</option>` + Object.entries(o).map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join(''); }
function verLista() {
  pila = 'list'; sel = null; mostrar('list');
  panel.innerHTML = `<div class="filters"><input type="search" id="q" aria-label="Buscar" placeholder="Código, dirección o lugar" value="${esc(F.q)}">
   <div class="row"><select id="fe" aria-label="Estado">${opciones(ESTADO, F.estado, 'Todo estado')}</select><select id="fa" aria-label="Acceso">${opciones(ACCESO, F.acceso, 'Todo acceso')}</select></div>
   <div id="cercaNota"></div></div><div id="items"></div>`;
  $('#q').oninput = e => { F.q = e.target.value; items(); pintar(); };
  $('#fe').onchange = e => { F.estado = e.target.value; items(); pintar(); };
  $('#fa').onchange = e => { F.acceso = e.target.value; items(); pintar(); };
  items(); pintar();
}
function items() {
  const l = filtrados(), tot = vivos().length, c = $('#items');
  $('#cercaNota').innerHTML = F.cerca ? `<div class="note">${esc(F.cerca.texto)} Distancias en línea recta. No incluye los no funcionales. <button class="back" id="xcerca">Ver todos</button></div>` : '<button class="btn wide" id="cercaDeMi" style="margin-top:8px">Más cercanos a mí</button>';
  if (F.cerca) $('#xcerca').onclick = () => { F.cerca = null; verLista(); }; else $('#cercaDeMi').onclick = cercano;
  c.innerHTML = l.slice(0, 300).map(h => `<button class="item" data-id="${esc(h.id)}"><span class="ic">${svg(h)}</span><span class="b"><b>${esc(nombre(h))}</b><span>${esc(h.direccion || Core.fmtCoord(h.lat, h.lng))}</span><span class="mut small">${ESTADO[h.estado]} · ${ACCESO[h.acceso]}${h.lpm ? ' · ' + fmtMin(minutos(db.tanqueGal, h.lpm)) + ' de llenado' : ''}</span></span>${F.cerca ? `<span class="d">${fmtDist(distancia(F.cerca, h))}</span>` : ''}</button>`).join('')
    + (l.length > 300 ? `<p class="pad mut">Se muestran 300 de ${l.length}. Use la búsqueda para acotar.</p>` : '')
    + (l.length ? '' : `<p class="pad mut">${tot ? 'Ningún hidrante coincide con la búsqueda.' : 'Aún no hay hidrantes. Toque «Registrar» para guardar el primero.'}</p>`)
    + (F.q.trim().length > 3 ? `<div class="pad"><button class="btn wide" id="ir">Buscar «${esc(F.q.trim())}» en el mapa</button></div>` : '');
  for (const b of c.querySelectorAll('.item')) b.onclick = () => ver(b.dataset.id, true);
  if ($('#ir')) $('#ir').onclick = async e => {
    e.target.disabled = true;
    try {
      const b = map.getBounds().pad(1), r = await nomi('search', { q: F.q.trim(), limit: 1, countrycodes: 'co', viewbox: [b.getWest(), b.getNorth(), b.getEast(), b.getSouth()].join() });
      if (!r.length) toast('No se encontró ese lugar.', true);
      else { map.setView([+r[0].lat, +r[0].lon], 17); toast(r[0].display_name); if (movil()) { F.q = ''; irMapa(); } }
    } catch { toast('No se pudo buscar. Revise la conexión a internet.', true); }
    e.target.disabled = false;
  };
}
function irMapa() { pila = 'map'; sel = null; mostrar('map'); pintar(); }
async function cercano() {
  toast('Buscando su ubicación…');
  try { const p = await ubicar({ meta: 25, tope: 15000 }); F.cerca = { ...p, texto: `Ordenados desde su ubicación (precisión ${Math.round(p.precision)} m).` }; }
  catch (e) { const c = map.getCenter(); F.cerca = { lat: c.lat, lng: c.lng, texto: `${e.message} Se ordenó desde el centro del mapa.` }; }
  F.q = F.estado = F.acceso = ''; verLista();
  const l = filtrados()[0]; if (l) map.fitBounds([[F.cerca.lat, F.cerca.lng], [l.lat, l.lng]], { padding: [60, 60], maxZoom: 18 });
}
const fecha = s => s ? s.split('-').reverse().join('/') : '';
function ver(id, centrar, quieto) {
  const h = vivos().find(x => x.id === id); if (!h) return verLista();
  if (vista !== 'detail') pila = vista === 'map' || vista === 'emer' ? vista : 'list';
  sel = id; mostrar('detail'); pintar();
  const t = minutos(db.tanqueGal, h.lpm), dur = minutos(h.reservaGal, h.lpm);
  panel.innerHTML = `<div class="pad"><button class="back" id="volver">‹ Volver</button><h1>${esc(nombre(h))}</h1>
   <p style="margin:4px 0">${esc(h.direccion || 'Dirección sin registrar')}${h.ciudad ? ', ' + esc(h.ciudad) : ''}${h.direccion && !h.direccionVerificada ? '<br><span class="mut small">Dirección aproximada, sin confirmar en el sitio</span>' : ''}</p>
   <div class="chips"><span class="chip ${{ funcional: 'ok', nofuncional: 'bad' }[h.estado] || ''}">${ESTADO[h.estado]}</span><span class="chip">${ACCESO[h.acceso]}</span></div>
   <div class="row"><a class="btn primary" id="llegar" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&amp;destination=${h.lat},${h.lng}">Cómo llegar</a>${esAdmin ? '<button class="btn" id="editar">Editar</button>' : ''}</div>
   <div class="time">${t ? `<div class="big">${fmtMin(t)}</div><div>para llenar un tanque de ${db.tanqueGal.toLocaleString('es-CO')} galones</div><div class="mut small">Caudal ${h.metodo === 'medido' ? 'medido' : 'calculado'}: ${(h.lpm / 60).toFixed(1).replace('.', ',')} L/s (${Math.round(h.lpm / Core.LPM_POR_GPM)} gpm)</div>${dur ? `<div style="margin-top:8px"><b>${fmtMin(dur)}</b> de suministro con su reserva de ${Math.round(h.reservaGal).toLocaleString('es-CO')} galones</div>` : ''}${h.estado === 'nofuncional' ? '<div class="note warn">Registrado como no funcional: este tiempo no aplica hoy.</div>' : ''}` : '<b>Tiempo de abastecimiento sin dato</b><div class="mut small">El administrador puede agregar el caudal o la presión.</div>'}${t ? '<button class="btn wide" id="otra" style="margin-top:10px">Calcular para otra unidad</button>' : ''}</div>
   <dl><div><dt>Coordenadas</dt><dd>${Core.fmtCoord(h.lat, h.lng)}<br>${esc(Core.fmtGMS(h.lat, h.lng))}${h.precision ? `<br><span class="mut small">Precisión del GPS al registrar: ${Math.round(h.precision)} m</span>` : ''}</dd></div>
   ${h.referencia ? `<div><dt>Punto de referencia</dt><dd>${esc(h.referencia)}</dd></div>` : ''}
   <div><dt>Última inspección</dt><dd>${fecha(h.inspeccion) || 'Sin registrar'}</dd></div>
   ${h.notas ? `<div><dt>Observaciones</dt><dd>${esc(h.notas)}</dd></div>` : ''}</dl>
   ${esAdmin ? '<button class="btn danger wide" id="borrar">Eliminar hidrante</button>' : ''}</div>`;
  $('#volver').onclick = atras;
  if (t) $('#otra').onclick = () => verCalculo(h.id);
  if (esAdmin) $('#editar').onclick = async () => { if (await exigirAdmin()) formulario(h); };
  if (esAdmin) $('#borrar').onclick = () => {
    $('#dlgText').textContent = `¿Eliminar ${nombre(h)}? No se puede deshacer.`; $('#dlg').showModal();
    $('#dlgYes').onclick = async () => { $('#dlg').close(); try { await guardar({ hidrantes: db.hidrantes.map(x => x.id === id ? { ...x, borrado: true, actualizado: Date.now() } : x) }); volver(); toast('Hidrante eliminado'); } catch { errGuardar(); } };
  };
  const z = Math.max(map.getZoom(), centrar ? 17 : 0);
  if (!quieto) setTimeout(() => { if (sel !== id) return; map.setView([h.lat, h.lng], z, { animate: false }); if (movil()) map.panBy([0, panel.offsetHeight / 2], { animate: false }); }, 30);
}
$('#dlgNo').onclick = () => $('#dlg').close();
function volver() { if (pila === 'emer') return verEmergencia(); pila === 'map' && movil() ? irMapa() : verLista(); }

/* ---------- Registro y edición ---------- */
let sucio = false;
const siguiente = () => { let m = 0; for (const h of vivos()) { const x = /^H-(\d+)$/.exec(h.codigo); if (x) m = Math.max(m, +x[1]); } return 'H-' + String(m + 1).padStart(3, '0'); };
const seg = (n, o, v) => `<div class="seg" role="radiogroup">${Object.entries(o).map(([k, t]) => `<label><input type="radio" name="${n}" value="${k}"${k === v ? ' checked' : ''}>${t}</label>`).join('')}</div>`;
const select = (n, o, v) => `<select name="${n}">${o.map(([k, t]) => `<option value="${k}"${k === String(v) ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
function formulario(h) {
  const nuevo = !h, hoy = new Date(), local = new Date(hoy - hoy.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const d = h ? { ...h } : { codigo: siguiente(), ciudad: '', direccion: '', referencia: '', estado: 'sinverificar', acceso: 'sinverificar', metodo: 'sindato', unidad: 'lps', diametro: '2.5', coef: '0.9', bocas: '1', caudal: '', presion: '', inspeccion: local, notas: '' };
  sucio = false; mostrar('form');
  panel.innerHTML = `<form class="pad" novalidate autocomplete="off"><h1 style="margin-bottom:16px">${nuevo ? 'Registrar hidrante' : 'Editar ' + esc(nombre(h))}</h1>
  <fieldset><legend>Ubicación</legend>
   <button type="button" class="btn ${nuevo ? 'primary' : ''} wide" id="gps">Tomar ubicación del GPS</button>
   <div class="note" id="gpsNota">${nuevo ? 'Ubíquese junto al hidrante, a cielo abierto.' : ''}</div>
   <label class="f">Coordenadas (latitud, longitud)<input type="text" name="coord" value="${d.lat != null ? Core.fmtCoord(d.lat, d.lng) : ''}" placeholder="2.441900, -76.606300"></label>
   <button type="button" class="btn wide" id="ajustar" style="margin-top:10px">Ajustar punto en el mapa</button>
   <div class="note warn" id="cercaAviso"></div>
   <label class="f">Dirección<input type="text" name="direccion" maxlength="200" value="${esc(d.direccion)}" placeholder="Calle 5 # 4-33, Centro"></label>
   <div class="note" id="dirNota"></div>
   <label style="display:flex;gap:10px;align-items:center;min-height:48px"><input type="checkbox" name="direccionVerificada" style="width:22px;height:22px;flex:none"${d.direccionVerificada ? ' checked' : ''}>Confirmé la dirección en el sitio</label>
   <button type="button" class="btn wide" id="buscarDir">Buscar dirección con las coordenadas</button>
   <label class="f">Ciudad o municipio<input type="text" name="ciudad" maxlength="80" value="${esc(d.ciudad)}" placeholder="Popayán"></label>
   <label class="f">Punto de referencia<input type="text" name="referencia" maxlength="300" value="${esc(d.referencia)}" placeholder="Esquina, frente al parque"></label></fieldset>
  <fieldset><legend>¿Funciona?</legend>${seg('estado', { funcional: 'Funcional', nofuncional: 'No funcional', sinverificar: 'Sin verificar' }, d.estado)}</fieldset>
  <fieldset><legend>¿Es público?</legend>${seg('acceso', { publico: 'Público', privado: 'Privado', sinverificar: 'Sin verificar' }, d.acceso)}</fieldset>
  <fieldset><legend>Capacidad de abastecimiento</legend>${seg('metodo', { medido: 'Tengo el caudal', calculado: 'Tengo la presión', sindato: 'Sin dato' }, d.metodo)}
   <div id="mMedido" class="row"><label class="f">Caudal<input type="text" inputmode="decimal" name="caudal" value="${esc(d.caudal)}"></label><label class="f">Unidad${select('unidad', [['lps', 'L/s'], ['gpm', 'gpm'], ['lpm', 'L/min']], d.unidad)}</label></div>
   <div id="mCalc"><label class="f">Presión del chorro con tubo pitot (psi)<input type="text" inputmode="decimal" name="presion" value="${esc(d.presion)}"></label>
    <div class="row"><label class="f">Diámetro de la boca (pulgadas)<input type="text" inputmode="decimal" name="diametro" value="${esc(d.diametro)}"></label><label class="f">Bocas abiertas${select('bocas', [['1', '1'], ['2', '2'], ['3', '3']], d.bocas)}</label></div>
    <label class="f">Forma de la salida${select('coef', [['0.9', 'Redondeada y lisa (0,90)'], ['0.8', 'Borde recto (0,80)'], ['0.7', 'Entrante en el cuerpo (0,70)']], d.coef)}</label>
    <p class="mut small">Mida con el agua saliendo. La presión con el hidrante cerrado no sirve para este cálculo.</p></div>
   <label class="f" id="mRes">Reserva del tanque que lo alimenta, si depende de uno (galones)<input type="text" inputmode="decimal" name="reserva" value="${d.reservaGal ?? ''}"></label>
   <div class="note" id="tiempo"></div></fieldset>
  <fieldset><legend>Identificación</legend><label class="f">Código<input type="text" name="codigo" maxlength="40" value="${esc(d.codigo)}"></label>
   <label class="f">Última inspección<input type="date" name="inspeccion" value="${esc(d.inspeccion)}"></label>
   <label class="f">Observaciones<textarea name="notas" maxlength="1000">${esc(d.notas)}</textarea></label></fieldset>
  <div class="actions"><div class="note err" id="err" style="margin:0 0 10px"></div><div class="row"><button type="button" class="btn" id="cancelar">Cancelar</button><button class="btn primary" id="guardarBtn">Guardar</button></div></div></form>`;
  const f = $('form', panel), v = n => f.elements[n].value, nota = (id, t, k) => { const e = $(id); if (e) { e.textContent = t; if (k !== undefined) e.className = 'note ' + k; } };
  let precision = d.precision || null, autoDir = !d.direccion, vig = f;
  const activo = () => vig.isConnected;
  const caudal = () => {
    if (v('metodo') === 'medido') { const q = Core.num(v('caudal')); return q > 0 ? q * Core.UNIDADES[v('unidad')] : null; }
    if (v('metodo') === 'calculado') { const p = Core.num(v('presion')), di = Core.num(v('diametro')); return p > 0 && di > 0 ? Core.caudalPitot(di, p, +v('coef'), +v('bocas')) : null; }
    return null;
  };
  const refrescar = () => {
    const m = v('metodo'); $('#mMedido').style.display = m === 'medido' ? '' : 'none'; $('#mCalc').style.display = m === 'calculado' ? '' : 'none'; $('#mRes').style.display = m === 'sindato' ? 'none' : '';
    const q = caudal(), r = Core.cantidad(v('reserva'));
    nota('#tiempo', q ? `Llena ${db.tanqueGal.toLocaleString('es-CO')} galones en ${fmtMin(minutos(db.tanqueGal, q))} (${(q / 60).toFixed(1).replace('.', ',')} L/s).` + (r > 0 ? ` La reserva dura ${fmtMin(minutos(r, q))}.` : '') : '');
    const c = Core.leerCoord(v('coord')), o = c && vivos().filter(x => !h || x.id !== h.id).map(x => [distancia(c, x), x]).sort((a, b) => a[0] - b[0])[0];
    nota('#cercaAviso', o && o[0] < 15 ? `Ya hay un hidrante a ${fmtDist(o[0])}: ${nombre(o[1])}. Revise que no sea el mismo.` : '');
  };
  let pedido = 0;
  const buscarDir = async forzar => {
    const c = Core.leerCoord(v('coord'));
    if (!c) return nota('#dirNota', 'Primero indique las coordenadas.');
    if (!forzar && !autoDir) return;
    const n = ++pedido; nota('#dirNota', 'Buscando dirección…');
    try {
      const a = await direccionDe(c.lat, c.lng);
      if (!activo() || n !== pedido) return;
      if (!forzar && !autoDir) return nota('#dirNota', '');
      if (a.direccion) { f.elements.direccion.value = a.direccion; f.elements.direccionVerificada.checked = false; autoDir = true; }
      if (a.ciudad) f.elements.ciudad.value = a.ciudad;
      nota('#dirNota', !a.direccion ? 'El mapa no tiene dirección para este punto. Escríbala como aparece en la placa más cercana.' : a.exacta ? 'Dirección del mapa. Compárela con la placa más cercana.' : 'El mapa solo conoce la vía. Complete el número con la placa más cercana.');
    } catch { if (activo() && n === pedido) nota('#dirNota', 'Sin conexión para buscar la dirección. Escríbala o búsquela después: las coordenadas ya bastan para guardar.'); }
  };
  f.oninput = e => { sucio = true; if (e.target.name === 'direccion') autoDir = false; if (e.target.name === 'coord') precision = null; refrescar(); };
  f.elements.coord.onchange = () => { const c = Core.leerCoord(v('coord')); if (c) { map.setView([c.lat, c.lng], 18); buscarDir(); } };
  $('#gps').onclick = async e => {
    const b = e.target;
    if (gps) return pararGPS();
    b.textContent = 'Usar la lectura actual'; nota('#gpsNota', 'Buscando satélites…', '');
    try {
      const p = await ubicar({ paso: p => activo() && nota('#gpsNota', `Mejorando… precisión de ${Math.round(p.precision)} m`) });
      if (!activo()) return;
      sucio = true; f.elements.coord.value = Core.fmtCoord(p.lat, p.lng); precision = p.precision; map.setView([p.lat, p.lng], 18);
      nota('#gpsNota', p.precision > 20 ? `Precisión de ${Math.round(p.precision)} m, es baja. ${iOS && p.precision > 500 ? 'Active «Ubicación exacta» en Ajustes > Privacidad y seguridad > Localización > Sitios web de Safari.' : ''} Repita a cielo abierto o ajuste el punto en el mapa.` : `Ubicación tomada con precisión de ${Math.round(p.precision)} m.`, p.precision > 20 ? 'warn' : '');
      refrescar(); buscarDir();
    } catch (x) { if (activo()) nota('#gpsNota', x.message, 'err'); }
    if (activo()) b.textContent = 'Tomar ubicación del GPS';
  };
  $('#ajustar').onclick = () => {
    pararGPS();
    $('#pickbar p').textContent = 'Mueva el mapa hasta que la cruz quede sobre el hidrante.';
    const c = Core.leerCoord(v('coord')); document.body.classList.add('picking'); map.invalidateSize();
    if (c) map.setView([c.lat, c.lng], 19, { animate: false });
    $('#pickCancel').onclick = finPick;
    $('#pickOk').onclick = () => { const p = map.getCenter(); f.elements.coord.value = Core.fmtCoord(p.lat, p.lng); precision = null; sucio = true; finPick(); nota('#gpsNota', 'Punto ajustado a mano en el mapa.', ''); refrescar(); buscarDir(); };
  };
  $('#buscarDir').onclick = () => buscarDir(true);
  $('#cancelar').onclick = () => salirForm(() => h ? ver(h.id) : volver());
  f.onsubmit = async e => {
    e.preventDefault(); pararGPS();
    const c = Core.leerCoord(v('coord')), q = caudal(), mal = (t, n) => { nota('#err', t); if (n) f.elements[n].focus(); };
    if (!c) return mal('Falta la ubicación: tome el GPS, escriba coordenadas válidas o ajuste el punto en el mapa.', 'coord');
    if (v('metodo') === 'medido' && !q) return mal('Escriba un caudal mayor que cero o elija «Sin dato».', 'caudal');
    if (v('metodo') === 'calculado' && !q) return mal('Escriba presión y diámetro mayores que cero o elija «Sin dato».', 'presion');
    if (v('metodo') !== 'sindato' && v('reserva').trim() && !(Core.cantidad(v('reserva')) > 0)) return mal('La reserva debe ser un número mayor que cero.', 'reserva');
    const cod = v('codigo').trim();
    if (cod && vivos().some(x => x.codigo === cod && (!h || x.id !== h.id))) return mal(`El código ${cod} ya existe. Use otro.`, 'codigo');
    const ahora = Date.now(), r = Core.limpiar({ id: h ? h.id : crypto.randomUUID(), codigo: cod, ...c, precision, direccion: v('direccion').trim(), direccionVerificada: f.elements.direccionVerificada.checked, ciudad: v('ciudad').trim(), referencia: v('referencia').trim(), estado: v('estado'), acceso: v('acceso'), metodo: v('metodo'), lpm: q, caudal: v('caudal'), unidad: v('unidad'), diametro: v('diametro'), presion: v('presion'), coef: v('coef'), bocas: v('bocas'), reservaGal: v('metodo') === 'sindato' ? null : Core.cantidad(v('reserva')), inspeccion: v('inspeccion'), notas: v('notas').trim(), creado: h ? h.creado : ahora, actualizado: ahora });
    $('#guardarBtn').disabled = true;
    try { await guardar({ hidrantes: h ? db.hidrantes.map(x => x.id === r.id ? r : x) : [...db.hidrantes, r] }); sucio = false; F.cerca = null; F.q = F.estado = F.acceso = ''; ver(r.id, true); toast('Hidrante guardado'); }
    catch { errGuardar(); if (activo()) $('#guardarBtn').disabled = false; }
  };
  refrescar();
}
function finPick() { document.body.classList.remove('picking'); map.invalidateSize(); }
function salirForm(sig) {
  if (vista !== 'form' || !sucio) return sig();
  $('#dlgText').textContent = '¿Salir sin guardar los cambios?'; $('#dlgYes').textContent = 'Salir'; $('#dlg').showModal();
  $('#dlg').onclose = () => { $('#dlgYes').textContent = 'Eliminar'; $('#dlg').onclose = null; };
  $('#dlgYes').onclick = () => { $('#dlg').close(); sucio = false; sig(); };
}

/* ---------- Calculadora: capacidad de la unidad ÷ caudal promedio ---------- */
const K = { cap: '', capU: 'gal', q: '', qU: 'lps', de: '' };
const enUnidad = (lpm, u) => String(+(lpm / Core.UNIDADES[u]).toFixed(2)).replace('.', ',');
function verCalculo(id) {
  if (id) K.de = id;
  mostrar('calc');
  const l = vivos().filter(h => h.lpm && h.estado !== 'nofuncional').sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true }));
  if (K.de && K.de !== 'prom' && !l.some(h => h.id === K.de)) { const h = vivos().find(x => x.id === K.de && x.lpm); if (h) l.unshift(h); else K.de = ''; }
  const activos = l.filter(h => h.estado === 'funcional'), prom = activos.length ? activos.reduce((s, h) => s + h.lpm, 0) / activos.length : null;
  if (K.de === 'prom' && !prom) K.de = '';
  if (!K.cap) K.cap = String(db.tanqueGal).replace('.', ',');
  panel.innerHTML = `<form class="pad" autocomplete="off" novalidate><h1>Calcular abastecimiento</h1><p class="mut" style="margin:4px 0 0">Tiempo para llenar una unidad según su capacidad y el caudal promedio.</p>
   <div class="row"><label class="f">Capacidad de la unidad<input type="text" inputmode="decimal" name="cap" value="${esc(K.cap)}"></label><label class="f">Medida${select('capU', [['gal', 'Galones'], ['l', 'Litros'], ['m3', 'm³']], K.capU)}</label></div>
   ${l.length ? `<label class="f">Tomar el caudal de${select('de', [['', 'Lo escribo yo'], ...(prom ? [['prom', `Promedio de los funcionales (${activos.length})`]] : []), ...l.map(h => [esc(h.id), esc(nombre(h) + (h.direccion ? ', ' + h.direccion : '') + (h.estado === 'nofuncional' ? ' (no funcional)' : ''))])], K.de)}</label>` : ''}
   <div class="row"><label class="f">Caudal promedio<input type="text" inputmode="decimal" name="q" value="${esc(K.q)}"></label><label class="f">Medida${select('qU', [['lps', 'L/s'], ['gpm', 'gpm'], ['lpm', 'L/min']], K.qU)}</label></div>
   <div class="time" id="kres" aria-live="polite"></div>
   <p class="mut small">Es un tiempo estimado con caudal constante. No incluye conectar mangueras ni la variación de presión de la red.</p></form>`;
  const f = $('form', panel), e = f.elements;
  const origen = () => K.de === 'prom' ? prom : K.de ? l.find(h => h.id === K.de).lpm : null;
  const llenar = () => { const o = origen(); if (o) K.q = e.q.value = enUnidad(o, K.qU); };
  const calcular = () => {
    const gal = Core.cantidad(K.cap) * Core.VOLUMENES[K.capU], lpm = origen() || Core.num(K.q) * Core.UNIDADES[K.qU], t = minutos(gal, lpm);
    $('#kres').innerHTML = t ? `<div class="big">${fmtMin(t)}</div><div>para llenar ${Math.round(gal).toLocaleString('es-CO')} galones (${Math.round(gal * Core.LPM_POR_GPM).toLocaleString('es-CO')} litros)</div><div class="mut small">Con ${enUnidad(lpm, 'lps')} L/s, que son ${Math.round(lpm / Core.LPM_POR_GPM).toLocaleString('es-CO')} gpm</div>` : '<b>Escriba la capacidad y el caudal</b><div class="mut small">Los dos deben ser mayores que cero.</div>';
  };
  f.onsubmit = x => x.preventDefault();
  f.oninput = x => {
    const n = x.target.name;
    if (n === 'q' && e.de) K.de = e.de.value = '';
    K[n] = x.target.value;
    if (n === 'de' || n === 'qU') llenar();
    calcular();
  };
  llenar(); calcular();
}

/* ---------- Datos ---------- */
function verDatos() {
  mostrar('data'); const l = vivos(), n = k => l.filter(h => h.estado === k).length, p = k => l.filter(h => h.acceso === k).length;
  panel.innerHTML = `<div class="pad"><h1>Datos</h1><p>${l.length} hidrantes: ${n('funcional')} funcionales, ${n('nofuncional')} no funcionales y ${n('sinverificar')} sin verificar. ${p('publico')} públicos y ${p('privado')} privados.</p>
  <div class="block"><h2>Administrador</h2><p class="mut">${esAdmin ? 'Sesión abierta: puede registrar, editar, eliminar y configurar.' : 'Modo de consulta. Solo el administrador puede cambiar los registros y la configuración.'}</p>
   ${esAdmin ? '<button class="btn wide" id="admSalir">Cerrar sesión de administrador</button>' + (NUBE ? '' : '<button class="btn wide" id="admCambiar">Cambiar contraseña</button>') : `<button class="btn wide" id="admEntrar">${db.admin || NUBE ? 'Entrar como administrador' : 'Crear contraseña de administrador'}</button>`}</div>
  ${NUBE && nube.local.length ? `<div class="block"><h2>Registros guardados solo en este equipo</h2><p class="mut">Hay ${nube.local.length} de antes de la base compartida.${esAdmin ? '' : ' El administrador puede pasarlos.'}</p>${esAdmin ? '<button class="btn primary wide" id="migrar">Pasarlos a la base compartida</button>' : ''}</div>` : ''}
  <div class="block"><h2>${NUBE ? 'Base compartida' : 'Pasar datos entre celular y computador'}</h2><p class="mut">${NUBE ? (nube.pendientes ? `${nube.pendientes} cambios esperan conexión para enviarse.` : nube.conectada ? 'Conectada y al día.' : 'Sin conexión: se muestra la última copia recibida.') + ' También puede guardar una copia de respaldo.' : 'Envíe la copia desde un equipo y ábrala en el otro. Los registros se suman y queda la versión más reciente de cada uno.'}</p>
   <button class="btn primary wide" id="exp">${PC ? 'Guardar copia de datos' : 'Enviar copia de datos'}</button>${esAdmin ? '<button class="btn wide" id="imp">Abrir copia de datos</button>' : '<p class="mut small">Abrir una copia cambia los registros, así que solo lo hace el administrador.</p>'}</div>
  <div class="block"><h2>Informe para Excel</h2><p class="mut">Tabla con todos los hidrantes, para consultar o imprimir.</p><button class="btn wide" id="csv">${PC ? 'Guardar tabla' : 'Enviar tabla'}</button></div>
  <div class="block"><h2>Tanque de referencia</h2>${!esAdmin ? `<p>${db.tanqueGal.toLocaleString('es-CO')} galones</p>` : `<label class="f" style="margin:0">Galones que se usan para calcular el tiempo de llenado<input type="text" inputmode="numeric" id="tq" value="${db.tanqueGal}"></label><button class="btn wide" id="tqok">Guardar tanque</button>`}</div>
  <div class="block small mut">Mapa y direcciones: © colaboradores de OpenStreetMap. Necesitan internet. El GPS y el registro funcionan sin conexión.</div></div>`;
  const dia = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  $('#exp').onclick = () => bajar(`hidrantes-${dia()}.json`, 'application/json', JSON.stringify({ tipo: 'hidrantes', version: 1, hidrantes: db.hidrantes }));
  $('#csv').onclick = () => bajar(`hidrantes-${dia()}.csv`, 'text/csv', Core.csv([...l].sort((a, b) => a.codigo.localeCompare(b.codigo, 'es', { numeric: true })), db.tanqueGal));
  if (!esAdmin) { $('#admEntrar').onclick = async () => { if (await exigirAdmin()) { verDatos(); toast('Sesión de administrador abierta'); } }; return; }
  $('#admSalir').onclick = () => salirAdmin('Sesión de administrador cerrada');
  if (!NUBE) $('#admCambiar').onclick = async () => { if (await pedirClave(true, 'Cambiar contraseña', 'La nueva contraseña reemplaza la actual en este equipo.')) toast('Contraseña cambiada'); };
  $('#imp').onclick = () => $('#file').click();
  if ($('#migrar')) $('#migrar').onclick = async e => {
    e.target.disabled = true;
    const r = Core.fusionar(db.hidrantes, nube.local);
    try { await guardar({ hidrantes: r.lista }); await store.save({ ...nube.guardado, pasado: true }); nube.local = []; verDatos(); toast(`${r.nuevos} registros pasados a la base compartida.`); }
    catch { e.target.disabled = false; errGuardar(); }
  };
  $('#tqok').onclick = async () => { const g = Core.cantidad($('#tq').value); if (!(g >= 1 && g <= 1e6)) return toast('Escriba una cantidad de galones válida, por ejemplo 1000.', true); try { await guardar({ tanqueGal: g }); toast('Tanque actualizado'); } catch { errGuardar(); } };
}
async function bajar(n, tipo, t) {
  if (!PC && navigator.canShare) {
    const f = new File([t], n, { type: tipo });
    if (navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: n }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: tipo })); a.download = n; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  toast(`${n} quedó en la carpeta de descargas`);
}
$('#file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let o; try { o = JSON.parse(await f.text()); if (o.tipo !== 'hidrantes' || !Array.isArray(o.hidrantes)) throw 0; } catch { return toast('Ese archivo no es una copia de datos de Hidrantes.', true); }
  const r = Core.fusionar(db.hidrantes, o.hidrantes);
  try {
    await guardar({ hidrantes: r.lista }); if (vista === 'data') verDatos();
    const cs = vivos().map(h => h.codigo).filter(Boolean), rep = cs.length - new Set(cs).size;
    toast(`${r.nuevos} nuevos, ${r.actualizados} actualizados, ${r.eliminados} eliminados.` + (r.invalidos ? ` ${r.invalidos} no se pudieron leer.` : '') + (rep ? ` Hay ${rep} códigos repetidos: corríjalos en la lista.` : ''), !!(r.invalidos || rep));
    const l = vivos(); if (l.length) map.fitBounds(l.map(h => [h.lat, h.lng]), { padding: [50, 50], maxZoom: 17 });
  } catch { errGuardar(); }
};

/* ---------- Navegación ---------- */
const IR = { map: () => { F.cerca = null; irMapa(); }, list: () => { F.cerca = null; verLista(); }, new: async () => { if (!await exigirAdmin()) return; if (vista !== 'form') pila = vista === 'map' ? 'map' : 'list'; formulario(); }, emer: () => verEmergencia(), calc: () => verCalculo(), data: verDatos };
$('#nav').onclick = e => { const b = e.target.closest('button'); if (b && listo) salirForm(IR[b.dataset.go]); };
function atras() { volver(); }
if (PC) { const ping = () => fetch('/api/ping').catch(() => {}); setInterval(ping, 20000); ping(); }
else if ('serviceWorker' in navigator) {
  const antes = navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (antes && vista !== 'form' && !$('dialog[open]')) location.reload(); });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
// En iPhone, Safari y la aplicación instalada guardan datos por separado: primero se instala.
const faltaInstalar = !PC && iOS && !instalada;
if (faltaInstalar) {
  $('#empty').innerHTML = '<strong>Instale Hidrantes en su iPhone</strong><span>En Safari toque Compartir, luego «Agregar a inicio», y abra el programa desde el ícono. Hágalo antes de registrar: lo que guarde aquí en Safari no pasa solo a la aplicación instalada.</span>';
  document.body.classList.add('instalar');
}
(async () => {
  if (NUBE) {
    try {
      const o = nube.guardado = await store.load();
      if (!o.pasado) nube.local = (Array.isArray(o.hidrantes) ? o.hidrantes : []).map(Core.limpiar).filter(h => h && !h.borrado);
    } catch { /* la base compartida no depende de la copia anterior */ }
    movil() ? irMapa() : verLista();
    try { nube.iniciar(); } catch { toast('No se pudo abrir la base compartida en este equipo.', true); }
    return;
  }
  try {
    const o = await store.load();
    db.hidrantes = (Array.isArray(o.hidrantes) ? o.hidrantes : []).map(Core.limpiar).filter(Boolean);
    if (o.tanqueGal > 0) db.tanqueGal = +o.tanqueGal;
    db.admin = Core.leerAdmin(o.admin);
    listo = true;
  } catch { panel.innerHTML = '<div class="pad"><div class="note err">No se pudieron leer los datos guardados. Cierre y abra de nuevo el programa. No se ha borrado nada.</div></div>'; document.body.dataset.view = 'data'; return; }
  movil() ? irMapa() : verLista();
  const l = vivos(); if (l.length) map.fitBounds(l.map(h => [h.lat, h.lng]), { padding: [50, 50], maxZoom: 16 });
})();
