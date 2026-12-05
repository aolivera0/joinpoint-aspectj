// JoinPoint · control del presentador
// Muestra lo que se proyecta, las notas y los tiempos, y manda las acciones al servidor.
// Sirve en computador y en celular: cada integrante puede controlar su sección.
import { crearEscenario } from '/comun/escenario.js';
import { FORMAS, esc } from '/comun/escenas.js';

const CLAVE = 'joinpoint.clave';
const $ = (id) => document.getElementById(id);

let v = null;          // última vista del servidor
let recibidoEn = 0;    // Date.now() al recibirla
let desfase = 0;
let socket = null;
let ocupado = false;   // hay una acción esperando respuesta: evita saltarse diapositivas con doble clic
const firmas = {};     // para no redibujar listas que no cambiaron

const ctx = { union: null, desfase: () => desfase, vivo: true };
let escenario = null;
const ahoraServidor = () => Date.now() + desfase;

// ------------------------------------------------------------------ acceso

function pedirClave(error = '') {
  $('control').hidden = true;
  $('acceso').hidden = false;
  $('error-clave').textContent = error;
  $('clave').value = '';
  $('clave').focus();
}

$('acceso').addEventListener('submit', (e) => {
  e.preventDefault();
  const clave = $('clave').value.trim();
  if (!clave) return;
  localStorage.setItem(CLAVE, clave);
  conectar(clave);
});

$('b-salir').addEventListener('click', () => {
  localStorage.removeItem(CLAVE);
  socket?.close();
  pedirClave();
});

function conectar(clave) {
  socket?.close();
  socket = io({ auth: { rol: 'control', clave } });
  socket.on('clave-incorrecta', () => {
    localStorage.removeItem(CLAVE);
    socket.close();
    pedirClave('Esa clave no es. Pídesela a quien arrancó el servidor.');
  });
  socket.on('connect', () => { $('aviso').hidden = true; });
  socket.on('disconnect', (motivo) => { if (motivo !== 'io client disconnect') $('aviso').hidden = false; });
  socket.on('estado', (nueva) => {
    v = nueva;
    recibidoEn = Date.now();
    desfase = v.ahora - recibidoEn;
    $('acceso').hidden = true;
    $('control').hidden = false;
    if (!escenario) escenario = crearEscenario($('previa'), ctx);
    pintar();
  });
}

fetch('/api/union').then((r) => r.json()).then((u) => { ctx.union = u; }).catch(() => {});
const guardada = localStorage.getItem(CLAVE);
if (guardada) conectar(guardada);
else pedirClave();

// ------------------------------------------------------------------ acciones

function accion(tipo, datos) {
  if (!socket?.connected) { avisar('Sin conexión con el servidor.'); return Promise.resolve({ ok: false }); }
  ocupado = true;
  return new Promise((resolve) => {
    socket.timeout(5000).emit('accion', { tipo, datos }, (err, r) => {
      ocupado = false;
      if (err) r = { ok: false, error: 'El servidor no respondió.' };
      if (!r.ok) avisar(r.error);
      resolve(r);
    });
  });
}

function avisar(texto) {
  const t = $('toast');
  t.textContent = texto;
  t.hidden = false;
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => { t.hidden = true; }, 3500);
}

/** Qué hace el botón grande según la fase. */
function principal() {
  if (!v) return { texto: '…', deshabilitado: true };
  switch (v.fase) {
    case 'lobby':
      return { texto: v.indice >= 0 ? 'Volver a la presentación →' : 'Empezar la presentación →', tipo: 'siguiente' };
    case 'diapositiva': {
      const it = v.actual;
      if (it.pasos > 1 && v.paso < it.pasos - 1) return { texto: `Siguiente paso (${v.paso + 2}/${it.pasos}) →`, tipo: 'siguiente' };
      return { texto: 'Siguiente →', tipo: 'siguiente' };
    }
    case 'pregunta': return { texto: 'Lanzar pregunta ▶', tipo: 'lanzar', tono: 'juego' };
    case 'lectura': return { texto: 'Leyendo la pregunta…', deshabilitado: true };
    case 'respuesta': {
      const s = Math.max(0, Math.ceil((v.pregunta.cierraEn - ahoraServidor()) / 1000));
      return { texto: `Cerrar pregunta · ${s} s`, tipo: 'cerrar', tono: 'alerta' };
    }
    case 'revelacion': return { texto: 'Siguiente →', tipo: 'siguiente' };
    case 'ranking': return { texto: 'Continuar →', tipo: 'siguiente' };
    case 'podio': return { texto: 'Fin de la presentación', deshabilitado: true };
    default: return { texto: 'Siguiente →', tipo: 'siguiente' };
  }
}

