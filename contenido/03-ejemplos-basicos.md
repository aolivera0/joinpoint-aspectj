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

### Con AspectJ (`.aj`)

```aspectj
public aspect Bitacora {
  before(): execution(public * Cuenta.*(..)) {
    System.out.println("-> " + thisJoinPoint);
  }
}
```

---

:::pregunta tiempo=20
Para agregar la bitácora con el aspecto, ¿cuántas clases hay que modificar?

- [x] `Ninguna`
- [ ] `Solo Cuenta`
- [ ] `Todas las que tienen métodos públicos`
- [ ] `Una por paquete`

> El aspecto se teje desde afuera: `Cuenta.java` y las demás clases no cambian.
:::
---

<!-- layout: codigo -->
## Ejemplo 1: pointcut + advice

```aspectj {1|3-5|7-9}
pointcut operaciones(): execution(* Calculadora.*(..));

before(): operaciones() {
  System.out.println("[LOG] >> Entrando a una operación de la calculadora");
}

after(): operaciones() {
  System.out.println("[LOG] << Saliendo de la operación");
}
```

El pointcut dice **dónde** (todos los métodos de `Calculadora`). Cada advice dice **qué** hacer en ese punto. `Calculadora` no se toca.

---

<!-- layout: codigo -->
## Ejemplo 1: ¿qué se imprime?

```java
Calculadora calc = new Calculadora();
System.out.println("Resultado de sumar: " + calc.sumar(3, 4));
```

---

:::pregunta tiempo=20
Al ejecutar `calc.sumar(3, 4)` con el aspecto activo, ¿en qué orden aparecen las líneas?

- [ ] `Resultado de sumar → [LOG] >> → [LOG] <<`
- [x] `[LOG] >> → [LOG] << → Resultado de sumar`
- [ ] `[LOG] >> → Resultado de sumar → [LOG] <<`
- [ ] `[LOG] << → [LOG] >> → Resultado de sumar`

> El `before` corre antes del método y el `after` al terminar. El `println` del resultado se ejecuta después, cuando `sumar` ya devolvió el valor.
:::
---

<!-- layout: codigo -->
## Ejemplo 1: salida

```text
[LOG] >> Entrando a una operación de la calculadora
[LOG] << Saliendo de la operación
Resultado de sumar: 7

[LOG] >> Entrando a una operación de la calculadora
[LOG] << Saliendo de la operación
Resultado de multiplicar: 30
```

Dos llamadas, dos pares de mensajes: el aspecto se activó en cada método sin que `Calculadora` cambiara.

---

<!-- layout: codigo -->
## Ejemplo 2: validar argumentos con before y args

```aspectj {1-2|3-6|7}
before(double monto): execution(void CuentaBancaria.*(double))
    && args(monto) {
  if (monto <= 0) {
    throw new IllegalArgumentException("Monto inválido: " + monto);
  }
  System.out.println("[VALIDACIÓN] Monto válido: " + monto);
}
```

Este fragmento pertenece a un archivo `.aj`. `args(monto)` liga el argumento real a la variable del advice.

---

:::pregunta tiempo=20
En el aspecto anterior, ¿qué hace `args(monto)`?

- [ ] `Declara un nuevo campo llamado monto en la clase`
- [ ] `Filtra los métodos cuyo nombre contiene "monto"`
- [x] `Captura el valor del argumento y lo expone como variable al advice`
- [ ] `Cambia el valor del argumento antes de ejecutar el método`

> `args` hace dos cosas: filtra por la firma (un `double`) y liga el valor real a `monto`, que el advice puede usar.
:::
---

:::pregunta tiempo=20
Se ejecuta `cuenta.depositar(-50)`. ¿Qué pasa?

- [ ] `Se deposita -50 y el saldo baja`
- [ ] `Se imprime "Depósito realizado" y luego se lanza la excepción`
- [x] `Se lanza IllegalArgumentException y el método depositar nunca llega a ejecutarse`
- [ ] `AspectJ corrige el monto a 0 y continúa`

> El `before` corre primero. Al lanzar la excepción, el método original no se ejecuta y el saldo no cambia.
:::
---

<!-- layout: codigo -->
## Ejemplo 2: salida

```text
[VALIDACIÓN] Monto válido: 500.0
Depósito realizado. Saldo: 500.0
[VALIDACIÓN] Monto válido: 120.0
Retiro realizado. Saldo: 380.0
Error capturado: Monto inválido: -50.0 (debe ser mayor que 0)
```

Con -50 no aparece "Depósito realizado": el aspecto bloqueó la llamada antes de entrar al método.

---

## thisJoinPoint

- Disponible dentro de cualquier advice
- `getKind()`: el tipo de join point (por ejemplo `method-execution`)
- `getSignature()`: el método o campo afectado
- `getArgs()`: los argumentos reales
- `getTarget()` y `getThis()`: los objetos involucrados
- `getSourceLocation()`: archivo y línea del código

---

<!-- layout: codigo -->
## Ejemplo 3: leer el contexto

```aspectj {1|3-5|6-8}
pointcut metodosServicio(): execution(* Servicio.*(..));

before(): metodosServicio() {
  System.out.println("Tipo (kind)  : " + thisJoinPoint.getKind());
  System.out.println("Firma        : " + thisJoinPoint.getSignature());
  System.out.println("Argumentos   : " + Arrays.toString(thisJoinPoint.getArgs()));
  System.out.println("Objeto target: " + thisJoinPoint.getTarget().getClass().getSimpleName());
  System.out.println("Ubicación    : " + thisJoinPoint.getSourceLocation());
}
```

---

<!-- layout: codigo -->
## Ejemplo 3: salida

```text
---- Contexto del join point ----
Tipo (kind)  : method-execution
Firma        : String ejemplo3.Servicio.saludar(String)
Nombre método: saludar
Argumentos   : [Ana]
Objeto target: Servicio
Ubicación    : Servicio.java:5
Hola, Ana
```

Mismo advice, información distinta en cada llamada: así se escribe un solo aspecto genérico para muchos métodos.

---

:::pregunta tiempo=20
Para la llamada `servicio.sumar(10, 20)`, ¿qué devuelve `thisJoinPoint.getArgs()`?

- [ ] `30`
- [ ] `["sumar"]`
- [x] `Un arreglo con los argumentos reales: [10, 20]`
- [ ] `Nada, getArgs solo funciona con call`

> `getArgs()` devuelve los valores con los que se invocó el método, no el resultado.
:::
---

:::pregunta tiempo=20
¿Qué devuelve `getKind()` dentro de un advice sobre `execution(...)`?

- [ ] `"before"`
- [ ] `"call"`
- [x] `"method-execution"`
- [ ] `"pointcut"`

> `getKind()` indica el tipo de join point capturado, no el tipo de advice. Para `execution` sobre un método es `method-execution`.
:::
---

## Resumen

- Pointcut = **dónde**, advice = **qué**
- `args` captura y valida argumentos sin tocar la clase
- `thisJoinPoint` da el contexto de cada llamada
- Siguiente: `around`, caching, anotaciones y seguridad