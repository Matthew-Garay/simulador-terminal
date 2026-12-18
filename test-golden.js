// node test-golden.js — red de seguridad: guarda la salida actual de los motores.
// Compara cada línea de salida y el disco final con golden.json. Si cambia algo,
// el test falla y muestra la primera diferencia de cada sesión.
// node test-golden.js --actualizar   regenera golden.json (solo si el cambio es intencionado).
const assert = require('assert');
const fs = require('fs');
const path = require('path');

// Reloj y azar fijos: la salida no debe depender de la hora ni de la ejecución.
const FIJO = new Date(2026, 11, 18, 10, 0, 0).getTime();
const FechaReal = Date;
class FechaFija extends FechaReal {
  constructor(...a) { if (a.length) super(...a); else super(FIJO); }
  static now() { return FIJO; }
}
globalThis.Date = FechaFija;
let semilla = 12345;
Math.random = () => { semilla = (semilla * 1103515245 + 12345) & 0x7fffffff; return semilla / 0x80000000; };

const TE = require('./engine.js');
const LE = require('./linux.js');
const LEC = require('./lecciones.js');
const { buildComandos } = require('./comandos.js');

const COM = buildComandos(TE, LE);
const ARCHIVO = path.join(__dirname, 'golden.json');

// Casos de error y de borde que no aparecen en los ejemplos.
const EXTRA = {
  cmd: ['type noexiste.txt', 'dir *.txt', 'echo hola > saludo.txt', 'type saludo.txt', 'echo adios >> saludo.txt',
    'type saludo.txt', 'findstr /i viernes tareas.txt', 'set', 'cd /d C:\\Users', 'copy nada.txt otro.txt',
    'del Documentos', 'nada', 'ping -n 2 servidor-inexistente'],
  ps: ['Get-Content noexiste.txt', 'Get-ChildItem -Recurse -Filter *.txt', 'Get-Content tareas.txt | Select-String viernes',
    'Get-ChildItem | Measure-Object', '$x = 5; $x * 2', 'Set-Location nada', 'Remove-Item nada', 'nada-que-no-existe'],
  lin: ['cat noexiste', 'cd /nada', 'ls -l', 'echo hola > saludo.txt', 'cat saludo.txt', 'echo adios >> saludo.txt',
    'cat saludo.txt', 'grep -c o saludo.txt', 'rm -r nada', 'chmod 000 tareas.txt', 'cat tareas.txt', 'ls *.txt',
    'wc -l *', 'nadacomando', 'echo $HOME', 'echo "$USER"', 'export X=1; echo $X', 'ls | grep txt | wc -l',
    'false || echo fallo', 'true && echo ok'],
};

// Líneas de cada grupo, por consola, en el mismo orden en que las usaría un alumno.
function lineasDe(motor, grupo) {
  if (grupo === 'ejemplos') return COM[motor].flatMap(c => c.ej);
  if (grupo === 'lecciones') return LEC[motor].flatMap(l => l.pasos.filter(p => p.cmd).map(p => p.cmd));
  if (grupo === 'retos') return (motor === 'lin' ? LE.EXERCISES : TE.EXERCISES).map(ex => ex[motor]);
  return EXTRA[motor];
}

function grabar(motor, grupo) {
  const lin = motor === 'lin';
  const st = lin ? LE.createState() : TE.createState();
  const se = lin ? LE.newSession() : TE.newSession(motor);
  const exec = lin ? LE.exec : TE.exec;
  const check = lin ? LE.checkExercises : TE.checkExercises;
  const banner = lin ? LE.BANNER : TE.BANNER[motor];
  const lineas = [];
  for (const l of lineasDe(motor, grupo)) {
    let r;
    try {
      r = exec(st, se, l);
    } catch (e) {
      lineas.push({ cmd: l, error: 'excepción: ' + e.message });
      continue;
    }
    check(st); // igual que la app, que comprueba los retos tras cada comando
    const reg = { cmd: l, salida: r.out.map(o => o.t).join('\n') };
    if (r.clear) reg.limpia = true;
    if (r.reset) reg.reinicia = true;
    if (r.title !== undefined) reg.titulo = r.title;
    if (r.color !== undefined) reg.color = r.color;
    lineas.push(reg);
  }
  return { banner: String(banner), lineas, disco: st.fs, hechos: Object.keys(st.done || {}).sort() };
}

function generar() {
  const out = {};
  for (const motor of ['cmd', 'ps', 'lin']) {
    for (const grupo of ['ejemplos', 'lecciones', 'retos', 'extra']) {
      out[`${motor}/${grupo}`] = grabar(motor, grupo);
    }
  }
  return out;
}

const actual = generar();

// Determinismo: dos generaciones seguidas deben ser idénticas; si no, hay azar o tiempo sin fijar.
assert.deepStrictEqual(JSON.parse(JSON.stringify(generar())), JSON.parse(JSON.stringify(actual)),
  'La salida cambia entre dos ejecuciones seguidas: hay tiempo o azar sin fijar.');

const serie = JSON.parse(JSON.stringify(actual));

if (process.argv.includes('--actualizar')) {
  fs.writeFileSync(ARCHIVO, JSON.stringify(serie, null, 1) + '\n', 'utf8');
  const lineas = Object.values(serie).reduce((n, s) => n + s.lineas.length, 0);
  console.log(`golden.json actualizado: ${Object.keys(serie).length} sesiones, ${lineas} líneas.`);
  process.exit(0);
}

if (!fs.existsSync(ARCHIVO)) {
  console.error('No existe golden.json. Créalo con: node test-golden.js --actualizar');
  process.exit(1);
}
const esperado = JSON.parse(fs.readFileSync(ARCHIVO, 'utf8'));
const diferencias = [];
const claves = new Set([...Object.keys(esperado), ...Object.keys(serie)]);
for (const k of claves) {
  const e = esperado[k], a = serie[k];
  if (!e || !a) { diferencias.push(`${k}: sesión ${e ? 'desaparecida' : 'nueva'}`); continue; }
  const n = Math.max(e.lineas.length, a.lineas.length);
  for (let i = 0; i < n; i++) {
    const x = e.lineas[i], y = a.lineas[i];
    if (JSON.stringify(x) !== JSON.stringify(y)) {
      diferencias.push(`${k}, línea ${i + 1} «${(y || x).cmd}»:\n  esperado: ${JSON.stringify(x)}\n  obtenido: ${JSON.stringify(y)}`);
      break; // solo la primera diferencia de cada sesión
    }
  }
  if (JSON.stringify(e.disco) !== JSON.stringify(a.disco)) diferencias.push(`${k}: el disco final es distinto`);
  if (e.banner !== a.banner) diferencias.push(`${k}: el banner es distinto`);
  if (JSON.stringify(e.hechos) !== JSON.stringify(a.hechos)) diferencias.push(`${k}: los retos marcados como hechos son distintos`);
}
if (diferencias.length) {
  console.error(`La salida ha cambiado en ${diferencias.length} punto(s):\n` + diferencias.join('\n'));
  process.exit(1);
}
const lineas = Object.values(serie).reduce((n, s) => n + s.lineas.length, 0);
console.log(`OK: ${Object.keys(serie).length} sesiones y ${lineas} líneas coinciden con golden.json.`);
