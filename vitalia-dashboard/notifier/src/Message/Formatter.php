<?php
namespace Vitalia\Notifier\Message;

/** Formato de fechas, números y direcciones para los mensajes (sin depender de la extensión intl). */
final class Formatter
{
    private static $months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

    /** "26 nov 2026, 16:08:48" a partir de las columnas `fecha` y `hora`. */
    public static function dateTime($fecha, $hora): string
    {
        $ts = strtotime(trim(substr((string) $fecha, 0, 10) . ' ' . substr((string) $hora, 0, 8)));
        if ($ts === false) {
            return trim($fecha . ' ' . $hora);
        }
        return (int) date('j', $ts) . ' ' . self::$months[(int) date('n', $ts) - 1] . ' ' . date('Y', $ts) . ', ' . date('H:i:s', $ts);
    }

    public static function number($value, int $decimals = 0): string
    {
        return number_format((float) $value, $decimals, '.', '');
    }

    /** "lau***@example.com": para el registro de envíos sin guardar la dirección completa. */
    public static function maskEmail(string $email): string
    {
        $at = strpos($email, '@');
        if ($at === false || $at < 1) {
            return '***';
        }
        return substr($email, 0, min(3, $at)) . '***' . substr($email, $at);
    }

    public static function fullName(array $p): string
    {
        return trim(($p['nombre'] ?? '') . ' ' . ($p['apellidos'] ?? ''));
    }
}
