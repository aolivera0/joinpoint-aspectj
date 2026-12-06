public aspect Reintentos {
  Object around(Reintentar r): execution(* *(..)) && @annotation(r) {
    for (int i = 1; ; i++) {
      try {
        return proceed(r);
      } catch (RuntimeException e) {
        if (i == r.veces()) throw e;
        System.out.println("intento " + i + " falló: " + e.getMessage());
      }
    }
  }
}
