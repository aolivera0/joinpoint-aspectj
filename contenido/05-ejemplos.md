---
seccion: Ejemplos
presenta: Integrante 5
minutos: 6
---

# Ejemplos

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

<!-- layout: codigo-dividido -->
## cflow: solo la llamada de afuera

- Si `transferir` llama a `retirar`, ¿se registra dos veces?
- `cflowbelow` descarta lo que ocurre dentro de otra llamada
- Queda solo la operación que pidió el usuario

```aspectj {1-3|5-7}
pointcut externa():
  call(* Cuenta.*(..))
  && !cflowbelow(call(* Cuenta.*(..)));

before(): externa() {
  System.out.println("Operación: " + thisJoinPoint);
}
```

---

:::pregunta tiempo=25 puntos=doble
¿Qué captura `cflow(call(* Banco.transferir(..)))`?

- [x] Todo lo que ocurre durante la llamada
- [ ] Solo la llamada a `transferir`
- [ ] Las clases del paquete `Banco`
- [ ] Las excepciones de `transferir`

> `cflow` incluye la propia llamada y todo lo que se ejecuta mientras está en curso; `cflowbelow` excluye la llamada.
:::

---

<!-- layout: cierre -->
## Para seguir aprendiendo

- *The AspectJ Programming Guide*, Eclipse Foundation
- Ramnivas Laddad, *AspectJ in Action*, Manning
- Tutorial completo en la página de paradigmas de programación del curso

Notas: Antes de esta diapositiva, el control muestra el podio.
