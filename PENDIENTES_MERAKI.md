# Pendientes de Meraki App (anotado el 3 de noviembre de 2026)

## PLAN "APP SIN QUEJAS" (15 nov 2026, según investigación de mercado; ver Downloads\MERAKI\Investigacion de mercado Meraki.md)
Hallazgos de la revisión del código:
- Racha: `registrarSesionHoy` (js/data.js) vuelve a 1 si falta un día (culpa, la queja nº 5 de otras apps) y además se llama al ABRIR inicio.html, o sea cuenta abrir la app como si fuera una sesión.
- Cronómetro (js/zona.js): usa setInterval (se atrasa con pantalla bloqueada), no mantiene la pantalla encendida, no avisa "prepárate", no muestra cuánto dura el nivel completo ni avanza solo.
- Las rutinas combinadas solo aparecen tras 3 zonas con nivel 2 (un usuario nuevo nunca las ve). No hay rutina rápida de 3 a 5 min desde el día 1.
- No hay recordatorios. No hay escala de dolor antes/después (solo emojis) = no hay avance medible.
- Niveles se desbloquean por días (0, 3, 7, 14, 21): quien paga puede sentir "pagué y está bloqueado" (decisión de Mary pendiente).
- Falta "qué es gratis y qué es premium" claro antes de pagar.
LOTE 1 (propuesto, un solo deploy): racha amable ("días de constancia" que no se reinicia + "bienvenida de vuelta"; contar solo al terminar un nivel); cronómetro nuevo (cuenta atrás de 5 s, no se atrasa, pantalla encendida, vibración, avance automático opcional, duración total del nivel); escala de dolor 0-10 antes y después con gráfico en Mi progreso; "Rutina rápida de 5 min" y botones por situación (Pausa de oficina, Antes de dormir, Después de manejar, Cuidadora) desde el día 1 con zonas gratis; "¿Dónde te duele hoy?" en Inicio; aviso de mareo en cuello y nuca; prótesis en cuestionario y Seguridad; frase de expectativa en piriforme; tabla "Gratis vs Premium" en planes.
LOTE 2: video corto "Ver cómo se hace" por zona; reto gratis de 7 días; recordatorios (PWA/WhatsApp); fotos por paso en las demás zonas; masaje en pareja y estiramientos con fotos por paso.
Estado de oferta: 50 cupos hasta el 30 de nov (planes.html ya publicado así; esta nota de abajo sobre 100 cupos/15 nov quedó vieja).

## ESTADO DEL PLAN (15 nov 2026, noche) — construido en el computador, NADA publicado
Decisiones de Mary: descanso de 3 días entre sesiones de una zona (domingo → miércoles → sábado), sin "ya tengo experiencia"; sesiones largas y muy explicadas con "por qué" (campo nuevo `porque`, **negrita** y __subrayado__); estiramientos de la zona en cada sesión; sin reto gratis; videos "Ver cómo se hace" los graba ella después (YouTube no listado); recordatorio solo con botón de calendario; zonas gratis = Trapecio (llamativa) + Pantorrillas + Antebrazo + Pecho; Mandíbula y Lumbar pasan a Premium.
HECHO (local): js/data.js (días de constancia, fecha local), js/niveles.js (descanso 3 días, `porque`), js/zona.js (cronómetro nuevo, pantalla de descanso, calendario .ics, tiempo total), js/zonas.js (zonas gratis), inicio/progreso/quiz (racha amable), supabase/14_agregar_porque.sql, 15_trapecio_detallado.sql, 16_zonas_gratis_estrategia.sql.
ORDEN DE PUBLICACIÓN: 1) ejecutar 14; 2) publicar código (15 créditos); 3) ejecutar 15 y 16 JUSTO después. Los textos de las demás zonas se suben después por SQL sin créditos.
FALTA (Claude): reescribir las otras 14 zonas (piriforme, nuca, sien, hombro, omóplatos, dorsal, planta, mano, abdomen premium; pantorrillas, antebrazo, pecho gratis; mandíbula y lumbar) y re-asignar las 10 fotos del piriforme a los pasos nuevos (va en el código); pantalla de vista previa para zonas Premium (qué vas a ver); tabla Gratis vs Premium en planes; "Tu plan de hoy"; botones por situación; "¿Dónde te duele hoy?"; escala de dolor 0-10 antes/después; avisos de mareo (cuello/nuca) y prótesis (cuestionario y Seguridad); rutinas combinadas con estiramientos; masaje en pareja y estiramientos en el formato nuevo; prueba completa con la base real (entrar, navegar, usuario gratis y premium).
FALTA (Mary): revisar textos como masoterapeuta (manos, lados, estiramientos); fotos/videos de la técnica; subir precios en Hotmart tras 50 cupos o 30 nov.

