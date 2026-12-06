class Cuenta {
  void retirar(int m) { }
  void depositar(int m) { }
  void transferir(Cuenta otra, int m) { retirar(m); otra.depositar(m); }
}
public class Main {
  public static void main(String[] a) {
    Cuenta x = new Cuenta(), y = new Cuenta();
    x.transferir(y, 10);
    x.retirar(5);
  }
}
