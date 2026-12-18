// Pruebas de la red simulada (sim/topology.js), del trabajo cancelable (core/runtime.js)
// y de ping -t a través del motor de CMD. Ejecutar con: node test-red.js
'use strict';
const assert = require('assert');
const TOPO = require('./sim/topology.js');
const RT = require('./core/runtime.js');
const TE = require('./engine.js');

let fallos = 0;
function prueba(nombre, fn) {
  try { fn(); }
  catch (e) { fallos++; console.log('FALLO: ' + nombre + '\n  ' + e.message); }
}

const sana = () => TOPO.estadoInicial();

prueba('resolver: nombres de la tabla, localhost, nombre local y dominios', () => {
  const r = sana();
  assert.deepStrictEqual(TOPO.resolver('servidor-archivos', r), { ok: true, ip: '192.168.1.20' });
  assert.deepStrictEqual(TOPO.resolver('localhost', r), { ok: true, ip: '127.0.0.1' });
  assert.deepStrictEqual(TOPO.resolver('PC-PRACTICAS', r), { ok: true, ip: '192.168.1.35' });
  assert.strictEqual(TOPO.resolver('www.ejemplo.es', r).ip, '93.184.216.34');
  assert.strictEqual(TOPO.resolver('servidor', r).ok, false);
});

prueba('resolver: sin DNS no resuelve dominios, pero sí IPs y la red local', () => {
  const r = Object.assign(sana(), { dns: false });
  assert.deepStrictEqual(TOPO.resolver('www.ejemplo.es', r), { ok: false, motivo: 'dns' });
  assert.strictEqual(TOPO.resolver('192.168.1.20', r).ok, true);
});

prueba('ping: un equipo caído no responde; el resto sí', () => {
  const r = Object.assign(sana(), { caidos: ['192.168.1.20'] });
  const p = TOPO.ping('servidor-archivos', r, 2);
  assert.deepStrictEqual(p.respuestas, [{ ok: false }, { ok: false }]);
  assert.strictEqual(TOPO.ping('impresora', r, 1).respuestas[0].ok, true);
});

prueba('ping: sin puerta de enlace, Internet no responde pero la red local sí', () => {
  const r = Object.assign(sana(), { puerta: false });
  assert.strictEqual(TOPO.ping('www.ejemplo.es', r, 1).respuestas[0].ok, false);
  assert.strictEqual(TOPO.ping('impresora', r, 1).respuestas[0].ok, true);
});

prueba('ping: las latencias son estables (mismas fórmulas que antes)', () => {
  // 127.0.0.1 siempre 1 ms; el resto entre 12 y 20 ms
  assert.strictEqual(TOPO.latencia('127.0.0.1', 0), 1);
  for (let i = 0; i < 10; i++) {
    const ms = TOPO.latencia('93.184.216.34', i);
    assert.ok(ms >= 12 && ms <= 20, 'latencia fuera de rango: ' + ms);
  }
});

prueba('traza: la puerta de enlace es el primer salto; si cae el DNS el nombre no resuelve', () => {
  const t = TOPO.traza('www.ejemplo.es', sana());
  assert.strictEqual(t.saltos[0].ip, '192.168.1.1');
  assert.strictEqual(t.saltos[t.saltos.length - 1].ip, '93.184.216.34');
  assert.ok(TOPO.traza('www.ejemplo.es', Object.assign(sana(), { dns: false })).error === 'dns');
});

prueba('runtime: el trabajo emite una línea por paso y termina con su cierre', () => {
  let n = 0;
  const j = new RT.Trabajo({ paso: i => ({ lineas: ['paso ' + i], fin: i === 2 }), cierre: k => ['fin tras ' + k] });
  assert.deepStrictEqual(j.avanzar(), { lineas: ['paso 0'], fin: false });
  assert.deepStrictEqual(j.avanzar(), { lineas: ['paso 1'], fin: false });
  assert.deepStrictEqual(j.avanzar(), { lineas: ['paso 2', 'fin tras 3'], fin: true });
  assert.deepStrictEqual(j.avanzar(), { lineas: [], fin: true });
  n++;
});

prueba('runtime: Ctrl+C (cancelar) corta antes del siguiente paso y muestra ^C y el cierre', () => {
  let pasos = 0;
  const j = new RT.Trabajo({ paso: i => { pasos++; return { lineas: ['x' + i], fin: false }; }, cierre: () => ['cerrado'] });
  j.avanzar(); j.avanzar();
  const x = j.cancelar();
  assert.deepStrictEqual(x, { lineas: ['^C', 'cerrado'], fin: true });
  assert.strictEqual(pasos, 2, 'no debe ejecutar más pasos tras cancelar');
  assert.ok(j.token.cancelado);
});

