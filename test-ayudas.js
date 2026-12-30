// node test-ayudas.js — «¿Quisiste decir…?» y «Explícame este comando».
'use strict';
const assert = require('assert');
const SUG = require('./core/sugerencias.js');
const E = require('./engine.js');
const L = require('./linux.js');

// 1) Módulo de sugerencias, sin motor.
assert.match(SUG.sugerir('cmd', 'ls', ['dir', 'cd', 'type']), /¿Quisiste decir «dir»\?/);
assert.match(SUG.sugerir('cmd', 'Get-ChildItem', ['dir']), /PowerShell/);
assert.match(SUG.sugerir('lin', 'dir', ['ls', 'cd']), /«ls»/);
assert.match(SUG.sugerir('lin', 'cd..', ['ls', 'cd']), /«cd \.\.»/);
assert.match(SUG.sugerir('lin', 'LS', ['ls', 'cd']), /«ls».*mayúsculas/);
assert.match(SUG.sugerir('ps', 'grep', ['Select-String']), /Select-String/);
assert.match(SUG.sugerir('cmd', 'ipconfg', ['ipconfig', 'ping']), /«ipconfig»/, 'una letra de menos');
assert.match(SUG.sugerir('ps', 'get-chilitem', ['Get-ChildItem', 'Get-Content']), /«Get-ChildItem»/);
assert.equal(SUG.sugerir('cmd', 'xyzzy', ['dir', 'cd']), '', 'sin parecido: no sugiere nada');
assert.equal(SUG.sugerir('cmd', 'cx', ['cd', 'md']), '', 'nombres muy cortos: solo equivalencias exactas');

// 2) Dentro de cada motor, tras el error real.
const out = r => r.out.map(x => x.t).join('\n');
const st = E.createState(), cmd = E.newSession('cmd'), ps = E.newSession('ps');
const c1 = out(E.exec(st, cmd, 'ls'));
assert.match(c1, /'ls' no se reconoce[\s\S]*¿Quisiste decir «dir»\?/);
assert.match(out(E.exec(st, cmd, 'ipconfg')), /¿Quisiste decir «ipconfig»\?/);
assert.match(out(E.exec(st, cmd, 'Get-Process')), /PowerShell/);
assert.doesNotMatch(out(E.exec(st, cmd, 'xyzzy')), /Quisiste/);
const p1 = E.exec(st, ps, 'grep hola');
assert.match(out(p1), /no se reconoce[\s\S]*Select-String/);
assert.ok(p1.out.some(x => /Quisiste/.test(x.t) && x.c !== 'err'), 'la sugerencia de PowerShell no sale en rojo');
assert.match(out(E.exec(st, ps, 'Get-ChildItm')), /«Get-ChildItem»/);
const ls = L.createState(), lse = L.newSession();
assert.match(out(L.exec(ls, lse, 'dir')).concat(out(L.exec(ls, lse, 'ipconfig'))), /«ip a»/);
assert.match(out(L.exec(ls, lse, 'cd..')), /command not found[\s\S]*«cd \.\.»/);

// 3) «Explícame»: cada parte de la línea con su explicación.
const EXP = require('./core/explicar.js');
const ex = (c, l) => EXP.explicar(c, l, E, L);
const texto = (c, l) => ex(c, l).map(([p, t]) => p + ' = ' + t).join('\n');
let x = ex('cmd', 'dir /s *.txt > lista.txt');
assert.deepStrictEqual(x.map(([p]) => p), ['dir', '/s', '*.txt', '>', 'lista.txt']);
assert.match(x[0][1], /archivos y subdirectorios/, 'resumen del catálogo');
assert.match(x[1][1], /subcarpetas|subdirectorios/i);
assert.match(x[2][1], /comod/i);
assert.match(x[3][1], /reemplaza|sobrescribe/i);
assert.match(texto('lin', 'ls -la | grep txt'), /-l = .*largo[\s\S]*-a = .*ocultos[\s\S]*\| = .*tubería[\s\S]*grep = /i);
assert.match(texto('ps', 'Get-Process | Where-Object CPU -gt 10 | Sort-Object CPU -Descending'), /Where-Object = [\s\S]*-gt = mayor que[\s\S]*-Descending = .*mayor a menor/i);
assert.match(texto('ps', 'ls'), /ls = alias de Get-ChildItem/i);
assert.match(texto('lin', 'sudo systemctl restart nginx'), /sudo = [\s\S]*systemctl = /i);
assert.match(texto('lin', 'mkdir a && cd a'), /&& = .*solo si/i);
assert.match(texto('cmd', 'ls'), /ls = .*no existe[\s\S]*dir/i, 'comando desconocido: dice que no existe y sugiere');
assert.match(texto('ps', 'echo "hola mundo" >> notas.txt'), /"hola mundo" = .*texto[\s\S]*>> = .*final/i);
assert.deepStrictEqual(ex('cmd', '   '), []);
assert.match(texto('cmd', 'ping -t 8.8.8.8'), /-t = Opción -t de ping/i);
assert.match(texto('lin', 'head -5 notas.txt'), /-5 = Opción -5 de head/i);
assert.match(texto('ps', 'foreach ($n in 1..3) { Write-Output $n }'), /\(\$n in 1\.\.3\) = .*paréntesis/i);
assert.ok(ex('lin', 'grep -rn error /var/log').every(([, t]) => /^[A-ZÁÉÍÓÚ¿«*$>|&;<-]/.test(t) && /[.?»]$/.test(t)), 'mayúscula inicial y punto final');

console.log('test-ayudas: sugerencias y explicaciones correctas');
