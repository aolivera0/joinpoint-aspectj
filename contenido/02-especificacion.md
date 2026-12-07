---
seccion: Especificaciones y particularidades de AspectJ
presenta: Martín
minutos: 9
---

# Especificaciones y particularidades de AspectJ

Notas: Buenos días, soy Martín. A continuación haremos un breve recorrido por las especificaciones y particularidades de AspectJ.

Antes de empezar, vale la pena recordar que AspectJ es una extensión de Java. Por eso, los elementos léxicos, la sintaxis base y la semántica se mantienen iguales; de hecho, cualquier programa Java válido es también un programa AspectJ válido. Esto representa una gran ventaja, sobre todo para quienes ya estamos familiarizados con Java, porque solo tenemos que aprender lo que el lenguaje añade.

---

## Recordemos: un filtro de correo

- **Join point:** cada correo que llega
- **Pointcut:** el filtro, por ejemplo «los correos de mi profesor»
- **Advice:** la acción, como moverlos a una carpeta
- Quien envía no sabe que el filtro existe
- Igual que la clase: **no sabe que hay un aspecto**

Notas: Para tener presente la idea general, pensemos en un sistema de correo. Cada correo que llega sería un join point, es decir, un punto por el que pasa la ejecución del programa. El pointcut sería el filtro, por ejemplo, "todos los correos que vienen de mi profesor". Y el advice sería la acción que aplicamos a los correos que pasan ese filtro, como moverlos a una carpeta o marcarlos como importantes. Además, quien envía el correo no sabe que existe ese filtro; del mismo modo, el código original no sabe que hay un aspecto observándolo.

(Máximo 20 segundos: es un recordatorio de la sección 1.)

---

<!-- layout: codigo -->
## La anatomía de un aspecto

```aspectj {1|3-4|6-12}
public aspect Registro {

  pointcut operaciones():
    execution(public * banco.Cuenta.*(..));

  before(): operaciones() {
    System.out.println("[LOG] Operación bancaria detectada");
    System.out.println("[LOG] "
      + thisJoinPoint.getSignature().toShortString()
      + " con argumentos "
      + java.util.Arrays.toString(thisJoinPoint.getArgs()));
  }
}
```

Notas: Paso 1 (línea 1) → paso 2 (pointcut) → paso 3 (advice).

Con esto en mente, pasemos a lo más fundamental: la anatomía de un aspecto. Fiel a la filosofía de Java, un aspecto se declara de forma muy parecida a una clase, solo que con la palabra clave `aspect` en lugar de `class`. Dentro de él encontramos dos partes principales. La primera es la declaración de pointcuts, que seleccionan un conjunto de join points. La segunda son los advice, es decir, la acción que el aspecto ejecuta cada vez que el programa llega a uno de esos join points.

---

<!-- layout: codigo-dividido -->
## El pointcut

- Puede ir **anónimo**, dentro del advice
- **Con nombre** se reutiliza y se lee mejor
- `()`: valores del join point para el advice
- Tras los `:` va el **designator**

```aspectj {6-7|1-4|1|2|3|4}
pointcut          // palabra clave
  operaciones     // nombre
  ()              // valores del join point
  : execution(public * banco.Cuenta.*(..));

// Anónimo: el filtro va dentro del advice
before(): execution(...) { ... }
```

Notas: Paso 1: el anónimo. Paso 2: el pointcut con nombre. Luego una parte por toque: `pointcut`, `operaciones`, `()`, designator.

Empecemos por el pointcut. Una aclaración importante es que también se puede escribir directamente en la declaración del advice; sin embargo, es una buena práctica, tanto por reutilización como por legibilidad, declararlo aparte y con un nombre.

Para ello, empezamos con la palabra clave `pointcut`, seguida del nombre que le asignamos y unos paréntesis. En estos paréntesis se declaran los valores que el pointcut toma del join point para pasárselos al advice, como los argumentos del método. En nuestro caso no necesitamos ninguno, así que quedan vacíos; veremos cómo usarlos en los ejemplos básicos. A continuación, después de los dos puntos, aparece un elemento llamado designator, en el que vamos a profundizar enseguida.

(Si preguntan por los paréntesis: `pointcut retiro(double monto): call(* banco.Cuenta.retirar(double)) && args(monto);`)

---

<!-- layout: imagen -->
## Designators: call frente a execution

![Main llama a c.retirar(30). call se engancha en la línea de Main que hace la llamada; execution, dentro de Cuenta.retirar, al entrar al método](img/call-execution.svg)

