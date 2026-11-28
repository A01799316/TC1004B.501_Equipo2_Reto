<?php
namespace Vitalia\Notifier\Store;

/**
 * Almacén de ENSAYO (modo vista previa): lee los registros reales (si existen) para saber qué ya se envió,
 * pero NO escribe nada. Así una vista previa nunca marca como "enviada" una notificación que no salió.
 */
final class DryRunStore implements NotificationStore
{
    private $real;
    private $nextId = -1;

    public function __construct(?NotificationStore $real)
    {
        $this->real = $real;
    }

    public function label(): string
    {
        return 'ensayo (solo lectura' . ($this->real ? ' de ' . $this->real->label() : '') . ')';
    }

    public function find(int $alertId, int $caregiverId, string $channel): ?array
    {
        return $this->real ? $this->real->find($alertId, $caregiverId, $channel) : null;
    }

    public function create(int $alertId, int $caregiverId, string $channel, string $maskedDestination, string $state, ?string $reason, string $now): ?array
    {
        return ['idNotificacion' => $this->nextId--, 'idAlerta' => $alertId, 'idCuidador' => $caregiverId, 'canal' => $channel,
                'destino' => $maskedDestination, 'estado' => $state, 'intentos' => 0, 'ultimoError' => $reason, 'proximoIntento' => null];
    }

    public function claim(int $id, string $now, int $maxAttempts, string $staleBefore): bool { return true; }
    public function markSent(int $id, string $now): void {}
    public function markError(int $id, string $message, ?string $nextAttempt, string $now): void {}
    public function markSkipped(int $id, string $reason, string $now): void {}

    public function summary(array $alertIds, int $maxAttempts): array
    {
        return $this->real ? $this->real->summary($alertIds, $maxAttempts) : [];
    }
}
