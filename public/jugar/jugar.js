// JoinPoint · celular del público
// Una sola página que cambia según lo que manda el servidor. El servidor decide todo;
// aquí solo se dibuja, se cuenta el tiempo y se manda la opción elegida.
import { FORMAS, esc } from '/comun/escenas.js';

const CLAVE_TOKEN = 'joinpoint.token';
const CLAVE_APODO = 'joinpoint.apodo';

const app = document.getElementById('app');
const barra = document.getElementById('barra');
const aviso = document.getElementById('aviso');
const toast = document.getElementById('toast');

let v = null;              // última vista del servidor
let desfase = 0;           // reloj del servidor − reloj local
let unido = false;         // este socket ya tiene jugador
let esperandoToken = false;
let expulsado = false;     // el servidor rechazó nuestro token por expulsión
let enviando = null;       // { preguntaId, opcion }: respuesta mandada, a la espera del servidor
let mensaje = null;        // error o aviso para el formulario de entrada
let claveActual = null;
let reloj = null;
let ultimaVibracion = null;

const ahora = () => Date.now() + desfase;
const ordinal = (n) => `${n}.º`;
const pts = (n) => Number(n || 0).toLocaleString('es-CO').replace(/\./g, ' '); // como en el proyector

// ------------------------------------------------------------------ conexión

const socket = io({ auth: { rol: 'jugador' } });

socket.on('connect', () => {
  aviso.hidden = true;
  const token = localStorage.getItem(CLAVE_TOKEN);
  if (token) entrar({ token });
});

socket.on('disconnect', () => {
  aviso.hidden = false;
  unido = false; // al volver, el token nos devuelve al mismo jugador
});

socket.on('estado', (nueva) => {
  desfase = nueva.ahora - Date.now();
  if (unido && !nueva.yo) {
    // Quien presenta reinició la partida: el jugador ya no existe.
    unido = false;
    localStorage.removeItem(CLAVE_TOKEN);
    mensaje = 'La partida empezó de nuevo. Vuelve a entrar.';
  } else if (nueva.yo) {
    unido = true;
    expulsado = false;
  }
  if (enviando && nueva.pregunta?.id !== enviando.preguntaId) enviando = null;
  v = nueva;
  pintar();
});

function entrar(datos) {
  if (datos.token) esperandoToken = true;
  socket.emit('unirse', datos, (r) => {
    esperandoToken = false;
    if (r?.ok) {
      localStorage.setItem(CLAVE_TOKEN, r.token);
      localStorage.setItem(CLAVE_APODO, r.apodo);
      mensaje = null;
      expulsado = false;
    } else if (r?.expulsado) {
      expulsado = true;
    } else if (datos.token) {
      localStorage.removeItem(CLAVE_TOKEN); // la partida ya no lo conoce
    } else {
      mensaje = r?.error || 'No se pudo entrar.';
    }
    // Si entró, el estado que sigue al ack ya trae la pantalla nueva.
    if (!r?.ok) pintar(true);
  });
}

function responder(opcion) {
  const p = v?.pregunta;
  if (!p || enviando) return;
  enviando = { preguntaId: p.id, opcion };
  navigator.vibrate?.(30);
  pintar();
  socket.timeout(5000).emit('responder', { preguntaId: p.id, opcion }, (err, r) => {
    if (!err && (r?.ok || r?.error === 'Ya respondiste.')) return;
    enviando = null;
    avisar(err ? 'No llegó tu respuesta. Inténtalo otra vez.' : r.error);
    pintar();
  });
}

function avisar(texto) {
  toast.textContent = texto;
  toast.hidden = false;
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => { toast.hidden = true; }, 3500);
}

// ------------------------------------------------------------------ pantalla encendida

let bloqueo = null;
async function mantenerEncendida() {
  try { bloqueo = await navigator.wakeLock?.request('screen'); } catch { /* no disponible */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && (!bloqueo || bloqueo.released)) mantenerEncendida();
});
document.addEventListener('click', () => { if (!bloqueo || bloqueo.released) mantenerEncendida(); }, { once: true });