El designator dice **qué tipo** de join point se selecciona

Notas: Los designators le indican al pointcut qué tipo de join point debe seleccionar: la ejecución de un método, una llamada, el acceso a un campo, entre otros. Los dos más comunes e importantes son `execution` y `call`. Por un lado, `execution` selecciona la ejecución del cuerpo del método; es decir, el aspecto se engancha dentro del método llamado. Por otro lado, `call` selecciona la llamada al método, de modo que se engancha en el código que hace la llamada.

Tomemos un ejemplo concreto: desde `Main` llamamos al método `retirar` de la clase `Cuenta`. Con `call`, el aspecto actúa en `Main`, justo en la línea de la llamada; con `execution`, en cambio, actúa dentro de `Cuenta`, al entrar al método. En la práctica, la diferencia más importante no es el momento, que es casi el mismo, sino el lugar: con `call` podemos distinguir quién hace la llamada, mientras que `execution` captura el método sin importar desde dónde lo llamen.

---

## Otros designators

- `args(...)`: según los argumentos, y permite capturarlos
- `within(tipo)`: código dentro de ciertas clases o paquetes
- `get` / `set`: lectura / escritura de un campo
- `handler(Excepción)`: la entrada a un bloque `catch`
- `this` / `target`: el objeto actual / el que recibe la llamada

Notas: Por supuesto, existen muchos otros designators, que profundizaremos más adelante mediante ejemplos: `args`, para capturar los argumentos; `within`, para limitar la selección al código de ciertas clases o paquetes; `get` y `set`, para la lectura y la escritura de campos; y `handler`, `this` y `target`, entre otros.

(Pasar rápido: se ven con ejemplos en las secciones siguientes.)

---

<!-- layout: codigo-dividido -->
## El patrón: la forma de la firma

- Va dentro del designator
- Es, propiamente, **el filtro**
- Los modificadores son opcionales

```aspectj {1-7|2|3|4|5|6}
execution(
  public          // modificadores
  *               // tipo de retorno
  banco.Cuenta    // tipo que declara
  .*              // nombre del método
  (..)            // tipos de los parámetros
)
```

Notas: Es una lectura por partes del patrón, no código para copiar. Un toque por parte.

Ahora bien, dentro del designator, a modo de parámetro, va el patrón que describe qué join points se seleccionan. Esta es, propiamente, la parte del filtro.

Cuando se trata de métodos, el patrón sigue la forma de su firma. Primero van los modificadores, como `public`, `private` o `static`, que además son opcionales. Luego viene el tipo de retorno, como `int`, `String` o `boolean`. Después, el tipo que declara el método, que puede incluir la ruta completa del paquete, seguido de un punto y del nombre del método. Por último, entre paréntesis, los tipos de los parámetros que recibe.

---

<!-- layout: codigo-dividido -->
## Wildcards

- `*`: cualquier secuencia de caracteres, **sin** el punto
- `..`: en paquetes, también los subpaquetes; en parámetros, cero o más
- `+`: el tipo y todos sus subtipos

```aspectj {1-2|3-4|5-6|7-8|9-10}
// Cualquier método de Cuenta
execution(* banco.Cuenta.*(..))
// set… públicos y void, con un solo argumento
execution(public void set*(*))
// Cualquier método de banco y sus subpaquetes
execution(* banco..*.*(..))
// Métodos cuyo primer parámetro es int
execution(* *(int, ..))
// Métodos de Cuenta y de sus subclases
execution(* banco.Cuenta+.*(..))
```

Notas: Cabe subrayar, sin embargo, que lo que hace verdaderamente versátil a AspectJ son los wildcards o comodines, que permiten seleccionar de una sola vez muchos métodos con características en común. Son tres. El primero es el asterisco, que representa cualquier secuencia de caracteres sin incluir el punto; por ejemplo, `get*` selecciona todos los métodos cuyo nombre empieza por *get*. El segundo es el doble punto: en los paquetes significa "este paquete y todos sus subpaquetes", mientras que en los parámetros, donde más se usa, significa "cero o más argumentos de cualquier tipo". Finalmente, el signo más incluye el tipo indicado y todos sus subtipos, es decir, sus subclases o las clases que implementan la interfaz.

Veamos algunos ejemplos. (Un toque por ejemplo; si vas largo, lee 3 o 4 y sigue.)

`Cuenta+` incluye también los métodos nuevos de las subclases, como `CuentaAhorros.setTasa`.

---

<!-- layout: codigo -->
## Leído completo

