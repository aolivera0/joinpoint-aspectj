---
seccion: Ejemplos intermedios
presenta: Integrante 4
minutos: 7
---

# Ejemplos intermedios

---

<!-- layout: codigo -->
## around: medir cuánto tarda cada servicio

```aspectj {1|2-3|4-6}
Object around(): execution(* Servicio.*(..)) {
  long inicio = System.nanoTime();
  Object r = proceed();
  long ms = (System.nanoTime() - inicio) / 1_000_000;
  System.out.println(thisJoinPoint + ": " + ms + " ms");
  return r;
}
```

Notas: Paso 1, la firma. Paso 2, proceed ejecuta el método original. Paso 3, el resultado se devuelve sin cambios.

---

:::pregunta
En un advice `around`, ¿qué pasa si nunca se llama a `proceed()`?

- [x] El método original no se ejecuta
- [ ] Error de compilación
- [ ] El método se ejecuta dos veces
- [ ] AspectJ lo llama al final

> Sin `proceed()`, el advice reemplaza por completo al join point.
:::

---

<!-- layout: codigo -->
## Una caché sin tocar el repositorio

```aspectj {2|4-5|6-11}
public aspect Cache {
  private Map<Long, Cliente> datos = new HashMap<>();

  Cliente around(long id):
      execution(Cliente Repositorio.buscar(long)) && args(id) {
    Cliente c = datos.get(id);
    if (c == null) {
      c = proceed(id);
      datos.put(id, c);
    }
    return c;
  }
}
```

---

<!-- layout: codigo -->
## Reglas de arquitectura en compilación

```aspectj
declare error:
  call(* java.sql.DriverManager.getConnection(..))
  && !within(com.banco.datos..*)
  : "Solo la capa de datos abre conexiones";
```

Notas: Es un error del compilador, no de ejecución. Sirve para hacer cumplir reglas del equipo.
