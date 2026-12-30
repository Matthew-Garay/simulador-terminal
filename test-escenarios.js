// Pruebas de los escenarios (scenarios/*.json) con el motor real de CMD, PowerShell y Linux.
// Comprueba que cada reto se monta, que no se resuelve solo y que su solución lo resuelve.
// Ejecutar con: node test-escenarios.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const ESC = require('./core/escenarios.js');
const TE = require('./engine.js');
const LE = require('./linux.js');

let fallos = 0;
function prueba(nombre, fn) {
  try { fn(); }
  catch (e) { fallos++; console.log('FALLO: ' + nombre + '\n  ' + e.message); }
}

const carpeta = path.join(__dirname, 'scenarios');
const indice = JSON.parse(fs.readFileSync(path.join(carpeta, 'indice.json'), 'utf8'));
const escenarios = indice.map(f => JSON.parse(fs.readFileSync(path.join(carpeta, f), 'utf8')));

// Disco limpio y sesión de la consola del escenario.
function entorno(consola) {
  if (consola === 'srv') {
    const estado = LE.createStateServidor(), se = LE.newSession();
    return { estado, ejecutar: l => LE.exec(estado, se, l), fs: () => estado.fs };
  }
  if (consola === 'lin') {
    const estado = LE.createState(), se = LE.newSession();
    return { estado, ejecutar: l => LE.exec(estado, se, l), fs: () => estado.fs };
  }
  const estado = TE.createState(), se = TE.newSession(consola);
  return { estado, ejecutar: l => TE.exec(estado, se, l), fs: () => estado.fs };
}

// Precondiciones: lo que el reto necesita antes de que el alumno haga nada.
const precondiciones = {
  'limpiar-temporales': (e) => {
    assert.strictEqual(ESC.comprobar({ tipo: 'existe', ruta: 'C:\\Users\\Alumno\\AppData\\Local\\Temp\\sesion1.tmp' }, e.fs(), 'cmd'), null);
    assert.strictEqual(ESC.comprobar({ tipo: 'existe', ruta: 'C:\\Users\\Alumno\\AppData\\Local\\Temp\\cache.tmp' }, e.fs(), 'cmd'), null);
  },
  'respaldar-archivos': (e) => {
    assert.ok(ESC.comprobar({ tipo: 'existe', ruta: 'C:\\Users\\Alumno\\Respaldo' }, e.fs(), 'ps'), 'Respaldo no debe existir al empezar');
  },
  'buscar-errores-logs': (e) => {
    assert.strictEqual(ESC.comprobar({ tipo: 'existe', ruta: '/home/alumno/logs/app.log' }, e.fs(), 'lin'), null);
  },
  'diagnosticar-corte-red': (e) => {
    assert.strictEqual(e.estado.red.puerta, false, 'la puerta de enlace debe estar cortada');
    assert.strictEqual(e.estado.red.interfaz, true, 'la interfaz debe estar activa (el fallo es de Internet)');
  },
  'incidente-espacio-tmp': (e) => {
    assert.strictEqual(ESC.comprobar({ tipo: 'existe', ruta: '/home/alumno/tmp/sesion.tmp' }, e.fs(), 'lin'), null);
  },
  'incidente-nginx-caido': (e) => {
    assert.strictEqual(e.estado.servicios.nginx.estado, 'failed', 'nginx debe estar caído al empezar');
  },
  'incidente-fuerza-bruta': (e) => {
    assert.strictEqual(ESC.comprobar({ tipo: 'existe', ruta: '/var/log/auth.log' }, e.fs(), 'srv'), null);
  },
  'incidente-reconocimiento': (e) => {
    assert.strictEqual(ESC.comprobar({ tipo: 'noExiste', ruta: '/home/alumno/hallazgo.txt' }, e.fs(), 'srv'), null);
  },
  'soporte-cola-impresion': (e) => {
    assert.strictEqual(e.estado.servicios.Spooler.estado, 'Stopped', 'la cola de impresión debe estar detenida');
    assert.strictEqual(e.estado.servicios.Dhcp.estado, 'Running', 'los demás servicios siguen como de fábrica');
  },
  'soporte-cache-dns': (e) => {
    assert.strictEqual(e.estado.red.cacheDns, false, 'la caché DNS debe estar dañada');
    assert.strictEqual(e.estado.red.dns, true, 'el servidor DNS sí responde');
  },
  'soporte-disco-lleno': (e) => {
    // La pista lleva al archivo correcto: el más grande de Descargas es el que hay que borrar.
    const r = e.ejecutar('Get-ChildItem Descargas -Recurse -File | Sort-Object Length -Descending | Select-Object -First 1').out.map(x => x.t).join('\n');
    assert.match(r, /instalador\.exe/);
  },
  'soporte-cuenta-desactivada': (e) => {
    assert.strictEqual(e.estado.usuarios.Ana.activa, false, 'la cuenta de Ana debe estar desactivada');
  },
  'corregir-permisos': (e) => {
    assert.ok(ESC.comprobar({ tipo: 'escribible', ruta: '/home/alumno/informe.txt' }, e.fs(), 'lin'), 'informe.txt debe ser de solo lectura al empezar');
  },
};

