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

// --- Auditoría 2026-12-23 ---
{
  const au = E.createState(), ap = E.newSession('ps'), ac = E.newSession('cmd');
  // comparaciones sueltas
  assert.equal(run(au, ap, '5 -gt 3'), 'True');
  assert.equal(run(au, ap, '$x = 5; $x -eq 6'), 'False');
  assert.equal(run(au, ap, '"hola" -like "h*"'), 'True');
  assert.equal(run(au, ap, '"a -eq b"'), 'a -eq b', 'el operador dentro de comillas es texto');
  assert.equal(run(au, ap, '3 -gt 1 -and 2 -gt 5'), 'False');
  // unir con +
  assert.equal(run(au, ap, '"a" + "b"'), 'ab');
  assert.equal(run(au, ap, '"Hola " + $env:USERNAME'), 'Hola Alumno');
  assert.equal(run(au, ap, '$n = 2; "Vuelta " + $n'), 'Vuelta 2');
  assert.equal(run(au, ap, '1 + 2'), '3');
  assert.equal(run(au, ap, '"a+b"'), 'a+b');
  // bucles anidados: un solo límite para toda la orden
  const t0 = Date.now();
  assert.match(run(au, ac, 'for /l %i in (1,1,9999) do @for /l %j in (1,1,9999) do @set X=1'), /demasiadas vueltas/);
  assert.match(run(au, ap, '1..9999 | ForEach-Object { 1..9999 } | Measure-Object'), /demasiad/i);
  assert.ok(Date.now() - t0 < 3000, 'los bucles anidados deben cortarse rápido');
  assert.equal(run(au, ap, '(1..9999 | ForEach-Object { $_ }).Count'), '9999', 'un bucle grande normal sigue funcionando');
  // listas
  assert.equal(run(au, ap, '$a = 1,2,3; $a.Count'), '3');
  assert.equal(run(au, ap, 'foreach ($c in "rojo","verde") { $c }'), 'rojo\nverde');
  assert.equal(run(au, ap, '$a[0]; $a[-1]'), '1\n3');
  assert.equal(run(au, ap, '$a += 4; $a.Count'), '4');
  assert.equal(run(au, ap, '@(Get-ChildItem Documentos).Count'), '3');
  assert.match(run(au, ap, '$h = @{a=1}'), /tablas/);
  // dir /s y modificadores desconocidos
  assert.match(run(au, ac, 'dir /s'), /Directorio de C:\\Users\\Alumno\\Documentos[\s\S]*Total de archivos listados/);
  assert.equal(run(au, ac, 'dir /s /b *.txt'), ['Documentos\\apuntes.txt', 'Documentos\\tareas.txt', 'Escritorio\\leeme.txt'].map(x => 'C:\\Users\\Alumno\\' + x).join('\n'));
  assert.match(run(au, ac, 'dir /x'), /Modificador no válido - "x"/);
  assert.match(run(au, ac, 'rd /z algo'), /Modificador no válido/);
  assert.equal(run(au, ac, 'echo /x'), '/x', 'echo no tiene modificadores');
  // estado guardado roto → disco nuevo, no un error en cada orden
  assert.match(run(E.createState({ fs: { d: 1 }, done: {} }), E.newSession('cmd'), 'dir'), /Documentos/);
  console.log('OK: auditoría');
}

