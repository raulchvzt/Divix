-- =====================================================================
-- DIVIX - Esquema completo de la base de datos (MySQL 8.0.16 o superior)
-- Casa de cambio. Hoy no se registran clientes: la Ventanilla usa un solo
-- "Cliente General" (identificacion CLIENTE-GENERAL), que ya viene creado
-- aquí. La tabla Clientes se conserva para que, si algún día se quiere
-- registrar clientes, no haya que cambiar la base ni migrar nada.
--
-- Úsalo en una base NUEVA. Se puede volver a ejecutar sin romper nada
-- (CREATE ... IF NOT EXISTS y datos iniciales con INSERT IGNORE).
-- Si ya tienes una base con el esquema anterior, NO la mezcles con esta:
-- crea una nueva (o respáldala y pide el script de migración).
--
--   mysql -u root -p < backend/sql/schema.sql
--   Después, en backend/.env:  DB_DRIVER=mysql  y las variables DB_*.
--
-- El backend usa synchronize:false: TypeORM NO crea ni cambia tablas,
-- el esquema lo manda este script.
--
-- Criterios para que la base dure:
--  * Dinero siempre en DECIMAL(15,4), nunca FLOAT.
--  * Nada se borra en cascada: el historial de operaciones y cortes se
--    conserva (usuarios y divisas se desactivan con "activo").
--  * CHECK en cantidades y tipos de cambio (se aplican desde MySQL 8.0.16).
--  * Índices para las consultas de cada pantalla (historial, caja abierta,
--    estadísticas).
--  * utf8mb4 para acentos y símbolos (€).
-- =====================================================================

CREATE DATABASE IF NOT EXISTS divix
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE divix;

