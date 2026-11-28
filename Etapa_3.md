# Actividad: Cierre de ETAPA 3 del RETO

**Institución:** Tecnológico de Monterrey  
**Materia:** TC1004B.501 Implementación de internet de las cosas  
**Profesor:** David Higuera Rosales  
**Fecha:** 27 de noviembre del 2026  

**Integrantes:**
* Nazaret Rayas Chávez — `A01798718`
* Miguel Ángel De la Peña Jiménez — `A01799316`
* Juan Pablo Amezcua Arroyo — `A01799531`

---

## 1. Esquema de datos del sistema

Para **Vitalia Monitor** definimos un esquema JSON que nos permitirá organizar la información obtenida por los sensores antes de enviarla a través de MQTT. 

Utilizaremos el **MAX30102** para frecuencia cardíaca y saturación del oxígeno, el **DS18B20** para temperatura y el **MPU6050** para movimiento. También incluimos un identificador del dispositivo, una marca de tiempo y un campo para indicar si existe alguna alerta.

La idea es que todos los datos sigan la misma estructura, para que después podamos almacenarlos en la base de datos y mostrarlos correctamente en nuestro dashboard.

### 1.1 Variables del esquema JSON

| Variable | Campo JSON | Unidad | Tipo de dato | Rango o valores |
| :--- | :--- | :---: | :---: | :--- |
| Dispositivo | `device_id` | - | Texto | ID asignado |
| Marca de tiempo | `ts` | s | Entero | Tiempo Unix |
| Saturación de oxígeno | `spo2` | % | Decimal | 95–100 |
| Frecuencia Cardíaca | `hr` | lpm | Entero | 60–100 |
| Temperatura | `temp_c` | $^\circ\text{C}$ | Decimal | 36.1–37.2 |
| Aceleración eje Z | `accel_z` | $\text{m/s}^2$ | Decimal | Sin rango normal fijo |
| Alerta | `alarm` | - | Booleano | `true`/`false` |

### 1.2 Ejemplo de payload JSON

El siguiente JSON muestra cómo se organizarían los datos enviados por Vitalia Monitor. Utilizamos valores de prueba para representar la lectura dentro de los rangos establecidos:

```json
{
  "device_id": "vitalia01",
  "ts": 1735689600,
  "spo2": 97.4,
  "hr": 72,
  "temp_c": 36.6,
  "accel_z": 9.81,
  "alarm": false
}
```

Cada campo tiene una función específica: `device_id` identifica el wearable, `ts` registra el momento de la lectura y los siguientes campos contienen los valores de los sensores. Finalmente, `alarm` indica si se detectó alguna condición que requiera generar una alerta.

Mantener esta estructura nos permitirá enviar los datos de manera ordenada y facilitar su procesamiento cuando los conectemos con MQTT y nuestra base de datos.

### 1.3 Construcción del payload JSON en ESP32

Para construir nuestro payload utilizamos la biblioteca `ArduinoJson`, con la que organizamos las variables dentro de un mismo objeto JSON.

Programamos el ESP32 para generar un mensaje cada cinco segundos con el identificador del dispositivo, la marca del tiempo, los valores de los sensores y el estado de alarma. Primero utilizamos valores de prueba para comprobar que el formato fuera correcto y que todos los campos coincidieran con el esquema que definimos.

```cpp
#include <ArduinoJson.h>

// Datos de prueba para Vitalia Monitor
const char* DEVICE_ID = "vitalia01";

float spo2 = 97.4;
int hr = 72;
float tempC = 36.6;
float accelZ = 9.81;
bool alertaActiva = false;

// Marca de tiempo de ejemplo (Unix)
unsigned long timestamp = 1735689600UL;

void publicarLectura() {
  JsonDocument doc;

  doc["device_id"] = DEVICE_ID;
  doc["ts"] = timestamp;
  doc["spo2"] = spo2;
  doc["hr"] = hr;
  doc["temp_c"] = tempC;
  doc["accel_z"] = accelZ;
  doc["alarm"] = alertaActiva;
  // ...
}
```

> **Figura 1. Payload JSON generado por el ESP32 en el monitor serial**  
> *(Nota: Puedes subir la captura de pantalla de `pruebaJSON.ino` a tu repositorio e insertarla aquí usando `![Figura 1](ruta/a/imagen.png)`)*
>
> Salida observada en el Monitor Serial:
> ```text
> {"device_id":"vitalia01","ts":1735689600,"spo2":97.4,"hr":72,"temp_c":36.6,"accel_z":9.81,"alarm":false}
> ```

