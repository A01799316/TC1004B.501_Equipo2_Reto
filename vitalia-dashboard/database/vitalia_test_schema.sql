-- ============================================================================
-- Vitalia · esquema de PRUEBA  (base de datos `vitalia_test`, NO `vitalia`)
-- ============================================================================
-- Sirve únicamente para probar la API y el dashboard en modo "api" sin acceder a la base de datos
-- real del equipo. Está RECONSTRUIDO a partir de la descripción de tablas y columnas del proyecto;
-- NO es el esquema oficial. Los tipos de dato (INT, DECIMAL, VARCHAR…) son suposiciones razonables.
--
--   · Crea una base llamada `vitalia_test`. No toca ni sustituye la base `vitalia`.
--   · NO lo ejecutes contra la base real.
--   · Las columnas y sus nombres coinciden con el volcado real `vitalia (1).sql` del repositorio del equipo
--     (ritmocardiaco incluye idDispositivo y modelo); lo que cambia son los tipos y las restricciones.
--
-- Uso con XAMPP (phpMyAdmin → pestaña SQL, o consola):
--   mysql -u root < database/vitalia_test_schema.sql
--   node tools/generate-mock-data.mjs --anchor now --no-json --sql database/vitalia_test_seed.sql   (datos ficticios de prueba)
--   mysql -u root < database/vitalia_test_seed.sql
-- ============================================================================

DROP DATABASE IF EXISTS `vitalia_test`;
CREATE DATABASE `vitalia_test` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `vitalia_test`;

CREATE TABLE `adultomayor` (
  `idAdultoMayor`   INT AUTO_INCREMENT PRIMARY KEY,
  `nombre`          VARCHAR(80)  NOT NULL,
  `apellidos`       VARCHAR(120) NOT NULL,
  `fechaNacimiento` DATE,
  `telefono`        VARCHAR(20)
) ENGINE=InnoDB;

CREATE TABLE `cuidador` (
  `idCuidador` INT AUTO_INCREMENT PRIMARY KEY,
  `nombre`     VARCHAR(80)  NOT NULL,
  `apellidos`  VARCHAR(120) NOT NULL,
  `telefono`   VARCHAR(20),
  `correo`     VARCHAR(120)
) ENGINE=InnoDB;

CREATE TABLE `dispositivo` (
  `idDispositivo`   INT AUTO_INCREMENT PRIMARY KEY,
  `mac`             VARCHAR(17),
  `modelo`          VARCHAR(60),
  `idAdultoMayor`   INT NULL,
  `fechaAsignacion` DATE,
  CONSTRAINT `fk_disp_adulto` FOREIGN KEY (`idAdultoMayor`) REFERENCES `adultomayor` (`idAdultoMayor`)
) ENGINE=InnoDB;

CREATE TABLE `cuida` (
  `idAdultoMayor` INT NOT NULL,
  `idCuidador`    INT NOT NULL,
  `parentesco`    VARCHAR(40),
  PRIMARY KEY (`idAdultoMayor`, `idCuidador`),
  CONSTRAINT `fk_cuida_adulto`   FOREIGN KEY (`idAdultoMayor`) REFERENCES `adultomayor` (`idAdultoMayor`),
  CONSTRAINT `fk_cuida_cuidador` FOREIGN KEY (`idCuidador`)    REFERENCES `cuidador` (`idCuidador`)
) ENGINE=InnoDB;

-- ---- Sensor cardíaco -------------------------------------------------------
CREATE TABLE `ritmocardiaco` (
  `idRitmoCardiaco` INT AUTO_INCREMENT PRIMARY KEY,
  `modelo`          VARCHAR(60),
  `idDispositivo`   INT NULL,
  CONSTRAINT `fk_rc_disp` FOREIGN KEY (`idDispositivo`) REFERENCES `dispositivo` (`idDispositivo`)
) ENGINE=InnoDB;

CREATE TABLE `medicionritmocardiaco` (
  `frecuenciaCardiaca` INT,
  `spo2`               INT,
  `idRitmoCardiaco`    INT  NOT NULL,
  `fecha`              DATE NOT NULL,
  `hora`               TIME NOT NULL,
  KEY `idx_mrc` (`idRitmoCardiaco`, `fecha`, `hora`),
  CONSTRAINT `fk_mrc_rc` FOREIGN KEY (`idRitmoCardiaco`) REFERENCES `ritmocardiaco` (`idRitmoCardiaco`)
) ENGINE=InnoDB;

-- ---- Temperatura -----------------------------------------------------------
CREATE TABLE `temperatura` (
  `idTemperatura` INT AUTO_INCREMENT PRIMARY KEY,
  `modelo`        VARCHAR(60),
  `idDispositivo` INT NULL,
  CONSTRAINT `fk_t_disp` FOREIGN KEY (`idDispositivo`) REFERENCES `dispositivo` (`idDispositivo`)
) ENGINE=InnoDB;

CREATE TABLE `mediciontemperatura` (
  `temperatura`   DECIMAL(5,2),
  `idTemperatura` INT  NOT NULL,
  `fecha`         DATE NOT NULL,
  `hora`          TIME NOT NULL,
  KEY `idx_mt` (`idTemperatura`, `fecha`, `hora`),
  CONSTRAINT `fk_mt_t` FOREIGN KEY (`idTemperatura`) REFERENCES `temperatura` (`idTemperatura`)
) ENGINE=InnoDB;

-- ---- Movimiento ------------------------------------------------------------
CREATE TABLE `movimiento` (
  `idMovimiento`  INT AUTO_INCREMENT PRIMARY KEY,
  `modelo`        VARCHAR(60),
  `idDispositivo` INT NULL,
  CONSTRAINT `fk_m_disp` FOREIGN KEY (`idDispositivo`) REFERENCES `dispositivo` (`idDispositivo`)
) ENGINE=InnoDB;

CREATE TABLE `medicionmovimiento` (
  `movimiento`   VARCHAR(50),                      -- texto libre definido por el equipo (NO booleano ni numérico)
  `idMovimiento` INT  NOT NULL,
  `fecha`        DATE NOT NULL,
  `hora`         TIME NOT NULL,
  KEY `idx_mm` (`idMovimiento`, `fecha`, `hora`),
  CONSTRAINT `fk_mm_m` FOREIGN KEY (`idMovimiento`) REFERENCES `movimiento` (`idMovimiento`)
) ENGINE=InnoDB;

-- ---- Alertas ---------------------------------------------------------------
CREATE TABLE `alerta` (
  `idAlerta`      INT AUTO_INCREMENT PRIMARY KEY,
  `idDispositivo` INT NOT NULL,
  `sensor`        ENUM('temperatura','ritmocardiaco','movimiento') NOT NULL,
  `fecha`         DATE,
  `hora`          TIME,
  `tipoAlerta`    VARCHAR(80),
  `descripcion`   VARCHAR(255),
  `estado`        VARCHAR(30),
  CONSTRAINT `fk_a_disp` FOREIGN KEY (`idDispositivo`) REFERENCES `dispositivo` (`idDispositivo`)
) ENGINE=InnoDB;
