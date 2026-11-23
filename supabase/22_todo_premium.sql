-- Decisión de Mary (23 nov 2026): todo el contenido es de pago. Quien se registra hace el cuestionario,
-- ve su plan personalizado y los planes; solo entra a las zonas cuando paga.
-- Ejecutar JUSTO CUANDO se publique el código nuevo.
update public.zonas set premium = true;
update public.estiramientos set premium = true;
update public.masajes_pareja set premium = true;
