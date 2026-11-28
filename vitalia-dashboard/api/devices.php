<?php
/**
 * GET /api/devices.php?idAdultoMayor=1
 * Dispositivos asignados a un adulto mayor, con los sensores de cada uno.
 * (Sin idAdultoMayor devuelve todos los dispositivos.)
 *
 * No existe una columna de "estado de conexión": el dashboard calcula si el dispositivo está activo
 * a partir de la fecha y hora de la última medición (ver latest.php).
 *
 * Respuesta: data: [ {
 *   idDispositivo, mac, modelo, idAdultoMayor, fechaAsignacion,
 *   sensores: { ritmocardiaco: [ {idRitmoCardiaco, idDispositivo} ],
 *               temperatura:   [ {idTemperatura, modelo, idDispositivo} ],
 *               movimiento:    [ {idMovimiento, modelo, idDispositivo} ] }
 * } ]
 */
require __DIR__ . '/connection.php';

$patientId = vitalia_int_param('idAdultoMayor', false, null, 1);

if ($patientId !== null) {
    $devices = vitalia_all(
        'SELECT idDispositivo, mac, modelo, idAdultoMayor, fechaAsignacion
           FROM dispositivo
          WHERE idAdultoMayor = ?
          ORDER BY idDispositivo',
        [$patientId]
    );
} else {
    $devices = vitalia_all(
        'SELECT idDispositivo, mac, modelo, idAdultoMayor, fechaAsignacion
           FROM dispositivo
          ORDER BY idDispositivo'
    );
}

$ids = array_map(function ($d) { return (int) $d['idDispositivo']; }, $devices);

// Sensores de todos esos dispositivos, una consulta por tipo de sensor
$sensorsByDevice = [];
if ($ids) {
    $marks = implode(',', array_fill(0, count($ids), '?'));
    foreach (vitalia_schema() as $key => $def) {
        $model = $def['hasModel'] ? ', s.modelo AS modelo' : '';
        $rows = vitalia_all(
            "SELECT s.{$def['idColumn']} AS {$def['idColumn']}, s.{$def['deviceColumn']} AS idDispositivo{$model}
               FROM {$def['sensorTable']} s
              WHERE s.{$def['deviceColumn']} IN ($marks)
              ORDER BY s.{$def['idColumn']}",
            $ids
        );
        foreach ($rows as $r) {
            $r = vitalia_cast_row($r, [$def['idColumn'], 'idDispositivo']);
            $sensorsByDevice[$r['idDispositivo']][$key][] = $r;
        }
    }
}

$out = [];
foreach ($devices as $d) {
    $d = vitalia_cast_row($d, ['idDispositivo', 'idAdultoMayor']);
    $d['sensores'] = [];
    foreach (array_keys(vitalia_schema()) as $key) {
        $d['sensores'][$key] = $sensorsByDevice[$d['idDispositivo']][$key] ?? [];
    }
    $out[] = $d;
}

vitalia_ok($out);
