// El primero de la lista tiene más precedencia: queda por fuera.
// Prueben invertirlo («Transaccion, Reintentos») y comparen la salida:
// pasa de una transacción por intento a una sola para los tres.
public aspect Orden {
  declare precedence: Reintentos, Transaccion;
}
