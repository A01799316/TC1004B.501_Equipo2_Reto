# Vitalia · Dashboard de monitoreo médico IoT

Dashboard web para el proyecto universitario de Internet de las Cosas. Muestra las mediciones de salud y movimiento de adultos mayores que envía un dispositivo portátil:

| Sensor | Mide | Tabla de mediciones |
|---|---|---|
| MAX30102 | frecuencia cardíaca y saturación de oxígeno (SpO₂) | `medicionritmocardiaco` |
| DS18B20 | temperatura | `mediciontemperatura` |
| MPU6050 | movimiento y posibles caídas | `medicionmovimiento` |

> ⚠️ **Prototipo educativo.** Las mediciones y los colores de estado se basan en límites configurables y **no constituyen un diagnóstico clínico validado**.

**Stack:** HTML, CSS y JavaScript sin frameworks · Chart.js · PHP (PDO) · MySQL (XAMPP) · PHPMailer (SMTP) para los avisos por correo. Sin inicio de sesión en esta primera versión.

Tiene dos modos de datos, que se cambian en **un solo archivo** (`dashboard/js/config.js`):

- **`mock`** (por defecto): usa datos ficticios de `dashboard/data/mock-data.json`. No necesita ESP32, PHP ni MySQL.
- **`api`**: lee la base de datos real `vitalia` mediante los endpoints PHP de `api/`.

Se distingue siempre cuál es cuál: en modo demostración aparece la etiqueta **«Modo demostración»** (y **«Simulación en tiempo real»** si hay datos que se generan en vivo); en modo API, **«Datos reales · API»**. En modo API **nunca** se sustituyen datos reales por simulados: si falla la conexión se avisa y se conservan los últimos datos recibidos, marcados como posiblemente desactualizados.

---

## 1. Clonar el repositorio

```bash
git clone https://github.com/<usuario>/<repositorio>.git vitalia
cd vitalia
```

(Reemplaza la URL por la de tu repositorio.)

## 2. Ejecutar el dashboard en modo demostración

El navegador no permite leer `mock-data.json` abriendo `index.html` con doble clic (`file://`); hace falta un servidor local. Cualquiera de estas opciones sirve. **Desde la carpeta raíz del proyecto:**

**Con el PHP de XAMPP (Windows, recomendado: es el mismo PHP que usará la API)**

```powershell
C:\xampp\php\php.exe -S localhost:8000 -t .
```

**Con Python**

```bash
python -m http.server 8000
```

**Con VS Code:** extensión *Live Server* → clic derecho en `dashboard/index.html` → *Open with Live Server*.

Después abre <http://localhost:8000/dashboard/>. Verás los datos ficticios de dos adultos mayores:

- **Marta Elena Ruiz Cabrera**: dispositivo activo, con una alerta de caída y una de temperatura pendientes.
- **Jorge Alberto Mendoza Salas**: dispositivo que dejó de enviar datos hace ~3 h (estado «sin datos recientes») y sensor de temperatura sin mediciones.

Las fechas del JSON se desplazan automáticamente para que la última medición de Marta siempre sea reciente. Para regenerar los datos: `node tools/generate-mock-data.mjs`.

## 3. Instalarlo dentro de XAMPP

1. Copia (o clona) la carpeta del proyecto en `C:\xampp\htdocs\vitalia`.
2. Abre el **XAMPP Control Panel** y arranca **Apache** y **MySQL**.
3. Abre <http://localhost/vitalia/dashboard/>.

La API quedará en <http://localhost/vitalia/api/> y `dashboard/js/config.js` ya apunta a ella con `baseUrl: '../api'`.
`api/.htaccess` bloquea el acceso web a `config.php`, `schema.php` y `connection.php` (XAMPP permite `.htaccess` por defecto).

## 4. Configurar las credenciales de MySQL

```powershell
copy api\config.example.php api\config.php
```

Edita `api/config.php`:

```php
'db' => [
    'host' => '127.0.0.1', 'port' => 3306,
    'name' => 'vitalia',          // la base de datos real del equipo
    'user' => 'root',             // XAMPP: root
    'pass' => '',                 // XAMPP: contraseña vacía
    'charset' => 'utf8mb4',
],
'debug' => true,                  // solo mientras desarrollas: muestra el detalle técnico de los errores
```

`api/config.php` está en `.gitignore`: **no se sube a GitHub**. Solo se versiona `config.example.php`, que no tiene contraseñas.

