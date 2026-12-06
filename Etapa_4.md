# TC1004B.501 Implementación de Internet de las Cosas
**Cierre Reto Etapa 4 — Examen Argumentativo y Documentación Vitalia**

* **Equipo 2:**
* Nazaret Rayas Chávez (A01798718)
* Miguel Ángel De la Peña Jiménez (A01799316)
* Juan Pablo Amezcua Arroyo (A01799531)
* **Profesor:**
* David Higuera Rosales
* **Institución:**
* Tecnológico de Monterrey, Campus Estado de México

---

## 01. Introducción
> *Nota del documento original: El párrafo de introducción debe de abarcar todo lo relacionado al documento para dar CONTEXTO de la información del documento.*

---

## 02. Antecedentes
La problemática que aborda este reto radica en la vulnerabilidad de los adultos mayores y personas dependientes que viven solas o requieren monitoreo constante. De acuerdo con el Instituto Nacional de Salud Pública (INSP, 2023) casi 1 de cada 5 personas de 60 años o más en México reportó haber sufrido al menos una caída en los últimos 12 meses. Debido a la falta de supervisión médica continua, los adultos mayores enfrentan incidentes críticos (como caídas, arritmias o episodios de fiebre) que suelen pasar desapercibidos durante horas, retrasando la atención oportuna e incrementando el riesgo de complicaciones graves o fatales.

Actualmente existen alternativas comerciales de monitoreo, como botones de emergencia o dispositivos inteligentes; sin embargo, muchos dependen de que el usuario esté consciente para activarlos manualmente o representan un costo elevado para gran parte de la población. Persiste, por tanto, la necesidad de contar con sistemas accesibles que detecten anomalías y alerten de forma autónoma cuando el paciente no puede pedir ayuda por sí mismo. Ante este escenario, surge la siguiente pregunta de investigación: **Si una persona se encuentra en peligro cuando está sola, ¿cómo se entera su cuidador de manera inmediata?**

---

## 03. Objetivos

### a. Objetivo General
Diseñar, construir y validar un sistema integral de monitoreo biomédico basado en el Internet de las Cosas (IoT) que parte del desarrollo de un circuito electrónico portátil (*wearable*) con microcontrolador ESP-32, para adquirir, transmitir vía WiFi/MQTT, almacenar y visualizar en tiempo real variables fisiológicas (como lo son la oximetría, frecuencia cardíaca, temperatura corporal y detección de caídas) de adultos mayores y personas vulnerables que viven solas, permitiendo disparar alertas automáticas ante anomalías sin requerir intervención del usuario.

### b. Objetivos Específicos
* **Integrar el hardware y circuito electrónico base:** Diseñar y ensamblar el circuito del prototipo portátil utilizando un microcontrolador ESP-32 acoplado a sensores biomédicos (sensor de frecuencia cardiaca y saturación de oxígeno en la sangre MAX30102, sensor de temperatura DS18B20 y acelerómetro MPU-6050), junto con su etapa de alimentación y carcasa ergonómica, asegurando la lectura automática y continua de las variables físicas.
* **Implementar la transmisión de datos en red:** Programar el microcontrolador para empaquetar las lecturas biomédicas en formato JSON y transmitirlas de manera inalámbrica mediante conectividad WiFi y el protocolo MQTT hacia un broker utilizando tópicos diferenciados.
* **Diseñar y crear la base de datos no relacional:** Construir e implementar una base de datos orientada a series de tiempo conectada al broker MQTT, estructurando las colecciones o buckets necesarios para almacenar, organizar y consultar el historial completo de los registros biomédicos enviados por el dispositivo.
* **Desarrollar la interfaz de visualización, consulta y alertas:** Crear un tablero de control (dashboard en Grafana o Node-RED) enlazado a la base de datos y consultable de forma remota desde computadora o dispositivo móvil, que permita revisar el historial de registros mediante al menos cinco indicadores clave y active alarmas automáticas ante mediciones fuera de rango o caídas.

---

## 04. Alcance
El proyecto **Vitalia** abarca el diseño, construcción e integración funcional de un prototipo portátil (*wearable*) basado en Internet de las Cosas (IoT) para el monitoreo remoto de variables biomédicas y detección de eventos críticos en adultos mayores.

### Dentro del alcance del proyecto:
* **Hardware y adquisición de datos:** Integración electrónica mediante un microcontrolador ESP32 acoplado a sensores de temperatura (DS18B20), frecuencia cardíaca y oximetría (MAX30102/MAX30105) y aceleración/giroscopio (MPU6050), alimentado de forma autónoma por batería LiPo y alojado en una carcasa impresa en 3D.
* **Conectividad y procesamiento:** Transmisión inalámbrica vía Wi-Fi mediante el protocolo MQTT hacia un broker local (Mosquitto) en formato JSON, utilizando Node-RED para la recepción, procesamiento y enrutamiento de mensajes.
* **Almacenamiento estructurado:** Diseño e implementación de una base de datos relacional en MySQL (`vitalia`) para el registro histórico de pacientes, cuidadores, dispositivos, mediciones biomédicas y alertas.
* **Visualización y notificaciones:** Desarrollo de una interfaz web (*Vitalia Monitor*) y tableros en Grafana para consultar el estado en tiempo real, el historial de registros mediante cinco indicadores clave y la generación de alertas de prueba controladas desde Node-RED.

### Limitaciones y elementos fuera del alcance actual:
* **Validez clínica:** El prototipo tiene fines académicos y demostrativos; las mediciones y umbrales configurados no cuentan con certificación médica ni sustituyen equipos clínicos profesionales.
* **Fabricación de PCB:** Se entrega el diseño esquemático y de pistas en Fritzing, pero el ensamblaje físico actual se realizó sobre protoboard/cableado directo dentro de la carcasa.
* **Automatización completa de alertas y pruebas en campo:** La detección automática de caídas mediante algoritmos en tiempo real y el despliegue en un servidor en la nube con pruebas en pacientes reales quedan planteados como trabajo a futuro.

---

## 05. Desarrollo

### a. Administración del proyecto

#### i. Diagrama de Gantt
*(Referencia: Figuras 1-3. Diagrama de Gantt utilizado para planificar, organizar y dar seguimiento a las tareas del proyecto Vitalia).*

El diagrama de Gantt muestra cómo se organizó el tiempo del proyecto Vitalia, del **1 de octubre al 3 de diciembre de 2026**. Cada fila es una actividad y cada barra horizontal indica cuándo empezó y cuándo terminó. El proyecto se dividió en cuatro etapas, cada una con su color, y cerró con la presentación final como hito, marcado con un rombo.

