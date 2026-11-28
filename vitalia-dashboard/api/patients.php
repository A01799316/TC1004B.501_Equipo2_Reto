<?php
/**
 * GET /api/patients.php
 * Lista de adultos mayores (tabla adultomayor).
 *
 * Respuesta: { ok, serverTime, data: [ { idAdultoMayor, nombre, apellidos, fechaNacimiento, telefono } ] }
 */
require __DIR__ . '/connection.php';

$rows = vitalia_all(
    'SELECT idAdultoMayor, nombre, apellidos, fechaNacimiento, telefono
       FROM adultomayor
      ORDER BY idAdultoMayor'
);

vitalia_ok(array_map(function ($r) {
    return vitalia_cast_row($r, ['idAdultoMayor']);
}, $rows));
