'use strict';
// Hospitales y centros médicos de Popayán. Posición: OpenStreetMap. Revisado el 2026-12-26.
// urg: 24 = urgencias 24 horas según la entidad; 1 = tiene urgencias, horario sin confirmar por la entidad; 0 = sin urgencias confirmadas.
// Fuentes: hospitalsanjose.gov.co (portafolio 2025), hosusana.gov.co, esepopayan.gov.co (puntos de atención), dumianmedical.net.
const SALUD = [
  { n: 'Hospital Universitario San José', lat: 2.44973, lng: -76.59994, urg: 24, dir: 'Carrera 6 # 10N-142', tel: '6028234508' },
  { n: 'Hospital Susana López de Valencia', lat: 2.43703, lng: -76.61937, urg: 1, dir: 'Calle 15 # 17A-196, La Ladera' },
  { n: 'Clínica La Estancia', lat: 2.45068, lng: -76.59717, urg: 1, dir: 'Calle 15N # 2-256' },
  { n: 'Hospital María Occidente', lat: 2.45679, lng: -76.63251, urg: 24, tel: '6028333000', ext: '301' },
  { n: 'Hospital Toribio Maya', lat: 2.48524, lng: -76.56374, urg: 24, tel: '6028333000', ext: '801' },
  { n: 'Clínica Santa Gracia', lat: 2.45948, lng: -76.60301, urg: 0, dir: 'Calle 15N # 15-49, Machángara', tel: '6028375808', nota: 'Anuncia atención inmediata sin cita. Confirme el horario.' },
  { n: 'Centro de Salud Sur Occidente', lat: 2.43108, lng: -76.6029, urg: 0, tel: '6028333000' },
  { n: 'Centro de Salud Loma de la Virgen', lat: 2.42833, lng: -76.61468, urg: 0, tel: '6028333000', ext: '501', nota: 'Atiende de 7:00 a. m. a 5:00 p. m.' },
  { n: 'Centro de Salud 31 de Marzo', lat: 2.44504, lng: -76.62911, urg: 0, tel: '6028333000', ext: '401', nota: 'Atiende de 7:00 a. m. a 5:00 p. m.' },
  { n: 'Centro de Salud Pueblillo', lat: 2.44784, lng: -76.58359, urg: 0, tel: '6028333000', nota: 'Atiende de 7:00 a. m. a 5:00 p. m.' },
  { n: 'Centro de Salud Yanaconas', lat: 2.45488, lng: -76.58654, urg: 0, tel: '6028333000', nota: 'Atiende de 7:00 a. m. a 5:00 p. m.' },
  { n: 'Puesto de Salud Alfonso López', lat: 2.43435, lng: -76.60942, urg: 0 },
  { n: 'ESE Popayán, Calle 5 con Carrera 14', lat: 2.44368, lng: -76.61289, urg: 0, tel: '6028333000' },
  { n: 'Cruz Roja', lat: 2.44858, lng: -76.60228, urg: 0 },
  { n: 'Centro médico Espíritu Santo', lat: 2.47848, lng: -76.59604, urg: 0 }
];
if (typeof module !== 'undefined') module.exports = SALUD;
