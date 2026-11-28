<?php
/**
 * GET /api/alerts.php[?idAdultoMayor=1][&sensor=temperatura][&estado=pendiente][&limit=500]
 * Alertas almacenadas en la tabla alerta, de la más reciente a la más antigua.
 *
 *   idAdultoMayor → alertas de los dispositivos de ese adulto mayor. Sin este parámetro, de TODOS (para avisar de
 *                   eventos nuevos aunque el dashboard esté mostrando a otra persona).
 *   sensor        → ENUM de la tabla: temperatura | ritmocardiaco | movimiento
 *   estado        → texto exacto guardado en alerta.estado (REVISIÓN; los valores reales los define el equipo)
 *
 * Respuesta: data: [ { idAlerta, idDispositivo, idAdultoMayor, sensor, fecha, hora, tipoAlerta, descripcion, estado,
 *                      notificaciones } ]
 *   idAdultoMayor  sale de dispositivo.idAdultoMayor (relación existente; no es una columna nueva de alerta).
 *   notificaciones estado de ENVÍO del aviso a los cuidadores (distinto del estado de revisión). Es null si el servicio
 *                  de notificaciones no está configurado; [] si todavía no hay envíos registrados; si no, una entrada
 *                  por canal: { canal, total, enviada, pendiente, error, omitida, agotada }.
 *
 * POST /api/alerts.php   {"idAlerta": 7}     (OPCIONAL, desactivado por defecto)
 *   Marca una alerta como revisada. Solo funciona si en config.php está  'allow_alert_update' => true.
 *   El valor que se guarda sale de config.php ('alert_reviewed_value'), NUNCA del navegador.
 *   Antes de activarlo, el equipo debe confirmar los valores reales de alerta.estado.
 */
require __DIR__ . '/connection.php';

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'POST') {
    $cfg = vitalia_config();
    if (empty($cfg['allow_alert_update'])) {
        vitalia_fail(501, 'not_enabled', 'Marcar alertas como revisadas no está habilitado en el servidor (allow_alert_update).');
    }
    $body = json_decode((string) file_get_contents('php://input'), true);
    $alertId = is_array($body) && isset($body['idAlerta']) ? filter_var($body['idAlerta'], FILTER_VALIDATE_INT) : false;
    if ($alertId === false || $alertId < 1) {
        vitalia_fail(400, 'invalid_param', 'Falta un idAlerta válido en el cuerpo JSON.');
    }
    $stmt = vitalia_db()->prepare('UPDATE alerta SET estado = ? WHERE idAlerta = ?');
    $stmt->execute([(string) ($cfg['alert_reviewed_value'] ?? 'revisada'), $alertId]);
    vitalia_ok(['idAlerta' => $alertId, 'actualizada' => $stmt->rowCount() > 0]);
}

if ($method !== 'GET' && $method !== 'HEAD') {
    vitalia_fail(405, 'method_not_allowed', 'Método no permitido.');
}

$patientId = vitalia_int_param('idAdultoMayor', false, null, 1);
if ($patientId !== null) {
    vitalia_require_patient($patientId);
}
$sensor = vitalia_enum_param('sensor', ['temperatura', 'ritmocardiaco', 'movimiento']);
$estado = isset($_GET['estado']) && $_GET['estado'] !== '' ? (string) $_GET['estado'] : null;
$limit  = vitalia_int_param('limit', false, 500, 1, 2000);

$sql = 'SELECT a.idAlerta, a.idDispositivo, d.idAdultoMayor, a.sensor, a.fecha, a.hora, a.tipoAlerta, a.descripcion, a.estado
          FROM alerta a
          JOIN dispositivo d ON d.idDispositivo = a.idDispositivo
         WHERE 1 = 1';
$params = [];
if ($patientId !== null) {
    $sql .= ' AND d.idAdultoMayor = ?';
    $params[] = $patientId;
}
if ($sensor !== null) {
    $sql .= ' AND a.sensor = ?';
    $params[] = $sensor;
}
if ($estado !== null) {
    $sql .= ' AND a.estado = ?';
    $params[] = $estado;
}
$sql .= ' ORDER BY a.fecha DESC, a.hora DESC, a.idAlerta DESC LIMIT ' . (int) $limit;

$rows = array_map(function ($r) {
    return vitalia_cast_row($r, ['idAlerta', 'idDispositivo', 'idAdultoMayor']);
}, vitalia_all($sql, $params));

// Estado de ENVÍO de las notificaciones (null si el servicio de notificaciones no está configurado).
require_once __DIR__ . '/notification_status.php';
$summary = vitalia_notification_summary(array_map(function ($r) { return $r['idAlerta']; }, $rows));
foreach ($rows as &$row) {
    $row['notificaciones'] = $summary === null ? null : ($summary[$row['idAlerta']] ?? []);
}
unset($row);

vitalia_ok($rows);
