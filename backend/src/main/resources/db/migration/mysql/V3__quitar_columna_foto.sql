-- V2 (Java) ya pasó todas las fotos de producto.foto a archivos y guardó su clave en producto.foto_clave.
-- Recién ahora se elimina la columna vieja.
ALTER TABLE producto DROP COLUMN foto;