* **Etapa 1 (01/10/26 – 05/10/26 | 5 días):** Se plantearon las bases del proyecto: la propuesta, la identificación de sensores y el charter.
* **Etapa 2 (06/10/26 – 11/11/26 | 37 días):** Se creó la base de datos con su diagrama relacional, se programaron los sensores para leerlos en el Serial Monitor de Arduino y se ensambló el circuito.
* **Etapa 3 (12/11/26 – 29/11/26 | 18 días):** Se integraron las partes del sistema. Se hizo la impresión 3D del prototipo, el dashboard web y la configuración del broker para comunicar el dashboard con la base de datos. También se conectaron las APIs de alarmas, se armó el flujo en Node-RED y se conectó la pila para que el prototipo fuera portátil.
* **Etapa 4 (30/11/26 – 03/12/26 | 4 días):** Fue el cierre: la presentación en Canva, el montaje del circuito en la pieza 3D y la simulación de Vitalia.
* **Hito Final (03/12/26):** Presentación final de Vitalia.

#### ii. Trello
*(Referencia: Figura 4. Tableros de Trello para organizar tareas, proyectos y flujos de trabajo del proyecto Vitalia).*

En Trello se hizo un tablero llamado **"Proyecto Vitalia"** para dar seguimiento a las tareas. Cada etapa es una lista y cada actividad es una tarjeta con su descripción y su fecha de entrega. Las tarjetas tienen etiquetas del color de su etapa (azul, verde, naranja y rojo), y la presentación final va en morado. Todas las tarjetas están marcadas como completadas, así que el tablero muestra que se cumplieron todas las entregas.

---

### b. Base de datos

#### i. Diagrama Entidad-Relación
*(Referencia: Figura 5. Diagrama Entidad-Relación de la Base de Datos Vitalia).*

Entidades principales y cardinalidades:
* `CUIDADOR` (N) $\leftrightarrow$ `CUIDA` (N:M) $\leftrightarrow$ `ADULTOMAYOR` (N)
* `ADULTOMAYOR` (1) $\rightarrow$ `USA` (1:N) $\rightarrow$ `DISPOSITIVO` (N)
* `DISPOSITIVO` (1) $\rightarrow$ `GENERA` (1:N) $\rightarrow$ `ALERTA` (N)
* `DISPOSITIVO` (1) $\rightarrow$ `INTEGRA_TEMP` (1:N) $\rightarrow$ `TEMPERATURA` (1) $\rightarrow$ `REGISTRA_T` (1:N) $\rightarrow$ `MEDICIONTEMPERATURA` (N)
* `DISPOSITIVO` (1) $\rightarrow$ `INTEGRA_RITMO` (1:N) $\rightarrow$ `RITMOCARDIACO` (1) $\rightarrow$ `REGISTRA_R` (1:N) $\rightarrow$ `MEDICIONRITMOCARDIACO` (N)
* `DISPOSITIVO` (1) $\rightarrow$ `INTEGRA_MOV` (1:N) $\rightarrow$ `MOVIMIENTO` (1) $\rightarrow$ `REGISTRA_M` (1:N) $\rightarrow$ `MEDICIONMOVIMIENTO` (N)

#### ii. Modelo relacional

* **`adultomayor`**: Almacena los datos generales de los pacientes monitoreados.

| Columna | Tipo de Dato | Llave / Extra | Descripción |
| :--- | :--- | :--- | :--- |
| `idAdultoMayor` | `INT(11)` | `PK` | Identificador único del adulto mayor |
| `nombre` | `VARCHAR(60)` | `NOT NULL` | Nombre(s) del paciente |
| `apellidos` | `VARCHAR(100)` | `NOT NULL` | Apellidos del paciente |
| `fechaNacimiento` | `DATE` | `NOT NULL` | Fecha de nacimiento |
| `telefono` | `VARCHAR(15)` | `NULL` | Teléfono de contacto |

* **`cuidador`**: Registra a los familiares o responsables encargados del seguimiento.

| Columna | Tipo de Dato | Llave / Extra | Descripción |
| :--- | :--- | :--- | :--- |
| `idCuidador` | `INT(11)` | `PK` | Identificador único del cuidador |
| `nombre` | `VARCHAR(50)` | `NOT NULL` | Nombre(s) del cuidador |
| `apellidos` | `VARCHAR(100)` | `NOT NULL` | Apellidos del cuidador |
| `telefono` | `VARCHAR(15)` | `NULL` | Teléfono de contacto |
| `correo` | `VARCHAR(105)` | `NULL` | Correo electrónico para notificaciones |

* **`cuida`**: Tabla asociativa que resuelve la relación muchos a muchos ($N:M$) entre adultos mayores y cuidadores.

| Columna | Tipo de Dato | Llave / Extra | Descripción |
| :--- | :--- | :--- | :--- |
| `idAdultoMayor` | `INT(11)` | `PK, FK` | Referencia a `adultomayor(idAdultoMayor)` |
| `idCuidador` | `INT(11)` | `PK, FK` | Referencia a `cuidador(idCuidador)` |
| `parentesco` | `VARCHAR(40)` | `NULL` | Relación familiar o rol (ej. Hija, Enfermero) |

* **`dispositivo`**: Representa el hardware wearable (ESP32) asignado a cada adulto mayor.

| Columna | Tipo de Dato | Llave / Extra | Descripción |
| :--- | :--- | :--- | :--- |
| `idDispositivo` | `INT(11)` | `PK` | Identificador único del dispositivo |
| `mac` | `VARCHAR(17)` | `NOT NULL` | Dirección MAC física del microcontrolador |
| `modelo` | `VARCHAR(50)` | `NULL` | Modelo o identificador del wearable |
| `idAdultoMayor` | `INT(11)` | `FK` | Referencia a `adultomayor(idAdultoMayor)` |
| `fechaAsignacion` | `DATE` | `NULL` | Fecha en que se vinculó al paciente |

* **`temperatura`**: Catálogo de sensores físicos de temperatura integrados en cada dispositivo.

| Columna | Tipo de Dato | Llave / Extra | Descripción |
| :--- | :--- | :--- | :--- |
| `idTemperatura` | `INT(11)` | `PK` | Identificador único del sensor |
| `modelo` | `VARCHAR(50)` | `NULL` | Modelo del sensor (ej. DS18B20) |
| `idDispositivo` | `INT(11)` | `FK` | Referencia a `dispositivo(idDispositivo)` |

* **`ritmocardiaco`**: Catálogo de sensores ópticos de frecuencia cardíaca y oximetría integrados en cada dispositivo.