## ACTUALIZACIÓN (15 nov, noche): LAS 15 ZONAS YA ESTÁN ESCRITAS (local, sin publicar)
SQL listos (ejecutar en este orden JUSTO al publicar el código): 14_agregar_porque (antes de publicar), luego 15_trapecio, 17_piriforme, 18_cabeza_y_lumbar (nuca, sien, mandíbula, lumbar), 19_hombro_espalda_pie (hombro, omóplatos, dorsal, planta), 20_ultimas_zonas (pantorrillas, antebrazo, mano, pecho, abdomen) y 16_zonas_gratis_estrategia.
Código local: vista previa Premium en zona.js, fotos del piriforme nuevas (images/pir2-*.jpg, sin la barra "NIVEL · PASO"), estiramiento figura 4 (images/est-cadera.png), `duracion` por zona en zonas.js.
FALTA todavía: tabla Gratis vs Premium en planes.html; "Tu plan de hoy"; botones por situación; ¿Dónde te duele hoy?; escala de dolor 0-10; avisos prótesis (quiz y Seguridad); rutinas combinadas; masaje en pareja y estiramientos en formato nuevo; prueba completa con base real; revisión de Mary de los textos.

## PUBLICADO el 15 nov 2026 (~12:40): commit 75eb1f5 (15 créditos Netlify, quedan ~270)
Supabase ejecutado: 14 (columna porque), 21 (columnas de molestia), 15+17+18, 19+20+16. Verificado: 561 pasos, 561 con porque, 75 niveles, zonas gratis = trapecio, pantorrillas, antebrazo, pectorales.
Pendiente después: masajes en pareja y estiramientos en formato nuevo; videos "Ver cómo se hace" (Mary); probar con sesión real de Mary (admin) y una cuenta gratis; versión corta de rutinas combinadas (24 min); subir precios Hotmart tras 50 cupos o 30 nov; Netlify badge.

## Regla para cuidar los créditos
- **Textos de pasos (base de datos Supabase):** se cambian al instante y NO gastan créditos de Netlify.
- **Código y fotos nuevas:** cada publicación gasta 15 créditos de Netlify. Se juntan en **un solo lote** y se publican una vez.
- Netlify: quedan unos 125 de 300. Se renuevan el **10 de noviembre**. No publicar nada hasta que Nicol publique (4 de noviembre), salvo urgencia.
- Fotos con IA (Higgsfield): solo con una foto real de Mary como guía, 1 prueba y revisión antes de mostrar. Nunca para ubicar anatomía sin referencia.

## Piriforme
- [x] Textos de los 5 niveles en palabras sencillas, con balanceo, silla o piso, y "solo con pelota".
- [x] Nivel 1 y 2: collage del punto del centro (pierna cruzada y sin cruzar) y foto de la posición.
- [x] Nivel 3: foto del punto de arriba y texto (cruzar la pierna que NO duele, pelota debajo de la que sí duele, dejarse caer un poco hacia atrás). Mary debe revisar que foto y texto coincidan.
- [x] Niveles 2, 4 y 5 con textos distintos (3 de noviembre): 2 = pulsos; 4 = punto de abajo con las dos piernas abajo, abriendo y cerrando las rodillas (idea de Mary); 5 = los 3 puntos y recorrido final rodando la pelota (idea de Claude, Mary debe validarla como masoterapeuta).
- [x] Estructura de niveles según la técnica de Mary (3 de noviembre): Nivel 1 "Soltar" = calentar con la mano, mover la pelota con POCO peso, luego dejar caer un poco más de peso y quedarse quieta en el punto de más tensión. Nivel 2 "Profundizar" = todo el peso desde el inicio, presiona y suelta, y quieta en el punto exacto con más precisión. Niveles 3 a 5 ya son distintos (punto de arriba / punto de abajo con rodillas / recorrido).
- [ ] **Efecto "wow" visual (lote después del 10 de nov):** que cada nivel se vea distinto, no solo se lea. Plan: etiqueta de nivel en cada foto ("NIVEL 1 · POCO PESO", "NIVEL 2 · TODO EL PESO"), flechas dibujadas por código (gratis) que muestren el movimiento (mover la pelota, presiona y suelta, abrir y cerrar rodillas) y una foto real de Mary como guía para las fotos nuevas de cada nivel.
- [ ] Nivel 4: sin foto (abrir y cerrar las rodillas con la pelota en el punto de abajo). Hacerla en el lote de después del 10 de noviembre, con una foto real de Mary como guía.
- [ ] En `js/zonas.js` (código, va en el lote) quitar la palabra "pulsos" de los títulos de nivel (lumbar, mandíbula, mano y piriforme): cambiarla por "presionando y soltando". Los pasos en la base de datos ya no la tienen.
- [ ] Cambiar los títulos de los niveles en `js/zonas.js` (código, va en el lote): nivel 4 = "Punto de abajo, abriendo las piernas"; nivel 5 = "Rutina completa (3 puntos y recorrido)".
- [ ] Foto del calentamiento con la mano sobre el glúteo (Mary la toma con el celular; la IA no la hizo bien y el filtro la bloqueó).
- [ ] Video corto de Mary (30 s) del piriforme con la pelota, subido a YouTube "no listado", con botón "Ver cómo se hace".

