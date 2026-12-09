package com.ejemplo;

public aspect Saludo {
  before():
      execution(void com.ejemplo.App.main(..)) {
    System.out.println("Hola desde AspectJ");
  }
}
