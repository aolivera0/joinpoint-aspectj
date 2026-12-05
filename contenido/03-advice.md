---
seccion: Advice
presenta: Integrante 3
minutos: 7
---

# Advice

---

## Cinco tipos de advice

- `before`: antes del join point
- `after returning`: si termina sin excepción
- `after throwing`: si lanza una excepción
- `after`: siempre, como un `finally`
- `around`: en lugar del join point, que se ejecuta con `proceed()`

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

## thisJoinPoint

- Disponible dentro de cualquier advice
- `getSignature()`: el método o campo afectado
- `getArgs()`: los argumentos reales
- `getTarget()` y `getThis()`: los objetos involucrados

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

:::pregunta tiempo=15
`after returning` se ejecuta aunque el método lance una excepción.

- [ ] Verdadero
- [x] Falso

> Para eso está `after throwing`, o `after` a secas, que se ejecuta siempre.
:::
