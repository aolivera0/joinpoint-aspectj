# Hola Mundo con Maven y AspectJ

Ejemplo mínimo para compilar Java y AspectJ, integrar un saludo antes de `main` y ejecutar el programa.

## Requisitos

- JDK 17 o superior
- Maven 3.9 o superior

Comprueba que ambos estén disponibles:

```bash
java -version
mvn -version
```

En Windows, instala un JDK (por ejemplo, Temurin) y Maven desde sus sitios oficiales, y asegúrate de que sus carpetas `bin` estén en `PATH`. En Ubuntu o Debian instala el JDK con:

```bash
sudo apt update
sudo apt install openjdk-17-jdk
```

Instala Maven 3.9 o superior desde la [distribución oficial de Apache](https://maven.apache.org/download.cgi); los paquetes de algunas distribuciones son más antiguos que el requisito del plugin.

Desde esta carpeta, compila y ejecuta:

```bash
mvn clean compile
mvn exec:java
```

La primera ejecución necesita conexión a internet para descargar el plugin y las dependencias.

Salida del programa:

```text
Hola desde AspectJ
Hola mundo
```

`src/main/java/com/ejemplo/App.java` contiene el programa Java; `src/main/aspect/com/ejemplo/Saludo.aj` contiene el aspecto. El archivo `pom.xml` configura `aspectjrt`, el plugin que ejecuta `ajc` y la clase principal. La estructura y el paquete coinciden con el proyecto `hello-world` creado con `maven-archetype-quickstart`.
