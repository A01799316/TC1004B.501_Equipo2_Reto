<?php
namespace Vitalia\Notifier;

/**
 * Configuración del servicio de notificaciones.
 * Valores por defecto + lo que haya en notifier/config.php (archivo local, fuera de Git).
 */
final class Config
{
    /** Valores por defecto: son SEGUROS (modo vista previa, sin envío real). */
    public static function defaults(): array
    {
        return [
            'mode'                  => 'dry-run',            // 'dry-run' = vista previa, NO envía · 'smtp' = envío real
            'channels'              => ['correo'],           // futuros: 'whatsapp'
            'timezone'              => 'America/Mexico_City',
            'dashboard_url'         => null,
            'state_store'           => 'sqlite',             // 'sqlite' (archivo local) | 'mysql' (tabla notificacion)
            'loop_interval_seconds' => 15,
            'alerts' => [
                'max_age_minutes'            => 120,         // solo se notifican alertas de las últimas N minutos
                'skip_states'                => ['revisada'], // alertas ya revisadas no se notifican
                'batch_size'                 => 50,
                'measurement_window_minutes' => 15,          // busca la medición hasta N min antes de la alerta
            ],
            'retry' => [
                'max_attempts'          => 3,
                'backoff_minutes'       => [1, 5, 15],       // espera antes del reintento 2, 3…
                'stale_sending_minutes' => 10,               // un envío "en curso" más viejo que esto se reintenta
            ],
            'smtp' => [
                'host' => '', 'port' => 587, 'encryption' => 'tls',   // 'tls' (STARTTLS) | 'ssl' (SMTPS) | '' (sin cifrado, solo pruebas locales)
                'username' => '', 'password' => '', 'timeout' => 15,
                'from_email' => '', 'from_name' => 'Vitalia', 'reply_to' => null,
            ],
            'recipients' => [
                'test_recipient'       => null,
                'allowed_emails'       => [],
                'allowed_domains'      => [],
                'allow_all_caregivers' => false,
            ],
            // Valores de medicionmovimiento.movimiento que significan "posible caída" (igual que movement.fallValues en js/config.js).
            'movement_fall_values'  => ['posible_caida', 'caida', 'caída', 'caida_detectada', 'fall'],
            'labels' => [
                'sensors'  => [
                    'ritmocardiaco' => 'Frecuencia cardíaca y SpO₂',
                    'temperatura'   => 'Temperatura',
                    'movimiento'    => 'Movimiento',
                ],
                'movement' => [
                    'reposo' => 'En reposo', 'caminando' => 'Caminando', 'actividad' => 'Actividad', 'posible_caida' => 'Posible caída',
                ],
            ],
            'simulate' => [
                'allowed_databases' => ['vitalia_test'],
                'pending_value'     => 'pendiente',
            ],
        ];
    }

    public static function path(): string
    {
        return dirname(__DIR__) . DIRECTORY_SEPARATOR . 'config.php';
    }

    public static function exists(): bool
    {
        return is_file(self::path());
    }

    /** Carga defaults + notifier/config.php. Si el archivo no existe se usan solo los defaults (modo vista previa). */
    public static function load(): array
    {
        $cfg = self::defaults();
        if (self::exists()) {
            $user = require self::path();
            if (!is_array($user)) {
                throw new \RuntimeException('notifier/config.php debe devolver un arreglo (ver config.example.php).');
            }
            $cfg = self::merge($cfg, $user);
        }
        if (!in_array($cfg['mode'], ['dry-run', 'smtp'], true)) {
            throw new \RuntimeException("mode debe ser 'dry-run' o 'smtp' (valor actual: " . var_export($cfg['mode'], true) . ').');
        }
        return $cfg;
    }

    /** Mezcla recursiva: los arreglos asociativos se combinan; las LISTAS se reemplazan completas. */
    public static function merge(array $base, array $override): array
    {
        foreach ($override as $key => $value) {
            if (is_array($value) && isset($base[$key]) && is_array($base[$key]) && self::isAssoc($value) && self::isAssoc($base[$key])) {
                $base[$key] = self::merge($base[$key], $value);
            } else {
                $base[$key] = $value;
            }
        }
        return $base;
    }

    private static function isAssoc(array $a): bool
    {
        return $a !== [] && array_keys($a) !== range(0, count($a) - 1);
    }
}
