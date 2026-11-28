<?php
/**
 * GET /api/history.php?idAdultoMayor=1&sensor=ritmocardiaco&from=2026-11-20&to=2026-11-26
 *                      [&bucketSeconds=300][&limit=5000][&order=asc|desc]
 * Mediciones de UN sensor de un adulto mayor en un rango de fechas.
 *
 *   sensor         ritmocardiaco | temperatura | movimiento   (cada sensor tiene su propia tabla y sus propias horas)
 *   from, to       'YYYY-MM-DD' (inicio / fin del día) o 'YYYY-MM-DD HH:MM:SS'. Ambos extremos incluidos.
 *   bucketSeconds  0 = filas tal como están en la base de datos. >0 = promedio por intervalo de N segundos
 *                  (para gráficas de periodos largos). No aplica a movimiento (es texto).
 *   limit          máximo de filas (1–10000, por defecto 5000). Si hay más, se conservan las MÁS RECIENTES
 *                  y la respuesta indica truncated = true.
 *   order          asc (por defecto) o desc
 *
 * Respuesta data: { sensor, rows: [...], truncated, bucketSeconds }
 *   Filas sin agrupar → columnas originales de la tabla (frecuenciaCardiaca, spo2, idRitmoCardiaco, fecha, hora …).
 *   Filas agrupadas   → mismas columnas de valor con el promedio, fecha y hora = inicio del intervalo, y `muestras`.
 */
require __DIR__ . '/connection.php';

$patientId = vitalia_int_param('idAdultoMayor', true, null, 1);
$sensor    = vitalia_enum_param('sensor', array_keys(vitalia_schema()), true);
$from      = vitalia_stamp_param('from', false);
$to        = vitalia_stamp_param('to', true);
$bucket    = vitalia_int_param('bucketSeconds', false, 0, 0, 86400);
$limit     = vitalia_int_param('limit', false, 5000, 1, 10000);
$order     = vitalia_enum_param('order', ['asc', 'desc']) ?? 'asc';
vitalia_require_patient($patientId);

if ($from !== null && $to !== null && $from > $to) {
    vitalia_fail(400, 'invalid_range', 'La fecha inicial no puede ser posterior a la final.');
}

$def = vitalia_schema()[$sensor];

// El filtro por fecha (columna indexable) acota el trabajo; TIMESTAMP(fecha, hora) hace el corte exacto.
$where  = 'WHERE d.idAdultoMayor = ?';
$params = [$patientId];
if ($from !== null) {
    $where .= ' AND m.fecha >= ? AND TIMESTAMP(m.fecha, m.hora) >= ?';
    array_push($params, substr($from, 0, 10), $from);
}
if ($to !== null) {
    $where .= ' AND m.fecha <= ? AND TIMESTAMP(m.fecha, m.hora) <= ?';
    array_push($params, substr($to, 0, 10), $to);
}

$fromSql = vitalia_measure_from($sensor);
$fetch   = $limit + 1;                      // una fila de más para saber si hubo truncado

if ($bucket > 0 && $sensor !== 'movimiento') {
    // Agrupación por intervalos. Se hace en una subconsulta para que sea válida con ONLY_FULL_GROUP_BY.
    $b = (int) $bucket;
    if ($sensor === 'ritmocardiaco') {
        $inner  = "SELECT m.fecha AS fecha, FLOOR(TIME_TO_SEC(m.hora) / $b) AS bucket, m.frecuenciaCardiaca AS fc, m.spo2 AS sp";
        $select = "t.fecha AS fecha, SEC_TO_TIME(t.bucket * $b) AS hora, ROUND(AVG(t.fc), 1) AS frecuenciaCardiaca, ROUND(AVG(t.sp), 1) AS spo2, COUNT(*) AS muestras";
        $numeric = ['frecuenciaCardiaca', 'spo2', 'muestras'];
    } else {
        $inner  = "SELECT m.fecha AS fecha, FLOOR(TIME_TO_SEC(m.hora) / $b) AS bucket, m.temperatura AS tp";
        $select = "t.fecha AS fecha, SEC_TO_TIME(t.bucket * $b) AS hora, ROUND(AVG(t.tp), 2) AS temperatura, COUNT(*) AS muestras";
        $numeric = ['temperatura', 'muestras'];
    }
    $sql = "SELECT $select FROM ($inner $fromSql $where) t GROUP BY t.fecha, t.bucket ORDER BY t.fecha DESC, t.bucket DESC LIMIT $fetch";
} else {
    $b = 0;
    $numeric = $def['numeric'];
    $sql = 'SELECT ' . vitalia_measure_columns($sensor) . " $fromSql $where ORDER BY m.fecha DESC, m.hora DESC LIMIT $fetch";
}

$rows = vitalia_all($sql, $params);
$truncated = count($rows) > $limit;
if ($truncated) {
    $rows = array_slice($rows, 0, $limit);   // se descartan las más antiguas
}
$rows = array_map(function ($r) use ($numeric) {
    return vitalia_cast_row($r, $numeric);
}, $rows);
if ($order === 'asc') {
    $rows = array_reverse($rows);
}

vitalia_ok(['sensor' => $sensor, 'rows' => $rows, 'truncated' => $truncated, 'bucketSeconds' => $b]);
