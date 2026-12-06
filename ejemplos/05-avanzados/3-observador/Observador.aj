import java.util.*;

public abstract aspect Observador {
  public interface Sujeto { }
  private List<Runnable> Sujeto.oyentes = new ArrayList<>();
  public void Sujeto.alCambiar(Runnable r) { oyentes.add(r); }

  protected abstract pointcut cambio(Sujeto s);

  after(Sujeto s) returning: cambio(s) {
    s.oyentes.forEach(Runnable::run);
  }
}
