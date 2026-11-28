<?php
/**
 * Vitalia · autocarga de las clases del servicio de notificaciones (espacio de nombres Vitalia\Notifier).
 * No tiene efectos secundarios: se puede incluir desde la API o desde la línea de comandos.
 */
spl_autoload_register(function ($class) {
    $prefix = 'Vitalia\\Notifier\\';
    if (strpos($class, $prefix) !== 0) {
        return;
    }
    $relative = str_replace('\\', DIRECTORY_SEPARATOR, substr($class, strlen($prefix)));
    $file = __DIR__ . DIRECTORY_SEPARATOR . 'src' . DIRECTORY_SEPARATOR . $relative . '.php';
    if (is_file($file)) {
        require $file;
    }
});
