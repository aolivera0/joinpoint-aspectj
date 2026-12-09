// JoinPoint · motor del juego
// No sabe nada de red: recibe acciones y avisa con alCambiar() cuando hay que redibujar.
// Así se prueba aislado, con un reloj y temporizadores falsos.
//
// Fases:
//   lobby → diapositiva (con pasos) | pregunta → lectura → respuesta → revelacion
//   ranking se puede mostrar entre medio; podio al final.
import crypto from 'node:crypto';
import { validarApodo } from './apodos.js';

export const BONO_RACHA = 100;
export const BONO_RACHA_MAX = 500;
export const GRACIA_MS = 500; // margen para respuestas que llegan justo al cerrar
const EN_CURSO = new Set(['lectura', 'respuesta']);

/**
 * Puntos de una respuesta.
 * @param {object} p
 * @param {number} p.t milisegundos que tardó
 * @param {number} p.T milisegundos que tenía
 * @param {boolean} p.correcta
 * @param {number} p.racha aciertos seguidos contando este
 * @param {boolean} [p.doble]
 */
export function calcularPuntos({ t, T, correcta, racha, doble = false }) {
  if (!correcta) return { base: 0, bono: 0, total: 0 };
  const fraccion = Math.min(Math.max(t / T, 0), 1);
  const base = Math.round(1000 * (1 - 0.5 * fraccion)) * (doble ? 2 : 1);
  const bono = Math.min(BONO_RACHA_MAX, BONO_RACHA * Math.max(0, racha - 1));
  return { base, bono, total: base + bono };
}

/** Identifica el contenido: si cambia, una partida guardada ya no sirve. */
export function huellaDeck(deck) {
  const resumen = deck.items.map((i) => [i.id, i.tipo, i.correcta ?? null, i.opciones?.length ?? 0]);
  return crypto.createHash('sha1').update(JSON.stringify(resumen)).digest('hex').slice(0, 12);
}

const idAleatorio = (bytes) => crypto.randomBytes(bytes).toString('base64url');

export class Juego {
  /**
   * @param {object} deck resultado de cargarDeck()
   * @param {object} [op]
   * @param {() => number} [op.ahora]
   * @param {(fn: Function, ms: number) => any} [op.programar]
   * @param {(h: any) => void} [op.cancelar]
   * @param {(alcance: {tipo: 'todos'|'publico', jugadorId?: string}) => void} [op.alCambiar]
   */
  constructor(deck, op = {}) {
    this.deck = deck;
    this.huella = huellaDeck(deck);
    this.ahora = op.ahora ?? Date.now;
    this.programar = op.programar ?? setTimeout;
    this.cancelar = op.cancelar ?? clearTimeout;
    this.alCambiar = op.alCambiar ?? (() => {});
    this._reiniciarEstado();
  }

  _reiniciarEstado() {
    if (this.temporizador) this.cancelar(this.temporizador);
    this.temporizador = null;
    this.fase = 'lobby';
    this.faseAntes = null; // a dónde vuelve el ranking
    this.indice = -1;
    this.paso = 0;
    this.jugadores = new Map();
    this.resultados = {}; // id de pregunta → { respuestas, abiertaEn, cierraEn, cerrada, distribucion }
    this.posicionesPrevias = {};
    this.tiempoSecciones = this.deck.secciones.map(() => 0);
    this.seccionActual = null;
    this.entradaSeccion = null;
    this.ultimoUnido = null;
  }

  // ------------------------------------------------------------ utilidades

  get item() {
    return this.deck.items[this.indice] ?? null;
  }

  get enCurso() {
    return EN_CURSO.has(this.fase);
  }

  _notificar(alcance = { tipo: 'todos' }) {
    this.alCambiar(alcance);
  }

  _cambiarSeccion(s) {
    const t = this.ahora();
    if (this.seccionActual !== null && this.entradaSeccion !== null) {
      this.tiempoSecciones[this.seccionActual] += t - this.entradaSeccion;
    }
    this.seccionActual = s;
    this.entradaSeccion = s === null ? null : t;
  }

