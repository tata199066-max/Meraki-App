-- Escala de molestia de 0 a 10 antes y después de cada técnica (avance medible en 'Mi progreso').
-- Son columnas opcionales: la app funciona con o sin ellas. Ejecutar antes o junto con la publicación.
alter table public.checkins add column if not exists dolor_antes smallint check (dolor_antes between 0 and 10);
alter table public.checkins add column if not exists dolor_despues smallint check (dolor_despues between 0 and 10);
