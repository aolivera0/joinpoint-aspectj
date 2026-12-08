---
seccion: Ejemplos intermedios
presenta: [Nombre del expositor]
minutos: 7
---

<!-- layout: portada -->

# Ejemplos intermedios
## AspectJ: control de ejecución y aplicaciones prácticas

---

<!-- layout: seccion -->

# 1. Around y proceed()

---

<!-- layout: texto -->

## ¿Qué hace `around`?

- Envuelve la ejecución de un Join Point.
- Permite ejecutar lógica antes y después.
- Puede modificar el resultado.
- Puede permitir o impedir la ejecución original.

**La operación original queda bajo el control del advice.**

Notas:

Explicar que, a diferencia de `before` o `after`, `around` puede controlar si la operación interceptada continúa. No se limita a ejecutar una acción adicional.

---

<!-- layout: codigo-dividido -->

## `proceed()`: continuar la operación

```aspectj
String around(String nombre):
    execution(String Servicio.saludar(String))
    && args(nombre) {

    if (nombre == null) {
        return "Hola, visitante";
    }

    return proceed(nombre);
}
```

Notas:

Explicar las dos posibilidades:
- Si el nombre es null, devolvemos un resultado alternativo y no ejecutamos el método original.
- Si tiene un valor, proceed(nombre) continúa con la operación original.

`proceed()` es una instrucción especial de AspectJ, no una llamada convencional a otro método.

---

<!-- layout: seccion -->

# 2. Aplicación: caché

---

<!-- layout: texto -->

## Evitar ejecuciones repetidas

Una caché almacena resultados para reutilizarlos.

1. Interceptar una consulta.
2. Buscar el resultado en caché.
3. Si existe, devolverlo.
4. Si no existe, ejecutar el método.
5. Almacenar el resultado.

**Objetivo:** evitar trabajo innecesario.

Notas:

Poner como ejemplo una consulta del precio de un producto. Si consultamos varias veces el mismo producto, no necesitamos repetir la operación si ya tenemos su resultado almacenado.

---

<!-- layout: codigo-dividido -->

## Caché con `around`

```aspectj
aspect CacheAspect {
    private Map<Integer, Double> cache = new HashMap<>();

    double around(int id):
        execution(double ProductoService.consultarPrecio(int))
        && args(id) {

        if (cache.containsKey(id))
            return cache.get(id);

        double precio = proceed(id);
        cache.put(id, precio);
        return precio;
    }
}
```

Notas:

Explicar:
- El pointcut identifica la ejecución de consultarPrecio.
- args(id) captura el identificador del producto.
- Si existe en caché, devolvemos el precio sin ejecutar el método original.
- Si no existe, proceed(id) ejecuta el método y almacenamos su resultado.

Para probarlo, realizar dos consultas con el mismo identificador. La primera ejecuta el método; la segunda devuelve el valor almacenado.

Este ejemplo es didáctico: una caché real también debe considerar concurrencia, expiración e invalidación de resultados.

---

<!-- layout: seccion -->

# 3. Aplicación: seguridad

---

<!-- layout: texto -->

## Controlar el acceso a operaciones

La autorización determina si un usuario puede ejecutar una operación.

- Identificar métodos sensibles.
- Comprobar los permisos.
- Permitir o bloquear la ejecución.

**La seguridad se separa de la lógica de negocio.**

Notas:

Por ejemplo, eliminar un producto puede ser una operación exclusiva de administradores. No queremos repetir la comprobación de permisos dentro de cada método de negocio.

---

<!-- layout: codigo-dividido -->

## Autorizar con `around`

```aspectj
aspect SeguridadAspect {
    void around():
        execution(void ProductoService.eliminarProducto(int)) {

        if (Sesion.esAdministrador()) {
            proceed();
        } else {
            throw new SecurityException("Acceso denegado");
        }
    }
}
```

Notas:

Explicar:
- El pointcut identifica la ejecución del método eliminarProducto.
- Si el usuario es administrador, proceed() permite ejecutar la operación.
- En caso contrario, se lanza una excepción y se bloquea la ejecución.

Sesion.esAdministrador() representa un mecanismo de autorización existente en la aplicación. No estamos implementando aquí todo el sistema de autenticación.

---

<!-- layout: seccion -->

# 4. Aplicación: anotaciones

---

<!-- layout: texto -->

## Seleccionar métodos mediante anotaciones

Las anotaciones agregan metadatos al código Java.

AspectJ puede utilizarlas para identificar Join Points.

**Ejemplo: `@Auditable`**

- Marca métodos que requieren auditoría.
- Evita depender de nombres específicos.
- Permite aplicar un mismo advice a varios métodos.

Notas:

Explicar que las anotaciones funcionan como marcas que podemos colocar directamente sobre los métodos. Después, un pointcut puede seleccionar los métodos que tengan esa marca.

---

<!-- layout: codigo-dividido -->

## Crear y utilizar una anotación

```java
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface Auditable {}
```

```java
@Auditable
public void actualizarPrecio(int id, double precio) {
    // Actualizar precio del producto
}
```

Notas:

Explicar que Retention define cuánto tiempo se conserva la anotación y Target indica dónde puede utilizarse. En este caso, solamente en métodos.

---

<!-- layout: codigo-dividido -->

## Detectar métodos anotados

```aspectj
aspect AuditoriaAspect {
    pointcut auditado():
        execution(* *(..)) && @annotation(Auditable);

    before(): auditado() {
        System.out.println(
            "Auditoría: " + thisJoinPoint.getSignature()
        );
    }
}
```

Notas:

Explicar:
- @annotation(Auditable) selecciona ejecuciones de métodos marcados con esa anotación.
- before() ejecuta la acción antes del método.
- thisJoinPoint.getSignature() permite obtener información sobre el método interceptado.

Destacar que aquí no necesitamos around: solamente queremos registrar la operación, por lo que before es suficiente.

---

<!-- layout: cierre -->

# Para recordar

- `around`: controla la ejecución.
- `proceed()`: continúa con la operación original.
- Caché: evita repetir consultas.
- Seguridad: permite o bloquea operaciones.
- Anotaciones: seleccionan métodos por metadatos.

**AspectJ permite modularizar comportamientos que atraviesan distintas partes de una aplicación.**

---

<!-- layout: texto -->

## Comprobemos lo aprendido

:::pregunta tiempo=20
¿Qué sucede si un advice `around` no ejecuta `proceed()`?

- [ ] El método original siempre se ejecuta.
- [x] La operación original puede omitirse.
- [ ] AspectJ genera un error automáticamente.

> `proceed()` permite continuar con la operación interceptada. Si no se invoca, el método original no se ejecuta por esa ruta.
:::

Notas:

Cerrar retomando la idea central: AspectJ permite separar comportamientos transversales de la lógica principal y aplicarlos de manera modular.