<?php
/**
 * Vitalia · base común de la API (conexión PDO, respuestas JSON, validación).
 *
 * Todos los endpoints hacen `require __DIR__ . '/connection.php';` y reciben:
 *   - cabeceras JSON sin caché
 *   - manejo de errores que SIEMPRE responde JSON (nunca HTML ni warnings de PHP)
 *   - vitalia_db(): conexión PDO con consultas preparadas reales
 *
 * Esta API solo LEE (salvo el UPDATE opcional de alerts.php, desactivado por defecto).
 * No modifica la estructura de la base de datos ni el código que recibe los datos del ESP32.
 */
declare(strict_types=1);

ini_set('display_errors', '0');          // los warnings de PHP romperían el JSON
error_reporting(E_ALL);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

/* ---------- respuestas ---------- */

/** Responde {ok:true, serverTime, data} y termina. */
function vitalia_ok($data): void
{
    echo json_encode(
        ['ok' => true, 'serverTime' => vitalia_server_time(), 'data' => $data],
        JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRESERVE_ZERO_FRACTION
    );
    exit;
}

/** Responde {ok:false, error:{code,message}} con el código HTTP indicado y termina. */
function vitalia_fail(int $status, string $code, string $message, ?string $detail = null): void
{
    http_response_code($status);
    $error = ['code' => $code, 'message' => $message];
    if ($detail !== null && vitalia_debug()) {
        $error['detail'] = $detail;
    }
    echo json_encode(['ok' => false, 'error' => $error], JSON_UNESCAPED_UNICODE);
    exit;
}

/* ---------- configuración ---------- */

function vitalia_config(): array
{
    static $config = null;
    if ($config === null) {
        $file = __DIR__ . '/config.php';
        if (!is_file($file)) {
            vitalia_fail(
                500,
                'config_missing',
                'Falta api/config.php. Copia api/config.example.php como api/config.php y escribe las credenciales de MySQL.'
            );
        }
        $config = require $file;
        if (!is_array($config) || !isset($config['db']) || !is_array($config['db'])) {
            vitalia_fail(500, 'config_invalid', 'api/config.php no tiene el formato esperado (ver config.example.php).');
        }
    }
    return $config;
}

function vitalia_debug(): bool
{
    $file = __DIR__ . '/config.php';
    if (!is_file($file)) {
        return false;
    }
    $cfg = vitalia_config();
    return !empty($cfg['debug']);
}

/** Mapa de sensores (schema.php) con los identificadores SQL validados. */
function vitalia_schema(): array
{
    static $schema = null;
    if ($schema === null) {
        $schema = require __DIR__ . '/schema.php';
        foreach ($schema as $sensor => $def) {
            $names = [$def['sensorTable'], $def['idColumn'], $def['deviceColumn'], $def['measureTable']];
            $names = array_merge($names, $def['columns']);
            foreach ($names as $name) {
                if (!preg_match('/^[A-Za-z0-9_]+$/', (string) $name)) {
                    vitalia_fail(500, 'schema_invalid', "Identificador no permitido en schema.php ($sensor).");
                }
            }
        }
    }
    return $schema;
}

/* ---------- base de datos ---------- */

function vitalia_db(): PDO
{
    static $pdo = null;
    if ($pdo !== null) {
        return $pdo;
    }
    $c = vitalia_config()['db'];
    $dsn = sprintf(
        'mysql:host=%s;port=%d;dbname=%s;charset=%s',
        $c['host'] ?? '127.0.0.1',
        (int) ($c['port'] ?? 3306),
        $c['name'] ?? 'vitalia',
        $c['charset'] ?? 'utf8mb4'
    );
    try {
        $pdo = new PDO($dsn, (string) ($c['user'] ?? 'root'), (string) ($c['pass'] ?? ''), [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,   // consultas preparadas reales
        ]);
    } catch (PDOException $e) {
        vitalia_fail(
            503,
            'db_unavailable',
            'No se pudo conectar con MySQL. Revisa que MySQL esté activo (XAMPP) y las credenciales de api/config.php.',
            $e->getMessage()
        );
    }
    return $pdo;
}

/** Ejecuta una consulta preparada y devuelve todas las filas. */
function vitalia_all(string $sql, array $params = []): array
{
    $stmt = vitalia_db()->prepare($sql);
    $stmt->execute($params);
    return $stmt->fetchAll();
}

/** Primera fila o null. */
function vitalia_one(string $sql, array $params = []): ?array
{
    $rows = vitalia_all($sql, $params);
    return $rows ? $rows[0] : null;
}

/** Hora actual de la BASE DE DATOS: el dashboard la usa como "ahora" para calcular antigüedad de mediciones. */
function vitalia_server_time(): string
{
    try {
        $row = vitalia_one("SELECT DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:%s') AS now");
        return $row ? (string) $row['now'] : date('Y-m-d H:i:s');
    } catch (Throwable $e) {
        return date('Y-m-d H:i:s');
    }
}

/* ---------- parámetros de la petición ---------- */

