# Ejemplos avanzados de AspectJ

Código completo de la sección «Ejemplos avanzados» del tutorial. Cada carpeta es un programa que se compila con `ajc` y se ejecuta; la salida que aparece aquí es la real (AspectJ 1.9.27, Java 21).

## Cómo ejecutarlos

1. Java 17 o superior. Basta con el JRE: `ajc` trae su propio compilador.
2. Descargar [`aspectjtools-1.9.27.jar`](https://repo1.maven.org/maven2/org/aspectj/aspectjtools/1.9.27/aspectjtools-1.9.27.jar) de Maven Central y guardarlo como `lib/aspectjtools.jar`.
3. Ejecutar:

```bash
./ejecutar.sh 1-auditoria-cflow
```

En Windows (PowerShell), desde esta carpeta:

```powershell
java -cp lib\aspectjtools.jar org.aspectj.tools.ajc.Main -source 17 -target 17 -d out -cp lib\aspectjtools.jar (Get-ChildItem 1-auditoria-cflow -Include *.java,*.aj -Recurse).FullName
java -cp "out;lib\aspectjtools.jar" Main
```

Cada carpeta tiene un `salida-esperada.txt` para comparar.

---

## 1. Pasar el usuario sin cambiar firmas (`cflow`)

**Carpeta:** `1-auditoria-cflow`

Una petición entra por `Controlador.atender(usuario, monto)`, pasa por `Servicio.transferir(monto)` y termina en `Repositorio.guardar(dato)`. Queremos auditar quién guardó qué, pero ni `Servicio` ni `Repositorio` reciben al usuario, y agregar ese parámetro en toda la cadena ensuciaría todas las firmas.

```aspectj
public aspect Auditoria {
  pointcut peticion(String usuario):
    execution(* Controlador.atender(String, ..)) && args(usuario, ..);

  before(String usuario, String dato):
      call(* Repositorio.guardar(String)) && args(dato)
      && cflow(peticion(usuario)) {
    System.out.println(usuario + " guardó: " + dato);
  }
}
```

`cflow(peticion(usuario))` es verdadero mientras haya una petición en curso más arriba en la pila de llamadas, y además **expone** el valor que esa petición capturó. El usuario viaja por el aspecto, no por los métodos. Es el patrón *wormhole* que describe Ramnivas Laddad en *AspectJ in Action*.

```
ana guardó: transferencia de 50000
```

`Main` también llama a `transferir` sin pasar por una petición: esa llamada no se audita.

**Para probar:** cambien `cflow` por `cflowbelow` y observen que sigue funcionando (aquí `guardar` nunca es la propia petición). Luego quiten `&& cflow(...)`: el compilador responde `formal unbound in pointcut`, porque `usuario` ya no recibe valor de ningún lado.

## 2. Reintentos con una anotación y el orden entre aspectos

**Carpeta:** `2-reintentos-y-orden`

El servicio solo declara lo que quiere:

```java
@Reintentar(veces = 3) @Transaccional
void cobrar(int monto) { ... }
```

El aspecto `Reintentos` captura cualquier método con `@Reintentar` y trae la anotación al advice con `@annotation(r)`. Como `proceed` es una llamada normal, puede ir dentro de un ciclo: el método original se ejecuta otra vez en cada intento.

```aspectj
public aspect Reintentos {
  Object around(Reintentar r): execution(* *(..)) && @annotation(r) {
    for (int i = 1; ; i++) {
      try {
        return proceed(r);
      } catch (RuntimeException e) {
        if (i == r.veces()) throw e;
        System.out.println("intento " + i + " falló: " + e.getMessage());
      }
    }
  }
}
```

`Transaccion` envuelve los métodos `@Transaccional`: abre, confirma si todo sale bien y revierte si hay una excepción. Los dos aspectos actúan sobre el mismo método, así que **el orden importa**. `Orden.aj` lo fija:

```aspectj
declare precedence: Reintentos, Transaccion;
```

El primero de la lista tiene más precedencia y queda por fuera. `cobrar` falla dos veces y funciona a la tercera:

| `Reintentos, Transaccion` (correcto) | `Transaccion, Reintentos` |
|---|---|
| abre transacción · revierte · intento 1 falló | abre transacción |
| abre transacción · revierte · intento 2 falló | intento 1 falló · intento 2 falló |
| abre transacción · cobrados 80000 · confirma | cobrados 80000 · confirma |

Con `Reintentos` por fuera, cada intento tiene su propia transacción y lo que dejó a medias un intento fallido se deshace. Al revés, una sola transacción envuelve los tres intentos. La documentación de Spring hace la misma advertencia para sus reintentos: el aspecto de reintento debe tener más precedencia que el de transacciones.

**Para probar:** inviertan el orden en `Orden.aj` y comparen con la tabla. Quiten `Orden.aj`: sin precedencia declarada, AspectJ no garantiza ningún orden entre aspectos distintos.

## 3. Un patrón de diseño como aspecto reutilizable

**Carpeta:** `3-observador`

Hannemann y Kiczales (OOPSLA 2002) implementaron los 23 patrones del GoF en Java y en AspectJ: 17 quedaron más modulares como aspectos. El Observador es el ejemplo clásico. El patrón se escribe **una vez**, en un aspecto abstracto:

```aspectj
public abstract aspect Observador {
  public interface Sujeto { }
  private List<Runnable> Sujeto.oyentes = new ArrayList<>();
  public void Sujeto.alCambiar(Runnable r) { oyentes.add(r); }

  protected abstract pointcut cambio(Sujeto s);

  after(Sujeto s) returning: cambio(s) {
    s.oyentes.forEach(Runnable::run);
  }
}
```

- Las declaraciones inter-tipo agregan la lista de oyentes y el método `alCambiar` a cualquier `Sujeto`.
- El pointcut `cambio` es abstracto: cada uso dice qué es un cambio.

Usarlo con `Cuenta` son cinco líneas, y `Cuenta` no sabe nada del patrón:

```aspectj
public aspect SaldoObservado extends Observador {
  declare parents: Cuenta implements Sujeto;

  protected pointcut cambio(Sujeto s):
    execution(void Cuenta.*(int)) && this(s);
}
```

```
pantalla: saldo 100
pantalla: saldo -50
alerta: sobregiro
```

**Para probar:** creen otra clase (por ejemplo `Prestamo`) y otro subaspecto que la observe, sin tocar `Observador`.

## 4. Solo la llamada de afuera (`cflowbelow`)

**Carpeta:** `4-cflowbelow`

`transferir` llama por dentro a `retirar` y `depositar`. Para registrar solo lo que pidió el usuario, se descartan las llamadas que ocurren dentro de otra llamada a `Cuenta`:

```aspectj
pointcut externa():
  call(* Cuenta.*(..)) && !cflowbelow(call(* Cuenta.*(..)));
```

```
Operación: call(void Cuenta.transferir(Cuenta, int))
Operación: call(void Cuenta.retirar(int))
```

`cflow(p)` incluye el propio join point de `p`; `cflowbelow(p)` solo lo que ocurre debajo de él. Con `cflow`, la condición `!cflow(...)` se excluiría a sí misma y no se registraría nada.

## 5. El mismo aspecto con anotaciones (`@AspectJ`)

**Carpeta:** `5-estilo-anotaciones`

AspectJ también acepta aspectos escritos como clases Java normales con anotaciones. Es el estilo que usa Spring AOP, y compila con `javac` (el tejido lo hace `ajc` o el agente de carga).

```java
@Aspect
public class Reintentos {
  @Around("execution(* *(..)) && @annotation(r)")
  public Object reintentar(ProceedingJoinPoint jp, Reintentar r) throws Throwable {
    for (int i = 1; ; i++) {
      try {
        return jp.proceed();
      } catch (RuntimeException e) {
        if (i == r.veces()) throw e;
        System.out.println("intento " + i + " falló: " + e.getMessage());
      }
    }
  }
}
```

Las diferencias: el pointcut va en un texto que el compilador de Java no revisa, `proceed` se llama sobre un `ProceedingJoinPoint`, el orden se fija con `@DeclarePrecedence` y las declaraciones inter-tipo se reducen a `@DeclareParents` y `@DeclareMixin`.

---

## Más allá de estos ejemplos

Estos dos temas aparecen en el tutorial pero no tienen un programa en esta carpeta.

**Tejer al cargar las clases.** En lugar de compilar con `ajc`, se compila con `javac` y el agente `aspectjweaver.jar` teje cada clase cuando la JVM la carga. Qué aspectos y qué paquetes se indican en `META-INF/aop.xml`:

```xml
<aspectj>
  <aspects>
    <aspect name="banco.Bitacora"/>
  </aspects>
  <weaver options="-verbose">
    <include within="banco..*"/>
  </weaver>
</aspectj>
```

```bash
java -javaagent:aspectjweaver.jar -cp app.jar banco.Main
```

**Instancias de aspecto.** Por defecto un aspecto tiene una sola instancia. Con `perthis(p)` o `pertarget(p)` hay una instancia por objeto, útil para guardar estado propio de cada objeto sin declaraciones inter-tipo. Con `percflow(p)` hay una por cada flujo de control de `p`, por ejemplo una por petición.

## Referencias

- [*The AspectJ Programming Guide*](https://eclipse.dev/aspectj/doc/latest/progguide/index.html) y [*AspectJ 5 Developer's Notebook*](https://eclipse.dev/aspectj/doc/latest/adk15notebook/index.html), Eclipse Foundation.
- Ramnivas Laddad, *AspectJ in Action*, 2.ª ed., Manning, 2009.
- Jan Hannemann y Gregor Kiczales, [*Design Pattern Implementation in Java and AspectJ*](https://www.cs.ubc.ca/labs/spl/papers/2002/oopsla02-patterns.pdf), OOPSLA 2002.
- Spring Framework, [*An AOP Example*](https://docs.spring.io/spring-framework/reference/core/aop/ataspectj/example.html) (reintentos y orden frente a las transacciones).
