# JoinPoint

Presentación en vivo con preguntas para el **Tutorial AspectJ** (Lenguajes de Programación, 9 de diciembre de 2026). El público responde desde el celular y gana puntos.

- Diseño: [`docs/diseno.html`](docs/diseno.html) (descárgalo y ábrelo en el navegador)
- Plan de desarrollo: [`PLAN-DESARROLLO.md`](PLAN-DESARROLLO.md)
- Cómo escribir diapositivas y preguntas: [`CONTENIDO.md`](CONTENIDO.md)

## Requisitos

Node 20 o superior.

## Comandos

```bash
npm install
```

```bash
npm run dev
```

Arranca el servidor en <http://localhost:3000> y lo reinicia al guardar cambios en `server/` o `contenido/`.

| Ruta | Para quién |
|---|---|
| `/` | Celulares del público |
| `/pantalla` | Proyector |
| `/control` | Quien presenta |

### El control

Se abre en `/control` con la clave (`CONTROL_KEY`). Funciona en computador y en celular, así que cada integrante puede llevar su sección desde su teléfono; varios controles abiertos a la vez ven lo mismo.

- Botón grande: hace lo que toca según el momento (siguiente, lanzar pregunta, cerrar pregunta, continuar).
- Teclado: `→`, espacio o AvPág avanzan; `←` o RePág retroceden; `R` muestra u oculta el ranking. Los presentadores inalámbricos funcionan porque envían AvPág y RePág.
- Muestra lo que se proyecta, lo que viene después, las notas, la respuesta correcta con los votos en vivo y un cronómetro por sección (ámbar al acercarse al tiempo, rojo al pasarse).
- Jugadores: renombrar, expulsar y readmitir. En «Más»: volver al QR, ir al podio, descargar el CSV y reiniciar la partida (pide confirmación).

```bash
npm run check
```

Revisa el contenido de `contenido/` y muestra cada error con archivo y línea.

```bash
npm test
```

Corre las pruebas automáticas, incluida una partida completa por sockets contra el servidor real.

## Configuración

| Variable | Para qué | Por defecto |
|---|---|---|
| `PORT` | Puerto del servidor | `3000` |
| `CONTROL_KEY` | Clave para abrir `/control` y descargar los resultados | `joinpoint` en desarrollo; en producción, una al azar que se imprime al arrancar |
| `DIR_DATOS` | Carpeta donde se guarda la partida | `data/` |
| `URL_PUBLICA` | Dirección que muestra el QR, si no es la de la petición | la del navegador del proyector (o la IP local si es `localhost`); `npm run tunel` la pone sola |
| `NODE_ENV` | `production` protege la vista previa con la clave | — (Render y el túnel lo ponen en `production`) |

## La partida

- El servidor guarda la partida en `data/estado.json` tras cada cambio. Si se reinicia, sigue donde iba y cada celular vuelve con sus puntos.
- Cada celular guarda su sesión en el navegador: si alguien recarga la página, se queda sin señal o cierra la pestaña y vuelve a abrirla, regresa con el mismo apodo y sus puntos. Si se le expulsa y luego se le readmite, su celular se entera solo.
- Si se edita el contenido (cambian diapositivas o preguntas), la partida guardada se descarta y se empieza de cero.
- Para empezar de cero a propósito: «Reiniciar» en el control, o borrar `data/`.
- Los resultados para los premios se descargan desde el control como CSV (`/control/resultados.csv`, con la clave en la cabecera `x-clave`).

## Desplegar en Render

La URL principal para la charla. El plan gratuito alcanza.

1. Crear una cuenta en <https://render.com> entrando con GitHub y darle acceso a este repositorio (es privado).
2. **New → Blueprint**, elegir el repositorio. Render lee `render.yaml` y crea el servicio `joinpoint`.
3. Cuando pida `CONTROL_KEY`, poner una clave fácil de escribir en el celular y compartirla solo con el grupo.
4. Al terminar queda en `https://joinpoint-XXXX.onrender.com`. El QR del proyector usa esa dirección sola.

Cada `push` a `main` vuelve a desplegar en uno o dos minutos. Hay que tener en cuenta:

- **Se duerme** tras 15 minutos sin visitas y tarda cerca de un minuto en despertar. El día de la charla, abrir `/pantalla` unos 10 minutos antes y dejarla abierta.
- **No guarda la partida entre reinicios**: si Render reinicia el servicio (por un despliegue, por ejemplo), la partida vuelve a empezar. **El 9 de diciembre nadie hace `push` mientras se presenta.**
- Comprobar que aguanta antes de la charla (no lo hagan con público conectado; `--limpiar` deja el lobby vacío al terminar):

```bash
npm run bots -- 60 --url https://joinpoint-XXXX.onrender.com --partida --clave LACLAVE --limpiar
```

## Respaldo: la laptop con un túnel

Si Render falla o el salón bloquea algo, el servidor corre en la laptop y Cloudflare le da una URL pública (no hace falta cuenta):

1. Instalar `cloudflared` una vez: Windows `winget install --id Cloudflare.cloudflared`, macOS `brew install cloudflared`, Linux con el paquete de su [página de descargas](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/).
2. Ejecutar:

```bash
npm run tunel
```

Imprime la URL pública, la clave del control (al azar; o la de `CONTROL_KEY` si se define) y dónde abrir cada cosa. El proyector se abre en la laptop (`http://localhost:3000/pantalla`) y su QR ya muestra la URL del túnel, así que el público entra con datos móviles o con cualquier Wi-Fi. La URL cambia cada vez que se arranca.

Si todos están en la misma Wi-Fi que la laptop, ni siquiera hace falta el túnel: `npm start` y el QR muestra la IP local.

## Prueba de carga

```bash
npm run bots -- 60                 # 60 jugadores simulados; tú lanzas las preguntas desde /control
npm run bots -- 60 --partida       # además juegan solas todas las preguntas y van al podio
```

Al terminar (o con Ctrl+C) muestra cuántos entraron, cuánto tardó el servidor en responder y los errores. Opciones: `--url`, `--clave`, `--reiniciar` (borra la partida antes de empezar) y `--limpiar` (al terminar). En la laptop de desarrollo, 150 bots juegan la partida completa sin errores y el servidor responde en menos de 20 ms.

## Versión estática (para la carpeta del curso)

```bash
npm run build:static                         # genera dist-static/
npm run build:static -- --salida ../ruta/de/la/carpeta/del/grupo
```

Genera un `index.html` que lo lleva todo dentro (estilos, fuentes, contenido y código) y la carpeta `img/`. Abre con doble clic, sin servidor ni internet, y funciona igual en GitHub Pages.

- Se navega con `←` `→`, espacio, AvPág/RePág, deslizando en el celular o con la barra de abajo, que tiene un menú para saltar a cada sección y se esconde sola. `F` pone pantalla completa.
- Las preguntas quedan en **modo práctica**: se toca una opción (o se pulsa 1–4) y se ve si era la correcta y por qué, sin tiempo ni puntajes. La barra lleva la cuenta de aciertos.
- No incluye las notas de quien presenta.
- Cada diapositiva tiene su dirección (`index.html#12`), útil para enlazar una parte concreta.

Hay que volver a generarla después de cambiar el contenido; si `npm run check` encuentra errores, no se genera.

## Estructura

```
contenido/   diapositivas y preguntas en Markdown (lo que escribe el grupo)
server/      servidor, lector de contenido y motor del juego
public/      pantalla, celular y control
scripts/     validador, bots de carga, versión estática
test/        pruebas
docs/        diseño
```
