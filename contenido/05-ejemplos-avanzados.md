---
seccion: Ejemplos avanzados
presenta: Integrante 5
minutos: 7
---

# Ejemplos avanzados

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

:::pregunta tiempo=25
¿Qué captura `cflow(call(* Banco.transferir(..)))`?

- [x] Todo lo que ocurre durante la llamada
- [ ] Solo la llamada a `transferir`
- [ ] Las clases del paquete `Banco`
- [ ] Las excepciones de `transferir`

> `cflow` incluye la propia llamada y todo lo que se ejecuta mientras está en curso; `cflowbelow` excluye la llamada.
:::

---

<!-- layout: codigo-dividido -->
## Orden entre aspectos

- Varios aspectos pueden actuar en el mismo join point
- `declare precedence` fija quién va primero
- Si `Seguridad` rechaza, los demás no llegan a ejecutarse

```aspectj
public aspect Orden {
  declare precedence:
    Seguridad, Transaccion, Bitacora;
}
```

---

<!-- layout: codigo-dividido -->
## Tejer al cargar las clases

- No hace falta recompilar la aplicación
- El agente teje cada clase cuando la JVM la carga
- `aop.xml` dice qué aspectos y qué paquetes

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

Notas: Se ejecuta con java -javaagent:aspectjweaver.jar -cp app.jar Main

---

:::pregunta tiempo=25 puntos=doble
Con `declare precedence: A, B;`, ¿qué advice `before` corre primero?

- [x] El de `A`
- [ ] El de `B`
- [ ] El del aspecto compilado primero
- [ ] Depende del orden alfabético

> El primer aspecto de la lista tiene más precedencia: su `before` corre antes y su `after`, después.
:::

---

<!-- layout: cierre -->
## Para seguir aprendiendo

- *The AspectJ Programming Guide*, Eclipse Foundation
- Ramnivas Laddad, *AspectJ in Action*, Manning
- Tutorial completo en la página de paradigmas de programación del curso

Notas: Antes de esta diapositiva, el control muestra el podio.
