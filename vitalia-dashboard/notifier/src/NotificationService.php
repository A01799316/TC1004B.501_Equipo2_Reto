<?php
namespace Vitalia\Notifier;

use Vitalia\Notifier\Channels\Channel;
use Vitalia\Notifier\Message\AlertNotification;
use Vitalia\Notifier\Message\Formatter;
use Vitalia\Notifier\Source\AlertSource;
use Vitalia\Notifier\Store\NotificationStore;

/**
 * Servicio de notificaciones: toma las alertas nuevas y avisa a los cuidadores del adulto mayor por cada canal activo.
 *
 * Es el único lugar con la lógica; lo invocan tres "puertas de entrada" sin duplicar nada:
 *   · notifier/worker.php  → proceso independiente que revisa alertas (cron / Programador de tareas / bucle)
 *   · notifier/hook.php    → "justo después de insertar una alerta" (nunca lanza excepciones)
 *   · modo demostración    → worker.php --demo (sin MySQL ni correo real)
 *
 * Garantías:
 *   · Un solo aviso por (alerta, cuidador, canal): la clave única del almacén lo impide, aunque corran dos procesos.
 *   · Reintentos limitados con espera creciente; los errores quedan en el registro y en notificacion.ultimoError.
 *   · El fallo de un envío nunca detiene a los demás ni interrumpe la recepción de mediciones del ESP32:
 *     este código solo LEE alertas/mediciones; no escribe en las tablas del circuito.
 *   · El estado de ENVÍO (notificacion.estado) es independiente del estado de REVISIÓN (alerta.estado).
 */
final class NotificationService
{
    private $source;
    private $store;
    /** @var Channel[] */
    private $channels;
    private $cfg;
    private $log;
    private $dryRun;

    /** @param Channel[] $channels */
    public function __construct(AlertSource $source, NotificationStore $store, array $channels, array $cfg, Logger $log, bool $dryRun)
    {
        $this->source = $source;
        $this->store = $store;
        $this->channels = $channels;
        $this->cfg = $cfg;
        $this->log = $log;
        $this->dryRun = $dryRun;
    }

    /**
     * Procesa las alertas recientes (o solo $onlyAlertId).
     *
     * @return array{stats:array<string,int>, report:array[]}
     */
    public function run(?int $onlyAlertId = null): array
    {
        $a = $this->cfg['alerts'];
        $now = $this->source->now();
        $since = date('Y-m-d H:i:s', strtotime($now) - (int) $a['max_age_minutes'] * 60);
        $stats = ['alertas' => 0, 'revisadas' => 0, 'sin_cuidadores' => 0, 'enviadas' => 0, 'simuladas' => 0, 'omitidas' => 0,
                  'duplicadas' => 0, 'esperando' => 0, 'agotadas' => 0, 'errores' => 0];
        $report = [];

        foreach ($this->source->candidateAlerts($since, (int) $a['batch_size'], $onlyAlertId) as $alert) {
            $stats['alertas']++;
            $aid = (int) $alert['idAlerta'];

            if ($this->isSkippedState($alert['estado'] ?? null)) {
                $stats['revisadas']++;
                $report[] = [$aid, '—', '—', 'revisada', 'la alerta ya fue revisada: no se notifica'];
                continue;
            }
            $caregivers = $this->source->caregivers((int) $alert['idAdultoMayor']);
            if (!$caregivers) {
                $stats['sin_cuidadores']++;
                $this->log->warn('Alerta sin cuidadores relacionados', ['idAlerta' => $aid, 'idAdultoMayor' => $alert['idAdultoMayor']]);
                $report[] = [$aid, '—', '—', 'sin cuidadores', 'el adulto mayor no tiene cuidadores en la tabla cuida'];
                continue;
            }

            $measurement = null;
            $measurementLoaded = false;
            $getMeasurement = function () use (&$measurement, &$measurementLoaded, $alert, $a) {
                if (!$measurementLoaded) {
                    $measurementLoaded = true;
                    try {
                        $measurement = $this->source->measurementFor($alert, (int) $a['measurement_window_minutes'], array_map('strtolower', (array) $this->cfg['movement_fall_values']));
                    } catch (\Throwable $e) {
                        $this->log->warn('No se pudo consultar la medición asociada', ['idAlerta' => $alert['idAlerta'], 'error' => $e->getMessage()]);
                    }
                }
                return $measurement;
            };

            foreach ($this->channels as $channel) {
                foreach ($caregivers as $cg) {
                    $this->deliver($alert, $cg, $channel, $getMeasurement, $now, $stats, $report);
                }
            }
        }

        return ['stats' => $stats, 'report' => $report];
    }

