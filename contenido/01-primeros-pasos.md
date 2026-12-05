---
seccion: Primeros pasos
presenta: Integrante 1
minutos: 6
---

# Primeros pasos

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

---

:::pregunta
¿Qué programa teje los aspectos dentro del código Java?

- [ ] `javac`
- [x] `ajc`
- [ ] `javap`
- [ ] `jar`

> `ajc` compila Java y AspectJ y teje los aspectos en el bytecode resultante.
:::
