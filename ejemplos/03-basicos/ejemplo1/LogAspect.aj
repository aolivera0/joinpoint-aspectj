package ejemplo1;

/**
 * Ejemplo 1: la relación más simple entre pointcut y advice.
 *  - El pointcut dice DÓNDE (todos los métodos de Calculadora).
 *  - El advice dice QUÉ se hace en ese punto.
 */
public aspect LogAspect {

    // Pointcut con nombre: la ejecución de cualquier método de Calculadora
    pointcut operaciones(): execution(* Calculadora.*(..));

    // Advice: se ejecuta antes de cada join point capturado por el pointcut
    before(): operaciones() {
        System.out.println("[LOG] >> Entrando a una operación de la calculadora");
    }

    // Advice: se ejecuta después, sin importar cómo terminó el método
    after(): operaciones() {
        System.out.println("[LOG] << Saliendo de la operación");
    }
}
