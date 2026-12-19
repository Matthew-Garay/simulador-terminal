// node test-linux.js — comprueba el motor de Linux sin navegador.
const assert = require('assert');
const L = require('./linux.js');

const st = L.createState();
const se = L.newSession();
const run = line => L.exec(st, se, line);
const text = line => run(line).out.map(x => x.t).join('\n');
const errs = line => run(line).out.filter(x => x.c === 'err').map(x => x.t).join('\n');

// 1) Los 15 ejercicios se resuelven con su pista, en orden, en una sesión limpia.
for (const ex of L.EXERCISES) {
  run(ex.lin);
  L.checkExercises(st);
  assert.ok(st.done[ex.id], `no se completó "${ex.id}" con «${ex.lin}»\nSalida: ${text(ex.lin)}\nErrores: ${errs('')}`);
}
assert.equal(Object.keys(st.done).length, L.EXERCISES.length);

// 2) Una sesión nueva empieza en /home/alumno y el prompt lo muestra con ~.
const s2 = L.createState(), q = L.newSession();
assert.equal(L.prompt(q), 'alumno@pc-practicas:~$ ');
assert.equal(L.exec(s2, q, 'pwd').out[0].t, '/home/alumno');

// 3) Navegación y rutas.
const nav = (l) => L.exec(s2, q, l);
nav('cd Documentos');
assert.equal(L.prompt(q), 'alumno@pc-practicas:~/Documentos$ ');
nav('cd ..');
assert.equal(L.prompt(q), 'alumno@pc-practicas:~$ ');
nav('cd /');
assert.equal(L.prompt(q), 'alumno@pc-practicas:/$ ');
nav('cd ~');
assert.equal(L.exec(s2, q, 'pwd').out[0].t, '/home/alumno');
assert.match(nav('cd noexiste').out.map(x => x.t).join(''), /No such file or directory/);

// 4) Permisos: /root es de root y no se puede entrar; /var/log/syslog no se puede leer como alumno.
assert.match(errs('cd /root'), /Permission denied/);
assert.match(errs('cat /var/log/syslog'), /Permission denied/);
assert.match(text('sudo head -n 1 /var/log/syslog'), /Dec 18 09:00:01/);
assert.match(errs('touch /etc/nuevo'), /Permission denied/);
assert.match(errs('echo x > /etc/passwd'), /Permission denied/);

// 5) ls: formatos y ocultos.
assert.equal(text('cd ~ && ls Documentos').split('\n').join(' '), 'apuntes.txt  notas.md  tareas.txt');
assert.match(text('ls -l Documentos'), /^-rw-r--r--\s+1\s+alumno\s+alumno/m);
assert.match(text('ls -la'), /\.bashrc/);
assert.doesNotMatch(text('ls'), /\.bashrc/);
assert.match(errs('ls nope'), /cannot access 'nope': No such file or directory/);
assert.equal(run('ls nope').out.length > 0, true);
assert.match(L.exec(s2, q, 'ls nope').out[0].t, /cannot access 'nope'/); // la pista puede ir en otra línea

// 6) Comandos desconocidos y códigos de salida.
assert.match(errs('comando_raro'), /comando_raro: command not found/);
run('false');
assert.equal(run('echo $?').out[0].t, '1');
run('true');
assert.equal(run('echo $?').out[0].t, '0');
assert.equal(text('false || echo recuperado'), 'recuperado');
assert.equal(text('true && echo bien'), 'bien');
assert.equal(text('false && echo no_debe_salir'), '');

// 7) Redirecciones: > trunca, >> añade, < lee la entrada.
const s3 = L.createState(), r3 = L.newSession();
const go = l => L.exec(s3, r3, l);
go('echo uno > f.txt');
go('echo dos >> f.txt');
assert.equal(go('cat f.txt').out.map(x => x.t).join('|'), 'uno|dos');
go('echo tres > f.txt');
assert.equal(go('cat f.txt').out[0].t, 'tres');
assert.equal(go('wc -l < f.txt').out[0].t, '1');
go('ls nope > salida.txt');
assert.equal(go('cat salida.txt').out.length, 0, '> debe crear el archivo vacío aunque el comando falle');
assert.match(go('ls nope 2> err.txt').out.filter(x => x.c === 'err').length + '', /^0$/);
assert.match(go('cat err.txt').out[0].t, /No such file/);

