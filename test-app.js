// node test-app.js — prueba de humo de la página: los archivos enlazados existen, app.js compila
// y cada elemento que el script busca por id está en index.html. No necesita navegador.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const raiz = __dirname;
const html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(raiz, 'app.js'), 'utf8');

// 1) Todos los <script src> y <link href> locales existen.
const enlaces = [...html.matchAll(/<script src="([^"]+)"/g)].map(m => m[1])
  .concat([...html.matchAll(/<link rel="icon"[^>]*href="([^"]+)"/g)].map(m => m[1]));
assert(enlaces.length > 10, 'pocos scripts enlazados');
for (const e of enlaces) {
  assert(fs.existsSync(path.join(raiz, e)), `no existe ${e}`);
}

// 2) El script de la página va después de los motores y no queda script inline.
const orden = enlaces.filter(e => e.endsWith('.js'));
assert.strictEqual(orden[orden.length - 1], 'app.js', 'app.js debe ser el último script');
assert(orden.indexOf('engine.js') < orden.indexOf('app.js'), 'engine.js debe cargar antes que app.js');
assert.strictEqual([...html.matchAll(/<script>/g)].length, 0, 'no debe quedar un <script> inline');

// 3) app.js compila.
assert.doesNotThrow(() => new vm.Script(app, { filename: 'app.js' }), 'app.js no compila');

// 4) Los ids que usa el script existen en el HTML.
const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
const usados = [...app.matchAll(/getElementById\('([^']+)'\)/g)].map(m => m[1]);
assert(usados.length > 20, 'el script debería buscar más elementos');
// Ids que app.js crea al pintar (p. ej. el contador del examen) no tienen que estar en el HTML.
const creados = new Set([...app.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
const faltan = [...new Set(usados)].filter(id => !ids.has(id) && !creados.has(id));
assert.deepStrictEqual(faltan, [], `ids usados por app.js que no están en index.html: ${faltan.join(', ')}`);

console.log(`test-app: ${enlaces.length} archivos enlazados, ${usados.length} búsquedas por id correctas`);