  _irA(indice, { pasoFinal = false } = {}) {
    this.indice = indice;
    const it = this.item;
    if (it.seccion !== this.seccionActual) this._cambiarSeccion(it.seccion);
    else if (this.entradaSeccion === null) this._cambiarSeccion(it.seccion);
    this.faseAntes = null;
    if (it.tipo === 'diapositiva') {
      this.fase = 'diapositiva';
      this.paso = pasoFinal ? it.pasos - 1 : 0;
    } else {
      this.fase = this.resultados[it.id]?.cerrada ? 'revelacion' : 'pregunta';
      this.paso = 0;
    }
  }

  _avanzar() {
    if (this.indice < this.deck.items.length - 1) this._irA(this.indice + 1);
    else this._podio();
  }

  _podio() {
    this.fase = 'podio';
    this.faseAntes = null;
    this._cambiarSeccion(null);
  }

  jugadoresActivos() {
    return [...this.jugadores.values()].filter((j) => !j.expulsado);
  }

  /** Jugadores ordenados: puntos, luego aciertos, luego menos tiempo en las correctas. */
  ranking() {
    return this.jugadoresActivos().sort(
      (a, b) => b.puntos - a.puntos || b.aciertos - a.aciertos || a.tiempoCorrectas - b.tiempoCorrectas || a.unidoEn - b.unidoEn,
    );
  }

  _posiciones() {
    const pos = {};
    this.ranking().forEach((j, i) => { pos[j.id] = i + 1; });
    return pos;
  }

  // ------------------------------------------------------------ acciones del control

  /** Ejecuta una acción del control. Devuelve { ok } o { ok: false, error }. */
  accion(tipo, datos = {}) {
    const metodo = {
      siguiente: () => this._siguiente(),
      anterior: () => this._anterior(),
      ir: () => this._ir(datos),
      lanzar: () => this._lanzar(),
      cerrar: () => this._cerrar(),
      ranking: () => this._mostrarRanking(),
      podio: () => this._accionPodio(),
      lobby: () => this._accionLobby(),
      expulsar: () => this._expulsar(datos),
      readmitir: () => this._readmitir(datos),
      renombrar: () => this._renombrar(datos),
      reiniciar: () => this._accionReiniciar(),
    }[tipo];
    if (!metodo) return { ok: false, error: `Acción desconocida: ${tipo}` };
    const r = metodo() ?? { ok: true };
    if (r.ok) this._notificar();
    return r;
  }

  _siguiente() {
    switch (this.fase) {
      case 'lobby':
        if (!this.deck.items.length) return { ok: false, error: 'No hay contenido.' };
        this._irA(this.indice < 0 ? 0 : this.indice);
        return { ok: true };
      case 'diapositiva':
        if (this.paso < this.item.pasos - 1) this.paso++;
        else this._avanzar();
        return { ok: true };
      case 'pregunta':
        return this._lanzar();
      case 'lectura':
        return { ok: false, error: 'Espera a que se abran las respuestas.' };
      case 'respuesta':
        return this._cerrar();
      case 'ranking':
        if (this.faseAntes && this.faseAntes !== 'revelacion') { this._volverDeRanking(); return { ok: true }; }
        this._avanzar();
        return { ok: true };
      case 'revelacion':
        this._avanzar();
        return { ok: true };
      default:
        return { ok: false, error: 'La presentación terminó.' };
    }
  }

  _anterior() {
    if (this.enCurso) return { ok: false, error: 'Primero cierra la pregunta.' };
    if (this.fase === 'lobby') return { ok: false, error: 'Estás en el lobby.' };
    if (this.fase === 'ranking') { this._volverDeRanking(); return { ok: true }; }
    if (this.fase === 'podio') { this._irA(this.deck.items.length - 1, { pasoFinal: true }); return { ok: true }; }
    if (this.fase === 'diapositiva' && this.paso > 0) { this.paso--; return { ok: true }; }
    if (this.indice <= 0) return { ok: false, error: 'Ya estás en la primera diapositiva.' };
    this._irA(this.indice - 1, { pasoFinal: true });
    return { ok: true };
  }

