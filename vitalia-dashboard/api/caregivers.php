<?php
/**
 * GET /api/caregivers.php?idAdultoMayor=1
 * Cuidadores de un adulto mayor (tabla cuida une adultomayor con cuidador).
 *
 * Respuesta: data: [ { idCuidador, nombre, apellidos, telefono, correo, parentesco } ]
 */
require __DIR__ . '/connection.php';

$patientId = vitalia_int_param('idAdultoMayor', true, null, 1);
vitalia_require_patient($patientId);

$rows = vitalia_all(
    'SELECT c.idCuidador, c.nombre, c.apellidos, c.telefono, c.correo, cu.parentesco
       FROM cuida cu
       JOIN cuidador c ON c.idCuidador = cu.idCuidador
      WHERE cu.idAdultoMayor = ?
      ORDER BY c.apellidos, c.nombre',
    [$patientId]
);

vitalia_ok(array_map(function ($r) {
    return vitalia_cast_row($r, ['idCuidador']);
}, $rows));
