package ejemplo3;

public class Main {
    public static void main(String[] args) {
        Servicio servicio = new Servicio();

        System.out.println(servicio.saludar("Ana"));
        System.out.println();
        System.out.println("Resultado: " + servicio.sumar(10, 20));
    }
}