function alPrincipal() {
  const p = principal();
  if (p.deshabilitado || ocupado) return;
  accion(p.tipo);
}
function alAnterior() { if (!ocupado) accion('anterior'); }
function alRanking() {
  if (ocupado || !v) return;
  if (v.fase === 'ranking') accion('anterior'); // vuelve a donde estaba
  else accion('ranking');
}

$('b-principal').addEventListener('click', (e) => { e.currentTarget.blur(); alPrincipal(); });
$('b-anterior').addEventListener('click', (e) => { e.currentTarget.blur(); alAnterior(); });
$('b-ranking').addEventListener('click', (e) => { e.currentTarget.blur(); alRanking(); });
document.querySelectorAll('[data-accion]').forEach((b) => b.addEventListener('click', () => accion(b.dataset.accion)));

// Teclado y presentadores inalámbricos (envían RePág / AvPág).
document.addEventListener('keydown', (e) => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey) return;
  if ($('control').hidden || document.querySelector('dialog[open]')) return;
  const t = e.target;
  if (t.closest('input, textarea, select, summary')) return;
  if (t.closest('button') && (e.key === ' ' || e.key === 'Enter')) return; // el botón ya hace lo suyo
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); alPrincipal(); }
  else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); alAnterior(); }
  else if (e.key === 'r' || e.key === 'R') { e.preventDefault(); alRanking(); }
});

// ------------------------------------------------------------------ CSV y reinicio

