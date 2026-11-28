<?php
/**
 * Vitalia · mapa de tablas y columnas de los sensores.
 *
 * Es el ÚNICO lugar donde se nombra cómo se une cada sensor con su dispositivo.
 * Si el esquema SQL real es distinto a lo supuesto aquí, solo se corrige este archivo.
 *
 * Relaciones confirmadas por el equipo:
 *   adultomayor 1─N dispositivo (dispositivo.idAdultoMayor)
 *   dispositivo 1─N temperatura (temperatura.idDispositivo) 1─N mediciontemperatura (idTemperatura)
 *   dispositivo 1─N movimiento  (movimiento.idDispositivo)  1─N medicionmovimiento  (idMovimiento)
 *   ritmocardiaco 1─N medicionritmocardiaco (idRitmoCardiaco)
 *
 * CONFIRMADO con el volcado `vitalia (1).sql` (24-nov-2026) del repositorio del equipo:
 *   ritmocardiaco(idRitmoCardiaco, modelo, idDispositivo), igual que temperatura y movimiento.
 *   Si el esquema cambia, ajusta 'deviceColumn' / 'hasModel' abajo y nada más
 *   (verifícalo con:  DESCRIBE ritmocardiaco;).
 *
 * Los nombres de este archivo se interpolan en el SQL, por eso solo deben contener letras, números y guion bajo
 * (connection.php lo valida). Nunca vienen de la petición del usuario.
 */
return [
    'ritmocardiaco' => [
        'sensorTable'  => 'ritmocardiaco',
        'idColumn'     => 'idRitmoCardiaco',
        'deviceColumn' => 'idDispositivo',      // confirmado (ver arriba)
        'hasModel'     => true,                  // confirmado: ritmocardiaco.modelo (p. ej. MAX30102)
        'measureTable' => 'medicionritmocardiaco',
        'columns'      => ['frecuenciaCardiaca', 'spo2', 'idRitmoCardiaco', 'fecha', 'hora'],
        'numeric'      => ['frecuenciaCardiaca', 'spo2', 'idRitmoCardiaco'],
    ],
    'temperatura' => [
        'sensorTable'  => 'temperatura',
        'idColumn'     => 'idTemperatura',
        'deviceColumn' => 'idDispositivo',
        'hasModel'     => true,
        'measureTable' => 'mediciontemperatura',
        'columns'      => ['temperatura', 'idTemperatura', 'fecha', 'hora'],
        'numeric'      => ['temperatura', 'idTemperatura'],
    ],
    'movimiento' => [
        'sensorTable'  => 'movimiento',
        'idColumn'     => 'idMovimiento',
        'deviceColumn' => 'idDispositivo',
        'hasModel'     => true,
        'measureTable' => 'medicionmovimiento',
        'columns'      => ['movimiento', 'idMovimiento', 'fecha', 'hora'],
        // `movimiento` es VARCHAR: NO se convierte a número ni a booleano.
        'numeric'      => ['idMovimiento'],
    ],
];
