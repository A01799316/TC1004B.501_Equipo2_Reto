<?php
namespace Vitalia\Notifier\Channels;

use PHPMailer\PHPMailer\Exception as MailException;
use PHPMailer\PHPMailer\PHPMailer;
use Vitalia\Notifier\Message\AlertNotification;
use Vitalia\Notifier\Message\Formatter;

/**
 * Canal de correo electrónico con PHPMailer + SMTP.
 *
 *  · Modo vista previa ($dryRun): arma el mensaje completo (cabeceras MIME incluidas) y lo guarda en notifier/outbox/
 *    como .eml y .html. NO abre ninguna conexión SMTP, así que nunca sale un correo.
 *  · Modo real: envía por SMTP con las credenciales de notifier/config.php.
 *
 * Seguridad: las credenciales solo se leen aquí (servidor); no existen en ningún archivo del dashboard.
 */
final class EmailChannel implements Channel
{
    private $cfg;
    private $dryRun;
    private $outboxDir;
    private $templatesDir;
    private $vendorDir;

    public function __construct(array $cfg, bool $dryRun, string $outboxDir)
    {
        $this->cfg = $cfg;
        $this->dryRun = $dryRun;
        $this->outboxDir = $outboxDir;
        $root = dirname(__DIR__, 2);
        $this->templatesDir = $root . DIRECTORY_SEPARATOR . 'templates';
        $this->vendorDir = $root . DIRECTORY_SEPARATOR . 'vendor' . DIRECTORY_SEPARATOR . 'phpmailer';

        foreach (['Exception', 'PHPMailer', 'SMTP'] as $file) {
            require_once $this->vendorDir . DIRECTORY_SEPARATOR . 'src' . DIRECTORY_SEPARATOR . $file . '.php';
        }
    }

    public function name(): string { return 'correo'; }
    public function isImplemented(): bool { return true; }

    public function destinationFor(array $caregiver): ?string
    {
        $email = trim((string) ($caregiver['correo'] ?? ''));
        return $email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : null;
    }

    public function maskDestination(string $destination): string
    {
        return Formatter::maskEmail($destination);
    }

    /** Destinatarios autorizados: lista de correos y/o dominios; o un único correo de prueba que recibe todo. */
    public function authorizationProblem(string $destination): ?string
    {
        if ($this->dryRun || $this->testRecipient() !== null) {
            return null;
        }
        $r = $this->cfg['recipients'];
        $email = strtolower($destination);
        $domain = substr(strrchr($email, '@') ?: '', 1);
        foreach ((array) $r['allowed_emails'] as $allowed) {
            if (strtolower(trim((string) $allowed)) === $email) {
                return null;
            }
        }
        foreach ((array) $r['allowed_domains'] as $d) {
            if ($domain !== '' && strtolower(ltrim(trim((string) $d), '@')) === $domain) {
                return null;
            }
        }
        if (!empty($r['allow_all_caregivers'])) {
            return null;
        }
        return 'destinatario no autorizado (no está en recipients.allowed_emails / allowed_domains)';
    }

    /** Verifica que el envío REAL esté bien configurado; lanza una excepción con instrucciones si no. */
    public function assertReadyToSend(): void
    {
        if ($this->dryRun) {
            return;
        }
        $s = $this->cfg['smtp'];
        $r = $this->cfg['recipients'];
        if (trim((string) $s['host']) === '') {
            throw new \RuntimeException("Falta smtp.host en notifier/config.php (necesario con mode = 'smtp').");
        }
        if (!filter_var((string) $s['from_email'], FILTER_VALIDATE_EMAIL)) {
            throw new \RuntimeException('smtp.from_email debe ser un correo válido (remitente de los avisos).');
        }
        if ($s['username'] !== '' && (string) $s['password'] === '') {
            throw new \RuntimeException('smtp.username está definido pero smtp.password está vacío.');
        }
        if (!in_array($s['encryption'], ['tls', 'ssl', ''], true)) {
            throw new \RuntimeException("smtp.encryption debe ser 'tls', 'ssl' o '' (sin cifrado, solo pruebas locales).");
        }
        $test = $this->testRecipient();
        if ($r['test_recipient'] !== null && $r['test_recipient'] !== '' && $test === null) {
            throw new \RuntimeException('recipients.test_recipient no es un correo válido.');
        }
        $hasPolicy = $test !== null || !empty($r['allowed_emails']) || !empty($r['allowed_domains']) || !empty($r['allow_all_caregivers']);
        if (!$hasPolicy) {
            throw new \RuntimeException(
                "Por seguridad, el envío real exige definir a quién se puede escribir: recipients.test_recipient (todo se redirige a tu correo de prueba), "
                . "recipients.allowed_emails / allowed_domains, o recipients.allow_all_caregivers = true."
            );
        }
    }

