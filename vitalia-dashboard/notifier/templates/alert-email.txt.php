<?php
/**
 * Versión en texto plano del correo (para clientes sin HTML). Variable: $n (AlertNotification).
 *
 * @var \Vitalia\Notifier\Message\AlertNotification $n
 */
$lines = [];
$lines[] = 'VITALIA · AVISO DE ALERTA';
$lines[] = str_repeat('=', 40);
if ($n->isTest) {
    $lines[] = '*** MENSAJE DE PRUEBA: ' . ($n->testNote ?: 'datos ficticios, no es una alerta real') . ' ***';
    $lines[] = '';
}
$lines[] = ($n->caregiverName !== '' ? 'Hola ' . $n->caregiverName . ', el' : 'El') . ' sistema registró una alerta para ' . $n->patientName . '.';
$lines[] = '';
$lines[] = 'Adulto mayor:   ' . $n->patientName;
$lines[] = 'Tipo de alerta: ' . $n->alertType;
$lines[] = 'Sensor:         ' . $n->sensorLabel;
if ($n->measurementLines) {
    foreach ($n->measurementLines as $i => $line) {
        $lines[] = ($i === 0 ? 'Medición:       ' : '                ') . $line[0] . ': ' . $line[1];
    }
    if ($n->measurementWhen) {
        $lines[] = '                (medición del ' . $n->measurementWhen . ')';
    }
} else {
    $lines[] = 'Medición:       no hay una medición asociada disponible';
}
$lines[] = 'Fecha y hora:   ' . $n->when;
if ($n->description !== '') {
    $lines[] = 'Descripción:    ' . $n->description;
}
$lines[] = '';
$lines[] = 'RECOMENDACIÓN: verifique el estado de ' . $n->patientName . ' lo antes posible';
$lines[] = '(comuníquese con la persona o acuda a verla). Si hay una emergencia, llame a los servicios de emergencia.';
if ($n->dashboardUrl) {
    $lines[] = '';
    $lines[] = 'Abrir Vitalia: ' . $n->dashboardUrl;
}
$lines[] = '';
$lines[] = '--';
$lines[] = 'Aviso automático de Vitalia, un prototipo educativo. Las mediciones son orientativas y no constituyen un diagnóstico médico.';
$lines[] = 'Usted recibe este mensaje porque está registrado como cuidador de ' . $n->patientName . ($n->relationship !== '' ? ' (' . $n->relationship . ')' : '') . '.';
echo implode("\r\n", $lines) . "\r\n";
