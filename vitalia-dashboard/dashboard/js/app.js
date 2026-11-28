/* ==========================================================================
   Vitalia · lógica de la interfaz
   --------------------------------------------------------------------------
   Esta capa NO sabe si los datos son simulados o reales: solo usa VitaliaData.
   Todos los estados (verde / ámbar / rojo, activo / sin datos, etc.) se
   calculan aquí a partir de los datos recibidos y de config.js.
   ========================================================================== */
(function () {
  'use strict';

  var CFG = window.VITALIA_CONFIG;
  var VU = window.VU;
  var VD = window.VitaliaData;
  var VC = window.VitaliaCharts;
  var icon = window.VitaliaIcons.icon;
  var h = VU.escapeHtml;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  var VIEWS = ['resumen', 'graficas', 'historial', 'alertas', 'cuidadores'];
  var VIEW_TITLES = { resumen: 'Resumen', graficas: 'Gráficas', historial: 'Historial', alertas: 'Alertas', cuidadores: 'Cuidadores' };
  var SENSOR_ICON = { ritmocardiaco: 'heart-pulse', temperatura: 'thermometer', movimiento: 'activity' };
  var LEVEL_ICON = { ok: 'circle-check', warning: 'triangle-alert', alert: 'circle-alert', neutral: 'clock', none: 'clock' };

  /* Columnas de cada tabla de mediciones, en el orden y con los nombres REALES de la base de datos. */
  var TABLE_COLUMNS = {
    ritmocardiaco: [
      { key: 'frecuenciaCardiaca', label: 'Frecuencia cardíaca', unit: 'BPM', num: true },
      { key: 'spo2', label: 'SpO₂', unit: '%', num: true },
      { key: 'idRitmoCardiaco', label: 'ID sensor', num: true },
      { key: 'fecha', label: 'Fecha', num: true },
      { key: 'hora', label: 'Hora', num: true }
    ],
    temperatura: [
      { key: 'temperatura', label: 'Temperatura', unit: '°C', num: true },
      { key: 'idTemperatura', label: 'ID sensor', num: true },
      { key: 'fecha', label: 'Fecha', num: true },
      { key: 'hora', label: 'Hora', num: true }
    ],
    movimiento: [
      { key: 'movimiento', label: 'Movimiento' },
      { key: 'idMovimiento', label: 'ID sensor', num: true },
      { key: 'fecha', label: 'Fecha', num: true },
      { key: 'hora', label: 'Hora', num: true }
    ]
  };

  /* ---------- estado ---------- */
  function newPart() { return { status: 'loading', data: null, at: null }; }
  var state = {
    view: 'resumen',
    patients: [],
    patientId: null,
    token: 0,                         // invalida respuestas que llegan tarde de otro adulto mayor
    latest: newPart(), devices: newPart(), alerts: newPart(), caregivers: newPart(),
    errors: {},                       // un error por origen de datos (latest, alerts, chart…)
    chart: { metric: 'frecuenciaCardiaca', period: 'hora', cache: {}, reqId: 0 },
    history: { patientId: null, results: null, status: 'idle', query: null },
    alertFilters: { sensor: '', estado: '', from: '', to: '' },
    alertsView: [],
    watch: { baseline: false, busy: false, seen: {}, byPatient: {}, unseen: 0, soundHintShown: false },
    timer: null,
    busy: false
  };
  window.__vitalia = state;           // solo para depurar desde la consola

  /* ---------- utilidades de pantalla ---------- */
  /** Cambia el HTML solo si es distinto: así el sondeo no roba el foco ni parpadea. */
  function setHtml(el, html) {
    if (!el) { return; }
    if (el.__html === html) { return; }
    el.__html = html;
    el.innerHTML = html;
  }

  function injectIcons() {
    $$('[data-icon]').forEach(function (el) {
      if (!el.firstChild) { el.innerHTML = icon(el.getAttribute('data-icon'), { size: el.closest('.app-nav') ? 22 : 20 }); }
    });
  }

  function toast(message, kind) {
    var region = $('#toast-region');
    var el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = icon(kind === 'error' ? 'circle-alert' : 'info', { size: 18 }) + '<span>' + h(message) + '</span>';
    region.appendChild(el);
    setTimeout(function () { el.classList.add('is-leaving'); setTimeout(function () { el.remove(); }, 250); }, 5500);
  }

  function chip(kind, iconName, text) {
    return '<span class="chip chip-' + kind + '">' + icon(iconName, { size: 14 }) + h(text) + '</span>';
  }
  function levelChip(level, text) {
    var kind = level === 'none' ? 'neutral' : level;
    return chip(kind, LEVEL_ICON[level] || 'clock', text);
  }

  function emptyState(iconName, title, text, extraHtml) {
    return '<div class="empty"><span class="empty-icon">' + icon(iconName, { size: 22 }) + '</span><strong>' + h(title) + '</strong>' +
      (text ? '<p>' + h(text) + '</p>' : '') + (extraHtml || '') + '</div>';
  }
  function errorState(title, err) {
    return '<div class="empty"><span class="empty-icon">' + icon('cloud-off', { size: 22 }) + '</span><strong>' + h(title) + '</strong>' +
      (err ? '<p>' + h(err.message || String(err)) + '</p>' : '') +
      '<button type="button" class="btn btn-secondary" data-action="retry">' + icon('refresh-cw', { size: 16 }) + 'Reintentar</button></div>';
  }

  function patientName() { return VU.fullName(currentPatient()); }
  function currentPatient() {
    return state.patients.filter(function (p) { return Number(p.idAdultoMayor) === Number(state.patientId); })[0] || null;
  }
  function connectionFailed() { return Object.keys(state.errors).length > 0; }
  function setError(name, err) { if (err) { state.errors[name] = err; } else { delete state.errors[name]; } }
  function staleMs() { return CFG.staleAfterMinutes * 60000; }
  function isOld(t) { return t != null && (VU.now() - t) > staleMs(); }

  /* ---------- carga de datos ---------- */
  function loadPart(name, token, fetcher) {
    return fetcher().then(function (data) {
      if (token !== state.token) { return; }
      state[name] = { status: 'ready', data: data, at: Date.now() };
      setError(name, null);
    }, function (err) {
      if (token !== state.token) { return; }
      var prev = state[name];
      // Si ya había datos, se conservan (marcados como posiblemente desactualizados). Nunca se inventan datos.
      state[name] = prev.data ? { status: 'ready', data: prev.data, at: prev.at } : { status: 'error', data: null, at: null };
      setError(name, err);
    }).then(renderAll);
  }

  function loadAll() {
    var token = state.token, id = state.patientId;
    return Promise.all([
      loadPart('latest', token, function () { return VD.getLatest(id); }),
      loadPart('devices', token, function () { return VD.getDevices(id); }),
      loadPart('alerts', token, function () { return VD.getAlerts({ idAdultoMayor: id, limit: CFG.alerts.limit }); }),
      loadPart('caregivers', token, function () { return VD.getCaregivers(id); })
    ]);
  }

  function selectPatient(id) {
    state.patientId = Number(id);
    state.token++;
    state.latest = newPart(); state.devices = newPart(); state.alerts = newPart(); state.caregivers = newPart();
    state.errors = {};
    state.chart.cache = {};
    state.chart.reqId++;
    state.history = { patientId: null, results: null, status: 'idle', query: null };
    resetAlertFilters();
    $('#h-paciente').textContent = patientName();
    renderAll();
    loadAll();
    if (state.view === 'graficas') { loadChart(); }
    if (state.view === 'historial') { initHistory(); }
  }

  /** Sondeo periódico: solo datos "en vivo". Los catálogos (cuidadores, dispositivo) no cambian cada 5 s. */
  function tick(manual) {
    if (!state.patientId || state.busy) { return Promise.resolve(); }
    if (document.hidden && !manual) { return Promise.resolve(); }
    state.busy = true;
    var token = state.token, id = state.patientId;
    var btn = $('#btn-refresh');
    btn.classList.add('is-busy');
    var jobs = [
      loadPart('latest', token, function () { return VD.getLatest(id); }),
      loadPart('alerts', token, function () { return VD.getAlerts({ idAdultoMayor: id, limit: CFG.alerts.limit }); }),
      pollWatch()
    ];
    if (state.errors.devices) { jobs.push(loadPart('devices', token, function () { return VD.getDevices(id); })); }
    if (state.errors.caregivers) { jobs.push(loadPart('caregivers', token, function () { return VD.getCaregivers(id); })); }
    if (state.view === 'graficas') { jobs.push(loadChart({ silent: true })); }
    return Promise.all(jobs).then(function () { state.busy = false; btn.classList.remove('is-busy'); },
      function () { state.busy = false; btn.classList.remove('is-busy'); });
  }

  function refreshNow() { return tick(true); }

  /* ---------- derivados ---------- */
  function lastMeasurementMs() {
    var L = state.latest.data;
    if (!L) { return null; }
    var times = ['ritmocardiaco', 'temperatura', 'movimiento'].map(function (s) { return VU.rowTime(L[s] && L[s].ultima); }).filter(function (t) { return t != null; });
    return times.length ? Math.max.apply(null, times) : null;
  }

  /** Estado del dispositivo calculado SOLO a partir de la última medición (no existe columna de conexión en MySQL). */
  function deviceStatus() {
    if (state.latest.status === 'loading') { return { key: 'loading' }; }
    var L = state.latest.data;
    if (!L) { return { key: 'error' }; }
    if (L.idDispositivo == null) { return { key: 'nodevice' }; }
    var last = lastMeasurementMs();
    if (last == null) { return { key: 'nodata' }; }
    return { key: isOld(last) ? 'stale' : 'active', lastMs: last };
  }

  function pendingInfo() {
    var list = state.alerts.data;
    if (!list) { return { known: false, count: null }; }
    var count = list.filter(function (a) { return VU.alertState(a.estado) === 'pending'; }).length;
    // Si hay alertas pero ningún "estado" coincide con la configuración, no se puede afirmar cuántas están pendientes.
    var known = list.length === 0 || list.some(function (a) { return VU.alertState(a.estado) !== 'other'; });
    return { known: known, count: count };
  }

  /* ======================================================================
     RENDER
     ====================================================================== */
  function renderAll() {
    renderHeader();
    renderBanners();
    renderPatientCard();
    renderMetricCards();
    renderDeviceCard();
    renderRecentAlerts();
    renderAlertsView();
    renderCaregivers();
    renderPatientOptions();
  }

  /* ---------- encabezado ---------- */
  function renderHeader() {
    var st = deviceStatus();
    var rc = $('#reception');
    var map = {
      loading: ['is-loading', 'Conectando…'],
      active: ['is-active', 'Recibiendo datos'],
      stale: ['is-stale', 'Sin datos recientes'],
      nodata: ['is-nodata', 'Sin mediciones'],
      nodevice: ['is-nodevice', 'Sin dispositivo'],
      error: ['is-error', 'Sin conexión con el servidor']
    };
    var key = connectionFailed() ? 'error' : st.key;
    rc.className = 'reception ' + map[key][0];
    $('#reception-text').textContent = map[key][1];

    var time = $('#last-measurement');
    var last = lastMeasurementMs();
    if (last != null) {
      time.textContent = VU.fmtSmart(last);
      time.setAttribute('datetime', VU.toDbStamp(last).replace(' ', 'T'));
      time.title = VU.fmtFull(last);
    } else {
      time.textContent = state.latest.status === 'loading' ? 'Cargando…' : 'Sin registros';
      time.removeAttribute('datetime');
      time.removeAttribute('title');
    }

    var p = pendingInfo();
    var badge = $('#bell-badge'), navCount = $('#nav-alert-count'), bell = $('#btn-bell');
    if (p.known && p.count > 0) {
      badge.hidden = false; badge.textContent = p.count;
      navCount.hidden = false; navCount.textContent = p.count;
      bell.setAttribute('aria-label', 'Alertas pendientes: ' + p.count + '. Abrir alertas');
    } else {
      badge.hidden = true; navCount.hidden = true;
      bell.setAttribute('aria-label', p.known ? 'Sin alertas pendientes. Abrir alertas' : 'Abrir alertas');
    }
  }

  function renderModeBadges() {
    var box = $('#mode-badges');
    var foot = $('#footer-mode');
    if (VD.isMock) {
      var html = '<span class="chip chip-demo">' + icon('info', { size: 14 }) + 'Modo demostración</span>' +
        '<span class="mode-text">Datos ficticios: no provienen del dispositivo ni de MySQL.</span>';
      if (VD.isSimulating()) {
        html += '<span class="chip chip-demo">' + icon('activity', { size: 14 }) + 'Simulación en tiempo real</span>';
      }
      setHtml(box, html);
      foot.textContent = 'Modo demostración: se leen datos simulados de dashboard/data/mock-data.json. Cambia a modo API en js/config.js.';
    } else {
      setHtml(box, '<span class="chip chip-real">' + icon('wifi', { size: 14 }) + 'Datos reales · API</span>' +
        '<span class="mode-text">Se actualizan cada ' + Math.round(CFG.refreshIntervalMs / 1000) + ' s desde MySQL.</span>');
      foot.textContent = 'Modo API: datos leídos de la base de datos vitalia mediante ' + CFG.api.baseUrl + '/*.php.';
    }
  }

  /* ---------- avisos ---------- */
  function renderBanners() {
    var html = '';
    var names = Object.keys(state.errors);
    if (names.length) {
      var err = state.errors[names[0]];
      var hasData = !!(state.latest.data || state.alerts.data);
      var seconds = Math.round(CFG.refreshIntervalMs / 1000);
      var body;
      if (hasData) {
        var at = state.latest.at ? VU.fmtAgo(state.latest.at - 0 + (VU.now() - Date.now())) : '';
        body = h(err.message) + ' Se muestran los <strong>últimos datos recibidos' + (at ? ' (' + at + ')' : '') + '</strong>; pueden estar desactualizados. Reintentando cada ' + seconds + ' s.';
      } else {
        body = h(err.message);
      }
      if (!VD.isMock && !hasData) {
        body += ' Comprueba que Apache y MySQL estén activos en XAMPP y que exista <code>api/config.php</code>.';
      }
      html += '<div class="banner banner-alert" role="alert">' + icon('cloud-off', { size: 20 }) +
        '<div class="banner-body"><strong class="banner-title">' + (hasData ? 'No se pudo actualizar desde el servidor' : 'No se pudieron cargar los datos') + '</strong>' + body +
        '<div class="banner-actions"><button type="button" class="btn btn-secondary btn-sm" data-action="retry">' + icon('refresh-cw', { size: 14 }) + 'Reintentar ahora</button></div></div></div>';
    }
    var st = deviceStatus();
    if (st.key === 'stale' && !names.length) {
      html += '<div class="banner banner-warning" role="status">' + icon('triangle-alert', { size: 20 }) +
        '<div class="banner-body"><strong class="banner-title">El dispositivo no envía mediciones recientes</strong>' +
        'La última llegó ' + h(VU.fmtAgo(st.lastMs)) + ' (' + h(VU.fmtSmart(st.lastMs)) + '); el límite configurado es de ' + CFG.staleAfterMinutes +
        ' min. Los valores mostrados son los últimos registrados, no lecturas actuales.</div></div>';
    }
    setHtml($('#banner-area'), html);
  }

  /* ---------- tarjeta del adulto mayor ---------- */
  function renderPatientCard() {
    var el = $('#patient-card');
    var p = currentPatient();
    if (!p) { setHtml(el, '<div class="skel" style="height:56px;width:100%"></div>'); return; }
    var age = VU.calcAge(p.fechaNacimiento);
    var born = VU.parseDb(p.fechaNacimiento, '00:00:00');
    var phone = VU.phoneInfo(p.telefono);
    var dev = state.devices.data && state.devices.data[0];
    var devText = state.devices.status === 'loading' ? 'Cargando…' : dev ? (h(dev.modelo || 'Dispositivo') + ' · #' + h(dev.idDispositivo)) : 'Sin dispositivo asignado';
    setHtml(el,
      '<div class="avatar" aria-hidden="true">' + h(VU.initials(p)) + '</div>' +
      '<div class="patient-main"><h2 class="patient-name">' + h(VU.fullName(p)) + '</h2>' +
      '<dl class="facts">' +
      '<div><dt>Edad</dt><dd>' + (age == null ? '—' : age + ' años') + (born != null ? ' <span class="muted">(nac. ' + h(VU.fmtDate(born)) + ')</span>' : '') + '</dd></div>' +
      '<div><dt>Teléfono</dt><dd>' + (p.telefono ? (phone.valid ? '<a href="tel:' + h(phone.e164) + '">' + h(p.telefono) + '</a>' : h(p.telefono)) : '<span class="muted">No registrado</span>') + '</dd></div>' +
      '<div><dt>Dispositivo asignado</dt><dd>' + devText + '</dd></div>' +
      '</dl></div>');
  }

  /* ---------- tarjetas de monitoreo ---------- */
  function metricHead(id, iconName, title) {
    return '<div class="metric-head"><span class="metric-icon">' + icon(iconName, { size: 18 }) + '</span><h3 class="metric-title" id="' + id + '-title">' + h(title) + '</h3></div>';
  }
  function metaLine(t) {
    if (t == null) { return ''; }
    return '<p class="reading-meta">Medición: <time datetime="' + VU.toDbStamp(t).replace(' ', 'T') + '" title="' + h(VU.fmtFull(t)) + '">' + h(VU.fmtSmart(t)) + '</time> · ' + h(VU.fmtAgo(t)) + '</p>';
  }
  function emptyReading(text) {
    return '<div class="reading"><span class="reading-empty" aria-hidden="true">—</span><span class="sr-only">Sin medición</span></div>' +
      '<p class="reading-meta">' + h(text) + '</p>';
  }
  function setCard(selector, id, cls, inner, busy) {
    var el = $(selector);
    el.className = 'card metric' + (cls ? ' ' + cls : '');
    if (busy) { el.setAttribute('aria-busy', 'true'); } else { el.removeAttribute('aria-busy'); }
    setHtml(el, inner);
  }

  function renderMetricCards() {
    var defs = [
      { sel: '#card-hr', id: 'card-hr', icon: 'heart-pulse', title: 'Frecuencia cardíaca' },
      { sel: '#card-spo2', id: 'card-spo2', icon: 'droplets', title: 'Saturación de oxígeno' },
      { sel: '#card-temp', id: 'card-temp', icon: 'thermometer', title: 'Temperatura' },
      { sel: '#card-move', id: 'card-move', icon: 'activity', title: 'Movimiento' }
    ];
    var L = state.latest;
    defs.forEach(function (d) {
      var head = metricHead(d.id, d.icon, d.title);
      if (L.status === 'loading') {
        setCard(d.sel, d.id, '', head + '<div class="skel" style="height:40px;width:55%"></div><div class="skel" style="height:14px;width:75%"></div><div class="skel" style="height:48px"></div>', true);
      } else if (L.status === 'error') {
        setCard(d.sel, d.id, '', head + '<div class="card-error"><span>No se pudo cargar esta medición.</span><button type="button" class="btn btn-secondary btn-sm" data-action="retry">' + icon('refresh-cw', { size: 14 }) + 'Reintentar</button></div>');
      } else if (L.data.idDispositivo == null) {
        setCard(d.sel, d.id, '', head + emptyReading('Este adulto mayor no tiene dispositivo asignado.') + '<div class="metric-foot">' + chip('neutral', 'clock', 'Sin dispositivo') + '</div>');
      } else {
        var r = buildMetric(d, head, L.data);
        setCard(d.sel, d.id, r.cls, r.html);
      }
    });
    var t = CFG.thresholds;
    $('#thresholds-hint').textContent = 'Límites configurables (prototipo educativo, no clínicos): frecuencia cardíaca ' + t.frecuenciaCardiaca.avisoMin + '–' + t.frecuenciaCardiaca.avisoMax +
      ' BPM · SpO₂ desde ' + t.spo2.avisoMin + ' % · temperatura ' + t.temperatura.avisoMin + '–' + t.temperatura.avisoMax +
      ' °C. Ámbar = atención; rojo = fuera de los límites de alerta (' + t.frecuenciaCardiaca.alertaMin + '/' + t.frecuenciaCardiaca.alertaMax + ' BPM, ' + t.spo2.alertaMin + ' %, ' + t.temperatura.alertaMin + '/' + t.temperatura.alertaMax + ' °C).';
  }

  function buildMetric(d, head, L) {
    if (d.id === 'card-hr') { return trendCard(d, head, L.ritmocardiaco, 'frecuenciaCardiaca', 'frecuenciaCardiaca', 'BPM', 0, 'registros'); }
    if (d.id === 'card-temp') { return trendCard(d, head, L.temperatura, 'temperatura', 'temperatura', '°C', 1, 'registros'); }
    if (d.id === 'card-spo2') { return spo2Card(d, head, L.ritmocardiaco); }
    return movementCard(d, head, L.movimiento);
  }

  function trendCard(d, head, data, metricKey, field, unit, decimals) {
    var row = data && data.ultima;
    var value = row ? row[field] : null;
    if (value == null) {
      return { cls: '', html: head + emptyReading('Este sensor todavía no registra mediciones.') + '<div class="metric-foot">' + chip('neutral', 'clock', 'Sin mediciones') + '</div>' };
    }
    var t = VU.rowTime(row);
    var old = isOld(t);
    var ev = VU.evaluate(metricKey, value);
    var chipHtml = old ? chip('neutral', 'clock', 'Sin datos recientes') : levelChip(ev.level, VU.levelLabel(ev));
    var values = ((data.tendencia) || []).map(function (r) { return r[field]; });
    var mm = VU.minMax(values);
    var spark = mm ? VC.sparkline(values, 'Tendencia de ' + d.title.toLowerCase() + ': últimos ' + values.length + ' registros, de ' + VU.fmtNumber(mm.min, decimals) + ' a ' + VU.fmtNumber(mm.max, decimals) + ' ' + unit) : '';
    var caption = spark ? 'Últimos ' + values.length + ' registros · mín ' + VU.fmtNumber(mm.min, decimals) + ' · máx ' + VU.fmtNumber(mm.max, decimals) : 'Aún no hay suficientes registros para mostrar la tendencia.';
    return {
      cls: old ? '' : (ev.level === 'alert' ? 'is-alert' : ev.level === 'warning' ? 'is-warning' : ''),
      html: head +
        '<div class="reading' + (old ? ' is-stale' : '') + '"><span class="reading-value">' + h(VU.fmtNumber(value, decimals)) + '</span><span class="reading-unit">' + h(unit) + '</span></div>' +
        metaLine(t) +
        '<div>' + chipHtml + '</div>' +
        '<div class="metric-foot">' + spark + '<p class="spark-caption">' + h(caption) + '</p></div>'
    };
  }

  function spo2Card(d, head, data) {
    var row = data && data.ultima;
    var value = row ? row.spo2 : null;
    if (!row) {
      return { cls: '', html: head + emptyReading('Este sensor todavía no registra mediciones.') + '<div class="metric-foot">' + chip('neutral', 'clock', 'Sin mediciones') + '</div>' };
    }
    var t = VU.rowTime(row);
    if (value == null) {
      return { cls: '', html: head + emptyReading('La última medición no incluye lectura de SpO₂.') + metaLine(t) + '<div class="metric-foot">' + chip('neutral', 'clock', 'Sin lectura') + '</div>' };
    }
    var old = isOld(t);
    var ev = VU.evaluate('spo2', value);
    var chipHtml = old ? chip('neutral', 'clock', 'Sin datos recientes') : levelChip(ev.level, VU.levelLabel(ev));
    var th = CFG.thresholds.spo2;
    var min = 80, max = 100;
    var pct = function (v) { return Math.min(100, Math.max(0, (v - min) / (max - min) * 100)); };
    var aMin = th.alertaMin != null ? th.alertaMin : min;
    var vMin = th.avisoMin != null ? th.avisoMin : aMin;
    var meter =
      '<div class="meter" role="meter" aria-valuemin="' + min + '" aria-valuemax="' + max + '" aria-valuenow="' + value + '" aria-label="Saturación de oxígeno: ' + value + ' por ciento">' +
      '<div class="meter-track"><span class="zone-alert" style="width:' + pct(aMin) + '%"></span><span class="zone-warn" style="width:' + (pct(vMin) - pct(aMin)) + '%"></span><span class="zone-ok" style="width:' + (100 - pct(vMin)) + '%"></span></div>' +
      '<span class="meter-marker" style="left:' + pct(value) + '%"></span>' +
      '<div class="meter-scale" aria-hidden="true"><span style="left:0">' + min + '%</span><span style="left:' + pct(aMin) + '%">' + aMin + '</span><span style="left:' + pct(vMin) + '%">' + vMin + '</span><span style="left:100%">' + max + '%</span></div></div>';
    return {
      cls: old ? '' : (ev.level === 'alert' ? 'is-alert' : ev.level === 'warning' ? 'is-warning' : ''),
      html: head +
        '<div class="reading' + (old ? ' is-stale' : '') + '"><span class="reading-value">' + h(VU.fmtNumber(value, 0)) + '</span><span class="reading-unit">% SpO₂</span></div>' +
        metaLine(t) + '<div>' + chipHtml + '</div>' +
        '<div class="metric-foot">' + meter + '<p class="spark-caption">Rojo &lt; ' + aMin + ' % · ámbar ' + aMin + '–' + (vMin - 1) + ' % · verde ≥ ' + vMin + ' %</p></div>'
    };
  }

  function movementCard(d, head, data) {
    var row = data && data.ultima;
    var evRow = data && data.ultimoEvento;
    var st = deviceStatus();
    var deviceOld = st.key === 'stale';
    var fallT = evRow ? VU.rowTime(evRow) : null;
    var fallRecent = fallT != null && (VU.now() - fallT) <= CFG.movement.fallWarningHours * 3600000;

    var html = head;
    if (!row) {
      html += emptyReading('Este sensor todavía no registra movimiento.');
    } else {
      var info = VU.movementInfo(row.movimiento);
      html += '<div class="reading"><span class="reading-text">' + h(info.label) + '</span></div>' + metaLine(VU.rowTime(row)) +
        '<p class="raw-value">Valor guardado: <code>' + h(row.movimiento) + '</code></p>';
    }

    var foot = '';
    var cls = '';
    if (fallRecent) {
      cls = 'is-alert';
      html += '<div>' + chip('alert', 'circle-alert', 'Posible caída registrada') + '</div>';
      foot = '<p class="fall-note"><strong>' + h(VU.fmtSmart(fallT)) + '</strong> · ' + h(VU.fmtAgo(fallT)) + '. Comprueba a la persona. <a href="#alertas">Ver alertas</a></p>';
    } else if (!row) {
      html += '<div>' + chip('neutral', 'clock', 'Sin mediciones') + '</div>';
    } else if (deviceOld) {
      html += '<div>' + chip('neutral', 'clock', 'Sin datos recientes') + '</div>';
    } else {
      html += '<div>' + chip('ok', 'circle-check', 'Sin caídas en ' + CFG.movement.fallWarningHours + ' h') + '</div>';
    }
    if (evRow && !fallRecent) {
      foot = '<p class="spark-caption">Último evento de caída registrado: ' + h(VU.fmtSmart(fallT)) + '.</p>';
    }
    return { cls: cls, html: html + (foot ? '<div class="metric-foot">' + foot + '</div>' : '') };
  }

  /* ---------- información del dispositivo ---------- */
  function renderDeviceCard() {
    var el = $('#device-card');
    var title = '<h2 class="card-title" id="device-title">' + icon('cpu', { size: 20 }) + 'Dispositivo</h2>';
    var D = state.devices;
    if (D.status === 'loading') { setHtml(el, title + '<div class="skel" style="height:14px;width:60%"></div><div class="skel" style="height:14px;width:80%"></div><div class="skel" style="height:14px;width:50%"></div>'); return; }
    if (D.status === 'error') { setHtml(el, title + errorState('No se pudo cargar el dispositivo', state.errors.devices)); return; }
    if (!D.data.length) { setHtml(el, title + emptyState('cpu', 'Sin dispositivo asignado', 'No hay un registro en la tabla dispositivo para este adulto mayor.')); return; }

    var st = deviceStatus();
    var last = lastMeasurementMs();
    var stChip = st.key === 'active' ? chip('ok', 'wifi', 'Activo') :
      st.key === 'stale' ? chip('warning', 'wifi-off', 'Sin datos recientes') :
      st.key === 'nodata' ? chip('neutral', 'clock', 'Sin mediciones') : chip('neutral', 'clock', 'Sin determinar');

    var blocks = D.data.map(function (dev, i) {
      var born = VU.parseDb(dev.fechaAsignacion, '00:00:00');
      var single = D.data.length === 1;
      var rows =
        '<dt>Identificador</dt><dd>#' + h(dev.idDispositivo) + '</dd>' +
        '<dt>Dirección MAC</dt><dd class="mono">' + h(dev.mac || '—') + '</dd>' +
        '<dt>Modelo</dt><dd>' + h(dev.modelo || '—') + '</dd>' +
        '<dt>Asignado el</dt><dd>' + (born != null ? h(VU.fmtDate(born)) : '—') + '</dd>' +
        '<dt>Adulto mayor</dt><dd>' + h(patientName()) + '</dd>';
      if (single) {
        rows += '<dt>Última medición</dt><dd>' + (last != null ? '<time datetime="' + VU.toDbStamp(last).replace(' ', 'T') + '">' + h(VU.fmtFull(last)) + '</time> <span class="muted">(' + h(VU.fmtAgo(last)) + ')</span>' : '<span class="muted">Sin mediciones registradas</span>') + '</dd>' +
          '<dt>Estado</dt><dd>' + stChip + '</dd>';
      }
      var sensors = ['ritmocardiaco', 'temperatura', 'movimiento'].map(function (k) {
        var list = (dev.sensores && dev.sensores[k]) || [];
        var meta = CFG.sensors[k];
        if (!list.length) {
          return '<li class="sensor-item">' + icon(SENSOR_ICON[k], { size: 18 }) + h(meta.label) + '<span class="muted">Sin sensor registrado</span></li>';
        }
        return list.map(function (s) {
          var idCol = { ritmocardiaco: 'idRitmoCardiaco', temperatura: 'idTemperatura', movimiento: 'idMovimiento' }[k];
          return '<li class="sensor-item">' + icon(SENSOR_ICON[k], { size: 18 }) + h(meta.label) + '<span class="muted">' + h(s.modelo || meta.hardware) + ' · id ' + h(s[idCol]) + '</span></li>';
        }).join('');
      }).join('');
      return '<div class="device-block"><dl class="kv">' + rows + '</dl><ul class="sensor-list" aria-label="Sensores del dispositivo ' + h(dev.idDispositivo) + '" style="margin-top:16px">' + sensors + '</ul></div>';
    }).join('');
    var multiNote = D.data.length > 1 ? '<p class="hint">Hay varios dispositivos asignados; la última medición se muestra en el encabezado (todos los sensores).</p>' : '';
    setHtml(el, title + blocks + multiNote);
  }

  /* ---------- alertas recientes (resumen) ---------- */
  function renderRecentAlerts() {
    var el = $('#recent-alerts-card');
    var title = '<h2 class="card-title" id="recent-alerts-title">' + icon('triangle-alert', { size: 20 }) + 'Alertas recientes</h2>';
    var A = state.alerts;
    if (A.status === 'loading') { setHtml(el, title + '<div class="skel" style="height:14px;width:70%"></div><div class="skel" style="height:14px;width:90%"></div>'); return; }
    if (A.status === 'error') { setHtml(el, title + errorState('No se pudieron cargar las alertas', state.errors.alerts)); return; }
    if (!A.data.length) { setHtml(el, title + emptyState('circle-check', 'Sin alertas', 'No hay alertas registradas para este adulto mayor.')); return; }
    var items = A.data.slice(0, 3).map(function (a) {
      var t = VU.parseDb(a.fecha, a.hora);
      return '<li class="alert-mini"><div class="alert-mini-top"><span class="alert-mini-title">' + h(a.tipoAlerta) + '</span>' + stateChip(a.estado) + '</div>' +
        '<span class="alert-mini-meta">' + h(VU.fmtSmart(t)) + ' · ' + h(sensorLabel(a.sensor)) + '</span></li>';
    }).join('');
    var p = pendingInfo();
    var more = 'Ver todas las alertas' + (p.known ? ' (' + p.count + ' pendiente' + (p.count === 1 ? '' : 's') + ')' : '');
    setHtml(el, title + '<ul>' + items + '</ul><a class="card-link" href="#alertas">' + more + '</a>');
  }

  function sensorLabel(s) { return CFG.sensors[s] ? CFG.sensors[s].label : String(s == null ? '—' : s); }
  function capitalize(s) { s = String(s == null ? '' : s); return s.charAt(0).toUpperCase() + s.slice(1); }
  function stateChip(estado) {
    var k = VU.alertState(estado);
    if (k === 'pending') { return chip('warning', 'clock', 'Por revisar'); }
    if (k === 'reviewed') { return chip('ok', 'check', 'Revisada'); }
    return chip('neutral', 'info', capitalize(estado) || 'Sin estado');
  }

  /* ---------- estado de ENVÍO de la notificación (distinto del estado de REVISIÓN) ---------- */
  function deliveryInfo(a) {
    var n = a.notificaciones;
    if (n === null || n === undefined) { return null; }                 // servicio de notificaciones no disponible
    if (!n.length) { return { kind: 'neutral', icon: 'clock', text: 'Sin envío registrado', title: 'El servicio de notificaciones todavía no ha procesado esta alerta.' }; }
    var t = { total: 0, enviada: 0, pendiente: 0, error: 0, omitida: 0, agotada: 0 };
    n.forEach(function (c) { Object.keys(t).forEach(function (k) { t[k] += Number(c[k] || 0); }); });
    var detail = 'Cuidadores: ' + t.total + ' · enviadas ' + t.enviada + ' · pendientes ' + t.pendiente + ' · con error ' + t.error + ' · omitidas ' + t.omitida;
    if (t.error > 0) { return { kind: 'alert', icon: 'mail-x', text: 'Error de envío: ' + t.error + ' de ' + t.total + (t.agotada ? ' (sin más reintentos)' : ' (se reintentará)'), title: detail }; }
    if (t.pendiente > 0) { return { kind: 'warning', icon: 'send', text: 'Envío en curso: ' + t.pendiente + ' de ' + t.total, title: detail }; }
    if (t.enviada > 0) { return { kind: 'ok', icon: 'mail-check', text: 'Correo enviado a ' + t.enviada + ' de ' + t.total + (t.omitida ? ' · ' + t.omitida + (t.omitida === 1 ? ' omitida' : ' omitidas') : ''), title: detail }; }
    return { kind: 'neutral', icon: 'mail-x', text: 'No enviado: sin destinatarios válidos', title: detail };
  }
  function deliveryHtml(a) {
    var d = deliveryInfo(a);
    if (!d) { return ''; }
    return '<div><dt>Notificación por correo</dt><dd><span class="chip chip-' + d.kind + '" title="' + h(d.title) + '">' + icon(d.icon, { size: 14 }) + h(d.text) + '</span></dd></div>';
  }
  function deliveryText(a) { var d = deliveryInfo(a); return d ? d.text : 'No disponible'; }

  function resetAlertFilters() {
    state.alertFilters = { sensor: '', estado: '', from: '', to: '' };
    $('#a-sensor').value = ''; $('#a-from').value = ''; $('#a-to').value = '';
  }

  function exportAlertsCsv() {
    var rows = state.alertsView || [];
    if (!rows.length) { toast('No hay alertas para exportar con los filtros actuales.'); return; }
    var cols = ['idAlerta', 'idDispositivo', 'sensor', 'fecha', 'hora', 'tipoAlerta', 'descripcion', 'estado', 'envioCorreo'];
    var data = rows.map(function (a) { var r = {}; Object.keys(a).forEach(function (k) { r[k] = a[k]; }); r.envioCorreo = deliveryText(a); return r; });
    var name = 'vitalia_alerta_' + VU.slug(patientName()) + '_' + VU.toDbDate(VU.now()) + '.csv';
    VU.downloadText(name, VU.toCsv(cols, data));
    toast('Se exportaron ' + rows.length + ' alertas a ' + name + '.');
  }

  /* ======================================================================
     ALERTAS NUEVAS: vigilante, aviso visual y sonido
     ====================================================================== */
  function refreshTitle() {
    var base = VIEW_TITLES[state.view] + ' · Vitalia';
    document.title = (state.watch.unseen > 0 && CFG.notifications.flashTitle) ? '(' + state.watch.unseen + ') Nueva alerta · ' + base : base;
  }

  /** Cuenta las alertas por revisar de CADA adulto mayor en el selector, para no perder eventos de quien no está a la vista. */
  function renderPatientOptions() {
    var sel = $('#select-paciente');
    if (!state.patients.length) { return; }
    $$('option', sel).forEach(function (o) {
      var p = state.patients.filter(function (x) { return String(x.idAdultoMayor) === o.value; })[0];
      if (!p) { return; }
      var n = state.watch.byPatient[p.idAdultoMayor] || 0;
      var text = VU.fullName(p) + (n ? ' · ' + n + ' por revisar' : '');
      if (o.textContent !== text) { o.textContent = text; }
    });
  }

  /**
   * Consulta las alertas de TODOS los adultos mayores. La primera vez solo toma nota de las que ya existen;
   * después, cada alerta nueva por revisar dispara el aviso visual y el sonido (una sola vez por consulta).
   */
  function pollWatch() {
    if (state.watch.busy) { return Promise.resolve(); }
    state.watch.busy = true;
    return VD.getAlerts({ limit: 200 }).then(function (rows) {
      state.watch.busy = false;
      setError('watch', null);
      var first = !state.watch.baseline;
      var fresh = [];
      rows.forEach(function (a) {
        if (!state.watch.seen[a.idAlerta]) {
          state.watch.seen[a.idAlerta] = true;
          if (!first) { fresh.push(a); }
        }
      });
      state.watch.baseline = true;
      var by = {};
      rows.forEach(function (a) { if (VU.alertState(a.estado) === 'pending') { by[a.idAdultoMayor] = (by[a.idAdultoMayor] || 0) + 1; } });
      state.watch.byPatient = by;
      var pending = fresh.filter(function (a) { return VU.alertState(a.estado) === 'pending'; }).reverse();   // de la más antigua a la más reciente
      pending.forEach(raiseNewAlert);
      if (pending.length) { announceNewAlerts(pending.length); }
      renderPatientOptions();
      renderHeader();
      renderBanners();
    }, function (err) {
      state.watch.busy = false;
      setError('watch', err);
      renderHeader();
      renderBanners();
    });
  }

  function raiseNewAlert(a) {
    var p = state.patients.filter(function (x) { return Number(x.idAdultoMayor) === Number(a.idAdultoMayor); })[0];
    var when = VU.parseDb(a.fecha, a.hora);
    var box = $('#alert-toasts');
    var el = document.createElement('div');
    el.className = 'alert-toast';
    el.setAttribute('role', 'alert');
    el.innerHTML =
      '<span class="alert-toast-icon">' + icon('bell-ring', { size: 20 }) + '</span>' +
      '<div class="alert-toast-body"><strong>Nueva alerta: ' + h(a.tipoAlerta) + '</strong>' +
      '<span>' + h(p ? VU.fullName(p) : 'Adulto mayor ' + a.idAdultoMayor) + ' · ' + h(sensorLabel(a.sensor)) + '</span>' +
      '<span class="meta">' + h(VU.fmtSmart(when)) + '</span></div>' +
      '<div class="alert-toast-actions">' +
      '<button type="button" class="btn btn-primary btn-sm" data-action="open-alert" data-patient="' + h(a.idAdultoMayor) + '">Ver alerta</button>' +
      '<button type="button" class="icon-btn-sm" data-action="dismiss-toast" aria-label="Cerrar aviso">' + icon('x', { size: 16 }) + '</button></div>';
    box.insertBefore(el, box.firstChild);
    while (box.children.length > CFG.notifications.maxVisibleToasts) { box.removeChild(box.lastChild); }
  }

  function announceNewAlerts(count) {
    var bell = $('#btn-bell');
    bell.classList.remove('is-ringing');
    void bell.offsetWidth;                                  // reinicia la animación
    bell.classList.add('is-ringing');
    if (document.hidden) { state.watch.unseen += count; refreshTitle(); }
    Sound.play(false).then(function (result) {
      if (result === 'blocked' && !state.watch.soundHintShown) {
        state.watch.soundHintShown = true;
        toast('El navegador bloqueó el sonido de la alerta. Haz clic en cualquier parte de la página para habilitarlo.', 'error');
      }
    });
  }

  function dismissToast(el) {
    if (!el) { return; }
    el.classList.add('is-leaving');
    setTimeout(function () { el.remove(); }, 200);
    state.watch.unseen = 0;
    refreshTitle();
  }

  function openAlertFromToast(patientId, el) {
    if (patientId && patientId !== state.patientId) {
      $('#select-paciente').value = String(patientId);
      selectPatient(patientId);
    }
    resetAlertFilters();
    dismissToast(el);
    if (window.location.hash === '#alertas') { renderAlertsView(); route(true); } else { window.location.hash = '#alertas'; }
  }

  /* ---------- notificación sonora configurable (WebAudio: no necesita archivos de audio) ---------- */
  var Sound = (function () {
    var KEY = 'vitalia.sound';
    // [frecuencia Hz, inicio s, duración s]
    var TONES = { suave: [[880, 0, 0.3]], doble: [[660, 0, 0.2], [880, 0.24, 0.26]], urgente: [[988, 0, 0.16], [988, 0.26, 0.16], [988, 0.52, 0.26]] };
    var ctx = null;
    var clamp = function (v) { v = Number(v); return isNaN(v) ? 0.6 : Math.min(1, Math.max(0, v)); };
    var settings = load();

    function load() {
      var d = CFG.notifications.sound;
      var cur = { enabled: !!d.enabled, volume: clamp(d.volume), tone: TONES[d.tone] ? d.tone : 'doble' };
      try {
        var saved = JSON.parse(window.localStorage.getItem(KEY) || 'null');
        if (saved) {
          if (typeof saved.enabled === 'boolean') { cur.enabled = saved.enabled; }
          if (typeof saved.volume === 'number') { cur.volume = clamp(saved.volume); }
          if (TONES[saved.tone]) { cur.tone = saved.tone; }
        }
      } catch (e) { /* sin almacenamiento: se usan los valores de config.js */ }
      return cur;
    }
    function save() { try { window.localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* ignorar */ } }
    function getCtx() {
      if (!ctx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) { return null; }
        try { ctx = new AC(); } catch (e) { return null; }
      }
      return ctx;
    }
    function schedule(c) {
      var now = c.currentTime;
      TONES[settings.tone].forEach(function (n) {
        var osc = c.createOscillator(), gain = c.createGain();
        var t0 = now + n[1], peak = Math.max(0.0002, 0.35 * settings.volume);
        osc.type = 'sine'; osc.frequency.value = n[0];
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(peak, t0 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n[2]);
        osc.connect(gain); gain.connect(c.destination);
        osc.start(t0); osc.stop(t0 + n[2] + 0.05);
      });
    }
    /** @returns {Promise<'played'|'disabled'|'muted'|'blocked'|'unsupported'>} */
    function play(force) {
      if (!settings.enabled && !force) { return Promise.resolve('disabled'); }
      if (settings.volume <= 0) { return Promise.resolve('muted'); }
      var c = getCtx();
      if (!c) { return Promise.resolve('unsupported'); }
      var go = function () { schedule(c); return 'played'; };
      if (c.state === 'running') { return Promise.resolve(go()); }
      // Los navegadores no dejan sonar hasta que la persona interactúa con la página.
      return Promise.race([
        c.resume().then(function () { return c.state === 'running' ? go() : 'blocked'; }, function () { return 'blocked'; }),
        new Promise(function (r) { setTimeout(function () { r('blocked'); }, 500); })
      ]);
    }
    function unlock() {
      var c = getCtx();
      if (c && c.state === 'suspended') { c.resume().catch(function () {}); }
      if (c && c.state === 'running') {
        ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { document.removeEventListener(ev, unlock); });
      }
    }
    ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, unlock, { passive: true }); });

    return {
      settings: function () { return settings; },
      set: function (patch) { Object.keys(patch).forEach(function (k) { settings[k] = patch[k]; }); settings.volume = clamp(settings.volume); save(); },
      play: play
    };
  })();

  function syncSoundUi() {
    var st = Sound.settings();
    $('#sound-enabled').checked = st.enabled;
    $('#sound-volume').value = Math.round(st.volume * 100);
    $('#sound-tone').value = st.tone;
    var btn = $('#btn-sound');
    btn.classList.toggle('is-muted', !st.enabled);
    btn.innerHTML = icon(st.enabled ? 'volume-2' : 'volume-x', { size: 20 });
    btn.setAttribute('aria-label', 'Sonido de alertas: ' + (st.enabled ? 'activado' : 'desactivado'));
  }

  function bindSound() {
    var btn = $('#btn-sound'), panel = $('#sound-panel');
    var setOpen = function (open) { panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); };
    btn.addEventListener('click', function () { setOpen(panel.hidden); });
    document.addEventListener('click', function (e) { if (!panel.hidden && !e.target.closest('.popover-wrap')) { setOpen(false); } });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { setOpen(false); btn.focus(); } });
    $('#sound-enabled').addEventListener('change', function (e) { Sound.set({ enabled: e.target.checked }); syncSoundUi(); });
    $('#sound-volume').addEventListener('input', function (e) { Sound.set({ volume: Number(e.target.value) / 100 }); });
    $('#sound-tone').addEventListener('change', function (e) { Sound.set({ tone: e.target.value }); Sound.play(true); });
    $('#sound-test').addEventListener('click', function () {
      Sound.play(true).then(function (r) {
        if (r === 'blocked') { toast('El navegador bloqueó el sonido: haz clic en cualquier parte de la página e inténtalo de nuevo.', 'error'); }
        else if (r === 'unsupported') { toast('Este navegador no puede reproducir el tono de alerta.', 'error'); }
        else if (r === 'muted') { toast('El volumen está en 0.'); }
      });
    });
    syncSoundUi();
  }

  /* ---------- sección Alertas ---------- */
  function renderAlertsView() {
    var list = $('#alerts-list');
    var A = state.alerts;
    $('#alertas-sub').textContent = state.patientId ? 'Historial de alertas de ' + patientName() + ', de la más reciente a la más antigua.' : '';
    $('#alertas-nota').textContent = 'Revisión: si alguien ya revisó la alerta. Notificación: si se avisó por correo a los cuidadores. ' +
      (VD.isMock ? 'En modo demostración no se envía ningún correo: los estados de envío son ficticios.' : 'El estado de envío aparece cuando el servicio de notificaciones está configurado.');

    if (A.status === 'loading') { setHtml(list, '<div class="card"><div class="skel" style="height:16px;width:60%;margin-bottom:12px"></div><div class="skel" style="height:16px;width:90%;margin-bottom:12px"></div><div class="skel" style="height:16px;width:75%"></div></div>'); return; }
    if (A.status === 'error') { setHtml(list, '<div class="card">' + errorState('No se pudieron cargar las alertas', state.errors.alerts) + '</div>'); return; }

    // Opciones del filtro de estado: los valores que realmente existen en la base de datos
    var selEstado = $('#a-estado');
    var estados = [];
    A.data.forEach(function (a) { if (a.estado != null && estados.indexOf(a.estado) === -1) { estados.push(a.estado); } });
    var optHtml = '<option value="">Todos</option>' + estados.map(function (e) { return '<option value="' + h(e) + '">' + h(capitalize(e)) + '</option>'; }).join('');
    if (selEstado.__opts !== optHtml) { selEstado.innerHTML = optHtml; selEstado.__opts = optHtml; }
    selEstado.value = estados.indexOf(state.alertFilters.estado) !== -1 ? state.alertFilters.estado : '';
    if (selEstado.value !== state.alertFilters.estado) { state.alertFilters.estado = selEstado.value; }

    var p = pendingInfo();
    var sum = $('#alert-pending-summary');
    if (!p.known) { sum.innerHTML = '<span class="chip chip-neutral">' + icon('info', { size: 14 }) + 'Estado no reconocido</span>'; sum.title = 'Los valores de alerta.estado no coinciden con config.alerts.pendingValues'; }
    else { sum.textContent = p.count + (p.count === 1 ? ' alerta pendiente' : ' alertas pendientes'); sum.title = ''; }

    if (!A.data.length) { setHtml(list, '<div class="card">' + emptyState('circle-check', 'Sin alertas', 'No hay alertas registradas para este adulto mayor.') + '</div>'); return; }

    var f = state.alertFilters;
    var rows = A.data.filter(function (a) {
      var day = String(a.fecha || '').slice(0, 10);
      return (!f.sensor || a.sensor === f.sensor) && (!f.estado || String(a.estado).toLowerCase() === String(f.estado).toLowerCase()) &&
        (!f.from || day >= f.from) && (!f.to || day <= f.to);
    });
    state.alertsView = rows;
    if (!rows.length) {
      setHtml(list, '<div class="card">' + emptyState('search', 'Sin alertas con estos filtros', 'Prueba con otro sensor o estado.',
        '<button type="button" class="btn btn-secondary" data-action="clear-alert-filters">Quitar filtros</button>') + '</div>');
      return;
    }

    var devs = state.devices.data || [];
    var body = rows.map(function (a) {
      var t = VU.parseDb(a.fecha, a.hora);
      var dev = devs.filter(function (d) { return Number(d.idDispositivo) === Number(a.idDispositivo); })[0];
      var pending = VU.alertState(a.estado) === 'pending';
      // El botón existe pero NO simula éxito: si no hay backend, avisa que no se guardó nada.
      var action = pending
        ? '<div class="alert-action"><button type="button" class="btn btn-secondary btn-sm" data-action="review" data-id="' + h(a.idAlerta) + '" title="Todavía no guarda cambios: requiere el backend">' + icon('check', { size: 14 }) + 'Marcar revisada</button></div>'
        : '';
      return '<li class="alert-row' + (pending ? ' is-pending' : '') + '">' +
        '<span class="alert-icon">' + icon(SENSOR_ICON[a.sensor] || 'info', { size: 20 }) + '</span>' +
        '<div class="alert-main"><div class="alert-title-row"><h3>' + h(a.tipoAlerta) + '</h3>' + stateChip(a.estado) + '</div>' +
        '<p class="alert-desc">' + h(a.descripcion) + '</p>' +
        '<dl class="alert-meta">' +
        '<div><dt>Sensor</dt><dd>' + h(sensorLabel(a.sensor)) + '</dd></div>' +
        '<div><dt>Fecha</dt><dd><time>' + h(t != null ? VU.fmtDate(t) : a.fecha) + '</time></dd></div>' +
        '<div><dt>Hora</dt><dd><time>' + h(t != null ? VU.fmtTime(t) : a.hora) + '</time></dd></div>' +
        '<div><dt>Dispositivo</dt><dd>#' + h(a.idDispositivo) + (dev && dev.mac ? ' <span class="muted">· ' + h(dev.mac) + '</span>' : '') + '</dd></div>' +
        deliveryHtml(a) +
        '</dl></div>' + action + '</li>';
    }).join('');

    setHtml(list, '<div class="card table-card"><ul class="alert-list" aria-label="Alertas">' + body + '</ul>' +
      '<div class="pager"><span>' + rows.length + ' de ' + A.data.length + ' alerta' + (A.data.length === 1 ? '' : 's') + '</span></div></div>');
  }

  function reviewAlert(id) {
    VD.markAlertReviewed(id).then(function (res) {
      if (res.ok) {
        toast('Alerta marcada como revisada.');
        return loadPart('alerts', state.token, function () { return VD.getAlerts({ idAdultoMayor: state.patientId, limit: CFG.alerts.limit }); });
      }
      if (res.code === 'no_backend') { toast('Modo demostración: no hay backend conectado, por eso la alerta NO se modificó.'); }
      else if (res.code === 'not_enabled') { toast('Marcar como revisada aún no está habilitado (config.features.markAlertReviewed). No se guardó ningún cambio.'); }
      else { toast('No se pudo guardar el cambio.', 'error'); }
    }).catch(function (e) { toast('No se pudo guardar el cambio: ' + (e.message || 'error de conexión'), 'error'); });
  }

  /* ---------- cuidadores ---------- */
  function renderCaregivers() {
    var el = $('#caregivers-list');
    $('#cuidadores-sub').textContent = state.patientId ? 'Personas que cuidan a ' + patientName() + '.' : '';
    var C = state.caregivers;
    if (C.status === 'loading') { setHtml(el, '<div class="caregiver-grid"><div class="card"><div class="skel" style="height:18px;width:60%;margin-bottom:12px"></div><div class="skel" style="height:14px;width:80%"></div></div></div>'); return; }
    if (C.status === 'error') { setHtml(el, '<div class="card">' + errorState('No se pudieron cargar los cuidadores', state.errors.caregivers) + '</div>'); return; }
    if (!C.data.length) {
      setHtml(el, '<div class="card">' + emptyState('users', 'Sin cuidadores registrados', 'Este adulto mayor no tiene cuidadores relacionados en la tabla cuida.') + '</div>');
      return;
    }
    var cards = C.data.map(function (c) {
      var name = VU.fullName(c);
      var ph = VU.phoneInfo(c.telefono);
      var okMail = VU.isEmail(c.correo);
      var wa = ph.valid
        ? '<a class="btn btn-secondary" href="https://wa.me/' + h(ph.digits) + '" target="_blank" rel="noopener noreferrer" aria-label="Abrir WhatsApp con ' + h(name) + ' (se abre en otra pestaña)">' + icon('message-circle', { size: 18 }) + 'WhatsApp</a>'
        : '<button type="button" class="btn" disabled title="Sin teléfono válido para WhatsApp">' + icon('message-circle', { size: 18 }) + 'WhatsApp</button>';
      var mail = okMail
        ? '<a class="btn btn-secondary" href="mailto:' + h(c.correo.trim()) + '" aria-label="Enviar correo a ' + h(name) + '">' + icon('mail', { size: 18 }) + 'Correo</a>'
        : '<button type="button" class="btn" disabled title="Sin correo electrónico válido">' + icon('mail', { size: 18 }) + 'Correo</button>';
      var call = ph.valid
        ? '<a class="btn btn-secondary" href="tel:' + h(ph.e164) + '" aria-label="Llamar a ' + h(name) + '">' + icon('phone', { size: 18 }) + 'Llamar</a>'
        : '<button type="button" class="btn" disabled title="Sin teléfono válido para llamar">' + icon('phone', { size: 18 }) + 'Llamar</button>';
      return '<article class="card caregiver" aria-label="' + h(name) + '">' +
        '<div class="caregiver-top"><h2 class="caregiver-name">' + h(name) + '</h2>' + (c.parentesco ? '<span class="chip chip-neutral">' + h(c.parentesco) + '</span>' : '') + '</div>' +
        '<div class="contact-lines">' +
        '<div class="contact-line">' + icon('phone', { size: 16 }) + (c.telefono ? '<span>' + h(c.telefono) + (ph.valid ? '' : ' <span class="muted">(formato no válido)</span>') + '</span>' : '<span class="missing">Sin teléfono registrado</span>') + '</div>' +
        '<div class="contact-line">' + icon('mail', { size: 16 }) + (c.correo ? '<span>' + h(c.correo) + (okMail ? '' : ' <span class="muted">(formato no válido)</span>') + '</span>' : '<span class="missing">Sin correo registrado</span>') + '</div>' +
        '</div><div class="contact-actions">' + wa + mail + call + '</div></article>';
    }).join('');
    setHtml(el, '<div class="caregiver-grid">' + cards + '</div>' +
      '<p class="future-note">Los botones abren WhatsApp, tu correo o el marcador del teléfono. El envío automático de notificaciones (WhatsApp Business, correo) no está implementado todavía.</p>');
  }

  /* ======================================================================
     GRÁFICAS
     ====================================================================== */
  function renderChartControls() {
    $$('#seg-metric button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.metric === state.chart.metric)); });
    $$('#seg-period button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.period === state.chart.period)); });
    $('#graficas-sub').textContent = (state.patientId ? patientName() + ' · ' : '') + CFG.periods[state.chart.period].label;
  }

  function chartKey() { return VC.METRICS[state.chart.metric].sensor + '|' + state.chart.period; }

  function showOverlay(kind, extra) {
    var o = $('#chart-overlay');
    if (!kind) { o.hidden = true; o.innerHTML = ''; return; }
    o.hidden = false;
    if (kind === 'loading') { o.innerHTML = '<span class="muted">Cargando mediciones…</span>'; }
    else if (kind === 'error') { o.innerHTML = '<strong>No se pudieron cargar las mediciones</strong><span>' + h(extra && extra.message) + '</span><button type="button" class="btn btn-secondary btn-sm" data-action="retry">' + icon('refresh-cw', { size: 14 }) + 'Reintentar</button>'; }
    else { o.innerHTML = extra; }
  }

  function loadChart(opts) {
    opts = opts || {};
    if (!state.patientId) { return Promise.resolve(); }
    var token = state.token;
    var req = ++state.chart.reqId;
    var m = VC.METRICS[state.chart.metric];
    var periodKey = state.chart.period;
    var p = CFG.periods[periodKey];
    var key = chartKey();
    renderChartControls();
    if (state.chart.cache[key]) { drawChart(); }
    else if (!opts.silent) { showOverlay('loading'); }

    var to = VU.now();
    var from = to - p.ms;
    return VD.getHistory({
      idAdultoMayor: state.patientId, sensor: m.sensor, from: VU.toDbStamp(from), to: VU.toDbStamp(to),
      bucketSeconds: p.bucketSeconds, limit: CFG.history.rowLimit, order: 'asc'
    }).then(function (res) {
      if (token !== state.token) { return; }
      state.chart.cache[m.sensor + '|' + periodKey] = { rows: res.rows, truncated: res.truncated, fromMs: from, toMs: to, bucketSeconds: p.bucketSeconds };
      setError('chart', null);
      if (req === state.chart.reqId || chartKey() === m.sensor + '|' + periodKey) { drawChart(); }
      renderAll();
    }, function (err) {
      if (token !== state.token) { return; }
      setError('chart', err);
      if (!state.chart.cache[key]) { showOverlay('error', err); }
      renderAll();
    });
  }

  function drawChart() {
    var c = state.chart.cache[chartKey()];
    if (!c || state.view !== 'graficas') { return; }
    var metricKey = state.chart.metric;
    var m = VC.METRICS[metricKey];
    var periodKey = state.chart.period;
    var canvas = $('#chart-main');
    var res = VC.renderMain(canvas, { metricKey: metricKey, rows: c.rows, fromMs: c.fromMs, toMs: c.toMs, periodKey: periodKey, bucketSeconds: c.bucketSeconds });
    var dec = metricKey === 'temperatura' ? 1 : 0;
    var th = CFG.thresholds[metricKey];

    // Resumen numérico
    if (res.stats) {
      var last = c.rows.length ? c.rows[c.rows.length - 1] : null;
      var lastVal = last ? last[m.field] : null;
      var s = res.stats;
      var stat = function (dt, v) { return '<div><dt>' + dt + '</dt><dd>' + h(VU.fmtNumber(v, dec)) + ' <small>' + h(m.unit) + '</small></dd></div>'; };
      setHtml($('#chart-stats'),
        stat(c.bucketSeconds ? 'Último promedio' : 'Última', lastVal) + stat('Mínimo', s.min) + stat('Promedio', s.avg) + stat('Máximo', s.max) +
        '<div><dt>' + (c.bucketSeconds ? 'Promedios' : 'Mediciones') + '</dt><dd>' + s.count + '</dd></div>');
    } else {
      setHtml($('#chart-stats'), '');
    }

    // Nota explicativa
    var range = th.avisoMin != null ? (th.avisoMax != null ? th.avisoMin + '–' + th.avisoMax : '≥ ' + th.avisoMin) + ' ' + m.unit : '';
    var bucketTxt = c.bucketSeconds ? 'Cada punto es el promedio de ' + (c.bucketSeconds >= 3600 ? (c.bucketSeconds / 3600) + ' h' : (c.bucketSeconds / 60) + ' min') + '. ' : 'Cada punto es una medición del sensor. ';
    $('#chart-note').textContent = bucketTxt + 'La banda sombreada marca el rango configurado (' + range + '); ◆ alerta, ▲ atención. La línea se corta donde el dispositivo no envió datos.' +
      (c.truncated ? ' Se muestran solo las ' + CFG.history.rowLimit + ' mediciones más recientes del periodo.' : '');

    var label = m.label + ' de ' + patientName() + ', ' + CFG.periods[periodKey].label.toLowerCase() + '. ' +
      (res.stats ? res.count + ' puntos; mínimo ' + VU.fmtNumber(res.stats.min, dec) + ', máximo ' + VU.fmtNumber(res.stats.max, dec) + ' ' + m.unit + '.' : 'Sin mediciones en el periodo.');
    canvas.setAttribute('aria-label', label);

    if (!res.count) {
      var L = state.latest.data;
      var lastRow = L && L[m.sensor] && L[m.sensor].ultima;
      var lt = lastRow ? VU.rowTime(lastRow) : null;
      var hint = lt != null ? 'La última medición registrada de este sensor fue ' + VU.fmtSmart(lt) + ' (' + VU.fmtAgo(lt) + '). Prueba con un periodo más largo.' : 'Este sensor todavía no registra mediciones para este adulto mayor.';
      showOverlay('empty', '<span class="empty-icon">' + icon('chart-line', { size: 22 }) + '</span><strong>Sin mediciones de ' + h(m.label.toLowerCase()) + ' en este periodo</strong><span>' + h(hint) + '</span>');
    } else {
      showOverlay(null);
    }
  }

  /* ======================================================================
     HISTORIAL
     ====================================================================== */
  function initHistory() {
    if (!state.patientId) { return; }
    if (state.history.patientId === state.patientId) { return; }
    var now = VU.now();
    $('#h-to').value = VU.toDbDate(now);
    $('#h-from').value = VU.toDbDate(now - (CFG.history.defaultDays - 1) * 86400000);
    $('#h-paciente').textContent = patientName();
    runHistory();
  }

  function setHistoryError(msg) {
    var box = $('#h-error');
    box.hidden = !msg;
    box.textContent = msg || '';
    ['#h-from', '#h-to'].forEach(function (s) { if (msg) { $(s).setAttribute('aria-invalid', 'true'); } else { $(s).removeAttribute('aria-invalid'); } });
  }

  function runHistory() {
    var from = $('#h-from').value, to = $('#h-to').value;
    if (!from || !to) { setHistoryError('Elige la fecha inicial y la fecha final.'); return Promise.resolve(); }
    if (from > to) { setHistoryError('La fecha inicial no puede ser posterior a la fecha final.'); return Promise.resolve(); }
    setHistoryError('');

    var sel = $('#h-sensor').value;
    var sensors = sel === 'all' ? VD.SENSORS : [sel];
    var token = state.token, pid = state.patientId;
    state.history = { patientId: pid, results: null, status: 'loading', query: { from: from, to: to, sensors: sensors } };
    renderHistoryResults();

    return Promise.all(sensors.map(function (s) {
      return VD.getHistory({ idAdultoMayor: pid, sensor: s, from: from + ' 00:00:00', to: to + ' 23:59:59', bucketSeconds: 0, limit: CFG.history.rowLimit, order: 'desc' })
        .then(function (r) { return { sensor: s, ok: true, rows: r.rows, truncated: r.truncated, page: 1 }; },
          function (e) { return { sensor: s, ok: false, error: e }; });
    })).then(function (results) {
      if (token !== state.token || state.history.patientId !== pid) { return; }
      state.history.results = results;
      state.history.status = 'ready';
      renderHistoryResults();
    });
  }

  function renderHistoryResults() {
    var box = $('#h-results');
    var H = state.history;
    if (H.status === 'loading') {
      setHtml(box, '<div class="card" aria-busy="true"><div class="skel" style="height:16px;width:40%;margin-bottom:14px"></div><div class="skel" style="height:14px;width:95%;margin-bottom:10px"></div><div class="skel" style="height:14px;width:90%;margin-bottom:10px"></div><div class="skel" style="height:14px;width:92%"></div></div>');
      return;
    }
    if (!H.results) { setHtml(box, ''); return; }
    var size = CFG.history.pageSize;
    setHtml(box, H.results.map(function (r) {
      var meta = CFG.sensors[r.sensor];
      var cols = TABLE_COLUMNS[r.sensor];
      var title = '<h2>' + h(meta.label) + '</h2>';
      if (!r.ok) {
        return '<section class="card table-card"><div class="table-head">' + title + '<code class="meta">' + h(meta.table) + '</code></div>' +
          '<div style="padding:16px 20px">' + errorState('No se pudo consultar este sensor', r.error) + '</div></section>';
      }
      var head = '<div class="table-head">' + title + '<code class="meta">' + h(meta.table) + '</code><span class="meta">' + r.rows.length + ' fila' + (r.rows.length === 1 ? '' : 's') + '</span>' +
        '<button type="button" class="btn btn-secondary btn-sm" data-action="export" data-sensor="' + r.sensor + '"' + (r.rows.length ? '' : ' disabled') + '>' + icon('download', { size: 16 }) + 'Exportar CSV</button></div>';
      if (!r.rows.length) {
        return '<section class="card table-card" aria-label="' + h(meta.label) + '">' + head + emptyState('search', 'Sin mediciones en este rango', 'No hay registros de ' + meta.label.toLowerCase() + ' entre las fechas elegidas. Prueba ampliar el rango.') + '</section>';
      }
      var pages = Math.max(1, Math.ceil(r.rows.length / size));
      var page = Math.min(r.page, pages);
      var slice = r.rows.slice((page - 1) * size, page * size);
      var thead = '<tr>' + cols.map(function (c) {
        return '<th scope="col"' + (c.num ? ' class="num"' : '') + '>' + h(c.label) + (c.unit ? ' (' + h(c.unit) + ')' : '') + '<span class="col-db">' + h(c.key) + '</span></th>';
      }).join('') + '</tr>';
      var tbody = slice.map(function (row) {
        return '<tr>' + cols.map(function (c) {
          var v = row[c.key];
          var text = v == null ? '<span class="null" aria-label="sin dato">—</span>' : h(v);
          if (c.key === 'movimiento' && v != null && VU.movementInfo(v).isFall) { text += ' ' + chip('alert', 'circle-alert', 'Posible caída'); }
          return '<td' + (c.num ? ' class="num"' : '') + '>' + text + '</td>';
        }).join('') + '</tr>';
      }).join('');
      var notice = r.truncated ? '<div class="notice">Hay más registros de los que se pueden mostrar: aparecen los ' + CFG.history.rowLimit + ' más recientes. Acota el rango de fechas para ver el resto.</div>' : '';
      var pager = '<div class="pager"><span>Mostrando ' + ((page - 1) * size + 1) + '–' + Math.min(page * size, r.rows.length) + ' de ' + r.rows.length + '</span>' +
        (pages > 1 ? '<div class="pager-btns"><button type="button" class="btn btn-secondary btn-sm" data-action="page" data-dir="-1" data-sensor="' + r.sensor + '"' + (page === 1 ? ' disabled' : '') + '>' + icon('chevron-left', { size: 16 }) + 'Anterior</button>' +
          '<button type="button" class="btn btn-secondary btn-sm" data-action="page" data-dir="1" data-sensor="' + r.sensor + '"' + (page === pages ? ' disabled' : '') + '>Siguiente' + icon('chevron-right', { size: 16 }) + '</button></div>' : '') + '</div>';
      return '<section class="card table-card" aria-label="' + h(meta.label) + '">' + head + notice +
        '<div class="table-scroll" tabindex="0" role="region" aria-label="Tabla de ' + h(meta.label) + '"><table><caption class="sr-only">Mediciones de ' + h(meta.label) + ', más recientes primero</caption><thead>' + thead + '</thead><tbody>' + tbody + '</tbody></table></div>' + pager + '</section>';
    }).join(''));
  }

  function changePage(sensor, dir) {
    var r = (state.history.results || []).filter(function (x) { return x.sensor === sensor; })[0];
    if (!r) { return; }
    r.page = Math.max(1, r.page + dir);
    renderHistoryResults();
  }

  function exportCsv(sensor) {
    var r = (state.history.results || []).filter(function (x) { return x.sensor === sensor && x.ok; })[0];
    if (!r || !r.rows.length) { return; }
    var cols = TABLE_COLUMNS[sensor].map(function (c) { return c.key; });
    var q = state.history.query;
    var name = 'vitalia_' + CFG.sensors[sensor].table + '_' + VU.slug(patientName()) + '_' + q.from + '_a_' + q.to + '.csv';
    VU.downloadText(name, VU.toCsv(cols, r.rows));
    toast('Se exportaron ' + r.rows.length + ' filas a ' + name + (r.truncated ? ' (el rango tiene más registros de los mostrados)' : '') + '.');
  }

  /* ======================================================================
     NAVEGACIÓN Y EVENTOS
     ====================================================================== */
  function setView(view, userNav) {
    state.view = view;
    VIEWS.forEach(function (v) { $('#vista-' + v).hidden = v !== view; });
    $$('.app-nav a').forEach(function (a) {
      if (a.dataset.view === view) { a.setAttribute('aria-current', 'page'); } else { a.removeAttribute('aria-current'); }
    });
    refreshTitle();
    if (view === 'graficas') { loadChart().then(function () { VC.resizeMain(); }); renderChartControls(); }
    if (view === 'historial') { initHistory(); }
    if (view === 'alertas') { renderAlertsView(); }
    if (userNav) {
      window.scrollTo(0, 0);
      var title = $('#titulo-' + view);
      if (title) { title.focus({ preventScroll: true }); }
    }
  }

  function route(userNav) {
    var name = (window.location.hash || '#resumen').slice(1);
    setView(VIEWS.indexOf(name) !== -1 ? name : 'resumen', userNav);
  }

  function bindEvents() {
    window.addEventListener('hashchange', function () { route(true); });

    $('#select-paciente').addEventListener('change', function (e) { selectPatient(e.target.value); });
    $('#btn-refresh').addEventListener('click', function () { refreshNow().then(function () { toast(Object.keys(state.errors).length ? 'No se pudo actualizar; se conservan los últimos datos.' : 'Datos actualizados.', Object.keys(state.errors).length ? 'error' : undefined); }); });
    $('#btn-bell').addEventListener('click', function () {
      var pending = (state.alerts.data || []).filter(function (a) { return VU.alertState(a.estado) === 'pending'; })[0];
      resetAlertFilters();
      state.alertFilters.estado = pending ? pending.estado : '';
      if (window.location.hash === '#alertas') { renderAlertsView(); route(true); } else { window.location.hash = '#alertas'; renderAlertsView(); }
    });

    $('#seg-metric').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-metric]');
      if (!b || b.dataset.metric === state.chart.metric) { return; }
      state.chart.metric = b.dataset.metric;
      loadChart();
    });
    $('#seg-period').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-period]');
      if (!b || b.dataset.period === state.chart.period) { return; }
      state.chart.period = b.dataset.period;
      loadChart();
    });

    $('#form-historial').addEventListener('submit', function (e) { e.preventDefault(); runHistory(); });
    $('#h-reset').addEventListener('click', function () {
      var now = VU.now();
      $('#h-to').value = VU.toDbDate(now);
      $('#h-from').value = VU.toDbDate(now - (CFG.history.defaultDays - 1) * 86400000);
      $('#h-sensor').value = 'all';
      runHistory();
    });

    $('#a-sensor').addEventListener('change', function (e) { state.alertFilters.sensor = e.target.value; renderAlertsView(); });
    $('#a-estado').addEventListener('change', function (e) { state.alertFilters.estado = e.target.value; renderAlertsView(); });
    $('#a-from').addEventListener('change', function (e) { state.alertFilters.from = e.target.value; renderAlertsView(); });
    $('#a-to').addEventListener('change', function (e) { state.alertFilters.to = e.target.value; renderAlertsView(); });
    $('#a-export').addEventListener('click', exportAlertsCsv);
    // Solo existe en modo demostración: genera una alerta ficticia para ver el aviso visual y sonoro sin esperar.
    var simulate = $('#a-simulate');
    simulate.hidden = !VD.simulateAlert;
    simulate.addEventListener('click', function () {
      if (!VD.simulateAlert || !state.patientId) { return; }
      VD.simulateAlert(state.patientId).then(function (row) {
        if (!row) { toast('Este adulto mayor no tiene dispositivo asignado: no se puede simular una alerta.'); return; }
        var token = state.token, id = state.patientId;
        return Promise.all([pollWatch(), loadPart('alerts', token, function () { return VD.getAlerts({ idAdultoMayor: id, limit: CFG.alerts.limit }); })]);
      });
    });

    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-action]');
      if (!t || t.disabled) { return; }
      var a = t.dataset.action;
      if (a === 'retry') { refreshNow().then(function () { if (state.view === 'graficas') { loadChart(); } if (state.view === 'historial') { runHistory(); } }); }
      else if (a === 'review') { reviewAlert(Number(t.dataset.id)); }
      else if (a === 'export') { exportCsv(t.dataset.sensor); }
      else if (a === 'page') { changePage(t.dataset.sensor, Number(t.dataset.dir)); }
      else if (a === 'clear-alert-filters') { resetAlertFilters(); renderAlertsView(); }
      else if (a === 'dismiss-toast') { dismissToast(t.closest('.alert-toast')); }
      else if (a === 'open-alert') { openAlertFromToast(Number(t.dataset.patient), t.closest('.alert-toast')); }
    });

    document.addEventListener('visibilitychange', function () { if (!document.hidden) { state.watch.unseen = 0; refreshTitle(); tick(); } });
  }

  /* ---------- arranque ---------- */
  function init() {
    injectIcons();
    renderModeBadges();
    bindEvents();
    bindSound();
    route(false);
    renderAll();

    function onPatients(patients) {
      state.patients = patients;
      delete state.errors.patients;
      renderModeBadges();                      // ahora se sabe si la simulación está activa
      var sel = $('#select-paciente');
      if (!patients.length) {
        sel.innerHTML = '<option>Sin adultos mayores registrados</option>';
        state.latest = state.devices = state.alerts = state.caregivers = { status: 'ready', data: null, at: null };
        renderHeader();
        setHtml($('#patient-card'), emptyState('users', 'No hay adultos mayores registrados', 'Agrega registros en la tabla adultomayor.'));
        ['#card-hr', '#card-spo2', '#card-temp', '#card-move', '#device-card', '#recent-alerts-card'].forEach(function (s) { $(s).hidden = true; });
        return;
      }
      sel.innerHTML = patients.map(function (p) { return '<option value="' + h(p.idAdultoMayor) + '">' + h(VU.fullName(p)) + '</option>'; }).join('');
      sel.disabled = false;
      selectPatient(patients[0].idAdultoMayor);
      pollWatch();                              // toma nota de las alertas existentes (sin avisar) y cuenta las pendientes
      state.timer = setInterval(function () { tick(false); }, CFG.refreshIntervalMs);
    }

    VD.getPatients().then(onPatients, function (err) {
      $('#select-paciente').innerHTML = '<option>No disponible</option>';
      state.errors.patients = err;
      state.latest = { status: 'error', data: null, at: null };
      state.devices = { status: 'error', data: null, at: null };
      state.alerts = { status: 'error', data: null, at: null };
      state.caregivers = { status: 'error', data: null, at: null };
      renderAll();
      setHtml($('#patient-card'), errorState('No se pudo cargar la lista de adultos mayores', err));
      // Se vuelve a pedir la lista hasta que el servidor responda (nunca se sustituye por datos simulados).
      var retry = setInterval(function () {
        VD.getPatients().then(function (patients) { clearInterval(retry); onPatients(patients); }, function () { /* se sigue intentando */ });
      }, Math.max(CFG.refreshIntervalMs, 5000));
    });
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', init); } else { init(); }
})();
