/*
  Meraki App — Pantalla de detalle de zona: niveles con candado, diagramas,
  temporizador, gráfico de estrés (solo zonas emocionales), y el check-in
  de "¿cómo te sentiste?" + descanso + bebida al terminar cada nivel.

  Los pasos de cada nivel se piden en tiempo real a Supabase (tabla
  pasos_zona). Si la zona es premium y la persona no tiene acceso, la base
  de datos simplemente no entrega esos pasos (Row Level Security) — esta
  pantalla además evita mostrar el candado equivocado revisando el acceso
  antes de pedirlos.
*/

let usuarioZona = null;
const idZona = new URLSearchParams(window.location.search).get('id');
const zona = obtenerZonaPorId(idZona);

const contenedor = document.getElementById('contenido-zona');

let nivelIndice = 0;
let nivelCargadoIndice = -1;
let pasosActuales = [];
let pasoIndice = 0;
let segundosRestantes = 0;
let temporizadorId = null;
let enPausa = true;
let modo = 'niveles'; // niveles | checkin | checkinExtra | descanso | final
let checkinRespuestaTemp = null;
let dolorAntes = null;      // 0 a 10, antes de empezar la técnica (null = aún no responde)
let dolorDespues = null;    // 0 a 10, al terminar
let dolorAntesOmitido = false;
let bebidaElegida = null;
let finTimestamp = 0;       // momento (ms) en que termina el paso, para que el cronómetro no se atrase
let prepFinTimestamp = 0;   // momento en que termina la cuenta de "Prepárate"
let inicioSonado = false;
let pantallaEncendida = null;
const SEGUNDOS_PREPARACION = 5;

/* Texto con formato sencillo: **negrita** y __subrayado__ (se escapa todo lo demás). */
function formatearTexto(texto) {
  return String(texto || '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/__(.+?)__/g, '<u>$1</u>')
    .replace(/\n/g, '<br>');
}

function fechaLarga(fechaISO) {
  return new Date(fechaISO + 'T00:00:00').toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
}

/* Enlace que agrega un recordatorio de todo el día al calendario del celular (archivo .ics). */
function enlaceCalendario(fechaISO, titulo) {
  const dia = fechaISO.replace(/-/g, '');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Meraki App//ES', 'BEGIN:VEVENT',
    'UID:meraki-' + dia + '-' + Math.random().toString(36).slice(2) + '@meraki-app',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z',
    'DTSTART;VALUE=DATE:' + dia,
    'SUMMARY:' + titulo,
    'DESCRIPTION:Tu músculo ya descansó. Entra a Meraki App para tu siguiente técnica.',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
}

function autoAvanceActivo() {
  try { return localStorage.getItem('meraki_auto_avance') === '1'; } catch (e) { return false; }
}
async function pedirPantallaEncendida() {
  try { if ('wakeLock' in navigator) pantallaEncendida = await navigator.wakeLock.request('screen'); } catch (e) {}
}
function soltarPantalla() {
  try { if (pantallaEncendida) { pantallaEncendida.release(); pantallaEncendida = null; } } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !enPausa) pedirPantallaEncendida();
});

/* ---------- Guía general de la técnica, según el tipo de movimiento ----------
   No repite lo que ya dice el paso específico — explica de forma general
   qué es un punto gatillo y cómo se siente, y cómo ejecutar cada tipo de
   movimiento (por qué calentar, cómo sostener la presión y soltar, cómo
   deslizar con presión media y cuántas veces repetir). */
const GUIA_TECNICA = {
  deslizar: '<strong>¿Por qué calentar primero?</strong> Deslizar antes de presionar prepara el músculo, mejora la circulación y hace que el punto de tensión duela menos al trabajarlo después. Desliza con una presión media y pareja, sin detenerte todavía en ningún punto — puedes repetir el recorrido 3 a 5 veces.',
  circular: '<strong>¿Qué es un punto gatillo?</strong> Es una zona pequeña del músculo que se siente como una bolita o un nudo tenso al tocarla — ahí se concentra la tensión. Con las yemas de los dedos, haz círculos pequeños y firmes justo sobre ese punto, sin deslizarte hacia otro lado.',
  sostener: '<strong>Cómo sostener la presión:</strong> cuando sientas la bolita o el punto tenso, presiona firme pero sin llegar a un dolor agudo — debe sentirse como "duele bien". Mantén esa presión contando los segundos del temporizador, y suelta poco a poco, sin quitar la mano de golpe.',
  presionar: '<strong>Cómo hacer esta presión:</strong> baja con una presión media y constante hasta sentir el punto de tensión, sostén un momento ahí, y suelta despacio. Repite el mismo recorrido 3 a 5 veces, bajando la intensidad si sientes una molestia que se dispara hacia otra parte del cuerpo.',
};

