---
seccion: Join points y pointcuts
presenta: Integrante 2
minutos: 7
---

# Join points y pointcuts

---

## Join points

- Puntos bien definidos de la ejecución de un programa
- Llamar o ejecutar un método o un constructor
- Leer o escribir un campo
- Manejar una excepción
- Un **pointcut** es una expresión que elige join points

---

<!-- layout: codigo-dividido -->
## call frente a execution

- `call` se teje donde se llama al método
- `execution` se teje dentro del método
- Con `call`, `this` es quien llama

```aspectj {2-3|5-7}
public aspect Auditoria {
  pointcut retiro(Cuenta c):
    execution(* Cuenta.retirar(..)) && this(c);

  before(Cuenta c): retiro(c) {
    System.out.println("Retiro en " + c.getId());
  }
}
```

Notas: Un pointcut es como un breakpoint que, en vez de detener, ejecuta código.

---

## Comodines

- `*` cualquier tipo o nombre: `* Cuenta.get*()`
- `..` cualquier lista de argumentos: `retirar(..)`
- `..` también cualquier subpaquete: `com.banco..*`
- `+` el tipo y sus subtipos: `Cuenta+`
- `&&`, `||` y `!` combinan pointcuts

---

:::pregunta tiempo=20
¿Qué designador captura la **ejecución** del cuerpo de un método?

```aspectj
pointcut p(): ______(* Cuenta.retirar(..));
```

- [ ] `call`
- [x] `execution`
- [ ] `within`
- [ ] `withincode`

> `call` actúa en el sitio de la llamada; `execution`, dentro del método llamado.
:::

---

:::pregunta tiempo=25
¿Qué métodos elige `execution(* Cuenta+.get*(..))`?

- [ ] Solo `get()` de la clase `Cuenta`
- [x] Los `get…` de `Cuenta` y sus subclases
- [ ] Todos los métodos de `Cuenta`
- [ ] Los `get…` de cualquier clase

> `+` incluye los subtipos y `get*` cualquier nombre que empiece por «get».
:::
