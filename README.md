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

```bash
npm run check
```

Revisa el contenido de `contenido/` y muestra cada error con archivo y línea.

```bash
npm test
```

Corre las pruebas automáticas.

## Estructura

```
contenido/   diapositivas y preguntas en Markdown (lo que escribe el grupo)
server/      servidor, lector de contenido y motor del juego
public/      pantalla, celular y control
scripts/     validador, bots de carga, versión estática
test/        pruebas
docs/        diseño
```
