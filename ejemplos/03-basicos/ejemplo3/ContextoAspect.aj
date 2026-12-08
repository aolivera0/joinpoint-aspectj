package ejemplo3;

import java.util.Arrays;

/**
 * Ejemplo 3: acceder al contexto del join point con thisJoinPoint.
 * thisJoinPoint está disponible automáticamente dentro de cualquier advice.
 */
public aspect ContextoAspect {

    pointcut metodosServicio(): execution(* Servicio.*(..));

    before(): metodosServicio() {
        System.out.println("---- Contexto del join point ----");
        System.out.println("Tipo (kind)  : " + thisJoinPoint.getKind());
        System.out.println("Firma        : " + thisJoinPoint.getSignature());
        System.out.println("Nombre método: " + thisJoinPoint.getSignature().getName());
        System.out.println("Argumentos   : " + Arrays.toString(thisJoinPoint.getArgs()));
        System.out.println("Objeto target: " + thisJoinPoint.getTarget().getClass().getSimpleName());
        System.out.println("Ubicación    : " + thisJoinPoint.getSourceLocation());
    }
}
