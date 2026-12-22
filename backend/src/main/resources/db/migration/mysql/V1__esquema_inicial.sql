-- Esquema inicial de LOOTLIST. Debe coincidir con las entidades JPA (ddl-auto=validate lo verifica).
-- Regla de oro: una migración ya aplicada NO se edita; los cambios van en un archivo V2__..., V3__...

CREATE TABLE usuario (
    id        BIGINT       NOT NULL AUTO_INCREMENT,
    username  VARCHAR(30)  NOT NULL,
    password  VARCHAR(100) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_usuario_username (username)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE carpeta (
    id          BIGINT      NOT NULL AUTO_INCREMENT,
    nombre      VARCHAR(60) NOT NULL,
    color       VARCHAR(7)  NOT NULL,
    usuario_id  BIGINT      NULL,
    PRIMARY KEY (id),
    -- Un usuario no puede repetir el nombre de una carpeta (la colación de MySQL ignora mayúsculas).
    UNIQUE KEY uk_carpeta_usuario_nombre (usuario_id, nombre),
    CONSTRAINT fk_carpeta_usuario FOREIGN KEY (usuario_id) REFERENCES usuario (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE producto (
    id               BIGINT        NOT NULL AUTO_INCREMENT,
    nombre           VARCHAR(120)  NOT NULL,
    precio_estimado  DECIMAL(14,2) NULL,
    foto             LONGTEXT      NULL,
    descripcion      TEXT          NULL,
    urgencia         VARCHAR(10)   NOT NULL,
    carpeta_id       BIGINT        NOT NULL,
    PRIMARY KEY (id),
    CONSTRAINT fk_producto_carpeta FOREIGN KEY (carpeta_id) REFERENCES carpeta (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;

CREATE TABLE producto_links (
    producto_id  BIGINT        NOT NULL,
    url          VARCHAR(1000) NULL,
    KEY idx_producto_links_producto (producto_id),
    CONSTRAINT fk_producto_links_producto FOREIGN KEY (producto_id) REFERENCES producto (id)
) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4;
