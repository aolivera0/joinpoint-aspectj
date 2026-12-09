# JoinPoint / Tutorial AspectJ

## Project shape

Node 20+ ES-module application (no compile step). It has three browser roles:

- `/` public player, implemented by `public/jugar/`
- `/pantalla` projector view, implemented by `public/pantalla/`
- `/control` presenter control, implemented by `public/control/`

The Express and Socket.IO server is `server/index.js`. `server/deck.js` converts `contenido/deck.yml` plus the section Markdown files into the deck consumed everywhere. `server/juego.js` is the network-independent game state machine and scoring engine. The `public/comun/` modules provide shared rendering and scene logic to the live and static presentations.

The server owns all game state and sends role-specific `estado` views over Socket.IO. In particular, the correct answer must not be sent to player sockets until the revelation phase. Game state is persisted to `DIR_DATOS/estado.json` and restored on restart; the state is invalidated when the deck fingerprint changes.

## Setup and commands

```bash
npm install
npm run dev
```

Development runs `node server/index.js` under Node watch mode for `server/` and `contenido/` at `http://localhost:3000`.

```bash
npm run check
npm test
npm run build:static
npm run build:static -- --salida ../ruta/de/la/carpeta
npm start
```

- `npm run check` validates `contenido/` and reports file and line numbers for errors.
- `npm test` runs all `test/*.test.js` files. The server test starts a real server on a random port and uses real Socket.IO sockets.
- Run one test file with `node --test test/deck.test.js`, `node --test test/juego.test.js`, `node --test test/servidor.test.js`, or `node --test test/estatico.test.js`.
- Run one named test with `node --test --test-name-pattern="nombre del test" test/archivo.test.js`.
- `npm run build:static` creates `dist-static/index.html`, embedded assets, and a self-contained practice presentation. It refuses to build if content has errors.
- There is no configured linter or formatter.

Useful operational commands:

```bash
npm run bots -- 60
npm run bots -- 60 --partida
npm run tunel
```

## Content conventions

Treat `CONTENIDO.md` as the authoring specification for Markdown slides and questions. The deck is configured by `contenido/deck.yml`; section files are listed explicitly in `secciones`.

- Section Markdown starts with YAML front matter (`seccion`, `presenta`, `minutos`) and uses `---` outside code fences to separate slides.
- A slide uses a layout comment when needed: `portada`, `seccion`, `texto`, `codigo`, `codigo-dividido`, `comparacion`, `imagen`, or `cierre`.
- Lines after `Notas:` are presenter-only and must not be included in the static build or player view.
- Questions use `:::pregunta` / `:::` blocks, one slide each. Exactly one option is correct except `puntos=sin`, and the block supports `tiempo=10..60` and `puntos=doble|sin`.
- AspectJ code uses the `aspectj` or `aj` fence language; Java uses `java`, and console output uses `salida`.
- Code and question text have enforced length limits in `server/deck.js`; run `npm run check` after changing content.

## Code conventions

- The codebase uses ES modules, `node:` imports, and existing Spanish identifiers and comments. Keep naming consistent with adjacent code rather than translating names to English.
- `server/index.js` handles HTTP routes, Socket.IO events, authentication, persistence, and role broadcasting; keep game rules in `server/juego.js`.
- `Juego.accion()` is the control-action entry point. Navigation is stateful: lobby, slide steps, question launch/answer/reveal, ranking, and podium.
- Browser views consume server-provided role-specific objects. Shared HTML rendering lives in `public/comun/escenas.js`; browser-specific behavior stays in the `public/pantalla`, `public/control`, or `public/jugar` entry files.
- Static export has a deliberately separate pipeline in `scripts/build-static.js`: strip module imports/exports, inline fonts and assets, remove presenter notes, and keep questions in practice mode.
- Tests use Node's built-in `node:test` and `node:assert/strict`, with fake clocks in `test/juego.test.js` for deterministic timer behavior. `test/servidor.test.js` covers a real end-to-end Socket.IO flow.