| Columna | Tipo de Dato | Llave / Extra | Descripción |
| :--- | :--- | :--- | :--- |
| `idRitmoCardiaco` | `INT(11)` | `PK` | Identificador único del sensor |
| `modelo` | `VARCHAR(50)` | `NULL` | Modelo del sensor (ej. MAX30102) |
| `idDispositivo` | `INT(11)` | `FK` | Referencia a `dispositivo(idDispositivo)` |

* **`movimiento`**: Catálogo de acelerómetros/giroscopios integrados en cada dispositivo.

| Columna | Tipo de Dato | Llave / Extra | Descripción |
| :--- | :--- | :--- | :--- |
| `idMovimiento` | `INT(11)` | `PK` | Identificador único del sensor |
| `modelo` | `VARCHAR(50)` | `NULL` | Modelo del sensor (ej. MPU6500) |
| `idDispositivo` | `INT(11)` | `FK` | Referencia a `dispositivo(idDispositivo)` |

* **`mediciontemperatura`**: Histórico de lecturas térmicas capturadas por el sensor.

| Columna | Tipo de Dato | Llave / Extra | Descripción |
| :--- | :--- | :--- | :--- |
| `idMedicionTemp` | `INT(11)` | `PK, AUTO_INCREMENT` | Identificador único autoincremental de lectura |
| `temperatura` | `DECIMAL(5,2)` | `NOT NULL` | Temperatura registrada en $^{\circ}\text{C}$ |
| `idTemperatura` | `INT(11)` | `FK` | Referencia a `temperatura(idTemperatura)` |
| `fecha` | `DATE` | `NOT NULL` | Fecha del registro |
| `hora` | `TIME` | `NOT NULL` | Hora del registro |
| `origenDato` | `ENUM('ejemplo','real','simulado')` | `DEFAULT 'real'` | Etiqueta de origen para distinguir pruebas y demo |

* **`medicionritmocardiaco`**: Histórico de lecturas de pulso y saturación de oxígeno.

| Columna | Tipo de Dato | Llave / Extra | Descripción |
| :--- | :--- | :--- | :--- |
| `idMedicionRitmo` | `INT(11)` | `PK, AUTO_INCREMENT` | Identificador único autoincremental de lectura |
| `frecuenciaCardiaca` | `SMALLINT(6)` | `NULL` | Latidos por minuto ($\text{lpm}$) |
| `spo2` | `DECIMAL(5,2)` | `NULL` | Porcentaje de saturación de oxígeno ($\%$) |
| `idRitmoCardiaco` | `INT(11)` | `FK` | Referencia a `ritmocardiaco(idRitmoCardiaco)` |
| `fecha` | `DATE` | `NOT NULL` | Fecha del registro |
| `hora` | `TIME` | `NOT NULL` | Hora del registro |
| `origenDato` | `ENUM('ejemplo','real','simulado')` | `DEFAULT 'real'` | Etiqueta de origen para distinguir pruebas y demo |

* **`medicionmovimiento`**: Histórico de aceleración en eje $Z$ junto con su clasificación discreta para detección de caídas.

| Columna | Tipo de Dato | Llave / Extra | Descripción |
| :--- | :--- | :--- | :--- |
| `idMedicionMov` | `INT(11)` | `PK, AUTO_INCREMENT` | Identificador único autoincremental de lectura |
| `movimiento` | `FLOAT` | `NOT NULL` | Aceleración numérica del eje $Z$ (para Grafana) |
| `clasificacion` | `VARCHAR(30)` | `DEFAULT 'sin_evento'` | Etiqueta de evento (`sin_evento` o `posible_caida`) |
| `idMovimiento` | `INT(11)` | `FK` | Referencia a `movimiento(idMovimiento)` |
| `fecha` | `DATE` | `NOT NULL` | Fecha del registro |
| `hora` | `TIME` | `NOT NULL` | Hora del registro |
| `origenDato` | `ENUM('ejemplo','real','simulado')` | `DEFAULT 'real'` | Etiqueta de origen para distinguir pruebas y demo |

* **`alerta`**: Registro centralizado de eventos anómalos, posibles caídas y desconexiones del wearable.

| Columna | Tipo de Dato | Llave / Extra | Descripción |
| :--- | :--- | :--- | :--- |
| `idAlerta` | `INT(11)` | `PK` | Identificador único de la alerta |
| `idDispositivo` | `INT(11)` | `FK` | Referencia a `dispositivo(idDispositivo)` |
| `sensor` | `ENUM('temperatura','ritmocardiaco','movimiento','dispositivo')` | `NOT NULL` | Origen físico o de conectividad que disparó la alerta |
| `fecha` | `DATE` | `NOT NULL` | Fecha del evento |
| `hora` | `TIME` | `NOT NULL` | Hora del evento |
| `tipoAlerta` | `VARCHAR(100)` | `NOT NULL` | Título corto o categoría de la alerta |
| `descripcion` | `VARCHAR(255)` | `NULL` | Detalle descriptivo del evento |
| `estado` | `VARCHAR(20)` | `DEFAULT 'Pendiente'` | Estado de seguimiento (`Pendiente`, `Atendida`) |
| `esExperimental` | `TINYINT(1)` | `DEFAULT 1` | Bandera ($1 = \text{experimental/demo}$, $0 = \text{producción}$) |
| `fechaRevision` | `DATETIME` | `NULL` | Marca de tiempo en que un cuidador atendió la alerta |
| `origenDato` | `ENUM('ejemplo','real','simulado')` | `DEFAULT 'real'` | Etiqueta de origen para distinguir pruebas y demo |

#### iii. Base de datos física - Diagrama generado por phpMyAdmin
*(Referencia: Figura 6. Diagrama generado por phpMyAdmin para la base de datos `vitalia_prueba`).*

#### iv. Consultas a la Base de datos - SQL

* **Inserción de lecturas de temperatura (ejecutada desde Node-RED):**
```sql
INSERT INTO mediciontemperatura (temperatura, idTemperatura, fecha, hora, origenDato)
VALUES (24.88, 1, CURDATE(), CURTIME(), 'real');
```

* **Inserción de lecturas de frecuencia cardíaca y saturación de oxígeno:**
```sql
INSERT INTO medicionritmocardiaco (frecuenciaCardiaca, spo2, idRitmoCardiaco, fecha, hora, origenDato)
VALUES (71, 96.50, 1, CURDATE(), CURTIME(), 'real');
```

