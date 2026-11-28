<?php
namespace Vitalia\Notifier;

/** Utilidades mínimas para los scripts de línea de comandos. */
final class Cli
{
    /** Convierte --clave=valor y --bandera en un arreglo asociativo. */
    public static function parse(array $argv): array
    {
        $out = [];
        foreach (array_slice($argv, 1) as $arg) {
            if (strpos($arg, '--') !== 0) {
                continue;
            }
            $arg = substr($arg, 2);
            $pos = strpos($arg, '=');
            if ($pos === false) {
                $out[$arg] = true;
            } else {
                $out[substr($arg, 0, $pos)] = substr($arg, $pos + 1);
            }
        }
        return $out;
    }

    /** Los scripts de este directorio no deben poder ejecutarse desde el navegador. */
    public static function requireCli(): void
    {
        if (PHP_SAPI !== 'cli') {
            http_response_code(403);
            exit("Este script solo se ejecuta desde la línea de comandos.\n");
        }
    }

    public static function table(array $rows, array $headers): string
    {
        $all = array_merge([$headers], $rows);
        $w = [];
        foreach ($all as $r) {
            foreach ($r as $i => $cell) {
                $w[$i] = max($w[$i] ?? 0, mb_strlen((string) $cell));
            }
        }
        $lines = [];
        foreach ($all as $n => $r) {
            $cells = [];
            foreach ($r as $i => $cell) {
                $cells[] = (string) $cell . str_repeat(' ', $w[$i] - mb_strlen((string) $cell));
            }
            $lines[] = '  ' . rtrim(implode('  ', $cells));
            if ($n === 0) {
                $lines[] = '  ' . implode('  ', array_map(function ($x) { return str_repeat('-', $x); }, $w));
            }
        }
        return implode(PHP_EOL, $lines);
    }
}
