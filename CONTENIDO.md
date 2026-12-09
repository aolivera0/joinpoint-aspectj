# Cómo escribir el contenido

Cada integrante edita **un archivo** en `contenido/`. Los archivos que hay ahora son de ejemplo: reemplacen el texto, pero copien la forma.

| Archivo | Sección | Presenta |
|---|---|---|
| `01-primeros-pasos.md` | Primeros pasos (incluye la portada y el calentamiento) | Camilo Ferney Londoño Moreno |
| `02-especificacion.md` | Breve especificación del lenguaje y particularidades | Martin Moreno Jara |
| `03-ejemplos-basicos.md` | Ejemplos básicos | Juan Felipe Pastrana Ramírez |
| `04-ejemplos-intermedios.md` | Ejemplos intermedios | Juan David Ardila Diaz |
| `05-ejemplos-avanzados.md` | Ejemplos avanzados (incluye el cierre) | Angel Humberto Olivera Pinzón |

El orden de las secciones y los datos generales (título, integrantes, fecha) están en `contenido/deck.yml`.

## Antes de subir cambios

```bash
npm run check
```

Muestra cada problema con archivo y línea, por ejemplo:

```
contenido/02-especificacion.md:41  error  La opción «…» tiene 44 caracteres; el máximo es 40.
```

Un **error** hay que corregirlo: la diapositiva no se vería bien. Un **aviso** es una sugerencia.

## Estructura de un archivo

```markdown
---
seccion: Join points y pointcuts
presenta: Tu nombre
minutos: 7
---

# Join points y pointcuts

---

## Primera diapositiva de contenido

- Una idea por viñeta
- Máximo 6 viñetas

Notas: Esto solo lo ve quien presenta, en el control.
```

- La **cabecera** (entre los dos primeros `---`) es obligatoria. `minutos` es el tiempo de la sección **incluidas sus preguntas**; el control lo usa para el cronómetro.
- Cada línea `---` separa una diapositiva de la siguiente.
- El primer `#` o `##` de una diapositiva es su título.
- Una diapositiva que solo tiene un `#` se muestra como separador de sección, con el nombre de quien presenta.
- Todo lo que va después de una línea que empieza con `Notas:` lo ve solo quien presenta.

## Diseños de diapositiva

Se elige con un comentario en cualquier lugar de la diapositiva. Si no hay comentario, se usa `texto`.

```markdown
<!-- layout: codigo-dividido -->
```

| Layout | Para qué | Qué necesita |
|---|---|---|
| `portada` | Título del tutorial, integrantes y fecha (salen de `deck.yml`) | Un `#` y, si quieren, una frase |
| `seccion` | Separador entre secciones | Solo un `#` |
| `texto` | Título y viñetas | Hasta 6 viñetas |
| `codigo` | Un bloque de código a pantalla completa | Un bloque de código |
| `codigo-dividido` | Texto a la izquierda, código a la derecha | Viñetas y un bloque de código |
| `comparacion` | Dos columnas, por ejemplo Java frente a AspectJ | Dos subtítulos `###`, uno por columna |
| `imagen` | Un diagrama o una captura | `![descripción](img/archivo.png)`; la imagen va en `contenido/img/` |
| `cierre` | Referencias y enlaces finales | Título y viñetas |

Ejemplo de `comparacion`:

````markdown
<!-- layout: comparacion -->
## Bitácora con y sin aspectos

### Java sin aspectos

```java
System.out.println("-> retirar");
```

### Con AspectJ

```aspectj
before(): execution(* Cuenta.*(..)) { ... }
```
````

## Código

````markdown
```aspectj
public aspect Saludo {
  before(): execution(* Main.*(..)) {
    System.out.println("Hola");
  }
}
```
````

- Lenguajes: `aspectj` (o `aj`), `java` y `salida` (salida de consola, sin colores).
- Lo propio de AspectJ (`aspect`, `pointcut`, `before`, `around`, `proceed`, `execution`, `cflow`…) se pinta en ámbar automáticamente.
- Máximo **14 líneas** de **64 caracteres**. Si no cabe, divídanlo en dos diapositivas.

**Pasos.** Para explicar el código por partes, pongan entre llaves qué líneas se iluminan en cada paso, separados por `|`. Cada toque de «siguiente» avanza un paso; después del último, pasa a la diapositiva siguiente.

````markdown
```aspectj {1|2-3|4-6}
````

Aquí, primero se ilumina la línea 1, luego la 2 y la 3, y al final de la 4 a la 6. Se pueden listar líneas sueltas: `{2,5|7}`.

## Preguntas

Una pregunta es una diapositiva más: puede ir **en cualquier punto de la sección**, justo después de explicar lo que pregunta, y una sección puede tener las que quiera. Cuando quien presenta llega a ella, el control ofrece lanzarla; al terminar, la presentación sigue con la diapositiva siguiente.

Cada pregunta va sola en su diapositiva, entre `:::pregunta` y `:::`.

````markdown
:::pregunta tiempo=20
¿Qué designador captura la **ejecución** del cuerpo de un método?

```aspectj
pointcut p(): ______(* Cuenta.retirar(..));
```

- [ ] `call`
- [x] `execution`
- [ ] `within`
- [ ] `withincode`

> `call` actúa en el sitio de la llamada; `execution`, dentro del método llamado.
:::
````

- `- [x]` marca la opción correcta; las demás van con `- [ ]`. Exactamente una correcta.
- Entre **2 y 4 opciones**. Con dos opciones se muestra como verdadero o falso; escríbanlas como `Verdadero` y `Falso`.
- La línea que empieza con `>` es la **explicación**: se muestra al revelar la respuesta. Es el momento de enseñar, así que no la omitan.
- Se puede incluir **un** bloque de código de hasta 8 líneas.
- Atributos opcionales en la primera línea:
  - `tiempo=30`: segundos para responder, de 10 a 60. Si no se pone, son 20.
  - `puntos=doble`: vale el doble. Úsenlo solo en la última pregunta.
  - `puntos=sin`: no da puntos. Sirve para el calentamiento o para encuestas; puede no tener opción correcta.
  - `diseno=lateral`: en el proyector, el enunciado y el código van a la izquierda y las opciones en una columna a la derecha. Útil cuando la pregunta lleva código y las opciones no caben debajo.

| Límite | Máximo |
|---|---|
| Enunciado | 120 caracteres |
| Cada opción | 40 caracteres (es lo que cabe en el botón del celular) |
| Explicación | 160 caracteres |

### Consejos para buenas preguntas

- Pregunten algo que se acaba de explicar. La idea es fijar el concepto, no adivinar.
- Las opciones incorrectas deben ser errores que alguien de verdad cometería (`call` en vez de `execution`), no relleno.
- Una pregunta cuesta unos 50 segundos de la sesión. Con una o dos por sección es suficiente.
- Eviten «todas las anteriores» y «ninguna de las anteriores».