* **Consulta de historial reciente de temperatura por adulto mayor (utilizada por la API del Dashboard):**
```sql
SELECT a.nombre, a.apellidos, d.modelo AS dispositivo, mt.temperatura, mt.fecha, mt.hora
FROM mediciontemperatura mt
INNER JOIN temperatura t ON mt.idTemperatura = t.idTemperatura
INNER JOIN dispositivo d ON t.idDispositivo = d.idDispositivo
INNER JOIN adultomayor a ON d.idAdultoMayor = a.idAdultoMayor
WHERE a.idAdultoMayor = 1
ORDER BY mt.fecha DESC, mt.hora DESC
LIMIT 30;
```

* **Consulta de alertas pendientes y cuidadores asignados para notificación:**
```sql
SELECT al.idAlerta, al.tipoAlerta, al.descripcion, al.fecha, al.hora, al.estado,
       am.nombre AS paciente, c.nombre AS cuidador, c.telefono, c.correo
FROM alerta al
INNER JOIN dispositivo d ON al.idDispositivo = d.idDispositivo
INNER JOIN adultomayor am ON d.idAdultoMayor = am.idAdultoMayor
INNER JOIN cuida cu ON am.idAdultoMayor = cu.idAdultoMayor
INNER JOIN cuidador c ON cu.idCuidador = c.idCuidador
WHERE al.estado = 'Pendiente'
ORDER BY al.fecha DESC, al.hora DESC;
```

#### v. Pantallas del programa de consulta de datos históricos

* **Temperatura (`mediciontemperatura` - 1191 filas):**

| Temperatura ($^{\circ}\text{C}$) (`temperatura`) | ID sensor (`idTemperatura`) | Fecha (`fecha`) | Hora (`hora`) |
| :---: | :---: | :---: | :---: |
| 25.44 | 1 | 2026-12-01 | 15:49:03 |
| 25.38 | 1 | 2026-12-01 | 15:48:58 |
| 25.44 | 1 | 2026-12-01 | 15:48:53 |
| 25.5 | 1 | 2026-12-01 | 15:48:48 |
| 25.5 | 1 | 2026-12-01 | 15:48:43 |
| 25.56 | 1 | 2026-12-01 | 15:48:38 |
| 25.63 | 1 | 2026-12-01 | 15:48:33 |
| 25.63 | 1 | 2026-12-01 | 15:48:28 |
| 25.69 | 1 | 2026-12-01 | 15:48:23 |
| 25.69 | 1 | 2026-12-01 | 15:48:18 |
| 25.69 | 1 | 2026-12-01 | 15:48:13 |
| 25.69 | 1 | 2026-12-01 | 15:48:08 |
| 25.63 | 1 | 2026-12-01 | 15:48:03 |
| 25.63 | 1 | 2026-12-01 | 15:47:58 |
| 25.63 | 1 | 2026-12-01 | 15:47:53 |
| 25.63 | 1 | 2026-12-01 | 15:47:48 |
| 25.63 | 1 | 2026-12-01 | 15:47:43 |
| 25.56 | 1 | 2026-12-01 | 15:47:38 |
| 25.56 | 1 | 2026-12-01 | 15:47:33 |

* **Frecuencia cardíaca y $\text{SpO}_2$ (`medicionritmocardiaco` - 17 filas):**

| Frecuencia cardíaca ($\text{BPM}$) (`frecuenciaCardiaca`) | $\text{SpO}_2$ ($\%$) (`spo2`) | ID sensor (`idRitmoCardiaco`) | Fecha (`fecha`) | Hora (`hora`) |
| :---: | :---: | :---: | :---: | :---: |
| 88 | 97 | 1 | 2026-12-01 | 15:46:18 |
| 65 | 99 | 1 | 2026-12-01 | 15:30:57 |
| 88 | 97 | 1 | 2026-12-01 | 15:30:52 |
| 68 | 97 | 1 | 2026-12-01 | 15:30:47 |
| 75 | 96 | 1 | 2026-12-01 | 15:30:42 |
| 107 | 96 | 1 | 2026-12-01 | 15:30:37 |
| 136 | 96 | 1 | 2026-12-01 | 15:30:32 |
| 100 | 97 | 1 | 2026-12-01 | 15:30:27 |
| 125 | 82 | 1 | 2026-12-01 | 14:36:17 |
| 150 | 85 | 1 | 2026-12-01 | 14:36:12 |
| 107 | 94 | 1 | 2026-12-01 | 14:36:07 |
| 125 | 79 | 1 | 2026-12-01 | 14:36:02 |
| 100 | 89 | 1 | 2026-12-01 | 14:35:57 |
| 107 | 97 | 1 | 2026-12-01 | 14:18:22 |
| 93 | 94 | 1 | 2026-12-01 | 14:18:17 |
| 125 | 88.5 | 1 | 2026-11-30 | 20:11:55 |
| 78 | 97.5 | 1 | 2026-11-30 | 20:10:46 |

* **Movimiento (`medicionmovimiento` - 1106 filas):**

| Movimiento (`movimiento`) | ID sensor (`idMovimiento`) | Fecha (`fecha`) | Hora (`hora`) |
| :---: | :---: | :---: | :---: |
| -7.08923 | 1 | 2026-12-01 | 15:49:03 |
| -7.12514 | 1 | 2026-12-01 | 15:48:58 |
| -7.0605 | 1 | 2026-12-01 | 15:48:53 |
| -7.04135 | 1 | 2026-12-01 | 15:48:48 |
| -7.14669 | 1 | 2026-12-01 | 15:48:43 |
| -7.05571 | 1 | 2026-12-01 | 15:48:38 |
| -7.15627 | 1 | 2026-12-01 | 15:48:33 |
| -7.12514 | 1 | 2026-12-01 | 15:48:28 |
| -7.13472 | 1 | 2026-12-01 | 15:48:23 |
| -7.1012 | 1 | 2026-12-01 | 15:48:18 |
| -7.08684 | 1 | 2026-12-01 | 15:48:13 |
| -7.1012 | 1 | 2026-12-01 | 15:48:08 |
| -7.1012 | 1 | 2026-12-01 | 15:48:03 |
| -7.15148 | 1 | 2026-12-01 | 15:47:58 |
| -7.07008 | 1 | 2026-12-01 | 15:47:53 |
| -7.13712 | 1 | 2026-12-01 | 15:47:48 |
| -7.10839 | 1 | 2026-12-01 | 15:47:43 |
| -7.12993 | 1 | 2026-12-01 | 15:47:38 |
| -7.13233 | 1 | 2026-12-01 | 15:47:33 |

---

### c. Arquitectura y diseño de la aplicación

