package ejemplo2;

public class Main {
    public static void main(String[] args) {
        CuentaBancaria cuenta = new CuentaBancaria();

        cuenta.depositar(500);
        cuenta.retirar(120);

        // Este llamado debe ser rechazado por el aspecto
        try {
            cuenta.depositar(-50);
        } catch (IllegalArgumentException e) {
            System.out.println("Error capturado: " + e.getMessage());
        }
    }
}
