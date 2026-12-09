// JoinPoint · escenas del lienzo de 1920 × 1080
// Cada escena se arma a partir de una «vista» (lo que manda el servidor a la pantalla)
// y sabe actualizarse sin redibujarse cuando cambia algo menor (un conteo, un paso de código).

export const FORMAS = [
  '<svg class="forma" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5" fill="currentColor"/></svg>',
  '<svg class="forma" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.5 23.5 22H.5z" fill="currentColor"/></svg>',
  '<svg class="forma" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="2" fill="currentColor"/></svg>',
  '<svg class="forma" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 1h7v7.5H23v7h-7.5V23h-7v-7.5H1v-7h7.5z" fill="currentColor"/></svg>',
];
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Escapa texto que viene del público (apodos). El contenido del grupo ya llega como HTML. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const dos = (n) => String(n).padStart(2, '0');
const miles = (n) => Number(n || 0).toLocaleString('es-CO').replace(/\./g, ' ');

export function fechaLarga(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function nodo(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

// ------------------------------------------------------------------ utilidades de código

/** Ilumina las líneas del paso actual en los bloques que tienen pasos. */
export function aplicarPaso(raiz, paso) {
  raiz.querySelectorAll('.bloque-codigo[data-pasos]').forEach((b) => {
    let pasos;
    try { pasos = JSON.parse(b.dataset.pasos); } catch { return; }
    const grupo = new Set(pasos[Math.min(paso, pasos.length - 1)] || []);
    b.querySelectorAll('.ln').forEach((ln) => {
      const on = grupo.has(Number(ln.dataset.n));
      ln.classList.toggle('on', on);
      ln.classList.toggle('off', !on);
    });
  });
}

/** Reduce la letra de un bloque de código hasta que quepa (mínimo 20 px del lienzo). */
export function ajustarCodigo(raiz) {
  raiz.querySelectorAll('.bloque-codigo pre').forEach((pre) => {
    pre.style.fontSize = '';
    let tam = parseFloat(getComputedStyle(pre).fontSize);
    const caja = pre.parentElement;
    const desborda = () => pre.scrollWidth > pre.clientWidth + 1 || caja.scrollHeight > caja.clientHeight + 1;
    while (desborda() && tam > 20) {
      tam -= 1;
      pre.style.fontSize = `${tam}px`;
    }
  });
}

// ------------------------------------------------------------------ claves

export function claveDe(v) {
  switch (v.fase) {
    case 'diapositiva': return `d:${v.item.id}`;
    case 'pregunta': case 'lectura': case 'respuesta': case 'revelacion': return `q:${v.pregunta.id}:${v.fase}`;
    default: return v.fase;
  }
}

export function crearEscena(v, ctx = {}) {
  const f = {
    lobby: escenaLobby,
    diapositiva: escenaDiapositiva,
    pregunta: escenaPreguntaLista,
    lectura: escenaLectura,
    respuesta: escenaRespuesta,
    revelacion: escenaRevelacion,
    ranking: escenaRanking,
    podio: escenaPodio,
  }[v.fase];
  const e = f ? f(v, ctx) : escenaMensaje('Cargando…');
  return { clave: claveDe(v), modo: v.fase === 'diapositiva' ? 'clase' : 'juego', actualizar() {}, destruir() {}, ...e };
}

function escenaMensaje(texto) {
  return { el: nodo(`<div class="esc juego modo-juego q-lista"><p class="llamado">${esc(texto)}</p></div>`) };
}

// ------------------------------------------------------------------ diapositivas

function encabezado(v) {
  const s = v.seccion;
  if (!s) return '';
  return `<header class="encabezado"><span class="sec-tag">${dos(s.numero)} · ${esc(s.titulo)}</span>${s.presenta ? `<span class="presenta">Presenta: ${esc(s.presenta)}</span>` : ''}</header>`;
}

function pie(v) {
  const fr = v.totalItems > 1 ? v.indice / (v.totalItems - 1) : 1;
  const pct = (fr * 100).toFixed(2);
  return `<footer class="pie"><div class="prog"><i style="width:${pct}%"></i><b style="left:${pct}%"></b></div><span>${v.indice + 1} / ${v.totalItems}</span></footer>`;
}

function escenaDiapositiva(v) {
  const it = v.item;
  const titulo = it.titulo ? `<h1 class="titulo">${it.titulo}</h1>` : '';
  let html;
  switch (it.layout) {
    case 'portada': {
      const m = v.meta || {};
      const eyebrow = [m.curso, fechaLarga(m.fecha)].filter(Boolean).map(esc).join(' · ');
      html = `<div class="esc diapo modo-clase l-portada"><div class="trama"></div><div class="portada">
        <div class="marca"><img src="/comun/logo.svg" alt="">JoinPoint</div>
        ${eyebrow ? `<p class="eyebrow">${eyebrow}</p>` : ''}
        <h1 class="titulo">${it.titulo || esc(m.titulo)}</h1>
        ${m.subtitulo ? `<p class="sub">${esc(m.subtitulo)}</p>` : ''}
        ${it.cuerpo ? `<div class="cuerpo">${it.cuerpo}</div>` : ''}
        ${m.integrantes?.length ? `<ul class="integrantes">${m.integrantes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
      </div></div>`;
      break;
    }
    case 'seccion': {
      const s = v.seccion || {};
      html = `<div class="esc diapo modo-clase l-seccion"><div class="trama"></div><span class="nudo"></span>
        <div class="contenido">
          <p class="sec-num">Sección ${dos(s.numero ?? 1)} de ${dos(s.total ?? 1)}</p>
          ${(titulo || `<h1 class="titulo">${esc(s.titulo)}</h1>`).replace('class="titulo"', `class="titulo${(it.titulo || s.titulo || '').length > 34 ? ' largo' : ''}"`)}
          ${s.presenta ? `<p class="sec-presenta">Presenta <b>${esc(s.presenta)}</b>${s.minutos ? ` · ${s.minutos} min` : ''}</p>` : ''}
          ${it.cuerpo ? `<div class="cuerpo">${it.cuerpo}</div>` : ''}
        </div>${pie(v)}</div>`;
      break;
    }
    case 'comparacion': {
      const cols = (it.columnas || []).map((c) => `<div class="columna"><h3>${c.titulo}</h3>${c.html}</div>`).join('');
      html = `<div class="esc diapo modo-clase l-comparacion">${encabezado(v)}<div class="contenido">${titulo}
        ${it.cuerpo ? `<div class="cuerpo" style="flex:none">${it.cuerpo}</div>` : ''}
        <div class="columnas${it.columnas?.length === 3 ? ' con-pie' : ''}">${cols}</div></div>${pie(v)}</div>`;
      break;
    }
    default: {
      const extra = it.layout === 'codigo-dividido' ? ' dividido' : '';
      html = `<div class="esc diapo modo-clase l-${it.layout}">${encabezado(v)}<div class="contenido">${titulo}
        <div class="cuerpo${extra}">${it.cuerpo}</div></div>${pie(v)}</div>`;
    }
  }
  const el = nodo(html);
  return {
    el,
    actualizar(nv) { aplicarPaso(el, nv.paso ?? 0); },
  };
}

// ------------------------------------------------------------------ juego

function etiquetaPregunta(p) {
  const base = p.numero ? `Pregunta ${p.numero} de ${p.total}` : 'Calentamiento';
  const ins = p.puntos === 'doble' ? '<span class="insignia">Vale doble</span>' : p.puntos === 'sin' ? '<span class="insignia suave">Sin puntos</span>' : '';
  return `<span class="etq">${base}${ins}</span>`;
}

function opcionesHtml(p, { revelada = false } = {}) {
  const n = p.opciones?.length ?? 0;
  const items = (p.opciones || []).map((o, i) => {
    const ok = revelada && p.correcta === i;
    const apagada = revelada && p.correcta !== null && p.correcta !== i;
    return `<div class="opcion o${i + 1}${apagada ? ' apagada' : ''}">${FORMAS[i]}<span class="txt">${o.html}</span>${ok ? `<span class="marca-ok">${CHECK}</span>` : ''}</div>`;
  });
  return `<div class="opciones${n === 2 ? ' dos-opciones' : ''}">${items.join('')}</div>`;
}

function escenaPreguntaLista(v, ctx) {
  const p = v.pregunta;
  const grande = p.numero ? `Pregunta ${p.numero}<small>de ${p.total}</small>` : 'Calentamiento';
  const ins = [
    p.puntos === 'doble' ? '<span class="insignia">Vale doble</span>' : '',
    p.puntos === 'sin' ? '<span class="insignia suave">Sin puntos</span>' : '',
    `<span class="insignia suave">${p.tiempo} s</span>`,
  ].join('');
  const url = ctx.union?.urlCorta ? ` Entra en <b>${esc(ctx.union.urlCorta)}</b>` : '';
  return { el: nodo(`<div class="esc juego modo-juego q-lista">
    <div class="insignias">${ins}</div>
    <p class="grande">${grande}</p>
    <p class="llamado">Saquen el celular.${url}</p>
  </div>`) };
}

function escenaLectura(v) {
  const p = v.pregunta;
  const el = nodo(`<div class="esc juego modo-juego q-lectura" style="--lectura:${p.lecturaSeg || 4}s">
    <div class="q-top">${etiquetaPregunta(p)}</div>
    <div class="enunciado">${p.enunciado || ''}</div>
    ${p.codigo ? `<div class="q-codigo">${p.codigo}</div>` : ''}
    <div class="q-meta"><span>Lee la pregunta. Las opciones aparecen en un momento.</span></div>
    <span class="barra-lectura"></span>
  </div>`);
  return { el };
}

function escenaRespuesta(v, ctx) {
  const p = v.pregunta;
  const conReloj = Boolean(p.cierraEn);
  const izquierda = `<div class="q-top">${etiquetaPregunta(p)}<div class="reloj"><span>${p.tiempo}</span></div></div>
    <div class="enunciado">${p.enunciado || ''}</div>
    ${p.codigo ? `<div class="q-codigo">${p.codigo}</div>` : ''}
    <div class="q-meta"><span class="cuantos"></span><span>${p.puntos === 'sin' ? '' : `${miles(p.puntos === 'doble' ? 2000 : 1000)} pts máx.`}</span></div>`;
  // diseno=lateral: enunciado a la izquierda y opciones en columna a la derecha
  const el = nodo(p.diseno === 'lateral'
    ? `<div class="esc juego modo-juego q-lateral"><div class="q-izq">${izquierda}</div>${opcionesHtml(p)}</div>`
    : `<div class="esc juego modo-juego">${izquierda}${opcionesHtml(p)}</div>`);
  const reloj = el.querySelector('.reloj');
  const num = reloj.querySelector('span');
  const cuantos = el.querySelector('.cuantos');
  let raf = null;
  let fin = p.cierraEn;

  const pintar = () => {
    const ahora = Date.now() + (ctx.desfase?.() ?? 0);
    const resta = Math.max(0, fin - ahora);
    const seg = Math.ceil(resta / 1000);
    if (num.textContent !== String(seg)) num.textContent = seg;
    reloj.style.setProperty('--p', (resta / (p.tiempo * 1000)).toFixed(4));
    reloj.classList.toggle('urgente', seg <= 5);
    if (resta > 0) raf = requestAnimationFrame(pintar);
  };
  if (conReloj) pintar();
  else reloj.style.setProperty('--p', '1');

  return {
    el,
    actualizar(nv) {
      const c = nv.conteo;
      if (c && ctx.vivo !== false) cuantos.innerHTML = `<b>${c.respondieron}</b> de ${c.conectados} respondieron`;
      if (nv.pregunta?.cierraEn && nv.pregunta.cierraEn !== fin) {
        fin = nv.pregunta.cierraEn;
        cancelAnimationFrame(raf);
        pintar();
      }
    },
    destruir() { cancelAnimationFrame(raf); },
  };
}

function escenaRevelacion(v) {
  const p = v.pregunta;
  const dist = p.distribucion;
  let barras = '';
  if (dist) {
    const max = Math.max(1, ...dist);
    barras = `<div class="distribucion" style="--n:${dist.length}">${dist.map((n, i) => {
      const apagada = p.correcta !== null && p.correcta !== i ? ' apagada' : '';
      return `<div class="col${apagada}"><span class="num">${n}</span><div class="barra o${i + 1}" style="--r:${(n / max).toFixed(3)};animation-delay:${0.1 * i}s">${FORMAS[i]}</div></div>`;
    }).join('')}</div>`;
  }
  const total = dist ? dist.reduce((a, b) => a + b, 0) : null;
  const etiquetaDerecha = total !== null ? `<span>${total} ${total === 1 ? 'respuesta' : 'respuestas'}</span>` : '';
  return { el: nodo(`<div class="esc juego modo-juego q-revela">
    <div class="q-top" style="min-height:0">${etiquetaPregunta(p)}${etiquetaDerecha}</div>
    <div class="enunciado">${p.enunciado || ''}</div>
    ${barras}
    ${opcionesHtml(p, { revelada: true })}
    ${p.explicacion ? `<div class="explica"><b>Por qué</b><span>${p.explicacion}</span></div>` : ''}
  </div>`) };
}

function filasRanking(lista) {
  if (!lista?.length) return '<p class="vacio">Todavía no hay jugadores.</p>';
  return `<div class="filas">${lista.map((j, i) => {
    const mov = j.movimiento > 0 ? `▲ ${j.movimiento}` : j.movimiento < 0 ? `▼ ${-j.movimiento}` : j.movimiento === 0 ? '=' : '';
    return `<div class="fila" style="animation-delay:${0.08 * i}s"><span class="pos">${j.posicion}</span><span class="apodo">${esc(j.apodo)}</span><span class="pts">${miles(j.puntos)}</span><span class="mov">${mov}</span></div>`;
  }).join('')}</div>`;
}

function escenaRanking(v) {
  const el = nodo(`<div class="esc juego modo-juego ranking"><h2>Ranking</h2><div class="lista"></div></div>`);
  const lista = el.querySelector('.lista');
  let ultimo = '';
  return {
    el,
    actualizar(nv) {
      const firma = JSON.stringify(nv.ranking);
      if (firma === ultimo) return;
      ultimo = firma;
      lista.innerHTML = filasRanking(nv.ranking);
    },
  };
}

function escenaPodio(v) {
  const top = v.podio || [];
  const grada = (j, k) => (j
    ? `<div class="grada p${k}"><span class="quien">${esc(j.apodo)}</span><span class="datos">${miles(j.puntos)} pts · ${j.aciertos} ${j.aciertos === 1 ? 'acierto' : 'aciertos'}</span><div class="bloque">${k}</div></div>`
    : '<div></div>');
  const resto = top.slice(3).map((j) => `<span><b>${j.posicion}</b>${esc(j.apodo)} · ${miles(j.puntos)}</span>`).join('');
  return { el: nodo(`<div class="esc juego modo-juego podio">
    <h2>${top.length ? 'Ganadores' : 'Fin del juego'}</h2>
    <div class="gradas">${grada(top[1], 2)}${grada(top[0], 1)}${grada(top[2], 3)}</div>
    <div class="resto">${resto}</div>
  </div>`) };
}

function escenaLobby(v, ctx) {
  const u = ctx.union || {};
  const el = nodo(`<div class="esc modo-juego lobby">
    <div class="lobby-izq">
      <div class="marca-juego"><img src="/comun/logo.svg" alt="">JoinPoint</div>
      <p class="etq">Entra desde tu celular</p>
      <p class="url">${esc(u.urlCorta || '')}</p>
      <div class="qr">${u.qr || ''}</div>
    </div>
    <div class="lobby-der">
      <p class="cuenta"><b class="n">0</b><span class="etq-n">conectados</span></p>
      <div class="chips"></div>
      <p class="pie-lobby">${esc(v.meta?.titulo || '')} · empezamos en un momento</p>
    </div>
    <div class="trama-lobby"><i style="left:22.8%"></i><i style="left:53.2%"></i><i style="left:83.6%"></i></div>
  </div>`);
  const n = el.querySelector('.n');
  const etqN = el.querySelector('.etq-n');
  const chips = el.querySelector('.chips');
  let vistos = null;
  return {
    el,
    actualizar(nv) {
      const c = nv.conteo?.conectados ?? 0;
      n.textContent = c;
      etqN.textContent = c === 1 ? 'conectado' : 'conectados';
      const apodos = nv.lobby?.apodos || [];
      const antes = vistos;
      vistos = new Set(apodos);
      chips.innerHTML = apodos.map((a) => {
        const clases = ['chip'];
        if (a === nv.lobby.ultimo) clases.push('nuevo');
        if (antes && !antes.has(a)) clases.push('entra');
        return `<span class="${clases.join(' ')}">${esc(a)}</span>`;
      }).join('');
    },
  };
}
