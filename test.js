// node test.js — comprueba el motor sin navegador.
const assert = require('assert');
const E = require('./engine.js');

const run = (st, se, line) => E.exec(st, se, line).out.map(x => x.t).join('\n');

// Los 10 ejercicios con las pistas de cada shell deben marcarse como hechos.
for (const shell of ['cmd', 'ps']) {
  const st = E.createState(), se = E.newSession(shell);
  for (const ex of E.EXERCISES) {
    const out = run(st, se, ex[shell]);
    E.checkExercises(st);
    assert.ok(st.done[ex.id], `${shell}: no se completó "${ex.id}" con «${ex[shell]}»\n${out}`);
  }
}

const st = E.createState(), cmd = E.newSession('cmd'), ps = E.newSession('ps');

// CMD
assert.match(run(st, cmd, 'dir'), /Directorio de C:\\Users\\Alumno[\s\S]*<DIR>\s+Documentos/);
assert.match(run(st, cmd, 'foo'), /'foo' no se reconoce/);
assert.match(run(st, cmd, 'cd noexiste'), /no puede encontrar la ruta/);
run(st, cmd, 'cd Documentos');
assert.equal(E.prompt(cmd), 'C:\\Users\\Alumno\\Documentos>');
run(st, cmd, 'cd..');
assert.equal(E.prompt(cmd), 'C:\\Users\\Alumno>');
assert.equal(run(st, cmd, 'type Documentos\\tareas.txt | find /c "viernes"'), '2');
assert.equal(run(st, cmd, 'set /a 2+3*4'), '14');
run(st, cmd, 'set NOMBRE=Ana');
assert.equal(run(st, cmd, 'echo Hola %NOMBRE%'), 'Hola Ana');
assert.match(run(st, cmd, 'md x && cd x && cd .. && rd x && echo ok'), /ok/);
run(st, cmd, 'md lleno & echo a> lleno\\a.txt');
assert.match(run(st, cmd, 'rd lleno'), /no está vacío/);
assert.match(E.exec(st, cmd, 'rd /s lleno').out.length ? '' : E.prompt(cmd), /¿Está seguro/);
run(st, cmd, 'n');
assert.ok(E.walk(st.fs, [...E.HOME, 'lleno']), 'respondiendo N no debe borrar');
run(st, cmd, 'rd /s lleno'); run(st, cmd, 's');
assert.ok(!E.walk(st.fs, [...E.HOME, 'lleno']), 'respondiendo S debe borrar');
assert.match(run(st, cmd, 'tree Documentos /f'), /apuntes\.txt/);
assert.match(run(st, cmd, 'dir /b *.txt 2>nul'), /^$/);
run(st, cmd, 'powershell');
assert.match(E.prompt(cmd), /^PS C:/);
run(st, cmd, 'exit');
assert.match(E.prompt(cmd), /^C:/);

// PowerShell
assert.match(run(st, ps, 'Get-ChildItem'), /Mode\s+LastWriteTime\s+Length Name/);
assert.match(run(st, ps, 'foo'), /El término 'foo' no se reconoce/);
assert.equal(E.exec(st, ps, 'foo').out[0].c, 'err');
assert.match(run(st, ps, 'cd noexiste'), /Set-Location : No se encuentra la ruta/);
assert.equal(run(st, ps, '2 + 3 * 4'), '14');
run(st, ps, '$n = "Ana"');
assert.equal(run(st, ps, '"Hola $n"'), 'Hola Ana');
assert.equal(run(st, ps, '$n.ToUpper()'), 'ANA');
assert.equal(run(st, ps, '$env:USERNAME'), 'Alumno');
assert.match(run(st, ps, 'Get-ChildItem Documentos | Where-Object { $_.Name -like "*.txt" } | Measure-Object'), /Count\s+: 2/);
assert.equal(run(st, ps, 'Get-ChildItem Documentos -Filter *.txt | ForEach-Object { $_.Name }'), 'apuntes.txt\ntareas.txt');
assert.equal(run(st, ps, 'Get-ChildItem Documentos -Name | Sort-Object -Descending | Select-Object -First 1'), 'tareas.txt');
assert.match(run(st, ps, 'Select-String viernes Documentos\\tareas.txt'), /Documentos\\tareas\.txt:3:Entregar/);
assert.equal(run(st, ps, 'Test-Path Documentos'), 'True');
assert.match(run(st, ps, 'Get-Process -Name explorer'), /explorer/);
assert.match(run(st, ps, 'Get-Service | Where-Object Status -eq Stopped'), /Fax/);
assert.match(run(st, ps, 'Get-Help cd'), /Set-Location/);
assert.match(run(st, ps, 'Remove-Item Documentos\\noexiste.txt'), /Remove-Item : No se encuentra la ruta/);
run(st, ps, 'New-Item -ItemType Directory caja\\dentro');
run(st, ps, 'Remove-Item caja');
assert.match(E.prompt(ps), /valor predeterminado es "S"/);
run(st, ps, '');
assert.ok(!E.walk(st.fs, [...E.HOME, 'caja']), 'Enter vacío confirma (S por defecto)');
assert.match(run(st, ps, 'Get-ChildItem -Bogus'), /No se encuentra ningún parámetro/);
assert.ok(E.exec(st, ps, 'cls').clear);

// Autocompletado
assert.deepEqual(E.complete(st, ps, 'Get-Chi'), ['Get-ChildItem']);
assert.deepEqual(E.complete(st, ps, 'cd Docu'), ['cd .\\Documentos']);
assert.deepEqual(E.complete(st, cmd, 'cd Docu'), ['cd Documentos']);
assert.deepEqual(E.complete(st, cmd, 'cd "Program'), []);
assert.deepEqual(E.complete(st, cmd, 'cd \\Prog'), ['cd "\\Program Files"']);

console.log('OK: todas las comprobaciones pasan');
assert.match(run(st, ps, 'gci Documentos | Select-Object Name, Length'), /Name\s+Length[\s\S]*tareas\.txt\s+115/);
assert.doesNotMatch(run(st, cmd, 'ping google.com'), /\.-/);
console.log('OK: extras');