## 5. Cambiar del modo mock al modo API

En `dashboard/js/config.js`:

```js
mode: 'api',     // antes: 'mock'
```

Para probar sin editar el archivo, añade `?modo=api` (o `?modo=mock`) a la dirección: <http://localhost/vitalia/dashboard/?modo=api>.

Otros ajustes de ese archivo: `refreshIntervalMs` (5000 ms = cada 5 s), `staleAfterMinutes` (a partir de cuántos minutos sin mediciones el dispositivo cuenta como «sin datos recientes»), los límites de alerta (`thresholds`) y los valores de texto (`movement`, `alerts`).

## 6. Integrar los endpoints con la base de datos existente

La API está en `api/` y se documenta en [`docs/API.md`](docs/API.md):

| Endpoint | Qué devuelve |
|---|---|
| `GET /api/patients.php` | Adultos mayores |
| `GET /api/latest.php?idAdultoMayor=1` | Última medición de cada sensor + tendencia |
| `GET /api/history.php?idAdultoMayor=1&sensor=…&from=…&to=…` | Mediciones de un sensor en un rango |
| `GET /api/alerts.php?idAdultoMayor=1` | Alertas |
| `GET /api/caregivers.php?idAdultoMayor=1` | Cuidadores |
| `GET /api/devices.php?idAdultoMayor=1` | Dispositivo(s) y sensores |

Pasos para conectarla a la base **real**:

1. Crea `api/config.php` (paso 4) con `'name' => 'vitalia'`.
2. El esquema de las tablas ya está contrastado con el volcado `vitalia (1).sql` del repositorio del equipo (ver sección 9). Si tu base real cambió desde ese volcado, ejecuta `DESCRIBE ritmocardiaco;` en phpMyAdmin y revisa `api/schema.php`.
3. Confirma los textos que usa el ESP32 en `medicionmovimiento.movimiento` y en `alerta.estado` y ajusta `movement` y `alerts` en `dashboard/js/config.js`.
4. Prueba cada endpoint en el navegador (paso 7).
5. Cambia a `mode: 'api'` (paso 5).

La API **solo lee**: no modifica la estructura de la base de datos ni el código que recibe las mediciones del ESP32.

## 7. Verificar que los datos del ESP32 aparecen correctamente

1. Con el ESP32 enviando, ejecuta en phpMyAdmin (pestaña SQL):
   ```sql
   SELECT * FROM medicionritmocardiaco ORDER BY fecha DESC, hora DESC LIMIT 5;
   ```
2. Abre en el navegador (cambia el `1` por un `idAdultoMayor` real):
   `http://localhost/vitalia/api/latest.php?idAdultoMayor=1`
   Debe responder `"ok": true` y en `ritmocardiaco.ultima` los mismos valores, fecha y hora que la consulta anterior.
3. Abre el dashboard en modo API. Las tarjetas deben mostrar esa medición y el encabezado, **«Recibiendo datos»**.
4. Deja el dashboard abierto y espera una nueva medición: se actualiza solo en ~5 s, sin recargar la página.
5. Desconecta el ESP32 (o apaga MySQL) unos minutos: el estado cambia a **«Sin datos recientes»** (o aparece el aviso de conexión) y se conservan los últimos valores.

Si algo falla, la respuesta de la API incluye `error.code` y, con `'debug' => true`, `error.detail`.

## 8. Qué archivos debe modificar tu compañero

| Archivo | Qué hacer |
|---|---|
| `api/config.php` (crearlo) | Credenciales de MySQL de su equipo |
| `api/schema.php` | Solo si el esquema real cambió: hoy coincide con `vitalia (1).sql` |
| `dashboard/js/config.js` | `mode: 'api'`; valores reales de `movement.fallValues` y `alerts.pendingValues`/`reviewedValues`; `staleAfterMinutes` según cada cuánto envía el ESP32 |
| `notifier/config.php` (crearlo) | Credenciales SMTP y destinatarios autorizados (ver «Notificaciones automáticas») |
| *(opcional)* el script que recibe los datos del ESP32 | Una línea para avisar al instante: `vitalia_notify_alert_safe($idAlerta);` (ver «Notificaciones automáticas») |

No necesita tocar `index.html`, `styles.css`, `app.js`, `charts.js` ni `data-service.js`. **No debe** reemplazar el script PHP que recibe los datos del ESP32: la API de este repositorio vive aparte (`api/`) y solo hace `SELECT`.

