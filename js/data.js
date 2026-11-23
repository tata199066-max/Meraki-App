/*
  Meraki App — Capa de datos real (Supabase).

  Estas funciones hablan con la base de datos real en vez de guardar todo
  en el navegador. Por eso ahora son "async": hay que usar await al
  llamarlas. La seguridad del contenido premium vive en las políticas de
  Row Level Security de la base de datos (ver /supabase/01_esquema_y_seguridad.sql),
  no en este archivo.

  Algunas cosas pequeñas que no son sensibles (por ejemplo "¿ya le mostré
  esta calificación a esta persona?") siguen guardándose en el navegador
  con leerJSON/guardarJSON, solo por simplicidad.
*/

function leerJSON(clave, porDefecto) {
  try {
    const valor = localStorage.getItem(clave);
    return valor ? JSON.parse(valor) : porDefecto;
  } catch (e) {
    return porDefecto;
  }
}

function guardarJSON(clave, valor) {
  localStorage.setItem(clave, JSON.stringify(valor));
}

// Fecha de hoy en la hora del celular (no en hora UTC: en Colombia, después de las 7 pm
// la fecha UTC ya es la del día siguiente y contaría mal los días de descanso).
function fechaLocalISO(fecha) {
  const a = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${a}-${m}-${d}`;
}

function hoyISO() {
  return fechaLocalISO(new Date());
}

/* ---------- Usuarios / sesión (Supabase Auth) ---------- */

async function obtenerPerfilUsuario(id) {
  const { data, error } = await supabase.from('usuarios').select('*').eq('id', id).single();
  if (error || !data) return null;

  // Si el plan (1 semana / 1 mes / 3 meses) ya venció, lo tratamos como
  // vencido aquí mismo aunque la tarea diaria todavía no haya corrido —
  // así el acceso siempre es correcto al instante.
  let estadoSuscripcion = data.estado_suscripcion;
  if (
    estadoSuscripcion === 'activo' &&
    data.fecha_expiracion_premium &&
    new Date(data.fecha_expiracion_premium) < new Date()
  ) {
    estadoSuscripcion = 'vencido';
  }

  return {
    id: data.id,
    nombre: data.nombre,
    email: data.email,
    celular: data.celular,
    edad: data.edad,
    sexo: data.sexo,
    estatura: data.estatura,
    peso: data.peso,
    ocupacion: data.ocupacion,
    rol: data.rol,
    estado_suscripcion: estadoSuscripcion,
    fecha_expiracion_premium: data.fecha_expiracion_premium,
    fecha_registro: data.fecha_registro,
  };
}

async function registrarUsuario({ nombre, email, password, celular }) {
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { nombre: nombre || '', celular: celular || '' } },
  });

  if (error) {
    const mensaje = (error.message || '').toLowerCase();
    if (mensaje.includes('already registered')) {
      return { error: 'Ya existe una cuenta con ese correo.' };
    }
    if (mensaje.includes('rate limit')) {
      return { error: 'Se enviaron demasiados correos en poco tiempo. Espera unos minutos e intenta de nuevo.' };
    }
    return { error: error.message };
  }

  if (!data.session) {
    return { requiereConfirmacion: true };
  }

  // Pequeña espera para que el disparador de la base de datos cree el perfil.
  let usuario = await obtenerPerfilUsuario(data.user.id);
  let intentos = 0;
  while (!usuario && intentos < 5) {
    await new Promise(r => setTimeout(r, 300));
    usuario = await obtenerPerfilUsuario(data.user.id);
    intentos++;
  }

  return usuario ? { usuario } : { error: 'No se pudo crear el perfil. Intenta de nuevo.' };
}

async function iniciarSesion({ email, password }) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: 'Correo o contraseña incorrectos.' };
  }
  const usuario = await obtenerPerfilUsuario(data.user.id);
  if (!usuario) {
    return { error: 'No se encontró el perfil de este usuario.' };
  }
  return { usuario };
}

async function cerrarSesion() {
  await supabase.auth.signOut();
}

async function obtenerUsuarioActual() {
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  return obtenerPerfilUsuario(data.session.user.id);
}

/* Quién puede entrar a la parte de contenido: pago activo o administradora. */
function tieneAccesoCompleto(usuario) {
  return !!usuario && (usuario.rol === 'admin' || usuario.estado_suscripcion === 'activo');
}

/* Pantallas de contenido: sin plan activo, la persona va a ver los planes. */
const PANTALLAS_CON_PLAN = ['inicio', 'automasaje', 'zona', 'rutinas', 'estiramientos', 'estiramiento', 'pareja', 'masaje-pareja', 'progreso'];

async function requiereSesion() {
  const usuario = await obtenerUsuarioActual();
  if (!usuario) {
    window.location.href = 'login.html';
    return null;
  }
  const pantalla = window.location.pathname.split('/').pop().replace('.html', '');
  if (PANTALLAS_CON_PLAN.includes(pantalla) && !tieneAccesoCompleto(usuario)) {
    window.location.href = 'planes.html';
    return null;
  }
  return usuario;
}

async function solicitarRecuperacionContrasena(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin + '/restablecer-contrasena.html',
  });
  if (error) return { error: 'No se pudo enviar el correo. Verifica que esté bien escrito.' };
  return { ok: true };
}

async function actualizarContrasena(nuevaContrasena) {
  const { error } = await supabase.auth.updateUser({ password: nuevaContrasena });
  if (error) return { error: 'No se pudo cambiar la contraseña. El link puede haber expirado — solicita uno nuevo.' };
  return { ok: true };
}

async function actualizarEstadoSuscripcion(usuarioId, nuevoEstado) {
  await supabase.from('usuarios').update({ estado_suscripcion: nuevoEstado }).eq('id', usuarioId);
}

async function obtenerUsuarios() {
  const { data, error } = await supabase.from('usuarios').select('*');
  if (error || !data) return [];
  return data;
}

/* ---------- Quiz ---------- */

async function guardarRespuestasQuiz(usuarioId, respuestas) {
  await supabase.from('respuestas_quiz').upsert({ usuario_id: usuarioId, respuestas });
}

async function obtenerRespuestasQuiz(usuarioId) {
  const { data, error } = await supabase.from('respuestas_quiz').select('respuestas').eq('usuario_id', usuarioId).maybeSingle();
  if (error || !data) return null;
  return data.respuestas;
}

/* ---------- Racha ---------- */

async function obtenerRacha(usuarioId) {
  const { data, error } = await supabase.from('racha').select('*').eq('usuario_id', usuarioId).maybeSingle();
  if (error || !data) return { dias_seguidos: 0, ultima_sesion: null };
  return data;
}

/*
  "Días de constancia": cuenta cada día en que la persona termina una técnica.
  NO se reinicia si falta un día (el descanso entre niveles es parte de la técnica,
  y reiniciar la cuenta da culpa). Se llama solo al TERMINAR una técnica, no al
  abrir la app.
*/
async function registrarSesionHoy(usuarioId) {
  const racha = await obtenerRacha(usuarioId);
  const hoy = hoyISO();
  if (racha.ultima_sesion === hoy) {
    return racha; // ya contó hoy
  }
  const nuevaRacha = {
    usuario_id: usuarioId,
    dias_seguidos: (racha.dias_seguidos || 0) + 1,
    ultima_sesion: hoy,
  };
  await supabase.from('racha').upsert(nuevaRacha);
  return nuevaRacha;
}

/* ---------- Check-ins (¿cómo te sentiste?) ---------- */

async function guardarCheckIn(usuarioId, zonaId, numeroNivel, respuesta, respuestaExtra, dolorAntes, dolorDespues) {
  const fila = {
    usuario_id: usuarioId,
    zona_id: zonaId,
    nivel: numeroNivel,
    respuesta: respuesta,
    respuesta_extra: respuestaExtra || null,
  };
  const conDolor = Object.assign({}, fila, {
    dolor_antes: (typeof dolorAntes === 'number') ? dolorAntes : null,
    dolor_despues: (typeof dolorDespues === 'number') ? dolorDespues : null,
  });
  // Si las columnas de dolor todavía no existen en la base de datos, se guarda sin ellas
  // para que el check-in nunca se pierda.
  const { error } = await supabase.from('checkins').insert(conDolor);
  if (error) await supabase.from('checkins').insert(fila);
}

async function obtenerCheckIns(usuarioId) {
  const { data, error } = await supabase.from('checkins').select('*').eq('usuario_id', usuarioId).order('fecha', { ascending: true });
  if (error || !data) return [];
  return data;
}

/* ---------- Notas personales ---------- */

async function obtenerNota(usuarioId) {
  const { data, error } = await supabase.from('notas_personales').select('texto').eq('usuario_id', usuarioId).maybeSingle();
  if (error || !data) return '';
  return data.texto || '';
}

async function guardarNota(usuarioId, texto) {
  await supabase.from('notas_personales').upsert({ usuario_id: usuarioId, texto });
}

/* ---------- Calificaciones ---------- */

async function guardarCalificacion(usuarioId, estrellas, comentario, autorizaCompartir) {
  await supabase.from('calificaciones').insert({
    usuario_id: usuarioId,
    estrellas,
    comentario: comentario || '',
    autoriza_compartir: !!autorizaCompartir,
  });
}