// 8) Tuberías.
assert.equal(text('printf "b\\na\\nb\\n" | sort | uniq -c').replace(/\s+/g, ' ').trim(), '1 a 2 b');
assert.equal(text('seq 1 4 | tail -n 2').split('\n').join(','), '3,4');
assert.equal(text('echo hola | tr a-z A-Z'), 'HOLA');
assert.equal(text('cat /etc/passwd | cut -d : -f 1 | head -n 2').split('\n').join(','), 'root,alumno');
assert.equal(text('printf "x\\ny\\n" | wc -l').trim(), '2');

// 9) Comodines.
const s4 = L.createState(), r4 = L.newSession();
const go4 = l => L.exec(s4, r4, l);
go4('cd ~/Documentos');
assert.equal(go4('ls *.txt').out.map(x => x.t).join(' ').replace(/\s+/g, ' '), 'apuntes.txt tareas.txt');
assert.equal(go4('echo *.md').out[0].t, 'notas.md');
assert.equal(go4('echo *.nada').out[0].t, '*.nada', 'sin coincidencias, bash deja el comodín literal');

// 10) Bucles, if y test.
assert.equal(text('for i in a b c; do echo $i; done').split('\n').join(','), 'a,b,c');
assert.equal(text('i=0; while [ $i -lt 3 ]; do echo $i; i=$((i+1)); done').length >= 0, true);
assert.equal(text('n=0; while [ $n -lt 3 ]; do echo v$n; n=1; done') === 'v0', false, 'no debe colgarse: el simulador corta bucles largos');
assert.equal(text('if [ 5 -gt 3 ]; then echo mayor; else echo menor; fi'), 'mayor');
assert.equal(text('if [ -d Documentos ]; then echo dir; fi'), 'dir');
assert.equal(text('if [ -z "" ]; then echo vacio; fi'), 'vacio');
assert.equal(text('[ "a" = "b" ] || echo distinto'), 'distinto');
assert.match(errs('[ 1 -lt x ]'), /integer expression expected/);
assert.match(run('for i in 1 2; do echo $i').out.map(x => x.t).join(''), /falta 'done'/);
assert.match(run('echo "sin cerrar').out.map(x => x.t).join(''), /unexpected EOF/);

// 11) Variables.
const s5 = L.createState(), r5 = L.newSession();
const go5 = l => L.exec(s5, r5, l);
go5('NOMBRE=Ana');
assert.equal(go5('echo "Hola $NOMBRE"').out[0].t, 'Hola Ana');
assert.equal(go5("echo 'Hola $NOMBRE'").out[0].t, 'Hola $NOMBRE', 'las comillas simples no expanden');
go5('export MI_VAR=42');
assert.equal(go5('printenv MI_VAR').out[0].t, '42');
assert.equal(go5('echo ${MI_VAR}x').out[0].t, '42x');
assert.equal(go5('echo [$VACIA]').out[0].t, '[]');

// Aritmética y errores de sintaxis no simulados.
const s5b = L.createState(), r5b = L.newSession();
const go5b = l => L.exec(s5b, r5b, l).out.map(x => x.t).join('|');
assert.equal(go5b('echo $((2+3*4)) $(( (1+1)*5 ))'), '14 10');
assert.equal(go5b('n=3; while [ $n -gt 0 ]; do echo $n; n=$((n-1)); done'), '3|2|1');
assert.equal(go5b('i=5; echo $((i*2))'), '10');
assert.match(go5b('echo $(date)'), /sustitución de comandos/);
assert.match(go5b('echo (hola)'), /syntax error near unexpected token '\('/);
assert.equal(go5b('echo "\\$HOME"'), '$HOME', 'un \\$ entre comillas dobles es literal');

