package ejemplo2;

/**
 * Ejemplo 2: capturar los argumentos con args() y validarlos
 * ANTES de que el método original se ejecute.
 */
public aspect ValidacionAspect {

    // args(monto) captura el valor del argumento y lo expone al advice
    pointcut movimiento(double monto):
        execution(void CuentaBancaria.*(double)) && args(monto);

    before(double monto): movimiento(monto) {
        if (monto <= 0) {
            throw new IllegalArgumentException(
                "Monto inválido: " + monto + " (debe ser mayor que 0)");
        }
        System.out.println("[VALIDACIÓN] Monto válido: " + monto);
    }
}
