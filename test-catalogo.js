// Pruebas del catálogo y de los retos publicados (commands.json, challenges.json, datos/equivalencias.json).
// Ejecutar con: node test-catalogo.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { catalogo, retos } = require('./scripts/generar-catalogo.js');
const ESC = require('./core/escenarios.js');

let fallos = 0;
function prueba(nombre, fn) {
  try { fn(); }
  catch (e) { fallos++; console.log('FALLO: ' + nombre + '\n  ' + e.message); }
}
const leer = f => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));

prueba('commands.json coincide con el catálogo generado desde el código', () => {
  assert.deepStrictEqual(leer('commands.json'), JSON.parse(JSON.stringify(catalogo())));
});
prueba('challenges.json coincide con scenarios/*.json', () => {
  assert.deepStrictEqual(leer('challenges.json'), JSON.parse(JSON.stringify(retos())));
});
prueba('todos los retos publicados son válidos', () => {
  for (const r of leer('challenges.json').retos) assert.strictEqual(ESC.validar(r), null);
});
prueba('equivalencias: cada fila tiene acción y los tres entornos', () => {
  const eq = leer('commands.json').equivalencias;
  let filas = 0;
  for (const d of eq.dominios) {
    assert.ok(d.id && d.titulo && d.concepto, 'dominio incompleto: ' + d.id);
    for (const f of d.filas) {
      filas++;
      for (const k of ['accion', 'cmd', 'ps', 'lin']) assert.ok(f[k] && f[k].trim(), `fila sin ${k} en ${d.id}`);
    }
  }
  // La tabla de origen (la que se pasó al proyecto) tiene 28 filas: 8 + 6 + 6 + 6 + 2.
  assert.strictEqual(filas, 28, 'el número de filas no coincide con la tabla de origen');
});
prueba('equivalencias: los dominios cubren navegación, texto, sistema, red y archivos', () => {
  const ids = leer('commands.json').equivalencias.dominios.map(d => d.id);
  assert.deepStrictEqual(ids, ['navegacion', 'texto', 'sistema', 'red', 'archivos']);
});

if (fallos) { console.log(fallos + ' prueba(s) fallaron.'); process.exit(1); }
console.log('OK: catálogo, retos y equivalencias publicados al día.');
