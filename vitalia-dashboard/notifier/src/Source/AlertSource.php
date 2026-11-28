<?php
namespace Vitalia\Notifier\Source;

/**
 * De dónde salen las alertas, los cuidadores y las mediciones.
 * MysqlAlertSource = base de datos real · FixtureAlertSource = JSON de demostración (sin MySQL).
 */
interface AlertSource
{
    /** Texto corto para mostrar en consola ("MySQL vitalia", "demostración"). */
    public function label(): string;

    /** "Ahora" según esta fuente, 'Y-m-d H:i:s' (en MySQL, la hora de la base de datos). */
    public function now(): string;

    /**
     * Alertas candidatas, de la más antigua a la más reciente.
     * Cada fila: idAlerta, idDispositivo, sensor, fecha, hora, tipoAlerta, descripcion, estado, idAdultoMayor, nombre, apellidos.
     * Si $onlyAlertId viene, se devuelve solo esa alerta (sin filtrar por antigüedad).
     *
     * @return array[]
     */
    public function candidateAlerts(string $sinceStamp, int $limit, ?int $onlyAlertId): array;

    /**
     * Cuidadores del adulto mayor (cuida ↔ cuidador): idCuidador, nombre, apellidos, telefono, correo, parentesco.
     *
     * @return array[]
     */
    public function caregivers(int $patientId): array;

    /**
     * Medición del sensor que generó la alerta, la más reciente hasta $windowMinutes antes de ella.
     * Devuelve las columnas de la tabla de mediciones o null si no hay una disponible.
     *
     * Para alertas de movimiento, $preferMovementValues (valores de "posible caída") tiene prioridad: la medición
     * relevante es la del evento, no el "reposo" que suele registrarse justo después.
     */
    public function measurementFor(array $alert, int $windowMinutes, array $preferMovementValues = []): ?array;
}
