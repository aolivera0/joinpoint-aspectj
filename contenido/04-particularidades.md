---
seccion: Particularidades
presenta: Integrante 4
minutos: 6
---

# Particularidades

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

<!-- layout: codigo -->
## Reglas de arquitectura en compilación

```aspectj
declare error:
  call(* java.sql.DriverManager.getConnection(..))
  && !within(com.banco.datos..*)
  : "Solo la capa de datos abre conexiones";
```

Notas: Es un error del compilador, no de ejecución. Sirve para hacer cumplir reglas del equipo.

---

## Tres momentos para tejer

- **En compilación:** `ajc` compila fuentes Java y aspectos juntos
- **Después de compilar:** `ajc -inpath` teje sobre `.class` o `.jar` existentes
- **Al cargar:** el agente `aspectjweaver.jar` teje cuando la JVM carga cada clase
- La configuración de la carga va en `META-INF/aop.xml`

---

:::pregunta
¿Qué hace `declare parents`?

- [x] Añade una superclase o interfaz
- [ ] Crea una clase hija
- [ ] Define el orden de los aspectos
- [ ] Importa un paquete

> Cambia la jerarquía de un tipo sin editar su código: `Cuenta implements Rastreable`.
:::
