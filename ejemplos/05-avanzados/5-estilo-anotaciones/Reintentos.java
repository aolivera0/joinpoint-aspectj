import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.*;

@Aspect
public class Reintentos {
  @Around("execution(* *(..)) && @annotation(r)")
  public Object reintentar(ProceedingJoinPoint jp, Reintentar r) throws Throwable {
    for (int i = 1; ; i++) {
      try {
        return jp.proceed();
      } catch (RuntimeException e) {
        if (i == r.veces()) throw e;
        System.out.println("intento " + i + " falló: " + e.getMessage());
      }
    }
  }
}