## 9. Qué consultas o relaciones requieren confirmación del esquema SQL

| # | Qué se supuso | Dónde | Cómo confirmarlo |
|---|---|---|---|
| 1 | ✅ **Confirmado:** `ritmocardiaco` tiene la columna **`idDispositivo`** (volcado `vitalia (1).sql`, 24-nov-2026) | `api/schema.php` → `deviceColumn` | `DESCRIBE ritmocardiaco;` |
| 2 | ✅ **Confirmado:** `ritmocardiaco` sí tiene la columna `modelo` (p. ej. `MAX30102`); la API ya la consulta | `api/schema.php` → `hasModel` | `DESCRIBE ritmocardiaco;` |
| 3 | Los valores de `medicionmovimiento.movimiento` (VARCHAR). En el demo: `reposo`, `caminando`, `actividad`, `posible_caida` | `config.js` → `movement` | `SELECT DISTINCT movimiento FROM medicionmovimiento;` |
| 4 | Los valores de `alerta.estado`. En el demo: `pendiente` / `revisada` | `config.js` → `alerts` | `SELECT DISTINCT estado FROM alerta;` |
| 5 | `dispositivo.fechaAsignacion` es DATE o DATETIME (el dashboard acepta ambos) | — | `DESCRIBE dispositivo;` |
| 6 | `fecha` y `hora` se guardan en la misma zona horaria que `NOW()` de MySQL | `latest.php`/`history.php` | Comparar `SELECT NOW();` con la hora de la última fila |
| 7 | Límites de alerta (FC 60–100 BPM, SpO₂ ≥ 94 %, temperatura 36–37.5 °C, etc.): son **educativos** y configurables | `config.js` → `thresholds` | Definirlos como equipo / con el asesor |
| 8 | Marcar una alerta como revisada (`UPDATE alerta SET estado = …`): desactivado hasta confirmar el punto 4 | `config.php` + `config.js` | Ver `docs/API.md` |
| 9 | Cada alerta nueva se inserta con `fecha` y `hora` (el servicio de notificaciones las usa para saber cuáles son recientes) y con un `alerta.estado` inicial coherente con el punto 4 | `notifier/` | `SELECT * FROM alerta ORDER BY idAlerta DESC LIMIT 5;` |
| 10 | Quién inserta las alertas (el código del equipo que recibe los datos del ESP32): el servicio de notificaciones **no las crea**, solo reacciona a las filas de `alerta` | — | Preguntar al compañero que conecta el circuito |
| 11 | La tabla `notificacion` (registro de envíos) es **solo una propuesta**; por defecto no hace falta | `database/notificaciones_propuesta.sql` | Decidirlo como equipo |

El dashboard calcula el estado del dispositivo (activo / sin datos recientes) con la **última medición**; no existe ni se asume una columna de estado de conexión en MySQL.

## Probar la API sin la base de datos real

Para desarrollar sin acceso a la base del equipo, el repositorio incluye un esquema **de prueba** (`database/vitalia_test_schema.sql`) que crea una base aparte llamada `vitalia_test`. Es una **reconstrucción** del esquema a partir de la descripción del proyecto, no el esquema oficial, y **no debe ejecutarse contra `vitalia`**.

```powershell
C:\xampp\mysql\bin\mysql.exe -u root < database\vitalia_test_schema.sql
node tools/generate-mock-data.mjs --anchor now --no-json --sql database/vitalia_test_seed.sql
C:\xampp\mysql\bin\mysql.exe -u root < database\vitalia_test_seed.sql
```

El generador crea datos ficticios con la hora actual como referencia (así las mediciones se ven recientes) y no toca `mock-data.json`. `vitalia_test_seed.sql` no se sube a Git. Después pon `'name' => 'vitalia_test'` en `api/config.php`.

## Notificaciones automáticas a los cuidadores

Cada vez que aparece una **alerta nueva** en la tabla `alerta`, el servicio de notificaciones (`notifier/`) avisa **por correo** a los cuidadores del adulto mayor correspondiente. Corre en el servidor, **independiente del dashboard**: funciona aunque nadie tenga el navegador abierto.