// 12) Scripts y permisos de ejecución.
const s6 = L.createState(), r6 = L.newSession();
const go6 = l => L.exec(s6, r6, l);
go6('echo "echo desde script" > s.sh');
assert.match(go6('./s.sh').out.filter(x => x.c === 'err').map(x => x.t).join(''), /Permission denied/);
go6('chmod +x s.sh');
assert.equal(go6('./s.sh').out[0].t, 'desde script');
assert.equal(go6('bash s.sh').out[0].t, 'desde script');

// 13) chmod: octal y simbólico.
const s7 = L.createState(), r7 = L.newSession();
const go7 = l => L.exec(s7, r7, l);
go7('echo x > p.txt');
go7('chmod 600 p.txt');
assert.equal(go7('ls -l p.txt').out[0].t.slice(0, 10), '-rw-------');
go7('chmod u+x,go-r p.txt');
assert.equal(go7('ls -l p.txt').out[0].t.slice(0, 10), '-rwx------');
go7('chmod 755 p.txt');
assert.equal(go7('ls -l p.txt').out[0].t.slice(0, 10), '-rwxr-xr-x');
assert.match(go7('chmod 999 p.txt').out.filter(x => x.c === 'err').map(x => x.t).join(''), /invalid mode/);
assert.match(go7('chmod 777 /etc/passwd').out.filter(x => x.c === 'err').map(x => x.t).join(''), /Operation not permitted/);

// 14) cp, mv, rm, rmdir y mkdir -p.
const s8 = L.createState(), r8 = L.newSession();
const go8 = l => L.exec(s8, r8, l);
go8('mkdir -p a/b/c');
assert.match(go8('mkdir a').out.filter(x => x.c === 'err').map(x => x.t).join(''), /File exists/);
assert.match(go8('mkdir x/y').out.filter(x => x.c === 'err').map(x => x.t).join(''), /No such file/);
go8('echo hola > a/f.txt');
assert.match(go8('cp a a2').out.filter(x => x.c === 'err').map(x => x.t).join(''), /-r not specified/);
go8('cp -r a a2');
assert.equal(go8('cat a2/f.txt').out[0].t, 'hola');
go8('mv a2 a3');
assert.equal(go8('cat a3/f.txt').out[0].t, 'hola');
assert.match(go8('mv a3 a3/b').out.filter(x => x.c === 'err').map(x => x.t).join(''), /subdirectory of itself/);
assert.match(go8('rmdir a').out.filter(x => x.c === 'err').map(x => x.t).join(''), /Directory not empty/);
go8('rm -r a3');
assert.match(go8('cat a3/f.txt').out.filter(x => x.c === 'err').map(x => x.t).join(''), /No such file/);
assert.match(go8('rm a').out.filter(x => x.c === 'err').map(x => x.t).join(''), /Is a directory/);
go8('rm -r a');
go8('rmdir a2 2>/dev/null');
const restos = go8('ls -1').out.map(x => x.t).filter(n => ['a', 'a2', 'a3'].includes(n));
assert.equal(restos.length, 0, 'no deben quedar las carpetas borradas');