#### i. Fuente (Sensores utilizados)
* **Figura I. MAX30105:** Es un sensor óptico con LEDs rojo, infrarrojo y verde, y un fotodetector. Mide la luz que refleja la sangre en el dedo y, con eso, calcula la frecuencia cardiaca y la saturación de oxígeno ($\text{SpO}_2$). En Vitalia detecta ritmos cardíacos u oxigenación fuera de rango.
* **Figura II. MPU6050 (GY-521):** Junta un acelerómetro y un giroscopio de 3 ejes para medir movimiento y orientación. En Vitalia detecta caídas a partir de cambios bruscos de aceleración y de posición, y entonces envía una alerta al cuidador.
* **Figura III. DS18B20:** Es un sensor digital de temperatura. En Vitalia se mide la temperatura.

#### ii. Información (Diagramas en Fritzing)
* **Breadboard (Figura IV):** Muestra el armado físico del circuito sobre la protoboard. El MAX30105 y el MPU6050 comparten el bus $\text{I}^2\text{C}$ (`SDA` y `SCL`) del ESP32, y el DS18B20 va a un pin digital con su resistencia ($4.7\,\text{k}\Omega$). Todos se alimentan a $3.3\,\text{V}$ con tierra común, y la pila hace al prototipo portátil.
* **Esquemático (Figura V):** Representa el mismo circuito con símbolos electrónicos, así las conexiones eléctricas se ven más claras y es más fácil revisar errores.
* **PCB (Figura VI):** Muestra cómo quedaría el circuito en una placa impresa, con pistas de cobre en lugar de cables. Una placa así es más compacta y resistente, ideal para un dispositivo portátil.

#### iii. Procesamiento, conectividad y transmisión (Comunicación a través de la red)
La información de *Vitalia Monitor* sigue el siguiente flujo:

$$\text{Sensores} \rightarrow \text{ESP32} \rightarrow \text{Wi-Fi} \rightarrow \text{MQTT} \rightarrow \text{Node-RED} \rightarrow \text{MySQL} \rightarrow \text{Dashboard y Grafana}$$

El ESP32 lee los sensores, organiza las mediciones en formato JSON y las envía de forma inalámbrica para que se procesen, se almacenen y se visualicen.

* **Broker MQTT:** Se utilizó un broker MQTT, **Mosquitto**, instalado en la computadora del sistema. El broker funciona como intermediario: recibe los mensajes que publica el ESP32 y los entrega a Node-RED, que está suscrito al mismo tópico.
* **Protocolo de servicio de mensajería:** Se utilizó **MQTT**, un protocolo ligero de publicación/suscripción ideal para dispositivos IoT. El ESP32 publica sus datos en el tópico `reto2026/vitalia01/data`, donde `vitalia01` identifica al dispositivo. Cada mensaje contiene, en formato JSON, la temperatura, los valores de aceleración y, cuando la lectura es válida, la frecuencia cardíaca y la $\text{SpO}_2$.
* **Protocolo de red para el flujo de datos:** El ESP32 se conecta a la red local mediante Wi-Fi, y MQTT funciona sobre TCP/IP. Gracias a esto, los datos viajan del prototipo a la computadora sin necesidad del cable USB. Después, Node-RED recibe los mensajes con un nodo de suscripción MQTT, prepara las mediciones y las guarda en la base de datos MySQL `vitalia_prueba`.
* **Evidencias de programas y pruebas de la integración:** Se comprobó que el ESP32 se conectaba a la red Wi-Fi y publicaba los mensajes MQTT, que Node-RED los recibía y los guardaba en MySQL, y que los datos se mostraban en el dashboard y en Grafana. También se verificó que el dispositivo seguía enviando datos alimentado únicamente por la batería LiPo, sin conexión USB a la computadora.

**Salida del Monitor Serial (Figura VII):**
```text
=== WIFI CONECTADO ===
IP del ESP32: 10.48.63.186
IP del servidor MQTT: 192.168.100.30
Estado WiFi: 3
WIFI CONECTADO
IP ESP32: 10.48.63.186

=== VITALIA MONITOR ===
Temperatura: 21.06 C
Aceleracion X: 9.86
Aceleracion Y: -0.75
Aceleracion Z: -1.35
Dedo: SI
BPM estimados: 125
SpO2 estimada: NO DISPONIBLE
=======================

=== JSON VITALIA ===
{"device_id":"vitalia01","ts":1796264618,"temp_c":21.0625,"accel_z":-1.347936,"hr":125,"spo2":null,"alarm":false}
JSON PUBLICADO POR MQTT
=======================
DEDO RETIRADO
```
*(Referencia: Figura VIII. Flujo en Node-RED para recibir, procesar y almacenar las mediciones; Figura IX. Registros de las mediciones almacenados en MySQL).*

#### iv. Visualización
Para la visualización se desarrolló la interfaz web **Vitalia Monitor**, accesible desde cualquier navegador, que consulta los registros guardados en la base de datos MySQL. Además, se utilizó **Grafana** para representar las mediciones en gráficas y observar cómo cambian con el tiempo.

El dashboard muestra cinco indicadores principales (Figuras X y XI):
1. **Temperatura corporal:** Medida con el sensor DS18B20; permite identificar posibles episodios de fiebre o hipotermia.
2. **Frecuencia cardíaca:** Pulsaciones por minuto ($\text{BPM}$), estimada con el sensor óptico; permite detectar ritmos fuera del rango normal.
3. **Saturación de oxígeno ($\text{SpO}_2$):** Estimación experimental obtenida con el mismo sensor óptico.
4. **Movimiento o aceleración:** Registrado con el acelerómetro; sus cambios bruscos son la base para la detección de caídas.
5. **Estado de alarmas:** Indica si existen eventos de alerta registrados.

Las mediciones solo se muestran cuando la lectura es válida; por ejemplo, la frecuencia cardíaca y la $\text{SpO}_2$ aparecen únicamente cuando el dedo está bien colocado sobre el sensor.

El sistema también cuenta con una sección de notificaciones y alarmas (Figura XII). Durante las pruebas se generaron alertas de forma controlada desde Node-RED: el evento se registró en la base de datos y apareció como notificación en la página web, lo que comprobó el funcionamiento de la parte digital del sistema de alertas. La detección automática de caídas y la generación autónoma de alarmas a partir de los sensores todavía no se han validado, por lo que las alertas mostradas corresponden a pruebas experimentales.

En conjunto, el dashboard y Grafana permiten al cuidador interpretar el estado del usuario de forma rápida: revisar los valores actuales, consultar el historial de mediciones y saber si se ha registrado alguna alerta.

---

## 06. Proyecto sustentable y Resultados

