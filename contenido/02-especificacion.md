---
seccion: Breve especificación del lenguaje y particularidades
presenta: Integrante 2
minutos: 9
---

# Breve especificación del lenguaje y particularidades

---

## Las piezas de AspectJ

- **Join point:** un punto de la ejecución, como la llamada a un método
- **Pointcut:** una expresión que elige join points
- **Advice:** el código que corre en esos join points
- **Declaración inter-tipo:** agrega campos, métodos o interfaces a otras clases
- **Aspecto:** el módulo que reúne todo lo anterior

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

## Comodines

- `*` cualquier tipo o nombre: `* Cuenta.get*()`
- `..` cualquier lista de argumentos: `retirar(..)`
- `..` también cualquier subpaquete: `com.banco..*`
- `+` el tipo y sus subtipos: `Cuenta+`
- `&&`, `||` y `!` combinan pointcuts

---

## Cinco tipos de advice

- `before`: antes del join point
- `after returning`: si termina sin excepción
- `after throwing`: si lanza una excepción
- `after`: siempre, como un `finally`
- `around`: en lugar del join point, que se ejecuta con `proceed()`

---

:::pregunta tiempo=15
`after returning` se ejecuta aunque el método lance una excepción.

- [ ] Verdadero
- [x] Falso

> Para eso está `after throwing`, o `after` a secas, que se ejecuta siempre.
:::

---

<!-- layout: codigo-dividido -->
## Declaraciones inter-tipo

- Un aspecto puede agregar campos y métodos a otras clases
- `declare parents` cambia la jerarquía
- `Cuenta.java` no se toca

```aspectj {2|4|6-8}
public aspect Rastreo {
  declare parents: Cuenta implements Rastreable;

  private long Cuenta.modificado = 0;

  public long Cuenta.getModificado() {
    return modificado;
  }
}
```

---

## Tres momentos para tejer

- **En compilación:** `ajc` compila fuentes Java y aspectos juntos
- **Después de compilar:** `ajc -inpath` teje sobre `.class` o `.jar` existentes
- **Al cargar:** el agente `aspectjweaver.jar` teje cuando la JVM carga cada clase
- La configuración de la carga va en `META-INF/aop.xml`
