import java.lang.annotation.*;

@Retention(RetentionPolicy.RUNTIME) @interface Reintentar { int veces() default 3; }
@Retention(RetentionPolicy.RUNTIME) @interface Transaccional { }

class Pagos {
  int intentos = 0;
  @Reintentar(veces = 3) @Transaccional
  void cobrar(int monto) {
    if (++intentos < 3) throw new IllegalStateException("red caída");
    System.out.println("  cobrados " + monto);
  }
}
public class Main {
  public static void main(String[] a) { new Pagos().cobrar(80_000); }
}