  _ir({ indice }) {
    if (this.enCurso) return { ok: false, error: 'Primero cierra la pregunta.' };
    if (!Number.isInteger(indice) || indice < 0 || indice >= this.deck.items.length) return { ok: false, error: 'Esa diapositiva no existe.' };
    this._irA(indice);
    return { ok: true };
  }

  _lanzar() {
    const it = this.item;
    if (this.fase !== 'pregunta' || it?.tipo !== 'pregunta') return { ok: false, error: 'No hay una pregunta lista para lanzar.' };
    if (this.resultados[it.id]) return { ok: false, error: 'Esa pregunta ya se jugó.' };
    this.resultados[it.id] = { respuestas: {}, lanzadaEn: this.ahora(), abiertaEn: null, cierraEn: null, cerrada: false, distribucion: null };
    this.fase = 'lectura';
    this.temporizador = this.programar(() => this._abrir(), this.deck.juego.lecturaSeg * 1000);
    return { ok: true };
  }

  _abrir() {
    this.temporizador = null;
    if (this.fase !== 'lectura') return;
    const it = this.item;
    const r = this.resultados[it.id];
    r.abiertaEn = this.ahora();
    r.cierraEn = r.abiertaEn + it.tiempo * 1000;
    this.fase = 'respuesta';
    this.temporizador = this.programar(() => this._cerrarPorTiempo(), it.tiempo * 1000 + GRACIA_MS);
    this._notificar();
  }

  _cerrarPorTiempo() {
    this.temporizador = null;
    if (this._cerrar().ok) this._notificar();
  }

  _cerrar() {
    if (!this.enCurso) return { ok: false, error: 'No hay una pregunta abierta.' };
    if (this.temporizador) { this.cancelar(this.temporizador); this.temporizador = null; }
    const it = this.item;
    const r = this.resultados[it.id];
    r.cerrada = true;
    r.distribucion = it.opciones.map(() => 0);
    const T = it.tiempo * 1000;
    // Antes de la primera pregunta con puntos el orden es arbitrario: no hay movimiento que mostrar.
    const hayPuntos = [...this.jugadores.values()].some((j) => j.puntos > 0);
    this.posicionesPrevias = hayPuntos ? this._posiciones() : {};

    for (const j of this.jugadores.values()) {
      if (j.expulsado) continue;
      const resp = r.respuestas[j.id];
      if (resp) r.distribucion[resp.opcion]++;
      if (it.puntos === 'sin') {
        if (resp) j.resultados[it.id] = { opcion: resp.opcion, t: resp.t, acerto: null, base: 0, bono: 0, total: 0 };
        continue;
      }
      const acerto = !!resp && resp.opcion === it.correcta;
      j.racha = acerto ? j.racha + 1 : 0;
      const p = calcularPuntos({ t: resp?.t ?? T, T, correcta: acerto, racha: j.racha, doble: it.puntos === 'doble' });
      j.puntos += p.total;
      if (acerto) { j.aciertos++; j.tiempoCorrectas += resp.t; }
      j.resultados[it.id] = { opcion: resp ? resp.opcion : null, t: resp ? resp.t : null, acerto, ...p, racha: j.racha };
    }
    this.fase = 'revelacion';
    return { ok: true };
  }

  _mostrarRanking() {
    if (this.enCurso) return { ok: false, error: 'Primero cierra la pregunta.' };
    if (this.fase === 'ranking' || this.fase === 'lobby' || this.fase === 'podio') return { ok: false, error: 'El ranking no se puede mostrar ahora.' };
    this.faseAntes = this.fase;
    this.fase = 'ranking';
    return { ok: true };
  }

