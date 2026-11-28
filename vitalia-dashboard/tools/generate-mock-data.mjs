#!/usr/bin/env node
/* ==========================================================================
   Vitalia · generador de datos simulados
   --------------------------------------------------------------------------
   Crea dashboard/data/mock-data.json con las MISMAS tablas y columnas que la
   base de datos `vitalia`. Todos los datos son ficticios.

   Uso:
     node tools/generate-mock-data.mjs
     node tools/generate-mock-data.mjs --anchor now --no-json --sql database/vitalia_test_seed.sql
       --anchor   Momento de referencia ("YYYY-MM-DD HH:MM:SS" o "now"). Por defecto 2026-11-26 10:00:00
       --out      Ruta del JSON (por defecto dashboard/data/mock-data.json)
       --no-json  No escribe el JSON (útil para generar solo el SQL sin tocar el JSON versionado)
       --sql      Además escribe un script INSERT para una base de PRUEBA (vitalia_test)

   Es determinista: con el mismo --anchor siempre produce los mismos datos.
   Las fechas se generan como "hora de reloj" (sin zona horaria), igual que las
   columnas DATE/TIME de MySQL.
   ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/* ---------- argumentos ---------- */
const args = {};
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a.startsWith('--')) { args[a.slice(2)] = process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[++i] : true; }
}

const MIN = 60e3, H = 3600e3, D = 24 * H;

function parseWall(s) {
  const m = String(s).match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})$/);
  if (!m) throw new Error('--anchor debe tener el formato "YYYY-MM-DD HH:MM:SS" o ser "now"');
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}
function nowWall() {
  const d = new Date();
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
}
const fmtDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const fmtTime = (ms) => new Date(ms).toISOString().slice(11, 19);
const fmtStamp = (ms) => fmtDate(ms) + ' ' + fmtTime(ms);

const ANCHOR = args.anchor === 'now' ? nowWall() : parseWall(args.anchor || '2026-11-26 10:00:00');

/* ---------- números pseudoaleatorios deterministas ---------- */
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261126);
const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
const between = (a, b) => a + rand() * (b - a);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/* ---------- catálogo fijo (tablas pequeñas) ---------- */
const adultomayor = [
  { idAdultoMayor: 1, nombre: 'Marta Elena', apellidos: 'Ruiz Cabrera', fechaNacimiento: '1946-03-12', telefono: '5555010100' },
  { idAdultoMayor: 2, nombre: 'Jorge Alberto', apellidos: 'Mendoza Salas', fechaNacimiento: '1939-08-27', telefono: '8115010200' }
];
const cuidador = [
  { idCuidador: 1, nombre: 'Laura Patricia', apellidos: 'Ruiz Salgado', telefono: '5555010123', correo: 'laura.ruiz@example.com' },
  { idCuidador: 2, nombre: 'Ricardo', apellidos: 'Ruiz Salgado', telefono: '5555010456', correo: null },
  { idCuidador: 3, nombre: 'Carmen', apellidos: 'Vázquez Luna', telefono: '555-0147', correo: 'carmen.vazquez@example.com' },
  { idCuidador: 4, nombre: 'Elena', apellidos: 'Mendoza Ortiz', telefono: '+52 81 5501 0789', correo: 'elena.mendoza@example.com' }
];
const cuida = [
  { idAdultoMayor: 1, idCuidador: 1, parentesco: 'Hija' },
  { idAdultoMayor: 1, idCuidador: 2, parentesco: 'Hijo' },
  { idAdultoMayor: 1, idCuidador: 3, parentesco: 'Cuidadora' },
  { idAdultoMayor: 2, idCuidador: 4, parentesco: 'Nieta' }
];
const dispositivo = [
  { idDispositivo: 1, mac: '24:6F:28:A1:5C:10', modelo: 'ESP32 DevKit V1', idAdultoMayor: 1, fechaAsignacion: '2026-09-15' },
  { idDispositivo: 2, mac: '24:6F:28:B7:3E:84', modelo: 'ESP32 DevKit V1', idAdultoMayor: 2, fechaAsignacion: '2026-11-20' }
];
// `ritmocardiaco` en la base real: idRitmoCardiaco, modelo e idDispositivo (confirmado con el volcado
// `vitalia (1).sql` del repo del equipo). Aquí se omite `modelo`: el dashboard usa el nombre del sensor.
const ritmocardiaco = [
  { idRitmoCardiaco: 1, idDispositivo: 1 },
  { idRitmoCardiaco: 2, idDispositivo: 2 }
];
const temperatura = [
  { idTemperatura: 1, modelo: 'DS18B20', idDispositivo: 1 },
  { idTemperatura: 2, modelo: 'DS18B20', idDispositivo: 2 }
];
const movimiento = [
  { idMovimiento: 1, modelo: 'MPU6050', idDispositivo: 1 },
  { idMovimiento: 2, modelo: 'MPU6050', idDispositivo: 2 }
];

