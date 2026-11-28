/* Vitalia · utilidades compartidas (fechas, formato, estados, teléfonos, CSV).
 * No toca el DOM ni hace peticiones: son funciones puras fáciles de probar. */
(function () {
  'use strict';

  var CFG = window.VITALIA_CONFIG;

  /* ---------- reloj ----------
   * En modo API se usa la hora que devuelve el servidor (serverTime) para que
   * "hace 3 min" y el estado "sin datos recientes" no dependan de que el reloj
   * de este equipo coincida con el de la base de datos. */
  var clockOffsetMs = 0;
  function setClockOffset(ms) { clockOffsetMs = ms || 0; }
  function now() { return Date.now() + clockOffsetMs; }

  /* ---------- fechas de MySQL (DATE + TIME) ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /** Combina las columnas `fecha` y `hora` en milisegundos. Devuelve null si no son válidas. */
  function parseDb(fecha, hora) {
    if (!fecha) { return null; }
    var f = String(fecha);
    var d = f.slice(0, 10);
    var t = hora == null ? (f.length > 10 ? f.slice(11, 19) : '00:00:00') : String(hora).slice(0, 8);
    if (/^\d{2}:\d{2}$/.test(t)) { t += ':00'; }
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
    var mt = /^(\d{2}):(\d{2}):(\d{2})$/.exec(t);
    if (!m || !mt) { return null; }
    return new Date(+m[1], +m[2] - 1, +m[3], +mt[1], +mt[2], +mt[3]).getTime();
  }
  function toDbDate(ms) { var d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function toDbTime(ms) { var d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds()); }
  function toDbStamp(ms) { return toDbDate(ms) + ' ' + toDbTime(ms); }
  function rowTime(row) { return row ? parseDb(row.fecha, row.hora) : null; }

  /* ---------- formato para pantalla ---------- */
  var LOCALE = CFG.locale || 'es-MX';
  var fmtFull = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  var fmtDay = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric' });
  var fmtDayShort = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' });

  function dayStart(ms) { var d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }

  function fmtTime(ms) { return ms == null ? '—' : toDbTime(ms); }
  function fmtDate(ms) { return ms == null ? '—' : fmtDay.format(ms).replace(/\./g, ''); }
  function fmtFull_(ms) { return ms == null ? '—' : fmtFull.format(ms).replace(/\./g, ''); }

  /** "Hoy, 09:59:48" · "Ayer, 23:10:05" · "23 nov, 14:05:00" */
  function fmtSmart(ms, withSeconds) {
    if (ms == null) { return '—'; }
    var time = toDbTime(ms);
    if (withSeconds === false) { time = time.slice(0, 5); }
    var diffDays = Math.round((dayStart(now()) - dayStart(ms)) / 86400000);
    if (diffDays === 0) { return 'Hoy, ' + time; }
    if (diffDays === 1) { return 'Ayer, ' + time; }
    var sameYear = new Date(ms).getFullYear() === new Date(now()).getFullYear();
    return (sameYear ? fmtDayShort.format(ms) : fmtDay.format(ms)).replace(/\./g, '') + ', ' + time;
  }

  /** "hace 12 s" · "hace 3 min" · "hace 3 h 10 min" · "hace 2 días" */
  function fmtAgo(ms) {
    if (ms == null) { return ''; }
    var s = Math.max(0, Math.round((now() - ms) / 1000));
    if (s < 5) { return 'justo ahora'; }
    if (s < 60) { return 'hace ' + s + ' s'; }
    var m = Math.floor(s / 60);
    if (m < 60) { return 'hace ' + m + ' min'; }
    var h = Math.floor(m / 60);
    if (h < 24) { return 'hace ' + h + ' h' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); }
    var d = Math.floor(h / 24);
    return 'hace ' + d + (d === 1 ? ' día' : ' días');
  }

  function calcAge(fechaNacimiento) {
    var ms = parseDb(fechaNacimiento, '00:00:00');
    if (ms == null) { return null; }
    var b = new Date(ms), n = new Date(now());
    var age = n.getFullYear() - b.getFullYear();
    var beforeBirthday = n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate());
    return beforeBirthday ? age - 1 : age;
  }

  function fullName(p) { return p ? [p.nombre, p.apellidos].filter(Boolean).join(' ') : ''; }
  function initials(p) {
    var a = (p && p.nombre ? p.nombre.trim()[0] : '') || '';
    var b = (p && p.apellidos ? p.apellidos.trim()[0] : '') || '';
    return (a + b).toUpperCase();
  }

  function escapeHtml(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtNumber(v, decimals) {
    if (v == null || isNaN(v)) { return '—'; }
    return Number(v).toLocaleString(LOCALE, { minimumFractionDigits: decimals || 0, maximumFractionDigits: decimals || 0 });
  }

  /* ---------- estado de una medición según los límites configurables ---------- */
  /** @returns {{level:'ok'|'warning'|'alert'|'none', direction:'low'|'high'|null}} */
  function evaluate(metric, value) {
    var t = CFG.thresholds[metric];
    if (!t || value == null || isNaN(value)) { return { level: 'none', direction: null }; }
    if (t.alertaMin != null && value < t.alertaMin) { return { level: 'alert', direction: 'low' }; }
    if (t.alertaMax != null && value > t.alertaMax) { return { level: 'alert', direction: 'high' }; }
    if (t.avisoMin != null && value < t.avisoMin) { return { level: 'warning', direction: 'low' }; }
    if (t.avisoMax != null && value > t.avisoMax) { return { level: 'warning', direction: 'high' }; }
    return { level: 'ok', direction: null };
  }

  var LEVEL_LABEL = { ok: 'Dentro del rango', warning: 'Atención', alert: 'Alerta', none: 'Sin medición' };
  function levelLabel(ev) {
    if (ev.level === 'warning' || ev.level === 'alert') {
      return LEVEL_LABEL[ev.level] + (ev.direction === 'low' ? ': por debajo' : ': por encima');
    }
    return LEVEL_LABEL[ev.level];
  }

  /* ---------- movimiento (VARCHAR libre definido por el equipo) ---------- */
  var fallSet = {}, labelMap = {};
  (CFG.movement.fallValues || []).forEach(function (v) { fallSet[String(v).trim().toLowerCase()] = true; });
  Object.keys(CFG.movement.labels || {}).forEach(function (k) { labelMap[k.trim().toLowerCase()] = CFG.movement.labels[k]; });

  function movementInfo(raw) {
    var key = String(raw == null ? '' : raw).trim().toLowerCase();
    return { raw: raw, label: labelMap[key] || (raw == null ? '—' : String(raw)), isFall: !!fallSet[key] };
  }

  /* ---------- alertas ---------- */
  function alertState(estado) {
    var e = String(estado == null ? '' : estado).trim().toLowerCase();
    if ((CFG.alerts.pendingValues || []).some(function (v) { return String(v).toLowerCase() === e; })) { return 'pending'; }
    if ((CFG.alerts.reviewedValues || []).some(function (v) { return String(v).toLowerCase() === e; })) { return 'reviewed'; }
    return 'other';
  }

  /* ---------- contacto ---------- */
  /** Valida un teléfono y arma el formato internacional para WhatsApp y llamadas. */
  function phoneInfo(raw) {
    var s = raw == null ? '' : String(raw).trim();
    var digits = s.replace(/\D/g, '');
    var res = { valid: false, e164: null, digits: null, display: s };
    if (!digits) { return res; }
    if (s.charAt(0) === '+') {
      if (digits.length >= 11 && digits.length <= 15) { res.valid = true; res.digits = digits; }
    } else if (digits.length === 10) {
      res.valid = true; res.digits = (CFG.contact.defaultCountryCode || '') + digits;
    } else if (digits.length >= 11 && digits.length <= 15) {
      res.valid = true; res.digits = digits;
    }
    if (res.valid) { res.e164 = '+' + res.digits; }
    return res;
  }
  function isEmail(v) { return typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()); }

  /* ---------- CSV ---------- */
  function csvCell(v) {
    if (v == null) { return ''; }
    var s = String(v);
    // Evita que Excel interprete un texto como fórmula (=, +, -, @)
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) { s = "'" + s; }
    return /[",;\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function toCsv(columns, rows) {
    var lines = [columns.join(',')];
    rows.forEach(function (r) { lines.push(columns.map(function (c) { return csvCell(r[c]); }).join(',')); });
    return '﻿' + lines.join('\r\n') + '\r\n';   // BOM para que Excel abra bien los acentos
  }
  function downloadText(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  function slug(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  }

  /* ---------- varios ---------- */
  function minMax(values) {
    var v = values.filter(function (x) { return x != null && !isNaN(x); });
    if (!v.length) { return null; }
    return { min: Math.min.apply(null, v), max: Math.max.apply(null, v) };
  }
  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  window.VU = {
    setClockOffset: setClockOffset, now: now,
    parseDb: parseDb, toDbDate: toDbDate, toDbTime: toDbTime, toDbStamp: toDbStamp, rowTime: rowTime, dayStart: dayStart,
    fmtTime: fmtTime, fmtDate: fmtDate, fmtFull: fmtFull_, fmtSmart: fmtSmart, fmtAgo: fmtAgo, fmtNumber: fmtNumber,
    calcAge: calcAge, fullName: fullName, initials: initials, escapeHtml: escapeHtml,
    evaluate: evaluate, levelLabel: levelLabel, movementInfo: movementInfo, alertState: alertState,
    phoneInfo: phoneInfo, isEmail: isEmail,
    toCsv: toCsv, downloadText: downloadText, slug: slug,
    minMax: minMax, prefersReducedMotion: prefersReducedMotion
  };
})();
