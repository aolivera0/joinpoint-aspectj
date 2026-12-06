public aspect SaldoObservado extends Observador {
  declare parents: Cuenta implements Sujeto;

  protected pointcut cambio(Sujeto s):
    execution(void Cuenta.*(int)) && this(s);
}
