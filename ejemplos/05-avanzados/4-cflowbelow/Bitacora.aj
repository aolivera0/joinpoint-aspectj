public aspect Bitacora {
  pointcut externa():
    call(* Cuenta.*(..))
    && !cflowbelow(call(* Cuenta.*(..)));

  before(): externa() {
    System.out.println("Operación: " + thisJoinPoint);
  }
}
