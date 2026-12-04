-- Historial de correcciones de cada operación (quién, cuándo y valores anteriores).
-- Solo hace falta en MySQL (DB_DRIVER=mysql); la base JSON no lo necesita.
-- Ejecutar una vez sobre la base de Divix.

ALTER TABLE Operaciones
  ADD COLUMN historial_cambios JSON NULL;