// ------------------------------------------------------------------ qué pantalla toca

function pantallaDe() {
  if (!v) return { tipo: 'conectando' };
  if (expulsado || v.yo?.expulsado) return { tipo: 'expulsado' };
  if (!v.yo) return { tipo: esperandoToken ? 'conectando' : 'entrar' };
  const p = v.pregunta;
  switch (v.fase) {
    case 'lobby': return { tipo: 'dentro' };
    case 'podio': return { tipo: 'final' };
    case 'ranking': return { tipo: 'posicion' };
    case 'lectura': return p ? { tipo: 'lectura', p } : { tipo: 'mirar' };
    case 'respuesta': {
      if (!p) return { tipo: 'mirar' };
      const mia = p.miRespuesta ?? (enviando?.preguntaId === p.id ? enviando.opcion : null);
      if (mia !== null) return { tipo: 'enviada', p, mia };
      if (p.cierraEn && ahora() >= p.cierraEn) return { tipo: 'tarde', p };
      return { tipo: 'responder', p };
    }
    case 'revelacion': return p ? { tipo: 'resultado', p } : { tipo: 'mirar' };
    case 'pregunta': return { tipo: 'mirar', viene: true };
    default: return { tipo: 'mirar' };
  }
}

function claveDe(s) {
  const yo = v?.yo;
  return [s.tipo, s.p?.id, s.mia, s.viene, yo?.apodo, yo?.puntos, yo?.posicion, yo?.totalJugadores, v?.seccion, mensaje].join('|');
}

// ------------------------------------------------------------------ dibujo

function pintar(forzar = false) {
  const s = pantallaDe();
  const clave = claveDe(s);
  pintarBarra(s);
  if (!forzar && clave === claveActual) return;

  // El formulario conserva lo escrito si se redibuja.
  const borrador = app.querySelector('#apodo')?.value;
  claveActual = clave;
  cancelAnimationFrame(reloj);
  document.body.dataset.pantalla = s.tipo;
  app.innerHTML = VISTAS[s.tipo](s);
  if (s.tipo === 'entrar') prepararFormulario(borrador);
  if (s.tipo === 'responder') {
    app.querySelectorAll('[data-opcion]').forEach((b) => b.addEventListener('click', () => responder(Number(b.dataset.opcion))));
  }
  if (s.tipo === 'responder' || s.tipo === 'enviada') contar(s.p.cierraEn, s.p.tiempo * 1000, s.tipo === 'responder');
  if (s.tipo === 'lectura') contar(s.p.abreEn, s.p.lecturaSeg * 1000 || 4000, false);
  if (s.tipo === 'resultado' && ultimaVibracion !== s.p.id) {
    ultimaVibracion = s.p.id;
    const r = s.p.resultado;
    navigator.vibrate?.(r?.acerto ? [60, 60, 60] : [200]);
  }
  app.querySelector('[autofocus]')?.focus();
}

function pintarBarra(s) {
  const yo = v?.yo;
  const visible = Boolean(yo) && !['entrar', 'expulsado', 'conectando'].includes(s.tipo);
  barra.hidden = !visible;
  if (!visible) return;
  barra.innerHTML = `<span class="yo">${esc(yo.apodo)}</span><span class="mis-puntos"><b>${pts(yo.puntos)}</b> pts</span>`;
}

/** Barra de tiempo y segundos, sin redibujar la pantalla. */
function contar(hasta, total, alAcabar) {
  const barraT = app.querySelector('.tiempo i');
  const seg = app.querySelector('.segundos');
  if (!hasta) return;
  const paso = () => {
    const falta = Math.max(0, hasta - ahora());
    if (barraT) barraT.style.transform = `scaleX(${Math.min(1, falta / total)})`;
    if (seg) seg.textContent = Math.ceil(falta / 1000);
    if (falta <= 0) {
      if (alAcabar) pintar();
      return;
    }
    reloj = requestAnimationFrame(paso);
  };
  paso();
}

