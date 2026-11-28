<?php
namespace Vitalia\Notifier;

/**
 * Registro de eventos y errores de envío: notifier/logs/notifier-AAAA-MM-DD.log
 * Nunca se escriben contraseñas ni la configuración: solo mensajes y datos de contexto simples.
 */
final class Logger
{
    private $dir;
    private $echo;

    public function __construct(string $dir, bool $echo = false)
    {
        $this->dir = $dir;
        $this->echo = $echo;
    }

    public function info(string $message, array $context = []): void  { $this->write('INFO', $message, $context); }
    public function warn(string $message, array $context = []): void  { $this->write('WARN', $message, $context); }
    public function error(string $message, array $context = []): void { $this->write('ERROR', $message, $context); }

    private function write(string $level, string $message, array $context): void
    {
        $parts = [];
        foreach ($context as $k => $v) {
            if (is_scalar($v) || $v === null) {
                $parts[] = $k . '=' . (is_string($v) ? str_replace(["\r", "\n"], ' ', $v) : var_export($v, true));
            }
        }
        $line = date('Y-m-d H:i:s') . " [$level] " . $message . ($parts ? ' (' . implode(', ', $parts) . ')' : '');

        if ($this->echo) {
            fwrite($level === 'ERROR' ? STDERR : STDOUT, $line . PHP_EOL);
        }
        try {
            if (!is_dir($this->dir)) {
                @mkdir($this->dir, 0775, true);
            }
            @file_put_contents($this->dir . DIRECTORY_SEPARATOR . 'notifier-' . date('Y-m-d') . '.log', $line . PHP_EOL, FILE_APPEND | LOCK_EX);
        } catch (\Throwable $e) {
            // Un fallo al escribir el log NUNCA debe romper el servicio.
        }
    }
}
