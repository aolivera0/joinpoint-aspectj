import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Juego, calcularPuntos, GRACIA_MS } from '../server/juego.js';
import { validarApodo } from '../server/apodos.js';
import { cargarDeck } from '../server/deck.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Reloj y temporizadores falsos: el tiempo solo avanza cuando la prueba lo pide. */
function relojFalso() {
  let t = 1_000_000;
  let sig = 1;
  const tareas = [];
  return {
    ahora: () => t,
    programar: (fn, ms) => { const id = sig++; tareas.push({ id, en: t + ms, fn }); return id; },
    cancelar: (id) => { const i = tareas.findIndex((x) => x.id === id); if (i >= 0) tareas.splice(i, 1); },
    avanzar(ms) {
      const fin = t + ms;
      for (;;) {
        tareas.sort((a, b) => a.en - b.en);
        const x = tareas[0];
        if (!x || x.en > fin) break;
        tareas.shift();
        t = x.en;
        x.fn();
      }
      t = fin;
    },
  };
}

const op = (texto) => ({ html: texto, texto });
function deckDePrueba() {
  return {
    titulo: 'Prueba',
    juego: { lecturaSeg: 4, tiempoPorDefecto: 20 },
    secciones: [
      { indice: 0, titulo: 'Uno', presenta: 'Ana', minutos: 5, desde: 0, hasta: 1 },
      { indice: 1, titulo: 'Dos', presenta: 'Beto', minutos: 5, desde: 2, hasta: 4 },
    ],
    items: [
      { tipo: 'diapositiva', id: 'd1', seccion: 0, layout: 'texto', titulo: 'Hola', cuerpo: '', pasos: 2, notas: 'nota secreta' },
      { tipo: 'pregunta', id: 'p1', seccion: 0, numero: 1, enunciado: '<p>¿Uno?</p>', enunciadoTexto: '¿Uno?', codigo: null, opciones: [op('a'), op('b'), op('c'), op('d')], correcta: 1, explicacion: 'porque b', tiempo: 20, puntos: 'normal', notas: '' },
      { tipo: 'diapositiva', id: 'd2', seccion: 1, layout: 'texto', titulo: 'Dos', cuerpo: '', pasos: 1, notas: '' },
      { tipo: 'pregunta', id: 'p2', seccion: 1, numero: null, enunciado: '<p>¿Te gusta?</p>', enunciadoTexto: '¿Te gusta?', codigo: null, opciones: [op('sí'), op('no')], correcta: null, explicacion: '', tiempo: 10, puntos: 'sin', notas: '' },
      { tipo: 'pregunta', id: 'p3', seccion: 1, numero: 2, enunciado: '<p>¿Tres?</p>', enunciadoTexto: '¿Tres?', codigo: null, opciones: [op('x'), op('y')], correcta: 0, explicacion: '', tiempo: 10, puntos: 'doble', notas: '' },
    ],
    totalPreguntas: 2,
  };
}

function nuevoJuego(deck = deckDePrueba()) {
  const reloj = relojFalso();
  const avisos = [];
  const juego = new Juego(deck, { ...reloj, alCambiar: (a) => avisos.push(a) });
  return { juego, reloj, avisos };
}

function unir(juego, apodo) {
  const r = juego.unirse({ apodo });
  assert.ok(r.ok, r.error);
  juego.conexion(r.jugador.id, true);
  return r.jugador;
}

/** Lleva el juego hasta la pregunta p1 abierta para responder. */
function abrirP1(juego, reloj) {
  juego.accion('siguiente'); // d1 paso 0
  juego.accion('siguiente'); // d1 paso 1
  juego.accion('siguiente'); // p1 lista
  assert.equal(juego.fase, 'pregunta');
  assert.deepEqual(juego.accion('siguiente'), { ok: true }); // lanzar
  assert.equal(juego.fase, 'lectura');
  reloj.avanzar(4000);
  assert.equal(juego.fase, 'respuesta');
}

// ---------------------------------------------------------------- puntuación

test('puntos según rapidez, racha y doble', () => {
  const T = 20000;
  assert.deepEqual(calcularPuntos({ t: 6300, T, correcta: true, racha: 3 }), { base: 843, bono: 200, total: 1043 });
  assert.equal(calcularPuntos({ t: 0, T, correcta: true, racha: 1 }).total, 1000);
  assert.equal(calcularPuntos({ t: T, T, correcta: true, racha: 1 }).total, 500);
  assert.equal(calcularPuntos({ t: 0, T, correcta: true, racha: 1, doble: true }).total, 2000);
  assert.equal(calcularPuntos({ t: 0, T, correcta: true, racha: 9 }).bono, 500);
  assert.deepEqual(calcularPuntos({ t: 0, T, correcta: false, racha: 0 }), { base: 0, bono: 0, total: 0 });
});

