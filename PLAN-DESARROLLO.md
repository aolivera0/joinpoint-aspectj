# JoinPoint · Plan de desarrollo

Plataforma de presentación en vivo para el **Tutorial AspectJ** (miércoles 9 de diciembre de 2026).
El diseño visual está en [`docs/diseno.html`](docs/diseno.html); este documento dice cómo se construye.

## Decisiones tomadas

| Tema | Decisión |
|---|---|
| Quién programa | Claude, por fases, un commit por fase. El grupo prueba cada fase y escribe el contenido en paralelo. |
| Hosting | Render (plan gratuito) como principal; la laptop con un túnel de Cloudflare como respaldo. |
| Versión estática | Sí, antes del 9. Para la página del curso y como plan B. |
| Identidad del público | Solo apodo, sin registro. |
| Contenido | Por ahora, contenido de ejemplo. Cada integrante lo reemplaza en su archivo `.md`. |

## Stack

- **Node 20 o superior** (en la laptop hay Node 24), módulos ES, **sin paso de compilación**.
- **Servidor:** Express + Socket.IO. El estado vive en memoria en un solo proceso (con 60 personas sobra).
- **Contenido:** `gray-matter` (cabeceras), `markdown-it` + `markdown-it-container` (bloque `:::pregunta`), `js-yaml` (`deck.yml`).
- **Resaltado:** `highlight.js` en el servidor, con el lenguaje Java extendido con las palabras de AspectJ. El navegador recibe HTML ya coloreado.
- **QR:** `qrcode`, generado como SVG en el servidor.
- **Fuentes:** paquetes `@fontsource/*` servidos por el propio servidor, para no depender de Google Fonts el día de la exposición.
- **Interfaz:** HTML, CSS y JavaScript sin framework. Un `tokens.css` compartido con los colores y tipografías del diseño.
- **Pruebas:** `node:test` (incluido en Node) para el lector de Markdown, la puntuación y los estados del juego; `socket.io-client` para los bots de carga.

## Estructura del repositorio

```
joinpoint-aspectj/
  contenido/
    deck.yml
    01-primeros-pasos.md ... 05-ejemplos-avanzados.md   ← un archivo por integrante
    img/
  server/
    index.js        Express + Socket.IO, rutas
    deck.js         deck.yml + .md → JSON de diapositivas y preguntas
    aspectj.js      lenguaje AspectJ para highlight.js
    juego.js        máquina de estados y puntuación (sin red: se prueba aislado)
    apodos.js       validación y palabras bloqueadas
  public/
    comun/          tokens.css, fuentes, socket compartido, render de diapositivas
    pantalla/       /pantalla  (proyector)
    jugar/          /          (celulares)
    control/        /control   (presentador)
  scripts/
    check.js        npm run check
    bots.js         npm run bots
    build-static.js npm run build:static
  test/
  docs/diseno.html  (el plan de diseño, movido aquí)
  CONTENIDO.md      guía para escribir diapositivas y preguntas
  render.yaml
```

## Cómo se conectan las piezas

El servidor es el único que cambia el estado. Cada vez que cambia, envía a cada rol **su propia vista** del estado:

- **Pantalla:** la diapositiva o pregunta actual, el conteo de respuestas, el ranking.
- **Jugador:** solo lo que le toca: la pregunta sin la respuesta correcta, sus puntos y su posición.
- **Control:** todo, incluidas las notas, el cronómetro por sección y la lista de jugadores.

Así, reconectarse es trivial: quien vuelve recibe el estado actual y dibuja lo que corresponde. La respuesta correcta **nunca** viaja a los celulares antes de la revelación.

**Estados:** `lobby → diapositiva (con pasos) → lectura → respuesta → revelación → ranking → diapositiva … → podio`.

**Mensajes principales:**

| Dirección | Evento | Contenido |
|---|---|---|
| celular → servidor | `unirse` | apodo y token guardado en el celular (para reconectar) |
| celular → servidor | `responder` | id de pregunta y opción |
| control → servidor | `accion` | `siguiente`, `anterior`, `paso`, `lanzar`, `cerrar`, `revelar`, `ranking`, `podio`, `expulsar`, `renombrar`, `reiniciar` |
| servidor → todos | `estado` | la vista del estado para ese rol |

**Puntuación** (la del diseño): si acierta, `round(1000 × (1 − 0,5 × t/T))`, por 2 si la pregunta es doble, más `mín(500, 100 × (racha − 1))`. Si falla o no responde, 0 y la racha vuelve a cero. El tiempo lo mide el servidor. Desempate: más aciertos y después menos tiempo total en las correctas.

## Fases

Cada fase termina en un commit que funciona por sí solo. Al final de cada una digo qué probar.

### Fase 0 · Base del proyecto (sábado 5)
- `package.json`, dependencias, `npm run dev` (Node con `--watch`), `.gitignore`, `README.md` con los comandos.
- Servidor Express sirviendo las tres rutas con una página vacía; `/salud` responde `ok`.
- `tokens.css` con la paleta y tipografías del diseño; fuentes locales.
- El plan de diseño pasa a `docs/diseno.html`.

**Listo cuando:** `npm install && npm run dev` abre las tres rutas en el navegador.

