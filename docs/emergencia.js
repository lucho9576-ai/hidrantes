'use strict';
/* ---------- Emergencia: hidrantes y centros médicos más cercanos a una dirección ---------- */
// Se consulta sin contraseña. El registro queda solo en este equipo: puede decir dónde vive o está una persona.
const E = { texto: '', detalle: '', punto: null, opciones: [] };
const capaE = L.layerGroup().addTo(map);
const leerRegistro = () => { try { const l = JSON.parse(localStorage.getItem('emergencias')); return Array.isArray(l) ? l.filter(x => x && Number.isFinite(x.lat) && Number.isFinite(x.lng)) : []; } catch { return []; } };
const escribirRegistro = l => { try { localStorage.setItem('emergencias', JSON.stringify(l.slice(0, 30))); return true; } catch { return false; } };
let cruces = null;
const cargarCruces = () => cruces ||= fetch('cruces.json').then(r => { if (!r.ok) throw new Error(); return r.json(); }).then(Direccion.preparar).catch(e => { cruces = null; throw e; });
const svgE = '<svg viewBox="0 0 32 32" width="44" height="44"><path d="M16 1.500 31 29H1z" fill="#c01818" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/><path d="M16 11v8M16 23.500v.1" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/></svg>';
const svgS = s => `<svg viewBox="0 0 32 32" width="32" height="32"><rect x="2" y="2" width="28" height="28" rx="8" fill="#fff" stroke="${s.urg ? '#c01818' : '#5a6874'}" stroke-width="3"/><path d="M16 9v14M9 16h14" stroke="${s.urg ? '#c01818' : '#5a6874'}" stroke-width="5"/></svg>`;
const rutaE = p => `https://www.google.com/maps/dir/?api=1&amp;origin=${E.punto.lat},${E.punto.lng}&amp;destination=${p.lat},${p.lng}`;
const cercaDe = (l, n) => l.map(x => [distancia(E.punto, x), x]).sort((a, b) => a[0] - b[0]).slice(0, n);

function verEmergencia() {
  pila = 'emer'; sel = null; mostrar('emer');
  const reg = leerRegistro();
  panel.innerHTML = `<div class="pad"><h1>Emergencia</h1><p class="mut" style="margin:4px 0 0">Muestra los hidrantes y centros médicos más cercanos. Este programa no avisa a nadie: llame al <a href="tel:123"><b>123</b></a>.</p>
   <form id="ef" autocomplete="off" novalidate><label class="f">Dirección de la emergencia<input type="text" id="edir" maxlength="200" value="${esc(E.texto)}" placeholder="Calle 5 # 4-33"></label>
   <label class="f">Qué ocurre (opcional)<input type="text" id="edet" maxlength="200" value="${esc(E.detalle)}" placeholder="Incendio en vivienda"></label>
   <button class="btn emer wide" id="ebus" style="margin-top:12px">Buscar lo más cercano</button></form>
   <div class="row" style="margin-top:10px"><button class="btn" id="egps">Estoy en el sitio</button><button class="btn" id="emap">Marcar en el mapa</button></div>
   <div class="note" id="enota" role="status"></div><div id="eres"></div>
   ${reg.length ? `<div class="block" style="margin-top:18px"><h2>Emergencias registradas en este equipo</h2>${reg.slice(0, 10).map((x, i) => `<button class="item reg" data-i="${i}"><span class="b"><b>${esc(x.texto)}</b><span class="mut small">${esc([new Date(x.hora).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' }), x.detalle].filter(Boolean).join(' · '))}</span></span></button>`).join('')}<button class="btn wide" id="ebor">Borrar este registro</button></div>` : ''}</div>`;
  $('#edir').oninput = e => { E.texto = e.target.value; }; $('#edet').oninput = e => { E.detalle = e.target.value; };
  $('#ef').onsubmit = e => { e.preventDefault(); buscarEmergencia(); };
  $('#egps').onclick = async () => {
    notaE('Buscando su ubicación…');
    try { const p = await ubicar({ meta: 15, tope: 15000 }); fijarE({ lat: p.lat, lng: p.lng, texto: 'Ubicación del GPS', nota: `Precisión de ${Math.round(p.precision)} m.${p.precision > 50 ? ' Es baja: corrija el punto en el mapa.' : ''}` }); }
    catch (e) { notaE(e.message, 'err'); }
  };
  $('#emap').onclick = marcarE;
  for (const b of panel.querySelectorAll('.reg')) b.onclick = () => { const x = reg[b.dataset.i]; E.texto = x.texto; E.detalle = x.detalle || ''; E.opciones = []; E.punto = { lat: x.lat, lng: x.lng, texto: x.texto, hora: x.hora }; verEmergencia(); encuadrarE(); };
  if ($('#ebor')) $('#ebor').onclick = () => {
    $('#dlgText').textContent = '¿Borrar las emergencias registradas en este equipo? No se puede deshacer.'; $('#dlgYes').textContent = 'Borrar'; $('#dlg').showModal();
    $('#dlg').onclose = () => { $('#dlgYes').textContent = 'Eliminar'; $('#dlg').onclose = null; };
    $('#dlgYes').onclick = () => { $('#dlg').close(); escribirRegistro([]); limpiarE(); verEmergencia(); };
  };
  pintar(); resultadosE();
}
function notaE(t, k) { const n = $('#enota'); if (n) { n.textContent = t; n.className = 'note ' + (k || ''); } }
function limpiarE() { E.texto = E.detalle = ''; E.punto = null; E.opciones = []; capaE.clearLayers(); }

