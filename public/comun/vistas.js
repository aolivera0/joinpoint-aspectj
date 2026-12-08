// JoinPoint · el contenido como la secuencia de vistas que vería el proyector, sin juego.
// Lo usan la vista previa (/pantalla?previa) y la versión estática.

/** Convierte el contenido en la secuencia de vistas que vería el proyector, sin juego. */
export function construirVistas(deck) {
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
      _origen: it.archivo ? `${it.archivo}:${it.linea}` : '',
    };
    if (it.tipo === 'diapositiva') {
      for (let paso = 0; paso < it.pasos; paso++) vistas.push({ ...base, fase: 'diapositiva', item: it, paso });
    } else {
      const p = {
        id: it.id, numero: it.numero, total: deck.totalPreguntas, puntos: it.puntos, diseno: it.diseno, tiempo: it.tiempo,
        lecturaSeg: deck.juego.lecturaSeg, enunciado: it.enunciado, codigo: it.codigo, opciones: it.opciones,
        abiertaEn: null, cierraEn: null, correcta: null, explicacion: null, distribucion: null,
      };
      vistas.push({ ...base, fase: 'respuesta', pregunta: p });
      vistas.push({ ...base, fase: 'revelacion', pregunta: { ...p, correcta: it.correcta, explicacion: it.explicacion } });
    }
  });
  return vistas;
}