  _volverDeRanking() {
    const antes = this.faseAntes;
    this.faseAntes = null;
    this.fase = antes || 'revelacion';
  }

  _accionPodio() {
    if (this.enCurso) return { ok: false, error: 'Primero cierra la pregunta.' };
    this._podio();
    return { ok: true };
  }

  _accionLobby() {
    if (this.enCurso) return { ok: false, error: 'Primero cierra la pregunta.' };
    this.fase = 'lobby';
    this.faseAntes = null;
    this._cambiarSeccion(null);
    return { ok: true };
  }

  _accionReiniciar() {
    this._reiniciarEstado();
    return { ok: true };
  }

  _expulsar({ jugadorId }) {
    const j = this.jugadores.get(jugadorId);
    if (!j) return { ok: false, error: 'Ese jugador no existe.' };
    j.expulsado = true;
    return { ok: true };
  }

  _readmitir({ jugadorId }) {
    const j = this.jugadores.get(jugadorId);
    if (!j) return { ok: false, error: 'Ese jugador no existe.' };
    const v = validarApodo(j.apodo, this.jugadoresActivos().map((o) => o.apodo));
    if (!v.ok) return { ok: false, error: 'Su apodo ya lo usa otra persona; cámbialo primero.' };
    j.expulsado = false;
    return { ok: true };
  }

  _renombrar({ jugadorId, apodo }) {
    const j = this.jugadores.get(jugadorId);
    if (!j) return { ok: false, error: 'Ese jugador no existe.' };
    const v = validarApodo(apodo, this.jugadoresActivos().filter((o) => o.id !== j.id).map((o) => o.apodo));
    if (!v.ok) return v;
    j.apodo = v.apodo;
    return { ok: true };
  }

  // ------------------------------------------------------------ jugadores

  /**
   * Un celular entra o vuelve a entrar.
   * Con un token conocido recupera su jugador; si no, crea uno con el apodo.
   * @returns {{ok: true, jugador: object, reconectado: boolean} | {ok: false, error: string, expulsado?: boolean, jugador?: object}}
   */
  unirse({ apodo, token } = {}) {
    if (token) {
      const j = [...this.jugadores.values()].find((x) => x.token === token);
      if (j) {
        if (j.expulsado) return { ok: false, error: 'Quien presenta te sacó del juego.', expulsado: true, jugador: j };
        return { ok: true, jugador: j, reconectado: true };
      }
    }
    if (apodo === undefined) return { ok: false, error: 'Escribe un apodo.' };
    const v = validarApodo(apodo, this.jugadoresActivos().map((j) => j.apodo));
    if (!v.ok) return v;
    const j = {
      id: idAleatorio(6),
      token: idAleatorio(18),
      apodo: v.apodo,
      puntos: 0,
      aciertos: 0,
      racha: 0,
      tiempoCorrectas: 0,
      unidoEn: this.ahora(),
      expulsado: false,
      conexiones: 0,
      resultados: {},
    };
    this.jugadores.set(j.id, j);
    this.ultimoUnido = j.id;
    this._notificar({ tipo: 'publico' });
    return { ok: true, jugador: j, reconectado: false };
  }

  /** Lleva la cuenta de pestañas abiertas por jugador. */
  conexion(jugadorId, conectado) {
    const j = this.jugadores.get(jugadorId);
    if (!j) return;
    j.conexiones = Math.max(0, j.conexiones + (conectado ? 1 : -1));
    this._notificar({ tipo: 'publico' });
  }