for (const esc of escenarios) {
  prueba(`${esc.id}: el escenario es válido`, () => assert.strictEqual(ESC.validar(esc), null));

  prueba(`${esc.id}: la preparación monta el reto y las pruebas no pasan solas`, () => {
    const e = entorno(esc.consola);
    ESC.preparar(esc, e.estado, e.ejecutar);
    if (precondiciones[esc.id]) precondiciones[esc.id](e);
    assert.strictEqual(ESC.evaluar(esc, e.fs(), e.estado).ok, false, 'el reto no debe estar resuelto al empezar');
  });

  // Sin preparar, el reto no puede darse por hecho: la app lo marcaría al ejecutar cualquier comando.
  prueba(`${esc.id}: en un disco sin preparar no está resuelto`, () => {
    const e = entorno(esc.consola);
    e.estado.red = e.estado.red || require('./sim/topology.js').estadoInicial();
    assert.strictEqual(ESC.evaluar(esc, e.fs(), e.estado).ok, false, 'se resolvería sin hacer nada');
  });

  prueba(`${esc.id}: la solución lo resuelve con el motor real`, () => {
    const e = entorno(esc.consola);
    ESC.preparar(esc, e.estado, e.ejecutar);
    for (const l of esc.solucion) e.ejecutar(l);
    const r = ESC.evaluar(esc, e.fs(), e.estado);
    assert.ok(r.ok, r.fallos.join(' | '));
  });
}

// ----- validación -----
const base = () => JSON.parse(JSON.stringify(escenarios[0]));
prueba('validar: rechaza un escenario con 2 pistas', () => {
  const e = base(); e.pistas = e.pistas.slice(0, 2);
  assert.ok(/exactamente 3 pistas/.test(ESC.validar(e)), ESC.validar(e));
});
prueba('validar: rechaza una prueba desconocida', () => {
  const e = base(); e.pruebas.push({ tipo: 'magia', ruta: 'C:\\x' });
  assert.ok(/prueba desconocida/.test(ESC.validar(e)), ESC.validar(e));
});
prueba('validar: rechaza caracteres que rompen la preparación', () => {
  const e = base(); e.preparacion.comandos = ['echo x | more'];
  assert.ok(/carácter no permitido/.test(ESC.validar(e)), ESC.validar(e));
});
prueba('validar: rechaza un id con mayúsculas o espacios', () => {
  const e = base(); e.id = 'Mi Reto';
  assert.ok(/id válido/.test(ESC.validar(e)), ESC.validar(e));
});

// ----- progreso separado -----
prueba('progreso: retos y comandos explorados se cuentan aparte', () => {
  const done = {};
  ESC.registrarUso(done, 'dir /b');
  ESC.registrarUso(done, 'dir');
  ESC.registrarUso(done, '  Ping -t localhost');
  done['esc:limpiar-temporales'] = Date.now();
  assert.deepStrictEqual(ESC.progreso(done), { retos: 1, explorados: 2 });
});
prueba('registrarUso ignora líneas vacías y comandos con caracteres raros', () => {
  const done = {};
  ESC.registrarUso(done, '');
  ESC.registrarUso(done, '../../etc/passwd');
  assert.deepStrictEqual(Object.keys(done), []);
});

if (fallos) { console.log(fallos + ' prueba(s) fallaron.'); process.exit(1); }
console.log(`OK: ${escenarios.length} escenarios válidos, preparables y resolubles con el motor real.`);

// Importación de retos desde texto JSON (core/escenarios.js: importarTexto).
{
  const ESCR = require('./core/escenarios.js');
  const retos = require('./challenges.json').retos;
  const base = retos[0];
  const copia = id => ({ ...base, id });
  const ok = ESCR.importarTexto(JSON.stringify({ formato: 'simterm-retos', retos: [copia('extra-uno')] }), retos.map(r => r.id));
  assert.ok(ok.ok && ok.retos.length === 1 && ok.errores.length === 0, 'un archivo con formato y un reto válido debe importarse');
  const unico = ESCR.importarTexto(JSON.stringify(copia('extra-dos')), []);
  assert.ok(unico.ok && unico.retos.length === 1, 'un solo reto (objeto) debe importarse');
  const lista = ESCR.importarTexto(JSON.stringify([copia('extra-tres')]), []);
  assert.ok(lista.ok && lista.retos.length === 1, 'una lista de retos debe importarse');
  const repetido = ESCR.importarTexto(JSON.stringify([base]), [base.id]);
  assert.ok(!repetido.ok && repetido.errores.length === 1, 'un id ya ocupado no debe importarse');
  const roto = ESCR.importarTexto('{"id": ', []);
  assert.ok(!roto.ok && /no es JSON/.test(roto.errores[0]), 'JSON roto debe rechazarse con un mensaje');
  const sinReto = ESCR.importarTexto('[1, null, "x"]', []);
  assert.ok(!sinReto.ok && sinReto.errores.length === 3, 'elementos que no son retos deben rechazarse uno a uno');
  const demasiados = ESCR.importarTexto(JSON.stringify(Array.from({ length: 51 }, (_, i) => copia('x-' + i))), []);
  assert.ok(!demasiados.ok && /Máximo 50/.test(demasiados.errores[0]), 'más de 50 retos debe rechazarse');
  console.log('OK: importación de retos (formatos, ids repetidos, JSON roto, límite).');
}