// ---------------------------------------------------------------- navegación

test('navegación con pasos, preguntas y vuelta atrás', () => {
  const { juego } = nuevoJuego();
  assert.equal(juego.fase, 'lobby');
  juego.accion('siguiente');
  assert.deepEqual([juego.fase, juego.indice, juego.paso], ['diapositiva', 0, 0]);
  juego.accion('siguiente');
  assert.equal(juego.paso, 1);
  juego.accion('siguiente');
  assert.deepEqual([juego.fase, juego.indice], ['pregunta', 1]);
  juego.accion('anterior');
  assert.deepEqual([juego.fase, juego.indice, juego.paso], ['diapositiva', 0, 1]);
  assert.equal(juego.accion('anterior').ok, true);
  assert.equal(juego.accion('anterior').ok, false);
  assert.equal(juego.accion('ir', { indice: 2 }).ok, true);
  assert.equal(juego.item.id, 'd2');
  assert.equal(juego.accion('ir', { indice: 99 }).ok, false);
  assert.equal(juego.accion('inventada').ok, false);
});

test('el ranking vuelve a donde estaba', () => {
  const { juego } = nuevoJuego();
  juego.accion('siguiente');
  juego.accion('ranking');
  assert.equal(juego.fase, 'ranking');
  juego.accion('siguiente');
  assert.deepEqual([juego.fase, juego.paso], ['diapositiva', 0]);
});

test('después de la última diapositiva viene el podio', () => {
  const { juego } = nuevoJuego();
  juego.accion('ir', { indice: 4 });
  assert.equal(juego.fase, 'pregunta');
  juego.accion('podio');
  assert.equal(juego.fase, 'podio');
  assert.equal(juego.accion('siguiente').ok, false);
  juego.accion('anterior');
  assert.equal(juego.item.id, 'p3');
});

// ---------------------------------------------------------------- preguntas

test('una pregunta completa: lectura, respuestas, cierre por tiempo y puntos', () => {
  const { juego, reloj } = nuevoJuego();
  const ana = unir(juego, 'Ana');
  const beto = unir(juego, 'Beto');
  unir(juego, 'Caro'); // no responde
  abrirP1(juego, reloj);

  reloj.avanzar(2000);
  assert.deepEqual(juego.responder(ana.id, { preguntaId: 'p1', opcion: 1 }), { ok: true });
  reloj.avanzar(8000);
  assert.deepEqual(juego.responder(beto.id, { preguntaId: 'p1', opcion: 0 }), { ok: true });
  assert.equal(juego.responder(beto.id, { preguntaId: 'p1', opcion: 1 }).error, 'Ya respondiste.');

  reloj.avanzar(10000 + GRACIA_MS);
  assert.equal(juego.fase, 'revelacion');
  assert.equal(ana.puntos, 950); // 2 s de 20
  assert.equal(ana.racha, 1);
  assert.equal(beto.puntos, 0);
  assert.deepEqual(juego.resultados.p1.distribucion, [1, 1, 0, 0]);
  assert.equal(juego.vistaJugador(ana.id).pregunta.resultado.total, 950);
  assert.equal(juego.vistaJugador(ana.id).yo.posicion, 1);
});

test('se cierra sola cuando todos los conectados respondieron', () => {
  const { juego, reloj } = nuevoJuego();
  const ana = unir(juego, 'Ana');
  const beto = unir(juego, 'Beto');
  const ido = unir(juego, 'Ido');
  juego.conexion(ido.id, false); // cerró la pestaña: no se le espera
  abrirP1(juego, reloj);
  juego.responder(ana.id, { preguntaId: 'p1', opcion: 1 });
  assert.equal(juego.fase, 'respuesta');
  juego.responder(beto.id, { preguntaId: 'p1', opcion: 1 });
  assert.equal(juego.fase, 'revelacion');
});