/* ---------- perfiles de simulación por adulto mayor ---------- */
// Los episodios (events) producen mediciones fuera de rango Y su alerta correspondiente.
const profiles = [
  {
    id: 1, device: 1,
    start: ANCHOR - 7 * D,
    lastHr: ANCHOR - 12e3, lastTemp: ANCHOR - 77e3, lastMove: ANCHOR - 18 * MIN,
    hrBase: 71, spo2Base: 97.2, spo2Min: 95, tBase: 36.45, ph: 0.7,
    hasTemp: true,
    outages: [{ start: ANCHOR - 79 * H, end: ANCHOR - 74.5 * H }],   // 4.5 h sin Wi-Fi, para ver cortes en la gráfica de 7 días
    events: [
      { kind: 'hr-alta',    start: ANCHOR - 26 * H - 10 * MIN, dur: 35 * MIN, lo: 121, hi: 129, estado: 'revisada' },
      { kind: 'spo2-baja',  start: ANCHOR - 52 * H,            dur: 40 * MIN, lo: 88,  hi: 90,  estado: 'revisada' },
      { kind: 'hr-baja',    start: ANCHOR - 99 * H,            dur: 45 * MIN, lo: 44,  hi: 49,  estado: 'revisada' },
      { kind: 'temp-alta',  start: ANCHOR - 20 * H,            dur: 100 * MIN, lo: 38.0, hi: 38.3, estado: 'pendiente' },
      { kind: 'caida',      start: ANCHOR - 5 * H - 12 * MIN,  dur: 0,        estado: 'pendiente' }
    ]
  },
  {
    id: 2, device: 2,
    start: ANCHOR - 6 * D + 4 * H,
    lastHr: ANCHOR - 3 * H - 10 * MIN, lastTemp: null, lastMove: ANCHOR - 3 * H - 12 * MIN,
    hrBase: 78, spo2Base: 95.6, spo2Min: 93, tBase: 36.3, ph: 2.1,
    hasTemp: false,                                                   // sensor de temperatura sin ninguna medición
    outages: [],
    events: [
      { kind: 'hr-alta',   start: ANCHOR - 30 * H, dur: 40 * MIN, lo: 121, hi: 130, estado: 'revisada' },
      { kind: 'spo2-baja', start: ANCHOR - 3 * H - 40 * MIN, dur: 20 * MIN, lo: 88, hi: 90, estado: 'pendiente' }
    ]
  }
];

const inWindow = (list, t) => list.find((e) => t >= e.start && t <= e.end);
const eventAt = (p, kind, t) => p.events.find((e) => e.kind === kind && t >= e.start && t <= e.start + e.dur);

function hrAt(p, t) {
  const h = (t % D) / H;
  let v = p.hrBase + 4.5 * Math.sin(2 * Math.PI * (h - 9) / 24) + 2.2 * Math.sin(t / (37 * MIN) + p.ph) + 1.4 * Math.sin(t / (11 * MIN) + 2 * p.ph) + gauss() * 1.3;
  const ev = eventAt(p, 'hr-alta', t) || eventAt(p, 'hr-baja', t);
  if (ev) v = between(ev.lo, ev.hi);
  return Math.round(v);
}
function spo2At(p, t) {
  let v = p.spo2Base + 0.8 * Math.sin(t / (53 * MIN) + p.ph) + gauss() * 0.6;
  v = clamp(Math.round(v), p.spo2Min, 99);
  const ev = eventAt(p, 'spo2-baja', t);
  if (ev) v = Math.round(between(ev.lo, ev.hi));
  return v;
}
function tempAt(p, t) {
  const h = (t % D) / H;
  let v = p.tBase + 0.22 * Math.sin(2 * Math.PI * (h - 18) / 24) + 0.05 * Math.sin(t / (29 * MIN) + p.ph) + gauss() * 0.04;
  const ev = eventAt(p, 'temp-alta', t);
  if (ev) v = between(ev.lo, ev.hi);
  return Math.round(v * 100) / 100;
}

