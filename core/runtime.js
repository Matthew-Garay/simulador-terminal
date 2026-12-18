// Ejecución de comandos largos: cancelación (Ctrl+C) y trabajos que emiten salida poco a poco.
// Sin DOM. El navegador usa window.Runtime y Node usa module.exports.
(function (root) {
'use strict';

// Señal de cancelación. El comando la revisa en cada paso; la interfaz la activa con Ctrl+C.
class Token {
  constructor() { this.cancelado = false; }
  cancelar() { this.cancelado = true; }
}

// Trabajo que produce líneas en pasos.
//   paso(i)   -> { lineas: [...], fin: boolean }   (i empieza en 0)
//   cierre(n) -> [...]                              (líneas finales; n = pasos dados)
// avanzar() da el siguiente bloque de líneas. Antes de cada paso revisa el token:
// si se canceló, emite "^C" y el cierre, y el trabajo termina.
class Trabajo {
  constructor({ paso, cierre = () => [], intervaloMs = 1000, token = new Token() }) {
    this.paso = paso;
    this.cierre = cierre;
    this.intervaloMs = intervaloMs;
    this.token = token;
    this.i = 0;
    this.terminado = false;
  }
  avanzar() {
    if (this.terminado) return { lineas: [], fin: true };
    if (this.token.cancelado) return this._terminar(['^C']);
    const r = this.paso(this.i++);
    if (r.fin) return this._terminar(r.lineas);
    return { lineas: r.lineas, fin: false };
  }
  // Ctrl+C: cancela el token y devuelve lo que queda por mostrar.
  cancelar() {
    this.token.cancelar();
    return this.avanzar();
  }
  _terminar(lineas) {
    this.terminado = true;
    return { lineas: [...lineas, ...this.cierre(this.i)], fin: true };
  }
}

const api = { Token, Trabajo };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Runtime = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