```
 ESP32 ──► (código del equipo) ──► MySQL: alerta
                                       │  revisa alertas recientes
                                       ▼
          notifier/worker.php  ──►  alerta → dispositivo → adultomayor → cuida → cuidador
          (o hook / --demo)            │
                                       ├─ ¿ya se avisó a este cuidador por esta alerta?  → sí: no se repite
                                       ├─ ¿correo válido y destinatario autorizado?      → no: «omitida»
                                       └─ PHPMailer ──► SMTP ──► correo del cuidador     → error: reintenta (máx. 3)
                                                │
                                   notificacion (estado de ENVÍO) ──► api/alerts.php ──► dashboard
```

**Qué hace y qué no hace**

- ✅ Lee `alerta`, `dispositivo`, `adultomayor`, `cuida`, `cuidador` y las tablas de mediciones. Solo `SELECT`.
- ✅ Un correo **por cuidador** (nadie ve las direcciones de los demás) con: nombre del adulto mayor, tipo de alerta, sensor, medición registrada (si hay), descripción, fecha y hora, y la recomendación de verificar su estado.
- ✅ Funciona con **cualquier** alerta que exista en la tabla (frecuencia cardíaca, SpO₂, temperatura, posible caída, etc.): no tiene umbrales propios ni diagnostica; avisa de lo que el sistema ya registró.
- ❌ **No crea alertas** ni escribe en las tablas del circuito. El fallo de un correo nunca interrumpe la recepción de mediciones del ESP32.
- ❌ En **modo demostración no envía nada**, nunca.

**Dos estados distintos.** `alerta.estado` dice si alguien **revisó** la alerta (lo maneja el equipo). El **envío** del aviso se registra aparte (`pendiente`, `enviando`, `enviada`, `error`, `omitida`), por cuidador y canal. El dashboard muestra los dos: «Por revisar / Revisada» y «Correo enviado a 2 de 3».

### Paso 1 · Probar SIN circuito y SIN MySQL (modo demostración)

```powershell
C:\xampp\php\php.exe notifier\worker.php --demo
```

Lee los datos ficticios de `dashboard/data/mock-data.json`, arma los correos y **solo los guarda como vista previa** en `notifier/outbox/` (`.html` para abrir en el navegador y `.eml` con el mensaje completo). No abre ninguna conexión SMTP ni necesita configuración. Verás qué alertas se notificarían, a quién y a quién se omite (por ejemplo, un cuidador sin correo registrado). *(Si los acentos se ven mal en la consola de Windows, ejecuta antes `chcp 65001`.)*

### Paso 2 · Configurar PHPMailer y SMTP

PHPMailer 7.2.0 **ya está incluido** en `notifier/vendor/phpmailer/` (no necesitas Composer). Solo falta la configuración:

```powershell
copy notifier\config.example.php notifier\config.php
```

`notifier/config.php` está en `.gitignore` (**no se sube a GitHub**) y las credenciales viven solo en el servidor: ningún archivo del dashboard las contiene ni la API las devuelve. Las credenciales de MySQL se reutilizan de `api/config.php`.

Por defecto `'mode' => 'dry-run'` (vista previa, no envía). Para enviar de verdad hay que poner `'mode' => 'smtp'` **y** completar `smtp` y `recipients`:

| Proveedor | `host` | `port` | `encryption` | Usuario y contraseña |
|---|---|---|---|---|
| Gmail | `smtp.gmail.com` | 587 | `tls` | Tu correo y una **contraseña de aplicación** (requiere verificación en dos pasos; **no** la contraseña normal). `from_email` debe ser esa misma cuenta |
| Outlook / Microsoft 365 | `smtp.office365.com` | 587 | `tls` | Tu cuenta; algunas organizaciones bloquean SMTP |
| Mailtrap (bandeja de pruebas) | `sandbox.smtp.mailtrap.io` | 2525 | `tls` | Los que muestra tu bandeja de Mailtrap: los correos **no llegan a nadie**, quedan en su bandeja |
| Servidor local de pruebas | `127.0.0.1` | 2525 | `''` (sin cifrado) | vacíos. Se inicia con `node tools/smtp-sink.mjs` y guarda los correos en `notifier/outbox/sink/` |

**Destinatarios autorizados.** Con `'mode' => 'smtp'` el servicio **se niega a enviar** hasta que elijas al menos una opción en `recipients`:

- `test_recipient`: **todo** se redirige a ese único correo (con asunto `[PRUEBA]`). Ideal para pruebas.
- `allowed_emails` / `allowed_domains`: solo se escribe a esas direcciones o dominios; los demás cuidadores quedan como «omitida».
- `allow_all_caregivers => true`: se escribe a todos los cuidadores relacionados con el adulto mayor (producción).

