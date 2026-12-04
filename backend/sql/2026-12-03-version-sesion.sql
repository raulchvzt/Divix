-- Cierre de sesión real: al salir sube la versión y los refresh tokens anteriores dejan de servir.
-- Solo hace falta en MySQL (DB_DRIVER=mysql); la base JSON no lo necesita.
-- Ejecutar una vez sobre la base de Divix.

ALTER TABLE Usuarios
  ADD COLUMN version_sesion INT NOT NULL DEFAULT 0;
