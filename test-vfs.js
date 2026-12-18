// node test-vfs.js — pruebas unitarias del sistema de archivos compartido (core/vfs.js).
const assert = require('assert');
const V = require('./core/vfs.js');

// ---------- rutas de Linux ----------
assert.deepStrictEqual(V.resolverPosix(['home', 'alumno'], 'Documentos', '/home/alumno'), ['home', 'alumno', 'Documentos']);
assert.deepStrictEqual(V.resolverPosix(['home', 'alumno'], '../otro', '/home/alumno'), ['home', 'otro']);
assert.deepStrictEqual(V.resolverPosix(['home', 'alumno'], '/etc/hostname', '/home/alumno'), ['etc', 'hostname']);
assert.deepStrictEqual(V.resolverPosix(['home', 'alumno'], '~/proyectos', '/home/alumno'), ['home', 'alumno', 'proyectos']);
assert.deepStrictEqual(V.resolverPosix(['home', 'alumno'], '~', '/home/alumno'), ['home', 'alumno']);
assert.deepStrictEqual(V.resolverPosix([], '../../..', '/home/alumno'), [], 'subir desde la raíz se queda en la raíz');
assert.deepStrictEqual(V.resolverPosix(['a'], './b//c/', '/home/alumno'), ['a', 'b', 'c']);

// ---------- rutas de Windows ----------
assert.deepStrictEqual(V.resolverWin(['Users', 'Alumno'], 'Documentos'), ['Users', 'Alumno', 'Documentos']);
assert.deepStrictEqual(V.resolverWin(['Users', 'Alumno'], '..\\Public'), ['Users', 'Public']);
assert.deepStrictEqual(V.resolverWin(['Users', 'Alumno'], '\\Windows'), ['Windows']);
assert.deepStrictEqual(V.resolverWin(['Users', 'Alumno'], 'C:\\Temp'), ['Temp']);
assert.deepStrictEqual(V.resolverWin(['Users'], 'c:/x/y'), ['x', 'y'], 'admite barras normales');
assert.strictEqual(V.resolverWin([], 'D:\\algo'), null, 'otra unidad no existe');

// ---------- búsqueda y claves ----------
const arbol = {
  n: 'C:', d: 1, k: {
    documentos: { n: 'Documentos', d: 1, k: { 'tareas.txt': { n: 'tareas.txt', d: 0, x: 'hola' } } },
  },
};
assert.strictEqual(V.buscar(arbol, ['DOCUMENTOS', 'Tareas.TXT'], V.claveWin).n, 'tareas.txt', 'Windows no distingue mayúsculas');
assert.strictEqual(V.buscar(arbol, ['Documentos'], V.clavePosix), null, 'Linux sí distingue mayúsculas');
assert.strictEqual(V.buscar(arbol, ['constructor'], V.claveWin), null, 'no devuelve propiedades heredadas');
assert.strictEqual(V.buscar(arbol, ['documentos', 'tareas.txt', 'algo'], V.claveWin), null, 'un archivo no tiene hijos');
assert.deepStrictEqual(V.canonico(arbol, ['DOCUMENTOS', 'TAREAS.TXT'], V.claveWin), ['Documentos', 'tareas.txt'], 'devuelve los nombres originales');

// ---------- comodines ----------
const re = V.regexComodin('*.txt', false);
assert.ok(re.test('a.txt') && re.test('.txt'));
assert.ok(!re.test('a.txt.bak'), 'el patrón debe cubrir todo el nombre');
assert.ok(V.regexComodin('a?c', false).test('abc') && !V.regexComodin('a?c', false).test('ac'));
assert.ok(!V.regexComodin('a.b', false).test('axb'), 'el punto es literal');
assert.ok(V.regexComodin('*.TXT', true).test('informe.txt'), 'con ignorarMayusculas');
assert.ok(!V.regexComodin('*.TXT', false).test('informe.txt'));
assert.ok(V.tieneComodin('a*') && V.tieneComodin('a?') && !V.tieneComodin('abc'));

// ---------- borrado seguro ----------
const hogar = ['home', 'alumno'];
assert.strictEqual(V.protegida([], { homeParts: hogar }), 'raiz', 'nunca se borra la raíz');
assert.strictEqual(V.protegida([], { homeParts: hogar, recursivo: true }), 'raiz', 'ni siquiera con -r');
assert.strictEqual(V.protegida(hogar, { homeParts: hogar }), 'hogar', 'la carpeta del usuario sin -r está protegida');
assert.strictEqual(V.protegida(hogar, { homeParts: hogar, recursivo: true }), null, 'con -r se puede borrar');
assert.strictEqual(V.protegida(['home', 'alumno', 'Documentos'], { homeParts: hogar }), null, 'las subcarpetas no están protegidas');

// ---------- validación del árbol ----------
const bueno = { n: '/', d: 1, k: { home: { n: 'home', d: 1, k: { a: { n: 'a', d: 0, x: 'texto' } } } } };
assert.strictEqual(V.validarArbol(bueno, V.clavePosix), null);
assert.match(V.validarArbol({ n: 'raiz', d: 1, k: { mal: { n: 'bien', d: 0, x: '' } } }, V.clavePosix), /no coincide/);
assert.match(V.validarArbol({ n: 'a/b', d: 1, k: {} }, V.clavePosix), /nombre no válido/);
assert.match(V.validarArbol({ n: 'x', d: 2 }, V.clavePosix), /sin tipo válido/);
assert.match(V.validarArbol({ n: 'x', d: 0, x: 5 }, V.clavePosix), /contenido no válido/);
let anidado = { n: 'fondo', d: 0, x: '' };
for (let i = 0; i < 70; i++) anidado = { n: 'c' + i, d: 1, k: { [anidado.n]: anidado } };
assert.match(V.validarArbol(anidado, V.clavePosix), /demasiado anidadas/);

// ---------- exportar e importar ----------
const estado = {
  cmd: { fs: { n: 'C:', d: 1, k: {} }, env: { USERNAME: 'Alumno' }, done: { md: 123 } },
  lin: { fs: bueno, env: { USER: 'alumno' }, done: {}, procs: [] },
};
const texto = V.exportar(estado);
const ida = V.importar(texto);
assert.strictEqual(ida.ok, true, ida.error);
assert.deepStrictEqual(ida.estado, estado, 'exportar e importar devuelven el mismo estado');

assert.strictEqual(V.importar('no es json').ok, false);
assert.match(V.importar('[]').error, /no es un objeto/);
assert.match(V.importar(JSON.stringify({ formato: 'otro', version: 2 })).error, /Formato desconocido/);
assert.match(V.importar(JSON.stringify({ formato: V.FORMATO, version: 3, cmd: estado.cmd, lin: estado.lin })).error, /Versión 3 no admitida/);
assert.match(V.importar(JSON.stringify({ formato: V.FORMATO, version: 2, lin: estado.lin })).error, /Falta el disco «cmd»/);
assert.match(V.importar(JSON.stringify({ fs: bueno, env: {} })).error, /Versión 1 no admitida/, 'versión 1 se rechaza con un mensaje claro');
assert.match(V.importar(JSON.stringify({ formato: V.FORMATO, version: 2, cmd: { fs: { n: 'C:', d: 1, k: {} }, env: 'x' }, lin: estado.lin })).error, /variables de entorno/);
const malo = JSON.parse(texto);
malo.lin.fs.k.home.k.a.x = 42;
assert.match(V.importar(JSON.stringify(malo)).error, /Disco «lin»/);

console.log('OK: rutas, comodines, borrado seguro, validación y exportación del disco virtual.');
