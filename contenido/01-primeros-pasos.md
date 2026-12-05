---
seccion: Primeros pasos
presenta: Integrante 1
minutos: 7
---

<!-- layout: portada -->
# Tutorial AspectJ

Entra desde tu celular y responde las preguntas: hay premio para los tres primeros.

Notas: Dejar el lobby proyectado mientras la gente entra. Presentar al grupo.

---

:::pregunta tiempo=15 puntos=sin
Pregunta de calentamiento: ¿has programado en Java?

- [ ] Sí, bastante
- [ ] Un poco
- [ ] Nunca
- [ ] ¿Java no es un café?
:::

---

# Primeros pasos

---

## El problema: código que se repite en todas partes

- El registro de actividad (*logging*) aparece en cada método
- La seguridad se revisa en cada servicio
- Las transacciones envuelven cada operación con la base de datos
- Si cambia la regla, hay que tocar decenas de clases

Notas: Preguntar al público cuántas veces han copiado un System.out.println para depurar.

---

<!-- layout: imagen -->
## Un aspecto cruza todos los módulos

![Las clases son hilos verticales; el aspecto Bitácora es un hilo horizontal que las cruza](img/tejido.svg)

Notas: Cada cruce es un join point: un punto del programa donde el aspecto puede actuar.

---

:::pregunta
¿Qué problema resuelve la programación orientada a aspectos?

- [x] Código repetido en muchas clases
- [ ] La falta de herencia múltiple
- [ ] La lentitud de la JVM
- [ ] El manejo manual de memoria

> Un aspecto agrupa en un solo módulo lo que de otro modo se repite en muchas clases: bitácora, seguridad, transacciones.
:::

---

## Qué es AspectJ

- Una extensión de Java para la programación orientada a aspectos
- Nació en Xerox PARC; hoy la mantiene la Eclipse Foundation
- Todo programa Java válido es un programa AspectJ válido
- Agrega aspectos: módulos para los *concerns* transversales

---

## Instalación

- **Compilador:** `ajc`, incluido en la distribución de AspectJ
- **Maven:** `aspectj-maven-plugin` y la dependencia `aspectjrt`
- **IDE:** IntelliJ IDEA o Eclipse con AJDT
- Los aspectos se escriben en archivos `.aj` o `.java`

---

<!-- layout: codigo-dividido -->
## El primer aspecto

- `before()` corre antes del join point
- `execution(* Main.*(..))` es cualquier método de `Main`
- `ajc` compila y teje en un solo paso

```aspectj {1|2|3}
public aspect Saludo {
  before(): execution(* Main.*(..)) {
    System.out.println("Hola desde un aspecto");
  }
}
```

Notas: Mostrar que Main.java no tiene ninguna referencia al aspecto.

---

<!-- layout: codigo -->
## Compilar y ejecutar

```salida
$ ajc -source 17 Main.java Saludo.aj
$ java -cp .:aspectjrt.jar Main
Hola desde un aspecto
Hola mundo
```
