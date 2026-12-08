package ejemplo1;

public class Main {
    public static void main(String[] args) {
        Calculadora calc = new Calculadora();

        System.out.println("Resultado de sumar: " + calc.sumar(3, 4));
        System.out.println();
        System.out.println("Resultado de multiplicar: " + calc.multiplicar(5, 6));
    }
}
