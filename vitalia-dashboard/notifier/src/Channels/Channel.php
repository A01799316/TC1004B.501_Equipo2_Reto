<?php
namespace Vitalia\Notifier\Channels;

use Vitalia\Notifier\Message\AlertNotification;

/**
 * Un canal de notificación (correo, WhatsApp…). NotificationService solo conoce esta interfaz:
 * para agregar un canal nuevo basta con implementarla y registrarla en App::buildChannels().
 * El contenido llega ya armado en AlertNotification; cada canal decide cómo presentarlo.
 */
interface Channel
{
    /** Identificador guardado en notificacion.canal: 'correo', 'whatsapp'… */
    public function name(): string;

    /** false mientras el canal sea solo un esqueleto (el servicio lo omite y lo avisa en el registro). */
    public function isImplemented(): bool;

    /** Dirección/número de este canal para un cuidador, o null si no tiene uno válido. */
    public function destinationFor(array $caregiver): ?string;

    /** Versión enmascarada del destino para guardar en el registro de envíos (sin la dirección completa). */
    public function maskDestination(string $destination): string;

    /** null si se puede enviar a ese destino; si no, el motivo en texto (p. ej. "no está en la lista de autorizados"). */
    public function authorizationProblem(string $destination): ?string;

    /**
     * Envía (o, en modo vista previa, simula) el aviso. No lanza excepciones por fallos de envío.
     *
     * @return array{ok:bool, error:?string, note:?string}
     */
    public function send(AlertNotification $notification, string $destination): array;
}
