'use strict';
// Ubica direcciones de Popayán («Calle 5 # 4-33», «Cra 9 con calle 18N») a partir de los cruces de calles de OpenStreetMap.
const Direccion = (() => {
  const RAD = Math.PI / 180;
  const metros = (a, b) => Math.hypot((a[0] - b[0]) * 111195, (a[1] - b[1]) * 111195 * Math.cos(a[0] * RAD));
  const VIA = '(calle|cll|cl|carrera|cra|kra|cr|kr|k|transversal|transv|trans|tv|diagonal|diag|dg)';
  const TIPO = v => /^(calle|cll|cl)$/.test(v) ? 'C' : /^t/.test(v) ? 'T' : /^d/.test(v) ? 'D' : 'K';
  // Número de vía: 5, 18n, 26bn, 17bis, 1abis. Devuelve la misma clave que usa la tabla de cruces.
  const NUM = '(\\d{1,3}) ?([a-m](?![a-z]))? ?(norte|n(?![a-z]))? ?(bis)? ?([a-z](?![a-z]))? ?(norte|n(?![a-z]))? ?(este|e(?![a-z]))?';
  const clave = m => { const l = m[1] || '', x = m[4] || '', n = m[2] || m[5], e = m[6]; return m[0] + l + (m[3] ? 'bis' : '') + x + (n ? 'n' : '') + (e ? 'e' : ''); };
  const normal = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[ªº°]/g, ' ').replace(/([a-z]) (?=bis)/g, '$1 ')
    .replace(/\b(avenida|av)\.? (?=(calle|carrera|cra|kra|cl)\b)/g, '').replace(/\bnro?\.?(?= ?\d)|\bnumero\b|\bno\.?(?= ?\d)|n°/g, '#').replace(/\./g, ' ').replace(/(\d ?[a-z]{0,2})bis/g, '$1 bis').replace(/([a-z])bn\b/g, '$1b n').replace(/(\d)([a-m])n\b/g, '$1$2 n').replace(/\s+/g, ' ').trim();
  function leer(s) {
    s = normal(s);
    const a = s.match(new RegExp('^' + VIA + ' ?' + NUM)); if (!a) return null;
    const v1 = TIPO(a[1]) + clave(a.slice(2)); let r = s.slice(a[0].length).trim();
    const c = r.match(new RegExp('^(?:con|y|esquina(?: con)?|#|,|-)? ?' + VIA + ' ?' + NUM));
    if (c) return { via: v1, cruce: TIPO(c[1]) + clave(c.slice(2)), placa: null };
    const p = r.match(new RegExp('^[#,-]? ?' + NUM + '(?: ?[-–] ?| +)(\\d{1,3})(?!\\d)')) ;
    if (p) return { via: v1, cruce: (v1[0] === 'C' || v1[0] === 'D' ? 'K' : 'C') + clave(p.slice(1)), placa: +p[8] };
    const q = r.match(new RegExp('^[#,-]? ?' + NUM + '$'));
    return q ? { via: v1, cruce: (v1[0] === 'C' || v1[0] === 'D' ? 'K' : 'C') + clave(q.slice(1)), placa: null } : { via: v1, cruce: null, placa: null };
  }
  const partes = k => { const m = /^([CKTD])(\d+)(.*?)(n?)(e?)$/.exec(k); return { t: m[1], n: +m[2], l: m[3], N: m[4], E: m[5] }; };
  // Orden de avance de las placas: 4, 4A, 4B, 5…
  const orden = k => { const p = partes(k); let x = p.n; const l = /^([a-m]?)(bis)?([a-z]?)/.exec(p.l); if (l[1]) x += (l[1].charCodeAt(0) - 96) / 20; if (l[2]) x += .02; return x; };
  let indice = null;
  function preparar(cruces) {
    indice = new Map();
    const pon = (a, b, ps) => { if (!indice.has(a)) indice.set(a, new Map()); indice.get(a).set(b, ps); };
    for (const k in cruces) { const [a, b] = k.split('|'); pon(a, b, cruces[k]); pon(b, a, cruces[k]); }
  }
  const NOMBRE = { C: 'Calle', K: 'Carrera', T: 'Transversal', D: 'Diagonal' };
  const nombre = k => { const p = partes(k); return `${NOMBRE[p.t]} ${p.n}${p.l.replace('bis', ' Bis ').toUpperCase().replace('BIS', 'Bis').trimEnd()}${p.N ? ' Norte' : ''}${p.E ? ' Este' : ''}`; };
  // Quien omite «Norte» recibe también esa opción. Si lo escribió en una calle no se le quita: el punto caería a kilómetros.
  const conN = k => { const p = partes(k); return !p.N ? [k, k.replace(/(e?)$/, 'n$1')] : p.t === 'C' || p.t === 'D' ? [k] : [k, k.replace(/n(e?)$/, '$1')]; };
  function buscar(texto) {
    const d = leer(texto); if (!d || !d.cruce || !indice) return [];
    const res = [];
    const combos = []; for (const v of conN(d.via)) for (const c of conN(d.cruce)) combos.push([v, c, (v !== d.via) + (c !== d.cruce)]);
    combos.sort((a, b) => a[2] - b[2]);
    const tipos = c => c[0] === 'K' ? [c, 'T' + c.slice(1)] : c[0] === 'C' ? [c, 'D' + c.slice(1)] : [c];
    for (const [v, c0, cambio] of combos) {
      const m = indice.get(v); if (!m) continue;
      let c = tipos(c0).find(x => m.has(x)), cerca = false;
      if (!c && v === d.via && partes(c0).N === partes(d.cruce).N) {
        // El cruce exacto no está en el mapa: se usa el de numeración inmediatamente anterior.
        const b = partes(c0), l = [...m.keys()].filter(k => { const q = partes(k); return q.t === b.t && q.N === b.N && q.E === b.E && orden(k) <= orden(c0) && b.n - q.n <= 2; }).sort((x, y) => orden(y) - orden(x));
        if (l.length) { c = l[0]; cerca = true; }
      }
      if (c) for (const p of m.get(c)) {
        let punto = p, exacto = d.placa === null;
        if (d.placa) {
          // La placa cuenta metros desde el cruce hacia la siguiente vía de numeración mayor.
          let mejor = null; const base = partes(c), o = orden(c);
          for (const [k, ps] of m) {
            const q = partes(k); if (q.N !== base.N || !'CD|KT'.split('|').some(g => g.includes(q.t) && g.includes(base.t)) || orden(k) <= o || q.n > base.n + 2) continue;
            for (const s of ps) { const l = metros(p, s); if (l < 15 || l > 450) continue; const nota = l + (orden(k) - o) * 60; if (!mejor || nota < mejor.nota) mejor = { nota, s, l }; }
          }
          if (mejor) { const f = Math.min(d.placa, mejor.l) / mejor.l; punto = [p[0] + (mejor.s[0] - p[0]) * f, p[1] + (mejor.s[1] - p[1]) * f]; exacto = true; }
        }
        res.push({ lat: punto[0], lng: punto[1], texto: d.placa === null ? `${nombre(v)} con ${nombre(cerca ? c0 : c)}` : `${nombre(v)} # ${nombre(cerca ? c0 : c).replace(/^\S+ /, '')}-${String(d.placa).padStart(2, '0')}`, exacto: exacto && !cerca, cambio });
      }
    }
    return res.slice(0, 5);
  }
  return { leer, buscar, preparar, metros, nombre };
})();
if (typeof module !== 'undefined') module.exports = Direccion;