/* El formato de tiempo y los pitidos de inicio/fin viven en
   js/temporizador.js (compartido con la pantalla de masaje en pareja). */

function tieneAccesoPremium() {
  return usuarioZona.rol === 'admin' || usuarioZona.estado_suscripcion === 'activo';
}

function puedeVerZona() {
  return !zona.premium || tieneAccesoPremium();
}

// Foto del paso (si la zona la tiene en FOTOS_PASOS); si no, null y se usa el dibujo.
function fotoDelPaso(numeroNivel, numeroPaso) {
  const porNivel = FOTOS_PASOS[zona.id] && FOTOS_PASOS[zona.id][numeroNivel];
  return (porNivel && porNivel[numeroPaso]) || null;
}

async function render() {
  if (!zona) {
    contenedor.innerHTML = '<p>No encontramos esta zona.</p>';
    return;
  }

  document.getElementById('titulo-zona').textContent = zona.nombre;

  if (!puedeVerZona()) {
    renderCandado();
    return;
  }

  if (modo === 'niveles') {
    await renderPrincipal();
  } else if (modo === 'dolorDespues') {
    renderDolorDespues();
  } else if (modo === 'checkin') {
    renderCheckin();
  } else if (modo === 'checkinExtra') {
    renderCheckinExtra();
  } else if (modo === 'descanso') {
    await renderDescansoBebida();
  } else if (modo === 'final') {
    renderFinal();
  }
}

function renderTarjetasInfo() {
  const etiqueta = zona.premium
    ? '<span class="etiqueta etiqueta-premium">Premium</span>'
    : '<span class="etiqueta etiqueta-gratis">Gratis</span>';

  const avisoPremium = '';

  let grafico = '';
  if (zona.categoriaEmocional) {
    grafico = `
      <div class="tarjeta">
        <span class="etiqueta-info" style="color:var(--verde-oscuro);">Conexión con el estrés</span>
        ${generarGraficoEmocional()}
        <p class="texto-suave" style="margin-top:6px; margin-bottom:0;">Cuando el estrés se sostiene en el tiempo, la tensión muscular en esta zona tiende a subir mientras la sensación de calma baja — trabajar la zona ayuda a revertir esa curva.</p>
      </div>
    `;
  }

  return `
    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom:14px;">
      <h1 style="margin-bottom:0;">${zona.nombre}</h1>
      ${etiqueta}
    </div>
    ${avisoPremium}
    ${zona.notaFotos ? `<div class="mensaje-aviso">${zona.notaFotos}</div>` : ''}
    <div class="tarjeta info-tarjeta">
      <span class="etiqueta-info">Por qué se tensiona</span>
      <p style="margin-bottom:0;">${zona.porQue}</p>
    </div>
    <div class="tarjeta info-tarjeta">
      <span class="etiqueta-info">Lo que conviene saber</span>
      <p style="margin-bottom:0;">${zona.datoClinico}</p>
    </div>
    <div class="tarjeta info-tarjeta evitar">
      <span class="etiqueta-info">Cuándo evitarla</span>
      <p style="margin-bottom:0;">${zona.evitarSi}</p>
    </div>
    ${grafico}
  `;
}

