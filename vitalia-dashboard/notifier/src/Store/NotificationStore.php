<?php
namespace Vitalia\Notifier\Store;

/**
 * Registro del ESTADO DE ENVÍO de cada notificación. Es independiente del estado de REVISIÓN de la alerta:
 *
 *   alerta.estado        → ¿alguien ya revisó la alerta?        (pendiente / revisada …)  lo maneja el equipo
 *   notificacion.estado  → ¿ya se avisó a este cuidador?        (pendiente / enviando / enviada / error / omitida)
 *
 * Una fila por (alerta, cuidador, canal). La clave única (idAlerta, idCuidador, canal) es el control de duplicados.
 */
interface NotificationStore
{
    public const PENDING = 'pendiente';
    public const SENDING = 'enviando';
    public const SENT    = 'enviada';
    public const ERROR   = 'error';
    public const SKIPPED = 'omitida';

    public function label(): string;

    /** Registro existente o null. */
    public function find(int $alertId, int $caregiverId, string $channel): ?array;

    /** Crea el registro. Devuelve null si YA existía (otro proceso lo creó antes). */
    public function create(int $alertId, int $caregiverId, string $channel, string $maskedDestination, string $state, ?string $reason, string $now): ?array;

    /** Reclama el envío de forma atómica (pendiente/error → enviando). false = otro proceso lo tiene o ya no procede. */
    public function claim(int $id, string $now, int $maxAttempts, string $staleBefore): bool;

    public function markSent(int $id, string $now): void;

    /** Registra el fallo; $nextAttempt = null cuando ya no habrá más reintentos. */
    public function markError(int $id, string $message, ?string $nextAttempt, string $now): void;

    public function markSkipped(int $id, string $reason, string $now): void;

    /**
     * Resumen por alerta: [idAlerta => [canal => ['total'=>n, 'enviada'=>n, 'pendiente'=>n, 'error'=>n, 'omitida'=>n, 'agotada'=>n]]]
     * ('enviando' se cuenta como pendiente; 'agotada' = errores que ya no se reintentarán).
     */
    public function summary(array $alertIds, int $maxAttempts): array;
}
