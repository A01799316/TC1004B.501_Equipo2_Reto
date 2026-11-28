<?php
namespace Vitalia\Notifier\Source;

/**
 * Fuente de DEMOSTRACIÓN: lee dashboard/data/mock-data.json (datos ficticios con las mismas tablas de MySQL).
 * Permite probar el servicio completo sin base de datos ni circuito conectado.
 * "Ahora" es la fecha de referencia del JSON, para que las alertas de ejemplo cuenten como recientes.
 */
final class FixtureAlertSource implements AlertSource
{
    private $data;
    private $now;

    public function __construct(string $jsonPath)
    {
        if (!is_file($jsonPath)) {
            throw new \RuntimeException("No se encontró el archivo de demostración: $jsonPath");
        }
        $data = json_decode((string) file_get_contents($jsonPath), true);
        if (!is_array($data) || empty($data['alerta'])) {
            throw new \RuntimeException('El JSON de demostración no tiene el formato esperado.');
        }
        $this->data = $data;
        $this->now = (string) ($data['_meta']['referencia'] ?? date('Y-m-d H:i:s'));
    }

    public function label(): string
    {
        return 'demostración (mock-data.json, sin MySQL)';
    }

    public function now(): string
    {
        return $this->now;
    }

    public function candidateAlerts(string $sinceStamp, int $limit, ?int $onlyAlertId): array
    {
        $rows = [];
        foreach ($this->data['alerta'] as $a) {
            if ($onlyAlertId !== null ? (int) $a['idAlerta'] !== $onlyAlertId : ($a['fecha'] . ' ' . $a['hora']) < $sinceStamp) {
                continue;
            }
            $dev = $this->first($this->data['dispositivo'], 'idDispositivo', $a['idDispositivo']);
            $pat = $dev ? $this->first($this->data['adultomayor'], 'idAdultoMayor', $dev['idAdultoMayor']) : null;
            if (!$dev || !$pat) {
                continue;
            }
            $rows[] = $a + ['idAdultoMayor' => (int) $pat['idAdultoMayor'], 'nombre' => $pat['nombre'], 'apellidos' => $pat['apellidos']];
        }
        usort($rows, function ($x, $y) { return strcmp($x['fecha'] . $x['hora'], $y['fecha'] . $y['hora']) ?: $x['idAlerta'] - $y['idAlerta']; });
        return array_slice($rows, 0, max(1, $limit));
    }

    public function caregivers(int $patientId): array
    {
        $out = [];
        foreach ($this->data['cuida'] as $rel) {
            if ((int) $rel['idAdultoMayor'] !== $patientId) {
                continue;
            }
            $c = $this->first($this->data['cuidador'], 'idCuidador', $rel['idCuidador']);
            if ($c) {
                $out[] = $c + ['parentesco' => $rel['parentesco']];
            }
        }
        return $out;
    }

    public function measurementFor(array $alert, int $windowMinutes, array $preferMovementValues = []): ?array
    {
        $tables = ['ritmocardiaco' => ['medicionritmocardiaco', 'ritmocardiaco', 'idRitmoCardiaco'],
                   'temperatura'   => ['mediciontemperatura', 'temperatura', 'idTemperatura'],
                   'movimiento'    => ['medicionmovimiento', 'movimiento', 'idMovimiento']];
        if (!isset($tables[$alert['sensor']])) {
            return null;
        }
        list($measure, $sensorTable, $idCol) = $tables[$alert['sensor']];
        $ids = [];
        foreach ($this->data[$sensorTable] as $s) {
            if ((int) $s['idDispositivo'] === (int) $alert['idDispositivo']) {
                $ids[] = $s[$idCol];
            }
        }
        $at = strtotime($alert['fecha'] . ' ' . $alert['hora']);
        $best = null;
        $bestPreferred = null;
        foreach ($this->data[$measure] as $m) {
            $t = strtotime($m['fecha'] . ' ' . $m['hora']);
            if (!in_array($m[$idCol], $ids, true) || $t > $at || $t < $at - $windowMinutes * 60) {
                continue;
            }
            if ($best === null || $t > $best[0]) {
                $best = [$t, $m];
            }
            if ($alert['sensor'] === 'movimiento' && in_array(strtolower((string) $m['movimiento']), $preferMovementValues, true)
                && ($bestPreferred === null || $t > $bestPreferred[0])) {
                $bestPreferred = [$t, $m];
            }
        }
        $pick = $bestPreferred ?: $best;
        return $pick ? $pick[1] : null;
    }

    private function first(array $rows, string $key, $value): ?array
    {
        foreach ($rows as $r) {
            if ((string) $r[$key] === (string) $value) {
                return $r;
            }
        }
        return null;
    }
}