    private function testRecipient(): ?string
    {
        $t = trim((string) ($this->cfg['recipients']['test_recipient'] ?? ''));
        return $t !== '' && filter_var($t, FILTER_VALIDATE_EMAIL) ? $t : null;
    }

    public function send(AlertNotification $notification, string $destination): array
    {
        $mail = null;
        try {
            $n = $notification;
            $test = $this->testRecipient();
            if ($test !== null) {
                $n = clone $notification;
                $n->isTest = true;
                $n->testNote = 'Redirigido a tu correo de prueba. En un envío real lo recibiría '
                    . ($n->caregiverName !== '' ? $n->caregiverName : 'el cuidador')
                    . ($n->relationship !== '' ? ' (' . $n->relationship . ')' : '') . '.';
            }
            $to = $test !== null ? $test : $destination;
            $mail = $this->buildMail($n, $to, $test !== null);

            if ($this->dryRun) {
                $mail->preSend();                                   // arma el MIME completo sin conectarse a ningún servidor
                $base = date('Ymd-His') . '_alerta-' . $n->alertId . '_' . substr(md5($destination), 0, 6);
                if (!is_dir($this->outboxDir)) {
                    @mkdir($this->outboxDir, 0775, true);
                }
                file_put_contents($this->outboxDir . DIRECTORY_SEPARATOR . $base . '.eml', $mail->getSentMIMEMessage());
                file_put_contents($this->outboxDir . DIRECTORY_SEPARATOR . $base . '.html', $mail->Body);
                return ['ok' => true, 'error' => null, 'note' => 'vista previa en notifier/outbox/' . $base . '.html'];
            }

            $mail->send();
            return ['ok' => true, 'error' => null, 'note' => null];
        } catch (MailException $e) {
            // Se agrega la última respuesta del servidor SMTP (p. ej. "451 4.3.0 ..."): ayuda a diagnosticar. No contiene credenciales.
            $reply = '';
            if ($mail instanceof PHPMailer && $mail->getSMTPInstance()) {
                $reply = trim((string) $mail->getSMTPInstance()->getLastReply());
            }
            return ['ok' => false, 'error' => $e->getMessage() . ($reply !== '' ? ' · Respuesta del servidor: ' . $reply : ''), 'note' => null];
        } catch (\Throwable $e) {
            return ['ok' => false, 'error' => get_class($e) . ': ' . $e->getMessage(), 'note' => null];
        }
    }

    private function buildMail(AlertNotification $n, string $to, bool $isTestRedirect): PHPMailer
    {
        $s = $this->cfg['smtp'];
        $mail = new PHPMailer(true);
        PHPMailer::setLanguage('es', $this->vendorDir . DIRECTORY_SEPARATOR . 'language' . DIRECTORY_SEPARATOR);
        $mail->CharSet = 'UTF-8';

        $from = filter_var((string) $s['from_email'], FILTER_VALIDATE_EMAIL) ? (string) $s['from_email'] : 'no-reply@vitalia.local';
        $mail->setFrom($from, (string) ($s['from_name'] ?: 'Vitalia'));
        if (!empty($s['reply_to']) && filter_var($s['reply_to'], FILTER_VALIDATE_EMAIL)) {
            $mail->addReplyTo((string) $s['reply_to']);
        }
        // Un correo POR cuidador: nadie ve las direcciones de los demás.
        $mail->addAddress($to, $isTestRedirect ? 'Destinatario de prueba' : $n->caregiverName);

        $mail->Subject = $n->subject();
        $mail->isHTML(true);
        $mail->Body = $this->render('alert-email.html.php', $n);
        $mail->AltBody = $this->render('alert-email.txt.php', $n);

        if (!$this->dryRun) {
            $mail->isSMTP();
            $mail->Host = (string) $s['host'];
            $mail->Port = (int) $s['port'];
            $mail->Timeout = max(3, (int) $s['timeout']);
            $mail->SMTPAuth = $s['username'] !== '';
            if ($mail->SMTPAuth) {
                $mail->Username = (string) $s['username'];
                $mail->Password = (string) $s['password'];
            }
            if ($s['encryption'] === 'tls') {
                $mail->SMTPSecure = PHPMailer::ENCRYPTION_STARTTLS;
            } elseif ($s['encryption'] === 'ssl') {
                $mail->SMTPSecure = PHPMailer::ENCRYPTION_SMTPS;
            } else {
                $mail->SMTPSecure = '';
                $mail->SMTPAutoTLS = false;
            }
        }
        return $mail;
    }

    private function render(string $template, AlertNotification $n): string
    {
        $h = function ($v) { return htmlspecialchars((string) $v, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); };
        ob_start();
        try {
            include $this->templatesDir . DIRECTORY_SEPARATOR . $template;
            return (string) ob_get_clean();
        } catch (\Throwable $e) {
            ob_end_clean();
            throw $e;
        }
    }
}