  /** Respuesta de un celular. */
  responder(jugadorId, { preguntaId, opcion } = {}) {
    const j = this.jugadores.get(jugadorId);
    if (!j || j.expulsado) return { ok: false, error: 'No estás en el juego.' };
    const it = this.item;
    if (this.fase !== 'respuesta' || it?.id !== preguntaId) return { ok: false, error: 'La pregunta ya cerró.' };
    const r = this.resultados[it.id];
    if (r.respuestas[j.id]) return { ok: false, error: 'Ya respondiste.' };
    if (!Number.isInteger(opcion) || opcion < 0 || opcion >= it.opciones.length) return { ok: false, error: 'Opción no válida.' };
    const ahora = this.ahora();
    if (ahora > r.cierraEn + GRACIA_MS) return { ok: false, error: 'Se acabó el tiempo.' };
    r.respuestas[j.id] = { opcion, t: Math.min(Math.max(ahora - r.abiertaEn, 0), it.tiempo * 1000) };

    // Si ya respondieron todos los conectados, se cierra sin esperar al reloj.
    const conectados = this.jugadoresActivos().filter((x) => x.conexiones > 0);
    if (conectados.length && conectados.every((x) => r.respuestas[x.id])) {
      this._cerrar();
      this._notificar();
    } else {
      this._notificar({ tipo: 'publico', jugadorId: j.id });
    }
    return { ok: true };
  }

  // ------------------------------------------------------------ vistas

  _conteo() {
    const activos = this.jugadoresActivos();
    const it = this.item;
    const r = it?.tipo === 'pregunta' ? this.resultados[it.id] : null;
    return {
      jugadores: activos.length,
      conectados: activos.filter((j) => j.conexiones > 0).length,
      respondieron: r ? activos.filter((j) => r.respuestas[j.id]).length : 0,
    };
  }

  _seccion() {
    const s = this.item ? this.deck.secciones[this.item.seccion] : null;
    if (!s) return null;
    return { indice: s.indice, numero: s.indice + 1, total: this.deck.secciones.length, titulo: s.titulo, presenta: s.presenta, minutos: s.minutos };
  }

  _meta() {
    const { titulo, subtitulo, curso, fecha, integrantes } = this.deck;
    return { titulo, subtitulo, curso, fecha, integrantes };
  }

  _top(n) {
    return this.ranking().slice(0, n).map((j, i) => ({
      posicion: i + 1,
      apodo: j.apodo,
      puntos: j.puntos,
      aciertos: j.aciertos,
      movimiento: this.posicionesPrevias[j.id] ? this.posicionesPrevias[j.id] - (i + 1) : null,
    }));
  }

  /** Lo que se proyecta. Pública: nunca incluye la respuesta correcta antes de revelarla. */
  vistaPantalla() {
    const it = this.item;
    const fasePregunta = it?.tipo === 'pregunta' ? this.fase : null;
    const v = {
      rol: 'pantalla',
      fase: this.fase,
      ahora: this.ahora(),
      meta: this._meta(),
      indice: this.indice,
      totalItems: this.deck.items.length,
      paso: this.paso,
      seccion: this._seccion(),
      conteo: this._conteo(),
      item: null,
      pregunta: null,
      lobby: null,
      ranking: null,
      podio: null,
    };
    if (it?.tipo === 'diapositiva') {
      const { id, layout, titulo, cuerpo, columnas, pasos, seccion } = it;
      v.item = { tipo: 'diapositiva', id, layout, titulo, cuerpo, columnas: columnas ?? null, pasos, seccion };
    } else if (it?.tipo === 'pregunta') {
      v.pregunta = this._preguntaPublica(it, fasePregunta === 'ranking' ? this.faseAntes : fasePregunta);
    }
    if (this.fase === 'lobby') {
      const activos = this.jugadoresActivos().sort((a, b) => b.unidoEn - a.unidoEn);
      v.lobby = { apodos: activos.slice(0, 60).map((j) => j.apodo), ultimo: this.jugadores.get(this.ultimoUnido)?.apodo ?? null };
    }
    if (this.fase === 'ranking') v.ranking = this._top(5);
    if (this.fase === 'podio') v.podio = this._top(10);
    return v;
  }

