<?php
/**
 * Vitalia · configuración de ejemplo del backend.
 *
 * 1. Copia este archivo como  api/config.php
 * 2. Escribe ahí las credenciales de TU MySQL.
 *
 * api/config.php está en .gitignore: NUNCA lo subas a GitHub.
 * Este archivo de ejemplo no lleva contraseñas reales.
 */
return [

    // Conexión a MySQL (la base de datos ya existente se llama `vitalia`).
    'db' => [
        'host'    => '127.0.0.1',
        'port'    => 3306,
        'name'    => 'vitalia',
        'user'    => 'root',        // en XAMPP el usuario por defecto es root
        'pass'    => '',            // en XAMPP la contraseña por defecto está vacía
        'charset' => 'utf8mb4',
    ],

    // true = las respuestas de error incluyen el mensaje técnico (solo para desarrollo).
    'debug' => false,

    // Solo si el dashboard se abre desde OTRO origen (p. ej. Live Server en http://127.0.0.1:5500)
    // y la API corre en XAMPP. Ejemplo: 'http://127.0.0.1:5500'. Con null se asume el mismo origen.
    'cors_allowed_origin' => null,

    // Escritura de alertas (marcar como revisada). Desactivada por defecto: la API es de solo lectura.
    // Actívala únicamente cuando el equipo confirme los valores reales de alerta.estado.
    'allow_alert_update' => false,
    'alert_reviewed_value' => 'revisada',   // valor que se guardaría en alerta.estado
];