test('respuestas inválidas', () => {
  const { juego, reloj } = nuevoJuego();
  const ana = unir(juego, 'Ana');
  unir(juego, 'Beto');
  juego.accion('siguiente');
  assert.equal(juego.responder(ana.id, { preguntaId: 'p1', opcion: 1 }).ok, false); // aún no abre
  juego.accion('siguiente');
  juego.accion('siguiente');
  juego.accion('lanzar');
  assert.equal(juego.responder(ana.id, { preguntaId: 'p1', opcion: 1 }).ok, false); // en lectura
  reloj.avanzar(4000);
  assert.equal(juego.responder(ana.id, { preguntaId: 'p9', opcion: 1 }).ok, false);
  assert.equal(juego.responder(ana.id, { preguntaId: 'p1', opcion: 7 }).ok, false);
  assert.equal(juego.responder(ana.id, { preguntaId: 'p1', opcion: '1' }).ok, false);
  assert.equal(juego.responder('nadie', { preguntaId: 'p1', opcion: 1 }).ok, false);
  assert.equal(juego.accion('anterior').ok, false); // no se navega con la pregunta abierta
  assert.equal(juego.accion('lanzar').ok, false);
});

test('una pregunta jugada no se vuelve a lanzar y muestra sus resultados', () => {
  const { juego, reloj } = nuevoJuego();
  unir(juego, 'Ana');
  abrirP1(juego, reloj);
  juego.accion('cerrar');
  juego.accion('siguiente'); // d2
  juego.accion('anterior');
  assert.equal(juego.fase, 'revelacion');
  juego.accion('ir', { indice: 1 });
  assert.equal(juego.accion('lanzar').ok, false);
});

test('pregunta sin puntos y pregunta doble', () => {
  const { juego, reloj } = nuevoJuego();
  const ana = unir(juego, 'Ana');
  const beto = unir(juego, 'Beto');
  abrirP1(juego, reloj);
  juego.responder(ana.id, { preguntaId: 'p1', opcion: 1 });
  juego.responder(beto.id, { preguntaId: 'p1', opcion: 1 });
  const antes = ana.puntos;
  juego.accion('siguiente'); // d2
  juego.accion('siguiente'); // p2 (sin puntos)
  juego.accion('lanzar');
  reloj.avanzar(4000);
  juego.responder(ana.id, { preguntaId: 'p2', opcion: 0 });
  juego.responder(beto.id, { preguntaId: 'p2', opcion: 1 });
  assert.equal(juego.fase, 'revelacion');
  assert.equal(ana.puntos, antes);
  assert.equal(ana.racha, 1); // la racha no se rompe
  assert.deepEqual(juego.resultados.p2.distribucion, [1, 1]);
  juego.accion('siguiente'); // p3 (doble)
  juego.accion('lanzar');
  reloj.avanzar(4000);
  juego.responder(ana.id, { preguntaId: 'p3', opcion: 0 });
  juego.responder(beto.id, { preguntaId: 'p3', opcion: 1 });
  assert.equal(ana.puntos - antes, 2000 + 100); // instantánea, doble, racha 2
  assert.equal(ana.racha, 2);
  assert.equal(beto.racha, 0);
});

test('el ranking no muestra movimiento hasta que hay puntos previos', () => {
  const { juego, reloj } = nuevoJuego();
  const beto = unir(juego, 'Beto');
  const ana = unir(juego, 'Ana');
  abrirP1(juego, reloj);
  juego.responder(ana.id, { preguntaId: 'p1', opcion: 1 });
  juego.responder(beto.id, { preguntaId: 'p1', opcion: 0 });
  assert.deepEqual(juego._top(2).map((j) => [j.apodo, j.movimiento]), [['Ana', null], ['Beto', null]]);
  juego.accion('ir', { indice: 4 }); // p3 (doble)
  juego.accion('lanzar');
  reloj.avanzar(4000);
  juego.responder(ana.id, { preguntaId: 'p3', opcion: 1 });
  juego.responder(beto.id, { preguntaId: 'p3', opcion: 0 });
  assert.deepEqual(juego._top(2).map((j) => [j.apodo, j.movimiento]), [['Beto', 1], ['Ana', -1]]);
});

// ---------------------------------------------------------------- vistas

test('la respuesta correcta no sale antes de revelarla', () => {
  const { juego, reloj } = nuevoJuego();
  const ana = unir(juego, 'Ana');
  unir(juego, 'Beto');
  juego.accion('siguiente');
  juego.accion('siguiente');
  juego.accion('siguiente');
  for (const fase of ['pregunta', 'lectura', 'respuesta']) {
    if (fase === 'lectura') juego.accion('lanzar');
    if (fase === 'respuesta') reloj.avanzar(4000);
    assert.equal(juego.fase, fase);
    const pantalla = juego.vistaPantalla();
    const jugador = juego.vistaJugador(ana.id);
    assert.equal(pantalla.pregunta.correcta, null, fase);
    assert.equal(pantalla.pregunta.explicacion, null, fase);
    assert.equal(jugador.pregunta?.correcta ?? null, null, fase);
    assert.doesNotMatch(JSON.stringify(pantalla), /nota secreta|porque b/);
    assert.doesNotMatch(JSON.stringify(jugador), /porque b/);
  }
  assert.equal(juego.vistaPantalla().pregunta.opciones.length, 4);
  assert.equal(juego.vistaControl().pregunta.correcta, 1); // el control sí la ve
  juego.accion('cerrar');
  assert.equal(juego.vistaPantalla().pregunta.correcta, 1);
  assert.equal(juego.vistaJugador(ana.id).pregunta.correcta, 1);
});

