# Ejemplos básicos de AspectJ

Programas independientes para practicar pointcuts, advice y el contexto del join point. Los aspectos están escritos en archivos `.aj`; cada ejemplo se compila con `ajc` y su salida de consola está en `salida-esperada.txt`.

## Requisitos

- Java 17 o superior.
- `aspectjtools-1.9.27.jar`, guardado como `lib/aspectjtools.jar`, o la variable de entorno `ASPECTJ_JAR` apuntando al JAR.

Descarga: [AspectJ Tools 1.9.27 en Maven Central](https://repo1.maven.org/maven2/org/aspectj/aspectjtools/1.9.27/aspectjtools-1.9.27.jar).

## Ejecutar un ejemplo

En macOS o Linux, desde esta carpeta:

```bash
./ejecutar.sh ejemplo1
```

Los valores aceptados son `ejemplo1`, `ejemplo2` y `ejemplo3`.

En Windows (PowerShell), desde esta carpeta:

```powershell
java -cp lib\aspectjtools.jar org.aspectj.tools.ajc.Main -source 17 -target 17 -d out -cp lib\aspectjtools.jar (Get-ChildItem ejemplo1 -Include *.java,*.aj -Recurse).FullName
java -cp "out;lib\aspectjtools.jar" ejemplo1.Main
```

Cambie `ejemplo1` por la carpeta y paquete que quiera ejecutar. Cada ejemplo compila y se ejecuta por separado.

## Ejemplos

1. **Pointcut y advice** (`ejemplo1`): registra la entrada y salida de los métodos de una calculadora.
2. **Validación de argumentos** (`ejemplo2`): captura el monto con `args` y rechaza valores no positivos antes de ejecutar el método.
3. **Contexto del join point** (`ejemplo3`): inspecciona tipo, firma, argumentos, objeto target y ubicación con `thisJoinPoint`.