/** Entero obligatorio u opcional; responde 400 si no es válido. */
function vitalia_int_param(string $name, bool $required = true, ?int $default = null, int $min = 0, int $max = 2147483647): ?int
{
    if (!isset($_GET[$name]) || $_GET[$name] === '') {
        if ($required) {
            vitalia_fail(400, 'missing_param', "Falta el parámetro $name.");
        }
        return $default;
    }
    $v = filter_var($_GET[$name], FILTER_VALIDATE_INT);
    if ($v === false || $v < $min || $v > $max) {
        vitalia_fail(400, 'invalid_param', "El parámetro $name debe ser un entero entre $min y $max.");
    }
    return $v;
}

/** Texto opcional limitado a una lista de valores permitidos. */
function vitalia_enum_param(string $name, array $allowed, bool $required = false): ?string
{
    $v = isset($_GET[$name]) ? (string) $_GET[$name] : '';
    if ($v === '') {
        if ($required) {
            vitalia_fail(400, 'missing_param', "Falta el parámetro $name.");
        }
        return null;
    }
    if (!in_array($v, $allowed, true)) {
        vitalia_fail(400, 'invalid_param', "Valor no permitido en $name. Opciones: " . implode(', ', $allowed) . '.');
    }
    return $v;
}

/**
 * Fecha o fecha-hora → 'Y-m-d H:i:s'. Acepta 'Y-m-d' (inicio o fin de día), 'Y-m-d H:i:s' y 'Y-m-dTH:i:s'.
 * Devuelve null si el parámetro no viene.
 */
function vitalia_stamp_param(string $name, bool $endOfDay): ?string
{
    if (!isset($_GET[$name]) || $_GET[$name] === '') {
        return null;
    }
    $raw = str_replace('T', ' ', trim((string) $_GET[$name]));
    foreach (['Y-m-d H:i:s' => false, 'Y-m-d H:i' => false, 'Y-m-d' => true] as $format => $dateOnly) {
        $dt = DateTime::createFromFormat('!' . $format, $raw);
        $errors = DateTime::getLastErrors();
        if ($dt !== false && (!$errors || ($errors['warning_count'] === 0 && $errors['error_count'] === 0))) {
            if ($dateOnly) {
                return $dt->format('Y-m-d') . ($endOfDay ? ' 23:59:59' : ' 00:00:00');
            }
            return $dt->format('Y-m-d H:i:s');
        }
    }
    vitalia_fail(400, 'invalid_param', "El parámetro $name debe ser una fecha (YYYY-MM-DD) o fecha y hora (YYYY-MM-DD HH:MM:SS).");
    return null;
}

/** Convierte a número (int o float) las columnas indicadas; deja null si vienen vacías. */
function vitalia_cast_row(array $row, array $numericColumns): array
{
    foreach ($numericColumns as $col) {
        if (array_key_exists($col, $row) && $row[$col] !== null) {
            $row[$col] = is_numeric($row[$col]) ? $row[$col] + 0 : null;
        }
    }
    return $row;
}

/** Comprueba que el adulto mayor exista; responde 404 si no. */
function vitalia_require_patient(int $id): void
{
    if (!vitalia_one('SELECT idAdultoMayor FROM adultomayor WHERE idAdultoMayor = ?', [$id])) {
        vitalia_fail(404, 'not_found', "No existe el adulto mayor $id.");
    }
}

/**
 * FROM/JOIN de las mediciones de un sensor ligadas a un adulto mayor:
 *   medicionX m → sensor s → dispositivo d → d.idAdultoMayor
 * Los alias son m (medición), s (sensor) y d (dispositivo).
 */
function vitalia_measure_from(string $sensor): string
{
    $s = vitalia_schema()[$sensor];
    return "FROM {$s['measureTable']} m"
        . " JOIN {$s['sensorTable']} s ON s.{$s['idColumn']} = m.{$s['idColumn']}"
        . " JOIN dispositivo d ON d.idDispositivo = s.{$s['deviceColumn']}";
}

/** Lista de columnas "m.col, m.col…" de una tabla de mediciones. */
function vitalia_measure_columns(string $sensor): string
{
    $cols = vitalia_schema()[$sensor]['columns'];
    return implode(', ', array_map(function ($c) { return "m.$c"; }, $cols));
}

/* ---------- CORS opcional y método HTTP ---------- */

(function () {
    $cfg = is_file(__DIR__ . '/config.php') ? vitalia_config() : [];
    if (!empty($cfg['cors_allowed_origin'])) {
        header('Access-Control-Allow-Origin: ' . $cfg['cors_allowed_origin']);
        header('Vary: Origin');
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type');
    }
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
})();

set_exception_handler(function (Throwable $e) {
    $isDb = $e instanceof PDOException;
    vitalia_fail(
        500,
        $isDb ? 'db_error' : 'server_error',
        $isDb ? 'No se pudo consultar la base de datos. Verifica que las tablas y columnas existan (ver api/schema.php).' : 'Error interno del servidor.',
        $e->getMessage()
    );
});