Como se observa en la Figura 1, logramos cargar y ejecutar el programa en el ESP32. El monitor serial muestra los mensajes JSON de manera continua, con los nombres de los campos y los tipos de datos esperados.

Con esta prueba comprobamos que podemos construir correctamente el payload antes de integrar las lecturas reales de los sensores y enviarlas mediante MQTT.

### 1.4 Preguntas de reflexión

1. **¿Por qué es mejor incluir la unidad de medida en el nombre del campo (o en un campo separado) en lugar de solo enviar el número?**  
   Porque un número por sí solo no nos dice exactamente qué estamos midiendo. Por ejemplo, si enviamos una temperatura de `36.6`, necesitamos saber que está expresada en grados Celsius. Incluir las unidades nos ayuda a interpretar correctamente las lecturas y evita confusiones cuando los datos se almacenan o se muestran en el dashboard.

2. **Si su equipo tuviera que agregar un segundo sensor de temperatura (por ejemplo, ambiental además de corporal), ¿cómo extenderían el esquema JSON sin romper lo que ya tienen funcionando?**  
   Agregaríamos un nuevo campo llamado `temp_amb` para la temperatura ambiental y conservaríamos `temp_c` para la temperatura que ya registramos. Así podríamos enviar las dos mediciones en el mismo JSON sin cambiar los nombres de los campos existentes ni afectar las partes del sistema que ya los utilizan.

3. **¿Qué ventaja de interoperabilidad ofrece un estándar como IPSO frente a que cada fabricante defina su propio formato de datos?**  
   IPSO permite que diferentes dispositivos utilicen una forma común de identificar y organizar sus datos. Esto facilita que sistemas de distintos fabricantes puedan interpretar la información sin necesitar una adaptación diferente para cada uno. En nuestro proyecto, sería útil si más adelante quisiéramos integrar otros sensores o conectar Vitalia Monitor con otra plataforma.

---

## 2. Comunicación mediante MQTT

### 2.1 Configuración del broker MQTT

Para establecer la comunicación de Vitalia Monitor, instalamos **Eclipse Mosquitto 2.1.4** en una computadora con Windows. Este programa funciona como un broker MQTT, es decir, recibe los mensajes publicados por los dispositivos y los distribuye a los clientes que están suscritos a un tópico determinado.

Primero configuramos un broker local para realizar las pruebas de comunicación antes de conectar el ESP32. Utilizamos el puerto `1884` y creamos un archivo llamado `mosquitto.conf` con dos instrucciones:

```conf
listener 1884 0.0.0.0
allow_anonymous true
```

La primera permite que Mosquitto escuche conexiones en el puerto `1884` desde las interfaces de red de la computadora. La segunda permite conexiones sin usuario ni contraseña. Esta configuración se utilizó únicamente para las pruebas, ya que no sería adecuada para mantener el sistema expuesto permanentemente.

Después iniciamos Mosquitto desde la terminal de Windows y comprobamos que el broker estuviera funcionando correctamente. Para verificar la comunicación, abrimos una segunda terminal y ejecutamos el siguiente comando:

```bash
mosquitto_sub.exe -h 127.0.0.1 -p 1884 -t "reto2026/vitalia01/data" -v
```

Este comando permite suscribirse al tópico de Vitalia Monitor y observar los mensajes que se reciben.

Posteriormente, desde una tercera terminal, publicamos un mensaje de prueba mediante el siguiente comando:

```bash
mosquitto_pub.exe -h 127.0.0.1 -p 1884 -t "reto2026/vitalia01/data" -m "Prueba Vitalia Monitor"
```

El mensaje apareció correctamente en la terminal del suscriptor, lo que confirmó que el broker podía recibir y distribuir mensajes mediante MQTT.

> **Nota:** Es importante aclarar que esta prueba se realizó únicamente desde nuestra computadora. Todavía no demuestra que el ESP32 se haya conectado al broker ni que esté publicando las mediciones de los sensores.

Finalmente, detuvimos el broker de pruebas y deshabilitamos las reglas de entrada de Mosquitto en el firewall de Windows para no mantener conexiones externas habilitadas mientras no utilizamos el servicio.

Con esta prueba comprobamos el funcionamiento básico del broker y dejamos preparada la configuración inicial para continuar con la conexión del ESP32 y la transmisión del JSON desarrollado en la primera parte del entregable.

