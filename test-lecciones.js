// node test-lecciones.js — comprueba que cada comando de las lecciones funciona en su consola.
// Los pasos de una pestaña se ejecutan en orden, en una misma sesión, como lo haría un alumno.
const assert = require('assert');
const LECCIONES = require('./lecciones.js');
const LX = require('./linux.js');
const TE = require('./engine.js');

const CMD_ERR = /no se reconoce|no puede encontrar|no es correcta|no se encuentra|Acceso denegado|no está vacío|Error interno|Parámetro|no se pudo|no existe/i;
const PS_ERR = /^Error interno|no se reconoce|Cannot find|no es válid|no es válida|Propiedad|Llaves|error/i;

const problemas = [];
function probar(nombreShell, lecciones, ejecutar, esError) {
  for (const lec of lecciones) {
    for (const paso of lec.pasos) {
      if (!paso.cmd) continue;
      const salida = ejecutar(paso.cmd);
      const errores = salida.filter(x => esError(x));
      if (paso.error) {
        if (!errores.length) problemas.push(`${nombreShell} ${lec.id}: se esperaba un error con «${paso.cmd}»`);
      } else if (errores.length) {
        problemas.push(`${nombreShell} ${lec.id}: «${paso.cmd}» dio error: ${errores.map(x => x.t || x).join(' / ')}`);
      }
      // Si el paso muestra una salida fija (sin "..."), debe coincidir.
      if (paso.salida && !/\.\.\./.test(paso.salida) && !paso.error) {
        const real = salida.map(x => x.t !== undefined ? x.t : x).join('\n').trim();
        if (real !== paso.salida.trim()) problemas.push(`${nombreShell} ${lec.id}: salida de «${paso.cmd}» distinta.\n   esperada: ${JSON.stringify(paso.salida)}\n   real:     ${JSON.stringify(real)}`);
      }
    }
  }
}

// Linux
{
  const st = LX.createState(), se = LX.newSession();
  probar('lin', LECCIONES.lin, cmd => LX.exec(st, se, cmd).out, x => x.c === 'err');
}

// CMD (el motor de CMD marca errores con texto, no con clase)
{
  const st = TE.createState(), se = TE.newSession('cmd');
  probar('cmd', LECCIONES.cmd, cmd => TE.exec(st, se, cmd).out.map(x => ({ t: x.t, c: x.c })), x => CMD_ERR.test(x.t));
}

// PowerShell
{
  const st = TE.createState(), se = TE.newSession('ps');
  probar('ps', LECCIONES.ps, cmd => TE.exec(st, se, cmd).out.map(x => ({ t: x.t, c: x.c })), x => x.c === 'err' || PS_ERR.test(x.t));
}

// Servidor web01: sus lecciones se ejecutan en el servidor, con su propio estado.
{
  const st = LX.createStateServidor(), se = LX.newSession(true);
  probar('srv', LECCIONES.srv, cmd => LX.exec(st, se, cmd).out, x => x.c === 'err');
}

// Estructura mínima de cada lección
for (const [sh, arr] of Object.entries(LECCIONES)) {
  for (const lec of arr) {
    assert.ok(lec.id && lec.titulo && lec.nivel && lec.objetivo, `${sh}: falta algún campo en ${lec.id}`);
    assert.ok(lec.pasos.length >= 3, `${sh} ${lec.id}: lección demasiado corta`);
    assert.ok(lec.repaso && lec.repaso.length >= 2, `${sh} ${lec.id}: falta el repaso`);
  }
}
const ids = Object.values(LECCIONES).flat().map(l => l.id);
assert.equal(new Set(ids).size, ids.length, 'hay ids de lección repetidos');

if (problemas.length) {
  console.log(problemas.join('\n'));
  console.log(`\n${problemas.length} problema(s)`);
  process.exitCode = 1;
} else {
  console.log(`OK: ${ids.length} lecciones (${LECCIONES.lin.length} Linux, ${LECCIONES.cmd.length} CMD, ${LECCIONES.ps.length} PowerShell) funcionan en su consola`);
}