function generarGraficoEmocional() {
  return `
    <svg class="grafico-emocional" viewBox="0 0 260 110" xmlns="http://www.w3.org/2000/svg">
      <text x="0" y="12" font-size="10" fill="${NEGRO}" font-family="Manrope, sans-serif">Tensión muscular</text>
      <path d="M10 70 C 80 60, 140 30, 250 15" fill="none" stroke="#b3453e" stroke-width="3" stroke-linecap="round" />
      <text x="0" y="105" font-size="10" fill="${NEGRO}" font-family="Manrope, sans-serif">Calma</text>
      <path d="M10 40 C 80 55, 140 85, 250 95" fill="none" stroke="${VERDE}" stroke-width="3" stroke-linecap="round" />
      <text x="150" y="10" font-size="9" fill="#5a5a5a" font-family="Manrope, sans-serif">estrés sostenido en el tiempo →</text>
    </svg>
  `;
}

/* Vista previa de una zona Premium: que la persona entienda QUÉ va a recibir antes de pagar.
   No muestra los pasos (esos los protege la base de datos), solo la estructura y fotos de muestra. */
function fotosDeMuestra() {
  const mapa = FOTOS_PASOS[zona.id];
  if (mapa) {
    const vistas = [];
    Object.keys(mapa).forEach(n => Object.keys(mapa[n]).forEach(paso => {
      const f = mapa[n][paso];
      if (f.indexOf('pir2-') !== -1 && vistas.indexOf(f) === -1) vistas.push(f);
    }));
    return vistas.slice(0, 3);
  }
  return ['images/musculo-' + zona.id.replace(/_/g, '-') + '.png'];
}

function renderVistaPreviaPremium() {
  const listaNiveles = zona.niveles.map(n =>
    `<li><strong>Nivel ${n.numero}:</strong> ${n.titulo}${n.avanzado ? ' <span class="etiqueta etiqueta-premium">Avanzado</span>' : ''}</li>`
  ).join('');
  const fotos = fotosDeMuestra().map(f =>
    `<img src="${f}" alt="Así se ve ${zona.nombre}" style="width:100%; border-radius:12px; margin-bottom:8px;" />`
  ).join('');
  const duracion = zona.duracion
    ? `<li>Cada técnica dura unos <strong>${zona.duracion} minutos</strong>, con cronómetro y calentamiento de la zona.</li>`
    : '<li>Cada paso trae su cronómetro, y termina con un estiramiento suave cuando la zona lo permite.</li>';
  return `
    <div class="tarjeta">
      <span class="etiqueta-info" style="color:var(--verde-oscuro);">Así se ve por dentro</span>
      ${fotos}
      <p class="texto-suave" style="margin:6px 0 10px;">Esto es lo que vas a trabajar, en este orden:</p>
      <ul style="margin:0 0 12px 18px; line-height:1.55;">${listaNiveles}</ul>
      <p class="texto-suave" style="margin-bottom:6px;"><strong>Qué incluye:</strong></p>
      <ul class="texto-suave" style="margin:0 0 4px 18px; line-height:1.55;">
        ${duracion}
        <li>Cada paso te explica <strong>por qué</strong> se hace así, para que entiendas lo que haces.</li>
        <li>Entre sesiones el músculo descansa, y la app te dice <strong>cuándo volver</strong>.</li>
        <li>Si algo no se siente bien, te dice cuándo parar.</li>
      </ul>
    </div>`;
}

function renderCandado() {
  contenedor.innerHTML = renderTarjetasInfo() + renderVistaPreviaPremium() + `
    <div class="tarjeta candado">
      <div class="icono-candado">🔒</div>
      <h3>Desbloquea la técnica de esta zona</h3>
      <p class="texto-suave">La técnica paso a paso, con imagen y cronómetro de cada paso. Pago único, no se renueva solo.</p>
      <button class="boton boton-primario" id="boton-suscribirse" style="margin-top:8px;">Ver planes</button>
    </div>
  `;
  document.getElementById('boton-suscribirse').addEventListener('click', () => {
    window.location.href = 'planes.html';
  });
}

