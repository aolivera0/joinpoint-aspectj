// JoinPoint · escenario: escala el lienzo de 1920 × 1080 y cambia de escena con transiciones.
import { crearEscena, ajustarCodigo, claveDe } from './escenas.js';

const MOVIMIENTO_REDUCIDO = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * @param {HTMLElement} contenedor
 * @param {object} ctx contexto para las escenas: { union, desfase(), vivo }
 */
export function crearEscenario(contenedor, ctx = {}) {
  const escenario = document.createElement('div');
  escenario.className = 'escenario';
  const lienzo = document.createElement('div');
  lienzo.className = 'lienzo';
  escenario.append(lienzo);
  contenedor.append(escenario);

  const escalar = () => {
    const r = escenario.getBoundingClientRect();
    lienzo.style.setProperty('--escala', Math.min(r.width / 1920, r.height / 1080));
  };
  new ResizeObserver(escalar).observe(escenario);
  escalar();

  let actual = null; // { escena, capa }
  let saliendo = [];

  function quitar(capa, escena) {
    escena?.destruir();
    capa.remove();
  }

  /** Muestra una vista. Con forzar, la redibuja aunque sea la misma escena y sin transición. */
  function mostrar(v, { forzar = false } = {}) {
    const clave = claveDe(v);
    if (forzar && actual) {
      quitar(actual.capa, actual.escena);
      actual = null;
    }
    if (actual && actual.escena.clave === clave) {
      actual.escena.actualizar(v);
      return;
    }
    // Lo que todavía estaba saliendo se va ya.
    saliendo.forEach(({ capa, escena, t }) => { clearTimeout(t); quitar(capa, escena); });
    saliendo = [];

    const escena = crearEscena(v, ctx);
    const capa = document.createElement('div');
    capa.className = 'capa';
    capa.append(escena.el);
    escena.actualizar(v);

    const anterior = actual;
    const conHilo = anterior && anterior.escena.modo !== escena.modo && !MOVIMIENTO_REDUCIDO.matches;
    if (anterior) capa.classList.add(conHilo ? 'entra-hilo' : 'entra-suave');
    lienzo.append(capa);
    if (conHilo) {
      const hilo = document.createElement('div');
      hilo.className = 'hilo-transicion';
      lienzo.append(hilo);
      setTimeout(() => hilo.remove(), 1050);
    }
    if (anterior) {
      const t = setTimeout(() => {
        quitar(anterior.capa, anterior.escena);
        saliendo = saliendo.filter((s) => s.capa !== anterior.capa);
      }, conHilo ? 950 : 320);
      saliendo.push({ ...anterior, t });
    }
    actual = { escena, capa };

    ajustarCodigo(capa);
    document.fonts?.ready.then(() => { if (capa.isConnected) ajustarCodigo(capa); });
  }

  return { mostrar, lienzo, escenario };
}

