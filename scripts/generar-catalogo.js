// Genera commands.json (catálogo de comandos + equivalencias) y challenges.json (retos)
// a partir del código y de datos/ y scenarios/. Salida determinista: sin fechas.
// Uso:  node scripts/generar-catalogo.js            -> escribe los archivos
//       node scripts/generar-catalogo.js --verificar -> falla si están desactualizados
'use strict';
const fs = require('fs');
const path = require('path');
const raiz = path.join(__dirname, '..');
const ComandosRef = require(path.join(raiz, 'comandos.js'));
const TE = require(path.join(raiz, 'engine.js'));
const LE = require(path.join(raiz, 'linux.js'));
const ESC = require(path.join(raiz, 'core', 'escenarios.js'));

function catalogo() {
  const c = ComandosRef.buildComandos(TE, LE);
  const equivalencias = JSON.parse(fs.readFileSync(path.join(raiz, 'datos', 'equivalencias.json'), 'utf8'));
  return { version: 1, consolas: { cmd: c.cmd, ps: c.ps, lin: c.lin, srv: c.srv }, equivalencias };
}

function retos() {
  const carpeta = path.join(raiz, 'scenarios');
  const indice = JSON.parse(fs.readFileSync(path.join(carpeta, 'indice.json'), 'utf8'));
  const lista = indice.map(f => JSON.parse(fs.readFileSync(path.join(carpeta, f), 'utf8')));
  for (const r of lista) { const err = ESC.validar(r); if (err) throw new Error(err); }
  return { version: 1, retos: lista };
}

const aTexto = o => JSON.stringify(o, null, 2) + '\n';
const salidas = [
  { archivo: 'commands.json', contenido: () => aTexto(catalogo()) },
  { archivo: 'challenges.json', contenido: () => aTexto(retos()) },
];

if (require.main === module) {
  if (process.argv.includes('--verificar')) {
    let mal = 0;
    for (const s of salidas) {
      const ruta = path.join(raiz, s.archivo);
      const actual = fs.existsSync(ruta) ? fs.readFileSync(ruta, 'utf8') : '';
      if (actual !== s.contenido()) { console.log(`Desactualizado: ${s.archivo} (ejecuta node scripts/generar-catalogo.js)`); mal++; }
    }
    if (mal) process.exit(1);
    console.log('OK: commands.json y challenges.json están al día.');
  } else {
    for (const s of salidas) fs.writeFileSync(path.join(raiz, s.archivo), s.contenido());
    console.log('Generados: commands.json, challenges.json');
  }
}

module.exports = { catalogo, retos };
