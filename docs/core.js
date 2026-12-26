'use strict';
// Cálculos y formato: sin acceso a la página, para poder probarlos solos.
const Core = (() => {
  const LPM_POR_GPM = 3.785411784;
  const UNIDADES = { gpm: LPM_POR_GPM, lps: 60, lpm: 1 };
  const num = v => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (typeof v !== 'string' || !v.trim()) return null;
    const n = Number(v.trim().replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  };
  // Cantidades grandes: «1.000» y «12.500» son miles, como se escribe en Colombia.
  const cantidad = v => num(typeof v === 'string' && /^\s*[1-9]\d{0,2}(\.\d{3})+(,\d+)?\s*$/.test(v) ? v.replace(/\./g, '') : v);
  const VOLUMENES = { gal: 1, l: 1 / LPM_POR_GPM, m3: 1000 / LPM_POR_GPM };
  // Caudal por boca con presión pitot (NFPA 291): Q = 29,84 · c · d² · √P  (gpm, pulgadas, psi)
  const caudalPitot = (d, p, c, bocas) => 29.84 * c * d * d * Math.sqrt(p) * (bocas || 1) * LPM_POR_GPM;
  const minutos = (galones, lpm) => (lpm > 0 && galones > 0 ? galones * LPM_POR_GPM / lpm : null);
  const fmtMin = m => {
    if (m == null) return null;
    const s = Math.round(m * 60);
    if (s < 60) return s + ' s';
    if (s < 3600) { const r = s % 60; return Math.floor(s / 60) + ' min' + (r ? ' ' + r + ' s' : ''); }
    const t = Math.round(s / 60), r = t % 60;
    return Math.floor(t / 60) + ' h' + (r ? ' ' + r + ' min' : '');
  };
  const distancia = (a, b) => {
    const r = Math.PI / 180, x = Math.sin((b.lat - a.lat) * r / 2), y = Math.sin((b.lng - a.lng) * r / 2);
    return 12742000 * Math.asin(Math.min(1, Math.sqrt(x * x + Math.cos(a.lat * r) * Math.cos(b.lat * r) * y * y)));
  };
  const fmtDist = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0).replace('.', ',') + ' km';
  const fmtCoord = (lat, lng) => lat.toFixed(6) + ', ' + lng.toFixed(6);
  const gms = (v, p, n) => {
    const t = Math.round(Math.abs(v) * 36000);
    return `${Math.floor(t / 36000)}°${String(Math.floor(t % 36000 / 600)).padStart(2, '0')}'${(t % 600 / 10).toFixed(1).padStart(4, '0')}"${v < 0 ? n : p}`;
  };
  const fmtGMS = (lat, lng) => gms(lat, 'N', 'S') + ' ' + gms(lng, 'E', 'O');
  const enRango = (lat, lng) => lat != null && lng != null && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  // Acepta "2.4419, -76.6063", "2,4419; -76,6063" y grados, minutos y segundos.
  const leerCoord = txt => {
    const s = String(txt || '').trim();
    if (/[°º]/.test(s)) {
      const m = [...s.matchAll(/(\d+(?:[.,]\d+)?)\s*[°º]\s*(?:(\d+(?:[.,]\d+)?)\s*['′’]\s*)?(?:(\d+(?:[.,]\d+)?)\s*(?:"|″|”|''))?\s*([NSEWO])/gi)];
      if (m.length !== 2) return null;
      const o = {};
      for (const g of m) {
        const min = num(g[2]) || 0, seg = num(g[3]) || 0;
        if (min >= 60 || seg >= 60) return null;
        const v = num(g[1]) + min / 60 + seg / 3600, L = g[4].toUpperCase();
        if ('NS'.includes(L)) o.lat = L === 'S' ? -v : v; else o.lng = L === 'E' ? v : -v;
      }
      return enRango(o.lat, o.lng) && o.lat !== undefined && o.lng !== undefined ? o : null;
    }
    let m = s.match(/^(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)$/) || s.match(/^(-?\d+,\d+)\s*[;\s]\s*(-?\d+,\d+)$/);
    if (!m) return null;
    const lat = num(m[1]), lng = num(m[2]);
    return enRango(lat, lng) ? { lat, lng } : null;
  };
  const txt = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
  const uno = (v, op) => op.includes(v) ? v : op[op.length - 1];
  const pos = v => { v = num(v); return v > 0 ? v : null; };
  // Todo registro que entra (guardado, importado) pasa por aquí.
  const limpiar = r => {
    if (!r || typeof r !== 'object' || typeof r.id !== 'string' || !r.id) return null;
    const lat = num(r.lat), lng = num(r.lng);
    if (!enRango(lat, lng)) return null;
    return {
      id: r.id.slice(0, 64), codigo: txt(r.codigo, 40), lat, lng, precision: pos(r.precision),
      direccion: txt(r.direccion, 200), direccionVerificada: r.direccionVerificada === true, ciudad: txt(r.ciudad, 80), referencia: txt(r.referencia, 300),
      estado: uno(r.estado, ['funcional', 'nofuncional', 'sinverificar']), acceso: uno(r.acceso, ['publico', 'privado', 'sinverificar']),
      metodo: uno(r.metodo, ['medido', 'calculado', 'sindato']), lpm: pos(r.lpm),
      caudal: txt(r.caudal, 20), unidad: uno(r.unidad, ['lps', 'lpm', 'gpm']), diametro: txt(r.diametro, 20), presion: txt(r.presion, 20), coef: uno(r.coef, ['0.8', '0.7', '0.9']), bocas: uno(r.bocas, ['2', '3', '1']),
      reservaGal: pos(r.reservaGal), inspeccion: /^\d{4}-\d\d-\d\d$/.test(r.inspeccion) ? r.inspeccion : '', notas: txt(r.notas, 1000),
      creado: num(r.creado) || 0, actualizado: num(r.actualizado) || 0, borrado: r.borrado === true
    };
  };
  const fusionar = (base, nuevos) => {
    const m = new Map(base.map(r => [r.id, r])), out = { nuevos: 0, actualizados: 0, eliminados: 0, invalidos: 0 };
    for (const x of nuevos) {
      const r = limpiar(x);
      if (!r) { out.invalidos++; continue; }
      const v = m.get(r.id);
      if (v && v.actualizado >= r.actualizado) continue;
      m.set(r.id, r);
      if (r.borrado) { if (v && !v.borrado) out.eliminados++; } else if (v && !v.borrado) out.actualizados++; else out.nuevos++;
    }
    out.lista = [...m.values()];
    return out;
  };
  const ESTADO = { funcional: 'Funcional', nofuncional: 'No funcional', sinverificar: 'Estado sin verificar' };
  const ACCESO = { publico: 'Público', privado: 'Privado', sinverificar: 'Acceso sin verificar' };
  const csv = (lista, gal) => {
    const c = v => {
      if (typeof v === 'number') return String(v).replace('.', ',');
      v = v == null ? '' : String(v);
      if (/^[=+\-@\t\r]/.test(v)) v = "'" + v;
      return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
    };
    const r1 = v => v == null ? '' : Math.round(v * 100) / 100;
    const cab = ['Código', 'Dirección', 'Dirección verificada', 'Ciudad', 'Referencia', 'Latitud', 'Longitud', 'Precisión GPS (m)', 'Estado', 'Acceso', 'Caudal (L/s)', 'Origen del caudal', `Minutos para ${gal} gal`, 'Reserva (gal)', 'Duración de la reserva (min)', 'Última inspección', 'Notas'];
    const filas = lista.map(h => [h.codigo, h.direccion, h.direccionVerificada ? 'Sí' : 'No', h.ciudad, h.referencia, +h.lat.toFixed(6), +h.lng.toFixed(6), r1(h.precision), ESTADO[h.estado], ACCESO[h.acceso], r1(h.lpm && h.lpm / 60), { medido: 'Medido', calculado: 'Calculado', sindato: 'Sin dato' }[h.metodo], r1(minutos(gal, h.lpm)), r1(h.reservaGal), r1(minutos(h.reservaGal, h.lpm)), h.inspeccion, h.notas]);
    return '\ufeff' + [cab, ...filas].map(f => f.map(c).join(';')).join('\r\n');
  };
  // Contraseña de administrador: se guarda solo una huella PBKDF2 con sal, nunca la contraseña.
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const derivar = async (clave, sal, iter) => {
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(sal), iterations: iter }, k, 256));
  };
  const crearClave = async clave => { const sal = hex(crypto.getRandomValues(new Uint8Array(16))), iter = 300000; return { sal, iter, huella: await derivar(clave, sal, iter) }; };
  const probarClave = async (clave, a) => await derivar(clave, a.sal, a.iter) === a.huella;
  const leerAdmin = a => a && typeof a.sal === 'string' && a.iter >= 1000 && a.iter <= 1e7 && /^[0-9a-f]{64}$/.test(a.huella) ? { sal: a.sal, iter: a.iter, huella: a.huella } : null;
  return { crearClave, probarClave, leerAdmin, LPM_POR_GPM, UNIDADES, VOLUMENES, cantidad, num, caudalPitot, minutos, fmtMin, distancia, fmtDist, fmtCoord, fmtGMS, leerCoord, limpiar, fusionar, csv, ESTADO, ACCESO };
})();
if (typeof module !== 'undefined') module.exports = Core;