function renderCaminoNiveles(estadoNiveles) {
  const botones = estadoNiveles.map(({ nivel, indice, completado, disponible, diasFaltantes }) => {
    let clase = 'nivel-boton';
    let icono = nivel.numero;
    let dia = 'Disponible';
    if (completado) { clase += ' completado'; icono = '✅'; dia = 'Hecho'; }
    if (!disponible) { clase += ' bloqueado'; icono = '🔒'; dia = diasFaltantes > 0 ? `en ${diasFaltantes}d` : 'Antes, el anterior'; }
    else if (!completado && indice === nivelIndice) { clase += ' activo'; }
    return `
      <button class="${clase}" data-indice="${indice}">
        <span class="icono-estado">${icono}</span>
        <span class="num">Nivel ${nivel.numero}</span>
        <span class="dia">${dia}</span>
      </button>
    `;
  }).join('');

  return `<div class="camino-niveles">${botones}</div>
    <p class="texto-suave" style="font-size:13px; margin-top:8px;">Después de cada técnica, el músculo descansa unos días (hoy domingo, de nuevo el miércoles). Toca un nivel con candado para ver cuándo se abre y por qué.</p>`;
}

function botonesEscala(idPrefijo) {
  let b = '';
  for (let n = 0; n <= 10; n++) b += `<button class="opcion-checkin" data-valor="${n}" style="display:inline-block; width:calc(33.3% - 8px); margin:4px; text-align:center;">${n}</button>`;
  return b + `<button class="opcion-checkin" data-valor="omitir" style="margin-top:8px;">Prefiero no decirlo</button>`;
}

function renderDolorAntes() {
  contenedor.innerHTML = `
    <h2 style="margin-top:20px;">Antes de empezar</h2>
    <p>¿Cuánta molestia sientes <strong>ahora</strong> en esta zona?</p>
    <p class="texto-suave" style="font-size:13px;">0 es nada de molestia y 10 es la peor. Al terminar te volvemos a preguntar, para que veas cómo cambia.</p>
    ${botonesEscala()}
  `;
  contenedor.querySelectorAll('.opcion-checkin').forEach(boton => {
    boton.addEventListener('click', () => {
      if (boton.dataset.valor === 'omitir') { dolorAntesOmitido = true; dolorAntes = null; }
      else { dolorAntes = Number(boton.dataset.valor); }
      render();
    });
  });
}

function renderDolorDespues() {
  contenedor.innerHTML = `
    <h2 style="margin-top:20px;">¿Y ahora?</h2>
    <p>¿Cuánta molestia sientes <strong>ahora</strong> en esta zona?</p>
    ${dolorAntes !== null ? `<p class="texto-suave" style="font-size:13px;">Antes de empezar dijiste <strong>${dolorAntes}</strong>.</p>` : ''}
    ${botonesEscala()}
  `;
  contenedor.querySelectorAll('.opcion-checkin').forEach(boton => {
    boton.addEventListener('click', () => {
      dolorDespues = boton.dataset.valor === 'omitir' ? null : Number(boton.dataset.valor);
      modo = 'checkin';
      render();
    });
  });
}

function renderTarjetaDescanso(nivelInfo) {
  if (nivelInfo.motivo === 'anterior') {
    return `
      <div class="tarjeta candado">
        <div class="icono-candado">🔒</div>
        <h3>Primero completa el Nivel ${nivelInfo.nivel.numero - 1}</h3>
        <p class="texto-suave">Cada nivel trabaja un punto distinto y se apoya en el anterior. Ve en orden: así tu cuerpo se acostumbra poco a poco.</p>
      </div>`;
  }
  const dias = nivelInfo.diasFaltantes;
  const cuando = nivelInfo.fechaDisponible ? fechaLarga(nivelInfo.fechaDisponible) : `en ${dias} días`;
  return `
    <div class="tarjeta candado" style="text-align:left;">
      <div class="icono-candado" style="text-align:center;">🌿</div>
      <h3 style="text-align:center;">Tu músculo está descansando</h3>
      <p style="text-align:center; margin-bottom:12px;">Este nivel se abre el <strong>${cuando}</strong>${dias > 0 ? ` (en ${dias} día${dias === 1 ? '' : 's'})` : ''}.</p>
      <p class="texto-suave" style="margin-bottom:6px;"><strong>¿Por qué hay que esperar?</strong></p>
      <ul class="texto-suave" style="margin:0 0 12px 18px; line-height:1.5;">
        <li>Cuando presionas un músculo, sus fibras quedan <u>sensibles</u> y necesitan tiempo para recuperarse.</li>
        <li>Si lo trabajas otra vez muy pronto, la molestia puede <u>subir en vez de bajar</u>.</li>
        <li>El cuerpo se adapta <u>poco a poco</u>: más presión o más seguido no es mejor.</li>
        <li>Una técnica constante y suave, con descanso entre sesiones, rinde más que una fuerte todos los días.</li>
      </ul>
      <p class="texto-suave" style="margin-bottom:12px;">Mientras tanto, puedes trabajar <strong>otra zona</strong> o hacer un estiramiento suave.</p>
      <a href="automasaje.html" class="boton boton-primario" style="margin-bottom:10px;">Trabajar otra zona</a>
      ${nivelInfo.fechaDisponible ? `<a href="${enlaceCalendario(nivelInfo.fechaDisponible, 'Meraki: tu siguiente nivel de ' + zona.nombre)}" download="meraki-recordatorio.ics" class="boton boton-secundario">Recordarme ese día en mi calendario</a>` : ''}
    </div>`;
}

