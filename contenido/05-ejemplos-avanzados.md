---
seccion: Ejemplos avanzados
presenta: Angel Humberto Olivera Pinzón
minutos: 9
---

# Ejemplos avanzados

Notas: Hilo de la sección: aspectos que entienden el contexto y que se combinan entre sí. Todo el código está probado con AspectJ 1.9.27 en ejemplos/05-avanzados.

---

<!-- layout: codigo-dividido -->
## Pasar el usuario sin cambiar firmas

- La petición llega a `Controlador.atender(usuario, …)`
- Baja por `Servicio` hasta `Repositorio.guardar(dato)`
- Ninguno de los dos recibe al usuario
- `cflow` lo toma arriba y lo entrega abajo

```aspectj {2-4|6-8|9}
public aspect Auditoria {
  pointcut peticion(String usuario):
    execution(* Controlador.atender(String, ..))
    && args(usuario, ..);

  before(String usuario, String dato):
      call(* Repositorio.guardar(String)) && args(dato)
      && cflow(peticion(usuario)) {
    System.out.println(usuario + " guardó: " + dato);
  }
}
```

Notas: Paso 1: el pointcut captura la petición y se queda con el usuario. Paso 2: el advice actúa al guardar, pero solo dentro del flujo de una petición, y cflow le pasa el usuario de arriba. Paso 3: la salida real es «ana guardó: transferencia de 50000». Si alguien llama a guardar fuera de una petición, no se audita. Esto se conoce como el patrón wormhole (Laddad): un túnel entre dos capas sin tocar las del medio.

---

:::pregunta tiempo=25
En la auditoría, ¿cómo llega `usuario` hasta `guardar` sin cambiar ninguna firma?

- [x] `cflow` le pasa el argumento de `atender`
- [ ] Se agrega un parámetro a `guardar`
- [ ] Con una variable global
- [ ] AspectJ lo deduce por el nombre

> `cflow(peticion(usuario))` expone lo que capturó la petición en curso: el valor viaja por el aspecto, no por los métodos.
:::

---

<!-- layout: codigo-dividido -->
## Reintentos con una anotación

- El servicio solo se marca:
  `@Reintentar(veces = 3) void cobrar(…)`
- `@annotation(r)` trae la anotación al advice
- `proceed` dentro de un ciclo: el método vuelve a correr
- Así funciona `@Retryable` de Spring

```aspectj {2-3|4-6|7-9}
public aspect Reintentos {
  Object around(Reintentar r):
      execution(* *(..)) && @annotation(r) {
    for (int i = 1; ; i++) {
      try {
        return proceed(r);
      } catch (RuntimeException e) {
        if (i == r.veces()) throw e;
      }
    }
  }
}
```

Notas: Paso 1: cualquier método marcado con @Reintentar, y r trae los datos de la anotación. Paso 2: proceed ejecuta el método original; si sale bien, se devuelve el resultado. Paso 3: si falla, se intenta otra vez hasta agotar r.veces(). Pregunta para el público: ¿y si cobrar también es @Transaccional? Eso es la siguiente diapositiva.

---

<!-- layout: comparacion -->
## El orden importa: `declare precedence`

### Reintentos, Transaccion

```salida
abre transacción
revierte
intento 1 falló: red caída
abre transacción
revierte
intento 2 falló: red caída
abre transacción
  cobrados 80000
confirma
```

### Transaccion, Reintentos

```salida
abre transacción
intento 1 falló: red caída
intento 2 falló: red caída
  cobrados 80000
confirma
```

Notas: Es la misma ejecución con los dos órdenes posibles; el cobro falla dos veces y funciona a la tercera. A la izquierda, Reintentos queda por fuera: cada intento abre su propia transacción y la deshace si falla. Es lo correcto. A la derecha, una sola transacción envuelve los tres intentos: lo que dejó a medias el intento fallido sigue dentro. El primero de la lista tiene más precedencia: queda por fuera. Spring advierte lo mismo en su documentación de reintentos.

---

:::pregunta tiempo=25 puntos=doble
Con `declare precedence: Transaccion, Reintentos;` el cobro falla dos veces y luego sale. ¿Cuántas transacciones se abren?

- [x] Una
- [ ] Dos
- [ ] Tres
- [ ] Ninguna

> `Transaccion` queda por fuera y envuelve los tres intentos. Con `Reintentos` primero, cada intento abre la suya.
:::

---

<!-- layout: comparacion -->
## Un patrón de diseño como aspecto reutilizable

### El patrón, una sola vez

```aspectj
public abstract aspect Observador {
  public interface Sujeto { }
  private List<Runnable> Sujeto.oyentes =
      new ArrayList<>();
  public void Sujeto.alCambiar(Runnable r) {
    oyentes.add(r);
  }
  protected abstract pointcut cambio(Sujeto s);

  after(Sujeto s) returning: cambio(s) {
    s.oyentes.forEach(Runnable::run);
  }
}
```

### Usarlo con Cuenta

```aspectj
public aspect SaldoObservado extends Observador {
  declare parents: Cuenta implements Sujeto;

  protected pointcut cambio(Sujeto s):
    execution(void Cuenta.*(int)) && this(s);
}
```

```java
cuenta.alCambiar(() -> pantalla.mostrar(cuenta));
cuenta.alCambiar(() -> alertarSiSobregiro(cuenta));
```

Notas: Diapositiva opcional: si vas tarde, en el control usa «Ir a una diapositiva» y salta al cierre. Izquierda: el patrón Observador escrito una vez, con una lista de oyentes que se agrega a cualquier Sujeto. Derecha: para usarlo solo se dice quién es el sujeto y qué cuenta como cambio. Cuenta no sabe nada del patrón. Viene de Hannemann y Kiczales (OOPSLA 2002): 17 de los 23 patrones del GoF quedan más modulares como aspectos. Salida real: «pantalla: saldo 100», «pantalla: saldo -50», «alerta: sobregiro».

---

<!-- layout: cierre -->
## Para seguir aprendiendo

- *The AspectJ Programming Guide* y *AspectJ 5 Developer's Notebook*, Eclipse Foundation
- Ramnivas Laddad, *AspectJ in Action*, 2.ª ed., Manning
- Hannemann y Kiczales, *Design Pattern Implementation in Java and AspectJ*, OOPSLA 2002
- El tutorial completo, con todos los ejemplos para ejecutar, en la página de paradigmas de programación del curso

Notas: Al pasar de esta diapositiva, el control muestra el podio: anunciar a los tres primeros y entregar los premios. En el tutorial web quedan además cflowbelow, el estilo con anotaciones @Aspect, el tejido al cargar las clases y perthis/percflow.