### Fase 1 · Contenido (sábado 5)
- `deck.js`: lee `deck.yml` y los `.md`; produce secciones, diapositivas (layout, HTML, notas, pasos de código) y preguntas (enunciado, código, opciones, correcta, explicación, tiempo, puntos).
- Resaltado de AspectJ: las palabras de AspectJ en ámbar, Java en azul.
- `npm run check`: valida el formato y los límites del diseño, con archivo y línea de cada error.
- **Contenido de ejemplo:** las seis secciones con 2 o 3 diapositivas reales y una pregunta cada una, usando todos los layouts, para que sirvan de plantilla.
- `CONTENIDO.md`: guía corta para el grupo, con ejemplos que se puedan copiar.
- Pruebas del lector de Markdown.

**Listo cuando:** `npm run check` pasa con el ejemplo y avisa bien de errores sembrados a propósito. **Desde aquí el grupo puede empezar a escribir su contenido.**

### Fase 2 · Motor del juego (domingo 6)
- `juego.js`: estados, pasos de código, apertura y cierre de preguntas por tiempo, puntuación, rachas, ranking con desempate, podio.
- Jugadores: unirse con apodo, token para reconectar con los mismos puntos, apodos únicos, palabras bloqueadas, expulsar y renombrar.
- Clave del control en la variable de entorno `CONTROL_KEY`.
- Guardado del estado en `data/estado.json` tras cada evento y recuperación al reiniciar.
- `/control/resultados.csv` con apodo, puntos, aciertos y tiempo.
- Pruebas de la puntuación y los estados.

**Listo cuando:** las pruebas pasan, incluido un juego completo simulado sin navegador.

### Fase 3 · Pantalla del proyector (domingo 6)
- Lienzo de 1920 × 1080 escalado a la ventana, con franjas si el proyector es 4:3.
- Los ocho layouts: portada, seccion, texto, codigo, codigo-dividido, comparacion, imagen, cierre.
- Lobby con QR y apodos; pregunta con lectura y anillo de tiempo; revelación con barras y explicación; ranking con movimiento; podio en orden 3-2-1.
- Transición del hilo ámbar al pasar de modo clase a modo juego. Respeta `prefers-reduced-motion`.

**Listo cuando:** con el contenido de ejemplo se recorre toda la presentación.

### Fase 4 · Celular (lunes 7)
- Pantallas: entrar, esperando, responder, respuesta enviada, resultado (correcto o no, puntos, racha, posición), expulsado y final.
- Mantener la pantalla encendida, vibración al cerrar la pregunta, reconexión automática.

**Listo cuando:** se juega una partida con varios celulares reales en la misma red.

### Fase 5 · Control del presentador (lunes 7)
- Diapositiva actual y siguiente, notas, cronómetro por sección (rojo al pasarse), conteo de conectados y de respuestas.
- Botones según el estado y atajos de teclado (flechas, espacio, `R`).
- Lista de jugadores con expulsar y renombrar; descarga del CSV; reiniciar con confirmación dentro de la página.
- Funciona en celular, para que cada integrante controle su sección.

**Listo cuando:** una persona presenta toda la charla de ejemplo solo desde el control.

### Fase 6 · Carga y despliegue (lunes 7)
- `npm run bots -- 60`: 60 jugadores simulados que entran y responden al azar; reporta errores y latencia.
- `render.yaml` y despliegue en Render. `npm run tunel` para el respaldo con Cloudflare.

**Listo cuando:** 60 bots juegan contra la URL de Render sin errores. **Esa noche: primer ensayo con celulares reales.**

### Fase 7 · Versión estática (martes 8)
- `npm run build:static` genera una carpeta con HTML, CSS, fuentes e imágenes, sin servidor.
- Navegación con teclado y botones; preguntas en modo práctica: se responde y se ve la explicación, sin tiempo ni puntajes.
- Lista para copiar en la carpeta del grupo de `paradigmas-de-programacion`.

**Listo cuando:** la carpeta abre directo en el navegador y funciona en GitHub Pages.

## Calendario

| Día | Claude | Grupo |
|---|---|---|
| Sáb 5 | Fases 0 y 1 | Repartir secciones; revisar la guía de contenido |
| Dom 6 | Fases 2 y 3 | Escribir diapositivas y preguntas; `npm run check` |
| Lun 7 | Fases 4, 5 y 6 | Crear la cuenta de Render; ensayo en la noche con celulares reales |
| Mar 8 | Fase 7 y correcciones del ensayo | Contenido congelado a las 8 p. m.; ensayo final cronometrado; PR al repositorio del curso |
| Mié 9 | — | Llegar 15 min antes, abrir la URL para despertar Render, dejar el lobby listo |

## Lo que tiene que hacer el grupo (yo no puedo)

1. **Render:** crear la cuenta, conectar el repositorio de GitHub y poner la variable `CONTROL_KEY`. Dejo los pasos en el README.
2. **cloudflared:** instalarlo en la laptop que se lleve a la exposición.
3. **GitHub:** agregar a los otros integrantes como colaboradores del repositorio privado.
4. **Contenido:** escribir las diapositivas y preguntas reales.

## Riesgos del desarrollo

- **Poco margen.** Si algo se atrasa, se recorta en este orden: transiciones animadas, renombrar apodos, versión estática. El juego en vivo con pantalla, celular y control no se recorta.
- **Render reinicia con el disco vacío.** El guardado en disco protege contra caídas en la laptop; en Render, si el proceso se reinicia, la partida empieza de cero. Para la exposición basta con una sola partida y despertarlo antes.
- **El WiFi del salón.** El servidor está en internet, no en la red local, así que el público puede usar datos móviles; Socket.IO cambia solo a *long polling* si se bloquean los WebSockets.
