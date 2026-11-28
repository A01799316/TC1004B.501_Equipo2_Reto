/* Vitalia · gráficas
 *  - renderMain(): gráfica principal con Chart.js (eje de tiempo real, tooltips, banda del rango configurado).
 *  - sparkline(): mini gráfica de tendencia en SVG para las tarjetas.
 * Cada sensor tiene sus propias marcas de tiempo: el eje X es un eje de TIEMPO,
 * no una lista de etiquetas compartida, así que nunca se alinean mediciones por posición. */
(function () {
  'use strict';

  var CFG = window.VITALIA_CONFIG;
  var VU = window.VU;

  var COLORS = { primary: '#0E7490', grid: '#E2E8F0', text: '#64748B', ink: '#1E293B', ok: '#15803D', warning: '#B45309', alert: '#B91C1C', band: 'rgba(14, 116, 144, 0.07)' };

  var METRICS = {
    frecuenciaCardiaca: { sensor: 'ritmocardiaco', field: 'frecuenciaCardiaca', label: 'Frecuencia cardíaca', unit: 'BPM', decimals: 0 },
    spo2:               { sensor: 'ritmocardiaco', field: 'spo2', label: 'Saturación de oxígeno (SpO₂)', unit: '%', decimals: 0 },
    temperatura:        { sensor: 'temperatura',   field: 'temperatura', label: 'Temperatura', unit: '°C', decimals: 1 }
  };

  /* ---------- mini gráfica de tendencia (SVG) ---------- */
  /** @returns {string} HTML con la línea y un punto en la última medición, o '' si hay menos de 2 valores. */
  function sparkline(values, ariaLabel) {
    var v = values.filter(function (x) { return x != null && !isNaN(x); });
    if (v.length < 2) { return ''; }
    var mm = VU.minMax(v);
    var min = mm.min, max = mm.max;
    if (min === max) { min -= 1; max += 1; }
    var W = 200, H = 48, padY = 5;
    var pts = v.map(function (y, i) {
      var x = (i / (v.length - 1)) * W;
      var py = H - padY - ((y - min) / (max - min)) * (H - 2 * padY);
      return x.toFixed(1) + ',' + py.toFixed(1);
    });
    var lastPct = ((H - padY - ((v[v.length - 1] - min) / (max - min)) * (H - 2 * padY)) / H) * 100;
    return '<div class="spark" role="img" aria-label="' + VU.escapeHtml(ariaLabel) + '">' +
      '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
      '<polyline points="' + pts.join(' ') + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' +
      '</svg><span class="spark-dot" style="top:' + lastPct.toFixed(1) + '%"></span></div>';
  }

  /* ---------- gráfica principal ---------- */
  var chart = null;

  var rangeBandPlugin = {
    id: 'vitaliaRangeBand',
    beforeDatasetsDraw: function (c) {
      var band = c.options.plugins.vitaliaRangeBand;
      if (!band || band.from == null && band.to == null) { return; }
      var y = c.scales.y, area = c.chartArea;
      var top = band.to == null ? area.top : Math.max(area.top, y.getPixelForValue(band.to));
      var bottom = band.from == null ? area.bottom : Math.min(area.bottom, y.getPixelForValue(band.from));
      if (bottom <= top) { return; }
      var ctx = c.ctx;
      ctx.save();
      ctx.fillStyle = COLORS.band;
      ctx.fillRect(area.left, top, area.right - area.left, bottom - top);
      ctx.restore();
    }
  };

  function levelOf(metricKey, value) {
    return VU.evaluate(metricKey, value).level;
  }

  /** Inserta un punto vacío donde el dispositivo dejó de enviar datos para que la línea no una el hueco. */
  function breakGaps(points, typicalMs) {
    if (points.length < 2) { return points; }
    var out = [points[0]];
    var limit = typicalMs * CFG.chart.gapFactor;
    for (var i = 1; i < points.length; i++) {
      if (points[i].x - points[i - 1].x > limit) { out.push({ x: points[i - 1].x + typicalMs, y: null }); }
      out.push(points[i]);
    }
    return out;
  }
  function median(nums) {
    if (!nums.length) { return 0; }
    var s = nums.slice().sort(function (a, b) { return a - b; });
    var m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  /** Convierte filas de la API en puntos {x, y} del eje de tiempo. */
  function toPoints(rows, metric, bucketSeconds) {
    var pts = [];
    rows.forEach(function (r) {
      var t = VU.rowTime(r);
      var y = r[metric.field];
      if (t != null && y != null && !isNaN(y)) { pts.push({ x: t, y: Number(y), n: r.muestras || null }); }
    });
    pts.sort(function (a, b) { return a.x - b.x; });
    var diffs = [];
    for (var i = 1; i < pts.length; i++) { diffs.push(pts[i].x - pts[i - 1].x); }
    var typical = bucketSeconds > 0 ? bucketSeconds * 1000 : Math.max(median(diffs), 1000);
    return { points: pts, plotted: breakGaps(pts, typical) };
  }

  function stats(points) {
    if (!points.length) { return null; }
    var ys = points.map(function (p) { return p.y; });
    var sum = ys.reduce(function (a, b) { return a + b; }, 0);
    return { min: Math.min.apply(null, ys), max: Math.max.apply(null, ys), avg: sum / ys.length, count: ys.length };
  }

  function tickLabel(periodKey) {
    return function (value, index, ticks) {
      var t = ticks[index] ? ticks[index].value : value;
      var d = new Date(t);
      var hhmm = VU.toDbTime(t).slice(0, 5);
      var dd = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
      if (periodKey === 'semana') { return dd; }
      var midnight = d.getHours() === 0 && d.getMinutes() === 0;
      return (index === 0 || midnight) ? [hhmm, dd] : hhmm;
    };
  }

  /**
   * @param {HTMLCanvasElement} canvas
   * @param {{metricKey:string, rows:Array, fromMs:number, toMs:number, periodKey:string, bucketSeconds:number}} o
   * @returns {{count:number, stats:Object|null}}
   */
  function renderMain(canvas, o) {
    var metric = METRICS[o.metricKey];
    var th = CFG.thresholds[o.metricKey] || {};
    var data = toPoints(o.rows, metric, o.bucketSeconds);
    var levels = data.plotted.map(function (p) { return p.y == null ? 'none' : levelOf(o.metricKey, p.y); });
    var reduced = VU.prefersReducedMotion();
    var unitByPeriod = { hora: 'minute', dia: 'hour', semana: 'day' };

    var dataset = {
      label: metric.label,
      data: data.plotted,
      borderColor: COLORS.primary,
      backgroundColor: COLORS.primary,
      borderWidth: 2,
      tension: 0.2,
      spanGaps: false,
      fill: false,
      pointBorderColor: '#FFFFFF',
      pointBorderWidth: 1,
      pointHoverRadius: 6,
      pointHitRadius: 14,
      pointRadius: function (ctx) {
        var l = levels[ctx.dataIndex];
        if (l === 'alert') { return 6; }
        if (l === 'warning') { return 5; }
        return data.plotted.length <= 80 ? 2.5 : 0;
      },
      // Forma distinta además del color (accesible para daltonismo): rombo = alerta, triángulo = atención.
      pointStyle: function (ctx) {
        var l = levels[ctx.dataIndex];
        return l === 'alert' ? 'rectRot' : l === 'warning' ? 'triangle' : 'circle';
      },
      pointBackgroundColor: function (ctx) {
        var l = levels[ctx.dataIndex];
        return l === 'alert' ? COLORS.alert : l === 'warning' ? COLORS.warning : COLORS.primary;
      }
    };

    var xScale = {
      type: 'time',
      min: o.fromMs,
      max: o.toMs,
      time: { unit: unitByPeriod[o.periodKey] || undefined, displayFormats: { minute: 'HH:mm', hour: 'HH:mm', day: 'dd/MM' } },
      grid: { display: false },
      border: { color: COLORS.grid },
      ticks: { maxRotation: 0, autoSkipPadding: 18, color: COLORS.text, callback: tickLabel(o.periodKey) },
      title: { display: true, text: 'Fecha y hora', color: COLORS.text, font: { size: 12, weight: '500' } }
    };
    var yScale = {
      grace: '8%',
      grid: { color: COLORS.grid },
      border: { display: false },
      ticks: { color: COLORS.text, precision: metric.decimals },
      title: { display: true, text: metric.label + ' (' + metric.unit + ')', color: COLORS.text, font: { size: 12, weight: '500' } }
    };
    // El eje siempre incluye el rango configurado (con un margen), para que se vea si la medición está dentro o fuera.
    if (th.avisoMin != null) { yScale.suggestedMin = th.avisoMin - (th.avisoMax != null ? (th.avisoMax - th.avisoMin) * 0.1 : 2); }
    if (th.avisoMax != null) { yScale.suggestedMax = th.avisoMax + (th.avisoMax - th.avisoMin) * 0.1; }
    if (o.metricKey === 'spo2') { yScale.max = 100; yScale.suggestedMin = (th.alertaMin != null ? th.alertaMin : th.avisoMin) - 2; }

    var plugins = {
      legend: { display: false },
      vitaliaRangeBand: { from: th.avisoMin == null ? null : th.avisoMin, to: th.avisoMax == null ? (o.metricKey === 'spo2' ? 100 : null) : th.avisoMax },
      tooltip: {
        backgroundColor: COLORS.ink,
        titleColor: '#FFFFFF',
        bodyColor: '#FFFFFF',
        padding: 10,
        cornerRadius: 8,
        displayColors: false,
        titleFont: { weight: '600' },
        callbacks: {
          title: function (items) { return items.length ? VU.fmtFull(items[0].parsed.x) : ''; },
          label: function (ctx) { return metric.label + ': ' + VU.fmtNumber(ctx.parsed.y, o.metricKey === 'temperatura' ? 2 : metric.decimals) + ' ' + metric.unit; },
          afterLabel: function (ctx) {
            var lines = [];
            var p = ctx.raw;
            var ev = VU.evaluate(o.metricKey, ctx.parsed.y);
            if (ev.level === 'warning' || ev.level === 'alert') { lines.push(VU.levelLabel(ev)); }
            if (p && p.n) { lines.push('Promedio de ' + p.n + ' mediciones'); }
            return lines;
          }
        }
      }
    };

    if (!chart || chart.canvas !== canvas) {
      if (chart) { chart.destroy(); }
      Chart.defaults.font.family = "Inter, system-ui, 'Segoe UI', Roboto, sans-serif";
      chart = new Chart(canvas, {
        type: 'line',
        plugins: [rangeBandPlugin],
        data: { datasets: [dataset] },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: reduced ? 0 : 300 },
          interaction: { mode: 'nearest', axis: 'x', intersect: false },
          scales: { x: xScale, y: yScale },
          plugins: plugins
        }
      });
    } else {
      chart.options.animation = { duration: reduced ? 0 : 300 };
      chart.data.datasets[0] = dataset;
      chart.options.scales.x = xScale;
      chart.options.scales.y = yScale;
      chart.options.plugins = plugins;
      chart.update();
    }
    return { count: data.points.length, stats: stats(data.points) };
  }

  function destroyMain() { if (chart) { chart.destroy(); chart = null; } }
  function resizeMain() { if (chart) { chart.resize(); } }

  window.VitaliaCharts = { METRICS: METRICS, sparkline: sparkline, renderMain: renderMain, destroyMain: destroyMain, resizeMain: resizeMain };
})();