$('b-csv').addEventListener('click', async () => {
  const r = await fetch('/control/resultados.csv', { headers: { 'x-clave': localStorage.getItem(CLAVE) || '' } });
  if (!r.ok) return avisar('No se pudo descargar el CSV.');
  const url = URL.createObjectURL(await r.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: `joinpoint-resultados-${new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-')}.csv` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

$('b-reiniciar').addEventListener('click', () => $('d-reiniciar').showModal());
$('d-reiniciar').querySelector('button[value="si"]').addEventListener('click', async (e) => {
  e.preventDefault();
  $('d-reiniciar').close();
  const r = await accion('reiniciar');
  if (r.ok) avisar('Partida reiniciada.');
});

// ------------------------------------------------------------------ jugadores

let renombrando = null;
$('jugadores').addEventListener('click', async (e) => {
  const b = e.target.closest('button[data-j]');
  if (!b) return;
  const j = v.jugadores.find((x) => x.id === b.dataset.j);
  if (!j) return;
  if (b.dataset.op === 'renombrar') {
    renombrando = j;
    $('apodo-actual').textContent = j.apodo;
    $('nuevo-apodo').value = j.apodo;
    $('error-apodo').textContent = '';
    $('d-renombrar').showModal();
    $('nuevo-apodo').select();
  } else {
    accion(b.dataset.op, { jugadorId: j.id });
  }
});

async function guardarApodo(e) {
  e?.preventDefault();
  const r = await accion('renombrar', { jugadorId: renombrando.id, apodo: $('nuevo-apodo').value });
  if (r.ok) $('d-renombrar').close();
  else $('error-apodo').textContent = r.error || '';
}
$('d-renombrar').querySelector('button[value="si"]').addEventListener('click', guardarApodo);
$('nuevo-apodo').addEventListener('keydown', (e) => { if (e.key === 'Enter') guardarApodo(e); });
$('buscar').addEventListener('input', () => { delete firmas.jugadores; pintarJugadores(); });

// ------------------------------------------------------------------ dibujo

const LAYOUTS = {
  portada: 'portada', seccion: 'separador de sección', texto: 'texto', codigo: 'código',
  'codigo-dividido': 'código en dos columnas', comparacion: 'comparación', imagen: 'imagen', cierre: 'cierre',
};
const FASES = {
  lobby: 'Lobby', diapositiva: 'Diapositiva', pregunta: 'Pregunta lista', lectura: 'Leyendo',
  respuesta: 'Respondiendo', revelacion: 'Resultados', ranking: 'Ranking', podio: 'Podio',
};
const mmss = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const pts = (n) => Number(n || 0).toLocaleString('es-CO').replace(/\./g, ' ');

/** Solo cambia el HTML si cambió lo que se dibuja. */
function poner(id, html) {
  if (firmas[id] === html) return;
  firmas[id] = html;
  $(id).innerHTML = html;
}

function pintar() {
  if (!v) return;
  document.body.dataset.fase = v.fase;
  $('fase').textContent = FASES[v.fase] || v.fase;
  const c = v.conteo;
  $('cuenta').innerHTML = `<b>${c.conectados}</b> conectados${c.jugadores !== c.conectados ? ` <span class="tenue">de ${c.jugadores}</span>` : ''}`;

  // Lo que se proyecta, con el mismo dibujo que la pantalla.
  escenario.mostrar({ ...v, ranking: v.fase === 'ranking' ? v.ranking.slice(0, 5) : v.ranking });

  pintarSeccion();
  pintarPregunta();
  pintarSiguiente();
  poner('notas', v.actual?.notas || '<p class="tenue">Sin notas para esta parte.</p>');
  pintarIndice();
  pintarJugadores();
  pintarRelojes();
  pintarMando();
}

function pintarSeccion() {
  const s = v.seccion;
  poner('seccion-actual', s
    ? `<span class="c-num">Sección ${s.numero} de ${s.total}</span><b>${esc(s.titulo)}</b><span class="tenue">Presenta ${esc(s.presenta || '—')}</span>`
    : `<span class="c-num">${v.fase === 'podio' ? 'Final' : 'Antes de empezar'}</span><b>${v.fase === 'podio' ? 'Podio' : 'Lobby con el QR'}</b>`);
}

function pintarPregunta() {
  const p = v.actual?.tipo === 'pregunta' ? v.pregunta : null;
  if (!p) return poner('panel-pregunta', '');
  const dist = p.distribucionEnVivo || p.opciones.map(() => 0);
  const total = dist.reduce((a, b) => a + b, 0);
  const max = Math.max(1, ...dist);
  const tipo = p.puntos === 'doble' ? ' · <b class="doble">doble</b>' : p.puntos === 'sin' ? ' · sin puntos' : '';
  const html = `
    <div class="pregunta-c">
      <div class="cabeza-p"><span>${p.numero ? `Pregunta ${p.numero} de ${p.total}` : 'Calentamiento'}${tipo} · ${p.tiempo} s</span>
        <span>${p.jugada ? `<b>${total}</b> de ${v.conteo.conectados} respondieron` : 'Sin lanzar'}</span></div>
      <ol class="ops">${p.opciones.map((o, i) => `
        <li class="${p.correcta === i ? 'correcta' : ''}">
          <span class="f o${i + 1}">${FORMAS[i]}</span>
          <span class="t">${esc(o.texto)}</span>
          ${p.correcta === i ? '<span class="ok" title="Correcta">✓</span>' : ''}
          <span class="n">${p.jugada ? dist[i] : ''}</span>
          <i style="--r:${p.jugada ? dist[i] / max : 0}"></i>
        </li>`).join('')}</ol>
    </div>`;
  poner('panel-pregunta', html);
}

function pintarSiguiente() {
  const s = v.siguiente;
  let html;
  if (v.fase === 'podio') html = '<span class="tenue">Fin. Gracias por presentar.</span>';
  else if (!s) html = '<span class="c-etq">Después</span><b>Podio final</b>';
  else if (s.tipo === 'pregunta') html = `<span class="c-etq">Después · ${s.numero ? `pregunta ${s.numero}` : 'calentamiento'}</span><b>${esc(s.enunciadoTexto)}</b>`;
  else html = `<span class="c-etq">Después · ${esc(LAYOUTS[s.layout] || s.layout)}</span><b>${esc(s.titulo || '(sin título)')}</b>`;
  if (v.fase === 'diapositiva' && v.actual.pasos > 1 && v.paso < v.actual.pasos - 1) {
    html = `<span class="c-etq">Después</span><b>Paso ${v.paso + 2} de ${v.actual.pasos} de esta diapositiva</b>`;
  }
  poner('siguiente', html);
}

function pintarIndice() {
  const html = v.indiceItems.map((it) => {
    const s = v.secciones[it.seccion];
    const cabeza = s && s.desde === it.indice ? `<li class="grupo">${s.indice + 1}. ${esc(s.titulo)}</li>` : '';
    const actual = it.indice === v.indice ? ' actual' : '';
    const marca = it.tipo === 'pregunta' ? `<span class="q">${it.numero ? `P${it.numero}` : 'P0'}${it.jugada ? ' ✓' : ''}</span>` : '';
    return `${cabeza}<li><button type="button" class="ir${actual}" data-ir="${it.indice}">${marca}${esc(it.titulo || '(sin título)')}</button></li>`;
  }).join('');
  poner('indice', html);
}
$('indice').addEventListener('click', (e) => {
  const b = e.target.closest('[data-ir]');
  if (b) accion('ir', { indice: Number(b.dataset.ir) });
});

function pintarJugadores() {
  if (!v) return;
  const filtro = $('buscar').value.trim().toLowerCase();
  const lista = v.jugadores.filter((j) => !filtro || j.apodo.toLowerCase().includes(filtro));
  $('n-jugadores').textContent = `(${v.jugadores.filter((j) => !j.expulsado).length})`;
  const html = lista.length ? lista.map((j) => `
    <li class="${j.expulsado ? 'fuera' : ''}">
      <span class="c-pos">${j.expulsado ? '—' : j.posicion ?? ''}</span>
      <span class="punto ${j.conectado ? 'on' : ''}" title="${j.conectado ? 'Conectado' : 'Desconectado'}"></span>
      <span class="c-apodo">${esc(j.apodo)}${j.respondio ? ' <span class="resp" title="Ya respondió">✓</span>' : ''}</span>
      <span class="c-pts">${pts(j.puntos)}</span>
      <span class="ops-j">
        ${j.expulsado
          ? `<button type="button" class="b mini" data-op="readmitir" data-j="${j.id}">Readmitir</button>`
          : `<button type="button" class="b mini" data-op="renombrar" data-j="${j.id}" aria-label="Cambiar apodo de ${esc(j.apodo)}">Renombrar</button>
             <button type="button" class="b mini peligro" data-op="expulsar" data-j="${j.id}" aria-label="Expulsar a ${esc(j.apodo)}">Expulsar</button>`}
      </span>
    </li>`).join('')
    : `<li class="c-vacio">${filtro ? 'Nadie con ese apodo.' : 'Todavía no entra nadie. Muestra el QR.'}</li>`;
  poner('jugadores', html);
}

/** Relojes que corren entre estados: secciones, total y el botón de cerrar. */
function pintarRelojes() {
  if (!v) return;
  const extra = Date.now() - recibidoEn;
  let totalMs = 0;
  const filas = v.secciones.map((s) => {
    const corre = v.seccionEnCurso === s.indice;
    const ms = s.transcurridoMs + (corre ? extra : 0);
    totalMs += ms;
    const limite = s.minutos * 60000;
    const estado = ms > limite ? 'pasada' : ms > limite * 0.85 ? 'cerca' : '';
    const pct = Math.min(100, (ms / limite) * 100 || 0);
    return `<li class="${corre ? 'corre ' : ''}${estado}">
      <span class="tt">${s.indice + 1}. ${esc(s.titulo)}</span>
      <span class="c-quien">${esc(s.presenta || '')}</span>
      <span class="t">${mmss(ms)} <span class="tenue">/ ${s.minutos}:00</span></span>
      <i style="width:${pct}%"></i>
    </li>`;
  }).join('');
  poner('tiempos', filas);
  const plan = v.duracionMin ? ` <span class="tenue">/ ${v.duracionMin}:00</span>` : '';
  $('reloj-total').innerHTML = `${mmss(totalMs)}${plan}`;
  $('reloj-total').classList.toggle('pasada', Boolean(v.duracionMin) && totalMs > v.duracionMin * 60000);
}

function pintarMando() {
  if (!v) return;
  const p = principal();
  const b = $('b-principal');
  b.textContent = p.texto;
  b.disabled = Boolean(p.deshabilitado);
  b.dataset.tono = p.tono || '';
  const enCurso = v.fase === 'lectura' || v.fase === 'respuesta';
  $('b-anterior').disabled = enCurso || v.fase === 'lobby';
  $('b-ranking').disabled = enCurso || v.fase === 'lobby' || v.fase === 'podio';
  $('b-ranking').textContent = v.fase === 'ranking' ? 'Ocultar ranking' : 'Ranking';
}

setInterval(() => { pintarRelojes(); pintarMando(); }, 250);