// --- Ejercicios por niveles, con tres pistas antes de la solución ---
{
  const L = require('./linux.js');
  const NIVELES = ['Básico', 'Intermedio', 'Avanzado'];
  const listas = { 'CMD/PowerShell': E.EXERCISES, Linux: L.EXERCISES, Servidor: L.EXERCISES_SERVIDOR };
  for (const [nombre, lista] of Object.entries(listas)) {
    for (const x of lista) {
      assert.ok(NIVELES.includes(x.nivel), `${nombre} "${x.id}": nivel "${x.nivel}" no válido`);
      assert.ok(Array.isArray(x.pistas) && x.pistas.length === 3 && x.pistas.every(p => typeof p === 'string' && p.trim().length > 15), `${nombre} "${x.id}": necesita 3 pistas con texto`);
      for (const sol of [x.cmd, x.ps, x.lin].filter(Boolean)) {
        assert.ok(x.pistas.every(p => !p.replace(/`/g, '').includes(sol)), `${nombre} "${x.id}": una pista contiene la solución entera`);
      }
      assert.ok(!/Pista:/i.test(x.text), `${nombre} "${x.id}": el enunciado no debe llevar pistas (van aparte)`);
    }
    // Los tres niveles aparecen en cada lista grande, y la lista empieza por lo básico.
    if (lista.length > 5) {
      assert.deepEqual([...new Set(lista.map(x => x.nivel))].sort(), [...NIVELES].sort(), `${nombre}: faltan niveles`);
      assert.equal(lista[0].nivel, 'Básico', `${nombre}: el primer ejercicio debe ser básico`);
    }
  }
  console.log('OK: niveles y pistas de los ejercicios');
}

// Servicios de Windows con estado, cuentas de usuario y caché DNS (escenarios de soporte).
{
  const st = E.createState(), cmd = E.newSession('cmd'), ps = E.newSession('ps');
  const r = (se, l) => E.exec(st, se, l).out.map(x => x.t).join('\n');
  // Servicios: CMD (net, sc) y PowerShell comparten estado.
  assert.match(r(cmd, 'sc query Spooler'), /SERVICE_NAME: Spooler[\s\S]*RUNNING/);
  assert.match(r(cmd, 'net stop Spooler'), /se detuvo correctamente/);
  assert.match(r(ps, 'Get-Service Spooler'), /Stopped\s+Spooler/);
  assert.match(r(cmd, 'net stop Spooler'), /no se ha iniciado/);
  assert.match(r(ps, 'Start-Service Spooler; Get-Service Spooler'), /Running\s+Spooler/);
  assert.match(r(cmd, 'sc stop Spooler'), /STOP_PENDING|STOPPED/);
  assert.match(r(cmd, 'sc start Spooler'), /START_PENDING|RUNNING/);
  assert.match(r(cmd, 'net start'), /Cola de impresión/);
  assert.match(r(ps, 'Restart-Service NoExiste'), /No se encuentra ningún servicio/);
  assert.match(r(cmd, 'net start NoExiste'), /no es válido/);
  // Cuentas.
  assert.match(r(cmd, 'net user'), /Administrador[\s\S]*Alumno[\s\S]*Ana/);
  assert.match(r(cmd, 'net user Ana /active:no'), /correctamente/);
  assert.match(r(cmd, 'net user Ana'), /Cuenta activa\s+No/);
  assert.match(r(ps, 'Get-LocalUser Ana'), /Ana\s+False/);
  r(ps, 'Enable-LocalUser -Name Ana');
  assert.match(r(cmd, 'net user Ana'), /Cuenta activa\s+Sí/);
  assert.match(r(cmd, 'net user Pepe'), /No se encuentra el nombre de usuario/);
  // Caché DNS: con la caché dañada falla el nombre, no la IP; nslookup va directo al servidor.
  st.red = Object.assign(st.red || {}, { interfaz: true, puerta: true, dns: true, caidos: [], cacheDns: false });
  assert.match(r(cmd, 'ping -n 1 8.8.8.8'), /Respuesta desde 8\.8\.8\.8/);
  assert.doesNotMatch(r(cmd, 'ping -n 1 www.ejemplo.es'), /Respuesta desde/);
  assert.match(r(cmd, 'nslookup www.ejemplo.es'), /93\.184\.216\.34/);
  assert.match(r(cmd, 'ipconfig /flushdns'), /Se vació correctamente la caché de resolución de DNS/);
  assert.match(r(cmd, 'ping -n 1 www.ejemplo.es'), /Respuesta desde 93\.184\.216\.34/);
  st.red.cacheDns = false;
  r(ps, 'Clear-DnsClientCache');
  assert.equal(st.red.cacheDns, true);
  // Se guardan y se sanean al cargar.
  const otro = E.createState(JSON.parse(JSON.stringify({ ...st, servicios: { Spooler: { estado: 'Stopped' }, Falso: { estado: 'Running' } }, usuarios: { Ana: { activa: false }, Malo: { activa: 1 } } })));
  assert.equal(otro.servicios.Spooler.estado, 'Stopped');
  assert.ok(!otro.servicios.Falso, 'servicio desconocido fuera');
  assert.equal(otro.usuarios.Ana.activa, false);
  assert.ok(!otro.usuarios.Malo, 'usuario desconocido fuera');
  console.log('OK: servicios, cuentas y caché DNS de Windows');
}
