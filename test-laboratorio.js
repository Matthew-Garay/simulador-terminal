// Pruebas del laboratorio de servidor: nginx, systemctl, journalctl, ss, nmap y los filtros de find.
// Ejecutar con: node test-laboratorio.js
'use strict';
const assert = require('assert');
const LE = require('./linux.js');
const LAB = require('./sim/laboratorio.js');

let fallos = 0;
function prueba(nombre, fn) {
  try { fn(); }
  catch (e) { fallos++; console.log('FALLO: ' + nombre + '\n  ' + e.message); }
}
const texto = r => r.out.map(l => l.t).join('\n');
const srv = () => ({ st: LE.createStateServidor(), se: LE.newSession() });

prueba('nginxSintaxis: detecta la directiva desconocida y su línea', () => {
  const conf = 'events {\n}\n\nhttp {\n  server {\n    listn 80;\n  }\n}\n';
  assert.deepStrictEqual(LAB.nginxSintaxis(conf), { linea: 6, directiva: 'listn' });
  assert.strictEqual(LAB.nginxSintaxis(conf.replace('listn', 'listen')), null);
});

prueba('systemctl status muestra el fallo; no necesita sudo', () => {
  const { st, se } = srv();
  const r = LE.exec(st, se, 'systemctl status nginx');
  assert.ok(/Active: failed/.test(texto(r)), texto(r));
  assert.strictEqual(r.out.length > 0, true);
});
prueba('systemctl restart sin sudo pide autenticación', () => {
  const { st, se } = srv();
  assert.ok(/Interactive authentication required/.test(texto(LE.exec(st, se, 'systemctl restart nginx'))));
});
prueba('sudo systemctl restart falla mientras la configuración tenga el error', () => {
  const { st, se } = srv();
  assert.ok(/Job for nginx\.service failed/.test(texto(LE.exec(st, se, 'sudo systemctl restart nginx'))));
  assert.strictEqual(st.servicios.nginx.estado, 'failed');
});
prueba('el incidente se resuelve corrigiendo la línea y reiniciando', () => {
  const { st, se } = srv();
  LE.exec(st, se, 'sudo sed -i \'s/listn/listen/\' /etc/nginx/nginx.conf');
  assert.ok(/listen 80;/.test(texto(LE.exec(st, se, 'cat /etc/nginx/nginx.conf'))));
  LE.exec(st, se, 'sudo systemctl restart nginx');
  assert.strictEqual(st.servicios.nginx.estado, 'active');
  assert.strictEqual(LE.exec(st, se, 'systemctl is-active nginx').out[0].t, 'active');
});
prueba('systemctl en el PC responde que no hay systemd', () => {
  const st = LE.createState(), se = LE.newSession();
  assert.ok(/System has not been booted with systemd/.test(texto(LE.exec(st, se, 'systemctl status nginx'))));
});
prueba('auth.log es legible solo con sudo', () => {
  const { st, se } = srv();
  assert.ok(/Permission denied/.test(texto(LE.exec(st, se, 'grep Failed /var/log/auth.log'))));
  assert.strictEqual(texto(LE.exec(st, se, 'sudo grep -c "from 203.0.113.45" /var/log/auth.log')), '38');
});
prueba('journalctl -u nginx -p err muestra el error de configuración', () => {
  const { st, se } = srv();
  assert.ok(/unknown directive "listn"/.test(texto(LE.exec(st, se, 'sudo journalctl -u nginx -p err'))));
});
prueba('ss -tulnp sólo muestra puertos en escucha de servicios activos', () => {
  const { st, se } = srv();
  const t = texto(LE.exec(st, se, 'ss -tulnp'));
  assert.ok(/:22 /.test(t) && !/:80 /.test(t), t);
  LE.exec(st, se, 'sudo sed -i \'s/listn/listen/\' /etc/nginx/nginx.conf');
  LE.exec(st, se, 'sudo systemctl restart nginx');
  assert.ok(/:80 /.test(texto(LE.exec(st, se, 'ss -tulnp'))));
});
prueba('nmap: db01 expone mysql en 3306 además de ssh', () => {
  const { st, se } = srv();
  const t = texto(LE.exec(st, se, 'nmap 192.168.56.20'));
  assert.ok(/3306\/tcp\s+open\s+mysql/.test(t), t);
  assert.ok(/22\/tcp\s+open\s+ssh/.test(t), t);
});
prueba('nmap -sn sobre la red del laboratorio encuentra 4 equipos', () => {
  const { st, se } = srv();
  const t = texto(LE.exec(st, se, 'nmap -sn 192.168.56.0/24'));
  assert.ok(/4 hosts up/.test(t), t);
  assert.ok(/db01 \(192\.168\.56\.20\)/.test(t), t);
});
prueba('nmap a una IP fuera del laboratorio no responde', () => {
  const { st, se } = srv();
  assert.ok(/Host seems down/.test(texto(LE.exec(st, se, 'nmap 8.8.8.8'))));
});
prueba('nmap con puertos no válidos y sin objetivo', () => {
  const { st, se } = srv();
  assert.ok(/invalid port specification/.test(texto(LE.exec(st, se, 'nmap -p abc 192.168.56.20'))));
  assert.ok(/No targets were specified/.test(texto(LE.exec(st, se, 'nmap'))));
});
prueba('find -size filtra por tamaño', () => {
  const { st, se } = srv();
  LE.exec(st, se, 'echo "x" > /home/alumno/pequeno.txt');
  const grandes = texto(LE.exec(st, se, 'find /home/alumno -size +1k'));
  assert.ok(!/pequeno\.txt/.test(grandes), grandes);
  const pequenos = texto(LE.exec(st, se, 'find /home/alumno -name pequeno.txt -size -1k'));
  assert.ok(/pequeno\.txt/.test(pequenos), pequenos);
});
prueba('find -perm por modo exacto y por bits', () => {
  const { st, se } = srv();
  const exacto = texto(LE.exec(st, se, 'find /home/alumno/Documentos -perm 644'));
  assert.ok(/tareas\.txt/.test(exacto), exacto);
  // nginx.conf es 644: el propietario tiene escritura (bit 200) y el grupo no (bit 020).
  assert.ok(/nginx\.conf/.test(texto(LE.exec(st, se, 'find /etc/nginx -perm -200'))));
  assert.strictEqual(texto(LE.exec(st, se, 'find /etc/nginx -perm -020')), '');
});
prueba('find -user filtra por dueño', () => {
  const { st, se } = srv();
  assert.ok(/nginx\.conf/.test(texto(LE.exec(st, se, 'find /etc -user root -name nginx.conf'))));
  assert.strictEqual(texto(LE.exec(st, se, 'find /etc -user alumno -name nginx.conf')), '');
});