/** Marcas de tiempo hacia atrás desde la última medición; mientras más viejas, más espaciadas. */
function timestamps(last, start, cadenceByAge, offsets) {
  const out = [];
  let t = last;
  while (t >= start) {
    out.push(t);
    const age = ANCHOR - t;
    t -= cadenceByAge(age) + Math.round((rand() - 0.5) * 2 * offsets) * 1000;
  }
  return out.reverse();
}
const hrCadence = (age) => (age < 2 * H ? 60e3 : age < 24 * H ? 5 * MIN : 15 * MIN);
const tempCadence = (age) => (age < 2 * H ? 2 * MIN : age < 24 * H ? 10 * MIN : 30 * MIN);

/* ---------- movimiento: rutina diaria con cambios de estado ---------- */
function movementRows(p) {
  const rows = [];
  const firstDay = Math.floor(p.start / D) * D;
  for (let day = firstDay; day <= ANCHOR; day += D) {
    // Noche: reposo con dos breves salidas de la cama
    const pushState = (t, state) => rows.push({ t: t + Math.round(rand() * 40) * 1000, state });
    pushState(day + 0 * H, 'reposo');
    pushState(day + between(2, 3.5) * H, 'actividad');
    pushState(day + between(3.6, 3.8) * H, 'reposo');
    // Día: de 07:00 a 21:30
    let t = day + 7 * H + Math.round(rand() * 20) * MIN;
    let state = 'actividad';
    while (t < day + 21.5 * H) {
      pushState(t, state);
      t += Math.round(between(15, 60)) * MIN;
      const r = rand();
      const next = r < 0.45 ? 'reposo' : r < 0.77 ? 'caminando' : 'actividad';
      state = next === state ? (state === 'reposo' ? 'caminando' : 'reposo') : next;
    }
    pushState(day + 21.6 * H, 'reposo');
  }
  const ev = p.events.find((e) => e.kind === 'caida');
  let list = rows.filter((r) => r.t >= p.start && r.t <= p.lastMove);
  if (ev) {
    list = list.filter((r) => !(r.t > ev.start - 10 * MIN && r.t < ev.start + 10 * MIN));
    list.push({ t: ev.start, state: 'posible_caida' }, { t: ev.start + 45e3, state: 'reposo' });
  }
  list = list.filter((r) => !inWindow(p.outages, r.t)).sort((a, b) => a.t - b.t);
  // Quita estados consecutivos repetidos (solo se registran cambios)
  const out = [];
  for (const r of list) { if (!out.length || out[out.length - 1].state !== r.state) out.push(r); }
  if (out.length && out[out.length - 1].state !== 'reposo' && p.lastMove < ANCHOR - 2 * H) {
    out.push({ t: p.lastMove, state: 'reposo' });
  }
  return out;
}

/* ---------- construir mediciones y alertas ---------- */
const medicionritmocardiaco = [];
const mediciontemperatura = [];
const medicionmovimiento = [];
const alerta = [];
const pendingAlertRows = [];

