// node test-herramientas.js — comandos nuevos: huellas SHA-256, diff, fc, tar, curl, findstr, taskkill...
// El SHA-256 se compara con el de Node (crypto) y la salida de diff con el formato del diff real.
const assert = require('assert');
const crypto = require('crypto');
const H = require('./core/herramientas.js');
const L = require('./sim/laboratorio.js');
const TOPO = require('./sim/topology.js');
const TE = require('./engine.js');
const LE = require('./linux.js');

const ref = s => crypto.createHash('sha256').update(s, 'utf8').digest('hex');

// ---------- núcleo ----------
for (const n of [0, 1, 3, 55, 56, 57, 63, 64, 65, 119, 120, 128, 1000, 5000]) {
  const s = 'x'.repeat(n) + 'é ñ';
  assert.strictEqual(H.sha256(s), ref(s), `sha256 de ${n} caracteres`);
}
assert.strictEqual(H.sha256('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');

const A = ['uno', 'dos', 'tres', 'cuatro', 'cinco'];
const B = ['uno', 'dos x', 'tres', 'seis', 'cinco', 'siete'];
assert.deepStrictEqual(H.diffNormal(A, A), []);
assert.deepStrictEqual(H.diffNormal(A, B), ['2c2', '< dos', '---', '> dos x', '4c4', '< cuatro', '---', '> seis', '5a6', '> siete']);
assert.deepStrictEqual(H.diffNormal(['a', 'b', 'c'], ['a', 'c']), ['2d1', '< b']);
assert.deepStrictEqual(H.diffNormal(['a'], ['a', 'b', 'c']), ['1a2,3', '> b', '> c']);

assert.deepStrictEqual(H.fcSalida(A, A, 'x', 'y'), { lineas: ['Comparando archivos x y y', 'FC: no se encontraron diferencias'], iguales: true });
const fc = H.fcSalida(['a', 'b'], ['a', 'c'], 'x.txt', 'y.txt');
assert.strictEqual(fc.iguales, false);
assert.deepStrictEqual(fc.lineas, ['Comparando archivos x.txt y y.txt', '***** x.txt', 'b', '***** y.txt', 'c', '*****']);

const paquete = H.empaquetar([{ ruta: 'a', d: 1, x: '' }, { ruta: 'a/b.txt', d: 0, x: 'hola\n' }]);
assert.strictEqual(H.leerArchivo(paquete).length, 2);
assert.strictEqual(H.leerArchivo('texto cualquiera'), null);
assert.strictEqual(H.leerArchivo('SIMTERM-ARCHIVO 1\n{no json'), null);

// ---------- red del laboratorio ----------
const web = { servicios: { nginx: { estado: 'active' } }, paginaWeb: '<h1>web01</h1>\n' };
const ok = L.peticion('http://192.168.56.10/', { desdeLab: true, ...web });
assert.strictEqual(ok.ok, true);
assert.strictEqual(ok.codigo, 200);
assert.strictEqual(ok.cuerpo, '<h1>web01</h1>\n');
assert.match(L.curl(['-I', '192.168.56.10'], { desdeLab: true, ...web }).salida, /^HTTP\/1\.1 200 OK/);
assert.match(L.curl(['192.168.56.10'], { desdeLab: true, servicios: { nginx: { estado: 'failed' } } }).error, /Connection refused/);
assert.match(L.curl(['http://192.168.56.10'], { desdeLab: false }).error, /No route to host/);
assert.match(L.curl(['http://localhost'], { desdeLab: false }).error, /Connection refused/);
assert.strictEqual(L.curl(['-s', 'http://localhost'], { desdeLab: true, ...web }).salida, '<h1>web01</h1>\n');
assert.strictEqual(L.curl(['http://192.168.56.10/no'], { desdeLab: true, ...web }).codigo, 0);
assert.match(L.curl(['example.com'], { desdeLab: false, dns: true }).error, /Sin salida a Internet/);
assert.match(L.curl(['example.com'], { desdeLab: false, dns: false }).error, /Could not resolve host/);
assert.strictEqual(L.curl(['-o', 'x.html', 'http://192.168.56.10'], { desdeLab: true, ...web }).archivo, 'x.html');

// El PC no tiene ruta a la red del laboratorio; el servidor sí está dentro.
const redPc = TOPO.estadoInicial();
assert.strictEqual(TOPO.alcanzable('192.168.56.10', redPc), false);
assert.strictEqual(TOPO.alcanzable('192.168.56.10', { ...TOPO.estadoInicial(), enLab: true }), true);
assert.strictEqual(TOPO.alcanzable('8.8.8.8', redPc), true);

// ---------- Linux ----------
function linea(st, se, cmd) { return LE.exec(st, se, cmd).out.map(o => o.t).join('\n'); }
{
  const st = LE.createState(), se = LE.newSession();
  const txt = 'Apuntes de Linux\n- pwd: dónde estoy\n- ls: qué hay aquí\n- cd: cambiar de carpeta\n- cat: leer un archivo\n';
  assert.strictEqual(linea(st, se, 'sha256sum Documentos/apuntes.txt').split('  ')[0], ref(txt));
  assert.match(linea(st, se, 'sha256sum nope.txt'), /No such file or directory/);
  assert.strictEqual(linea(st, se, 'diff Documentos/apuntes.txt Documentos/apuntes.txt; echo rc=$?'), 'rc=0');
  assert.match(linea(st, se, 'diff -q Documentos/apuntes.txt Documentos/tareas.txt; echo rc=$?'), /Files Documentos\/apuntes\.txt and Documentos\/tareas\.txt differ\nrc=1/);
  assert.match(linea(st, se, 'diff Documentos/apuntes.txt Documentos/tareas.txt; echo rc=$?'), /1,5c1,4[\s\S]*rc=1$/);

  // tar: crear, listar, extraer y comprobar el contenido
  linea(st, se, 'tar -cf copia.tar Documentos');
  assert.match(linea(st, se, 'tar -tf copia.tar'), /Documentos\/apuntes\.txt/);
  linea(st, se, 'tar -xf copia.tar -C proyectos');
  assert.strictEqual(linea(st, se, 'cat proyectos/Documentos/apuntes.txt'), txt.replace(/\n$/, ''));
  assert.match(linea(st, se, 'tar -tf apuntes.txt'), /Cannot open|does not look/);

  // permisos: sin root no se puede regalar un archivo; con sudo sí
  assert.match(linea(st, se, 'chown root Documentos/tareas.txt'), /Operation not permitted/);
  assert.strictEqual(linea(st, se, 'sudo chown alumno Documentos/tareas.txt; echo rc=$?'), 'rc=0');

  // procesos: pkill sin coincidencias no dice nada y devuelve 1; los de root no se matan
  assert.strictEqual(linea(st, se, 'pkill noexiste; echo rc=$?'), 'rc=1');
  assert.match(linea(st, se, 'pkill -f systemd; echo rc=$?'), /Operation not permitted[\s\S]*rc=1/);
  assert.match(linea(st, se, 'top -b -n 1'), /PID USER[\s\S]*1024 root/);

  assert.match(linea(st, se, 'ifconfig eth0'), /inet 192.168.1.35 {2}netmask 255.255.255.0/);
  assert.match(linea(st, se, 'ifconfig wlan0'), /Device not found/);
  assert.strictEqual(linea(st, se, 'dig +short example.com').length > 0, true);
  assert.match(linea(st, se, 'dig web01'), /NXDOMAIN/);
  assert.strictEqual(linea(st, se, 'lsb_release -rs'), '24.04');
  assert.match(linea(st, se, 'lsb_release -a'), /Codename:\tnoble/);
  assert.match(linea(st, se, 'curl -I http://web01'), /No route to host/);
}
{
  const st = LE.createStateServidor({}), se = LE.newSession(true);
  const sal = cmd => linea(st, se, cmd);
  assert.match(sal('curl -I http://web01'), /Connection refused/); // nginx arranca caído
  sal("sudo sed -i 's/listn/listen/' /etc/nginx/nginx.conf && sudo systemctl restart nginx");
  assert.match(sal('curl -I http://web01'), /^HTTP\/1\.1 200 OK/m);
  assert.strictEqual(sal('curl -s http://localhost'), '<h1>web01</h1>');
  assert.match(sal('dig web01'), /NXDOMAIN/);
  assert.match(sal('ifconfig eth0'), /inet 192\.168\.56\.10/);
}

// ---------- CMD ----------
{
  const st = TE.createState(), se = TE.newSession('cmd');
  const sal = cmd => TE.exec(st, se, cmd).out.map(o => o.t).join('\n');
  sal('cd Documentos');
  assert.strictEqual(sal('findstr /n /i "entregar" tareas.txt'), '3:Entregar el informe el viernes');
  assert.match(sal('type tareas.txt | findstr /v /i entregar'), /Repasar comandos de CMD\nPracticar PowerShell[^\n]*\nCopia/);
  assert.match(sal('findstr x nada.txt'), /no se puede abrir nada\.txt/);
  assert.match(sal('fc apuntes.txt tareas.txt'), /\*\*\*\*\* apuntes\.txt/);
  assert.match(sal('fc apuntes.txt apuntes.txt'), /no se encontraron diferencias/);
  const hash = sal('certutil -hashfile apuntes.txt SHA256').split('\n')[1];
  assert.strictEqual(hash.replace(/ /g, ''), ref('Apuntes de terminal\n- dir / Get-ChildItem: lista archivos\n- cd / Set-Location: cambia de carpeta\n- type / Get-Content: muestra un archivo\n'));
  assert.match(sal('certutil -hashfile nope.txt'), /0x80070002/);
  assert.match(sal('icacls apuntes.txt'), /PC-PRACTICAS\\Alumno:\(I\)\(F\)/);
  sal('cd ..');
  assert.match(sal('xcopy Documentos Copia /E'), /3 archivo\(s\) copiado\(s\)/);
  assert.match(sal('robocopy Documentos Respaldo /E /L'), /Archivos : 3 listados/);
  assert.match(sal('wmic os get Caption,Version'), /Microsoft Windows 11 Pro\s+10\.0\.22631/);
  assert.match(sal('wmic foo get x'), /Alias no válido/);
  assert.match(sal('taskkill /PID 652'), /Acceso denegado/);
  assert.match(sal('taskkill /IM noexiste.exe'), /no se encuentra/);
  assert.match(sal('taskkill /IM notepad.exe'), /CORRECTO: el proceso "notepad\.exe"/);
  assert.match(sal('curl -I http://web01'), /No route to host/);
  assert.strictEqual(sal('curl -s http://web01'), '');
}

// ---------- PowerShell ----------
{
  const st = TE.createState(), se = TE.newSession('ps');
  const sal = cmd => TE.exec(st, se, cmd).out.map(o => o.t).join('\n');
  const hash = sal('Get-FileHash Documentos\\apuntes.txt').split('\n').find(l => /^SHA256/.test(l)).split(/\s+/)[1];
  assert.strictEqual(hash, ref('Apuntes de terminal\n- dir / Get-ChildItem: lista archivos\n- cd / Set-Location: cambia de carpeta\n- type / Get-Content: muestra un archivo\n').toUpperCase());
  assert.match(sal('Get-ComputerInfo'), /CsName\s+: PC-PRACTICAS/);
  assert.match(sal('Get-PSDrive'), /C\s+238\.20/);
  assert.match(sal('Test-NetConnection 192.168.56.10 -Port 80'), /PingSucceeded\s+: False[\s\S]*TcpTestSucceeded\s+: False/);
  assert.match(sal('Test-NetConnection 8.8.8.8'), /PingSucceeded\s+: True/);
  assert.match(sal('Invoke-RestMethod http://web01'), /No es posible conectar/);
  assert.match(sal('Get-Acl Documentos\\apuntes.txt'), /Owner\s+: PC-PRACTICAS\\Alumno/);
  assert.strictEqual(sal('Compress-Archive -Path Documentos -DestinationPath copia.zip'), '');
  assert.match(sal('Expand-Archive -Path copia.zip -DestinationPath restaurada; Get-Content restaurada\\Documentos\\tareas.txt'), /Repasar comandos de CMD/);
  assert.match(sal('Get-Content Documentos\\tareas.txt | findstr /i entregar'), /^Entregar el informe el viernes$/m);
  assert.match(sal('ipconfig | findstr IPv4'), /192\.168\.1\.35/);
  assert.match(sal('Expand-Archive -Path Documentos\\apuntes.txt -DestinationPath x'), /no es un archivo comprimido válido/);
}

console.log('test-herramientas: todo correcto');
