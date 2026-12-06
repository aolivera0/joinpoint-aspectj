class Repositorio { void guardar(String dato) { } }
class Servicio {
  Repositorio repo = new Repositorio();
  void transferir(int monto) { repo.guardar("transferencia de " + monto); }
}
class Controlador {
  Servicio servicio = new Servicio();
  void atender(String usuario, int monto) { servicio.transferir(monto); }
}
public class Main {
  public static void main(String[] a) {
    new Controlador().atender("ana", 50_000);
    new Servicio().transferir(10);   // fuera de una petición: no se audita
  }
}