for (const p of profiles) {
  for (const t of timestamps(p.lastHr, p.start, hrCadence, 4)) {
    if (inWindow(p.outages, t)) continue;
    medicionritmocardiaco.push({ t, row: { frecuenciaCardiaca: hrAt(p, t), spo2: spo2At(p, t), idRitmoCardiaco: p.id, fecha: fmtDate(t), hora: fmtTime(t) } });
  }
  if (p.hasTemp) {
    for (const t of timestamps(p.lastTemp, p.start, tempCadence, 5)) {
      if (inWindow(p.outages, t)) continue;
      mediciontemperatura.push({ t, row: { temperatura: tempAt(p, t), idTemperatura: p.id, fecha: fmtDate(t), hora: fmtTime(t) } });
    }
  }
  for (const r of movementRows(p)) {
    medicionmovimiento.push({ t: r.t, row: { movimiento: r.state, idMovimiento: p.id, fecha: fmtDate(r.t), hora: fmtTime(r.t) } });
  }

  // Alertas: se describen con los valores reales que quedaron en las mediciones
  for (const ev of p.events) {
    const inEv = (list, field) => list.filter((m) => m.t >= ev.start && m.t <= ev.start + ev.dur && (m.row.idRitmoCardiaco === p.id || m.row.idTemperatura === p.id)).map((m) => m.row[field]);
    const mins = Math.round(ev.dur / MIN);
    let sensor, tipoAlerta, descripcion;
    if (ev.kind === 'hr-alta') {
      const v = inEv(medicionritmocardiaco, 'frecuenciaCardiaca'); sensor = 'ritmocardiaco'; tipoAlerta = 'Frecuencia cardíaca alta';
      descripcion = `Frecuencia cardíaca de hasta ${Math.max(...v)} BPM durante unos ${mins} min. Supera el límite configurado (120 BPM).`;
    } else if (ev.kind === 'hr-baja') {
      const v = inEv(medicionritmocardiaco, 'frecuenciaCardiaca'); sensor = 'ritmocardiaco'; tipoAlerta = 'Frecuencia cardíaca baja';
      descripcion = `Frecuencia cardíaca de hasta ${Math.min(...v)} BPM durante unos ${mins} min. Por debajo del límite configurado (50 BPM).`;
    } else if (ev.kind === 'spo2-baja') {
      const v = inEv(medicionritmocardiaco, 'spo2'); sensor = 'ritmocardiaco'; tipoAlerta = 'Saturación de oxígeno baja';
      descripcion = `SpO₂ de hasta ${Math.min(...v)} % durante unos ${mins} min. Por debajo del límite configurado (90 %).`;
    } else if (ev.kind === 'temp-alta') {
      const v = inEv(mediciontemperatura, 'temperatura'); sensor = 'temperatura'; tipoAlerta = 'Temperatura elevada';
      descripcion = `Temperatura de hasta ${Math.max(...v).toFixed(1)} °C durante unos ${mins} min. Supera el límite configurado (38.0 °C).`;
    } else {
      sensor = 'movimiento'; tipoAlerta = 'Posible caída';
      descripcion = 'El acelerómetro registró un posible evento de caída. Conviene verificar a la persona.';
    }
    const when = ev.start + 2 * MIN;
    pendingAlertRows.push({ t: when, row: { idAlerta: 0, idDispositivo: p.device, sensor, fecha: fmtDate(when), hora: fmtTime(when), tipoAlerta, descripcion, estado: ev.estado } });
  }
}
pendingAlertRows.sort((a, b) => a.t - b.t).forEach((a, i) => { a.row.idAlerta = i + 1; alerta.push(a.row); });

/* ---------- registro de envíos de las notificaciones (tabla PROPUESTA `notificacion`) ----------
 * Los estados de aquí son FICTICIOS: en modo demostración nunca se envía ningún correo. Sirven para que el dashboard
 * muestre cada estado: enviada, omitida (cuidador sin correo) y error con reintentos agotados. */
const notificacion = [];
const maskMail = (e) => (e ? e.slice(0, Math.min(3, e.indexOf('@'))) + '***' + e.slice(e.indexOf('@')) : '—');
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
for (const a of alerta) {
  const dev = dispositivo.find((d) => d.idDispositivo === a.idDispositivo);
  const when = Date.parse(`${a.fecha}T${a.hora}Z`);
  for (const rel of cuida.filter((c) => c.idAdultoMayor === dev.idAdultoMayor)) {
    const cg = cuidador.find((c) => c.idCuidador === rel.idCuidador);
    const ok = !!cg.correo && EMAIL.test(cg.correo);
    const failed = ok && dev.idDispositivo === 2 && a.estado === 'pendiente';        // la alerta pendiente del adulto mayor 2
    const row = { idNotificacion: notificacion.length + 1, idAlerta: a.idAlerta, idCuidador: cg.idCuidador, canal: 'correo',
      destino: ok ? maskMail(cg.correo) : '—', estado: 'enviada', intentos: 1, ultimoError: null,
      fechaCreacion: fmtStamp(when + 4e3), fechaUltimoIntento: fmtStamp(when + 9e3), fechaEnvio: fmtStamp(when + 9e3), proximoIntento: null };
    if (!ok) { Object.assign(row, { estado: 'omitida', intentos: 0, ultimoError: 'Sin destino válido para el canal correo', fechaUltimoIntento: fmtStamp(when + 4e3), fechaEnvio: null }); }
    else if (failed) { Object.assign(row, { estado: 'error', intentos: 3, ultimoError: 'Error SMTP: Imposible conectar al servidor SMTP.', fechaUltimoIntento: fmtStamp(when + 21 * MIN), fechaEnvio: null }); }
    notificacion.push(row);
  }
}

