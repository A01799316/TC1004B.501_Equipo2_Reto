<?php
namespace Vitalia\Notifier\Store;

/**
 * Almacén de envíos sobre PDO. Funciona con dos motores y la MISMA estructura de tabla `notificacion`:
 *   · SQLite  → archivo local notifier/storage/notifier.sqlite (se crea solo; NO toca la base MySQL original)
 *   · MySQL   → tabla `notificacion` de la base `vitalia`, que el equipo crea a mano con database/notificaciones_propuesta.sql
 */
final class PdoStore implements NotificationStore
{
    private $pdo;
    private $driver;
    private $label;

    private function __construct(\PDO $pdo, string $driver, string $label)
    {
        $this->pdo = $pdo;
        $this->driver = $driver;
        $this->label = $label;
    }

    /** SQLite en archivo; lo crea (con su tabla) si no existe. */
    public static function sqlite(string $path): self
    {
        $dir = dirname($path);
        if (!is_dir($dir) && !@mkdir($dir, 0775, true)) {
            throw new \RuntimeException("No se pudo crear la carpeta $dir");
        }
        $pdo = new \PDO('sqlite:' . $path, null, null, [\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION, \PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC]);
        $pdo->exec('PRAGMA busy_timeout = 5000');
        $store = new self($pdo, 'sqlite', 'SQLite ' . basename($path));
        $store->createSqliteTable();
        return $store;
    }

    /** SQLite temporal en memoria (modo demostración). */
    public static function memory(): self
    {
        $pdo = new \PDO('sqlite::memory:', null, null, [\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION, \PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC]);
        $store = new self($pdo, 'sqlite', 'memoria (demostración)');
        $store->createSqliteTable();
        return $store;
    }

    /** SQLite SOLO LECTURA: devuelve null si el archivo todavía no existe. */
    public static function sqliteIfExists(string $path): ?self
    {
        if (!is_file($path)) {
            return null;
        }
        $pdo = new \PDO('sqlite:' . $path, null, null, [\PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION, \PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC]);
        $pdo->exec('PRAGMA busy_timeout = 3000');
        return new self($pdo, 'sqlite', 'SQLite ' . basename($path));
    }

    /** Tabla `notificacion` de MySQL (debe existir: se crea con database/notificaciones_propuesta.sql). */
    public static function mysql(\PDO $pdo): self
    {
        try {
            $pdo->query('SELECT idNotificacion FROM notificacion LIMIT 1');
        } catch (\PDOException $e) {
            throw new \RuntimeException("La tabla `notificacion` no existe en MySQL. Aplica database/notificaciones_propuesta.sql (si el equipo lo aprueba) o usa 'state_store' => 'sqlite' en notifier/config.php.");
        }
        return new self($pdo, 'mysql', 'MySQL tabla notificacion');
    }

    public function label(): string
    {
        return $this->label;
    }