function encabezado(p) {
  const n = p.numero ? `Pregunta ${p.numero} de ${p.total}` : 'Calentamiento';
  const extra = p.puntos === 'doble' ? '<span class="doble">Puntos dobles</span>' : p.puntos === 'sin' ? '<span class="sin">Sin puntos</span>' : '';
  return `<div class="q-cabeza"><span>${n}</span>${extra}</div>`;
}

function opcion(i, texto, extra = '') {
  return `<span class="forma-op o${i + 1}">${FORMAS[i]}</span><span class="texto-op">${esc(texto)}</span>${extra}`;
}

const VISTAS = {
  conectando: () => '<p class="cargando">Conectando…</p>',

  entrar: () => `
    <form class="entrar" id="form-entrar" novalidate>
      <div class="marca"><img src="/comun/logo.svg" alt="" width="40" height="40"><span>JoinPoint</span></div>
      <p class="charla">${esc(v.titulo || '')}</p>
      <label for="apodo">Tu apodo</label>
      <input id="apodo" name="apodo" maxlength="16" autocomplete="off" autocapitalize="words" spellcheck="false"
        enterkeyhint="go" required aria-describedby="nota-apodo error-apodo" autofocus>
      <p class="nota" id="nota-apodo">Aparece en la pantalla del salón. Máximo 16 caracteres.</p>
      <p class="error" id="error-apodo" role="alert">${esc(mensaje || '')}</p>
      <button type="submit" class="boton">Entrar</button>
    </form>`,

  expulsado: () => `
    <section class="centro">
      <h1>Quedaste fuera del juego</h1>
      <p>Quien presenta te sacó de la partida. Si crees que es un error, avísale.</p>
    </section>`,

  dentro: () => `
    <section class="centro">
      <div class="sello" aria-hidden="true">✓</div>
      <h1>¡Ya estás dentro!</h1>
      <p>Busca <b>${esc(v.yo.apodo)}</b> en la pantalla. Empezamos en un momento.</p>
    </section>`,

  mirar: (s) => `
    <section class="centro">
      ${s.viene ? '<p class="etiqueta">Atención</p><h1>Viene una pregunta</h1><p>Prepárate para responder.</p>'
        : `<p class="etiqueta">${esc(v.seccion || 'En curso')}</p><h1>Mira la pantalla</h1><p>Las preguntas aparecerán aquí.</p>`}
      ${v.yo.posicion && v.yo.puntos > 0 ? `<p class="dato">Vas ${ordinal(v.yo.posicion)} de ${v.yo.totalJugadores}</p>` : ''}
    </section>`,

  lectura: ({ p }) => `
    <section class="pregunta">
      ${encabezado(p)}
      <p class="enunciado">${esc(p.enunciado)}</p>
      ${p.conCodigo ? '<p class="nota">El código está en la pantalla.</p>' : ''}
      <div class="prepara"><span class="segundos"></span><span>Lee con calma, ya vienen las opciones</span></div>
    </section>`,

  responder: ({ p }) => `
    <section class="pregunta respondiendo">
      <div class="tiempo" aria-hidden="true"><i></i></div>
      ${encabezado(p)}
      <p class="enunciado corto">${esc(p.enunciado)}</p>
      <div class="opciones n${p.opciones.length}">
        ${p.opciones.map((t, i) => `<button type="button" class="op o${i + 1}" data-opcion="${i}">${opcion(i, t)}</button>`).join('')}
      </div>
      <p class="restante"><span class="segundos"></span> s</p>
    </section>`,

  enviada: ({ p, mia }) => `
    <section class="centro">
      <div class="tiempo" aria-hidden="true"><i></i></div>
      <p class="etiqueta">Respuesta enviada</p>
      <div class="elegida o${mia + 1}">${opcion(mia, p.opciones?.[mia] ?? '')}</div>
      <p>Espera a que se cierre la pregunta.</p>
    </section>`,

  tarde: ({ p }) => `
    <section class="centro">
      ${encabezado(p)}
      <h1>Se acabó el tiempo</h1>
      <p>Espera la respuesta en la pantalla.</p>
    </section>`,

  resultado: ({ p }) => {
    const r = p.resultado;
    const yo = v.yo;
    const lugar = yo.posicion && yo.puntos > 0 ? `<p class="dato">Vas ${ordinal(yo.posicion)} de ${yo.totalJugadores}</p>` : '';
    const correcta = p.correcta !== null && p.opciones
      ? `<div class="era"><span>Era</span><div class="elegida mini o${p.correcta + 1}">${opcion(p.correcta, p.opciones[p.correcta])}</div></div>` : '';
    if (p.puntos === 'sin') {
      return `<section class="centro">${encabezado(p)}<h1>¡Gracias!</h1>
        <p>${r ? 'Esta era para calentar: no da puntos.' : 'Esta era para calentar. La próxima sí cuenta.'}</p></section>`;
    }
    if (!r) {
      return `<section class="centro">${encabezado(p)}<h1>Esta no la jugaste</h1><p>La próxima sí.</p>${correcta}${lugar}</section>`;
    }
    if (r.acerto) {
      return `<section class="centro resultado bien">
        ${encabezado(p)}
        <div class="sello" aria-hidden="true">✓</div>
        <h1>¡Correcto!</h1>
        <p class="ganado">+${pts(r.total)}</p>
        ${r.bono ? `<p class="racha">Racha de ${r.racha}: +${pts(r.bono)} de bono</p>` : ''}
        ${lugar}
      </section>`;
    }
    return `<section class="centro resultado mal">
      ${encabezado(p)}
      <div class="sello" aria-hidden="true">✕</div>
      <h1>${r.opcion === null ? 'No alcanzaste a responder' : 'Esta vez no'}</h1>
      ${correcta}
      <p>${yo.racha === 0 && r.opcion !== null ? 'La racha vuelve a empezar.' : ''}</p>
      ${lugar}
    </section>`;
  },

  posicion: () => `
    <section class="centro">
      <p class="etiqueta">Ranking</p>
      ${v.yo.posicion && v.yo.puntos > 0
        ? `<h1 class="puesto">${ordinal(v.yo.posicion)}</h1><p>de ${v.yo.totalJugadores} con <b>${pts(v.yo.puntos)}</b> puntos</p>`
        : '<h1>Mira la pantalla</h1><p>Todavía puedes sumar en las próximas preguntas.</p>'}
    </section>`,

  final: () => {
    const yo = v.yo;
    const top = v.podio?.top ?? [];
    const premio = yo.posicion && yo.posicion <= 3 && yo.puntos > 0;
    return `<section class="centro final">
      <p class="etiqueta">Fin del juego</p>
      ${premio ? `<h1>¡Quedaste ${ordinal(yo.posicion)}!</h1><p>Acércate a reclamar tu premio.</p>`
        : `<h1>¡Gracias por jugar!</h1>${yo.posicion ? `<p>Quedaste ${ordinal(yo.posicion)} de ${yo.totalJugadores}.</p>` : ''}`}
      <p class="dato">${pts(yo.puntos)} puntos · ${yo.aciertos} ${yo.aciertos === 1 ? 'acierto' : 'aciertos'}</p>
      ${top.length ? `<ol class="top">${top.map((j) => `<li><b>${j.posicion}</b><span>${esc(j.apodo)}</span><span>${pts(j.puntos)}</span></li>`).join('')}</ol>` : ''}
    </section>`;
  },
};

function prepararFormulario(borrador) {
  const form = app.querySelector('#form-entrar');
  const input = form.querySelector('#apodo');
  input.value = borrador ?? localStorage.getItem(CLAVE_APODO) ?? '';
  input.addEventListener('input', () => {
    if (!mensaje) return;
    mensaje = null;
    form.querySelector('.error').textContent = '';
    claveActual = claveDe(pantallaDe());
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const apodo = input.value.trim();
    if (!apodo) {
      form.querySelector('.error').textContent = 'Escribe un apodo.';
      input.focus();
      return;
    }
    form.querySelector('button').disabled = true;
    mantenerEncendida();
    entrar({ apodo });
  });
}
