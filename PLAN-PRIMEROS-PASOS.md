# Plan de contenido: Primeros pasos

**Duración objetivo: 7 minutos.** Los tiempos son una primera guía, no un límite para recortar ahora. Cuando estén listas todas las diapositivas, ensayar la sección completa y ajustar si se pasa del tiempo.

## Secuencia

| Orden | Tema | Estado | Tiempo |
|---:|---|---|---:|
| 1 | Portada y pregunta de calentamiento | Hecho | 0:30 |
| 2 | Presentar la sección | Hecho | 0:05 |
| 3 | El problema: tareas que se repiten en varias partes | Hecho | 0:30 |
| 4 | La clase `Bitacora`: reúne el registro, pero cada método debe llamarla | Hecho | 0:40 |
| 5 | La idea de un aspecto: aplicar el registro en varios lugares | Hecho | 0:25 |
| 6 | Ejemplo AspectJ, explicado por partes | Hecho | 1:10 |
| 7 | Pregunta: qué ventaja aporta el aspecto frente a llamar a `Bitacora` | Hecho | 0:30 |
| 8 | Qué es AspectJ: una extensión de Java para definir aspectos | Hecho | 0:25 |
| 9 | `javac` frente a `ajc`, *weaving* y JVM normal | Hecho | 0:50 |
| 10 | Preparación del taller: crear `hello-world`, POM y ejecución | Hecho | 0:50 |
| 11 | Transición: pointcut elige dónde; advice define qué y cuándo | Hecho | 0:20 |
| 12 | Vocabulario: join point, pointcut, advice, aspect y weaving | Pendiente | 0:40 |
| 13 | Tipos de join point: métodos, constructores, campos y excepciones | Pendiente | 0:25 |
|  | **Total provisional** |  | **7:20** |

## Tema trabajado: qué es AspectJ

Después de mostrar el problema, la clase auxiliar y la regla AspectJ, el tema se desarrolla en dos diapositivas:

### Diapositiva 1: AspectJ añade aspectos al lenguaje Java

Explicar que AspectJ permite escribir aspectos además de clases Java. El diagrama conecta el aspecto `RegistrarEnBitacora` con `Pedidos.crear()` y `Pagos.cobrar()`, y muestra que llama a la bitácora antes de esos métodos.

### Diapositiva 2: `ajc` prepara el programa para la JVM

Comparar los dos recorridos: `.java -> javac -> .class -> JVM` y `.java + .aj -> ajc -> .class -> JVM`. Explicar que `ajc` compila Java y AspectJ; durante el *weaving* conecta la acción con los métodos seleccionados. El resultado corre en una JVM normal y usa `aspectjrt` en ejecución.

## Después

- El proyecto reproducible está en `ejemplos/primer-aspecto-maven/`: incluye el `pom.xml` completo, `App.java`, el aspecto `Saludo.aj` y los comandos `mvn clean compile` y `mvn exec:java`.
- El ejemplo se compiló y ejecutó con Maven 3.9.12 y produjo la salida indicada en su README.
- Definir cada término del vocabulario en una frase breve.
- Cerrar con una tabla pequeña de los tipos de join point solicitados.

Al final, ensayar con cronómetro. Si la sección supera los 7 minutos, decidir entonces qué resumir o mover al tutorial escrito.