## Lote listo para publicar (preparado el 3 de noviembre, NO publicado todavía; una sola actualización)
- 10 imágenes del piriforme con etiqueta y flechas (niveles 1 a 5) + `FOTOS_PASOS` en `js/zonas.js`.
- Títulos de nivel del piriforme y quitar "pulsos" de los títulos de lumbar, mandíbula y mano.
- `js/zona.js`: se oculta la tarjeta genérica de técnica en el piriforme (decía "yemas de los dedos" y "repite el recorrido", que contradecía la técnica con pelota) y se agrega una línea que explica que cada nivel se desbloquea con los días.
- `js/diagramas.js`: "Calienta..." se reconoce como calentamiento.
- `automasaje.html` y `seguridad.html`: ya no dicen "todas las técnicas son con las manos" (el piriforme es solo con pelota).
- Decisiones de Mary pendientes: acortar el cuestionario (14 pantallas), y el link "¿Olvidaste tu contraseña?".

## Estado al cierre del 3 de noviembre de 2026
- Publicado y verificado en vivo: piriforme por niveles con imágenes, cuestionario de 5 pantallas, sin "olvidaste tu contraseña", textos sin contradicciones.
- Hotmart: webhook "Meraki App - Activar suscripcion" encendido, versión 2.0.0, 7 eventos, ahora solo con el producto "Meraki App Premium". Avisos de prueba del 23/09 respondieron 200.
- Compra de prueba: Mary decidió no hacerla (comisiones). La primera venta real es la prueba: verificar en Supabase que quedó premium y contó el cupo; si no, activar a mano con el correo de Hotmart.
- Netlify: unos 110 de 300 créditos; renueva el 10 de nov. No publicar más hasta que Nicol publique.
- Nicol publica el video alrededor del 4 de nov (Mary aún espera que se lo entreguen).

## Lanzamiento
- [ ] Compra de prueba del plan de 1 mes ($24.900) con el mismo correo del registro; luego revisar en Supabase que quedó premium y que cuenta el cupo.
- [ ] Mary ya dio acceso premium a Nicol (no hace falta su correo).
- [ ] Nicol publica en Facebook alrededor del 4 de noviembre. Guion en el estilo de ella (reto con la mamá y Mariana, tema del piramidal). Pendiente confirmar guion final y mensaje.
- [ ] Hotmart: las ofertas viejas (Plan 3 meses US$12,99 y Plan 1 semana US$3,49) siguen activas; solo se pueden eliminar a mano.
- [ ] Subir precios cuando se vendan los 100 cupos o después del 15 de noviembre (en Hotmart y en `planes.html`).
- [ ] Sello "Powered by Netlify": probablemente se quita con el plan de US$9; decidir el día que Nicol publique viendo los créditos.

## Mejoras para después del lanzamiento
- [ ] Fotos por paso en los otros 7 masajes en pareja y en los estiramientos (hoy tienen una sola foto fija).
- [ ] Revisar en celular cómo se ven los textos nuevos de todas las zonas.
