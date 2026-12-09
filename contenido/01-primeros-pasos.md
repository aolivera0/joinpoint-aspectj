---
seccion: Primeros pasos
presenta: Integrante 1
minutos: 7
---

<!-- layout: portada -->
# Tutorial AspectJ

Entra desde tu celular y responde las preguntas: hay premio para los tres primeros.

Notas: Dejar el lobby proyectado mientras la gente entra. Presentar al grupo.

---

:::pregunta tiempo=15 puntos=sin
Pregunta de calentamiento: ¿has programado en Java?

- [ ] Sí, bastante
- [ ] Un poco
- [ ] Nunca
- [ ] ¿Java no es un café?
:::

---

# Primeros pasos

---

<!-- layout: codigo-dividido -->
## La misma tarea aparece en varias partes

- A veces, varias partes del programa hacen la misma tarea
- Por ejemplo: anotar lo que hacen o revisar permisos
- Si esa tarea cambia, hay que cambiar cada copia

```java
class Pedidos {
  void crear() {
    registrar("Se creó un pedido");
    // crear el pedido
  }
}
class Pagos {
  void cobrar() {
    registrar("Se registró un pago");
    // registrar el pago
  }
}
```

Notas: Repaso breve: tanto al crear un pedido como al registrar un pago, el programa anota lo que hizo. Esa tarea no es parte del pedido ni del pago, pero hace falta en ambos lugares. A este tipo de tarea, que aparece en varias partes del programa, se le llama preocupación transversal. Si copiamos el mismo código en cada lugar, un cambio nos obliga a buscar y corregir todas las copias. Preguntar: «¿Qué otra tarea creen que aparece en muchas partes de un programa?».

---

<!-- layout: codigo-dividido -->
## ¿Y si usamos una clase?

- Una bitácora es el diario del programa: guarda qué pasó
- La clase `Bitacora` reúne el código que escribe ese diario
- Cada operación todavía debe llamarla
- Si falta una llamada, esa acción no queda anotada

```java
class Bitacora {
  static void anotar(String accion) {
    System.out.println(accion);
  }
}

class Pedidos {
  void crear() { Bitacora.anotar("crear pedido"); }
}

class Pagos {
  void cobrar() { Bitacora.anotar("cobrar pago"); }
}
```

Notas: Una bitácora es como un diario: guarda qué hizo el programa. La clase `Bitacora` reúne en un solo lugar el código para anotar esas acciones. Pero cada operación todavía tiene que llamarla; si alguien olvida hacerlo, esa acción no queda anotada. Un aspecto busca encargarse de esas llamadas en los lugares indicados.

---

<!-- layout: imagen -->
## Un aspecto se puede añadir en varios lugares

![Varias clases conectadas por el aspecto Bitácora, que añade el registro en los lugares elegidos](img/tejido.svg)

Notas: Las líneas verticales representan clases distintas y la línea horizontal representa el aspecto `Bitacora`. El aspecto puede añadir el registro en los lugares elegidos, sin que cada clase tenga que llamarlo por su cuenta.

---

<!-- layout: codigo-dividido -->
## AspectJ agrega el registro antes de cada método

- `aspect RegistrarEnBitacora` define la regla
- `execution(...)` elige los métodos que nos interesan
- `before()` indica cuándo ejecutar la acción
- `Bitacora.anotar(...)` guarda el registro

```aspectj {1|2|3-4|5-7}
public aspect RegistrarEnBitacora {
  before():
    execution(void Pedidos.crear()) ||
    execution(void Pagos.cobrar()) {
    Bitacora.anotar("Empieza una operación");
  }
}
```

Notas:

1. **`public aspect RegistrarEnBitacora`**: `public` deja visible esta definición. `aspect` declara un aspecto nuevo y `RegistrarEnBitacora` es su nombre. Aquí escribimos la regla una sola vez, fuera de `Pedidos` y `Pagos`.
2. **`before()`**: indica que la acción del aspecto debe ocurrir justo antes de que empiece un método seleccionado. No es una llamada escrita dentro de `crear` o `cobrar`; AspectJ la activa cuando esos métodos se ejecutan.
3. **`execution(...)`**: señala qué ejecuciones nos interesan. La primera expresión elige `Pedidos.crear()` y la segunda `Pagos.cobrar()`. `void` indica que ambos métodos no devuelven un valor; `||` significa «o». Así, una sola regla cubre los dos métodos.
4. **El cuerpo entre llaves**: llama a `Bitacora.anotar(...)`, el método de la clase auxiliar que vimos antes. Así se guarda el mensaje en la bitácora antes de cada método elegido, sin añadir la llamada en `Pedidos` ni en `Pagos`.

---

:::pregunta
¿Qué ventaja aporta el aspecto frente a llamar a `Bitacora` en cada método?

- [x] Quita esa llamada de cada método
- [ ] Evita repetir la lógica del negocio
- [ ] Hace que los métodos corran más rápido
- [ ] Guarda los datos sin una base de datos

> Cada método ya no necesita llamar a `Bitacora`; el aspecto aplica el registro en los métodos elegidos.
:::

---

<!-- layout: imagen -->
## AspectJ añade aspectos al lenguaje Java

