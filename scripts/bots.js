// JoinPoint · prueba de carga con jugadores simulados.
//
//   npm run bots -- 60                          60 bots contra http://localhost:3000; tú presentas desde /control
//   npm run bots -- 60 --partida                además juegan solas todas las preguntas (usa la clave del control)
//   npm run bots -- 60 --url https://joinpoint.onrender.com --partida --clave LACLAVE
//
// Opciones:
//   --url URL        servidor (por defecto http://localhost:3000)
//   --partida        recorre todas las preguntas: lanzar, esperar el cierre, seguir; al final, podio
//   --clave CLAVE    clave del control (o la variable CONTROL_KEY; en localhost, «joinpoint»)
//   --reiniciar      reinicia la partida antes de empezar (borra jugadores y puntos)
//   --limpiar        reinicia la partida al terminar, para no dejar bots en el lobby
//
// Termina con código 1 si hubo errores, para poder usarlo en una revisión rápida antes de la charla.
import { io } from 'socket.io-client';

// ---------------------------------------------------------------- opciones

const args = process.argv.slice(2);
const opcion = (nombre) => {
  const i = args.indexOf(`--${nombre}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const bandera = (nombre) => args.includes(`--${nombre}`);

const N = Number(args.find((a) => /^\d+$/.test(a)) ?? 30);
const URL_SERVIDOR = (opcion('url') || process.env.URL || 'http://localhost:3000').replace(/\/$/, '');
const LOCAL = /\/\/(localhost|127\.)/.test(URL_SERVIDOR);
const CLAVE = opcion('clave') || process.env.CONTROL_KEY || (LOCAL ? 'joinpoint' : null);
const PARTIDA = bandera('partida');

if (!Number.isInteger(N) || N < 1 || N > 500) salir('Indica cuántos bots, entre 1 y 500. Ejemplo: npm run bots -- 60');
if ((PARTIDA || bandera('reiniciar') || bandera('limpiar')) && !CLAVE) salir('Para --partida, --reiniciar o --limpiar hace falta la clave: --clave LACLAVE');

function salir(msg) {
  console.error(msg);
  process.exit(2);
}

// ---------------------------------------------------------------- métricas

const m = {
  conectados: 0,
  unidos: 0,
  desconexiones: 0,
  reconexiones: 0,
  estados: 0,
  respuestas: 0,
  latUnirse: [],
  latResponder: [],
  errores: new Map(), // mensaje → cantidad
  llegadas: new Map(), // id de pregunta → tiempos locales en que cada bot vio abrirse la pregunta
};
const error = (msg) => m.errores.set(msg, (m.errores.get(msg) || 0) + 1);
const totalErrores = () => [...m.errores.values()].reduce((a, b) => a + b, 0);

function percentil(lista, p) {
  if (!lista.length) return null;
  const o = [...lista].sort((a, b) => a - b);
  return o[Math.min(o.length - 1, Math.floor((p / 100) * o.length))];
}
const ms = (x) => (x === null ? '—' : `${Math.round(x)} ms`);

// ---------------------------------------------------------------- bots

const bots = [];
const espera = (t) => new Promise((r) => setTimeout(r, t));
const sufijo = Math.random().toString(36).slice(2, 5); // por si quedaron bots de una corrida anterior

function crearBot(n) {
  const apodo = `Bot ${String(n).padStart(2, '0')}${sufijo}`;
  const bot = { n, apodo, token: null, respondidas: new Set() };
  // Como un celular real: empieza por long-polling y sube a websocket.
  const s = io(URL_SERVIDOR, { auth: { rol: 'jugador' }, reconnectionDelay: 500, reconnectionDelayMax: 3000 });
  bot.socket = s;

  s.on('connect', async () => {
    m.conectados++;
    if (bot.conectadoAntes) m.reconexiones++;
    bot.conectadoAntes = true;
    const t0 = performance.now();
    const r = await s.timeout(10000).emitWithAck('unirse', bot.token ? { token: bot.token } : { apodo }).catch(() => ({ ok: false, error: 'unirse: sin respuesta en 10 s' }));
    m.latUnirse.push(performance.now() - t0);
    if (r.ok) {
      if (!bot.token) m.unidos++;
      bot.token = r.token;
    } else {
      error(`unirse: ${r.error}`);
    }
  });
  s.on('disconnect', () => { m.conectados--; m.desconexiones++; });
  s.on('connect_error', (e) => error(`conexión: ${e.message}`));

  s.on('estado', (v) => {
    m.estados++;
    const p = v.pregunta;
    if (v.fase !== 'respuesta' || !p || !v.yo || bot.respondidas.has(p.id)) return;
    bot.respondidas.add(p.id);
    if (!m.llegadas.has(p.id)) m.llegadas.set(p.id, []);
    m.llegadas.get(p.id).push(performance.now());
    if (p.miRespuesta !== null) return; // ya había respondido antes de reconectar
    // Responde como una persona: entre medio segundo y un poco antes del final.
    const margen = Math.max(1000, Math.min(p.tiempo * 1000 - 2500, 9000));
    setTimeout(async () => {
      const t0 = performance.now();
      const opcionElegida = Math.floor(Math.random() * p.opciones.length);
      const r = await s.timeout(10000).emitWithAck('responder', { preguntaId: p.id, opcion: opcionElegida }).catch(() => ({ ok: false, error: 'sin respuesta en 10 s' }));
      m.latResponder.push(performance.now() - t0);
      if (r.ok) m.respuestas++;
      else error(`responder: ${r.error}`);
    }, 500 + Math.random() * margen);
  });
  return bot;
}

// ---------------------------------------------------------------- control (para --partida)

function conectarControl() {
  return new Promise((resolve, reject) => {
    const c = io(URL_SERVIDOR, { auth: { rol: 'control', clave: CLAVE } });
    c.ultimo = null;
    c.on('clave-incorrecta', () => reject(new Error('La clave del control no es correcta.')));
    c.on('connect_error', (e) => reject(new Error(`No se pudo conectar el control: ${e.message}`)));
    c.on('estado', (v) => {
      c.ultimo = v;
      if (!c.listo) { c.listo = true; resolve(c); }
    });
  });
}

async function accion(c, tipo, datos) {
  const r = await c.timeout(10000).emitWithAck('accion', { tipo, datos }).catch(() => ({ ok: false, error: 'sin respuesta en 10 s' }));
  if (!r.ok) error(`control ${tipo}: ${r.error}`);
  return r;
}

async function esperarControl(c, cond, ms) {
  const fin = Date.now() + ms;
  while (Date.now() < fin) {
    if (c.ultimo && cond(c.ultimo)) return true;
    await espera(50);
  }
  return false;
}

async function jugarPartida(c) {
  const preguntas = c.ultimo.indiceItems.filter((it) => it.tipo === 'pregunta');
  console.log(`\nJugando ${preguntas.length} preguntas…`);
  for (const it of preguntas) {
    if (it.jugada) { console.log(`  ${it.id}: ya se había jugado, la salto (usa --reiniciar para empezar de cero)`); continue; }
    if (!(await accion(c, 'ir', { indice: it.indice })).ok) continue;
    const t0 = Date.now();
    if (!(await accion(c, 'lanzar')).ok) continue;
    const item = c.ultimo.actual;
    const limite = (c.ultimo.pregunta?.lecturaSeg ?? 4) * 1000 + (item?.tiempo ?? 20) * 1000 + 5000;
    const ok = await esperarControl(c, (v) => v.indice === it.indice && v.fase === 'revelacion', limite);
    const v = c.ultimo;
    const resp = v.jugadores.filter((j) => j.respondio).length;
    console.log(`  ${it.id}: ${ok ? 'cerró' : 'NO CERRÓ'} en ${((Date.now() - t0) / 1000).toFixed(1)} s · ${resp} de ${v.conteo.conectados} respondieron`);
    if (!ok) error(`la pregunta ${it.id} no cerró a tiempo`);
    await espera(800);
  }
  await accion(c, 'podio');
  const top = c.ultimo.ranking?.slice(0, 3).map((j) => `${j.apodo} (${j.puntos})`).join(', ');
  if (top) console.log(`  Podio: ${top}`);
}

// ---------------------------------------------------------------- informe

function lineaEstado() {
  return `conectados ${m.conectados}/${N} · unidos ${m.unidos} · respuestas ${m.respuestas} · ` +
    `responder p95 ${ms(percentil(m.latResponder, 95))} · errores ${totalErrores()}`;
}

function informe() {
  console.log('\n──────── Resultado ────────');
  console.log(`Servidor:          ${URL_SERVIDOR}`);
  console.log(`Bots:              ${N} (unidos ${m.unidos}, conectados al final ${m.conectados})`);
  console.log(`Desconexiones:     ${m.desconexiones} · reconexiones ${m.reconexiones}`);
  console.log(`Estados recibidos: ${m.estados}`);
  console.log(`Unirse:            p50 ${ms(percentil(m.latUnirse, 50))} · p95 ${ms(percentil(m.latUnirse, 95))} · máx ${ms(percentil(m.latUnirse, 100))}`);
  console.log(`Responder:         p50 ${ms(percentil(m.latResponder, 50))} · p95 ${ms(percentil(m.latResponder, 95))} · máx ${ms(percentil(m.latResponder, 100))} (${m.respuestas} respuestas)`);
  const dispersion = [...m.llegadas.values()].filter((l) => l.length > 1).map((l) => Math.max(...l) - Math.min(...l));
  if (dispersion.length) {
    console.log(`Apertura:          el último bot ve la pregunta ${ms(percentil(dispersion, 50))} después del primero (peor caso ${ms(Math.max(...dispersion))})`);
  }
  if (m.errores.size) {
    console.log(`\nErrores (${totalErrores()}):`);
    for (const [msg, n] of m.errores) console.log(`  ${n} × ${msg}`);
  } else {
    console.log('\nSin errores.');
  }
}

// ---------------------------------------------------------------- arranque

let control = null;
let terminando = false;
let intervalo = null;

async function terminar(codigo) {
  if (terminando) return;
  terminando = true;
  clearInterval(intervalo);
  if (control && bandera('limpiar')) {
    await accion(control, 'reiniciar');
    console.log('\nPartida reiniciada: los bots ya no están en el lobby.');
  }
  informe(); // antes de cerrar: si no, el cierre propio contaría como desconexiones
  bots.forEach((b) => b.socket.close());
  control?.close();
  process.exit(codigo ?? (totalErrores() ? 1 : 0));
}
process.on('SIGINT', () => terminar());

console.log(`JoinPoint · ${N} bots contra ${URL_SERVIDOR}${PARTIDA ? ' · partida automática' : ''}`);

try {
  const salud = await fetch(`${URL_SERVIDOR}/salud`);
  if (!salud.ok) throw new Error(`respondió ${salud.status}`);
} catch (e) {
  salir(`No se pudo llegar al servidor (${e.message}). ¿Está arrancado? En Render, el plan gratis tarda ~1 min en despertar.`);
}

if (CLAVE && (PARTIDA || bandera('reiniciar') || bandera('limpiar'))) {
  try {
    control = await conectarControl();
  } catch (e) {
    salir(e.message);
  }
  if (bandera('reiniciar')) {
    await accion(control, 'reiniciar');
    await espera(300);
  }
}

// Entran de a poco, como un salón escaneando el QR (todos en ~3 s).
for (let i = 1; i <= N; i++) {
  bots.push(crearBot(i));
  await espera(Math.min(60, 3000 / N));
}
intervalo = setInterval(() => console.log(lineaEstado()), 5000);

const todosDentro = await (async () => {
  const fin = Date.now() + 20000;
  while (Date.now() < fin) {
    if (m.unidos >= N) return true;
    await espera(100);
  }
  return false;
})();
console.log(todosDentro ? `Los ${N} bots entraron.` : `Solo entraron ${m.unidos} de ${N} en 20 s.`);
if (!todosDentro) error('no entraron todos los bots en 20 s');

if (PARTIDA) {
  await jugarPartida(control);
  await espera(1000);
  await terminar();
} else {
  console.log('Los bots responden cada pregunta que lances desde /control. Ctrl+C para terminar y ver el resultado.');
}
