-- Observaciones del corte: explicación obligatoria cuando hay faltante o sobrante (RN-09).
-- Solo para una base MySQL creada ANTES de este cambio; schema.sql ya incluye la columna.
-- Ejecutar una vez sobre la base de Divix.

ALTER TABLE CortesCaja
  ADD COLUMN observaciones TEXT NULL;
