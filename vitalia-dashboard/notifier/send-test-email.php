<?php
/**
 * Vitalia · prueba de SMTP: envía UN correo de prueba (con datos ficticios) para comprobar las credenciales.
 *
 *   php notifier/send-test-email.php --to=tu.correo@ejemplo.com           Envío REAL a esa dirección usando smtp.* de config.php
 *   php notifier/send-test-email.php --to=tu.correo@ejemplo.com --dry     Solo arma el correo y lo guarda en notifier/outbox/
 *
 * Solo se ejecuta cuando TÚ lo lanzas, y solo escribe a la dirección que indiques en --to. Es un mensaje rotulado
 * "[PRUEBA]" con datos inventados; no toca la base de datos ni a ningún cuidador.
 */
require __DIR__ . '/autoload.php';

use Vitalia\Notifier\App;
use Vitalia\Notifier\Channels\EmailChannel;
use Vitalia\Notifier\Cli;
use Vitalia\Notifier\Config;
use Vitalia\Notifier\Message\AlertNotification;

Cli::requireCli();
$opt = Cli::parse($argv);

try {
    $to = isset($opt['to']) ? trim((string) $opt['to']) : '';
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) {
        throw new RuntimeException('Indica un correo válido con --to=correo@dominio.com');
    }
    $dry = isset($opt['dry']);
    $cfg = Config::load();
    date_default_timezone_set((string) $cfg['timezone']);
    $cfg['recipients']['test_recipient'] = $to;          // todo va a --to: autorizado por quien ejecuta el comando

    $channel = new EmailChannel($cfg, $dry, App::root() . DIRECTORY_SEPARATOR . 'outbox');
    $channel->assertReadyToSend();

    $n = AlertNotification::build(
        ['idAlerta' => 0, 'nombre' => 'Persona', 'apellidos' => 'de Prueba', 'sensor' => 'ritmocardiaco', 'tipoAlerta' => 'Frecuencia cardíaca alta',
         'descripcion' => 'Mensaje de prueba de la configuración SMTP de Vitalia. No corresponde a una alerta real.',
         'fecha' => date('Y-m-d'), 'hora' => date('H:i:s')],
        ['frecuenciaCardiaca' => 128, 'spo2' => 96, 'fecha' => date('Y-m-d'), 'hora' => date('H:i:s')],
        ['nombre' => 'Cuidador', 'apellidos' => 'de Prueba', 'parentesco' => 'Prueba'],
        $cfg
    );

    echo $dry
        ? "Armando el correo de prueba (no se envía)…\n"
        : 'Enviando correo de PRUEBA a ' . $to . ' mediante ' . $cfg['smtp']['host'] . ':' . $cfg['smtp']['port'] . ' (' . ($cfg['smtp']['encryption'] ?: 'sin cifrado') . ")…\n";
    $res = $channel->send($n, $to);
    if ($res['ok']) {
        echo $dry ? 'Listo: ' . $res['note'] . PHP_EOL : "Enviado. Revisa la bandeja de entrada (y la carpeta de spam) de $to.\n";
        exit(0);
    }
    fwrite(STDERR, 'No se pudo enviar: ' . $res['error'] . PHP_EOL);
    fwrite(STDERR, "Revisa smtp.host, smtp.port, smtp.encryption, smtp.username y smtp.password en notifier/config.php (ver README).\n");
    exit(2);
} catch (Throwable $e) {
    fwrite(STDERR, 'ERROR: ' . $e->getMessage() . PHP_EOL);
    exit(1);
}