async function renderPrincipal() {
  const estadoNiveles = await obtenerEstadoNiveles(usuarioZona, zona);
  const nivelInfo = estadoNiveles[nivelIndice];
  const nivel = nivelInfo.nivel;

  let contenidoNivel = '';
  if (!nivelInfo.disponible) {
    contenidoNivel = renderTarjetaDescanso(nivelInfo);
  } else {
    if (dolorAntes === null && !dolorAntesOmitido) {
      renderDolorAntes();
      return;
    }
    if (nivelCargadoIndice !== nivelIndice) {
      contenedor.innerHTML = renderTarjetasInfo() + `<h2 style="margin-top:8px; margin-bottom:0;">Niveles</h2>${renderCaminoNiveles(estadoNiveles)}<p class="texto-suave" style="margin-top:20px;">Cargando la técnica...</p>`;
      pasosActuales = await obtenerPasosNivel(zona.id, nivel.numero);
      nivelCargadoIndice = nivelIndice;
      pasoIndice = 0;
      iniciarPasoActual();
    }

    const paso = pasosActuales[pasoIndice];
    const esUltimo = pasoIndice === pasosActuales.length - 1;
    const tipoMovimiento = inferirTipoMovimiento(paso.titulo);
    const minutosTotales = Math.max(1, Math.round(pasosActuales.reduce((t, p) => t + p.segundos, 0) / 60));
    contenidoNivel = `
      <h2 style="margin-top:8px; margin-bottom:2px;">${nivel.titulo}${nivel.avanzado ? ' <span class="etiqueta etiqueta-premium">Avanzado</span>' : ''}</h2>
      <p class="texto-suave" style="margin-top:0; font-size:13px;">Este nivel dura unos ${minutosTotales} minutos. Puedes pausar cuando quieras.</p>
      <div class="tarjeta">
        <div class="paso-contador">Paso ${pasoIndice + 1} de ${pasosActuales.length}</div>
        ${fotoDelPaso(nivel.numero, pasoIndice + 1)
          ? `<img src="${fotoDelPaso(nivel.numero, pasoIndice + 1)}" alt="${paso.titulo}" class="foto-tecnica foto-paso" />`
          : `<div class="diagrama-unico">
          <div class="diagrama-titulo">${zona.nombre}</div>
          ${generarDiagramaCompleto(zona.id, nivel.numero, tipoMovimiento)}
        </div>`}
        <h3>${paso.titulo}</h3>
        <p>${formatearTexto(paso.detalle)}</p>
        ${paso.porque ? `<div class="tarjeta-guia-tecnica"><strong>¿Por qué lo hacemos así?</strong><br>${formatearTexto(paso.porque)}</div>` : ''}
        <p class="texto-suave" style="font-size:13px;">Lee el paso, mira la imagen y toca Iniciar. Tienes 5 segundos para prepararte; cuando suene el cronómetro, toca Siguiente paso.</p>
        ${(FOTOS_PASOS[zona.id] || paso.porque) ? '' : `<div class="tarjeta-guia-tecnica">${GUIA_TECNICA[tipoMovimiento]}</div>`}
        <div class="temporizador" id="texto-temporizador">${formatearTiempo(segundosRestantes || paso.segundos)}</div>
        <div class="controles-paso" style="margin-bottom:10px;">
          <button class="boton boton-secundario" id="boton-pausa">${enPausa ? 'Iniciar' : 'Pausar'}</button>
          <button class="boton boton-secundario" id="boton-reiniciar">Reiniciar</button>
        </div>
        <label style="display:flex; gap:8px; align-items:center; font-size:13px; margin:0 0 12px;">
          <input type="checkbox" id="auto-avance" ${autoAvanceActivo() ? 'checked' : ''} />
          Pasar solo al siguiente paso cuando termine el tiempo
        </label>
        <button class="boton boton-primario" id="boton-siguiente-paso">${esUltimo ? 'Terminar nivel' : 'Siguiente paso'}</button>
      </div>
    `;
  }

  contenedor.innerHTML = renderTarjetasInfo() + `
    <h2 style="margin-top:8px; margin-bottom:0;">Niveles</h2>
    ${renderCaminoNiveles(estadoNiveles)}
    ${contenidoNivel}
  `;

  contenedor.querySelectorAll('.nivel-boton[data-indice]').forEach(boton => {
    boton.addEventListener('click', () => {
      detenerTemporizador();
      nivelIndice = Number(boton.dataset.indice);
      dolorAntes = null; dolorAntesOmitido = false;
      segundosRestantes = 0;
      enPausa = true;
      render();
    });
  });

  if (nivelInfo.disponible) {
    document.getElementById('boton-pausa').addEventListener('click', alternarPausa);
    document.getElementById('boton-reiniciar').addEventListener('click', reiniciarPaso);
    document.getElementById('boton-siguiente-paso').addEventListener('click', siguientePaso);
    document.getElementById('auto-avance').addEventListener('change', e => {
      try { localStorage.setItem('meraki_auto_avance', e.target.checked ? '1' : '0'); } catch (err) {}
    });
  }
}