const byTime = (a, b) => a.t - b.t;
const rowsOf = (list) => list.sort(byTime).map((x) => x.row);

const data = {
  _meta: {
    descripcion: 'Datos FICTICIOS de demostración. Mismas tablas y columnas que la base de datos MySQL `vitalia`.',
    referencia: fmtStamp(ANCHOR),
    generadoCon: 'tools/generate-mock-data.mjs',
    notas: [
      'Las fechas se desplazan en el navegador para que la última medición del adulto mayor 1 sea reciente (config.mock.rebaseToNow).',
      'El adulto mayor 2 tiene un dispositivo que dejó de enviar datos hace ~3 h y un sensor de temperatura sin mediciones, para probar esos estados.',
      'La estructura de las tablas coincide con el volcado real `vitalia (1).sql` del repositorio del equipo (`ritmocardiaco` incluye idDispositivo y modelo; aquí se omite modelo).',
      'medicionmovimiento.movimiento es VARCHAR: valores usados aquí = reposo, caminando, actividad, posible_caida.',
      '`notificacion` es una tabla PROPUESTA (database/notificaciones_propuesta.sql), no existe en la base original. Sus estados son ficticios: en modo demostración no se envía ningún correo.'
    ]
  },
  adultomayor, cuidador, cuida, dispositivo, ritmocardiaco,
  medicionritmocardiaco: rowsOf(medicionritmocardiaco),
  temperatura,
  mediciontemperatura: rowsOf(mediciontemperatura),
  movimiento,
  medicionmovimiento: rowsOf(medicionmovimiento),
  alerta,
  notificacion
};

/* ---------- escritura ---------- */
function toJson(obj) {
  const parts = Object.entries(obj).map(([k, v]) => {
    if (Array.isArray(v)) {
      const lines = v.map((r) => '    ' + JSON.stringify(r)).join(',\n');
      return `  ${JSON.stringify(k)}: [\n${lines}\n  ]`;
    }
    return `  ${JSON.stringify(k)}: ${JSON.stringify(v, null, 2).replace(/\n/g, '\n  ')}`;
  });
  return '{\n' + parts.join(',\n') + '\n}\n';
}
const outPath = path.resolve(ROOT, args.out || 'dashboard/data/mock-data.json');
if (!args['no-json']) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, toJson(data));
}

if (args.sql) {
  const q = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'");
  const insert = (table, rows) => {
    if (!rows.length) return `-- ${table}: sin filas\n`;
    const cols = Object.keys(rows[0]);
    const chunks = [];
    for (let i = 0; i < rows.length; i += 400) {
      const vals = rows.slice(i, i + 400).map((r) => '(' + cols.map((c) => q(r[c])).join(', ') + ')').join(',\n  ');
      chunks.push(`INSERT INTO \`${table}\` (${cols.map((c) => '`' + c + '`').join(', ')}) VALUES\n  ${vals};`);
    }
    return chunks.join('\n') + '\n';
  };
  const order = ['adultomayor', 'cuidador', 'cuida', 'dispositivo', 'ritmocardiaco', 'temperatura', 'movimiento',
    'medicionritmocardiaco', 'mediciontemperatura', 'medicionmovimiento', 'alerta'];
  const sql = [
    '-- Vitalia · datos de PRUEBA para la base `vitalia_test` (NO usar en la base real).',
    `-- Generado con tools/generate-mock-data.mjs (referencia: ${fmtStamp(ANCHOR)}). Datos ficticios.`,
    'SET NAMES utf8mb4;',
    'USE `vitalia_test`;',
    ...order.map((t) => insert(t, data[t]))
  ].join('\n');
  const sqlPath = path.resolve(ROOT, args.sql);
  fs.mkdirSync(path.dirname(sqlPath), { recursive: true });
  fs.writeFileSync(sqlPath, sql);
  console.log('SQL de prueba:', path.relative(ROOT, sqlPath));
}

const counts = Object.entries(data).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k}=${v.length}`).join('  ');
console.log('Referencia:', fmtStamp(ANCHOR));
if (!args['no-json']) { console.log('JSON:', path.relative(ROOT, outPath), `(${(fs.statSync(outPath).size / 1024).toFixed(0)} KB)`); }
console.log(counts);
