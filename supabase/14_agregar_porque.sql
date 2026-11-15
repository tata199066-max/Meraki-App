-- Meraki App: cada paso puede explicar el "por qué" de lo que se hace.
-- Es una columna opcional: si un paso no la tiene, simplemente no muestra la explicación.
-- Ejecutar ANTES de publicar el código nuevo (no afecta a la app actual).
alter table public.pasos_zona add column if not exists porque text;