**Comprobar las credenciales** (envía un solo correo rotulado `[PRUEBA]`, con datos inventados, solo a la dirección que indiques):

```powershell
C:\xampp\php\php.exe notifier\send-test-email.php --to=tu.correo@ejemplo.com
```

Si falla, el mensaje incluye la respuesta del servidor SMTP. Usa `--dry` para armar el correo sin enviarlo.

### Paso 3 · Probar con MySQL, sin el circuito

Con la base de **prueba** (ver «Probar la API sin la base de datos real») y `api/config.php` apuntando a `vitalia_test`:

```powershell
# 1) Inserta una alerta como lo haría el ESP32 (solo funciona en bases listadas en simulate.allowed_databases)
C:\xampp\php\php.exe notifier\simulate-alert.php --paciente=1 --tipo=caida     # caida | fc | spo2 | temp
# 2) Procesa las alertas: en 'dry-run' solo genera vistas previas; en 'smtp' envía
C:\xampp\php\php.exe notifier\worker.php --verbose
```

Pruébalo con el servidor SMTP local: `node tools/smtp-sink.mjs` en una terminal, `mode = 'smtp'` con `host 127.0.0.1`, puerto `2525`, `encryption ''` y un `test_recipient` en `notifier/config.php`. `node tools/smtp-sink.mjs --fail=1` rechaza el primer mensaje para ver un **reintento**.

> `simulate-alert.php` escribe en la base de datos, por eso **solo** actúa en las bases de `simulate.allowed_databases` (por defecto, únicamente `vitalia_test`). Sus descripciones llevan el prefijo `[PRUEBA]`.

### Paso 4 · Poner el servicio en marcha

Elige **una** (o combínalas: el control de duplicados lo permite):

**A. Worker en bucle** (lo más simple; avisa en pocos segundos). Déjalo abierto en una terminal:

```powershell
C:\xampp\php\php.exe notifier\worker.php --loop
```

Revisa cada `loop_interval_seconds` (15 s). `Ctrl+C` lo detiene. Solo puede haber un worker a la vez por computadora.

**B. Tarea programada** (una pasada cada minuto). En Windows, desde una terminal como administrador:

```powershell
schtasks /Create /SC MINUTE /MO 1 /TN "Vitalia notificaciones" /TR "C:\xampp\php\php.exe C:\xampp\htdocs\vitalia\notifier\worker.php"
```

En Linux/macOS: `* * * * * php /ruta/vitalia/notifier/worker.php`.

**C. Aviso inmediato desde el script que recibe los datos del ESP32** (opcional). Justo después de insertar la alerta, agrega **dos líneas** (ajusta la ruta):

```php
require_once __DIR__ . '/../notifier/hook.php';
vitalia_notify_alert_safe($idAlerta);   // $idAlerta = id de la fila recién insertada en `alerta`
```

`vitalia_notify_alert_safe()` **nunca lanza excepciones ni imprime nada**: si el SMTP falla o la configuración está incompleta, solo escribe en `notifier/logs/` y el script del ESP32 sigue normal. El envío se hace al terminar el script; con PHP-FPM/FastCGI la respuesta al ESP32 sale antes que el correo. Con Apache + `mod_php` (XAMPP por defecto) el ESP32 espera lo que tarde el SMTP (máx. `smtp.timeout`, 15 s por defecto): si ese margen es un problema, usa el worker (A o B) en lugar del hook. No reemplaza ni modifica la lógica de recepción.

### Cómo evita duplicados y maneja los errores

- **Un aviso por alerta, cuidador y canal.** Cada combinación tiene una fila única en el registro de envíos; aunque el worker corra varias veces, el hook se invoque y haya dos procesos a la vez, no se repite. Un candado impide dos workers en la misma computadora.
- **Reintentos limitados.** Si falla un envío se reintenta con espera creciente: `retry.backoff_minutes` = 1, 5 y 15 minutos, hasta `retry.max_attempts` = 3 intentos. Agotados, el estado queda en `error` y no se vuelve a intentar (el dashboard dice «sin más reintentos»).
- **Alertas ya revisadas no se notifican** (`alerts.skip_states`) y solo se consideran las de los últimos `alerts.max_age_minutes` (120). Si el servicio estuvo apagado más tiempo, esas alertas viejas no se envían al encenderlo.
- **Registro de errores:** `notifier/logs/notifier-AAAA-MM-DD.log` (fecha, alerta, cuidador, intento y mensaje del servidor SMTP). Nunca se registran contraseñas. El último error también queda en `ultimoError` del registro de envíos.
- **Cuidador sin correo válido o no autorizado:** queda como «omitida» con el motivo.

