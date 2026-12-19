// node scripts/exportar-lecciones.js — escribe las lecciones como Markdown en guia/ para estudiar sin el simulador.
// node scripts/exportar-lecciones.js --verificar   comprueba que guia/ está al día (no escribe nada).
const fs = require('fs');
const path = require('path');
const LECCIONES = require('../lecciones.js');

const RAIZ = path.join(__dirname, '..', 'guia');
const CONSOLAS = { cmd: 'Símbolo del sistema (CMD)', ps: 'PowerShell', lin: 'Linux (bash)', srv: 'Servidor web01 (Linux)' };

// Pasos: texto explicativo, comando a escribir, salida esperada y, si aplica, un error que se provoca a propósito.
function paso(p, n) {
  const partes = [`### Paso ${n}`, '', p.texto || ''];
  if (p.cmd) partes.push('', '```', `${p.cmd}`, '```');
  if (p.salida) partes.push('', 'Salida esperada:', '', '```', p.salida, '```');
  if (p.error) partes.push('', 'Este comando da error a propósito, para que lo reconozcas.');
  return partes.join('\n');
}

function leccion(l, consola) {
  const partes = [
    `## ${l.titulo}`,
    '',
    `*${l.nivel}* · ${CONSOLAS[consola]}`,
    '',
    `**Objetivo:** ${l.objetivo}`,
    '',
    ...l.pasos.map((p, i) => paso(p, i + 1) + '\n'),
  ];
  if (l.errores && l.errores.length) {
    partes.push('### Errores frecuentes', '');
    for (const e of l.errores) partes.push(`- \`${e.msg}\`: ${e.que}`);
    partes.push('');
  }
  if (l.repaso && l.repaso.length) {
    partes.push('### Para repasar', '');
    for (const r of l.repaso) partes.push(`- ${r}`);
    partes.push('');
  }
  return partes.join('\n');
}

// Devuelve { 'archivo.md': contenido } para todas las consolas.
function generar() {
  const salida = {};
  for (const consola of Object.keys(CONSOLAS)) {
    const lecciones = LECCIONES[consola] || [];
    const cab = [
      `# Guía de ${CONSOLAS[consola]}`,
      '',
      `Generada desde el simulador (${lecciones.length} lecciones). No la edites a mano: cambia lecciones.js y ejecuta \`node scripts/exportar-lecciones.js\`.`,
      '',
    ];
    const cuerpo = lecciones.map(l => leccion(l, consola)).join('\n---\n\n');
    salida[`${consola}.md`] = cab.join('\n') + '\n' + cuerpo;
  }
  return salida;
}

const contenidos = generar();
if (process.argv.includes('--verificar')) {
  const malos = Object.keys(contenidos).filter(f => {
    const ruta = path.join(RAIZ, f);
    return !fs.existsSync(ruta) || fs.readFileSync(ruta, 'utf8') !== contenidos[f];
  });
  if (malos.length) { console.error('guia/ no está al día: ' + malos.join(', ')); process.exit(1); }
  console.log('OK: guia/ está al día.');
} else {
  fs.mkdirSync(RAIZ, { recursive: true });
  for (const [f, texto] of Object.entries(contenidos)) fs.writeFileSync(path.join(RAIZ, f), texto, 'utf8');
  console.log('Generados: ' + Object.keys(contenidos).map(f => 'guia/' + f).join(', '));
}

module.exports = { generar };