### a. Lo que logramos
Logramos que *Vitalia Monitor* funcionara como un sistema completo, desde la lectura de los sensores hasta la visualización de los datos:
* **Comunicación inalámbrica:** El ESP32 se conectó a Wi-Fi y envió las mediciones en formato JSON por MQTT al broker Mosquitto, sin depender del cable USB (Figura VII).
* **Procesamiento y almacenamiento:** Node-RED recibió los mensajes, los procesó y los guardó en la base de datos MySQL `vitalia_prueba` (Figuras VIII y IX).
* **Lectura de sensores:** El sistema registró cambios de temperatura y de aceleración al mover el prototipo. También obtuvo estimaciones de frecuencia cardíaca y $\text{SpO}_2$ cuando el dedo estaba bien colocado sobre el sensor óptico.
* **Visualización de indicadores:** El dashboard web muestra cinco indicadores: temperatura, frecuencia cardíaca, $\text{SpO}_2$, aceleración y estado de alarmas. Además permite consultar el historial y ver los datos en las gráficas de Grafana (Figuras X y XI).
* **Alertas:** Las alertas de prueba generadas desde Node-RED se guardaron en la base de datos y aparecieron como notificaciones en la página (Figura XII).
* **Portabilidad:** El prototipo funcionó con una batería LiPo (módulo de carga TP4056 y elevador de voltaje MT3608) y siguió enviando datos sin estar conectado a la computadora.
* **Prototipo físico:** Se fabricó una carcasa impresa en 3D para colocar el dispositivo en el antebrazo.

**Tabla 1. Resultados de las pruebas del sistema completo.**

| Prueba | Resultado |
| :--- | :--- |
| Conexión del ESP32 a Wi-Fi | Exitosa |
| Envío de datos por MQTT | Exitosa: mensajes publicados en el tópico `reto2026/vitalia01/data` |
| Recepción y almacenamiento ($\text{Node-RED} \rightarrow \text{MySQL}$) | Exitosa |
| Visualización en dashboard y Grafana | Exitosa |
| Lectura de temperatura y aceleración | Exitosa (la temperatura corresponde al ambiente) |
| Frecuencia cardíaca y $\text{SpO}_2$ | Parcial: depende de la colocación del dedo |
| Alertas de prueba desde Node-RED | Exitosa |
| Detección automática de caídas | No validada |
| Funcionamiento con batería | Exitosa, con caídas de voltaje por una soldadura defectuosa |

---

### b. Lo que no logramos
* **Tamaño del circuito:** El ESP32, los sensores, los cables, la batería y los módulos de alimentación ocupaban mucho espacio, así que no quedaron de forma compacta dentro de la carcasa impresa en 3D.
* **Sensor de temperatura:** El DS18B20 que usamos mide la temperatura del ambiente y no la corporal, por lo que sus lecturas no reflejan la temperatura real del usuario (Figura XIV: lecturas registradas entre $22.50\,^{\circ}\text{C}$ y $24.88\,^{\circ}\text{C}$ frente al rango normal de temperatura corporal de $36.1\text{–}37.2\,^{\circ}\text{C}$).
* **Soldadura de la batería:** Al soldar la pila, uno de los cables quedó mal soldado y eso provocaba caídas de voltaje en la alimentación del prototipo.
* **Alertas automáticas:** No logramos validar la detección automática de caídas. Las alertas que mostramos fueron pruebas generadas manualmente desde Node-RED.
* **Lecturas del sensor óptico:** La frecuencia cardíaca y la $\text{SpO}_2$ a veces tardaban en aparecer o no estaban disponibles cuando el dedo no estaba bien colocado.

---

### c. Trabajo a futuro
* **Reducir el tamaño del circuito:** Fabricar la PCB que propusimos en Fritzing para eliminar cables y lograr una carcasa más compacta y cómoda.
* **Medir la temperatura corporal:** Cambiar el DS18B20 por un sensor de contacto con la piel, como el MAX30205.
* **Mejorar la alimentación:** Rehacer las soldaduras de la batería, revisar el voltaje con un multímetro y agregar un interruptor, protección y aislamiento.
* **Detección automática de caídas:** Programar un algoritmo con los datos del acelerómetro que envíe alertas sin intervención manual.
* **Precisión de las mediciones:** Mejorar la estabilidad de las lecturas de frecuencia cardíaca y $\text{SpO}_2$.
* **Optimizar costos:** Elegir componentes más integrados y económicos; integrar todo en una PCB también reduce el material y el armado.
* **Pruebas con usuarios:** Evaluar la comodidad del dispositivo y qué tan claras son las alertas en uso real.

---

## 07. Costos y Análisis Financiero
El resumen financiero de Vitalia presenta la inversión total estimada para el desarrollo del proyecto, considerando los componentes electrónicos, la fabricación del prototipo, el desarrollo tecnológico y la infraestructura de software. El costo físico del dispositivo es de $\$922\text{ MXN}$, mientras que el desarrollo tecnológico representa una inversión de $\$13,200\text{ MXN}$. Adicionalmente, se contempla un margen del $10\%$ para posibles imprevistos, obteniendo una inversión total estimada de $\$15,534.20\text{ MXN}$.

En las **Tablas I-II** se desglosan los recursos necesarios para la construcción y el funcionamiento de Vitalia. Se consideran los componentes electrónicos, como el ESP32, los sensores de monitoreo, la batería y los módulos de alimentación, así como los materiales y recursos utilizados para la impresión 3D. También se contempla el tiempo invertido en el desarrollo del proyecto, estimado en $88\text{ horas-persona}$, con una tarifa de $\$150\text{ MXN}$ por hora. El uso de tecnologías gratuitas y de código abierto, como MySQL, Node-RED, Grafana y MQTT, permite reducir los costos de software e infraestructura del prototipo.

### Tabla I-II. Desglose de gastos

| Desarrollo tecnológico | Horas-persona | Costo (MXN) |
| :--- | :---: | :---: |
| Investigación y conceptualización | 5 | $\$750.00$ |
| Diseño del circuito electrónico | 8 | $\$1,200.00$ |
| Programación del ESP32 | 10 | $\$1,500.00$ |
| Integración y calibración de sensores | 8 | $\$1,200.00$ |
| Base de datos MySQL | 5 | $\$750.00$ |
| Desarrollo del dashboard web | 12 | $\$1,800.00$ |
| Integración de MQTT y Node-RED | 8 | $\$1,200.00$ |
| Configuración de Grafana | 5 | $\$750.00$ |
| Sistema de alertas | 5 | $\$750.00$ |
| Adaptación del modelo 3D | 3 | $\$450.00$ |
| Ensamblaje del prototipo | 4 | $\$600.00$ |
| Pruebas y corrección de errores | 10 | $\$1,500.00$ |
| Documentación técnica | 5 | $\$750.00$ |
| **Total desarrollo** | **88** | **$\$13,200.00$** |

