<?php
namespace Vitalia\Notifier;

/**
 * Conexión PDO a la base de datos de Vitalia. Reutiliza las credenciales de api/config.php,
 * así que MySQL se configura en UN solo lugar.
 */
final class Db
{
    /** @return array{0:\PDO,1:string} [conexión, nombre de la base de datos] */
    public static function connect(): array
    {
        $file = dirname(__DIR__, 2) . DIRECTORY_SEPARATOR . 'api' . DIRECTORY_SEPARATOR . 'config.php';
        if (!is_file($file)) {
            throw new \RuntimeException('Falta api/config.php (credenciales de MySQL). Copia api/config.example.php como api/config.php.');
        }
        $cfg = require $file;
        $c = isset($cfg['db']) && is_array($cfg['db']) ? $cfg['db'] : [];
        $name = (string) ($c['name'] ?? 'vitalia');
        $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=%s', $c['host'] ?? '127.0.0.1', (int) ($c['port'] ?? 3306), $name, $c['charset'] ?? 'utf8mb4');
        try {
            $pdo = new \PDO($dsn, (string) ($c['user'] ?? 'root'), (string) ($c['pass'] ?? ''), [
                \PDO::ATTR_ERRMODE            => \PDO::ERRMODE_EXCEPTION,
                \PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC,
                \PDO::ATTR_EMULATE_PREPARES   => false,
            ]);
        } catch (\PDOException $e) {
            throw new \RuntimeException('No se pudo conectar con MySQL (' . $e->getMessage() . '). Revisa que MySQL esté activo y api/config.php.');
        }
        return [$pdo, $name];
    }
}
