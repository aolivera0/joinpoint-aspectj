package ejemplo2;

public class CuentaBancaria {

    private double saldo;

    public void depositar(double monto) {
        saldo += monto;
        System.out.println("Depósito realizado. Saldo: " + saldo);
    }

    public void retirar(double monto) {
        saldo -= monto;
        System.out.println("Retiro realizado. Saldo: " + saldo);
    }
}
