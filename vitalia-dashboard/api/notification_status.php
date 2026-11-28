<?php
/**
 * Vitalia · estado de ENVÍO de las notificaciones por alerta (solo lectura).
 *
 * No confundir con alerta.estado, que dice si la alerta fue REVISADA. Aquí se informa si el aviso a los cuidadores
 * salió o no (lo registra notifier/, el servicio de notificaciones). Se incluye desde alerts.php.
 *
 * Devuelve null cuando el servicio de notificaciones no está configurado (no existe notifier/config.php) o su
 * almacén no está disponible: el dashboard entonces simplemente no muestra el estado de envío.
 */

/**
 * @param int[] $alertIds
 * @return array<int, array[]>|null  [idAlerta => [ {canal, total, enviada, pendiente, error, omitida, agotada} ]]
 */
function vitalia_notification_summary(array $alertIds): ?array
{
    $notifierDir = dirname(__DIR__) . DIRECTORY_SEPARATOR . 'notifier';
    if (!$alertIds || !is_file($notifierDir . DIRECTORY_SEPARATOR . 'config.php')) {
        return null;
    }
    try {
        require_once $notifierDir . DIRECTORY_SEPARATOR . 'autoload.php';
        $cfg = \Vitalia\Notifier\Config::load();
        if (($cfg['state_store'] ?? 'sqlite') === 'mysql') {
            $store = \Vitalia\Notifier\Store\PdoStore::mysql(vitalia_db());
        } else {
            $store = \Vitalia\Notifier\Store\PdoStore::sqliteIfExists($notifierDir . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'notifier.sqlite');
        }
        $raw = $store ? $store->summary($alertIds, (int) $cfg['retry']['max_attempts']) : [];   // sin archivo = el worker aún no ha enviado nada
    } catch (\Throwable $e) {
        return null;
    }

    $out = [];
    foreach ($alertIds as $id) {
        $list = [];
        foreach ($raw[$id] ?? [] as $canal => $counts) {
            $list[] = ['canal' => $canal] + $counts;
        }
        $out[$id] = $list;
    }
    return $out;
}
