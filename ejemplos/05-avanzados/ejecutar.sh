#!/bin/sh
# Compila con ajc y ejecuta uno de los ejemplos.
#   ./ejecutar.sh 1-auditoria-cflow
# Necesita Java 17 o superior (basta el JRE: ajc trae su propio compilador) y aspectjtools.jar:
# en lib/aspectjtools.jar o en la variable ASPECTJ_JAR.
set -e
cd "$(dirname "$0")"
EJEMPLO="${1%/}"
if [ -z "$EJEMPLO" ] || [ ! -d "$EJEMPLO" ]; then
  echo "Uso: ./ejecutar.sh <carpeta>. Ejemplos:"; ls -d */ | grep -v '^lib/' | sed 's|/$||; s|^|  |'
  exit 1
fi
JAR="${ASPECTJ_JAR:-lib/aspectjtools.jar}"
if [ ! -f "$JAR" ]; then
  echo "Falta aspectjtools.jar. Descárguenlo de Maven Central y guárdenlo en lib/:"
  echo "  https://repo1.maven.org/maven2/org/aspectj/aspectjtools/1.9.27/aspectjtools-1.9.27.jar"
  exit 1
fi
SALIDA="$(mktemp -d)"
trap 'rm -rf "$SALIDA"' EXIT
# aspectjtools.jar ya trae el runtime; el aviso «couldn't find aspectjrt.jar» se omite.
if ! REGISTRO=$(java -cp "$JAR" org.aspectj.tools.ajc.Main -source 17 -target 17 -d "$SALIDA" -cp "$JAR" "$EJEMPLO"/*.java $(ls "$EJEMPLO"/*.aj 2>/dev/null) 2>&1); then
  echo "$REGISTRO"; exit 1
fi
echo "$REGISTRO" | grep -v -e "aspectjrt.jar" -e "^[[:space:]]*$" -e "^1 warning$" >&2 || true
java -cp "$SALIDA:$JAR" Main