  _preguntaPublica(it, fase) {
    const r = this.resultados[it.id];
    const lanzada = fase && fase !== 'pregunta';
    const conOpciones = fase === 'respuesta' || fase === 'revelacion';
    const revelada = fase === 'revelacion';
    return {
      id: it.id,
      numero: it.numero,
      total: this.deck.totalPreguntas,
      puntos: it.puntos,
      diseno: it.diseno,
      tiempo: it.tiempo,
      lecturaSeg: this.deck.juego.lecturaSeg,
      enunciado: lanzada ? it.enunciado : null,
      enunciadoTexto: lanzada ? it.enunciadoTexto : null,
      codigo: lanzada ? it.codigo : null,
      opciones: conOpciones ? it.opciones : null,
      abiertaEn: r?.abiertaEn ?? null,
      cierraEn: r?.cierraEn ?? null,
      correcta: revelada ? it.correcta : null,
      explicacion: revelada ? it.explicacion : null,
      distribucion: revelada ? r?.distribucion ?? null : null,
    };
  }

  /** Lo que ve un celular: solo lo suyo. */
  vistaJugador(jugadorId) {
    const j = this.jugadores.get(jugadorId);
    const it = this.item;
    const pos = j && !j.expulsado ? this._posiciones() : {};
    const v = {
      rol: 'jugador',
      fase: this.fase,
      ahora: this.ahora(),
      titulo: this.deck.titulo,
      seccion: this._seccion()?.titulo ?? null,
      yo: j
        ? {
            id: j.id,
            apodo: j.apodo,
            puntos: j.puntos,
            aciertos: j.aciertos,
            racha: j.racha,
            posicion: pos[j.id] ?? null,
            totalJugadores: this.jugadoresActivos().length,
            expulsado: j.expulsado,
          }
        : null,
      pregunta: null,
      podio: null,
    };
    const fase = this.fase === 'ranking' ? this.faseAntes : this.fase;
    if (j && it?.tipo === 'pregunta' && ['lectura', 'respuesta', 'revelacion'].includes(fase)) {
      const p = this._preguntaPublica(it, fase);
      const r = this.resultados[it.id];
      v.pregunta = {
        id: p.id,
        numero: p.numero,
        total: p.total,
        puntos: p.puntos,
        tiempo: p.tiempo,
        enunciado: p.enunciadoTexto,
        conCodigo: Boolean(p.codigo),
        opciones: p.opciones ? p.opciones.map((o) => o.texto) : null,
        abreEn: r ? r.lanzadaEn + p.lecturaSeg * 1000 : null,
        abiertaEn: p.abiertaEn,
        cierraEn: p.cierraEn,
        miRespuesta: r?.respuestas[j.id]?.opcion ?? null,
        correcta: p.correcta,
        resultado: fase === 'revelacion' ? j.resultados[it.id] ?? null : null,
      };
    }
    if (this.fase === 'podio' && j) {
      const top = this._top(3);
      v.podio = { top: top.map(({ posicion, apodo, puntos }) => ({ posicion, apodo, puntos })) };
    }
    return v;
  }

