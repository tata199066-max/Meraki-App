-- Estrategia de zonas gratis (decisión de Mary, 15 nov 2026):
-- GRATIS (4): trapecio (la llamativa y muy buscada) + pantorrillas, antebrazo y pecho (menos buscadas).
-- PREMIUM: todo lo demás, incluyendo mandíbula y espalda baja (lumbar), que pasan a Premium.
-- IMPORTANTE: ejecutar JUSTO CUANDO se publique el código nuevo (js/zonas.js trae el mismo cambio).
-- Si se ejecuta antes, la app actual mostraría "Gratis" en zonas cuyos pasos la base de datos ya bloquea.
update public.zonas set premium = false where id in ('trapecio','pantorrillas','antebrazo','pectorales');
update public.zonas set premium = true  where id not in ('trapecio','pantorrillas','antebrazo','pectorales');
