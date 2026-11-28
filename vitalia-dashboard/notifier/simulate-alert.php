<?php
/**
 * Vitalia · simulador de alertas para PROBAR el servicio SIN el circuito conectado.
 *
 * Inserta en MySQL lo mismo que insertaría el ESP32: una medición y una fila en `alerta`.
 *
 *   php notifier/simulate-alert.php --paciente=1 --tipo=caida     Posible caída
 *   php notifier/simulate-alert.php --paciente=1 --tipo=fc        Frecuencia cardíaca fuera del rango configurado
 *   php notifier/simulate-alert.php --paciente=1 --tipo=spo2      Saturación de oxígeno fuera del rango configurado
 *   php notifier/simulate-alert.php --paciente=1 --tipo=temp      Temperatura fuera del rango configurado
 *   (opciones: --sin-medicion  no inserta la medición · --estado=texto  valor de alerta.estado)
 *
 * SEGURIDAD: escribe en la base de datos, así que SOLO funciona con las bases listadas en
 * simulate.allowed_databases de notifier/config.php (por defecto, únicamente `vitalia_test`).
 * Para usarlo con otra base debes agregarla ahí de forma consciente. Las descripciones llevan el prefijo [PRUEBA].
 */
require __DIR__ . '/autoload.php';

use Vitalia\Notifier\Cli;
use Vitalia\Notifier\Config;
use Vitalia\Notifier\Db;

Cli::requireCli();
$opt = Cli::parse($argv);

try {
    $cfg = Config::load();
    date_default_timezone_set((string) $cfg['timezone']);
    list($pdo, $dbName) = Db::connect();

    if (!in_array($dbName, (array) $cfg['simulate']['allowed_databases'], true)) {
        throw new RuntimeException("La base '$dbName' no está en simulate.allowed_databases de notifier/config.php. "
            . 'Por seguridad este simulador solo escribe en bases de prueba.');
    }
    $patient = isset($opt['paciente']) ? (int) $opt['paciente'] : 0;
    if ($patient < 1) {
        throw new RuntimeException('Indica el adulto mayor con --paciente=ID');
    }
    $types = [
        'caida' => ['movimiento',   'Posible caída',               'movimiento = posible_caida',
                    ['movimiento' => 'posible_caida'], 'El acelerómetro registró un posible evento de caída.'],
        'fc'    => ['ritmocardiaco', 'Frecuencia cardíaca alta',   'frecuencia cardíaca de 131 BPM',
                    ['frecuenciaCardiaca' => 131, 'spo2' => 96], 'Frecuencia cardíaca de 131 BPM. Supera el límite configurado.'],
        'spo2'  => ['ritmocardiaco', 'Saturación de oxígeno baja', 'SpO2 de 88 %',
                    ['frecuenciaCardiaca' => 84, 'spo2' => 88], 'SpO₂ de 88 %. Por debajo del límite configurado.'],
        'temp'  => ['temperatura',   'Temperatura elevada',        'temperatura de 38.4 °C',
                    ['temperatura' => 38.4], 'Temperatura de 38.4 °C. Supera el límite configurado.'],
    ];
    $tipo = isset($opt['tipo']) ? (string) $opt['tipo'] : 'caida';
    if (!isset($types[$tipo])) {
        throw new RuntimeException('--tipo debe ser: ' . implode(', ', array_keys($types)));
    }
    list($sensor, $tipoAlerta, , $values, $text) = $types[$tipo];
    $schema = require dirname(__DIR__) . '/api/schema.php';
    $def = $schema[$sensor];

    $stmt = $pdo->prepare('SELECT idDispositivo FROM dispositivo WHERE idAdultoMayor = ? ORDER BY idDispositivo LIMIT 1');
    $stmt->execute([$patient]);
    $device = $stmt->fetchColumn();
    if (!$device) {
        throw new RuntimeException("El adulto mayor $patient no tiene dispositivo asignado en la tabla dispositivo.");
    }
    $stmt = $pdo->prepare("SELECT {$def['idColumn']} FROM {$def['sensorTable']} WHERE {$def['deviceColumn']} = ? ORDER BY {$def['idColumn']} LIMIT 1");
    $stmt->execute([$device]);
    $sensorId = $stmt->fetchColumn();
    if (!$sensorId) {
        throw new RuntimeException("El dispositivo $device no tiene un registro en la tabla {$def['sensorTable']}.");
    }

    $now = (string) $pdo->query("SELECT DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:%s')")->fetchColumn();
    list($fecha, $hora) = explode(' ', $now);

    if (!isset($opt['sin-medicion'])) {
        $cols = array_merge(array_keys($values), [$def['idColumn'], 'fecha', 'hora']);
        $marks = implode(', ', array_fill(0, count($cols), '?'));
        $pdo->prepare("INSERT INTO {$def['measureTable']} (" . implode(', ', $cols) . ") VALUES ($marks)")
            ->execute(array_merge(array_values($values), [$sensorId, $fecha, $hora]));
        echo "Medición insertada en {$def['measureTable']}.\n";
    }
    $estado = isset($opt['estado']) ? (string) $opt['estado'] : (string) $cfg['simulate']['pending_value'];
    $pdo->prepare('INSERT INTO alerta (idDispositivo, sensor, fecha, hora, tipoAlerta, descripcion, estado) VALUES (?, ?, ?, ?, ?, ?, ?)')
        ->execute([$device, $sensor, $fecha, $hora, $tipoAlerta, '[PRUEBA] ' . $text, $estado]);
    $id = (int) $pdo->lastInsertId();

    echo "Alerta simulada insertada en '$dbName': idAlerta = $id ($tipoAlerta, adulto mayor $patient).\n";
    echo "Ahora ejecuta:  php notifier/worker.php --verbose     (o espera al worker en ejecución)\n";
    exit(0);
} catch (Throwable $e) {
    fwrite(STDERR, 'ERROR: ' . $e->getMessage() . PHP_EOL);
    exit(1);
}
