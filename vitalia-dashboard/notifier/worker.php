<?php
/**
 * Vitalia · worker de notificaciones (línea de comandos).
 *
 * Revisa las alertas recientes de la tabla `alerta` y avisa a los cuidadores que aún no han sido notificados.
 * Es independiente del dashboard y del ESP32: funciona aunque nadie tenga el navegador abierto.
 *
 *   php notifier/worker.php                 Una pasada y termina (ideal para el Programador de tareas / cron cada minuto)
 *   php notifier/worker.php --loop          Se queda corriendo y revisa cada loop_interval_seconds (Ctrl+C para detener)
 *   php notifier/worker.php --dry-run       Vista previa: arma los correos pero NO los envía (se guardan en notifier/outbox/)
 *   php notifier/worker.php --demo          Prueba SIN MySQL y SIN circuito, con los datos ficticios del demo (nunca envía)
 *   php notifier/worker.php --alert=6       Procesa solo la alerta 6
 *   php notifier/worker.php --verbose       También imprime el registro de eventos en pantalla
 *
 * Windows (XAMPP):  C:\xampp\php\php.exe notifier\worker.php --loop
 */
require __DIR__ . '/autoload.php';

use Vitalia\Notifier\App;
use Vitalia\Notifier\Cli;

Cli::requireCli();
$opt = Cli::parse($argv);

if (isset($opt['help']) || isset($opt['h'])) {
    $doc = file_get_contents(__FILE__);
    preg_match('#/\*\*(.*?)\*/#s', $doc, $m);
    echo preg_replace('/^\s*\* ?/m', '', trim($m[1], "\r\n ")) . PHP_EOL;
    exit(0);
}

$demo = isset($opt['demo']);
$loop = isset($opt['loop']) && !$demo;
$only = isset($opt['alert']) ? (int) $opt['alert'] : null;

// Un solo worker a la vez por computadora (evita envíos duplicados por procesos simultáneos).
$lockDir = __DIR__ . DIRECTORY_SEPARATOR . 'storage';
if (!is_dir($lockDir)) {
    @mkdir($lockDir, 0775, true);
}
$lock = fopen($lockDir . DIRECTORY_SEPARATOR . ($demo ? 'worker-demo.lock' : 'worker.lock'), 'c');
if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) {
    fwrite(STDERR, "Ya hay otro worker en ejecución; este proceso termina.\n");
    exit(0);
}

$exit = 0;
do {
    try {
        $app = App::build(['demo' => $demo, 'dryRun' => isset($opt['dry-run']), 'verbose' => isset($opt['verbose'])]);
        $out = $app['service']->run($only);

        echo PHP_EOL . '[' . date('Y-m-d H:i:s') . '] Vitalia · notificaciones' . PHP_EOL;
        echo '  Modo:     ' . ($app['dryRun'] ? 'VISTA PREVIA (no se envía ningún mensaje)' : 'ENVÍO REAL por SMTP') . PHP_EOL;
        echo '  Fuente:   ' . $app['source'] . PHP_EOL;
        echo '  Registro: ' . $app['store'] . PHP_EOL;
        echo '  Canales:  ' . implode(', ', $app['channels']) . PHP_EOL . PHP_EOL;
        if ($out['report']) {
            echo Cli::table($out['report'], ['Alerta', 'Cuidador', 'Canal', 'Resultado', 'Detalle']) . PHP_EOL . PHP_EOL;
        }
        $s = $out['stats'];
        echo "  Alertas examinadas: {$s['alertas']} · enviadas: {$s['enviadas']} · simuladas: {$s['simuladas']} · omitidas: {$s['omitidas']}"
           . " · duplicados evitados: {$s['duplicadas']} · en espera: {$s['esperando']} · agotadas: {$s['agotadas']} · errores: {$s['errores']}" . PHP_EOL;
        if ($s['alertas'] === 0) {
            echo "  (No hay alertas nuevas en los últimos {$app['cfg']['alerts']['max_age_minutes']} minutos.)" . PHP_EOL;
        }
    } catch (\Throwable $e) {
        $msg = $e->getMessage();
        fwrite(STDERR, 'ERROR: ' . $msg . PHP_EOL);
        try { App::logger()->error('El worker no pudo completar la pasada', ['error' => $msg]); } catch (\Throwable $ignored) {}
        $exit = 1;
        if (!$loop) {
            break;
        }
    }
    if ($loop) {
        $interval = isset($opt['interval']) ? max(2, (int) $opt['interval']) : max(2, (int) ($app['cfg']['loop_interval_seconds'] ?? 15));
        sleep($interval);
    }
} while ($loop);

exit($exit);