### Dónde se guarda el estado de envío

| `state_store` | Dónde | Cuándo usarlo |
|---|---|---|
| `'sqlite'` (por defecto) | Archivo local `notifier/storage/notifier.sqlite` (se crea solo) | **No modifica la base MySQL original.** Funciona de inmediato |
| `'mysql'` | Tabla `notificacion` en `vitalia` | Si prefieren verlo en phpMyAdmin. Primero el equipo debe aprobar y ejecutar [`database/notificaciones_propuesta.sql`](database/notificaciones_propuesta.sql) |

La tabla propuesta **no se crea automáticamente** y no altera ninguna tabla existente. No cambies de almacén con el servicio en marcha: el nuevo empieza vacío y volvería a avisar de las alertas recientes.

### En el dashboard

- **Aviso visual** al llegar una alerta nueva de **cualquier** adulto mayor (aunque estés viendo a otro), con botón «Ver alerta»; contador de «por revisar» por persona en el selector, en la campana y en la pestaña; «(1)» en el título de la pestaña si está en segundo plano.
- **Notificación sonora configurable** con el botón de altavoz del encabezado: activar/desactivar, volumen y tono (suave, doble, urgente); se recuerda en el navegador. Los valores iniciales están en `config.js` → `notifications`. Los navegadores solo dejan sonar después de que hagas clic en la página; si lo bloquean, el dashboard lo avisa.
- **Historial de alertas** con filtros por sensor, estado de revisión y fechas, exportación a CSV y, en cada alerta, el **estado de envío** («Correo enviado a 2 de 3 · 1 omitida», «Error de envío», «Envío en curso»…). Si el servicio no está configurado, ese dato simplemente no aparece.
- En **modo demostración** el botón «Simular alerta nueva (demo)» genera una alerta ficticia para ver el aviso y el sonido, y los estados de envío son ficticios (no se envía ningún correo).

### Probar la integración con el circuito

1. Con el ESP32 enviando y `mode = 'dry-run'`, provoca una alerta real (o inserta una en la base de pruebas con `simulate-alert.php`) y ejecuta `worker.php --verbose`: debe listar la alerta y a sus cuidadores, y dejar las vistas previas en `notifier/outbox/`.
2. Abre una vista previa `.html`: verifica nombre, tipo de alerta, sensor, medición y hora.
3. Pasa a `mode = 'smtp'` con `recipients.test_recipient` = tu correo y repite: debe llegar **un** correo por cuidador (todos a tu dirección, rotulados `[PRUEBA]`).
4. Ejecuta el worker dos veces: la segunda debe decir «ya enviada» (sin correos nuevos).
5. Apaga el SMTP (o pon una contraseña incorrecta): el estado pasa a `error`, se reintenta y la recepción de mediciones del ESP32 sigue igual.
6. Cuando todo funcione, cambia a `allowed_emails`/`allowed_domains` o `allow_all_caregivers` y quita `test_recipient`.

### Seguridad y privacidad

- Credenciales SMTP solo en `notifier/config.php` (ignorado por Git); **ninguna** en JavaScript ni en las respuestas de la API. Además `notifier/.htaccess` y `api/.htaccess` bloquean el acceso web a los archivos internos.
- Los scripts de línea de comandos (`worker.php`, `send-test-email.php`, `simulate-alert.php`) se niegan a ejecutarse desde el navegador.
- El correo solo incluye lo necesario para actuar; **no** lleva fecha de nacimiento, teléfono, historial ni datos de otros cuidadores. En el registro de envíos el destino se guarda **enmascarado** (`lau***@dominio.com`).
- Solo se escribe a destinatarios autorizados (arriba). En pruebas usa `test_recipient` y datos ficticios.
- El mensaje es un aviso orientativo de un prototipo educativo: **no** diagnostica ni define umbrales clínicos.

### WhatsApp en el futuro (Twilio o WhatsApp Cloud API)

El servicio es modular: `NotificationService` solo conoce la interfaz `Channel` (`notifier/src/Channels/Channel.php`) y el contenido llega ya armado en un objeto neutral (`AlertNotification`). Para sumar WhatsApp basta con completar `notifier/src/Channels/WhatsAppChannel.php` (hoy es un esqueleto documentado), registrarlo en `App::buildChannels()` y agregar `'whatsapp'` a `channels`. El registro de envíos ya distingue el canal, y los reintentos, el control de duplicados y el estado en el dashboard funcionan igual. **Todavía no está implementado.**

