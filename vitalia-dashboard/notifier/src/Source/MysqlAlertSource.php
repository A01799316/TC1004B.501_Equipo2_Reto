<?php
namespace Vitalia\Notifier\Source;

/**
 * Lee de la base de datos `vitalia`. SOLO hace SELECT.
 * Relaciones: alerta → dispositivo → adultomayor · adultomayor → cuida → cuidador · alerta.sensor → tabla de mediciones.
 * Los nombres de las tablas de sensores salen de api/schema.php (un solo lugar donde se confirma el esquema).
 */
final class MysqlAlertSource implements AlertSource
{
    private $pdo;
    private $dbName;
    private $schema;

    public function __construct(\PDO $pdo, string $dbName)
    {
        $this->pdo = $pdo;
        $this->dbName = $dbName;
        $this->schema = require dirname(__DIR__, 3) . DIRECTORY_SEPARATOR . 'api' . DIRECTORY_SEPARATOR . 'schema.php';
        foreach ($this->schema as $sensor => $def) {
            foreach (array_merge([$def['sensorTable'], $def['idColumn'], $def['deviceColumn'], $def['measureTable']], $def['columns']) as $name) {
                if (!preg_match('/^[A-Za-z0-9_]+$/', (string) $name)) {
                    throw new \RuntimeException("Identificador no permitido en api/schema.php ($sensor).");
                }
            }
        }
    }

    public function label(): string
    {
        return 'MySQL ' . $this->dbName;
    }

    public function now(): string
    {
        return (string) $this->pdo->query("SELECT DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i:%s')")->fetchColumn();
    }

    public function candidateAlerts(string $sinceStamp, int $limit, ?int $onlyAlertId): array
    {
        $sql = 'SELECT a.idAlerta, a.idDispositivo, a.sensor, a.fecha, a.hora, a.tipoAlerta, a.descripcion, a.estado,
                       d.idAdultoMayor, am.nombre, am.apellidos
                  FROM alerta a
                  JOIN dispositivo d  ON d.idDispositivo = a.idDispositivo
                  JOIN adultomayor am ON am.idAdultoMayor = d.idAdultoMayor
                 WHERE ' . ($onlyAlertId !== null ? 'a.idAlerta = ?' : 'TIMESTAMP(a.fecha, a.hora) >= ?') . '
                 ORDER BY a.fecha, a.hora, a.idAlerta
                 LIMIT ' . max(1, (int) $limit);
        $stmt = $this->pdo->prepare($sql);
        $stmt->execute([$onlyAlertId !== null ? $onlyAlertId : $sinceStamp]);
        return $stmt->fetchAll();
    }

    public function caregivers(int $patientId): array
    {
        $stmt = $this->pdo->prepare(
            'SELECT c.idCuidador, c.nombre, c.apellidos, c.telefono, c.correo, cu.parentesco
               FROM cuida cu
               JOIN cuidador c ON c.idCuidador = cu.idCuidador
              WHERE cu.idAdultoMayor = ?
              ORDER BY c.idCuidador'
        );
        $stmt->execute([$patientId]);
        return $stmt->fetchAll();
    }

    public function measurementFor(array $alert, int $windowMinutes, array $preferMovementValues = []): ?array
    {
        $def = $this->schema[$alert['sensor']] ?? null;
        $at = strtotime($alert['fecha'] . ' ' . $alert['hora']);
        if (!$def || $at === false) {
            return null;
        }
        $cols = implode(', ', array_map(function ($c) { return "m.$c"; }, $def['columns']));
        $base = "SELECT $cols
                   FROM {$def['measureTable']} m
                   JOIN {$def['sensorTable']} s ON s.{$def['idColumn']} = m.{$def['idColumn']}
                  WHERE s.{$def['deviceColumn']} = ?
                    AND TIMESTAMP(m.fecha, m.hora) <= ? AND TIMESTAMP(m.fecha, m.hora) >= ?";
        $params = [(int) $alert['idDispositivo'], date('Y-m-d H:i:s', $at), date('Y-m-d H:i:s', $at - $windowMinutes * 60)];
        $order = ' ORDER BY m.fecha DESC, m.hora DESC LIMIT 1';

        if ($alert['sensor'] === 'movimiento' && $preferMovementValues) {
            $marks = implode(',', array_fill(0, count($preferMovementValues), '?'));
            $stmt = $this->pdo->prepare($base . " AND LOWER(m.movimiento) IN ($marks)" . $order);
            $stmt->execute(array_merge($params, array_values($preferMovementValues)));
            $row = $stmt->fetch();
            if ($row) {
                return $row;
            }
        }
        $stmt = $this->pdo->prepare($base . $order);
        $stmt->execute($params);
        $row = $stmt->fetch();
        return $row ?: null;
    }
}