    private function createSqliteTable(): void
    {
        $this->pdo->exec(
            'CREATE TABLE IF NOT EXISTS notificacion (
                idNotificacion     INTEGER PRIMARY KEY AUTOINCREMENT,
                idAlerta           INTEGER NOT NULL,
                idCuidador         INTEGER NOT NULL,
                canal              TEXT    NOT NULL DEFAULT \'correo\',
                destino            TEXT,
                estado             TEXT    NOT NULL DEFAULT \'pendiente\',
                intentos           INTEGER NOT NULL DEFAULT 0,
                ultimoError        TEXT,
                fechaCreacion      TEXT    NOT NULL,
                fechaUltimoIntento TEXT,
                fechaEnvio         TEXT,
                proximoIntento     TEXT,
                UNIQUE (idAlerta, idCuidador, canal)
            )'
        );
    }

    public function find(int $alertId, int $caregiverId, string $channel): ?array
    {
        $stmt = $this->pdo->prepare('SELECT * FROM notificacion WHERE idAlerta = ? AND idCuidador = ? AND canal = ?');
        $stmt->execute([$alertId, $caregiverId, $channel]);
        $row = $stmt->fetch();
        return $row ?: null;
    }

    public function create(int $alertId, int $caregiverId, string $channel, string $maskedDestination, string $state, ?string $reason, string $now): ?array
    {
        $verb = $this->driver === 'sqlite' ? 'INSERT OR IGNORE' : 'INSERT IGNORE';
        $stmt = $this->pdo->prepare(
            "$verb INTO notificacion (idAlerta, idCuidador, canal, destino, estado, intentos, ultimoError, fechaCreacion) VALUES (?, ?, ?, ?, ?, 0, ?, ?)"
        );
        $stmt->execute([$alertId, $caregiverId, $channel, $maskedDestination, $state, $reason, $now]);
        if ($stmt->rowCount() === 0) {
            return null;            // ya existía: el control de duplicados evitó crear otro
        }
        return $this->find($alertId, $caregiverId, $channel);
    }

    public function claim(int $id, string $now, int $maxAttempts, string $staleBefore): bool
    {
        $stmt = $this->pdo->prepare(
            "UPDATE notificacion
                SET estado = 'enviando', intentos = intentos + 1, fechaUltimoIntento = ?
              WHERE idNotificacion = ? AND intentos < ?
                AND ( estado = 'pendiente'
                   OR (estado = 'error'    AND (proximoIntento IS NULL OR proximoIntento <= ?))
                   OR (estado = 'enviando' AND fechaUltimoIntento < ?) )"
        );
        $stmt->execute([$now, $id, $maxAttempts, $now, $staleBefore]);
        return $stmt->rowCount() === 1;
    }

    public function markSent(int $id, string $now): void
    {
        $this->pdo->prepare("UPDATE notificacion SET estado = 'enviada', fechaEnvio = ?, ultimoError = NULL, proximoIntento = NULL WHERE idNotificacion = ?")
            ->execute([$now, $id]);
    }

    public function markError(int $id, string $message, ?string $nextAttempt, string $now): void
    {
        $this->pdo->prepare("UPDATE notificacion SET estado = 'error', ultimoError = ?, proximoIntento = ?, fechaUltimoIntento = ? WHERE idNotificacion = ?")
            ->execute([mb_substr($message, 0, 500), $nextAttempt, $now, $id]);
    }

    public function markSkipped(int $id, string $reason, string $now): void
    {
        $this->pdo->prepare("UPDATE notificacion SET estado = 'omitida', ultimoError = ?, fechaUltimoIntento = ? WHERE idNotificacion = ?")
            ->execute([mb_substr($reason, 0, 500), $now, $id]);
    }

    public function summary(array $alertIds, int $maxAttempts): array
    {
        $ids = array_values(array_unique(array_map('intval', $alertIds)));
        if (!$ids) {
            return [];
        }
        $marks = implode(',', array_fill(0, count($ids), '?'));
        $stmt = $this->pdo->prepare(
            "SELECT idAlerta, canal, estado, COUNT(*) AS n,
                    SUM(CASE WHEN estado = 'error' AND intentos >= ? THEN 1 ELSE 0 END) AS agotadas
               FROM notificacion WHERE idAlerta IN ($marks)
              GROUP BY idAlerta, canal, estado"
        );
        $stmt->execute(array_merge([$maxAttempts], $ids));
        $out = [];
        foreach ($stmt->fetchAll() as $r) {
            $a = (int) $r['idAlerta'];
            $c = $r['canal'];
            if (!isset($out[$a][$c])) {
                $out[$a][$c] = ['total' => 0, 'enviada' => 0, 'pendiente' => 0, 'error' => 0, 'omitida' => 0, 'agotada' => 0];
            }
            $key = $r['estado'] === 'enviando' ? 'pendiente' : $r['estado'];
            if (isset($out[$a][$c][$key])) {
                $out[$a][$c][$key] += (int) $r['n'];
            }
            $out[$a][$c]['total'] += (int) $r['n'];
            $out[$a][$c]['agotada'] += (int) $r['agotadas'];
        }
        return $out;
    }
}