test('el lobby muestra a quien acaba de entrar', () => {
  const { juego } = nuevoJuego();
  unir(juego, 'Ana');
  unir(juego, 'Beto');
  const v = juego.vistaPantalla();
  assert.deepEqual(v.lobby.apodos.sort(), ['Ana', 'Beto']);
  assert.equal(v.lobby.ultimo, 'Beto');
  assert.equal(v.conteo.conectados, 2);
});

// ---------------------------------------------------------------- jugadores

test('apodos repetidos, reconexión y expulsión', () => {
  const { juego } = nuevoJuego();
  const ana = unir(juego, 'Ana María');
  assert.equal(juego.unirse({ apodo: 'ana  maría' }).ok, false);
  assert.equal(juego.unirse({ apodo: 'ANA MARIA' }).ok, false);
  const otra = juego.unirse({ token: ana.token });
  assert.ok(otra.reconectado);
  assert.equal(otra.jugador.id, ana.id);
  juego.accion('expulsar', { jugadorId: ana.id });
  const r = juego.unirse({ token: ana.token });
  assert.equal(r.ok, false);
  assert.ok(r.expulsado);
  assert.equal(juego.vistaJugador(ana.id).yo.expulsado, true);
  assert.equal(juego.unirse({ apodo: 'Ana María' }).ok, true); // el apodo queda libre
  assert.equal(juego.unirse({ token: 'inventado' }).ok, false);
});

test('renombrar', () => {
  const { juego } = nuevoJuego();
  const a = unir(juego, 'Ana');
  unir(juego, 'Beto');
  assert.equal(juego.accion('renombrar', { jugadorId: a.id, apodo: 'beto' }).ok, false);
  assert.equal(juego.accion('renombrar', { jugadorId: a.id, apodo: 'Anita' }).ok, true);
  assert.equal(a.apodo, 'Anita');
});

test('validación de apodos', () => {
  assert.deepEqual(validarApodo('  Mafe  '), { ok: true, apodo: 'Mafe' });
  assert.equal(validarApodo('').ok, false);
  assert.equal(validarApodo('x'.repeat(17)).ok, false);
  assert.equal(validarApodo('!!!').ok, false);
  assert.equal(validarApodo('hijueputa').ok, false);
  assert.equal(validarApodo('Hijue.Puta').ok, false);
  assert.equal(validarApodo('el pu7o').ok, false);
  assert.equal(validarApodo('Cálculo').ok, true);
  assert.equal(validarApodo('around()').ok, true);
  assert.equal(validarApodo('Juan\u200bK').apodo, 'JuanK');
});

test('desempate: más aciertos y luego menos tiempo', () => {
  const { juego } = nuevoJuego();
  const a = unir(juego, 'A');
  const b = unir(juego, 'B');
  const c = unir(juego, 'C');
  Object.assign(a, { puntos: 1500, aciertos: 2, tiempoCorrectas: 9000 });
  Object.assign(b, { puntos: 1500, aciertos: 2, tiempoCorrectas: 4000 });
  Object.assign(c, { puntos: 1500, aciertos: 3, tiempoCorrectas: 20000 });
  assert.deepEqual(juego.ranking().map((j) => j.apodo), ['C', 'B', 'A']);
});

// ---------------------------------------------------------------- tiempo, guardado y CSV

test('tiempo por sección', () => {
  const { juego, reloj } = nuevoJuego();
  reloj.avanzar(60000); // en el lobby no cuenta
  juego.accion('siguiente');
  reloj.avanzar(30000);
  juego.accion('ir', { indice: 2 });
  reloj.avanzar(5000);
  const s = juego.vistaControl().secciones;
  assert.deepEqual(s.map((x) => x.transcurridoMs), [30000, 5000]);
  juego.accion('ir', { indice: 0 });
  reloj.avanzar(1000);
  assert.equal(juego.vistaControl().secciones[0].transcurridoMs, 31000);
});