```aspectj
pointcut operaciones():
  execution(public * banco.Cuenta.*(..));
```

> La ejecución de **cualquier método público** de `Cuenta`, con cualquier tipo de retorno, cualquier nombre y cualquier lista de parámetros.

Notas: Y así llegamos al final de nuestro pointcut. En resumen, `operaciones` selecciona la ejecución de cualquier método público de la clase `Cuenta`, sin importar su tipo de retorno, su nombre ni sus parámetros. Ahora bien, muchas veces un solo designator no es suficiente.

---

<!-- layout: codigo-dividido -->
## Operadores: `&&`, `||` y `!`

- `&&`: se cumplen ambas
- `||`: se cumple cualquiera
- `!`: niega una condición
- Un join point es de **un solo tipo**

```aspectj {1-3|5-7|9-10|12-13}
// Todos los de Cuenta menos los getters
execution(* banco.Cuenta.*(..))
  && !execution(* banco.Cuenta.get*(..))

// Llamadas a depositar o a retirar
call(* banco.Cuenta.depositar(..))
  || call(* banco.Cuenta.retirar(..))

// Llamadas a Cuenta hechas desde app
call(* banco.Cuenta.*(..)) && within(app..*)

// Nada: no es llamada y ejecución a la vez
call(* *(..)) && execution(* *(..))
```

Notas: Por eso, su versatilidad también reside en que podemos combinar varios designators mediante operadores booleanos, igual que en Java: `&&` para exigir que se cumplan ambas condiciones, `||` para aceptar cualquiera de las dos y `!` para negar una condición. Por ejemplo, en la primera fila seleccionamos todos los métodos de `Cuenta` excepto los getters; en la tercera, solo las llamadas que se hacen desde el paquete `app`.

(Opcional, último paso:) Eso sí, hay que tener cuidado: un join point es de un solo tipo, así que combinar `call` y `execution` con `&&` no selecciona nada.

---

:::pregunta tiempo=30
¿Qué métodos selecciona el pointcut `consultas`?

```aspectj
pointcut consultas(): execution(public * banco..*.get*(..));

// a) public double banco.Cuenta.getSaldo()
// b) private String banco.Cuenta.getTitular()
// c) public String banco.reportes.Reporte.getResumen(int)
// d) public void banco.Cuenta.depositar(double)
// e) public int app.Main.getVersion()
```

- [ ] Solo a
- [x] a y c
- [ ] a, b y c
- [ ] a, c y e

> b es privado, d no empieza por get y e está en `app`. c sí entra: `banco..` incluye el subpaquete `banco.reportes`.

Notas: Ahora pasemos a la primera pregunta. Aquí tenemos un pointcut y cinco métodos: ¿cuáles selecciona? (Esperar respuestas.)

La respuesta es a y c. El método b queda fuera porque es privado; el d, porque su nombre no empieza por *get*; y el e, porque está en otro paquete. Fíjense en que el c sí entra, aunque está en `banco.reportes`, gracias al doble punto.

Pregunta de reserva (si sobra tiempo): ¿qué selecciona `call(* *(..)) && execution(* *(..))`? → Nada, porque un join point es de un solo tipo.
:::

---

<!-- layout: codigo-dividido -->
## El advice

- **No se invoca:** se ejecuta solo al llegar a un join point seleccionado
- Su estructura recuerda a la de un método

```aspectj {1-6|1|2|3|4-6}
before                 // tipo de advice
  ()                   // valores del join point
  : operaciones()      // pointcut asociado
{                      // cuerpo
  System.out.println("[LOG] ...");
}
```

Notas: La segunda parte del aspecto son los advice. Como mencioné antes, se trata de la acción concreta que realiza el aspecto. Es importante aclarar que un advice no se invoca de forma explícita, sino que se ejecuta automáticamente cada vez que el programa alcanza un join point seleccionado por su pointcut. Su estructura recuerda a la de un método: primero el tipo de advice, luego los parámetros entre paréntesis, después de los dos puntos el pointcut al que se asocia y, por último, el cuerpo entre llaves.

---

<!-- layout: imagen -->
## Cinco tipos de advice

![Línea de tiempo de un join point: before a la entrada; after returning si termina normalmente; after throwing si lanza una excepción; after en ambos casos; around envuelve todo y llama a proceed()](img/tipos-advice.svg)

El tipo de advice dice **en qué momento** se dispara la acción

