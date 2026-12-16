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

// Bucles CMD
const lst = E.createState(), lc2 = E.newSession('cmd'), lp = E.newSession('ps');
assert.equal(run(lst, lc2, 'for %i in (a b) do @echo %i'), 'a\nb');
assert.match(run(lst, lc2, 'for %i in (uno) do echo %i'), /C:\\Users\\Alumno>echo uno\nuno/);
assert.equal(run(lst, lc2, 'for /l %n in (1,2,7) do @echo %n'), '1\n3\n5\n7');
assert.equal(run(lst, lc2, 'for %f in (Documentos\\*.txt) do @echo %f'), 'Documentos\\apuntes.txt\nDocumentos\\tareas.txt');
assert.equal(run(lst, lc2, 'for /d %d in (D*) do @echo %d'), 'Descargas\nDocumentos');
assert.equal(run(lst, lc2, 'for %i in (a b) do (@echo %i & @echo -)'), 'a\n-\nb\n-');
assert.match(run(lst, lc2, 'for i in (a) do echo i'), /no se esperaba/);
assert.match(run(lst, lc2, 'for %i in (a) echo %i'), /sintaxis/);

// Bucles PowerShell
assert.equal(run(lst, lp, '1..3'), '1\n2\n3');
assert.equal(run(lst, lp, 'foreach ($n in 1..3) { "Vuelta $n" }'), 'Vuelta 1\nVuelta 2\nVuelta 3');
assert.equal(run(lst, lp, 'for ($i = 0; $i -lt 3; $i++) { $i * 2 }'), '0\n2\n4');
assert.equal(run(lst, lp, 'for ($i = 10; $i -gt 0; $i -= 4) { $i }'), '10\n6\n2');
assert.equal(run(lst, lp, '$t = 0; foreach ($x in 1..4) { $t += $x }; $t'), '10');
assert.equal(run(lst, lp, 'foreach ($f in Get-ChildItem Documentos -Filter *.txt) { $f.Name }'), 'apuntes.txt\ntareas.txt');
assert.equal(run(lst, lp, 'foreach ($f in (Get-ChildItem Documentos -Name)) { $f.ToUpper() }'), 'APUNTES.TXT\nINFORME.DOCX\nTAREAS.TXT');
assert.equal(run(lst, lp, '1..3 | ForEach-Object { $_ * 10 }'), '10\n20\n30');
run(lst, lp, '1..2 | ForEach-Object { New-Item -ItemType Directory "Tema$_" }');
assert.ok(E.walk(lst.fs, [...E.HOME, 'Tema2']), 'ForEach-Object debe poder ejecutar cmdlets');
assert.match(run(lst, lp, 'for ($i = 0; $i -ge 0; $i++) { }'), /demasiadas vueltas/);
assert.match(run(lst, lp, 'foreach ($x 1..3) { $x }'), /foreach/);
console.log('OK: bucles');
assert.match(run(E.createState(), E.newSession('ps'), 'Get-ChildItem Documentos\\*.txt'), /apuntes\.txt[\s\S]*tareas\.txt/);
console.log('OK: comodines');

// while, do, if, break, continue
const w = E.createState(), wp = E.newSession('ps');
assert.equal(run(w, wp, '$n = 3; while ($n -gt 0) { $n; $n-- }'), '3\n2\n1');
assert.equal(run(w, wp, '$n = 0; while ($n -gt 5) { $n }'), '');
assert.equal(run(w, wp, '$n = 10; do { $n; $n++ } while ($n -lt 3)'), '10', 'do-while ejecuta al menos una vez');
assert.equal(run(w, wp, '$n = 1; do { $n; $n++ } until ($n -gt 3)'), '1\n2\n3');
assert.equal(run(w, wp, 'foreach ($i in 1..10) { if ($i -eq 4) { break }; $i }'), '1\n2\n3');
assert.equal(run(w, wp, 'foreach ($i in 1..5) { if ($i % 2 -eq 0) { continue }; $i }'), '1\n3\n5');
assert.equal(run(w, wp, '$i = 0; while ($true) { $i++; if ($i -ge 3) { break } }; $i'), '3');
assert.equal(run(w, wp, '$x = 7; if ($x -lt 5) { "pequeño" } elseif ($x -lt 10) { "mediano" } else { "grande" }'), 'mediano');
assert.equal(run(w, wp, 'if ($false) { "no" } else { "sí" }'), 'sí');
assert.equal(run(w, wp, 'for ($i = 0; $i -lt 10; $i++) { if ($i -eq 2) { break }; $i }'), '0\n1');
assert.match(run(w, wp, 'while ($true) { }'), /demasiadas vueltas/);
assert.match(run(w, wp, 'do { 1 }'), /while|until/);
assert.match(run(w, wp, 'while $true { 1 }'), /while/);
console.log('OK: while/do/if');

// if en CMD, y cmdlets como condición en PowerShell
const ic = E.newSession('cmd');
assert.equal(run(w, ic, 'if exist Documentos echo sí'), 'sí');
assert.equal(run(w, ic, 'if not exist nada.txt echo falta'), 'falta');
assert.equal(run(w, ic, 'if exist nada.txt (echo a) else (echo b)'), 'b');
run(w, ic, 'set X=hola');
assert.equal(run(w, ic, 'if /i "%X%"=="HOLA" echo igual'), 'igual');
assert.equal(run(w, ic, 'if "%X%"=="HOLA" echo igual'), '');
assert.equal(run(w, ic, 'if 5 GTR 10 (echo mayor) else (echo menor)'), 'menor');
assert.equal(run(w, ic, 'for /l %n in (1,1,4) do @if %n GEQ 3 echo %n'), '3\n4');
assert.match(run(w, ic, 'if exist'), /sintaxis/);
assert.equal(run(w, wp, 'if (Test-Path Documentos) { "sí" } else { "no" }'), 'sí');
console.log('OK: if');
