// JoinPoint · versión estática (modo práctica).
// No es un módulo: npm run build:static la empaqueta junto con escenas.js, escenario.js y vistas.js
// en un solo <script>, para que el index.html abra con doble clic, sin servidor.
// Usa: DECK (los datos), crearEscenario y construirVistas (del paquete).

const app = document.getElementById('app');
const barra = document.getElementById('barra');
const escenario = crearEscenario(app, { union: null, desfase: () => 0, vivo: false });
const vistas = construirVistas(DECK);
const LETRAS = ['A', 'B', 'C', 'D'];
const elecciones = {}; // id de pregunta → opción elegida

let pos = leerHash();

function leerHash() {
  const n = Number((location.hash.match(/^#(\d+)$/) || [])[1]);
  return Number.isInteger(n) && n >= 1 && n <= vistas.length ? n - 1 : 0;
}

// ------------------------------------------------------------------ dibujo

function mostrar(forzar = false) {
  const v = vistas[pos];
  escenario.mostrar(v, { forzar });
  decorar(v);
  history.replaceState(null, '', `#${pos + 1}`);
  pintarBarra(v);
}

function capaActual() {
  const capas = escenario.lienzo.querySelectorAll('.capa');
  return capas[capas.length - 1];
}

/** Convierte la pregunta del proyector en una de práctica: se puede tocar una opción. */
function decorar(v) {
  const capa = capaActual();
  if (!capa || !v.pregunta) return;
  const p = v.pregunta;
  const esc = capa.querySelector('.esc');
  if (esc.classList.contains('practica')) return; // ya estaba decorada: la misma vista otra vez
  esc.classList.add('practica');
  const opciones = [...capa.querySelectorAll('.opcion')];
  const mia = elecciones[p.id];

  if (v.fase === 'respuesta') {
    const cuantos = capa.querySelector('.cuantos');
    if (cuantos) cuantos.textContent = 'Elige una respuesta (o pulsa 1–4)';
    opciones.forEach((o, i) => {
      o.setAttribute('role', 'button');
      o.setAttribute('tabindex', '0');
      o.setAttribute('aria-label', `Opción ${LETRAS[i]}: ${p.opciones[i].texto}`);
      o.classList.toggle('mia', mia === i);
      o.addEventListener('click', () => elegir(i));
      o.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); elegir(i); } });
    });
    return;
  }

  // Revelación: marca lo que eligió y dice si acertó.
  if (mia !== undefined) opciones[mia]?.classList.add('mia');
  const top = capa.querySelector('.q-top');
  if (!top || top.querySelector('.veredicto')) return;
  let texto = '';
  let clase = '';
  if (mia === undefined) texto = 'Así era';
  else if (p.correcta === null) texto = '¡Gracias por responder!';
  else if (mia === p.correcta) { texto = '¡Correcto!'; clase = ' ok'; }
  else { texto = `Elegiste la ${LETRAS[mia]}`; clase = ' mal'; }
  top.insertAdjacentHTML('beforeend', `<span class="veredicto${clase}">${texto}</span>`);
}

function elegir(i) {
  const v = vistas[pos];
  if (v.fase !== 'respuesta') return;
  elecciones[v.pregunta.id] = i;
  mover(1);
}

// ------------------------------------------------------------------ barra

const secciones = DECK.secciones.map((s) => ({ ...s, vista: vistas.findIndex((v) => v.indice === s.desde) }));

function pintarBarra(v) {
  const conPuntos = DECK.items.filter((it) => it.tipo === 'pregunta' && it.correcta !== null);
  const respondidas = conPuntos.filter((it) => elecciones[it.id] !== undefined);
  const aciertos = respondidas.filter((it) => elecciones[it.id] === it.correcta).length;
  barra.querySelector('.pos').textContent = `${pos + 1} / ${vistas.length}`;
  barra.querySelector('.aciertos').textContent = respondidas.length ? `${aciertos} de ${respondidas.length} correctas` : '';
  const sel = barra.querySelector('select');
  sel.value = String(secciones.filter((s) => s.vista >= 0 && s.vista <= pos).pop()?.indice ?? '');
  barra.querySelector('[data-ir="-1"]').disabled = pos === 0;
  barra.querySelector('[data-ir="1"]').disabled = pos === vistas.length - 1;
}

barra.querySelector('select').innerHTML = '<option value="" disabled>Ir a…</option>'
  + secciones.map((s) => `<option value="${s.indice}">${s.indice + 1}. ${escapar(s.titulo)}</option>`).join('');
barra.querySelector('select').addEventListener('change', (e) => {
  const s = secciones[Number(e.target.value)];
  if (s && s.vista >= 0) { pos = s.vista; mostrar(); }
  e.target.blur();
});
barra.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.ir) mover(Number(b.dataset.ir));
  if (b.dataset.completa !== undefined) pantallaCompleta();
  b.blur();
});

function escapar(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

// La barra se esconde sola mientras se presenta y vuelve al mover el ratón.
let ocultar = null;
function mostrarBarra() {
  barra.classList.remove('oculta');
  clearTimeout(ocultar);
  ocultar = setTimeout(() => { if (!barra.matches(':hover, :focus-within')) barra.classList.add('oculta'); }, 2500);
}
document.addEventListener('mousemove', mostrarBarra);
document.addEventListener('touchstart', mostrarBarra, { passive: true });

// ------------------------------------------------------------------ navegación

function mover(d) {
  const n = Math.min(Math.max(pos + d, 0), vistas.length - 1);
  if (n === pos) return;
  pos = n;
  mostrar();
}

function pantallaCompleta() {
  if (document.fullscreenElement) document.exitFullscreen?.();
  else document.documentElement.requestFullscreen?.().catch(() => {});
}

document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest('select')) return;
  if (e.target.closest('button') && (e.key === ' ' || e.key === 'Enter')) return;
  const v = vistas[pos];
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); mover(1); }
  else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(e.key)) { e.preventDefault(); mover(-1); }
  else if (e.key === 'Home') { pos = 0; mostrar(); }
  else if (e.key === 'End') { pos = vistas.length - 1; mostrar(); }
  else if (e.key === 'f' || e.key === 'F') pantallaCompleta();
  else if (v.fase === 'respuesta' && /^[1-4]$/.test(e.key) && Number(e.key) <= v.pregunta.opciones.length) elegir(Number(e.key) - 1);
});

// Deslizar en celular o tableta.
let toque = null;
app.addEventListener('touchstart', (e) => { toque = e.touches[0]; }, { passive: true });
app.addEventListener('touchend', (e) => {
  if (!toque) return;
  const dx = e.changedTouches[0].clientX - toque.clientX;
  const dy = e.changedTouches[0].clientY - toque.clientY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) mover(dx < 0 ? 1 : -1);
  toque = null;
});

window.addEventListener('hashchange', () => {
  const n = leerHash();
  if (n !== pos) { pos = n; mostrar(); }
});

mostrar(true);
mostrarBarra();
