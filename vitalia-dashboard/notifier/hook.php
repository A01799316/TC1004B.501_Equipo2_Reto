<?php
/**
 * Vitalia · hook para notificar "justo después de registrar una alerta".
 *
 * Uso (opcional): al FINAL del script PHP que recibe los datos del ESP32 y que ya insertó la alerta:
 *
 *     require_once __DIR__ . '/../notifier/hook.php';      // ajusta la ruta a tu carpeta
 *     vitalia_notify_alert_safe($idAlerta);                // $idAlerta = id de la fila recién insertada en `alerta`
 *
 * Garantías para NO interrumpir la recepción de mediciones:
 *   · No lanza excepciones ni produce salida: cualquier fallo (SMTP caído, configuración incompleta…) se captura y se
 *     escribe en notifier/logs/.
 *   · El envío se difiere al terminar el script (register_shutdown_function). Con PHP-FPM/FastCGI la respuesta al
 *     ESP32 se entrega ANTES de enviar el correo. Con Apache + mod_php (XAMPP por defecto) el ESP32 espera lo que
 *     tarde el SMTP (limitado por smtp.timeout). Si ese margen es un problema, no uses el hook: deja corriendo
 *     `php notifier/worker.php --loop`, que detecta la alerta por su cuenta en pocos segundos.
 *   · Usar el hook y el worker a la vez es seguro: el control de duplicados evita enviar dos veces el mismo aviso.
 *
 * Devuelve true si el aviso quedó programado, false si no pudo programarse (nunca afecta al script que lo llama).
 */
require_once __DIR__ . '/autoload.php';

if (!function_exists('vitalia_notify_alert_safe')) {
    function vitalia_notify_alert_safe(int $idAlerta): bool
    {
        try {
            if ($idAlerta < 1) {
                return false;
            }
            ignore_user_abort(true);                    // aunque el ESP32 corte la conexión, el aviso se completa
            register_shutdown_function(function () use ($idAlerta) {
                try {
                    if (function_exists('fastcgi_finish_request')) {
                        fastcgi_finish_request();       // libera al cliente antes de enviar
                    }
                    @set_time_limit(60);
                    $app = \Vitalia\Notifier\App::build();
                    $app['service']->run($idAlerta);
                } catch (\Throwable $e) {
                    try {
                        \Vitalia\Notifier\App::logger()->error('hook: no se pudo notificar la alerta', ['idAlerta' => $idAlerta, 'error' => $e->getMessage()]);
                    } catch (\Throwable $ignored) {
                    }
                }
            });
            return true;
        } catch (\Throwable $e) {
            return false;
        }
    }
}