> **Figura 2. Configuración y ejecución del broker MQTT.**  
> Ejecución de Eclipse Mosquitto 2.1.4 utilizando el archivo de configuración de Vitalia Monitor. La terminal muestra que el broker se inició correctamente y quedó escuchando conexiones en el puerto `1884`.  
> ```text
> 1795538431: mosquitto version 2.1.4 starting
> 1795538431: Config loaded from C:\Users\batty\vitalia\mosquitto.conf.
> 1795538431: Opening ipv4 listen socket on port 1884.
> 1795538431: mosquitto version 2.1.4 running
> ```

> **Figura 3. Verificación de recepción de mensajes MQTT.**  
> Prueba de comunicación mediante el comando `mosquitto_sub`. Se observa la recepción del mensaje «Prueba Vitalia Monitor» en el tópico `reto2026/vitalia01/data`, confirmando que el broker permite intercambiar mensajes entre clientes MQTT ejecutados localmente.  
> ```text
> C:\Program Files\Mosquitto>mosquitto_sub.exe -h 127.0.0.1 -p 1884 -t "reto2026/vitalia01/data" -v
> reto2026/vitalia01/data Prueba Vitalia Monitor
> ```

### 2.2 Conexión del ESP32 y publicación de datos

Para preparar la comunicación mediante MQTT, desarrollamos un programa en Arduino IDE 2.3.10 utilizando las bibliotecas `WiFi`, `PubSubClient` y `ArduinoJson`. El código está diseñado para conectar el ESP32 a la red Wi-Fi, establecer comunicación con nuestro broker Mosquitto y publicar periódicamente el JSON de Vitalia Monitor en el tópico `reto2026/vitalia01/data`.

```cpp
#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <time.h>

// Datos de conexion (completar localmente)
const char* wifiSSID = "NOMBRE_DE_LA_RED";
const char* wifiPassword = "CONTRASENA_DE_LA_RED";

// IP de la computadora donde corre Mosquitto
const char* mqttServer = "IP_DE_TU_COMPUTADORA";
const int mqttPort = 1884;

const char* mqttTopic = "reto2026/vitalia01/data";
const char* deviceId = "vitalia01";

WiFiClient wifiClient;
PubSubClient mqttClient(wifiClient);

unsigned long ultimaPublicacion = 0;
unsigned long ultimoIntento = 0;

void conectarWiFi() {
  if (WiFi.status() == WL_CONNECTED) return;
  // ...
}
```

Por ahora, el programa utiliza valores simulados de frecuencia cardíaca, saturación de oxígeno, temperatura y aceleración, conservando la estructura JSON definida anteriormente. También incluye mensajes de diagnóstico para identificar el estado de las conexiones y comprobar la publicación de datos desde el Monitor Serial.

Realizamos una primera verificación del programa en Arduino IDE, seleccionando la placa **ESP32 Dev Module**. La compilación terminó correctamente, utilizando el **69%** del espacio de almacenamiento del programa y el **14%** de la memoria dinámica disponible.

Después de verificar que el programa compilaba correctamente, lo cargamos al ESP32 y realizamos las pruebas de conexión con el broker Mosquitto. El dispositivo logró conectarse a la red `Tec-IoT`, establecer comunicación MQTT y publicar mensajes JSON cada cinco segundos. La recepción de estos mensajes se comprobó posteriormente mediante `mosquitto_sub`.

> **Figura 4. Compilación del programa MQTT en ARDUINO IDE.**  
> `Sketch uses 914570 bytes (69%) of program storage space. Maximum is 1310720 bytes.`  
> `Global variables use 47436 bytes (14%) of dynamic memory, leaving 280244 bytes for local variables. Maximum is 327680 bytes.`

> **Figura 5. Publicación de mensajes JSON desde el ESP32 en el Monitor Serie.**  
> ```text
> Intentando conectar al broker...
> MQTT conectado
> Esperando sincronizacion de hora
> Publicando: {"device_id":"vitalia01","ts":1795814031,"spo2":97.4,"hr":72,"temp_c":36.6,"accel_z":9.81,"alarm":false}
> Publicacion enviada
> ```

### 2.3 Verificación de recepción de mensajes

Para verificar la recepción de mensajes MQTT de Vitalia Monitor, conectamos el ESP32 a la red `Tec-IoT` y utilizamos Eclipse Mosquitto 2.1.4 como broker local en nuestra computadora. Configuramos el programa para publicar mensajes JSON cada cinco segundos en el tópico `reto2026/vitalia01/data`, utilizando el puerto `1884`.