test('guardar y recuperar con una pregunta abierta', () => {
  const { juego, reloj } = nuevoJuego();
  const ana = unir(juego, 'Ana');
  unir(juego, 'Beto');
  abrirP1(juego, reloj);
  reloj.avanzar(1000);
  juego.responder(ana.id, { preguntaId: 'p1', opcion: 1 });
  const guardado = JSON.parse(JSON.stringify(juego.serializar()));

  const otro = nuevoJuego();
  assert.equal(otro.juego.restaurar(guardado), true);
  assert.equal(otro.juego.fase, 'revelacion');
  const ana2 = otro.juego.unirse({ token: ana.token });
  assert.ok(ana2.ok);
  assert.equal(ana2.jugador.puntos, 975);
  assert.equal(ana2.jugador.conexiones, 0);

  const distinto = deckDePrueba();
  distinto.items[1].correcta = 2;
  assert.equal(nuevoJuego(distinto).juego.restaurar(guardado), false);
});

test('CSV de resultados', () => {
  const { juego, reloj } = nuevoJuego();
  const ana = unir(juego, 'Ana, "la grande"');
  unir(juego, 'Beto');
  abrirP1(juego, reloj);
  juego.responder(ana.id, { preguntaId: 'p1', opcion: 1 });
  juego.accion('cerrar');
  const [cab, primera, segunda] = juego.resultadosCsv().trim().split('\n');
  assert.equal(cab, 'posicion,apodo,puntos,aciertos,segundos_en_correctas,p1,p2');
  assert.equal(primera, '1,"Ana, ""la grande""",1000,1,0.00,1000,');
  assert.equal(segunda, '2,Beto,0,0,0.00,0,');
});

test('reiniciar borra jugadores y resultados', () => {
  const { juego, reloj } = nuevoJuego();
  const ana = unir(juego, 'Ana');
  abrirP1(juego, reloj);
  juego.accion('reiniciar');
  assert.equal(juego.fase, 'lobby');
  assert.equal(juego.jugadores.size, 0);
  assert.equal(juego.unirse({ token: ana.token }).ok, false);
});

// ---------------------------------------------------------------- partida completa

test('partida completa con el contenido real y 40 jugadores', () => {
  const { deck } = cargarDeck(path.join(RAIZ, 'contenido'));
  const { juego, reloj } = nuevoJuego(deck);
  const jugadores = Array.from({ length: 40 }, (_, i) => unir(juego, `Jugador ${i + 1}`));
  let semilla = 7;
  const azar = (n) => { semilla = (semilla * 9301 + 49297) % 233280; return Math.floor((semilla / 233280) * n); };

  juego.accion('siguiente');
  let vueltas = 0;
  while (juego.fase !== 'podio') {
    assert.ok(++vueltas < 500, 'la presentación no termina');
    if (juego.fase === 'pregunta') {
      juego.accion('lanzar');
      reloj.avanzar(deck.juego.lecturaSeg * 1000);
      const it = juego.item;
      for (const j of jugadores.slice(0, 35)) {
        reloj.avanzar(azar(300));
        juego.responder(j.id, { preguntaId: it.id, opcion: azar(it.opciones.length) });
      }
      reloj.avanzar(it.tiempo * 1000 + GRACIA_MS);
      assert.equal(juego.fase, 'revelacion');
      juego.accion('ranking');
    }
    assert.equal(juego.accion('siguiente').ok, true);
  }
  const ranking = juego.ranking();
  assert.equal(ranking.length, 40);
  for (let i = 1; i < ranking.length; i++) assert.ok(ranking[i - 1].puntos >= ranking[i].puntos);
  const jugadas = deck.items.filter((i) => i.tipo === 'pregunta').length;
  assert.equal(Object.values(juego.resultados).filter((r) => r.cerrada).length, jugadas);
  assert.equal(juego.vistaPantalla().podio.length, 10);
  const sinResponder = jugadores[39];
  assert.equal(sinResponder.puntos, 0);
});

test('el control sabe qué reloj de sección corre', () => {
  const { juego } = nuevoJuego();
  assert.equal(juego.vistaControl().seccionEnCurso, null); // lobby
  juego.accion('siguiente');
  assert.equal(juego.vistaControl().seccionEnCurso, 0);
  juego.accion('ir', { indice: 2 });
  assert.equal(juego.vistaControl().seccionEnCurso, 1);
  juego.accion('podio');
  assert.equal(juego.vistaControl().seccionEnCurso, null);
});
