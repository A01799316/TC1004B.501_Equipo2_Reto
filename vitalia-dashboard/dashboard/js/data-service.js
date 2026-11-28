/* ==========================================================================
   Vitalia · capa de datos
   --------------------------------------------------------------------------
   La interfaz SOLO habla con VitaliaData. Esta capa decide si los datos
   vienen del JSON simulado (mock) o de los endpoints PHP (api); ambos modos
   devuelven exactamente la misma forma, con los nombres reales de columnas.

   Regla de oro: en modo 'api' NUNCA se recurre a datos simulados. Si la
   conexión falla se lanza un VitaliaError y la interfaz lo muestra.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.VITALIA_CONFIG;
  var VU = window.VU;

  var qs = new URLSearchParams(window.location.search).get('modo');
  var MODE = (qs === 'api' || qs === 'mock') ? qs : CFG.mode;

  var SENSORS = ['ritmocardiaco', 'temperatura', 'movimiento'];
  var ID_COLUMN = { ritmocardiaco: 'idRitmoCardiaco', temperatura: 'idTemperatura', movimiento: 'idMovimiento' };

  function VitaliaError(code, message, detail) {
    this.name = 'VitaliaError';
    this.code = code;
    this.message = message;
    this.detail = detail || null;
  }
  VitaliaError.prototype = Object.create(Error.prototype);

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function fallValuesParam() {
    return (CFG.movement.fallValues || []).map(function (v) { return String(v).trim().toLowerCase(); }).filter(Boolean).join(',');
  }

  /* ======================================================================
     MODO API
     ====================================================================== */
  function apiRequest(endpoint, params, options) {
    options = options || {};
    var base = String(CFG.api.baseUrl).replace(/\/$/, '');
    var url = new URL(base + '/' + endpoint, window.location.href);
    Object.keys(params || {}).forEach(function (k) {
      var v = params[k];
      if (v !== undefined && v !== null && v !== '') { url.searchParams.set(k, v); }
    });

    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, CFG.api.timeoutMs);
    var init = { headers: { Accept: 'application/json' }, signal: ctrl.signal, cache: 'no-store' };
    if (options.body) {
      init.method = 'POST';
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(options.body);
    }

    return fetch(url.toString(), init).then(function (res) {
      return res.text().then(function (text) {
        var json = null;
        try { json = JSON.parse(text); } catch (e) { /* se maneja abajo */ }
        if (!json) {
          throw new VitaliaError('parse', 'El servidor respondió algo que no es JSON (' + endpoint + ', HTTP ' + res.status + ').', text.slice(0, 200));
        }
        if (!res.ok || json.ok === false) {
          var err = json.error || {};
          throw new VitaliaError(err.code || 'http', err.message || ('Error HTTP ' + res.status + ' en ' + endpoint), err.detail);
        }
        if (json.serverTime) {
          var st = VU.parseDb(json.serverTime);
          if (st != null) { VU.setClockOffset(st - Date.now()); }
        }
        return json.data;
      });
    }, function (e) {
      if (e && e.name === 'AbortError') {
        throw new VitaliaError('timeout', 'El servidor no respondió en ' + Math.round(CFG.api.timeoutMs / 1000) + ' s (' + endpoint + ').');
      }
      throw new VitaliaError('network', 'No se pudo conectar con el servidor (' + endpoint + ').');
    }).then(function (data) { clearTimeout(timer); return data; }, function (e) { clearTimeout(timer); throw e; });
  }

  var ApiService = {
    getPatients: function () { return apiRequest('patients.php'); },
    getDevices: function (id) { return apiRequest('devices.php', { idAdultoMayor: id }); },
    getCaregivers: function (id) { return apiRequest('caregivers.php', { idAdultoMayor: id }); },
    getLatest: function (id) {
      return apiRequest('latest.php', { idAdultoMayor: id, trendPoints: CFG.trendPoints, fallValues: fallValuesParam() });
    },
    getHistory: function (q) {
      return apiRequest('history.php', {
        idAdultoMayor: q.idAdultoMayor, sensor: q.sensor, from: q.from, to: q.to,
        bucketSeconds: q.bucketSeconds || 0, limit: q.limit || CFG.history.rowLimit, order: q.order || 'asc'
      });
    },
    getAlerts: function (q) {
      return apiRequest('alerts.php', { idAdultoMayor: q.idAdultoMayor, sensor: q.sensor, estado: q.estado, limit: q.limit || CFG.alerts.limit });
    },
    markAlertReviewed: function (idAlerta) {
      if (!CFG.features.markAlertReviewed) {
        return Promise.resolve({ ok: false, code: 'not_enabled' });
      }
      return apiRequest('alerts.php', {}, { body: { idAlerta: idAlerta, estado: CFG.alerts.reviewedValueToWrite } })
        .then(function () { return { ok: true }; });
    }
  };

  /* ======================================================================
     MODO MOCK  (imita las consultas del backend sobre mock-data.json)
     ====================================================================== */
  var mockDb = null;
  var mockLoading = null;
  var simulation = { active: false, timer: null, devices: {} };

  function shiftRow(row, shift) {
    var t = VU.parseDb(row.fecha, row.hora) + shift;
    var copy = {};
    Object.keys(row).forEach(function (k) { copy[k] = row[k]; });
    copy.fecha = VU.toDbDate(t);
    copy.hora = VU.toDbTime(t);
    return { t: t, row: copy };
  }

  function prepareMock(raw) {
    var anchor = VU.parseDb(raw._meta && raw._meta.referencia);
    var shift = (CFG.mock.rebaseToNow && anchor != null) ? Math.round((Date.now() - anchor) / 1000) * 1000 : 0;
    var byTime = function (a, b) { return a.t - b.t; };
    var db = {
      adultomayor: raw.adultomayor || [], cuidador: raw.cuidador || [], cuida: raw.cuida || [],
      dispositivo: raw.dispositivo || [], ritmocardiaco: raw.ritmocardiaco || [],
      temperatura: raw.temperatura || [], movimiento: raw.movimiento || [],
      series: {
        ritmocardiaco: (raw.medicionritmocardiaco || []).map(function (r) { return shiftRow(r, shift); }).sort(byTime),
        temperatura: (raw.mediciontemperatura || []).map(function (r) { return shiftRow(r, shift); }).sort(byTime),
        movimiento: (raw.medicionmovimiento || []).map(function (r) { return shiftRow(r, shift); }).sort(byTime)
      },
      alerta: (raw.alerta || []).map(function (r) { return shiftRow(r, shift); }).sort(byTime),
      // Tabla PROPUESTA `notificacion` (estados de envío FICTICIOS: en demostración no se envía ningún correo)
      notificacion: raw.notificacion ? raw.notificacion.map(function (n) { var c = {}; Object.keys(n).forEach(function (k) { c[k] = n[k]; }); return c; }) : null
    };
    return db;
  }

  function loadMock() {
    if (mockDb) { return Promise.resolve(mockDb); }
    if (mockLoading) { return mockLoading; }
    if (window.location.protocol === 'file:') {
      return Promise.reject(new VitaliaError('file_protocol',
        'El navegador no permite leer el JSON simulado desde file://. Abre el dashboard con un servidor local (ver README: "php -S localhost:8000" o XAMPP).'));
    }
    mockLoading = fetch(CFG.mock.dataUrl, { cache: 'no-store' }).then(function (res) {
      if (!res.ok) { throw new VitaliaError('mock_missing', 'No se encontró ' + CFG.mock.dataUrl + ' (HTTP ' + res.status + ').'); }
      return res.json();
    }).then(function (raw) {
      mockDb = prepareMock(raw);
      startSimulation();
      return mockDb;
    }).catch(function (e) {
      mockLoading = null;
      if (e instanceof VitaliaError) { throw e; }
      throw new VitaliaError('mock_parse', 'No se pudo leer el archivo de datos simulados: ' + e.message);
    });
    return mockLoading;
  }

  function deviceIdsOf(db, patientId) {
    return db.dispositivo.filter(function (d) { return Number(d.idAdultoMayor) === Number(patientId); }).map(function (d) { return d.idDispositivo; });
  }
  function sensorIdsOf(db, sensor, deviceIds) {
    return db[sensor].filter(function (s) { return deviceIds.indexOf(s.idDispositivo) !== -1; }).map(function (s) { return s[ID_COLUMN[sensor]]; });
  }
  /** Mediciones de un sensor para un adulto mayor, en orden cronológico. */
  function seriesFor(db, patientId, sensor) {
    var ids = sensorIdsOf(db, sensor, deviceIdsOf(db, patientId));
    var col = ID_COLUMN[sensor];
    return db.series[sensor].filter(function (m) { return ids.indexOf(m.row[col]) !== -1; });
  }
  var rowsOnly = function (list) { return list.map(function (m) { return m.row; }); };
  var last = function (list) { return list.length ? list[list.length - 1] : null; };

  /* --- simulación en tiempo real (solo mock; la interfaz la rotula como tal) --- */
  function startSimulation() {
    if (!CFG.mock.liveSimulation || simulation.timer) { return; }
    var staleMs = CFG.staleAfterMinutes * 60000;
    // Solo simula dispositivos que, al cargar, todavía estaban "activos".
    mockDb.dispositivo.forEach(function (d) {
      var newest = 0;
      SENSORS.forEach(function (s) {
        var l = last(seriesFor(mockDb, d.idAdultoMayor, s));
        if (l && l.t > newest) { newest = l.t; }
      });
      if (newest && Date.now() - newest <= staleMs) { simulation.devices[d.idDispositivo] = { tick: 0 }; simulation.active = true; }
    });
    if (!simulation.active) { return; }
    simulation.timer = setInterval(simulateTick, CFG.refreshIntervalMs);
  }

  function simulateTick() {
    var db = mockDb;
    var t = Date.now();
    Object.keys(simulation.devices).forEach(function (devId) {
      devId = Number(devId);
      var st = simulation.devices[devId];
      st.tick++;
      var patientId = db.dispositivo.filter(function (d) { return d.idDispositivo === devId; })[0].idAdultoMayor;
      var hr = last(seriesFor(db, patientId, 'ritmocardiaco'));
      if (hr) {
        var sensorId = sensorIdsOf(db, 'ritmocardiaco', [devId])[0];
        var bpm = Math.round(Math.min(92, Math.max(58, hr.row.frecuenciaCardiaca + (Math.random() - 0.5) * 5)));
        var spo2 = Math.round(Math.min(99, Math.max(95, hr.row.spo2 + (Math.random() - 0.5) * 2.2)));
        db.series.ritmocardiaco.push({ t: t, row: { frecuenciaCardiaca: bpm, spo2: spo2, idRitmoCardiaco: sensorId, fecha: VU.toDbDate(t), hora: VU.toDbTime(t) } });
      }
      var tp = last(seriesFor(db, patientId, 'temperatura'));
      if (tp && st.tick % 2 === 0) {
        var tId = sensorIdsOf(db, 'temperatura', [devId])[0];
        var temp = Math.round(Math.min(36.9, Math.max(36.0, tp.row.temperatura + (Math.random() - 0.5) * 0.14)) * 100) / 100;
        db.series.temperatura.push({ t: t + 1500, row: { temperatura: temp, idTemperatura: tId, fecha: VU.toDbDate(t + 1500), hora: VU.toDbTime(t + 1500) } });
      }
      var mv = last(seriesFor(db, patientId, 'movimiento'));
      if (mv && Math.random() < 0.12) {
        var states = ['reposo', 'caminando', 'actividad'].filter(function (s) { return s !== mv.row.movimiento; });
        var mId = sensorIdsOf(db, 'movimiento', [devId])[0];
        db.series.movimiento.push({ t: t + 800, row: { movimiento: states[Math.floor(Math.random() * states.length)], idMovimiento: mId, fecha: VU.toDbDate(t + 800), hora: VU.toDbTime(t + 800) } });
      }
    });
  }

  /* --- agrupación por intervalos (equivale al GROUP BY del backend) --- */
  function bucketize(sensor, list, secs) {
    var groups = {};
    var order = [];
    list.forEach(function (m) {
      var d = new Date(m.t);
      var secOfDay = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
      var b = Math.floor(secOfDay / secs);
      var key = m.row.fecha + '|' + b;
      if (!groups[key]) { groups[key] = { fecha: m.row.fecha, b: b, items: [] }; order.push(key); }
      groups[key].items.push(m.row);
    });
    var avg = function (items, col, dec) {
      var v = items.map(function (r) { return r[col]; }).filter(function (x) { return x != null; });
      if (!v.length) { return null; }
      var a = v.reduce(function (s, x) { return s + x; }, 0) / v.length;
      var f = Math.pow(10, dec);
      return Math.round(a * f) / f;
    };
    return order.map(function (key) {
      var g = groups[key];
      var start = g.b * secs;
      var hora = VU.toDbTime(new Date(2000, 0, 1, 0, 0, start).getTime());
      var row = { fecha: g.fecha, hora: hora, muestras: g.items.length };
      if (sensor === 'ritmocardiaco') { row.frecuenciaCardiaca = avg(g.items, 'frecuenciaCardiaca', 1); row.spo2 = avg(g.items, 'spo2', 1); }
      if (sensor === 'temperatura') { row.temperatura = avg(g.items, 'temperatura', 2); }
      return { t: VU.parseDb(g.fecha, hora), row: row };
    });
  }

  function parseRangeEdge(value, isEnd) {
    if (!value) { return isEnd ? Infinity : -Infinity; }
    var s = String(value).replace('T', ' ');
    if (s.length === 10) { return VU.parseDb(s, isEnd ? '23:59:59' : '00:00:00'); }
    return VU.parseDb(s.slice(0, 10), s.slice(11, 19));
  }

  var MockService = {
    getPatients: function () {
      return sleep(CFG.mock.latencyMs).then(loadMock).then(function (db) {
        // Mismo orden que el backend (ORDER BY idAdultoMayor)
        return db.adultomayor.slice().sort(function (a, b) { return a.idAdultoMayor - b.idAdultoMayor; });
      });
    },
    getDevices: function (patientId) {
      return sleep(CFG.mock.latencyMs).then(loadMock).then(function (db) {
        return db.dispositivo.filter(function (d) { return Number(d.idAdultoMayor) === Number(patientId); }).map(function (d) {
          var out = {}; Object.keys(d).forEach(function (k) { out[k] = d[k]; });
          out.sensores = {};
          SENSORS.forEach(function (s) { out.sensores[s] = db[s].filter(function (x) { return x.idDispositivo === d.idDispositivo; }); });
          return out;
        });
      });
    },
    getCaregivers: function (patientId) {
      return sleep(CFG.mock.latencyMs).then(loadMock).then(function (db) {
        return db.cuida.filter(function (c) { return Number(c.idAdultoMayor) === Number(patientId); }).map(function (c) {
          var person = db.cuidador.filter(function (x) { return x.idCuidador === c.idCuidador; })[0];
          return person ? { idCuidador: person.idCuidador, nombre: person.nombre, apellidos: person.apellidos, telefono: person.telefono, correo: person.correo, parentesco: c.parentesco } : null;
        }).filter(Boolean).sort(function (a, b) { return (a.apellidos + a.nombre).localeCompare(b.apellidos + b.nombre, 'es'); });
      });
    },
    getLatest: function (patientId) {
      return sleep(CFG.mock.latencyMs).then(loadMock).then(function (db) {
        var devs = deviceIdsOf(db, patientId);
        var n = CFG.trendPoints;
        var out = { idAdultoMayor: Number(patientId), idDispositivo: devs.length ? devs[0] : null };
        SENSORS.forEach(function (s) {
          var list = devs.length ? seriesFor(db, patientId, s) : [];
          out[s] = { ultima: last(list) ? last(list).row : null };
          if (s !== 'movimiento') { out[s].tendencia = rowsOnly(list.slice(-n)); }
        });
        var falls = fallValuesParam().split(',');
        var fallRows = (devs.length ? seriesFor(db, patientId, 'movimiento') : []).filter(function (m) {
          return falls.indexOf(String(m.row.movimiento).trim().toLowerCase()) !== -1;
        });
        out.movimiento.ultimoEvento = last(fallRows) ? last(fallRows).row : null;
        return out;
      });
    },
    getHistory: function (q) {
      return sleep(CFG.mock.latencyMs).then(loadMock).then(function (db) {
        var from = parseRangeEdge(q.from, false), to = parseRangeEdge(q.to, true);
        var limit = q.limit || CFG.history.rowLimit;
        var list = seriesFor(db, q.idAdultoMayor, q.sensor).filter(function (m) { return m.t >= from && m.t <= to; });
        var bucket = q.sensor === 'movimiento' ? 0 : (q.bucketSeconds || 0);
        if (bucket > 0) { list = bucketize(q.sensor, list, bucket); }
        var truncated = list.length > limit;
        if (truncated) { list = list.slice(list.length - limit); }       // conserva lo más reciente
        var rows = rowsOnly(list);
        if (q.order === 'desc') { rows.reverse(); }
        return { sensor: q.sensor, rows: rows, truncated: truncated, bucketSeconds: bucket };
      });
    },
    getAlerts: function (q) {
      return sleep(CFG.mock.latencyMs).then(loadMock).then(function (db) {
        var devs = q.idAdultoMayor != null ? deviceIdsOf(db, q.idAdultoMayor) : null;      // sin adulto mayor = todos
        var rows = db.alerta.filter(function (a) { return devs === null || devs.indexOf(a.row.idDispositivo) !== -1; });
        if (q.sensor) { rows = rows.filter(function (a) { return a.row.sensor === q.sensor; }); }
        if (q.estado) { rows = rows.filter(function (a) { return String(a.row.estado).toLowerCase() === String(q.estado).toLowerCase(); }); }
        rows = rows.slice().sort(function (a, b) { return (b.t - a.t) || (b.row.idAlerta - a.row.idAlerta); });
        return rows.slice(0, q.limit || CFG.alerts.limit).map(function (a) {
          var out = {};
          Object.keys(a.row).forEach(function (k) { out[k] = a.row[k]; });
          var dev = db.dispositivo.filter(function (d) { return d.idDispositivo === a.row.idDispositivo; })[0];
          out.idAdultoMayor = dev ? dev.idAdultoMayor : null;
          out.notificaciones = notificationSummary(db, a.row.idAlerta);
          return out;
        });
      });
    },
    markAlertReviewed: function () {
      // Sin backend no existe dónde guardar el cambio: nunca se simula un éxito.
      return Promise.resolve({ ok: false, code: 'no_backend' });
    }
  };


  /* --- estado de ENVÍO de las notificaciones (misma forma que api/alerts.php) --- */
  function notificationSummary(db, alertId) {
    if (!db.notificacion) { return null; }               // sin tabla = no disponible
    var by = {};
    db.notificacion.forEach(function (n) {
      if (n.idAlerta !== alertId) { return; }
      var c = by[n.canal] || (by[n.canal] = { canal: n.canal, total: 0, enviada: 0, pendiente: 0, error: 0, omitida: 0, agotada: 0 });
      var key = n.estado === 'enviando' ? 'pendiente' : n.estado;
      c.total++;
      if (key in c) { c[key]++; }
      if (n.estado === 'error' && n.intentos >= 3) { c.agotada++; }
    });
    return Object.keys(by).map(function (k) { return by[k]; });
  }

  /* --- SOLO DEMOSTRACIÓN: genera una alerta ficticia nueva para ver el aviso visual y sonoro --- */
  var simulatedAlerts = 0;
  var ALERT_KINDS = [
    { sensor: 'ritmocardiaco', tipo: 'Frecuencia cardíaca alta', desc: 'Frecuencia cardíaca de 128 BPM. Supera el límite configurado (120 BPM).' },
    { sensor: 'movimiento', tipo: 'Posible caída', desc: 'El acelerómetro registró un posible evento de caída.' },
    { sensor: 'ritmocardiaco', tipo: 'Saturación de oxígeno baja', desc: 'SpO₂ de 88 %. Por debajo del límite configurado (90 %).' },
    { sensor: 'temperatura', tipo: 'Temperatura elevada', desc: 'Temperatura de 38.4 °C. Supera el límite configurado (38.0 °C).' }
  ];
  function simulateAlert(patientId) {
    return loadMock().then(function (db) {
      var devs = deviceIdsOf(db, patientId);
      if (!devs.length) { return null; }
      var kind = ALERT_KINDS[simulatedAlerts++ % ALERT_KINDS.length];
      var t = Date.now();
      var id = db.alerta.reduce(function (m, a) { return Math.max(m, a.row.idAlerta); }, 0) + 1;
      var row = { idAlerta: id, idDispositivo: devs[0], sensor: kind.sensor, fecha: VU.toDbDate(t), hora: VU.toDbTime(t),
        tipoAlerta: kind.tipo, descripcion: '[SIMULADA · demostración] ' + kind.desc, estado: (CFG.alerts.pendingValues || ['pendiente'])[0] };
      db.alerta.push({ t: t, row: row });
      // Registros de envío FICTICIOS: nacen "pendiente" y a los pocos segundos pasan a enviada/omitida (no se envía nada real).
      if (db.notificacion) {
        var rels = db.cuida.filter(function (c) { return Number(c.idAdultoMayor) === Number(patientId); });
        var created = rels.map(function (rel) {
          var cg = db.cuidador.filter(function (x) { return x.idCuidador === rel.idCuidador; })[0];
          var n = { idNotificacion: db.notificacion.length + 1, idAlerta: id, idCuidador: rel.idCuidador, canal: 'correo', destino: '—', estado: 'pendiente', intentos: 0, ultimoError: null };
          db.notificacion.push(n);
          return { n: n, ok: VU.isEmail(cg && cg.correo) };
        });
        setTimeout(function () {
          created.forEach(function (c) { c.n.estado = c.ok ? 'enviada' : 'omitida'; c.n.intentos = c.ok ? 1 : 0; });
        }, 6000);
      }
      return row;
    });
  }

  var service = MODE === 'api' ? ApiService : MockService;

  window.VitaliaData = {
    mode: MODE,
    isMock: MODE === 'mock',
    SENSORS: SENSORS,
    VitaliaError: VitaliaError,
    /** true si en modo mock hay datos que se están generando en vivo (simulación). */
    isSimulating: function () { return MODE === 'mock' && simulation.active; },
    getPatients: service.getPatients,
    getDevices: service.getDevices,
    getCaregivers: service.getCaregivers,
    getLatest: service.getLatest,
    getHistory: service.getHistory,
    getAlerts: service.getAlerts,
    markAlertReviewed: service.markAlertReviewed,
    /** Solo existe en modo demostración (en modo API es undefined: nunca se fabrican alertas reales). */
    simulateAlert: MODE === 'mock' ? simulateAlert : undefined
  };
})();
