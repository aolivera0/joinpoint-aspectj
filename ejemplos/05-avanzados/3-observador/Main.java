class Cuenta {
  private int saldo;
  int saldo() { return saldo; }
  void depositar(int m) { saldo += m; }
  void retirar(int m) { saldo -= m; }
}
public class Main {
  public static void main(String[] a) {
    Cuenta c = new Cuenta();
    c.alCambiar(() -> System.out.println("pantalla: saldo " + c.saldo()));
    c.alCambiar(() -> { if (c.saldo() < 0) System.out.println("alerta: sobregiro"); });
    c.depositar(100);
    c.retirar(150);
  }
}