## Estructura del proyecto

```
vitalia/
├── dashboard/
│   ├── index.html            Esqueleto de la página (5 secciones)
│   ├── css/styles.css        Estilos y paleta
│   ├── js/
│   │   ├── config.js         ★ Configuración única (modo, límites, intervalos)
│   │   ├── data-service.js   Capa de datos: mock ⇄ api (la interfaz no sabe cuál usa)
│   │   ├── app.js            Lógica de la interfaz y cálculo de estados
│   │   ├── charts.js         Gráficas (Chart.js) y mini gráficas de tendencia
│   │   ├── utils.js          Fechas, formato, teléfonos, CSV
│   │   └── icons.js          Iconos (Lucide) incluidos en línea
│   ├── data/mock-data.json   Datos FICTICIOS con las mismas tablas y columnas de MySQL
│   └── vendor/               Chart.js e Inter incluidos (funciona sin internet)
├── api/                      Backend PHP (PDO, solo lectura)
│   ├── config.example.php    Plantilla de credenciales (sin contraseñas)
│   ├── connection.php        Conexión, errores JSON y validación
│   ├── schema.php            Mapa de tablas/columnas de los sensores
│   ├── notification_status.php   Estado de ENVÍO de las notificaciones (lo usa alerts.php)
│   └── patients · latest · history · alerts · caregivers · devices .php
├── notifier/                 Servicio de notificaciones (solo línea de comandos)
│   ├── config.example.php    Plantilla: SMTP, destinatarios, reintentos (sin contraseñas)
│   ├── worker.php            Revisa alertas y avisa (--loop, --dry-run, --demo, --alert=ID)
│   ├── hook.php              vitalia_notify_alert_safe(): aviso inmediato, nunca lanza excepciones
│   ├── send-test-email.php   Prueba de credenciales SMTP
│   ├── simulate-alert.php    Inserta una alerta de prueba (solo en bases de prueba)
│   ├── src/                  NotificationService, canales (correo, esqueleto de WhatsApp), almacén de envíos
│   ├── templates/            Plantilla del correo (HTML y texto)
│   ├── vendor/phpmailer/     PHPMailer 7.2.0 incluido (LGPL 2.1)
│   └── storage · logs · outbox/   Se generan al ejecutar; no se suben a Git
├── database/                 Esquema de PRUEBA (vitalia_test) y propuesta de tabla `notificacion`
├── docs/API.md               Documentación de los endpoints
├── tools/generate-mock-data.mjs   Generador de los datos simulados
├── tools/smtp-sink.mjs            Servidor SMTP local de pruebas (guarda .eml, no envía a internet)
├── assets/logo.svg
└── .gitignore                Excluye api/config.php, notifier/config.php y credenciales
```

## Secciones del dashboard

- **Resumen**: adulto mayor, tarjetas de frecuencia cardíaca, SpO₂, temperatura y movimiento (con aviso de posible caída), datos del dispositivo y alertas recientes.
- **Gráficas**: frecuencia cardíaca, SpO₂ y temperatura de la última hora, 24 horas o 7 días, con tooltips y una banda que marca el rango configurado. Cada sensor se grafica con sus propias horas; la línea se corta donde el dispositivo no envió datos.
- **Historial**: filtros por fecha y sensor, una tabla por sensor con los nombres reales de las columnas, paginación y **exportación a CSV**.
- **Alertas**: historial con filtros por sensor, estado de revisión y fechas, exportación a CSV, contador de pendientes, **estado de envío de la notificación** y botón «Marcar revisada» (que **no simula** guardar mientras no exista el backend). Avisa de forma visual y sonora cuando llega una alerta nueva.
- **Cuidadores**: parentesco, teléfono y correo con botones de WhatsApp (`wa.me`), correo (`mailto:`) y llamada (`tel:`). Los botones se deshabilitan cuando el dato falta o no es válido.

Los avisos automáticos por correo a los cuidadores se describen en «Notificaciones automáticas a los cuidadores». Los botones de esta sección siguen abriendo WhatsApp, el correo o el marcador del teléfono a mano; **WhatsApp automático todavía no está implementado**.

## Estado de verificación

