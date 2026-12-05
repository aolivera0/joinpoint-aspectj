---
seccion: Ejemplos básicos
presenta: Integrante 3
minutos: 6
---

# Ejemplos básicos

---

<!-- layout: comparacion -->
## Bitácora con y sin aspectos

### Java sin aspectos

```java
public void retirar(double monto) {
  System.out.println("-> retirar");
  validar(monto);
  saldo -= monto;
  System.out.println("<- retirar");
}
```

### Con AspectJ

```aspectj
public aspect Bitacora {
  before(): execution(public * Cuenta.*(..)) {
    System.out.println("-> " + thisJoinPoint);
  }
}
```

---

:::pregunta
Para agregar la bitácora con el aspecto, ¿cuántas clases hay que modificar?

- [x] Ninguna
- [ ] Solo `Cuenta`
- [ ] Todas las que tienen métodos públicos
- [ ] Una por paquete

> El aspecto se teje desde afuera: `Cuenta.java` y las demás clases no cambian.
:::

---

<!-- layout: codigo -->
## Validar argumentos con before y args

```aspectj {1-2|3-5}
before(double monto): execution(* Cuenta.retirar(double))
    && args(monto) {
  if (monto <= 0) {
    throw new IllegalArgumentException("Monto inválido");
  }
}
```

Notas: args(monto) liga el argumento real a la variable del advice.

---

## thisJoinPoint

- Disponible dentro de cualquier advice
- `getSignature()`: el método o campo afectado
- `getArgs()`: los argumentos reales
- `getTarget()` y `getThis()`: los objetos involucrados
