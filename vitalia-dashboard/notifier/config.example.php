<?php
/**
 * Vitalia · configuración del servicio de notificaciones (ejemplo, SIN contraseñas reales).
 *
 * 1. Copia este archivo como  notifier/config.php
 * 2. Edita ahí tus datos. notifier/config.php está en .gitignore: NUNCA lo subas a GitHub.
 * 3. Las credenciales de MySQL se toman de api/config.php (no se repiten aquí).
 *
 * Solo hace falta escribir lo que quieras cambiar: el resto usa los valores por defecto (ver notifier/src/Config.php).
 * Estas credenciales viven únicamente en el servidor: el dashboard nunca las recibe.
 */
return [

    /* ---- Modo ---------------------------------------------------------------
     * 'dry-run' (por defecto, seguro) = arma los correos y los guarda en notifier/outbox/, NO envía nada.
     * 'smtp'                          = envío real. Exige smtp.* y una política de destinatarios (ver más abajo). */
    'mode' => 'dry-run',

    'channels' => ['correo'],                  // futuro: 'whatsapp' (ver notifier/src/Channels/WhatsAppChannel.php)
    'timezone' => 'America/Mexico_City',

    // Enlace al dashboard que aparece como botón en el correo (opcional). Ejemplo con XAMPP:
    'dashboard_url' => null,                   // 'http://localhost/vitalia/dashboard/'

    /* ---- SMTP ---------------------------------------------------------------
     * Gmail:    host smtp.gmail.com · puerto 587 · 'tls' · usuario = tu correo · contraseña = "contraseña de aplicación" (NO la normal)
     * Outlook:  host smtp.office365.com · puerto 587 · 'tls'
     * Pruebas:  Mailtrap (sandbox.smtp.mailtrap.io · 2525 · 'tls') o el servidor local `node tools/smtp-sink.mjs` (127.0.0.1 · 2525 · '') */
    'smtp' => [
        'host'       => '',                    // p. ej. 'smtp.gmail.com'
        'port'       => 587,
        'encryption' => 'tls',                 // 'tls' (STARTTLS, puerto 587) | 'ssl' (puerto 465) | '' (sin cifrado: solo pruebas locales)
        'username'   => '',
        'password'   => '',
        'timeout'    => 15,                    // segundos máximos de espera al servidor
        'from_email' => '',                    // remitente, p. ej. 'avisos@tudominio.com' (con Gmail debe ser la misma cuenta)
        'from_name'  => 'Vitalia',
        'reply_to'   => null,
    ],

    /* ---- Destinatarios autorizados ------------------------------------------
     * Con mode = 'smtp' hay que elegir AL MENOS una opción (si no, el servicio se niega a enviar):
     *   test_recipient        → TODO se redirige a este único correo (ideal para pruebas con datos reales o ficticios)
     *   allowed_emails/domains→ solo se escribe a esos correos / dominios; los demás cuidadores se omiten
     *   allow_all_caregivers  → se escribe a todos los cuidadores relacionados con el adulto mayor (producción) */
    'recipients' => [
        'test_recipient'       => null,        // 'tu.correo@ejemplo.com'
        'allowed_emails'       => [],
        'allowed_domains'      => [],
        'allow_all_caregivers' => false,
    ],

    /* ---- Qué alertas se notifican -------------------------------------------- */
    'alerts' => [
        'max_age_minutes' => 120,              // solo alertas de las últimas N minutos (evita avisos de alertas viejas al encender el servicio)
        'skip_states'     => ['revisada'],     // alertas con estos valores de alerta.estado NO se notifican (ya las revisó alguien)
    ],

    /* ---- Reintentos ---------------------------------------------------------- */
    'retry' => [
        'max_attempts'    => 3,                // intentos por cuidador y alerta antes de rendirse
        'backoff_minutes' => [1, 5, 15],       // espera antes del reintento 2, 3…
    ],

    /* ---- Dónde se guarda el estado de envío ---------------------------------
     * 'sqlite' = archivo local notifier/storage/notifier.sqlite (se crea solo; NO modifica la base MySQL).
     * 'mysql'  = tabla `notificacion` en `vitalia`: primero el equipo debe crearla con database/notificaciones_propuesta.sql. */
    'state_store' => 'sqlite',

    'loop_interval_seconds' => 15,             // cada cuánto revisa el worker en modo --loop

    /* ---- Movimiento: valores de medicionmovimiento.movimiento que significan "posible caída" -----
     * Alinéalos con movement.fallValues de dashboard/js/config.js. Sirve para elegir, en el correo, la medición del evento. */
    'movement_fall_values' => ['posible_caida', 'caida', 'caída', 'caida_detectada', 'fall'],

    /* ---- Textos de apoyo (alinea movement con js/config.js del dashboard) ---- */
    'labels' => [
        'movement' => ['reposo' => 'En reposo', 'caminando' => 'Caminando', 'actividad' => 'Actividad', 'posible_caida' => 'Posible caída'],
    ],

    /* ---- Simulador de alertas (notifier/simulate-alert.php) ------------------
     * Solo escribe en estas bases de datos. Por defecto, únicamente la de pruebas. */
    'simulate' => [
        'allowed_databases' => ['vitalia_test'],
        'pending_value'     => 'pendiente',    // valor de alerta.estado para alertas nuevas
    ],
];
