<?php
namespace Vitalia\Notifier\Channels;

use Vitalia\Notifier\Message\AlertNotification;

/**
 * ESQUELETO del canal de WhatsApp — NO está implementado todavía (isImplemented() = false).
 *
 * Existe para dejar claro dónde se conecta y que el resto del sistema no cambia. Para activarlo:
 *
 *  1. Elegir proveedor:
 *       · Twilio API for WhatsApp        → POST https://api.twilio.com/2010-04-01/Accounts/{SID}/Messages.json
 *       · WhatsApp Business Cloud API    → POST https://graph.facebook.com/{version}/{phone-number-id}/messages
 *     Ambos exigen plantillas de mensaje aprobadas para avisos iniciados por la empresa y el consentimiento del cuidador.
 *  2. Implementar aquí: destinationFor() (cuidador.telefono → formato internacional E.164), authorizationProblem()
 *     (lista de números autorizados), maskDestination() y send() (llamada HTTPS con cURL o streams; credenciales
 *     en notifier/config.php → 'whatsapp', nunca en el dashboard). Reutiliza AlertNotification para armar un texto corto.
 *  3. Poner isImplemented() en true, agregar 'whatsapp' a 'channels' en notifier/config.php y registrar esta clase
 *     en App::buildChannels().
 *  4. notificacion.canal ya admite 'whatsapp' y la clave única (idAlerta, idCuidador, canal) permite enviar por los
 *     dos canales sin duplicados. Reintentos, registro de errores y estado de envío funcionan igual.
 */
final class WhatsAppChannel implements Channel
{
    public function name(): string { return 'whatsapp'; }
    public function isImplemented(): bool { return false; }
    public function destinationFor(array $caregiver): ?string { return null; }
    public function maskDestination(string $destination): string { return '***'; }
    public function authorizationProblem(string $destination): ?string { return 'canal no implementado'; }

    public function send(AlertNotification $notification, string $destination): array
    {
        return ['ok' => false, 'error' => 'El canal de WhatsApp todavía no está implementado.', 'note' => null];
    }
}