    private function deliver(array $alert, array $cg, Channel $ch, callable $getMeasurement, string $now, array &$stats, array &$report): void
    {
        $aid = (int) $alert['idAlerta'];
        $cid = (int) $cg['idCuidador'];
        $canal = $ch->name();
        $who = Formatter::fullName($cg);
        $max = (int) $this->cfg['retry']['max_attempts'];

        $rec = $this->store->find($aid, $cid, $canal);

        if ($rec === null) {
            $dest = $ch->destinationFor($cg);
            if ($dest === null) {
                $reason = 'Sin destino válido para el canal ' . $canal;
                $this->store->create($aid, $cid, $canal, '—', NotificationStore::SKIPPED, $reason, $now);
                $stats['omitidas']++;
                $report[] = [$aid, $who, $canal, 'omitida', $reason];
                $this->log->info('Notificación omitida', ['idAlerta' => $aid, 'idCuidador' => $cid, 'canal' => $canal, 'motivo' => $reason]);
                return;
            }
            $problem = $ch->authorizationProblem($dest);
            if ($problem !== null) {
                $this->store->create($aid, $cid, $canal, $ch->maskDestination($dest), NotificationStore::SKIPPED, $problem, $now);
                $stats['omitidas']++;
                $report[] = [$aid, $who, $canal, 'omitida', $problem];
                $this->log->warn('Notificación omitida', ['idAlerta' => $aid, 'idCuidador' => $cid, 'canal' => $canal, 'motivo' => $problem]);
                return;
            }
            $rec = $this->store->create($aid, $cid, $canal, $ch->maskDestination($dest), NotificationStore::PENDING, null, $now);
            if ($rec === null) {                     // otro proceso la creó justo antes
                $stats['duplicadas']++;
                return;
            }
        }

        $state = $rec['estado'];
        if ($state === NotificationStore::SENT || $state === NotificationStore::SKIPPED) {
            $stats['duplicadas']++;
            $report[] = [$aid, $who, $canal, $state === NotificationStore::SENT ? 'ya enviada' : 'omitida antes', 'control de duplicados: no se vuelve a enviar'];
            return;
        }
        if ($state === NotificationStore::ERROR && (int) $rec['intentos'] >= $max) {
            $stats['agotadas']++;
            $report[] = [$aid, $who, $canal, 'agotada', 'se agotaron los ' . $max . ' intentos: ' . ($rec['ultimoError'] ?? '')];
            return;
        }
        if ($state === NotificationStore::ERROR && !empty($rec['proximoIntento']) && $rec['proximoIntento'] > $now) {
            $stats['esperando']++;
            $report[] = [$aid, $who, $canal, 'en espera', 'próximo intento: ' . $rec['proximoIntento']];
            return;
        }

        $staleBefore = date('Y-m-d H:i:s', strtotime($now) - (int) $this->cfg['retry']['stale_sending_minutes'] * 60);
        if (!$this->store->claim((int) $rec['idNotificacion'], $now, $max, $staleBefore)) {
            $stats['esperando']++;                   // otro proceso la tiene en curso
            $report[] = [$aid, $who, $canal, 'en curso', 'la está enviando otro proceso'];
            return;
        }

        $attempt = (int) $rec['intentos'] + 1;
        $dest = $ch->destinationFor($cg);
        if ($dest === null) {
            $this->store->markSkipped((int) $rec['idNotificacion'], 'Sin destino válido para el canal ' . $canal, $now);
            $stats['omitidas']++;
            return;
        }

        $result = $ch->send(AlertNotification::build($alert, $getMeasurement(), $cg, $this->cfg), $dest);

        if ($result['ok']) {
            $this->store->markSent((int) $rec['idNotificacion'], $now);
            $stats[$this->dryRun ? 'simuladas' : 'enviadas']++;
            $report[] = [$aid, $who, $canal, $this->dryRun ? 'simulada' : 'enviada', $result['note'] ?: ('intento ' . $attempt)];
            $this->log->info($this->dryRun ? 'Notificación SIMULADA (vista previa)' : 'Notificación enviada',
                ['idAlerta' => $aid, 'idCuidador' => $cid, 'canal' => $canal, 'intento' => $attempt]);
            return;
        }

        $final = $attempt >= $max;
        $backoff = (array) $this->cfg['retry']['backoff_minutes'];
        $wait = (int) ($backoff[min($attempt - 1, max(0, count($backoff) - 1))] ?? 5);
        $next = $final ? null : date('Y-m-d H:i:s', strtotime($now) + $wait * 60);
        $this->store->markError((int) $rec['idNotificacion'], (string) $result['error'], $next, $now);
        $stats['errores']++;
        $report[] = [$aid, $who, $canal, $final ? 'error (sin más intentos)' : 'error (reintentará)', (string) $result['error']];
        $this->log->error('Fallo de envío', ['idAlerta' => $aid, 'idCuidador' => $cid, 'canal' => $canal, 'intento' => $attempt . '/' . $max,
            'proximoIntento' => $next ?: 'ninguno', 'error' => $result['error']]);
    }

    private function isSkippedState($estado): bool
    {
        $e = strtolower(trim((string) $estado));
        foreach ((array) $this->cfg['alerts']['skip_states'] as $s) {
            if ($e !== '' && strtolower(trim((string) $s)) === $e) {
                return true;
            }
        }
        return false;
    }
}
