<?php
/**
 * GET /api/latest.php?idAdultoMayor=1[&trendPoints=30][&fallValues=posible_caida,caida]
 * Última medición de cada sensor del adulto mayor + las últimas N para dibujar la tendencia.
 *
 * Camino de datos (relaciones reales):  adultomayor → dispositivo → sensor → tabla de mediciones.
 *
 *   trendPoints  cuántas mediciones recientes devolver por sensor (1–200, por defecto 30)
 *   fallValues   valores de medicionmovimiento.movimiento (separados por coma) que el equipo considera
 *                "posible caída". Los envía el dashboard desde js/config.js, así que la lista vive en UN solo lugar.
 *
 * Respuesta data: {
 *   idAdultoMayor, idDispositivo,                       // idDispositivo = null si no tiene dispositivo asignado
 *   ritmocardiaco: { ultima: {frecuenciaCardiaca, spo2, idRitmoCardiaco, fecha, hora} | null, tendencia: [...] },
 *   temperatura:   { ultima: {temperatura, idTemperatura, fecha, hora} | null,           tendencia: [...] },
 *   movimiento:    { ultima: {movimiento, idMovimiento, fecha, hora} | null,
 *                    ultimoEvento: {…} | null }        // última fila cuyo `movimiento` coincide con fallValues
 * }
 * `ultima` es null cuando todavía no hay mediciones: NUNCA se devuelven ceros inventados.
 */
require __DIR__ . '/connection.php';

$patientId   = vitalia_int_param('idAdultoMayor', true, null, 1);
$trendPoints = vitalia_int_param('trendPoints', false, 30, 1, 200);
vitalia_require_patient($patientId);

// Valores de "caída": se comparan en minúsculas (MySQL ya compara sin distinguir mayúsculas con la colación por defecto).
$fallValues = [];
if (isset($_GET['fallValues']) && $_GET['fallValues'] !== '') {
    foreach (explode(',', (string) $_GET['fallValues']) as $v) {
        $v = strtolower(trim($v));
        if ($v !== '') {
            $fallValues[] = $v;
        }
    }
    $fallValues = array_slice(array_values(array_unique($fallValues)), 0, 20);
}

$device = vitalia_one(
    'SELECT idDispositivo FROM dispositivo WHERE idAdultoMayor = ? ORDER BY idDispositivo LIMIT 1',
    [$patientId]
);

$out = [
    'idAdultoMayor' => $patientId,
    'idDispositivo' => $device ? (int) $device['idDispositivo'] : null,
];

foreach (vitalia_schema() as $sensor => $def) {
    $limit = $sensor === 'movimiento' ? 1 : $trendPoints;
    $rows = $device ? vitalia_all(
        'SELECT ' . vitalia_measure_columns($sensor) . ' ' . vitalia_measure_from($sensor) . '
          WHERE d.idAdultoMayor = ?
          ORDER BY m.fecha DESC, m.hora DESC
          LIMIT ' . (int) $limit,
        [$patientId]
    ) : [];

    $rows = array_reverse(array_map(function ($r) use ($def) {
        return vitalia_cast_row($r, $def['numeric']);
    }, $rows));                                   // de la más antigua a la más reciente

    $entry = ['ultima' => $rows ? $rows[count($rows) - 1] : null];
    if ($sensor !== 'movimiento') {
        $entry['tendencia'] = $rows;
    } else {
        $event = null;
        if ($device && $fallValues) {
            $marks = implode(',', array_fill(0, count($fallValues), '?'));
            $found = vitalia_one(
                'SELECT ' . vitalia_measure_columns('movimiento') . ' ' . vitalia_measure_from('movimiento') . '
                  WHERE d.idAdultoMayor = ? AND LOWER(m.movimiento) IN (' . $marks . ')
                  ORDER BY m.fecha DESC, m.hora DESC
                  LIMIT 1',
                array_merge([$patientId], $fallValues)
            );
            $event = $found ? vitalia_cast_row($found, $def['numeric']) : null;
        }
        $entry['ultimoEvento'] = $event;
    }
    $out[$sensor] = $entry;
}

vitalia_ok($out);
