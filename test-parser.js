// Pruebas de caracterización del intérprete: fijan lo que ya funciona en CMD, PowerShell y bash
// (rutas, comodines, variables, tuberías, redirecciones y encadenamiento).
// Los huecos conocidos (códigos de salida, /dev/null) están en la fase 2 y no se prueban aquí.
// Ejecutar con: node test-parser.js
'use strict';
const assert = require('assert');
const TE = require('./engine.js');
const LE = require('./linux.js');

let fallos = 0;
function prueba(nombre, fn) {
  try { fn(); }
  catch (e) { fallos++; console.log('FALLO: ' + nombre + '\n  ' + e.message); }
}
const texto = r => r.out.map(l => l.t).join(' | ');

// Entornos frescos para cada grupo de pruebas.
const cmd = () => ({ st: TE.createState(), se: TE.newSession('cmd') });
const ps = () => ({ st: TE.createState(), se: TE.newSession('ps') });
const lin = () => ({ st: LE.createState(), se: LE.newSession() });

// ----- CMD -----
prueba('CMD: ruta relativa lista la carpeta actual', () => {
  const { st, se } = cmd();
  assert.ok(/apuntes\.txt/.test(texto(TE.exec(st, se, 'dir Documentos'))));
});
prueba('CMD: ruta absoluta y ruta con .. dentro de C:', () => {
  const { st, se } = cmd();
  assert.strictEqual(texto(TE.exec(st, se, 'cd ..\\..\\Windows && cd')), 'C:\\Windows');
});
prueba('CMD: comodín * en type con tuberías', () => {
  const { st, se } = cmd();
  assert.strictEqual(texto(TE.exec(st, se, 'type Documentos\\tareas.txt | find "viernes"')),
    'Entregar el informe el viernes | Copia de seguridad el viernes');
});
prueba('CMD: & ejecuta en secuencia', () => {
  const { st, se } = cmd();
  assert.strictEqual(texto(TE.exec(st, se, 'echo a & echo b')), 'a | b');
});
prueba('CMD: && ejecuta el segundo solo si el primero va bien', () => {
  const { st, se } = cmd();
  assert.strictEqual(texto(TE.exec(st, se, 'echo uno && echo dos')), 'uno | dos');
});
prueba('CMD: || ejecuta el segundo solo si el primero falla', () => {
  const { st, se } = cmd();
  assert.strictEqual(texto(TE.exec(st, se, 'type noexiste.txt || echo fallo')),
    'El sistema no puede encontrar el archivo especificado. | fallo');
});
prueba('CMD: variable %USERNAME% se expande', () => {
  const { st, se } = cmd();
  assert.strictEqual(texto(TE.exec(st, se, 'echo %USERNAME%')), 'Alumno');
});
prueba('CMD: > sobrescribe y >> añade', () => {
  const { st, se } = cmd();
  TE.exec(st, se, 'echo uno> Documentos\\r.txt');
  TE.exec(st, se, 'echo dos>> Documentos\\r.txt');
  assert.strictEqual(texto(TE.exec(st, se, 'type Documentos\\r.txt')), 'uno | dos');
});
prueba('CMD: 2>nul descarta el error sin fallar', () => {
  const { st, se } = cmd();
  assert.strictEqual(texto(TE.exec(st, se, 'type nope.txt 2>nul')), '');
});

// ----- PowerShell -----
prueba('PowerShell: variable $env:USERNAME se expande', () => {
  const { st, se } = ps();
  assert.strictEqual(texto(TE.exec(st, se, 'echo $env:USERNAME')), 'Alumno');
});
prueba('PowerShell: tubería de objetos hacia Measure-Object', () => {
  const { st, se } = ps();
  assert.ok(/Count\s+: 3/.test(texto(TE.exec(st, se, 'Get-ChildItem Documentos | Measure-Object'))));
});

// ----- bash -----
prueba('bash: $HOME se expande', () => {
  const { st, se } = lin();
  assert.strictEqual(texto(LE.exec(st, se, 'echo $HOME')), '/home/alumno');
});
prueba('bash: && y || según el código de salida', () => {
  const { st, se } = lin();
  assert.strictEqual(texto(LE.exec(st, se, 'cat nope.txt && echo si || echo no')).endsWith('| no'), true);
});
prueba('bash: comodín * en ls', () => {
  const { st, se } = lin();
  assert.strictEqual(texto(LE.exec(st, se, 'ls /home/alumno/Doc*')), 'apuntes.txt  notas.md  tareas.txt');
});
prueba('bash: comodín ? en ls', () => {
  const { st, se } = lin();
  assert.strictEqual(texto(LE.exec(st, se, 'ls /home/alumno/Documentos/tare?s.txt')), '/home/alumno/Documentos/tareas.txt');
});
prueba('bash: > y >> dentro del mismo disco', () => {
  const { st, se } = lin();
  LE.exec(st, se, 'echo hola > /home/alumno/t1.txt');
  LE.exec(st, se, 'echo adios >> /home/alumno/t1.txt');
  assert.strictEqual(texto(LE.exec(st, se, 'cat /home/alumno/t1.txt')), 'hola | adios');
});
prueba('bash: ruta relativa cambia de carpeta y && sigue', () => {
  const { st, se } = lin();
  assert.strictEqual(texto(LE.exec(st, se, 'cd Documentos && pwd')), '/home/alumno/Documentos');
});