prueba('runtime: un token cancelado antes del primer paso no ejecuta ninguno', () => {
  let pasos = 0;
  const RT2 = new RT.Token(); RT2.cancelar();
  const j = new RT.Trabajo({ paso: () => { pasos++; return { lineas: ['x'], fin: false }; }, token: RT2 });
  assert.deepStrictEqual(j.avanzar(), { lineas: ['^C'], fin: true });
  assert.strictEqual(pasos, 0);
});

// ----- ping -t a través del motor de CMD -----
const st = TE.createState();
const se = TE.newSession('cmd');
const texto = r => r.out.map(l => l.t).join('\n');

prueba('ping -n sigue mostrando la salida de siempre (con estadísticas)', () => {
  const r = TE.exec(st, se, 'ping -n 2 servidor-archivos');
  assert.strictEqual(r.job, null);
  assert.ok(/Respuesta desde 192\.168\.1\.20/.test(texto(r)), texto(r));
  assert.ok(/Paquetes: enviados = 2, recibidos = 2, perdidos = 0/.test(texto(r)), texto(r));
});

prueba('ping -n a un equipo caído muestra la pérdida de paquetes', () => {
  st.red = Object.assign(TOPO.estadoInicial(), { caidos: ['192.168.1.20'] });
  const r = TE.exec(st, se, 'ping -n 2 servidor-archivos');
  assert.ok(/Tiempo de espera agotado/.test(texto(r)), texto(r));
  assert.ok(/recibidos = 0, perdidos = 2/.test(texto(r)), texto(r));
  st.red = undefined;
});

prueba('ping -t devuelve un trabajo; Ctrl+C lo para con estadísticas', () => {
  const r = TE.exec(st, se, 'ping -t localhost');
  assert.ok(r.job, 'debe devolver un trabajo');
  assert.strictEqual(r.job.intervaloMs, 1000);
  const a = r.job.avanzar();
  assert.ok(a.lineas.some(l => /Respuesta desde 127\.0\.0\.1/.test(l)), JSON.stringify(a));
  const b = r.job.cancelar();
  assert.strictEqual(b.lineas[0], '^C');
  assert.ok(b.lineas.some(l => /Estadísticas de ping para 127\.0\.0\.1/.test(l)), JSON.stringify(b));
  assert.ok(b.lineas.some(l => /Paquetes: enviados = 1, recibidos = 1/.test(l)), JSON.stringify(b));
});

prueba('ping a un host desconocido sigue dando el mensaje de error', () => {
  const r = TE.exec(st, se, 'ping -t servidor');
  assert.strictEqual(r.job, null);
  assert.ok(/no pudo encontrar el host servidor/.test(texto(r)), texto(r));
});

// ----- comandos de red de CMD, PowerShell y Linux -----
const LE = require('./linux.js');
const texto2 = r => r.out.map(l => l.t).join('\n');
const nuevoCmd = () => ({ st: TE.createState(), se: TE.newSession('cmd') });
const nuevoPs = () => ({ st: TE.createState(), se: TE.newSession('ps') });

prueba('bash ping -c: respuestas y estadísticas; equipo caído = 100% de pérdida', () => {
  const l = LE.createState(), s = LE.newSession();
  const ok = LE.exec(l, s, 'ping -c 2 servidor-archivos');
  assert.ok(/64 bytes from servidor-archivos \(192\.168\.1\.20\)/.test(texto2(ok)), texto2(ok));
  assert.ok(/2 packets transmitted, 2 received, 0% packet loss/.test(texto2(ok)), texto2(ok));
  l.red = TOPO.estadoInicial({ caidos: ['192.168.1.20'] });
  const mal = LE.exec(l, s, 'ping -c 2 servidor-archivos');
  assert.ok(/2 packets transmitted, 0 received, 100% packet loss/.test(texto2(mal)), texto2(mal));
});

prueba('bash ping: nombre desconocido y DNS caído', () => {
  const l = LE.createState(), s = LE.newSession();
  assert.ok(/Name or service not known/.test(texto2(LE.exec(l, s, 'ping -c 1 nohaynada'))));
  l.red = TOPO.estadoInicial({ dns: false });
  assert.ok(/Temporary failure in name resolution/.test(texto2(LE.exec(l, s, 'ping -c 1 www.ejemplo.es'))));
});

prueba('bash ping sin -c es un trabajo: Ctrl+C muestra la estadística', () => {
  const l = LE.createState(), s = LE.newSession();
  const r = LE.exec(l, s, 'ping localhost');
  assert.ok(r.job, 'debe devolver un trabajo');
  r.job.avanzar();
  const fin = r.job.cancelar();
  assert.ok(fin.lineas.includes('^C'), JSON.stringify(fin));
  assert.ok(fin.lineas.some(x => /--- localhost ping statistics ---/.test(x)), JSON.stringify(fin));
});