function nivelActual() {
  return zona.niveles[nivelIndice];
}

function iniciarPasoActual() {
  detenerTemporizador();
  segundosRestantes = pasosActuales[pasoIndice].segundos;
  enPausa = true;
}

function detenerTemporizador() {
  if (temporizadorId) {
    clearInterval(temporizadorId);
    temporizadorId = null;
  }
  soltarPantalla();
}

function textoDelCronometro() {
  const ahora = Date.now();
  if (ahora < prepFinTimestamp) return 'Prepárate… ' + Math.ceil((prepFinTimestamp - ahora) / 1000);
  return formatearTiempo(Math.max(Math.ceil((finTimestamp - ahora) / 1000), 0));
}

function avanceDelCronometro() {
  const ahora = Date.now();
  if (!inicioSonado && ahora >= prepFinTimestamp) {
    inicioSonado = true;
    sonarInicio();
  }
  const restante = Math.ceil((finTimestamp - ahora) / 1000);
  if (ahora >= prepFinTimestamp) segundosRestantes = Math.max(restante, 0);
  const elTexto = document.getElementById('texto-temporizador');
  if (elTexto) elTexto.textContent = textoDelCronometro();
  if (restante <= 0) {
    detenerTemporizador();
    enPausa = true;
    segundosRestantes = 0;
    sonarFin();
    try { if (navigator.vibrate) navigator.vibrate([250, 120, 250]); } catch (e) {}
    const elBoton = document.getElementById('boton-pausa');
    if (elBoton) elBoton.textContent = 'Iniciar';
    if (autoAvanceActivo()) {
      setTimeout(() => {
        const siguiente = document.getElementById('boton-siguiente-paso');
        if (modo === 'niveles' && siguiente) siguiente.click();
      }, 1500);
    }
  }
}

function alternarPausa() {
  if (enPausa) {
    const duracionPaso = pasosActuales[pasoIndice].segundos;
    if (segundosRestantes <= 0) segundosRestantes = duracionPaso;
    const empiezaDeCero = segundosRestantes >= duracionPaso;
    enPausa = false;
    const ahora = Date.now();
    prepFinTimestamp = empiezaDeCero ? ahora + SEGUNDOS_PREPARACION * 1000 : ahora;
    finTimestamp = prepFinTimestamp + segundosRestantes * 1000;
    inicioSonado = !empiezaDeCero;
    if (!empiezaDeCero) sonarInicio();
    pedirPantallaEncendida();
    document.getElementById('boton-pausa').textContent = 'Pausar';
    temporizadorId = setInterval(avanceDelCronometro, 250);
    avanceDelCronometro();
  } else {
    if (Date.now() >= prepFinTimestamp) {
      segundosRestantes = Math.max(Math.ceil((finTimestamp - Date.now()) / 1000), 0);
    }
    enPausa = true;
    detenerTemporizador();
    document.getElementById('boton-pausa').textContent = 'Iniciar';
    const elTexto = document.getElementById('texto-temporizador');
    if (elTexto) elTexto.textContent = formatearTiempo(segundosRestantes);
  }
}