Primero comprobamos que el ESP32 pudiera comunicarse con la computadora mediante una conexión TCP. Después cargamos el programa desarrollado con las bibliotecas `WiFi`, `PubSubClient` y `ArduinoJson`. En el Monitor Serie observamos que el dispositivo estableció correctamente la conexión MQTT y comenzó a publicar los mensajes.

Para verificar que estos datos realmente llegaran al broker, abrimos una terminal y utilizamos `mosquitto_sub` para suscribirnos al mismo tópico. La prueba fue exitosa: recibimos mensajes JSON consecutivos que incluían los campos `device_id`, `ts`, `spo2`, `hr`, `temp_c`, `accel_z` y `alarm`.

Los dos mensajes registrados tenían marcas de tiempo de `1795814121` y `1795814126`, lo que permitió comprobar un intervalo de cinco segundos entre publicaciones.

Los valores de signos vitales utilizados en esta prueba fueron simulados. Por lo tanto, el resultado confirma el funcionamiento de la comunicación MQTT, pero todavía no representa una transmisión de mediciones reales de los sensores.

#### Calidad de servicio (QoS)

Para esta primera implementación utilizamos **QoS 0**, correspondiente a la publicación mediante `PubSubClient`. Este nivel permite enviar los mensajes sin garantizar su entrega. Aunque comprobamos que los mensajes de nuestra prueba llegaron correctamente, no significa que todos los mensajes futuros estén garantizados.

Para una versión de monitoreo real sería conveniente evaluar **QoS 1** y mecanismos adicionales de confiabilidad, principalmente para el manejo de alertas.

Con estas pruebas confirmamos que el ESP32 puede conectarse al broker Mosquitto y transmitir mensajes JSON que posteriormente son recibidos por un cliente suscrito al tópico correspondiente.

> **Figura 6. Recepción de mensajes JSON publicados por el ESP32 mediante MQTT en el tópico `reto2026/vitalia01/data`, utilizando Mosquitto como broker.**  
> ```text
> C:\Program Files\Mosquitto>mosquitto_sub.exe -h 127.0.0.1 -p 1884 -t "reto2026/vitalia01/data" -v
> reto2026/vitalia01/data {"device_id":"vitalia01","ts":1795814121,"spo2":97.4,"hr":72,"temp_c":36.6,"accel_z":9.81,"alarm":false}
> reto2026/vitalia01/data {"device_id":"vitalia01","ts":1795814126,"spo2":97.4,"hr":72,"temp_c":36.6,"accel_z":9.81,"alarm":false}
> ```

### 2.4 Preguntas de reflexión

1. **¿Por qué MQTT es más adecuado que HTTP para el envío continuo de lecturas de sensores, aunque HTTP también podría usarse técnicamente?**  
   MQTT es más adecuado porque está diseñado para enviar mensajes pequeños de forma constante, utilizando pocos recursos y poco ancho de banda. En nuestro proyecto, Vitalia Monitor necesita transmitir periódicamente datos como frecuencia cardíaca, la saturación del oxígeno y la temperatura. Con MQTT, el ESP32 puede publicar esa información en un tópico y los dispositivos interesados pueden recibirla sin necesidad de hacer una nueva solicitud cada vez. HTTP también permitiría enviar los datos, pero para este tipo de comunicación continua MQTT resulta más práctico.

2. **Si dos equipos o integrantes del mismo equipo publicaran por error al mismo tópico, ¿qué problema causaría eso en el dashboard compartido?**  
   El problema sería que el dashboard podría recibir y mezclar las mediciones de dos dispositivos diferentes como si pertenecieran a una misma fuente. Esto provocaría confusión al interpretar las gráficas y podría generar alertas incorrectas. En Vitalia Monitor sería especialmente importante evitarlo, porque necesitamos identificar de qué dispositivo proviene cada medición. Por eso utilizamos un tópico específico para nuestro proyecto y agregamos el campo `device_id` dentro del JSON.

3. **¿En qué otro escenario del reto, además de una lectura fuera de rango, podría ser útil un mecanismo como Last Will and Testament?**  
   Sería útil cuando el ESP32 pierda su conexión inesperadamente, por ejemplo, si se queda sin energía o deja de comunicarse con la red Wi-Fi. Mediante *Last Will and Testament*, el broker MQTT puede publicar un mensaje previamente configurado para avisar que el dispositivo se desconectó de manera inesperada. Esto permitiría saber que dejamos de recibir información del adulto mayor. Es importante porque la ausencia de mediciones también puede representar un problema, incluso cuando los últimos valores registrados estaban dentro de los rangos normales.