prueba('ip a: la interfaz caída aparece como DOWN y sin dirección', () => {
  const l = LE.createState(), s = LE.newSession();
  assert.ok(/inet 192\.168\.1\.35\/24/.test(texto2(LE.exec(l, s, 'ip a'))));
  l.red = TOPO.estadoInicial({ interfaz: false });
  const t = texto2(LE.exec(l, s, 'ip a'));
  assert.ok(/state DOWN/.test(t) && !/inet 192\.168\.1\.35/.test(t), t);
});

prueba('traceroute y nslookup de bash reflejan el fallo de la puerta y del DNS', () => {
  const l = LE.createState(), s = LE.newSession();
  l.red = TOPO.estadoInicial({ puerta: false });
  assert.ok(/traceroute to www\.ejemplo\.es/.test(texto2(LE.exec(l, s, 'traceroute www.ejemplo.es'))));
  assert.ok(/\* \* \*/.test(texto2(LE.exec(l, s, 'traceroute www.ejemplo.es'))));
  l.red = TOPO.estadoInicial({ dns: false });
  assert.ok(/connection timed out/.test(texto2(LE.exec(l, s, 'nslookup www.ejemplo.es'))));
  const sano = LE.createState();
  assert.ok(/Address: 93\.184\.216\.34/.test(texto2(LE.exec(sano, s, 'nslookup www.ejemplo.es'))));
});

prueba('netstat de bash: la conexión al servidor desaparece cuando cae', () => {
  const l = LE.createState(), s = LE.newSession();
  assert.ok(/192\.168\.1\.20:445/.test(texto2(LE.exec(l, s, 'netstat'))));
  l.red = TOPO.estadoInicial({ caidos: ['192.168.1.20'] });
  assert.ok(!/192\.168\.1\.20:445/.test(texto2(LE.exec(l, s, 'netstat'))));
});

prueba('CMD tracert, nslookup y netstat', () => {
  const { st, se } = nuevoCmd();
  assert.ok(/Traza completa\./.test(texto2(TE.exec(st, se, 'tracert www.ejemplo.es'))));
  assert.ok(/Address:  93\.184\.216\.34/.test(texto2(TE.exec(st, se, 'nslookup www.ejemplo.es'))));
  assert.ok(/ESTABLISHED/.test(texto2(TE.exec(st, se, 'netstat'))));
});

prueba('attrib +r impide escribir hasta que se quita con -r', () => {
  const { st, se } = nuevoCmd();
  const a = texto2(TE.exec(st, se, 'attrib +r Documentos\\tareas.txt'));
  assert.ok(/ R/.test(a), a);
  assert.ok(/Acceso denegado/.test(texto2(TE.exec(st, se, 'echo nuevo> Documentos\\tareas.txt'))));
  TE.exec(st, se, 'attrib -r Documentos\\tareas.txt');
  assert.strictEqual(texto2(TE.exec(st, se, 'echo nuevo> Documentos\\tareas.txt')), '');
});

prueba('PowerShell: Stop-Process quita el proceso y no deja detener los del sistema', () => {
  const { st, se } = nuevoPs();
  assert.ok(/Acceso denegado/.test(texto2(TE.exec(st, se, 'Stop-Process -Name csrss'))));
  TE.exec(st, se, 'Stop-Process -Name explorer');
  assert.ok(!/explorer/.test(texto2(TE.exec(st, se, 'Get-Process'))));
  assert.ok(/No se encuentra ningún proceso/.test(texto2(TE.exec(st, se, 'Stop-Process -Name explorer'))));
});

prueba('PowerShell: Test-Connection, Resolve-DnsName y un equipo caído', () => {
  const { st, se } = nuevoPs();
  assert.ok(/192\.168\.1\.20/.test(texto2(TE.exec(st, se, 'Test-Connection servidor-archivos -Count 1'))));
  assert.ok(/No existe el dominio/.test(texto2(TE.exec(st, se, 'Resolve-DnsName nohaynada'))));
  st.red = TOPO.estadoInicial({ caidos: ['192.168.1.20'] });
  assert.ok(/Se agotó el tiempo de espera/.test(texto2(TE.exec(st, se, 'Test-Connection servidor-archivos -Count 1'))));
});

prueba('ipconfig muestra los medios desconectados si la interfaz está caída', () => {
  const { st, se } = nuevoCmd();
  st.red = TOPO.estadoInicial({ interfaz: false });
  assert.ok(/medios desconectados/.test(texto2(TE.exec(st, se, 'ipconfig'))));
});

if (fallos) { console.log(fallos + ' prueba(s) fallaron.'); process.exit(1); }
console.log('OK: red simulada, trabajos cancelables y ping -t.');