function reiniciarPaso() {
  iniciarPasoActual();
  render();
}

async function siguientePaso() {
  detenerTemporizador();
  const nivel = nivelActual();
  if (pasoIndice < pasosActuales.length - 1) {
    pasoIndice++;
    iniciarPasoActual();
    await render();
    window.scrollTo(0, 0);
  } else {
    await marcarNivelCompletado(usuarioZona.id, zona.id, nivel.numero);
    await registrarSesionHoy(usuarioZona.id);
    modo = 'dolorDespues';
    await render();
    window.scrollTo(0, 0);
  }
}

/* ---------- Check-in + descanso + bebida ---------- */

function renderCheckin() {
  contenedor.innerHTML = `
    <h2 style="margin-top:20px;">¿Cómo te sentiste?</h2>
    <button class="opcion-checkin" data-valor="mejor">Mejor 🙂</button>
    <button class="opcion-checkin" data-valor="igual">Igual 😐</button>
    <button class="opcion-checkin" data-valor="peor">Con más molestia 😕</button>
  `;
  contenedor.querySelectorAll('.opcion-checkin').forEach(boton => {
    boton.addEventListener('click', async () => {
      checkinRespuestaTemp = boton.dataset.valor;
      const nivel = nivelActual();
      if (nivel.preguntaExtra) {
        modo = 'checkinExtra';
      } else {
        await guardarCheckIn(usuarioZona.id, zona.id, nivel.numero, checkinRespuestaTemp, null, dolorAntes, dolorDespues);
        modo = 'descanso';
      }
      render();
    });
  });
}

function renderCheckinExtra() {
  contenedor.innerHTML = `
    <h2 style="margin-top:20px;">Una pregunta más</h2>
    <p class="texto-suave">¿Sentiste el efecto en un lugar distinto al de niveles anteriores?</p>
    <button class="opcion-checkin" data-valor="si">Sí, algo distinto</button>
    <button class="opcion-checkin" data-valor="no">No, se sintió parecido</button>
  `;
  contenedor.querySelectorAll('.opcion-checkin').forEach(boton => {
    boton.addEventListener('click', async () => {
      const nivel = nivelActual();
      await guardarCheckIn(usuarioZona.id, zona.id, nivel.numero, checkinRespuestaTemp, boton.dataset.valor, dolorAntes, dolorDespues);
      modo = 'descanso';
      render();
    });
  });
}

function tarjetaDescansoFinal() {
  const nivel = nivelActual();
  const fechaISO = sumarDiasISO(hoyISO(), DIAS_DESCANSO);
  const cuando = fechaLarga(fechaISO);
  const siguiente = nivel.numero < 5
    ? `Tu <strong>Nivel ${nivel.numero + 1}</strong> de ${zona.nombre} se abre el <strong>${cuando}</strong>.`
    : `Tu rutina completa de ${zona.nombre} se puede repetir desde el <strong>${cuando}</strong>.`;
  return `
    <div class="tarjeta">
      <span class="etiqueta-info" style="color:var(--verde-oscuro); font-weight:700; font-size:13px; text-transform:uppercase;">Ahora, a descansar</span>
      <p>Deja descansar este músculo: <u>necesita unos ${DIAS_DESCANSO} días para recuperarse</u> antes de trabajarlo otra vez. Si lo repites muy pronto, la molestia puede subir en vez de bajar. Unas respiraciones profundas ayudan a que el efecto dure más.</p>
      <p>${siguiente}</p>
      <p class="texto-suave" style="font-size:13px;">Mientras tanto puedes trabajar otra zona o hacer un estiramiento suave.</p>
      <a href="${enlaceCalendario(fechaISO, 'Meraki: tu siguiente técnica de ' + zona.nombre)}" download="meraki-recordatorio.ics" class="boton boton-secundario">Recordarme ese día en mi calendario</a>
    </div>`;
}

