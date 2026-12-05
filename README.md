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

## La partida

- El servidor guarda la partida en `data/estado.json` tras cada cambio. Si se reinicia, sigue donde iba y cada celular vuelve con sus puntos.
- Cada celular guarda su sesión en el navegador: si alguien recarga la página, se queda sin señal o cierra la pestaña y vuelve a abrirla, regresa con el mismo apodo y sus puntos. Si se le expulsa y luego se le readmite, su celular se entera solo.
- Si se edita el contenido (cambian diapositivas o preguntas), la partida guardada se descarta y se empieza de cero.
- Para empezar de cero a propósito: «Reiniciar» en el control, o borrar `data/`.
- Los resultados para los premios se descargan desde el control como CSV (`/control/resultados.csv`, con la clave en la cabecera `x-clave`).

## Estructura

```
contenido/   diapositivas y preguntas en Markdown (lo que escribe el grupo)
server/      servidor, lector de contenido y motor del juego
public/      pantalla, celular y control
scripts/     validador, bots de carga, versión estática
test/        pruebas
docs/        diseño
```