| Software e infraestructura | Cantidad | Costo (MXN) |
| :--- | :---: | :---: |
| Arduino IDE | 1 | $\$0.00$ (Gratuito/local) |
| MySQL | 1 | $\$0.00$ (Gratuito/local) |
| Node-RED | 1 | $\$0.00$ (Gratuito/local) |
| Grafana OSS | 1 | $\$0.00$ (Gratuito/local) |
| MQTT | 1 | $\$0.00$ (Gratuito/local) |
| GitHub | 1 | $\$0.00$ (Gratuito/local) |
| Hosting gratuito | 1 | $\$0.00$ (Gratuito/local) |
| **Total software** | — | **$\$0.00$** |

### Tabla III. ROI proyección (Horizonte: 12 meses | MXN)

| Supuestos | Valor | Fuente / criterio |
| :--- | :---: | :--- |
| Inversión inicial | $\$14,122.00$ | Presupuesto: incluye prototipo inicial e imprevistos |
| Costo físico por unidad | $\$922.00$ | Presupuesto: electrónica e impresión |
| Mano de obra por unidad | $\$150.00$ | Supuesto: 1 hora de ensamblaje por unidad |
| Otros costos variables por unidad | $\$100.00$ | Supuesto: empaque, logística y otros |
| Precio de venta por unidad | $\$1,999.00$ | Supuesto ilustrativo, no precio de mercado validado |
| Costos fijos adicionales (12 meses) | — | Supuesto: modificar para hosting, soporte y marketing |

| Indicadores unitarios | Valor |
| :--- | :---: |
| Costo variable total | $\$1,172.00$ |
| Margen de contribución por unidad | $\$827.00$ |
| **Punto de equilibrio (unidades)** | **18** |

| Escenario | Unidades vendidas | Ingresos (MXN) | Costos variables | Beneficio neto | ROI |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Conservador** | 10 | $\$19,990.00$ | $\$11,720.00$ | $(\$5,852.00)$ | $-41.4\%$ |
| **Base** | 30 | $\$59,970.00$ | $\$35,160.00$ | $\$10,688.00$ | $75.7\%$ |
| **Optimista** | 50 | $\$99,950.00$ | $\$58,600.00$ | $\$27,228.00$ | $192.8\%$ |

El análisis del retorno de inversión permite evaluar la rentabilidad potencial de Vitalia en caso de comercializarse. Se propone un precio de venta de $\$1,999\text{ MXN}$ y un costo unitario de producción estimado de $\$1,172\text{ MXN}$, obteniendo un margen de contribución de $\$827\text{ MXN}$ por dispositivo. Bajo estos supuestos, se requiere vender 18–19 unidades para recuperar la inversión inicial. Se plantean tres escenarios de comercialización durante los primeros 12 meses: conservador, base y optimista. Estos resultados muestran el potencial económico del proyecto, aunque están sujetos a la validación del mercado, la demanda y los costos reales de comercialización.

---

## 08. Conclusiones individuales

### Juan Pablo Amezcua Arroyo
Después de todo lo que trabajamos durante este reto, creo que Vitalia fue uno de esos proyectos en los que realmente aprendí haciendo las cosas. Al principio teníamos una idea de lo que queríamos lograr, pero conforme fuimos avanzando me di cuenta de que hacer funcionar un sistema completo era mucho más complicado de lo que parecía. No solamente se trataba de conectar sensores y programar un ESP32, sino de conseguir que todos los componentes, programas y conexiones trabajaran juntos.

Algo que me llevo mucho de este proyecto fue aprender a resolver problemas que no esperábamos. Hubo momentos en los que los sensores funcionaban, pero no podíamos enviar los datos, o en los que la página ya estaba lista, pero todavía faltaba conectar todo correctamente. También tuvimos problemas con algunas soldaduras y con la alimentación de la batería. A veces era frustrante porque arreglábamos una cosa y aparecía otra, pero siento que justamente esas situaciones fueron las que más nos enseñaron.

Una de las partes que más me gustó fue ver cómo todo fue tomando forma. Empezamos haciendo pruebas desde Arduino y terminamos teniendo nuestro propio dashboard, una base de datos, gráficas y un prototipo físico que podía funcionar con batería. Para mí, lo más satisfactorio fue el día de la presentación, cuando finalmente pudimos mostrar cómo Vitalia enviaba las mediciones de manera inalámbrica y cómo estas aparecían en nuestro sistema. Después de tantos intentos y correcciones, ver que sí funcionaba fue una satisfacción enorme.

También creo que es importante reconocer que no conseguimos absolutamente todo lo que habíamos pensado al inicio. Por ejemplo, todavía nos faltó mejorar la precisión de algunas mediciones, hacer que el dispositivo fuera más compacto y desarrollar correctamente la detección automática de caídas. Sin embargo, siento que logramos construir una base bastante completa y entender qué necesitaríamos mejorar para que Vitalia pudiera convertirse en algo más funcional en el futuro.

En lo personal, este proyecto me ayudó a tener más paciencia, a buscar soluciones cuando algo no salía bien y a entender mejor cómo se conectan temas que habíamos visto por separado durante el semestre. También me hizo valorar el trabajo en equipo, porque cada parte que logramos completar fue importante para llegar al resultado final.

Al final, me quedo con la satisfacción de haber participado en un proyecto que pasó de ser una idea a convertirse en algo que pudimos construir, probar y presentar funcionando. Más allá de la calificación, creo que lo más valioso fue todo lo que aprendimos durante el proceso y saber que, aunque hubo muchos errores y complicaciones, conseguimos sacar adelante nuestro proyecto.

### Nazaret Rayas Chávez
El desarrollo de Vitalia fue una experiencia muy enriquecedora tanto a nivel académico como personal. Una de las partes que más disfruté fue el desarrollo de la base de datos, ya que es un área que me interesa mucho y en la que pude aplicar mis conocimientos para resolver una necesidad real. También disfruté trabajar en el circuito, algo que inicialmente no llamaba tanto mi atención, pero que terminó siendo una gran experiencia de aprendizaje. Durante el proceso cometimos algunos errores, especialmente al soldar los componentes, lo cual me enseñó a ser más paciente, trabajar con calma y entender que equivocarse también forma parte del aprendizaje.

