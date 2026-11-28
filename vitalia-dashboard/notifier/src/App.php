<?php
namespace Vitalia\Notifier;

use Vitalia\Notifier\Channels\Channel;
use Vitalia\Notifier\Channels\EmailChannel;
use Vitalia\Notifier\Channels\WhatsAppChannel;
use Vitalia\Notifier\Source\FixtureAlertSource;
use Vitalia\Notifier\Source\MysqlAlertSource;
use Vitalia\Notifier\Store\DryRunStore;
use Vitalia\Notifier\Store\NotificationStore;
use Vitalia\Notifier\Store\PdoStore;

/**
 * Arma el servicio según el modo. Es el único lugar que "cablea" las piezas:
 *
 *   modo demostración  → fuente = mock-data.json · almacén = memoria · SIEMPRE vista previa (no envía)
 *   mode = 'dry-run'   → fuente = MySQL · almacén = solo lectura · vista previa (no envía)
 *   mode = 'smtp'      → fuente = MySQL · almacén = SQLite local o tabla notificacion · envío real por SMTP
 */
final class App
{
    public static function root(): string
    {
        return dirname(__DIR__);
    }

    public static function logger(bool $echo = false): Logger
    {
        return new Logger(self::root() . DIRECTORY_SEPARATOR . 'logs', $echo);
    }

    /** Almacén persistente configurado (SQLite local o tabla MySQL). */
    public static function openStore(array $cfg, ?\PDO $mysql): NotificationStore
    {
        if (($cfg['state_store'] ?? 'sqlite') === 'mysql') {
            if (!$mysql) {
                throw new \RuntimeException("state_store = 'mysql' necesita la conexión a MySQL.");
            }
            return PdoStore::mysql($mysql);
        }
        return PdoStore::sqlite(self::root() . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'notifier.sqlite');
    }

    /**
     * @param array{demo?:bool, dryRun?:bool, verbose?:bool} $options
     * @return array{service:NotificationService, cfg:array, dryRun:bool, source:string, store:string, channels:string[], logger:Logger}
     */
    public static function build(array $options = []): array
    {
        $demo = !empty($options['demo']);
        $cfg = Config::load();
        date_default_timezone_set((string) $cfg['timezone']);
        $log = self::logger(!empty($options['verbose']));

        // Vista previa si: demostración, se pidió --dry-run, o la configuración está en 'dry-run'.
        $dryRun = $demo || !empty($options['dryRun']) || $cfg['mode'] !== 'smtp';

        $mysql = null;
        if ($demo) {
            $cfg['alerts']['max_age_minutes'] = 7 * 24 * 60;      // las alertas de ejemplo son de varias horas atrás
            $source = new FixtureAlertSource(dirname(__DIR__, 2) . '/dashboard/data/mock-data.json');
            $store = PdoStore::memory();
        } else {
            list($mysql, $dbName) = Db::connect();
            $source = new MysqlAlertSource($mysql, $dbName);
            if ($dryRun) {
                // Vista previa: el almacén solo se LEE (para saber qué ya se envió); nunca se crea ni se escribe en él.
                try {
                    $real = ($cfg['state_store'] ?? 'sqlite') === 'mysql'
                        ? PdoStore::mysql($mysql)
                        : PdoStore::sqliteIfExists(self::root() . DIRECTORY_SEPARATOR . 'storage' . DIRECTORY_SEPARATOR . 'notifier.sqlite');
                } catch (\Throwable $e) {
                    $real = null;                                     // en vista previa no es grave que el almacén no exista
                }
                $store = new DryRunStore($real);
            } else {
                $store = self::openStore($cfg, $mysql);
            }
        }

        $channels = self::buildChannels($cfg, $dryRun, $log);
        foreach ($channels as $ch) {
            if ($ch instanceof EmailChannel) {
                $ch->assertReadyToSend();                              // en envío real exige SMTP y destinatarios autorizados
            }
        }

        return [
            'service'  => new NotificationService($source, $store, $channels, $cfg, $log, $dryRun),
            'cfg'      => $cfg,
            'dryRun'   => $dryRun,
            'source'   => $source->label(),
            'store'    => $store->label(),
            'channels' => array_map(function (Channel $c) { return $c->name(); }, $channels),
            'logger'   => $log,
        ];
    }

    /** @return Channel[] */
    public static function buildChannels(array $cfg, bool $dryRun, Logger $log): array
    {
        $out = [];
        foreach ((array) $cfg['channels'] as $name) {
            if ($name === 'correo') {
                $out[] = new EmailChannel($cfg, $dryRun, self::root() . DIRECTORY_SEPARATOR . 'outbox');
            } elseif ($name === 'whatsapp') {
                $wa = new WhatsAppChannel();
                if (!$wa->isImplemented()) {
                    $log->warn("El canal 'whatsapp' todavía no está implementado: se omite.");
                    continue;
                }
                $out[] = $wa;
            } else {
                $log->warn("Canal desconocido en notifier/config.php: '$name'");
            }
        }
        if (!$out) {
            throw new \RuntimeException("No hay ningún canal activo: revisa 'channels' en notifier/config.php.");
        }
        return $out;
    }
}
