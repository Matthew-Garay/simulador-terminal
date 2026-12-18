// node test-comandos.js — comprueba la referencia de comandos contra los motores.
// Cada ejemplo debe ejecutarse sin "comando no encontrado" ni excepciones.
const assert = require('assert');
const TE = require('./engine.js');
const LE = require('./linux.js');
const { buildComandos } = require('./comandos.js');

const C = buildComandos(TE, LE);
const NO_EXISTE = /command not found|no se reconoce|not recognized/i;

// 1) Cada entrada tiene resumen y sintaxis.
for (const [kind, lista] of Object.entries(C)) {
  assert(lista.length > 0, `${kind}: sin comandos`);
  for (const c of lista) {
    assert(c.q && c.q.trim(), `${kind} ${c.n}: falta el resumen`);
    if (kind !== 'ps') assert(c.s && c.s.trim(), `${kind} ${c.n}: falta la sintaxis`);
  }
}

// 2) Todos los ejemplos se ejecutan en su motor, en una sesión por consola.
const sesiones = {
  lin: () => [LE.createState(), LE.newSession(), (st, se, l) => LE.exec(st, se, l)],
  cmd: () => [TE.createState(), TE.newSession('cmd'), (st, se, l) => TE.exec(st, se, l)],
  ps: () => [TE.createState(), TE.newSession('ps'), (st, se, l) => TE.exec(st, se, l)],
};
const fallos = [];
let total = 0;
for (const kind of Object.keys(sesiones)) {
  const [st, se, exec] = sesiones[kind]();
  for (const c of C[kind]) {
    for (const ej of c.ej) {
      total++;
      let texto;
      try {
        texto = exec(st, se, ej).out.map(o => o.t).join('\n');
      } catch (e) {
        fallos.push(`${kind} "${ej}": excepción ${e.message}`);
        continue;
      }
      if (NO_EXISTE.test(texto)) fallos.push(`${kind} "${ej}": ${texto.split('\n')[0]}`);
    }
  }
}
assert.deepStrictEqual(fallos, [], 'Ejemplos que fallan:\n' + fallos.join('\n'));

console.log(`OK: ${C.lin.length} comandos de Linux, ${C.cmd.length} de CMD y ${C.ps.length} de PowerShell; ${total} ejemplos ejecutados.`);
