-- ============================================================================
-- Vitalia · PROPUESTA de tabla para registrar las notificaciones enviadas
-- ============================================================================
-- ⚠ NO SE EJECUTA AUTOMÁTICAMENTE. Es una propuesta para que el equipo decida si la aplica en la base `vitalia`.
--
-- Es OPCIONAL: por defecto el servicio guarda este mismo registro en un archivo SQLite local
-- (notifier/storage/notifier.sqlite) y no modifica la base de datos original. Esta tabla solo hace falta si
-- prefieren tener el registro en MySQL (por ejemplo, para consultarlo desde phpMyAdmin). Para usarla:
--   1) Ejecutar este script en la base `vitalia` (phpMyAdmin → pestaña SQL, con la base seleccionada).
--   2) En notifier/config.php poner:  'state_store' => 'mysql'
--
-- No altera ninguna tabla existente: solo agrega una nueva que REFERENCIA a `alerta` y `cuidador`.
--
-- Por qué una tabla aparte y no una columna en `alerta`:
--   · `alerta.estado` dice si alguien REVISÓ la alerta (pendiente / revisada…). Es un estado distinto al de ENVÍO.
--   · Una alerta se notifica a VARIOS cuidadores y por VARIOS canales (correo hoy, WhatsApp mañana):
--     cada combinación necesita su propio estado, intentos y error.
-- ============================================================================

CREATE TABLE IF NOT EXISTS `notificacion` (
  `idNotificacion`     BIGINT       NOT NULL AUTO_INCREMENT,
  `idAlerta`           INT          NOT NULL,                       -- alerta.idAlerta
  `idCuidador`         INT          NOT NULL,                       -- cuidador.idCuidador
  `canal`              VARCHAR(20)  NOT NULL DEFAULT 'correo',      -- 'correo' | 'whatsapp'
  `destino`            VARCHAR(160)     NULL,                       -- destino ENMASCARADO (lau***@dominio.com), no la dirección completa
  `estado`             VARCHAR(20)  NOT NULL DEFAULT 'pendiente',   -- pendiente | enviando | enviada | error | omitida
  `intentos`           TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `ultimoError`        VARCHAR(500)     NULL,                       -- mensaje del último fallo (o motivo de "omitida")
  `fechaCreacion`      DATETIME     NOT NULL,
  `fechaUltimoIntento` DATETIME         NULL,
  `fechaEnvio`         DATETIME         NULL,
  `proximoIntento`     DATETIME         NULL,                       -- NULL en un error = ya no habrá más reintentos
  PRIMARY KEY (`idNotificacion`),
  -- Control de duplicados: una sola fila por alerta, cuidador y canal.
  UNIQUE KEY `uq_alerta_cuidador_canal` (`idAlerta`, `idCuidador`, `canal`),
  KEY `idx_estado` (`estado`, `proximoIntento`),
  CONSTRAINT `fk_notif_alerta`   FOREIGN KEY (`idAlerta`)   REFERENCES `alerta`   (`idAlerta`),
  CONSTRAINT `fk_notif_cuidador` FOREIGN KEY (`idCuidador`) REFERENCES `cuidador` (`idCuidador`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Significado de `estado` (envío, NO revisión):
--   pendiente  creada, aún no se intenta (o espera para reintentar)
--   enviando   un proceso la está enviando en este momento
--   enviada    el servidor SMTP aceptó el mensaje
--   error      falló; si proximoIntento no es NULL se reintentará, si es NULL se agotaron los intentos
--   omitida    no se intentó: el cuidador no tiene correo válido o no está autorizado (ver ultimoError)
--
-- Consulta útil en phpMyAdmin: estado de envío de las últimas alertas
--   SELECT a.idAlerta, a.tipoAlerta, a.estado AS revision, n.idCuidador, n.canal, n.estado AS envio, n.intentos, n.ultimoError
--     FROM alerta a LEFT JOIN notificacion n ON n.idAlerta = a.idAlerta
--    ORDER BY a.fecha DESC, a.hora DESC LIMIT 50;