// Pruebas de escenarios sobre servicios (tipo "servicio") y consola srv.
const ESC = require('./core/escenarios.js');
prueba('validar acepta srv y la prueba servicio', () => {
  const base = { id: 'x', titulo: 'x', objetivo: 'x', pistas: ['a', 'b', 'c'], solucion: ['systemctl restart nginx'], consola: 'srv', pruebas: [{ tipo: 'servicio', nombre: 'nginx', estado: 'active' }] };
  assert.strictEqual(ESC.validar(base), null, ESC.validar(base));
  const malo = { ...base, pruebas: [{ tipo: 'servicio', nombre: 'nginx', estado: 'raro' }] };
  assert.ok(ESC.validar(malo));
});
prueba('la prueba servicio compara con el estado de los servicios', () => {
  const p = { tipo: 'servicio', nombre: 'nginx', estado: 'active' };
  assert.strictEqual(ESC.comprobar(p, null, 'srv', { servicios: { nginx: { estado: 'active' } } }), null);
  assert.ok(ESC.comprobar(p, null, 'srv', { servicios: { nginx: { estado: 'failed' } } }));
  assert.ok(ESC.comprobar(p, null, 'srv', {}));
});
prueba('importar un disco srv con servicios inventados los descarta', () => {
  const LE2 = require('./linux.js');
  const s = LE2.createStateServidor({ fs: LE2.createStateServidor().fs, servicios: { nginx: { estado: 'quemado' }, sshd: { estado: 'inactive' }, otro: { estado: 'active' } } });
  assert.deepStrictEqual(s.servicios, { nginx: { estado: 'failed' }, sshd: { estado: 'inactive' } });
});

// Retos del servidor: cada solución completa su reto; en el PC no se completa ninguno.
prueba('retos del servidor: cada solución los completa', () => {
  const st = LE.createStateServidor(), se = LE.newSession(true);
  assert.deepStrictEqual(LE.checkExercises(st), []);
  for (const ex of LE.EXERCISES_SERVIDOR) {
    LE.exec(st, se, ex.lin);
    LE.checkExercises(st);
    assert.ok(st.done[ex.id], `no se completó ${ex.id} con «${ex.lin}»`);
  }
  assert.strictEqual(Object.keys(st.done).length, LE.EXERCISES_SERVIDOR.length);
});
prueba('los retos del servidor no se completan desde el PC', () => {
  const st = LE.createState(), se = LE.newSession();
  LE.exec(st, se, 'sudo grep Failed /var/log/auth.log > fallidos.txt');
  assert.deepStrictEqual(LE.checkExercises(st).filter(id => id.startsWith('srv-')), []);
});

if (fallos) { console.log(fallos + ' prueba(s) fallaron.'); process.exit(1); }
console.log('OK: nginx, systemctl, journalctl, ss, nmap y filtros de find del laboratorio.');
