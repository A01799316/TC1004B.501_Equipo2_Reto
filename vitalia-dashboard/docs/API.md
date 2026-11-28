# API de Vitalia (PHP + PDO + JSON)

Seis endpoints de **solo lectura** en la carpeta `api/`. Todos devuelven JSON UTF-8 sin caché.
El dashboard los consume desde `dashboard/js/data-service.js`; nunca habla con MySQL directamente.

- Consultas **preparadas** (PDO con `ATTR_EMULATE_PREPARES => false`). Ningún valor de la petición se concatena al SQL.
- No modifican la estructura de la base de datos ni el código que recibe las mediciones del ESP32.
- Los nombres de columnas de las respuestas son **los originales de la base de datos** (`frecuenciaCardiaca`, `spo2`, `idRitmoCardiaco`, `fecha`, `hora`…).
- Un sensor sin mediciones devuelve `null` o una lista vacía, **nunca ceros inventados**.

## Formato de respuesta

Éxito (HTTP 200):

```json
{ "ok": true, "serverTime": "2026-11-26 21:18:54", "data": ... }
```

`serverTime` es la hora de **MySQL** (`NOW()`). El dashboard la usa como "ahora" para calcular qué tan viejas son las mediciones, así no depende de que el reloj de la computadora coincida con el de la base de datos.

Error (HTTP 4xx/5xx):

```json
{ "ok": false, "error": { "code": "invalid_param", "message": "Valor no permitido en sensor. Opciones: …" } }
```

| HTTP | `code` | Cuándo |
|---|---|---|
| 400 | `missing_param`, `invalid_param`, `invalid_range` | Falta un parámetro o es inválido |
| 404 | `not_found` | El `idAdultoMayor` no existe |
| 405 | `method_not_allowed` | Método distinto de GET (o POST en `alerts.php`) |
| 500 | `config_missing`, `config_invalid`, `schema_invalid`, `server_error`, `db_error` | Falta `api/config.php`, error de SQL, etc. |
| 501 | `not_enabled` | Escritura de alertas desactivada |
| 503 | `db_unavailable` | No se pudo conectar con MySQL |

Con `'debug' => true` en `api/config.php` la respuesta de error incluye además `error.detail` con el mensaje técnico (solo para desarrollo).

---

## `GET /api/patients.php`

Adultos mayores, ordenados por `idAdultoMayor`.

```json
{ "ok": true, "serverTime": "…", "data": [
  { "idAdultoMayor": 1, "nombre": "Marta Elena", "apellidos": "Ruiz Cabrera", "fechaNacimiento": "1946-03-12", "telefono": "5555010100" }
] }
```

Tabla: `adultomayor`.

## `GET /api/devices.php?idAdultoMayor=1`

Dispositivos del adulto mayor (sin el parámetro, todos) y sus sensores.

```json
"data": [ {
  "idDispositivo": 1, "mac": "24:6F:28:A1:5C:10", "modelo": "ESP32 DevKit V1", "idAdultoMayor": 1, "fechaAsignacion": "2026-09-15",
  "sensores": {
    "ritmocardiaco": [ { "idRitmoCardiaco": 1, "idDispositivo": 1 } ],
    "temperatura":   [ { "idTemperatura": 1, "idDispositivo": 1, "modelo": "DS18B20" } ],
    "movimiento":    [ { "idMovimiento": 1, "idDispositivo": 1, "modelo": "MPU6050" } ]
  }
} ]
```

Tablas: `dispositivo`, `ritmocardiaco`, `temperatura`, `movimiento`.
**No existe columna de estado de conexión**: si el dispositivo está activo se calcula en el dashboard con la fecha y hora de la última medición y `staleAfterMinutes`.

## `GET /api/latest.php?idAdultoMayor=1`

Última medición de cada sensor y las últimas N para dibujar la tendencia.

| Parámetro | Obligatorio | Descripción |
|---|---|---|
| `idAdultoMayor` | sí | |
| `trendPoints` | no | Mediciones recientes por sensor (1–200, por defecto 30) |
| `fallValues` | no | Valores de `medicionmovimiento.movimiento`, separados por coma, que el equipo considera "posible caída". Los envía el dashboard desde `js/config.js` (`movement.fallValues`) para que la lista viva en un solo lugar |

```json
"data": {
  "idAdultoMayor": 1,
  "idDispositivo": 1,
  "ritmocardiaco": { "ultima": { "frecuenciaCardiaca": 73, "spo2": 96, "idRitmoCardiaco": 1, "fecha": "2026-11-26", "hora": "21:18:36" },
                     "tendencia": [ … ] },
  "temperatura":   { "ultima": { "temperatura": 36.64, "idTemperatura": 1, "fecha": "2026-11-26", "hora": "21:17:31" }, "tendencia": [ … ] },
  "movimiento":    { "ultima": { "movimiento": "caminando", "idMovimiento": 1, "fecha": "2026-11-26", "hora": "20:54:30" },
                     "ultimoEvento": { "movimiento": "posible_caida", "idMovimiento": 1, "fecha": "2026-11-26", "hora": "16:06:48" } }
}
```

- `idDispositivo` es `null` si el adulto mayor no tiene dispositivo.
- `ultima` es `null` si el sensor todavía no tiene mediciones.
- `movimiento.ultimoEvento` es la última fila cuyo `movimiento` coincide con `fallValues` (o `null`).
- Camino de datos: `adultomayor → dispositivo → (ritmocardiaco | temperatura | movimiento) → medicion…`.

## `GET /api/history.php`

Mediciones de **un** sensor en un rango. Cada sensor tiene su propia tabla y sus propias horas: no se asume que coincidan.

