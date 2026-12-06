public aspect Auditoria {
  pointcut peticion(String usuario):
    execution(* Controlador.atender(String, ..)) && args(usuario, ..);

  before(String usuario, String dato):
      call(* Repositorio.guardar(String)) && args(dato)
      && cflow(peticion(usuario)) {
    System.out.println(usuario + " guardó: " + dato);
  }
}