Este proyecto me permitió conocer las diferentes áreas que conlleva desarrollar un producto IoT desde cero, desde la parte técnica hasta la perspectiva de negocios, la organización y la gestión de proyectos mediante herramientas como los diagramas de Gantt y Trello. Aprendí la importancia de trabajar en equipo, distribuir responsabilidades y mantener una buena comunicación para alcanzar un objetivo en común.

Algo que valoro mucho de esta experiencia fue poder implementar los conocimientos adquiridos en clase en un proyecto de esta magnitud. Aprendí mucho de cada uno de mis profesores en áreas como sistemas operativos, circuitos, usabilidad, bases de datos y negocios. Fue muy satisfactorio ver cómo los conocimientos de diferentes materias se complementaban para desarrollar un mismo producto. Asimismo, aprendí a ser más empática con el usuario, comprender sus necesidades y reconocer que desarrollar tecnología no consiste únicamente en hacer que algo funcione, sino en crear soluciones que realmente aporten valor a la vida de las personas.

También disfruté mucho poder expresar mi creatividad al desarrollar un producto desde cero, desde la conceptualización de la idea hasta la construcción del prototipo. Fue un proceso que requirió iniciativa, investigación, dedicación y disposición para aprender cosas que desconocía. La clase de implementación del internet de las cosas, me hizo reafirmar lo mucho que me gusta mi carrera. Me encanta que constantemente me reto a salir de mi zona de confort y que, a pesar de que en ocasiones no sepa cómo hacer algo, tenga que armarme de valor, confiar en mis capacidades y ponerme a investigar y practicar hasta conseguirlo. Me permitió darme cuenta de que no necesito saberlo todo desde el principio, sino tener la curiosidad y la determinación para aprender.

En conclusión, Vitalia fue un proyecto muy retador, pero también uno que disfruté mucho. Más allá del resultado final, me quedo con todos los aprendizajes, los errores que me ayudaron a mejorar y la satisfacción de haber contribuido a transformar una idea en un producto tangible con un propósito social. Termino esta experiencia con mayor confianza en mis capacidades, con nuevos conocimientos y con muchas ganas de seguir creando soluciones tecnológicas que generen un impacto positivo en mi sociedad y en mí.

### Miguel Ángel De la Peña Jiménez
*(Espacio reservado en el documento original).*

---

## 09. Presentación
* **Enlace a la presentación en Canva:** [https://canva.link/k7xuk0ue2l9nqb9](https://canva.link/k7xuk0ue2l9nqb9)

---

## 10. Referencias

### Inteligencia artificial
* Anthropic. (2026). *Claude* [Modelo de lenguaje de gran tamaño]. https://claude.ai/
* OpenAI. (2026). *ChatGPT* [Modelo de lenguaje de gran tamaño]. https://chatgpt.com/

### Problemática y justificación del proyecto
* Instituto Nacional de Salud Pública. (2024). *Encuesta Nacional de Salud y Nutrición Continua 2023*. https://ensanut.insp.mx/encuestas/ensanutcontinua2023/doctos/informes/ensanut_23_112024.pdf
* Organización Mundial de la Salud. (2026). *Caídas*. https://www.who.int/es/news-room/fact-sheets/detail/falls
* Instituto Mexicano del Seguro Social. (s. f.). *Caídas en el adulto mayor*. https://www.imss.gob.mx/salud-en-linea/caidas

### Componentes electrónicos y desarrollo del circuito
* Analog Devices. (2018). *MAX30102: High-sensitivity pulse oximeter and heart-rate sensor for wearable health* [Ficha técnica]. https://www.analog.com/en/products/max30102.html
* Analog Devices. (s. f.). *DS18B20: Programmable resolution 1-Wire digital thermometer* [Ficha técnica]. https://www.analog.com/media/en/technical-documentation/data-sheets/DS18B20.pdf
* TDK InvenSense. (s. f.). *MPU-6050* [Documentación técnica]. https://product.tdk.com/en/search/sensor/mortion-inertial/imu/info?part_no=MPU-6050
* Espressif Systems. (s. f.). *ESP32: Technical documentation*. https://docs.espressif.com/projects/esp-dev-kits/en/latest/esp32/resources.html

### Software, bases de datos y comunicación IoT
* Arduino. (s. f.). *Arduino language reference*. https://docs.arduino.cc/language-reference/
* Oracle Corporation. (s. f.). *MySQL documentation*. https://dev.mysql.com/doc/
* Node-RED. (s. f.). *Node-RED documentation*. https://nodered.org/docs/
* Grafana Labs. (s. f.). *MySQL data source documentation*. https://grafana.com/docs/grafana/latest/datasources/mysql/
* OASIS. (s. f.). *MQTT specification*. https://mqtt.org/mqtt-specification/
* Fritzing. (s. f.). *Fritzing: Electronics made easy* [Software de diseño electrónico]. https://fritzing.org/

### Gestión y organización del proyecto
* Atlassian. (s. f.). *Using Trello*. https://support.atlassian.com/trello/docs/using-trello/

### Referencias a los profesores
* (D. Higuera, elaboración del Reto, [agosto-diciembre], 2026).
* (B. Granados, sistemas digitales, [agosto-diciembre], 2026).
* (R. Martínez, base de datos y administración de proyecto, [agosto-diciembre], 2026).
* (A. Ortiz, sistemas operativos y usabilidad, [agosto-diciembre], 2026).

---

## 11. Declaración de uso de inteligencia artificial
Durante el desarrollo del proyecto Vitalia se utilizó **Claude** (Anthropic, 2026) como herramienta de apoyo para el desarrollo del frontend del dashboard web, incluyendo la estructura de la interfaz y la visualización de los datos. Asimismo, se utilizó **ChatGPT** (OpenAI, 2026) como herramienta de asistencia durante el montaje del circuito, la conexión de los sensores, la resolución de problemas técnicos y la integración de los diferentes componentes del sistema IoT. Las propuestas generadas por estas herramientas fueron revisadas y adaptadas por los integrantes del equipo durante el desarrollo del prototipo.

---

## 12. Agradecimientos
Agradecemos a nuestros profesores **David Higuera, Benito Granados, Roberto Martínez y Ariel Ortiz**, del Tecnológico de Monterrey, por compartir sus conocimientos, brindarnos asesoría y acompañarnos durante el desarrollo de Vitalia. Sus enseñanzas en las áreas de sistemas operativos, circuitos electrónicos, bases de datos, usabilidad y negocios fueron fundamentales para integrar los conocimientos adquiridos en clase y materializarlos en un producto IoT. Su retroalimentación nos permitió superar diferentes retos técnicos, fortalecer nuestras habilidades y desarrollar una solución centrada en las necesidades del usuario.