| Parámetro | Obligatorio | Descripción |
|---|---|---|
| `idAdultoMayor` | sí | |
| `sensor` | sí | `ritmocardiaco` · `temperatura` · `movimiento` |
| `from`, `to` | no | `YYYY-MM-DD` (inicio / fin del día) o `YYYY-MM-DD HH:MM:SS`. Extremos incluidos |
| `bucketSeconds` | no | `0` (por defecto) = filas tal cual. `>0` = **promedio** por intervalo de N segundos (para gráficas de periodos largos). No aplica a `movimiento`, que es texto |
| `limit` | no | 1–10000, por defecto 5000. Si hay más, se conservan las **más recientes** y `truncated` es `true` |
| `order` | no | `asc` (por defecto) o `desc` |

```json
"data": { "sensor": "ritmocardiaco", "bucketSeconds": 0, "truncated": false,
          "rows": [ { "frecuenciaCardiaca": 65, "spo2": 97, "idRitmoCardiaco": 1, "fecha": "2026-11-24", "hora": "00:02:38" } ] }
```

Con `bucketSeconds=300`, cada fila trae el **promedio** del intervalo, `fecha`/`hora` = inicio del intervalo y `muestras` (cuántas mediciones lo componen):

```json
{ "fecha": "2026-11-26", "hora": "21:15:00", "frecuenciaCardiaca": 72, "spo2": 96.5, "muestras": 4 }
```

## `GET /api/alerts.php`

Alertas, de la más reciente a la más antigua.

| Parámetro | Obligatorio | Descripción |
|---|---|---|
| `idAdultoMayor` | no | Alertas de los dispositivos de ese adulto mayor. **Sin este parámetro, las de todos** (el dashboard lo usa para avisar de alertas nuevas aunque se esté viendo a otra persona) |
| `sensor` | no | ENUM de la tabla: `temperatura` · `ritmocardiaco` · `movimiento` |
| `estado` | no | Texto exacto guardado en `alerta.estado` (estado de **revisión**) |
| `limit` | no | 1–2000, por defecto 500 |

```json
"data": [ { "idAlerta": 6, "idDispositivo": 1, "idAdultoMayor": 1, "sensor": "movimiento", "fecha": "2026-11-26", "hora": "16:08:48",
            "tipoAlerta": "Posible caída", "descripcion": "…", "estado": "pendiente",
            "notificaciones": [ { "canal": "correo", "total": 3, "enviada": 2, "pendiente": 0, "error": 0, "omitida": 1, "agotada": 0 } ] } ]
```

- `idAdultoMayor` sale de la relación existente `dispositivo.idAdultoMayor` (no es una columna nueva de `alerta`).
- `notificaciones` es el estado de **envío** del aviso a los cuidadores, **distinto** de `estado` (revisión). Lo registra el servicio de notificaciones (`notifier/`; ver el README):
  - `null` → el servicio no está configurado (no existe `notifier/config.php`) o su registro no está disponible. El dashboard no muestra el dato.
  - `[]` → está configurado pero todavía no hay envíos registrados para esa alerta.
  - Lista → una entrada por canal con los conteos por cuidador (`agotada` = errores que ya no se reintentarán). Nunca incluye direcciones de correo.

### `POST /api/alerts.php` (opcional, desactivado)

Marca una alerta como revisada: `{"idAlerta": 6}`. Responde `501 not_enabled` salvo que `api/config.php` tenga `'allow_alert_update' => true`.
El valor que se escribe en `alerta.estado` sale de `alert_reviewed_value` en `config.php`, **nunca** del navegador. No lo actives hasta que el equipo confirme los valores reales de `estado`; después pon `features.markAlertReviewed: true` en `dashboard/js/config.js` para habilitar el botón.

## `GET /api/caregivers.php?idAdultoMayor=1`

Cuidadores del adulto mayor (`cuida` ↔ `cuidador`).

```json
"data": [ { "idCuidador": 1, "nombre": "Laura Patricia", "apellidos": "Ruiz Salgado", "telefono": "5555010123", "correo": "laura.ruiz@example.com", "parentesco": "Hija" } ]
```

---

## Mapa de tablas (`api/schema.php`)

Todo lo que depende del esquema SQL de los sensores está en **un solo archivo**. Sus columnas coinciden con el volcado `vitalia (1).sql` del repositorio del equipo (`ritmocardiaco`: `idRitmoCardiaco`, `modelo`, `idDispositivo`). Si el esquema cambia, se corrige `deviceColumn` o `hasModel` ahí y nada más.

## Índices recomendados (opcional)

Si las tablas de mediciones crecen mucho y las consultas se vuelven lentas, un índice compuesto acelera `latest.php` e `history.php`. **Es un cambio a la base de datos: decídanlo como equipo.**

```sql
CREATE INDEX idx_mrc ON medicionritmocardiaco (idRitmoCardiaco, fecha, hora);
CREATE INDEX idx_mt  ON mediciontemperatura   (idTemperatura,   fecha, hora);
CREATE INDEX idx_mm  ON medicionmovimiento    (idMovimiento,    fecha, hora);
```

## Notificaciones automáticas

El aviso por correo a los cuidadores cuando se registra una alerta ya está implementado en `notifier/` (servicio en línea de comandos con PHPMailer; independiente de esta API). Instalación, SMTP, modo de prueba, duplicados, reintentos y seguridad: ver la sección **«Notificaciones automáticas a los cuidadores»** del [README](../README.md#notificaciones-automáticas-a-los-cuidadores).

Esta API solo **lee** su estado de envío (campo `notificaciones` de `alerts.php`); no envía correos ni modifica nada. WhatsApp (Twilio o Cloud API) todavía no está implementado: el servicio está preparado para sumarlo como un canal nuevo.
