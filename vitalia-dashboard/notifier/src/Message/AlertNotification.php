<?php
namespace Vitalia\Notifier\Message;

/**
 * Contenido de un aviso de alerta, independiente del canal (correo hoy; WhatsApp mañana).
 *
 * Privacidad: solo lleva lo necesario para actuar (quién, qué alerta, qué sensor, qué medición, cuándo).
 * NO incluye fecha de nacimiento, teléfono, dirección, historial ni datos de otros cuidadores.
 */
final class AlertNotification
{
    public $alertId = 0;
    public $patientName = '';
    public $alertType = '';
    public $sensorKey = '';
    public $sensorLabel = '';
    /** @var array<int,array{0:string,1:string}> pares [etiqueta, valor] */
    public $measurementLines = [];
    public $measurementWhen = null;
    public $description = '';
    public $when = '';
    public $caregiverName = '';
    public $relationship = '';
    public $dashboardUrl = null;
    /** Aviso de prueba: se muestra rotulado y nunca debe confundirse con una alerta real. */
    public $isTest = false;
    public $testNote = null;

    public static function build(array $alert, ?array $measurement, array $caregiver, array $cfg): self
    {
        $n = new self();
        $n->alertId = (int) $alert['idAlerta'];
        $n->patientName = Formatter::fullName($alert);
        $n->alertType = (string) ($alert['tipoAlerta'] ?? 'Alerta');
        $n->sensorKey = (string) ($alert['sensor'] ?? '');
        $n->sensorLabel = $cfg['labels']['sensors'][$n->sensorKey] ?? ($n->sensorKey !== '' ? $n->sensorKey : 'Sensor no especificado');
        $n->description = trim((string) ($alert['descripcion'] ?? ''));
        $n->when = Formatter::dateTime($alert['fecha'] ?? '', $alert['hora'] ?? '');
        $n->caregiverName = Formatter::fullName($caregiver);
        $n->relationship = (string) ($caregiver['parentesco'] ?? '');
        $n->dashboardUrl = !empty($cfg['dashboard_url']) ? (string) $cfg['dashboard_url'] : null;

        if ($measurement) {
            $n->measurementWhen = Formatter::dateTime($measurement['fecha'] ?? '', $measurement['hora'] ?? '');
            if ($n->sensorKey === 'ritmocardiaco') {
                if (isset($measurement['frecuenciaCardiaca']) && $measurement['frecuenciaCardiaca'] !== null) {
                    $n->measurementLines[] = ['Frecuencia cardíaca', Formatter::number($measurement['frecuenciaCardiaca']) . ' BPM'];
                }
                if (isset($measurement['spo2']) && $measurement['spo2'] !== null) {
                    $n->measurementLines[] = ['Saturación de oxígeno (SpO₂)', Formatter::number($measurement['spo2']) . ' %'];
                }
            } elseif ($n->sensorKey === 'temperatura') {
                if (isset($measurement['temperatura']) && $measurement['temperatura'] !== null) {
                    $n->measurementLines[] = ['Temperatura', Formatter::number($measurement['temperatura'], 1) . ' °C'];
                }
            } elseif ($n->sensorKey === 'movimiento') {
                if (isset($measurement['movimiento']) && $measurement['movimiento'] !== null) {
                    $raw = (string) $measurement['movimiento'];
                    $n->measurementLines[] = ['Movimiento registrado', $cfg['labels']['movement'][strtolower($raw)] ?? $raw];
                }
            }
        }
        return $n;
    }

    public function subject(): string
    {
        return ($this->isTest ? '[PRUEBA] ' : '') . '[Vitalia] Alerta: ' . $this->alertType . ' — ' . $this->patientName;
    }
}