-- ---------------------------------------------------------------------
-- Roles
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS Roles (
    id_rol           INT AUTO_INCREMENT PRIMARY KEY,
    nombre_rol       VARCHAR(50)  NOT NULL UNIQUE,
    descripcion      VARCHAR(255) NULL,
    activo           TINYINT(1)   NOT NULL DEFAULT 1,
    fecha_creacion   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Usuarios
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS Usuarios (
    id_usuario           INT AUTO_INCREMENT PRIMARY KEY,
    nombre               VARCHAR(100) NOT NULL,
    apellido_paterno     VARCHAR(100) NOT NULL,
    apellido_materno     VARCHAR(100) NULL,
    usuario              VARCHAR(50)  NOT NULL UNIQUE,
    correo               VARCHAR(150) NULL UNIQUE,
    contrasena_hash      VARCHAR(255) NOT NULL,
    foto                 MEDIUMTEXT   NULL,            -- foto de perfil
    version_sesion       INT          NOT NULL DEFAULT 0,  -- sube al cerrar sesión: invalida refresh tokens
    id_rol               INT          NOT NULL,
    activo               TINYINT(1)   NOT NULL DEFAULT 1,
    fecha_registro       DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    fecha_actualizacion  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
                                      ON UPDATE CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_usuarios_rol FOREIGN KEY (id_rol) REFERENCES Roles(id_rol)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Clientes (hoy solo existe el "Cliente General"; ver arriba)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS Clientes (
    id_cliente           INT AUTO_INCREMENT PRIMARY KEY,
    nombre               VARCHAR(100) NOT NULL,
    apellido_paterno     VARCHAR(100) NOT NULL,
    apellido_materno     VARCHAR(100) NULL,
    telefono             VARCHAR(20)  NULL,
    correo               VARCHAR(150) NULL,
    identificacion       VARCHAR(50)  NOT NULL UNIQUE,
    activo               TINYINT(1)   NOT NULL DEFAULT 1,
    fecha_registro       DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    fecha_actualizacion  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
                                      ON UPDATE CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Monedas
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS Monedas (
    id_moneda   INT AUTO_INCREMENT PRIMARY KEY,
    codigo      VARCHAR(3)  NOT NULL UNIQUE,           -- USD, EUR...
    nombre      VARCHAR(50) NOT NULL,
    simbolo     VARCHAR(5)  NOT NULL,
    activo      TINYINT(1)  NOT NULL DEFAULT 1
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- TiposCambio (histórico: se inserta uno nuevo en cada cambio de precio)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS TiposCambio (
    id_tipo_cambio      INT AUTO_INCREMENT PRIMARY KEY,
    id_moneda           INT           NOT NULL,
    tipo_cambio_compra  DECIMAL(15,4) NOT NULL,
    tipo_cambio_venta   DECIMAL(15,4) NOT NULL,
    fecha_vigencia      DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    id_usuario          INT           NOT NULL,        -- quién lo registró
    CONSTRAINT fk_tiposcambio_moneda  FOREIGN KEY (id_moneda)  REFERENCES Monedas(id_moneda),
    CONSTRAINT fk_tiposcambio_usuario FOREIGN KEY (id_usuario) REFERENCES Usuarios(id_usuario),
    CONSTRAINT chk_tiposcambio_positivos CHECK (tipo_cambio_compra > 0 AND tipo_cambio_venta > 0),
    INDEX idx_tiposcambio_moneda_fecha (id_moneda, fecha_vigencia)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- CortesCaja (turno de caja de cada cajero; abierto = fecha_cierre NULL)
-- Los saldos por divisa, los billetes y los costos van en columnas JSON,
-- por ejemplo {"USD": "200.0000"}.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS CortesCaja (
    id_corte              INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario            INT           NOT NULL,
    fecha_apertura        DATETIME      NOT NULL,
    fecha_cierre          DATETIME      NULL,
    efectivo_inicial      DECIMAL(15,4) NOT NULL,
    efectivo_final        DECIMAL(15,4) NULL,
    total_compras         DECIMAL(15,4) NULL,
    total_ventas          DECIMAL(15,4) NULL,
    diferencia_caja       DECIMAL(15,4) NULL,
    reserva_inicial       DECIMAL(15,4) NOT NULL DEFAULT 0,   -- caja fuerte
    reserva_final         DECIMAL(15,4) NULL,
    saldos_iniciales      JSON NULL,
    saldos_finales        JSON NULL,
    diferencias           JSON NULL,
    billetes_iniciales    JSON NULL,
    billetes_finales      JSON NULL,
    diferencias_billetes  JSON NULL,
    costos_finales        JSON NULL,                          -- costo promedio por divisa
    observaciones         TEXT NULL,                          -- explicación de faltante/sobrante (obligatoria si hay diferencia)
    CONSTRAINT fk_cortescaja_usuario FOREIGN KEY (id_usuario) REFERENCES Usuarios(id_usuario),
    CONSTRAINT chk_cortescaja_iniciales CHECK (efectivo_inicial >= 0 AND reserva_inicial >= 0),
    INDEX idx_cortescaja_usuario_cierre (id_usuario, fecha_cierre),
    INDEX idx_cortescaja_apertura (fecha_apertura)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- Operaciones (compras y ventas de divisas)
-- importe_total y tipo_cambio_aplicado son una FOTO del momento: no se
-- recalculan aunque después cambie el tipo de cambio.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS Operaciones (
    id_operacion          INT AUTO_INCREMENT PRIMARY KEY,
    id_cliente            INT           NOT NULL,       -- hoy siempre el Cliente General
    id_usuario            INT           NOT NULL,       -- cajero que la registró
    id_moneda             INT           NOT NULL,
    id_tipo_cambio        INT           NOT NULL,       -- precio vigente usado
    tipo_operacion        ENUM('compra','venta') NOT NULL,
    cantidad_divisa       DECIMAL(15,4) NOT NULL,
    tipo_cambio_aplicado  DECIMAL(15,4) NOT NULL,
    importe_total         DECIMAL(15,4) NOT NULL,
    billetes              JSON NULL,                    -- desglose por denominación (USD)
    historial_cambios     JSON NULL,                    -- correcciones del administrador (quién, cuándo, antes/después)
    fecha_hora            DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_operaciones_cliente     FOREIGN KEY (id_cliente)     REFERENCES Clientes(id_cliente),
    CONSTRAINT fk_operaciones_usuario     FOREIGN KEY (id_usuario)     REFERENCES Usuarios(id_usuario),
    CONSTRAINT fk_operaciones_moneda      FOREIGN KEY (id_moneda)      REFERENCES Monedas(id_moneda),
    CONSTRAINT fk_operaciones_tipo_cambio FOREIGN KEY (id_tipo_cambio) REFERENCES TiposCambio(id_tipo_cambio),
    CONSTRAINT chk_operaciones_positivos
        CHECK (cantidad_divisa > 0 AND tipo_cambio_aplicado > 0 AND importe_total >= 0),
    INDEX idx_operaciones_fecha          (fecha_hora),
    INDEX idx_operaciones_cliente        (id_cliente),
    INDEX idx_operaciones_usuario_fecha  (id_usuario, fecha_hora),
    INDEX idx_operaciones_moneda_fecha   (id_moneda, fecha_hora)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- MovimientosCaja (entradas, salidas y reposiciones dentro de un corte)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS MovimientosCaja (
    id_movimiento    INT AUTO_INCREMENT PRIMARY KEY,
    id_corte         INT           NOT NULL,
    id_usuario       INT           NOT NULL,
    tipo_movimiento  ENUM('entrada','salida','reposicion') NOT NULL,
    moneda           VARCHAR(3)    NOT NULL DEFAULT 'MXN',
    monto            DECIMAL(15,4) NOT NULL,
    concepto         VARCHAR(255)  NULL,
    billetes         JSON NULL,
    fecha_hora       DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    CONSTRAINT fk_movimientos_corte   FOREIGN KEY (id_corte)   REFERENCES CortesCaja(id_corte),
    CONSTRAINT fk_movimientos_usuario FOREIGN KEY (id_usuario) REFERENCES Usuarios(id_usuario),
    CONSTRAINT chk_movimientos_monto CHECK (monto > 0),
    INDEX idx_movimientos_corte_fecha (id_corte, fecha_hora)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- ConfiguracionNegocio (una sola fila; el backend la crea si no existe)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ConfiguracionNegocio (
    id_configuracion     INT AUTO_INCREMENT PRIMARY KEY,
    nombre               VARCHAR(150) NOT NULL,
    rfc                  VARCHAR(20)  NOT NULL DEFAULT '',
    telefono             VARCHAR(30)  NOT NULL DEFAULT '',
    correo               VARCHAR(150) NOT NULL DEFAULT '',
    direccion            VARCHAR(255) NOT NULL DEFAULT '',
    hora_apertura        VARCHAR(5)   NOT NULL DEFAULT '09:00',
    hora_cierre          VARCHAR(5)   NOT NULL DEFAULT '18:00',
    fecha_actualizacion  DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
                                      ON UPDATE CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- ConsultasAsistente (conversaciones con Divix AI)
-- id_conversacion agrupa las preguntas de un mismo chat (UUID).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ConsultasAsistente (
    id_consulta          INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario           INT          NOT NULL,
    id_conversacion      VARCHAR(36)  NULL,
    pregunta             TEXT         NOT NULL,
    respuesta            TEXT         NOT NULL,
    tipo_consulta        ENUM('administrativa','tendencia') NOT NULL,
    fecha_hora           DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    tiempo_respuesta_ms  INT          NULL,
    CONSTRAINT fk_consultasasistente_usuario FOREIGN KEY (id_usuario) REFERENCES Usuarios(id_usuario),
    INDEX idx_consultasasistente_fecha        (fecha_hora),
    INDEX idx_consultasasistente_conversacion (id_conversacion)
) ENGINE=InnoDB;

-- =====================================================================
-- DATOS INICIALES
-- Con DB_DRIVER=mysql el backend NO crea datos de prueba (eso solo lo
-- hace la base JSON), así que hace falta al menos un rol y un
-- administrador para poder iniciar sesión.
-- =====================================================================

INSERT IGNORE INTO Roles (nombre_rol, descripcion) VALUES
    ('administrador', 'Acceso total al sistema, configuración y reportes'),
    ('cajero', 'Registra operaciones de compra/venta y movimientos de caja');

-- Administrador inicial.  Usuario: admin   Contraseña temporal: Divix12345
-- >>> CÁMBIALA en cuanto entres (pantalla "Mi perfil"). <<<
INSERT IGNORE INTO Usuarios (nombre, apellido_paterno, usuario, correo, contrasena_hash, id_rol)
SELECT 'Administrador', 'Divix', 'admin', 'admin@divix.mx',
       '$2b$10$fPX9E.lUj5X8tJRgFKlcreVdLf21hmHGZwrOZoOQ9uxlt338RB9nW',
       id_rol FROM Roles WHERE nombre_rol = 'administrador';

-- Cliente General: el que usa la Ventanilla para todas las operaciones.
INSERT IGNORE INTO Clientes (nombre, apellido_paterno, identificacion)
VALUES ('Cliente', 'General', 'CLIENTE-GENERAL');

-- Divisas iniciales con un tipo de cambio de arranque (edítalos en la app).
INSERT IGNORE INTO Monedas (codigo, nombre, simbolo) VALUES
    ('USD', 'Dólar estadounidense', '$'),
    ('EUR', 'Euro', '€');

INSERT INTO TiposCambio (id_moneda, tipo_cambio_compra, tipo_cambio_venta, id_usuario)
SELECT m.id_moneda,
       CASE m.codigo WHEN 'USD' THEN 17.5000 ELSE 19.0000 END,
       CASE m.codigo WHEN 'USD' THEN 18.2000 ELSE 19.9000 END,
       (SELECT id_usuario FROM Usuarios WHERE usuario = 'admin')
FROM Monedas m
WHERE m.codigo IN ('USD', 'EUR')
  AND NOT EXISTS (SELECT 1 FROM TiposCambio t WHERE t.id_moneda = m.id_moneda);