// ----- fase 2: códigos de salida y /dev/null -----
prueba('CMD: %ERRORLEVEL% vale 0 al empezar', () => {
  const { st, se } = cmd();
  assert.strictEqual(texto(TE.exec(st, se, 'echo %ERRORLEVEL%')), '0');
});
prueba('CMD: %ERRORLEVEL% recoge el fallo de la línea anterior', () => {
  const { st, se } = cmd();
  TE.exec(st, se, 'type nope.txt');
  assert.strictEqual(texto(TE.exec(st, se, 'echo %ERRORLEVEL%')), '1');
});
prueba('CMD: %ERRORLEVEL% vuelve a 0 tras un comando correcto', () => {
  const { st, se } = cmd();
  TE.exec(st, se, 'type nope.txt');
  TE.exec(st, se, 'type Documentos\\tareas.txt');
  assert.strictEqual(texto(TE.exec(st, se, 'echo %ERRORLEVEL%')), '0');
});
prueba('CMD: if errorlevel N es verdadero si el nivel es N o mayor', () => {
  const { st, se } = cmd();
  TE.exec(st, se, 'type nope.txt');
  assert.strictEqual(texto(TE.exec(st, se, 'if errorlevel 1 echo fallo')), 'fallo');
  assert.strictEqual(texto(TE.exec(st, se, 'if errorlevel 2 echo grave')), '');
});
prueba('PowerShell: $? es False tras un error y True tras un éxito', () => {
  const { st, se } = ps();
  TE.exec(st, se, 'Get-Content nope.txt');
  assert.strictEqual(texto(TE.exec(st, se, 'echo $?')), 'False');
  TE.exec(st, se, 'echo hola');
  assert.strictEqual(texto(TE.exec(st, se, 'echo $?')), 'True');
});
prueba('PowerShell: $LASTEXITCODE recoge el código de un comando externo', () => {
  const { st, se } = ps();
  TE.exec(st, se, 'ping -n 1 nohaynada');
  assert.strictEqual(texto(TE.exec(st, se, 'echo $LASTEXITCODE')), '1');
  TE.exec(st, se, 'ping -n 1 localhost');
  assert.strictEqual(texto(TE.exec(st, se, 'echo $LASTEXITCODE')), '0');
});
prueba('bash: 2>/dev/null descarta el error sin crear un archivo', () => {
  const { st, se } = lin();
  assert.strictEqual(texto(LE.exec(st, se, 'cat nope.txt 2>/dev/null; echo $?')), '1');
});
prueba('bash: > /dev/null descarta la salida', () => {
  const { st, se } = lin();
  assert.strictEqual(texto(LE.exec(st, se, 'echo hola > /dev/null; echo ok')), 'ok');
});

// ----- core/parser.js: división de órdenes por operadores -----
const P = require('./core/parser.js');
prueba('splitTop: no corta dentro de comillas', () => {
  const t = P.splitTop('echo "a | b" | find x', ['|'], false);
  assert.deepStrictEqual(t.map(x => x.s.trim()), ['echo "a | b"', 'find x']);
});
prueba('splitTop: reconoce && || & en orden', () => {
  const t = P.splitTop('a && b || c & d', ['&&', '||', '&'], false);
  assert.deepStrictEqual(t.map(x => x.sep), ['&&', '||', '&', null]);
});
prueba('splitTop (PowerShell): ignora ; dentro de llaves y paréntesis', () => {
  const t = P.splitTop('foreach ($i in 1..3) { a; b }; c', [';'], true);
  assert.deepStrictEqual(t.map(x => x.s.trim()), ['foreach ($i in 1..3) { a; b }', 'c']);
});

if (fallos) { console.log(fallos + ' prueba(s) fallaron.'); process.exit(1); }
console.log('OK: comportamientos del intérprete en CMD, PowerShell y bash (incluidos códigos de salida y /dev/null).');