Además de clases Java, AspectJ permite escribir aspectos que seleccionan métodos y ejecutan una acción antes o después de ellos.

![Dos clases Java con los métodos crear y cobrar, conectadas al aspecto RegistrarEnBitacora, que selecciona ambos métodos y llama a Bitacora antes de que empiecen](img/aspectj-lenguaje.svg)

Notas: En Java escribimos clases como `Pedidos` y `Pagos`, con métodos que hacen el trabajo del programa. AspectJ permite escribir aparte un aspecto, aquí `RegistrarEnBitacora.aj`. El aspecto selecciona los métodos `crear` y `cobrar` y ejecuta `Bitacora.anotar` antes de que empiecen. Así, la regla está en un solo lugar y no tenemos que modificar esos métodos para añadir la llamada.

---

<!-- layout: imagen -->
## `ajc` prepara el programa para una JVM normal

![Flujo de compilación de Java con javac y de Java más AspectJ con ajc, que compila, integra la acción del aspecto y genera archivos class para una JVM normal](img/aspectj-compilacion.svg)

Notas: Con Java normal, `javac` convierte los archivos `.java` en archivos `.class`, y la JVM ejecuta esos archivos. Cuando añadimos AspectJ, `ajc` compila los archivos Java y AspectJ. Durante el *weaving*, conecta la acción del aspecto con los métodos seleccionados y genera los `.class` resultantes. La JVM sigue siendo una JVM normal; si el programa usa AspectJ, también necesita la biblioteca `aspectjrt` al ejecutarse.

---

<!-- layout: comparacion -->
## Prepara el proyecto Hola Mundo

### Instala Java y Maven

- Windows: instala [Temurin 17+](https://adoptium.net/temurin/releases/) y [Maven 3.9+](https://maven.apache.org/download.cgi); agrega sus carpetas `bin` al `PATH`
- Ubuntu/Debian: `sudo apt install openjdk-17-jdk`; instala Maven 3.9+ desde Apache

### Comprueba las herramientas

- Comprueba las instalaciones con `java -version` y `mvn -version`

### Crea un proyecto básico

- Elige la plantilla `maven-archetype-quickstart`, versión 1.5
- Cuando Maven pida el grupo y el paquete, escribe `com.ejemplo`
- Cuando pida el nombre del proyecto, escribe `hello-world`

```salida
mvn archetype:generate
cd hello-world
```

Notas: Maven 3.9 o superior es necesario para la versión del plugin usada en el ejemplo. En el asistente, elige `maven-archetype-quickstart` versión 1.5, y escribe `com.ejemplo` como `groupId`, `hello-world` como `artifactId` y `com.ejemplo` como paquete. Maven crea la estructura, el `pom.xml` y una clase `App`; luego entra en la carpeta con `cd hello-world`. En la siguiente diapositiva añadiremos al POM la configuración de AspectJ. El ejemplo completo ya configurado está en `ejemplos/primer-aspecto-maven/`.

---

<!-- layout: codigo-dividido -->
## Maven prepara AspectJ para compilar

- `aspectjrt` aporta la biblioteca que se usa al ejecutar
- `aspectj-maven-plugin` compila Java y AspectJ con `ajc`
- El plugin integra las acciones del aspecto en los métodos elegidos
- El proyecto completo está en `ejemplos/primer-aspecto-maven/`

```xml {1-5|6-10}
<dependency>
  <groupId>org.aspectj</groupId>
  <artifactId>aspectjrt</artifactId>
  <version>1.9.27</version>
</dependency>
<plugin>
  <groupId>org.codehaus.mojo</groupId>
  <artifactId>aspectj-maven-plugin</artifactId>
  <version>1.17.1</version>
</plugin>
```

Notas:

1. **`aspectjrt`** es la biblioteca que el programa puede necesitar cuando se ejecuta. Maven la agrega al proyecto.
2. **`aspectj-maven-plugin`** le indica a Maven que use el compilador `ajc` para compilar Java y AspectJ e integrar el aspecto en los métodos seleccionados.
El bloque muestra las dos piezas principales, no todo el POM. El archivo completo también fija Java 17, el directorio donde está el aspecto y la clase que ejecutaremos. Está en `ejemplos/primer-aspecto-maven/pom.xml`.

---

<!-- layout: comparacion -->
## Ejemplo Hola Mundo

### Java (`App.java`)

```java
package com.ejemplo;

public class App {
  public static void main(String[] args) {
    System.out.println("Hola mundo");
  }
}
```

### AspectJ (`Saludo.aj`)

```aspectj
package com.ejemplo;

public aspect Saludo {
  before():
    execution(void com.ejemplo.App.main(..)) {
    System.out.println("Hola desde AspectJ");
  }
}
```

### Resultado

```salida
mvn exec:java
Hola desde AspectJ
Hola mundo
```

Notas: Ejecuta `mvn exec:java` desde `hello-world`, después de configurar el POM como se muestra en el ejemplo completo. `App.main` imprime «Hola mundo». El aspecto selecciona la ejecución de ese método y, con `before()`, imprime «Hola desde AspectJ» justo antes. Por eso el saludo del aspecto aparece primero, aunque `App.java` no lo llama. Maven descarga el plugin y las bibliotecas la primera vez; luego los conserva en su caché.