Probado con el servidor integrado de PHP 8.2 (XAMPP) y MariaDB 10.4 usando el **esquema de prueba**: los seis endpoints, los filtros, el CSV, la actualización automática (una fila insertada en MySQL aparece en el dashboard en ~5 s) y el comportamiento ante MySQL apagado.
**Notificaciones:** probadas con PHPMailer 7.2.0 contra un servidor SMTP local (autenticación incluida) y contra MariaDB de prueba, con el almacén SQLite y con la tabla MySQL propuesta: vista previa y modo demostración, envío real, control de duplicados, reintentos con espera y agotamiento, destinatarios no autorizados, negativa a enviar sin política de destinatarios, hook con el SMTP caído (el script que lo llama sigue normal), candado de worker único, ausencia de la contraseña en logs, base de datos y correos, y el recorrido completo alerta nueva → correo → estado en el dashboard.

**Pendiente:** probarlo contra la base de datos real del equipo (por las suposiciones de la sección 9) y con el ESP32 enviando datos reales; bajo Apache/XAMPP (`http://localhost/vitalia/…`); el envío con un proveedor SMTP real (Gmail, Outlook…); la tarea programada de Windows; el hook bajo Apache + `mod_php`; y el sonido en otros navegadores (se verificó que se genera el tono, no que se escuche en cada equipo).

## Solución de problemas

| Síntoma | Causa probable |
|---|---|
| Pantalla con «No se pudieron cargar los datos» en modo demostración | Abriste `index.html` con doble clic. Usa un servidor local (paso 2) |
| `config_missing` | Falta `api/config.php` (paso 4) |
| `db_unavailable` | MySQL apagado o credenciales incorrectas en `api/config.php` |
| `db_error` | Una tabla o columna no existe con ese nombre. Revisa `api/schema.php` y activa `'debug' => true` |
| «Sin datos recientes» aunque el ESP32 envía | La hora de `fecha`/`hora` en la base no coincide con la de MySQL (zona horaria), o `staleAfterMinutes` es menor que el intervalo de envío |
| Las alertas no cuentan como pendientes | Los valores de `alerta.estado` no coinciden con `alerts.pendingValues` en `config.js` |
| El worker dice «Falta api/config.php» | Las credenciales de MySQL se leen de `api/config.php` (paso 4) |
| El worker dice «el envío real exige definir a quién se puede escribir» | Con `mode = 'smtp'` elige `test_recipient`, `allowed_emails`/`allowed_domains` o `allow_all_caregivers` |
| `Error SMTP: Imposible conectar` | `smtp.host`/`port`/`encryption` incorrectos, firewall, o el servidor no está activo (`node tools/smtp-sink.mjs` para pruebas) |
| `Error SMTP: Imposible autentificar` | Usuario o contraseña incorrectos. Con Gmail usa una contraseña de aplicación |
| El worker no encuentra alertas nuevas | Son de hace más de `alerts.max_age_minutes`, ya están revisadas (`alerts.skip_states`) o `alerta.fecha`/`hora` están vacías |
| Todo aparece como «omitida» | Los cuidadores no tienen correo válido o no están en la lista de autorizados |
| El dashboard no muestra el estado de envío | Falta `notifier/config.php`, o `state_store` es `mysql` y la tabla `notificacion` no existe |
| No suena la alerta | El sonido está desactivado (botón de altavoz), el volumen en 0, o el navegador lo bloquea hasta que hagas clic en la página |
| El dashboard (Live Server) no alcanza la API de XAMPP | Son orígenes distintos: pon `'cors_allowed_origin' => 'http://127.0.0.1:5500'` en `api/config.php` y `api.baseUrl: 'http://localhost/vitalia/api'` en `config.js` |

## Subir a GitHub

```bash
git init -b main
git add .
git status        # comprueba que NO aparezcan api/config.php ni notifier/config.php
git commit -m "Vitalia: dashboard de monitoreo IoT"
git remote add origin https://github.com/<usuario>/<repositorio>.git
git push -u origin main
```

No subas credenciales, contraseñas ni datos personales reales. Todos los datos de este repositorio son ficticios.

## Licencias de terceros

Chart.js (MIT), Inter (SIL OFL 1.1), Lucide (ISC). Detalle en [`dashboard/vendor/LICENSES.md`](dashboard/vendor/LICENSES.md). PHPMailer 7.2.0 (LGPL 2.1) en `notifier/vendor/phpmailer/` con su `LICENSE`.
