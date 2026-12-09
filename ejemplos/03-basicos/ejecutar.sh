#!/bin/sh
# Compila con ajc y ejecuta uno de los ejemplos básicos.
set -e
cd "$(dirname "$0")"
EJEMPLO="${1%/}"
case "$EJEMPLO" in
  ejemplo1) MAIN="ejemplo1.Main" ;;
  ejemplo2) MAIN="ejemplo2.Main" ;;
  ejemplo3) MAIN="ejemplo3.Main" ;;
  *)
    echo "Uso: ./ejecutar.sh <ejemplo1|ejemplo2|ejemplo3>"
    exit 1
    ;;
esac
JAR="${ASPECTJ_JAR:-lib/aspectjtools.jar}"
if [ ! -f "$JAR" ]; then
  echo "Falta aspectjtools.jar. Descárguelo de Maven Central y guárdelo en lib/ o defina ASPECTJ_JAR:"
  echo "  https://repo1.maven.org/maven2/org/aspectj/aspectjtools/1.9.27/aspectjtools-1.9.27.jar"
  exit 1
fi
SALIDA="$(mktemp -d)"
trap 'rm -rf "$SALIDA"' EXIT
if ! REGISTRO=$(java -cp "$JAR" org.aspectj.tools.ajc.Main -source 17 -target 17 -d "$SALIDA" -cp "$JAR" "$EJEMPLO"/*.java "$EJEMPLO"/*.aj 2>&1); then
  echo "$REGISTRO"
  exit 1
fi
echo "$REGISTRO" | grep -v -e "aspectjrt.jar" -e "^[[:space:]]*$" -e "^1 warning$" >&2 || true
java -cp "$SALIDA:$JAR" "$MAIN"
