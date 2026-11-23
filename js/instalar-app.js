/*
  Meraki App — Botón "Descargar Aplicación Android".

  El navegador (Chrome en Android) avisa con el evento
  "beforeinstallprompt" cuando la app cumple los requisitos para
  instalarse (manifest.json + service worker + HTTPS). Guardamos ese
  evento y mostramos el botón solo cuando el navegador confirma que
  puede instalarse — en iPhone o en un navegador que no lo soporte,
  el botón simplemente nunca aparece.
*/

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

let eventoInstalacion = null;

window.addEventListener('beforeinstallprompt', (evento) => {
  evento.preventDefault();
  eventoInstalacion = evento;
  const boton = document.getElementById('boton-instalar-app');
  if (boton) boton.style.display = 'flex';
});

function configurarBotonInstalar(idBoton) {
  const boton = document.getElementById(idBoton);
  if (!boton) return;

  boton.addEventListener('click', async () => {
    if (!eventoInstalacion) return;
    eventoInstalacion.prompt();
    await eventoInstalacion.userChoice;
    eventoInstalacion = null;
    boton.style.display = 'none';
  });
}

window.addEventListener('appinstalled', () => {
  const boton = document.getElementById('boton-instalar-app');
  if (boton) boton.style.display = 'none';
});


/* ---------- Tarjeta "Ten Meraki en tu celular" (registro e Inicio) ----------
   Android: botón que instala la app de un toque (si el navegador lo permite) o los pasos del menú.
   iPhone: Apple no permite el botón, así que se muestran 3 pasos cortos.
   No aparece en computador ni si la app ya está instalada. Se puede cerrar con "Ahora no". */
function esIPhone() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function appYaInstalada() {
  try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch (e) { return false; }
}
function esCelular() {
  return /android|iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function montarTarjetaInstalar(idContenedor, opciones) {
  try {
    const contenedor = document.getElementById(idContenedor);
    if (!contenedor || appYaInstalada() || !esCelular()) return;
    const cerrable = !!(opciones && opciones.cerrable);
    try { if (cerrable && localStorage.getItem('meraki_instalar_cerrada') === '1') return; } catch (e) {}

    const cerrar = cerrable ? '<button id="instalar-ahora-no" class="boton boton-secundario" style="margin-top:8px;">Ahora no</button>' : '';
    let cuerpo;
    if (esIPhone()) {
      cuerpo = `
        <p style="margin:0 0 6px;">En tu iPhone, hazlo así (en Safari):</p>
        <p style="margin:0 0 4px;"><strong>1.</strong> Toca el botón <strong>Compartir</strong> (el cuadrito con la flecha hacia arriba).</p>
        <p style="margin:0 0 4px;"><strong>2.</strong> Baja y toca <strong>"Agregar a pantalla de inicio"</strong>.</p>
        <p style="margin:0 0 4px;"><strong>3.</strong> Toca <strong>"Agregar"</strong>. Listo: Meraki queda en tu celular como una app.</p>`;
    } else {
      cuerpo = `
        <button id="instalar-boton-tarjeta" class="boton boton-primario" style="display:none; margin-top:6px;">Instalar Meraki en mi celular</button>
        <div id="instalar-pasos-android">
          <p style="margin:0 0 4px;"><strong>1.</strong> Toca los <strong>tres puntitos ⋮</strong> de arriba, en Chrome.</p>
          <p style="margin:0 0 4px;"><strong>2.</strong> Toca <strong>"Instalar aplicación"</strong> o <strong>"Agregar a la pantalla principal"</strong>.</p>
          <p style="margin:0;"><strong>3.</strong> Toca <strong>"Instalar"</strong>. Listo: Meraki queda en tu celular.</p>
        </div>`;
    }
    contenedor.innerHTML = `
      <div class="tarjeta tarjeta-lavanda" style="margin-top:14px;">
        <strong style="font-family:var(--fuente-titulo); font-size:17px;">📲 Ten Meraki en tu celular</strong>
        <p class="texto-suave" style="margin:4px 0 8px;">Queda como una app: la abres con un toque, sin buscar el link.</p>
        ${cuerpo}
        ${cerrar}
      </div>`;

    const boton = document.getElementById('instalar-boton-tarjeta');
    const pasos = document.getElementById('instalar-pasos-android');
    function mostrarBotonSiSePuede() {
      if (boton && eventoInstalacion) { boton.style.display = 'block'; if (pasos) pasos.style.display = 'none'; }
    }
    if (boton) {
      mostrarBotonSiSePuede();
      window.addEventListener('beforeinstallprompt', () => setTimeout(mostrarBotonSiSePuede, 0));
      boton.addEventListener('click', async () => {
        if (!eventoInstalacion) return;
        eventoInstalacion.prompt();
        await eventoInstalacion.userChoice;
        eventoInstalacion = null;
        contenedor.innerHTML = '';
      });
    }
    window.addEventListener('appinstalled', () => { contenedor.innerHTML = ''; });
    const ahoraNo = document.getElementById('instalar-ahora-no');
    if (ahoraNo) ahoraNo.addEventListener('click', () => {
      try { localStorage.setItem('meraki_instalar_cerrada', '1'); } catch (e) {}
      contenedor.innerHTML = '';
    });
  } catch (e) { /* si algo falla, la tarjeta simplemente no aparece y la app sigue igual */ }
}