Notas: El tipo de advice indica en qué momento se dispara la acción, y tenemos cinco. `before` se ejecuta antes del join point. `after`, por su parte, tiene tres variantes: `after returning` se activa cuando el join point termina normalmente y, además, puede filtrar por el tipo del valor retornado y capturarlo; `after throwing`, en cambio, solo se activa si el join point termina lanzando una excepción, y también puede filtrar por su tipo; y `after`, sin más, se ejecuta al final en cualquier caso, de forma similar a un `finally`. Por último está `around`, que envuelve al join point por completo y nos permite controlar el flujo: decidir si el código original se ejecuta o no, e incluso cambiar sus argumentos o su resultado. Lo veremos en detalle en los ejemplos intermedios.

---

<!-- layout: comparacion -->
## El aspecto en acción

`before(): operaciones()` · `Cuenta` no tiene **ni una línea** de registro

### Main.java

```java
Cuenta c = new Cuenta();
c.depositar(100);
c.retirar(30);
System.out.println(
    "Saldo: " + c.getSaldo());
```

### Salida

```salida
[LOG] Operación bancaria detectada
[LOG] Cuenta.depositar(..) con argumentos [100.0]
[LOG] Operación bancaria detectada
[LOG] Cuenta.retirar(..) con argumentos [30.0]
[LOG] Operación bancaria detectada
[LOG] Cuenta.getSaldo() con argumentos []
Saldo: 70.0
```

Notas: Volviendo a nuestro ejemplo, tenemos un advice de tipo `before` asociado al pointcut `operaciones`. Esto quiere decir que, antes de ejecutar cualquier método público de `Cuenta`, el aspecto imprime dos líneas de registro. Si ejecutamos este `Main`, que deposita, retira y consulta el saldo, obtenemos esta salida.

Fíjense en algo importante: la clase `Cuenta` no tiene ni una sola línea de registro. Todo el logging vive en el aspecto, y es el compilador de AspectJ el que lo entreteje con el código original.

---

:::pregunta tiempo=25
La cuenta tiene saldo 70 y se llama `c.retirar(500)`, que lanza una excepción. ¿Qué letras se imprimen?

```aspectj
public aspect Pregunta {
  pointcut retiro(): execution(* banco.Cuenta.retirar(..));
  before():          retiro() { System.out.println("A"); }
  after() returning: retiro() { System.out.println("B"); }
  after() throwing:  retiro() { System.out.println("C"); }
  after():           retiro() { System.out.println("D"); }
}
```

- [ ] A, B y D
- [x] A, C y D
- [ ] A y C
- [ ] A, B, C y D

> Termina con excepción: corren `before`, `after throwing` y `after`, que corre siempre. `after returning`, no.

Notas: Vamos con la segunda pregunta. Este aspecto tiene los cuatro tipos de `before` y `after` sobre el método `retirar`, cada uno imprimiendo una letra. Si la cuenta tiene 70 y retiramos 500, ¿qué letras se imprimen? (Esperar respuestas.)

La respuesta es A, C y D: el `before` siempre se ejecuta; como `retirar` lanza una excepción, se activa el `after throwing`; y el `after` se ejecuta en cualquier caso. El único que no aparece es el `after returning`.

(Opcional:) Y si retiramos solo 30, se imprimirían A, B y D.
:::

---

<!-- layout: codigo-dividido -->
## `thisJoinPoint`: el contexto del join point

- `getSignature()`: la firma → `Cuenta.retirar(..)`
- `getArgs()`: los argumentos, como `Object[]` → `[30.0]`
- `getThis()`: el objeto que se está ejecutando → la instancia de `Cuenta`

```aspectj {1-6|3|5}
before(): operaciones() {
  System.out.println("[LOG] "
    + thisJoinPoint.getSignature().toShortString()
    + " con argumentos "
    + java.util.Arrays.toString(thisJoinPoint.getArgs()));
}
```

Notas: Para finalizar, quiero mencionar cómo obtiene el advice la información del join point que lo activó, algo muy útil y habitual en el logging. Para ello, AspectJ pone a nuestra disposición, dentro de cualquier advice, el objeto `thisJoinPoint`. A través de él accedemos al contexto de la ejecución: `getSignature` devuelve la firma del join point, como el nombre del método y su clase; `getArgs`, los argumentos como un arreglo de objetos; y `getThis`, el objeto que se está ejecutando en ese momento. Así es como nuestro aspecto imprime "Cuenta.retirar con argumentos 30". En los ejemplos veremos más formas de aprovechar este contexto.

Con esto terminamos el recorrido por las especificaciones y particularidades de AspectJ. Los dejo con [nombre], que nos presentará los ejemplos básicos.