let turnoE = 0;
async function buscarEmergencia() {
  const t = E.texto.trim(), turno = ++turnoE; if (!t) return notaE('Escriba la dirección, use el GPS o marque el punto en el mapa.', 'warn');
  if (document.activeElement) document.activeElement.blur();
  E.punto = null; E.opciones = []; resultadosE(); notaE('Buscando la dirección…'); $('#ebus').disabled = true;
  let l = [], fallo = false;
  const leida = Direccion.leer(t), coord = leida ? null : Core.leerCoord(t);
  if (coord) l = [{ ...coord, texto: 'Coordenadas ' + Core.fmtCoord(coord.lat, coord.lng), nota: ' ' }];
  else {
    if (leida) try { await cargarCruces(); l = Direccion.buscar(t).map(x => ({ ...x, nota: x.exacto ? '' : 'El mapa no tiene ese cruce completo: el punto puede estar a una o más cuadras.' })); } catch { fallo = true; }
    if (!l.length) try {
      const r = await nomi('search', { q: /popay[aá]n/i.test(t) ? t : t + ', Popayán', limit: 5, countrycodes: 'co', viewbox: '-76.75,2.56,-76.45,2.36' });
      l = r.map(x => ({ lat: +x.lat, lng: +x.lon, texto: x.display_name.split(', ').slice(0, 3).join(', '), nota: leida ? 'Solo se encontró la vía, no el número. Corrija el punto en el mapa.' : '' }));
    } catch { fallo = true; }
  }
  if (turno !== turnoE) return;
  if ($('#ebus')) $('#ebus').disabled = false;
  if (!l.length) return notaE((fallo ? 'No se pudo ubicar esa dirección sin internet.' : 'No se encontró esa dirección.') + ' Escríbala como «Calle 5 # 4-33» o «Carrera 9 con Calle 18 Norte», o marque el punto en el mapa.', 'err');
  E.opciones = l.filter((x, i) => !l.slice(0, i).some(y => distancia(x, y) < 80));
  fijarE(E.opciones[0], true);
}
function fijarE(p, deBusqueda) {
  turnoE++; if (!deBusqueda) { E.opciones = []; if (!E.texto.trim()) E.texto = p.texto; }
  E.punto = { ...p, hora: E.punto && p.corrige ? E.punto.hora : Date.now() };
  anotarE(); verEmergencia(); encuadrarE();
  if (movil()) $('#eres').scrollIntoView();
}
// Una corrección del punto reemplaza la anotación, no agrega otra.
function anotarE() {
  const p = E.punto, l = leerRegistro().filter(x => x.hora !== p.hora);
  if (!escribirRegistro([{ hora: p.hora, texto: p.texto, detalle: E.detalle.trim(), lat: p.lat, lng: p.lng }, ...l])) toast('No se pudo anotar la emergencia en este equipo.', true);
}
function marcarE() {
  pararGPS(); $('#pickbar p').textContent = 'Mueva el mapa hasta que la cruz quede sobre la emergencia.';
  document.body.classList.add('picking'); map.invalidateSize();
  if (E.punto) map.setView([E.punto.lat, E.punto.lng], 18, { animate: false });
  $('#pickCancel').onclick = finPick;
  $('#pickOk').onclick = () => {
    const c = map.getCenter(), antes = E.punto; finPick();
    fijarE({ lat: c.lat, lng: c.lng, texto: antes ? antes.texto.replace(/ \(corregida en el mapa\)$/, '') + ' (corregida en el mapa)' : E.texto.trim() || 'Punto marcado en el mapa', nota: 'Punto marcado a mano.', corrige: !!antes });
  };
}
function encuadrarE() {
  if (!E.punto) return;
  const l = [E.punto, ...cercaDe(vivos().filter(h => h.estado !== 'nofuncional'), 3).filter(x => x[0] < 3000).map(x => x[1]), ...cercaDe(SALUD.filter(s => s.urg), 1).filter(x => x[0] < 15000).map(x => x[1])];
  setTimeout(() => map.fitBounds(l.map(p => [p.lat, p.lng]), { padding: [50, 50], maxZoom: 17, animate: false }), 30);
}
function resultadosE() {
  capaE.clearLayers(); const c = $('#eres'); if (!c) return;
  if (!E.punto) { c.innerHTML = ''; return; }
  const p = E.punto, hid = cercaDe(vivos().filter(h => h.estado !== 'nofuncional'), 5), urg = cercaDe(SALUD.filter(s => s.urg), 4), otros = cercaDe(SALUD.filter(s => !s.urg), 4);
  L.marker([p.lat, p.lng], { icon: L.divIcon({ html: svgE, className: 'pin', iconSize: [44, 44], iconAnchor: [22, 30] }), title: 'Emergencia', zIndexOffset: 2000 }).on('click', verEmergencia).addTo(capaE);
  for (const [, s] of [...urg, ...otros]) L.marker([s.lat, s.lng], { icon: L.divIcon({ html: svgS(s), className: 'pin', iconSize: [32, 32] }), title: s.n, zIndexOffset: s.urg ? 900 : 100 }).bindTooltip(esc(s.n)).addTo(capaE);
  const otras = E.opciones.filter(o => o.lat !== p.lat || o.lng !== p.lng), lejos = distancia(p, POPAYAN) > 12000;
  const ir = x => `<a class="btn ir" target="_blank" rel="noopener" href="${rutaE(x)}">Ruta</a>`;
  const salud = ([d, s]) => `<div class="item"><span class="ic">${svgS(s)}</span><span class="b"><b>${esc(s.n)}</b>${s.dir ? `<span>${esc(s.dir)}</span>` : ''}<span class="mut small">${s.urg === 24 ? 'Urgencias 24 horas' : s.urg ? 'Con urgencias. Confirme el horario.' : esc(s.nota || 'Sin urgencias confirmadas')}</span>${s.tel ? `<a class="tel" href="tel:+57${s.tel}">${s.tel.slice(0, 3)} ${s.tel.slice(3, 6)} ${s.tel.slice(6)}${s.ext ? ' ext. ' + s.ext : ''}</a>` : ''}</span><span class="d">${fmtDist(d)}${ir(s)}</span></div>`;
  c.innerHTML = `<div class="time"><b>${esc(p.texto)}</b><div class="mut small">${esc((p.nota ?? '').trim() || (p.nota === undefined || p.nota === '' ? 'Punto aproximado. Revíselo en el mapa.' : ''))}</div>
    <div class="row" style="margin-top:10px">${movil() ? '<button class="btn" id="ever">Ver en el mapa</button>' : ''}<button class="btn" id="ecor">Corregir punto</button></div>
    ${otras.length ? `<div class="note warn">Hay otros lugares con esa dirección. ¿Es alguno de estos?${otras.map(o => `<button class="btn wide opc" data-i="${E.opciones.indexOf(o)}">${esc(o.texto)}, a ${fmtDist(distancia(p, o))} de este punto</button>`).join('')}</div>` : ''}</div>
   <h2 class="tit">Hidrantes más cercanos</h2>${hid.length ? hid.map(([d, h]) => `<div class="item"><span class="ic">${svg(h)}</span><button class="b vh" data-id="${esc(h.id)}"><b>${esc(nombre(h))}</b><span>${esc(h.direccion || Core.fmtCoord(h.lat, h.lng))}</span><span class="mut small">${ESTADO[h.estado]} · ${ACCESO[h.acceso]}${h.lpm ? ' · ' + fmtMin(minutos(db.tanqueGal, h.lpm)) + ' de llenado' : ''}</span></button><span class="d">${fmtDist(d)}${ir(h)}</span></div>`).join('') : `<p class="mut">${!listo ? 'Cargando los hidrantes…' : vivos().length ? 'Todos los hidrantes registrados están como no funcionales.' : 'Aún no hay hidrantes registrados.'}</p>`}
   <h2 class="tit">Hospitales y clínicas con urgencias</h2>${lejos ? '<div class="note warn">La lista de centros médicos solo cubre Popayán. Este punto está lejos de la ciudad.</div>' : ''}${urg.map(salud).join('')}
   <h2 class="tit">Otros centros médicos</h2>${otros.map(salud).join('')}
   <p class="mut small">Distancias en línea recta. «Ruta» muestra el recorrido real desde la emergencia. No incluye hidrantes no funcionales. Calles y ubicaciones: © colaboradores de OpenStreetMap.</p>
   <button class="btn wide" id="enue">Nueva emergencia</button>`;
  if ($('#ever')) $('#ever').onclick = () => { irMapa(); encuadrarE(); };
  $('#ecor').onclick = marcarE;
  $('#enue').onclick = () => { limpiarE(); verEmergencia(); };
  for (const b of c.querySelectorAll('.vh')) b.onclick = () => ver(b.dataset.id, true);
  for (const b of c.querySelectorAll('.opc')) b.onclick = () => { const o = E.opciones[b.dataset.i], hora = E.punto.hora; E.punto = { ...o, hora }; anotarE(); verEmergencia(); encuadrarE(); };
}
