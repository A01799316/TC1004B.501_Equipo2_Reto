-- phpMyAdmin SQL Dump
-- version 5.2.3
-- https://www.phpmyadmin.net/
--
-- Servidor: 127.0.0.1
-- Tiempo de generación: 24-11-2026 a las 15:27:42
-- Versión del servidor: 10.11.16-MariaDB
-- Versión de PHP: 8.5.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Base de datos: `vitalia`
--

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `adultomayor`
--

CREATE TABLE `adultomayor` (
  `idAdultoMayor` int(11) NOT NULL,
  `nombre` varchar(60) NOT NULL,
  `apellidos` varchar(100) NOT NULL,
  `fechaNacimiento` date NOT NULL,
  `telefono` varchar(15) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `adultomayor`
--

INSERT INTO `adultomayor` (`idAdultoMayor`, `nombre`, `apellidos`, `fechaNacimiento`, `telefono`) VALUES
(1, 'Rosa', 'Hernández López', '1948-03-12', '5512345678'),
(2, 'Jorge', 'Martínez Ruiz', '1945-07-25', '5523456789'),
(3, 'Carmen', 'Gómez Pérez', '1952-11-02', NULL);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `alerta`
--

CREATE TABLE `alerta` (
  `idAlerta` int(11) NOT NULL,
  `idDispositivo` int(11) NOT NULL,
  `sensor` enum('temperatura','ritmocardiaco','movimiento') NOT NULL,
  `fecha` date NOT NULL,
  `hora` time NOT NULL,
  `tipoAlerta` varchar(50) NOT NULL,
  `descripcion` varchar(255) DEFAULT NULL,
  `estado` varchar(20) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `cuida`
--

CREATE TABLE `cuida` (
  `idAdultoMayor` int(11) NOT NULL,
  `idCuidador` int(11) NOT NULL,
  `parentesco` varchar(40) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `cuida`
--

INSERT INTO `cuida` (`idAdultoMayor`, `idCuidador`, `parentesco`) VALUES
(1, 1, 'Hija'),
(2, 2, 'Hijo'),
(2, 3, 'Enfermera'),
(3, 3, 'Enfermera');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `cuidador`
--

CREATE TABLE `cuidador` (
  `idCuidador` int(11) NOT NULL,
  `nombre` varchar(60) NOT NULL,
  `apellidos` varchar(100) NOT NULL,
  `telefono` varchar(15) NOT NULL,
  `correo` varchar(100) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `cuidador`
--

INSERT INTO `cuidador` (`idCuidador`, `nombre`, `apellidos`, `telefono`, `correo`) VALUES
(1, 'Laura', 'Hernández Soto', '5534567890', 'laura@mail.com'),
(2, 'Miguel', 'Martínez Vega', '5545678901', 'miguel@mail.com'),
(3, 'Ana', 'Torres Díaz', '5556789012', 'ana@mail.com');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `dispositivo`
--

CREATE TABLE `dispositivo` (
  `idDispositivo` int(11) NOT NULL,
  `mac` varchar(17) NOT NULL,
  `modelo` varchar(50) NOT NULL,
  `idAdultoMayor` int(11) NOT NULL,
  `fechaAsignacion` date NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `dispositivo`
--

INSERT INTO `dispositivo` (`idDispositivo`, `mac`, `modelo`, `idAdultoMayor`, `fechaAsignacion`) VALUES
(1, '24:6F:28:AA:01:01', 'ESP32 DevKit V1', 1, '2026-10-01'),
(2, '24:6F:28:AA:01:02', 'ESP32 DevKit V1', 2, '2026-10-01'),
(3, '24:6F:28:AA:01:03', 'ESP32 DevKit V1', 3, '2026-10-05');

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `medicionmovimiento`
--

CREATE TABLE `medicionmovimiento` (
  `movimiento` varchar(30) NOT NULL,
  `idMovimiento` int(11) NOT NULL,
  `fecha` date NOT NULL,
  `hora` time NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `medicionritmocardiaco`
--

CREATE TABLE `medicionritmocardiaco` (
  `frecuenciaCardiaca` smallint(6) NOT NULL,
  `spo2` decimal(5,2) NOT NULL,
  `idRitmoCardiaco` int(11) NOT NULL,
  `fecha` date NOT NULL,
  `hora` time NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `mediciontemperatura`
--

CREATE TABLE `mediciontemperatura` (
  `temperatura` decimal(5,2) NOT NULL,
  `idTemperatura` int(11) NOT NULL,
  `fecha` date NOT NULL,
  `hora` time NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `movimiento`
--

CREATE TABLE `movimiento` (
  `idMovimiento` int(11) NOT NULL,
  `modelo` varchar(50) NOT NULL,
  `idDispositivo` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `movimiento`
--

INSERT INTO `movimiento` (`idMovimiento`, `modelo`, `idDispositivo`) VALUES
(1, 'MPU6050', 1),
(2, 'MPU6050', 2),
(3, 'MPU6050', 3);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `ritmocardiaco`
--

CREATE TABLE `ritmocardiaco` (
  `idRitmoCardiaco` int(11) NOT NULL,
  `modelo` varchar(50) NOT NULL,
  `idDispositivo` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `ritmocardiaco`
--

INSERT INTO `ritmocardiaco` (`idRitmoCardiaco`, `modelo`, `idDispositivo`) VALUES
(1, 'MAX30102', 1),
(2, 'MAX30102', 2),
(3, 'MAX30102', 3);

-- --------------------------------------------------------

--
-- Estructura de tabla para la tabla `temperatura`
--

CREATE TABLE `temperatura` (
  `idTemperatura` int(11) NOT NULL,
  `modelo` varchar(50) NOT NULL,
  `idDispositivo` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

--
-- Volcado de datos para la tabla `temperatura`
--

INSERT INTO `temperatura` (`idTemperatura`, `modelo`, `idDispositivo`) VALUES
(1, 'DS18B20', 1),
(2, 'DS18B20', 2),
(3, 'DS18B20', 3);

--
-- Índices para tablas volcadas
--

--
-- Indices de la tabla `adultomayor`
--
ALTER TABLE `adultomayor`
  ADD PRIMARY KEY (`idAdultoMayor`);

--
-- Indices de la tabla `alerta`
--
ALTER TABLE `alerta`
  ADD PRIMARY KEY (`idAlerta`),
  ADD KEY `fk_alerta_disp` (`idDispositivo`);

--
-- Indices de la tabla `cuida`
--
ALTER TABLE `cuida`
  ADD PRIMARY KEY (`idAdultoMayor`,`idCuidador`),
  ADD KEY `fk_cuida_cuidador` (`idCuidador`);

--
-- Indices de la tabla `cuidador`
--
ALTER TABLE `cuidador`
  ADD PRIMARY KEY (`idCuidador`);

--
-- Indices de la tabla `dispositivo`
--
ALTER TABLE `dispositivo`
  ADD PRIMARY KEY (`idDispositivo`),
  ADD UNIQUE KEY `uq_dispositivo_mac` (`mac`),
  ADD UNIQUE KEY `uq_dispositivo_adulto` (`idAdultoMayor`);

--
-- Indices de la tabla `medicionmovimiento`
--
ALTER TABLE `medicionmovimiento`
  ADD PRIMARY KEY (`idMovimiento`,`fecha`,`hora`);

--
-- Indices de la tabla `medicionritmocardiaco`
--
ALTER TABLE `medicionritmocardiaco`
  ADD PRIMARY KEY (`idRitmoCardiaco`,`fecha`,`hora`);

--
-- Indices de la tabla `mediciontemperatura`
--
ALTER TABLE `mediciontemperatura`
  ADD PRIMARY KEY (`idTemperatura`,`fecha`,`hora`);

--
-- Indices de la tabla `movimiento`
--
ALTER TABLE `movimiento`
  ADD PRIMARY KEY (`idMovimiento`),
  ADD UNIQUE KEY `idDispositivo` (`idDispositivo`);

--
-- Indices de la tabla `ritmocardiaco`
--
ALTER TABLE `ritmocardiaco`
  ADD PRIMARY KEY (`idRitmoCardiaco`),
  ADD UNIQUE KEY `idDispositivo` (`idDispositivo`);

--
-- Indices de la tabla `temperatura`
--
ALTER TABLE `temperatura`
  ADD PRIMARY KEY (`idTemperatura`),
  ADD UNIQUE KEY `idDispositivo` (`idDispositivo`);

--
-- AUTO_INCREMENT de las tablas volcadas
--

--
-- AUTO_INCREMENT de la tabla `adultomayor`
--
ALTER TABLE `adultomayor`
  MODIFY `idAdultoMayor` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `alerta`
--
ALTER TABLE `alerta`
  MODIFY `idAlerta` int(11) NOT NULL AUTO_INCREMENT;

--
-- AUTO_INCREMENT de la tabla `cuidador`
--
ALTER TABLE `cuidador`
  MODIFY `idCuidador` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `dispositivo`
--
ALTER TABLE `dispositivo`
  MODIFY `idDispositivo` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `movimiento`
--
ALTER TABLE `movimiento`
  MODIFY `idMovimiento` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `ritmocardiaco`
--
ALTER TABLE `ritmocardiaco`
  MODIFY `idRitmoCardiaco` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- AUTO_INCREMENT de la tabla `temperatura`
--
ALTER TABLE `temperatura`
  MODIFY `idTemperatura` int(11) NOT NULL AUTO_INCREMENT, AUTO_INCREMENT=4;

--
-- Restricciones para tablas volcadas
--

--
-- Filtros para la tabla `alerta`
--
ALTER TABLE `alerta`
  ADD CONSTRAINT `fk_alerta_disp` FOREIGN KEY (`idDispositivo`) REFERENCES `dispositivo` (`idDispositivo`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `cuida`
--
ALTER TABLE `cuida`
  ADD CONSTRAINT `fk_cuida_adulto` FOREIGN KEY (`idAdultoMayor`) REFERENCES `adultomayor` (`idAdultoMayor`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_cuida_cuidador` FOREIGN KEY (`idCuidador`) REFERENCES `cuidador` (`idCuidador`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `dispositivo`
--
ALTER TABLE `dispositivo`
  ADD CONSTRAINT `fk_dispositivo_adulto` FOREIGN KEY (`idAdultoMayor`) REFERENCES `adultomayor` (`idAdultoMayor`) ON UPDATE CASCADE;

--
-- Filtros para la tabla `medicionmovimiento`
--
ALTER TABLE `medicionmovimiento`
  ADD CONSTRAINT `fk_medmov_sensor` FOREIGN KEY (`idMovimiento`) REFERENCES `movimiento` (`idMovimiento`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `medicionritmocardiaco`
--
ALTER TABLE `medicionritmocardiaco`
  ADD CONSTRAINT `fk_medritmo_sensor` FOREIGN KEY (`idRitmoCardiaco`) REFERENCES `ritmocardiaco` (`idRitmoCardiaco`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `mediciontemperatura`
--
ALTER TABLE `mediciontemperatura`
  ADD CONSTRAINT `fk_medtemp_sensor` FOREIGN KEY (`idTemperatura`) REFERENCES `temperatura` (`idTemperatura`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `movimiento`
--
ALTER TABLE `movimiento`
  ADD CONSTRAINT `fk_movimiento_disp` FOREIGN KEY (`idDispositivo`) REFERENCES `dispositivo` (`idDispositivo`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `ritmocardiaco`
--
ALTER TABLE `ritmocardiaco`
  ADD CONSTRAINT `fk_ritmocardiaco_disp` FOREIGN KEY (`idDispositivo`) REFERENCES `dispositivo` (`idDispositivo`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Filtros para la tabla `temperatura`
--
ALTER TABLE `temperatura`
  ADD CONSTRAINT `fk_temperatura_disp` FOREIGN KEY (`idDispositivo`) REFERENCES `dispositivo` (`idDispositivo`) ON DELETE CASCADE ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