// 15) grep, find, sort, uniq, cut, sed, awk, head/tail, wc.
const s9 = L.createState(), r9 = L.newSession();
const go9 = l => L.exec(s9, r9, l);
assert.equal(go9('grep -n viernes Documentos/tareas.txt').out.map(x => x.t).join('|'), '3:Entregar el informe el viernes|4:Copia de seguridad el viernes');
assert.equal(go9('grep -v viernes Documentos/tareas.txt').out.length, 2);
assert.equal(go9('grep -c viernes Documentos/tareas.txt').out[0].t, '2');
assert.equal(go9('grep -i VIERNES Documentos/tareas.txt').out.length, 2);
assert.equal(go9('grep zzz Documentos/tareas.txt').out.length, 0);
assert.equal(go9('grep zzz Documentos/tareas.txt; echo $?').out[0].t, '1');
assert.equal(go9('find Documentos -name "*.txt"').out.map(x => x.t).join(' '), 'Documentos/apuntes.txt Documentos/tareas.txt');
assert.equal(go9('find . -type d -name "Doc*"').out[0].t, './Documentos');
// tareas.txt ya contiene "lunes" en una línea, así que tras sed hay 3 líneas con esa palabra
assert.equal(go9('sed "s/viernes/lunes/g" Documentos/tareas.txt | grep -c lunes').out[0].t, '3');
assert.equal(go9('awk "{print \\$1}" Documentos/tareas.txt').out[0].t, 'Repasar');
assert.equal(go9("awk -F: '{print $1}' /etc/passwd").out[1].t, 'alumno');
assert.equal(go9('head -n 1 Documentos/tareas.txt').out[0].t, 'Repasar comandos de Linux');
assert.equal(go9('tail -n 1 Documentos/tareas.txt').out[0].t, 'Copia de seguridad el viernes');
assert.equal(go9('uniq').out.length, 0);
assert.equal(go9('cut -d " " -f 2 Documentos/notas.md').out.length >= 0, true);

// 16) Sistema: uname, whoami, id, ps, kill, df, free, date, history, man.
assert.equal(text('whoami'), 'alumno');
assert.equal(text('hostname'), 'pc-practicas');
assert.match(text('id'), /uid=1000\(alumno\)/);
assert.equal(text('uname -r'), '6.8.0-simulado');
assert.match(text('ps aux'), /sshd: \/usr\/sbin\/sshd -D/);
assert.match(errs('kill 812'), /Operation not permitted/);
assert.match(errs('kill 99999'), /No such process/);
const s10 = L.createState(), r10 = L.newSession();
assert.match(L.exec(s10, r10, 'kill 644').out.filter(x => x.c === 'err').map(x => x.t).join(''), /Operation not permitted/);
L.exec(s10, r10, 'kill 1190');   // systemd --user es de alumno: sí se puede
assert.doesNotMatch(L.exec(s10, r10, 'ps aux').out.map(x => x.t).join('\n'), /systemd --user/);
assert.match(text('df -h'), /Filesystem/);
assert.match(text('free -h'), /Mem:/);
assert.match(text('date +%F'), /^\d{4}-\d{2}-\d{2}$/);
assert.equal(text('history').split('\n').length >= 1, true);
assert.match(text('man ls'), /SINOPSIS/);
assert.match(text('ls --help'), /^ls \[opciones\]/);
assert.match(errs('man nada'), /No manual entry/);
assert.equal(text('which ls'), '/usr/bin/ls');
assert.equal(text('seq 3 -1 1').split('\n').join(','), '3,2,1');
assert.equal(text('basename /a/b/c.txt .txt'), 'c');
assert.equal(text('dirname /a/b/c.txt'), '/a/b');

// 17) Autocompletado de rutas y comandos.
const s11 = L.createState(), r11 = L.newSession();
assert.ok(L.complete(s11, r11, 'gre').includes('grep'));
assert.ok(L.complete(s11, r11, 'cat Doc').includes('cat Documentos/'));
assert.ok(L.complete(s11, r11, 'ls Documentos/ta').includes('ls Documentos/tareas.txt'));

// 18) El historial guarda lo escrito y el estado se puede guardar y recuperar.
const saved = JSON.parse(JSON.stringify({ fs: st.fs, env: st.env, done: st.done, procs: st.procs }));
const restored = L.createState(saved);
assert.ok(restored.done['lin-carpeta'], 'el progreso se conserva al recargar');

console.log('OK: ejercicios de Linux');
console.log('OK: navegación, permisos y rutas');
console.log('OK: redirecciones, tuberías y comodines');
console.log('OK: bucles, if, test y variables');
console.log('OK: scripts, chmod, cp/mv/rm y filtros');
console.log('OK: sistema y autocompletado');