  /** Todo, para quien presenta. */
  vistaControl() {
    const v = this.vistaPantalla();
    const it = this.item;
    const ahora = this.ahora();
    v.rol = 'control';
    v.faseAntes = this.faseAntes;
    v.seccionEnCurso = this.seccionActual; // la sección cuyo reloj corre ahora (null en lobby y podio)
    v.duracionMin = this.deck.duracionMin ?? null;
    v.actual = it;
    v.siguiente = this.deck.items[this.indice + 1] ?? null;
    if (it?.tipo === 'pregunta') {
      const r = this.resultados[it.id];
      v.pregunta = {
        ...this._preguntaPublica(it, 'revelacion'),
        abiertaEn: r?.abiertaEn ?? null,
        cierraEn: r?.cierraEn ?? null,
        jugada: !!r,
        distribucionEnVivo: r ? it.opciones.map((_, k) => Object.values(r.respuestas).filter((x) => x.opcion === k).length) : null,
      };
    }
    v.indiceItems = this.deck.items.map((x, i) => ({
      indice: i,
      id: x.id,
      tipo: x.tipo,
      seccion: x.seccion,
      titulo: x.tipo === 'diapositiva' ? x.titulo : x.enunciadoTexto,
      numero: x.numero ?? null,
      jugada: x.tipo === 'pregunta' ? !!this.resultados[x.id]?.cerrada : null,
    }));
    v.secciones = this.deck.secciones.map((s, i) => ({
      indice: i,
      titulo: s.titulo,
      presenta: s.presenta,
      minutos: s.minutos,
      desde: s.desde,
      transcurridoMs: this.tiempoSecciones[i] + (this.seccionActual === i && this.entradaSeccion !== null ? ahora - this.entradaSeccion : 0),
    }));
    const pos = this._posiciones();
    const r = it?.tipo === 'pregunta' ? this.resultados[it.id] : null;
    v.jugadores = [...this.jugadores.values()]
      .sort((a, b) => (pos[a.id] ?? 1e9) - (pos[b.id] ?? 1e9))
      .map((j) => ({
        id: j.id,
        apodo: j.apodo,
        puntos: j.puntos,
        aciertos: j.aciertos,
        posicion: pos[j.id] ?? null,
        conectado: j.conexiones > 0,
        expulsado: j.expulsado,
        respondio: r ? !!r.respuestas[j.id] : null,
      }));
    v.ranking = this._top(10);
    return v;
  }

  // ------------------------------------------------------------ resultados y guardado

  /** CSV para entregar premios. */
  resultadosCsv() {
    const preguntas = this.deck.items.filter((i) => i.tipo === 'pregunta' && i.numero);
    const cab = ['posicion', 'apodo', 'puntos', 'aciertos', 'segundos_en_correctas', ...preguntas.map((p) => `p${p.numero}`)];
    const celda = (x) => (/[",\n;]/.test(String(x)) ? `"${String(x).replace(/"/g, '""')}"` : String(x));
    const filas = this.ranking().map((j, i) => [
      i + 1,
      j.apodo,
      j.puntos,
      j.aciertos,
      (j.tiempoCorrectas / 1000).toFixed(2),
      ...preguntas.map((p) => j.resultados[p.id]?.total ?? ''),
    ]);
    return [cab, ...filas].map((f) => f.map(celda).join(',')).join('\n') + '\n';
  }

  serializar() {
    return {
      version: 1,
      huella: this.huella,
      fase: this.fase,
      faseAntes: this.faseAntes,
      indice: this.indice,
      paso: this.paso,
      resultados: this.resultados,
      posicionesPrevias: this.posicionesPrevias,
      tiempoSecciones: this.tiempoSecciones,
      seccionActual: this.seccionActual,
      ultimoUnido: this.ultimoUnido,
      jugadores: [...this.jugadores.values()].map(({ conexiones, ...j }) => j),
    };
  }

  /**
   * Recupera una partida guardada. Si el contenido cambió, no la usa.
   * Una pregunta que estaba abierta se cierra con las respuestas que alcanzaron a llegar.
   * @returns {boolean} si se pudo restaurar
   */
  restaurar(datos) {
    if (!datos || datos.version !== 1 || datos.huella !== this.huella) return false;
    this._reiniciarEstado();
    Object.assign(this, {
      fase: datos.fase,
      faseAntes: datos.faseAntes,
      indice: datos.indice,
      paso: datos.paso,
      resultados: datos.resultados,
      posicionesPrevias: datos.posicionesPrevias ?? {},
      tiempoSecciones: datos.tiempoSecciones,
      ultimoUnido: datos.ultimoUnido,
    });
    for (const j of datos.jugadores) this.jugadores.set(j.id, { ...j, conexiones: 0 });
    if (datos.seccionActual !== null && datos.seccionActual !== undefined) this._cambiarSeccion(datos.seccionActual);
    if (this.fase === 'lectura') {
      delete this.resultados[this.item.id];
      this.fase = 'pregunta';
    } else if (this.fase === 'respuesta') {
      this._cerrar();
    }
    return true;
  }
}
