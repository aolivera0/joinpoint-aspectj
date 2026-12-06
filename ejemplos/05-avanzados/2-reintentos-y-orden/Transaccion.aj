public aspect Transaccion {
  Object around(): execution(@Transaccional * *(..)) {
    System.out.println("abre transacción");
    try { Object r = proceed(); System.out.println("confirma"); return r; }
    catch (RuntimeException e) { System.out.println("revierte"); throw e; }
  }
}
