// JoinPoint · pantalla del proyector
// Modo normal: dibuja lo que manda el servidor.
// Modo vista previa (/pantalla?previa): recorre el contenido con el teclado, sin juego,
// y se recarga solo cuando el servidor se reinicia por un cambio en contenido/.
import { crearEscenario } from '/comun/escenario.js';

const app = document.getElementById('app');
const ayuda = document.getElementById('ayuda');
const PREVIA = new URLSearchParams(location.search).has('previa');

let desfase = 0; // reloj del servidor − reloj local
const ctx = { union: null, desfase: () => desfase, vivo: !PREVIA };
const escenario = crearEscenario(app, ctx);

// ------------------------------------------------------------------ pantalla completa y pantalla encendida

function pantallaCompleta() {
  if (document.fullscreenElement) return;
  document.documentElement.requestFullscreen?.().catch(() => {});
}
document.addEventListener('click', pantallaCompleta);
document.addEventListener('keydown', (e) => { if (e.key === 'f' || e.key === 'F') pantallaCompleta(); });
document.addEventListener('fullscreenchange', () => ayuda.classList.toggle('oculta', Boolean(document.fullscreenElement)));
setTimeout(() => ayuda.classList.add('oculta'), 8000);

let bloqueo = null;
async function mantenerEncendida() {
  try { bloqueo = await navigator.wakeLock?.request('screen'); } catch { /* no disponible */ }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (!bloqueo || bloqueo.released)) mantenerEncendida(); });
mantenerEncendida();

// ------------------------------------------------------------------ arranque

try {
  ctx.union = await (await fetch('/api/union')).json();
} catch {
  ctx.union = null;
}

if (PREVIA) iniciarPrevia();
else iniciarEnVivo();

function iniciarEnVivo() {
  const aviso = document.createElement('div');
  aviso.className = 'aviso-conexion';
  aviso.textContent = 'Reconectando…';
  aviso.hidden = true;
  document.body.append(aviso);

  const socket = io({ auth: { rol: 'pantalla' } });
  socket.on('estado', (v) => {
    desfase = v.ahora - Date.now();
    escenario.mostrar(v);
  });
  socket.on('connect', () => { aviso.hidden = true; });
  socket.on('disconnect', () => { aviso.hidden = false; });
}

// ------------------------------------------------------------------ vista previa

async function iniciarPrevia() {
  ayuda.textContent = 'Vista previa: ← → para moverte · F pantalla completa';
  const info = document.createElement('div');
  info.className = 'previa-info';
  document.body.append(info);

  let vistas = [];
  let pos = Number((location.hash.match(/^#p(\d+)$/) || [])[1]) || 0;
  let inicio = null;

  async function cargar() {
    const r = await fetch('/api/previa');
    const datos = await r.json();
    if (!r.ok) {
      info.innerHTML = `<span class="errores">${datos.error || 'No se pudo cargar la vista previa.'}</span>`;
      return false;
    }
    inicio = datos.inicio;
    vistas = construirVistas(datos.deck);
    const errores = datos.problemas.filter((p) => p.nivel === 'error').length;
    info.dataset.errores = errores;
    pos = Math.min(pos, Math.max(0, vistas.length - 1));
    mostrar(true);
    return true;
  }

  function mostrar(forzar = false) {
    const v = vistas[pos];
    if (!v) return;
    escenario.mostrar(v, { forzar });
    history.replaceState(null, '', `#p${pos}`);
    const errores = Number(info.dataset.errores || 0);
    info.innerHTML = `<span>Vista previa</span><b>${v._origen}</b><span>${pos + 1} / ${vistas.length}</span>`
      + (errores ? `<span class="errores">${errores} ${errores === 1 ? 'error' : 'errores'} · npm run check</span>` : '')
      + '<button type="button" data-ir="-1">←</button><button type="button" data-ir="1">→</button>';
  }

  function mover(d) {
    const n = Math.min(Math.max(pos + d, 0), vistas.length - 1);
    if (n === pos) return;
    pos = n;
    mostrar();
  }

  info.addEventListener('click', (e) => {
    e.stopPropagation();
    const b = e.target.closest('button[data-ir]');
    if (b) mover(Number(b.dataset.ir));
  });
  document.addEventListener('keydown', (e) => {
    if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(e.key)) { e.preventDefault(); mover(1); }
    else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); mover(-1); }
    else if (e.key === 'Home') { pos = 0; mostrar(); }
    else if (e.key === 'End') { pos = vistas.length - 1; mostrar(); }
  });

  await cargar();

  // npm run dev reinicia el servidor al guardar un .md: entonces se recarga el contenido.
  setInterval(async () => {
    try {
      const { inicio: nuevo } = await (await fetch('/api/version')).json();
      if (nuevo !== inicio) await cargar();
    } catch { /* el servidor se está reiniciando */ }
  }, 1500);
}

/** Convierte el contenido en la secuencia de vistas que vería el proyector, sin juego. */
function construirVistas(deck) {
  const meta = { titulo: deck.titulo, subtitulo: deck.subtitulo, curso: deck.curso, fecha: deck.fecha, integrantes: deck.integrantes };
  const vistas = [];
  deck.items.forEach((it, indice) => {
    const s = deck.secciones[it.seccion];
    const base = {
      meta,
      indice,
      totalItems: deck.items.length,
      seccion: s ? { indice: s.indice, numero: s.indice + 1, total: deck.secciones.length, titulo: s.titulo, presenta: s.presenta, minutos: s.minutos } : null,
      conteo: { jugadores: 0, conectados: 0, respondieron: 0 },
      _origen: `${it.archivo}:${it.linea}`,
    };
    if (it.tipo === 'diapositiva') {
      for (let paso = 0; paso < it.pasos; paso++) vistas.push({ ...base, fase: 'diapositiva', item: it, paso });
    } else {
      const p = {
        id: it.id, numero: it.numero, total: deck.totalPreguntas, puntos: it.puntos, tiempo: it.tiempo,
        lecturaSeg: deck.juego.lecturaSeg, enunciado: it.enunciado, codigo: it.codigo, opciones: it.opciones,
        abiertaEn: null, cierraEn: null, correcta: null, explicacion: null, distribucion: null,
      };
      vistas.push({ ...base, fase: 'respuesta', pregunta: p });
      vistas.push({ ...base, fase: 'revelacion', pregunta: { ...p, correcta: it.correcta, explicacion: it.explicacion } });
    }
  });
  return vistas;
}
