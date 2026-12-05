---
seccion: Apertura
presenta: Integrante 1
minutos: 3
---

<!-- layout: portada -->
# Tutorial AspectJ

Entra desde tu celular y responde las preguntas: hay premio para los tres primeros.

Notas: Dejar el lobby proyectado mientras la gente entra. Presentar al grupo.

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

:::pregunta tiempo=15 puntos=sin
Pregunta de calentamiento: ¿has programado en Java?

- [ ] Sí, bastante
- [ ] Un poco
- [ ] Nunca
- [ ] ¿Java no es un café?
:::
