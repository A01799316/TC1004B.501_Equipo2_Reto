/* ==========================================================================
   Vitalia · CONFIGURACIÓN ÚNICA DEL DASHBOARD
   --------------------------------------------------------------------------
   Todo lo que se puede ajustar sin tocar la interfaz está en este archivo:
   el modo de datos, los intervalos, los límites de alerta y los valores que
   el equipo definió para las columnas de tipo texto (movimiento, estado).

   PROTOTIPO EDUCATIVO: los límites de abajo sirven para colorear la interfaz.
   No son criterios clínicos ni producen diagnósticos.
   ========================================================================== */
window.VITALIA_CONFIG = {

  /* ---- 1. MODO DE DATOS ------------------------------------------------
     'mock' → usa dashboard/data/mock-data.json (no requiere PHP ni MySQL).
     'api'  → consulta los endpoints PHP de /api (requiere XAMPP + MySQL).
     También se puede forzar al abrir la página con ?modo=api o ?modo=mock. */
  mode: 'mock',

  /* ---- 2. CONEXIÓN CON EL BACKEND (solo modo 'api') -------------------- */
  api: {
    // Ruta de la carpeta /api vista desde dashboard/index.html.
    // Con XAMPP (http://localhost/vitalia/dashboard/) funciona '../api'.
    baseUrl: '../api',
    timeoutMs: 8000
  },

  /* ---- 3. ACTUALIZACIÓN AUTOMÁTICA ------------------------------------ */
  refreshIntervalMs: 5000,     // cada cuánto se consultan datos nuevos
  staleAfterMinutes: 10,       // sin mediciones por más de esto = "sin datos recientes"

  /* ---- 4. DATOS SIMULADOS (solo modo 'mock') -------------------------- */
  mock: {
    dataUrl: 'data/mock-data.json',
    latencyMs: 250,            // retraso artificial para ver los estados de carga
    rebaseToNow: true,         // mueve las fechas del JSON para que la última medición sea "de hace unos segundos"
    liveSimulation: true       // agrega mediciones ficticias nuevas cada ciclo (se rotula como simulación)
  },

  locale: 'es-MX',

  /* ---- 5. LÍMITES CONFIGURABLES (ámbar = atención, rojo = alerta) -------
     Dentro de [avisoMin, avisoMax] → verde.
     Fuera de ese rango pero dentro de [alertaMin, alertaMax] → ámbar.
     Fuera de [alertaMin, alertaMax] → rojo.                                */
  thresholds: {
    frecuenciaCardiaca: { unit: 'BPM', alertaMin: 50, avisoMin: 60, avisoMax: 100, alertaMax: 120 },
    spo2:               { unit: '%',   alertaMin: 90, avisoMin: 94 },              // solo límite inferior
    temperatura:        { unit: '°C',  alertaMin: 35.0, avisoMin: 36.0, avisoMax: 37.5, alertaMax: 38.0 }
  },

  /* ---- 6. MOVIMIENTO ----------------------------------------------------
     La columna medicionmovimiento.movimiento es VARCHAR y NO se asume
     booleana ni numérica. Estos son los textos que usa el equipo; ajústalos
     a lo que envíe realmente el ESP32. La comparación ignora mayúsculas.     */
  movement: {
    // Valores que se consideran "posible caída".
    fallValues: ['posible_caida', 'caida', 'caída', 'caida_detectada', 'fall'],
    // Cómo mostrar cada valor. Si un valor no está aquí, se muestra tal cual llegó.
    labels: {
      reposo: 'En reposo',
      caminando: 'Caminando',
      actividad: 'Actividad',
      posible_caida: 'Posible caída'
    },
    // El aviso de caída en la tarjeta se mantiene este tiempo después del evento.
    fallWarningHours: 24
  },

  /* ---- 7. ALERTAS -------------------------------------------------------
     alerta.estado también es texto libre. Aquí se declara cuáles valores
     significan "pendiente" y cuáles "revisada". Si el equipo usa otros
     (p. ej. 'nueva', 'atendida'), cámbialos aquí.                            */
  alerts: {
    pendingValues: ['pendiente'],
    reviewedValues: ['revisada'],
    reviewedValueToWrite: 'revisada',  // valor que se guardaría al marcar como revisada
    limit: 500
  },

  /* ---- 8. FUNCIONES AÚN NO DISPONIBLES --------------------------------- */
  features: {
    // Marcar alertas como revisadas necesita un backend que haga UPDATE.
    // Mientras sea false, el botón NO simula éxito: avisa que no se guardó nada.
    markAlertReviewed: false
  },

  /* ---- 9. CONTACTO DE CUIDADORES --------------------------------------- */
  contact: {
    // Código de país para teléfonos de 10 dígitos al armar el enlace de WhatsApp.
    defaultCountryCode: '52'
  },

  /* ---- 10. GRÁFICAS E HISTORIAL ---------------------------------------- */
  trendPoints: 30,               // registros que se usan en las mini gráficas de tendencia
  chart: {
    gapFactor: 3                 // se corta la línea si el hueco es más de 3 veces el intervalo habitual
  },
  // bucketSeconds: 0 = mediciones sin agrupar; >0 = promedio por intervalo (reduce puntos).
  periods: {
    hora:   { label: 'Última hora',     ms: 60 * 60 * 1000,           bucketSeconds: 0 },
    dia:    { label: 'Últimas 24 horas', ms: 24 * 60 * 60 * 1000,      bucketSeconds: 300 },
    semana: { label: 'Últimos 7 días',   ms: 7 * 24 * 60 * 60 * 1000,  bucketSeconds: 3600 }
  },
  history: {
    defaultDays: 7,
    pageSize: 50,
    rowLimit: 5000               // máximo de filas por sensor en una consulta
  },

  /* ---- 11. AVISOS DE ALERTAS NUEVAS EN EL DASHBOARD -----------------------
     Cuando llega una alerta nueva (de CUALQUIER adulto mayor, no solo del seleccionado) se muestra un aviso visible y,
     si está activado, suena un tono. Estos son los valores iniciales: cada persona los cambia con el botón de sonido
     del encabezado y su elección se recuerda en su navegador. (Las contraseñas SMTP NO están aquí: viven solo en el
     servidor, en notifier/config.php.) */
  notifications: {
    sound: {
      enabled: true,        // ¿suena al llegar una alerta nueva?
      volume: 0.6,          // 0 a 1
      tone: 'doble'         // 'suave' | 'doble' | 'urgente'
    },
    maxVisibleToasts: 3,    // avisos apilados a la vez; los más viejos se reemplazan
    flashTitle: true        // pone «(1)» en el título de la pestaña mientras haya alertas sin atender
  },

  /* ---- 12. NOMBRES DE PANTALLA DE LOS SENSORES ------------------------- */
  sensors: {
    ritmocardiaco: { label: 'Frecuencia cardíaca y SpO₂', hardware: 'MAX30102', table: 'medicionritmocardiaco' },
    temperatura:   { label: 'Temperatura',                hardware: 'DS18B20',  table: 'mediciontemperatura' },
    movimiento:    { label: 'Movimiento',                 hardware: 'MPU6050',  table: 'medicionmovimiento' }
  }
};