async function renderDescansoBebida() {
  let mensajeMolestia = '';
  if (checkinRespuestaTemp === 'peor') {
    mensajeMolestia = `<div class="mensaje-aviso">Eso puede pasar a veces. Si persiste en tu próxima sesión, considera bajar la intensidad o consultar a un profesional.</div>`;
  }

  if (!bebidaElegida) {
    const categoria = await categoriaParaZona(usuarioZona.id, zona);
    bebidaElegida = await elegirBebida(usuarioZona.id, categoria);
  }

  contenedor.innerHTML = `
    ${mensajeMolestia}
    ${tarjetaDescansoFinal()}
    <div class="tarjeta tarjeta-lavanda">
      <span class="etiqueta-info" style="color:var(--negro); font-weight:700; font-size:13px; text-transform:uppercase;">Tip de autocuidado de hoy</span>
      <h3 style="margin-top:6px;">${bebidaElegida.nombre}</h3>
      <p style="margin-bottom:6px;">${bebidaElegida.detalle}</p>
      <p class="texto-suave" style="margin-bottom:0;">Esto no reemplaza tratamiento médico — si tienes dudas, consulta a tu médico.</p>
    </div>
    <button class="boton boton-primario" id="boton-continuar">Continuar</button>
  `;
  document.getElementById('boton-continuar').addEventListener('click', () => {
    modo = 'final';
    render();
  });
}

function siguienteDeLaRuta() {
  const ruta = (new URLSearchParams(window.location.search).get('ruta') || '').split(',').filter(Boolean);
  if (!ruta.length) return '';
  const siguiente = obtenerZonaPorId(ruta[0]);
  if (!siguiente) return '';
  const resto = ruta.slice(1).join(',');
  return `<a href="zona.html?id=${siguiente.id}${resto ? '&ruta=' + resto : ''}" class="boton boton-primario" style="margin-bottom:10px;">Siguiente zona de tu rutina: ${siguiente.nombre} →</a>`;
}

function renderFinal() {
  const nivel = nivelActual();
  let botonCalificacion = '';

  if (nivel.avanzado) {
    const claveOfrecida = 'meraki_calificacion_ofrecida_' + usuarioZona.id;
    if (!localStorage.getItem(claveOfrecida)) {
      localStorage.setItem(claveOfrecida, '1');
      botonCalificacion = `<a href="calificacion.html" class="boton boton-secundario" style="margin-bottom:10px;">¿Cómo calificarías tu experiencia? →</a>`;
    }
  }

  contenedor.innerHTML = `
    <div class="tarjeta centrado" style="margin-top:40px;">
      <div style="font-size:40px;">✅</div>
      <h2>¡Listo!</h2>
      <p class="texto-suave">Completaste el ${nivel.esRutinaCompleta ? 'nivel de rutina completa' : 'Nivel ' + nivel.numero} de ${zona.nombre}. Recuerda escuchar a tu cuerpo y detenerte si algo no se siente bien.</p>
      ${botonCalificacion}
      ${siguienteDeLaRuta()}
      <a href="inicio.html" class="boton ${siguienteDeLaRuta() ? 'boton-secundario' : 'boton-primario'}" style="margin-bottom:10px;">Volver a Inicio</a>
      <a href="automasaje.html" class="boton boton-secundario">Ver otra zona</a>
    </div>
  `;
}

/* ---------- Arranque ---------- */

(async function iniciar() {
  usuarioZona = await requiereSesion();
  if (!usuarioZona || !zona) return;

  if (!puedeVerZona()) {
    render();
    return;
  }

  const estadoInicial = await obtenerEstadoNiveles(usuarioZona, zona);
  const primerNoCompletado = estadoInicial.find(e => e.disponible && !e.completado)
    || estadoInicial.find(e => !e.completado);
  nivelIndice = primerNoCompletado ? primerNoCompletado.indice : estadoInicial.length - 1;
  await render();
  precargarImagenesDiagrama().then(() => render());
})();
