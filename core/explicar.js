// «Explícame este comando»: parte una línea en piezas y explica cada una con el catálogo
// de los motores (resúmenes de CMD_HELP, PS_HELP y MAN). No ejecuta nada.
// Sin DOM: window.Explicar en el navegador y module.exports en Node.
(function (root) {
'use strict';
const SUG = typeof require === 'function' ? require('./sugerencias.js') : root.Sugerencias;
const lc = s => String(s).toLowerCase();
const POSIX = c => c === 'lin' || c === 'srv';

const OPERADORES = {
  '|': 'tubería: la salida del comando anterior entra como datos en el siguiente.',
  '||': 'ejecuta lo siguiente solo si lo anterior falló.',
  '&&': 'ejecuta lo siguiente solo si lo anterior salió bien.',
  ';': 'separa comandos: se ejecutan uno detrás de otro.',
  '&': 'separa comandos: se ejecutan uno detrás de otro.',
  '>': 'guarda la salida en el archivo que sigue; si ya existe, lo reemplaza.',
  '>>': 'añade la salida al final del archivo que sigue, sin borrar lo que tenía.',
  '2>': 'guarda los mensajes de error en el archivo que sigue.',
  '2>>': 'añade los mensajes de error al final del archivo que sigue.',
  '2>&1': 'junta los errores con la salida normal.',
  '<': 'el comando lee sus datos del archivo que sigue.',
};
const REDIRIGE = new Set(['>', '>>', '2>', '2>>', '<']);
const SEPARA = new Set(['|', '||', '&&', ';', '&']);
const PALABRAS = {
  if: 'condición: ejecuta un bloque solo si se cumple.', else: 'lo que se hace si la condición no se cumple.',
  for: 'bucle: repite el comando para cada elemento.', foreach: 'bucle: repite el bloque para cada elemento de la lista.',
  while: 'bucle: repite mientras se cumpla la condición.', do: 'bucle: ejecuta el bloque y repite mientras se cumpla la condición.',
  then: 'empieza el bloque que se ejecuta si se cumple la condición.', fi: 'cierra el if.', done: 'cierra el bucle.', in: 'introduce la lista que recorre el bucle.',
};
const PS_OPS = {
  '-eq': 'igual a.', '-ne': 'distinto de.', '-gt': 'mayor que.', '-ge': 'mayor o igual que.', '-lt': 'menor que.', '-le': 'menor o igual que.',
  '-like': 'se parece a un patrón con comodines (* y ?).', '-notlike': 'no se parece al patrón con comodines.',
  '-match': 'cumple una expresión regular.', '-notmatch': 'no cumple la expresión regular.', '-contains': 'la lista contiene el valor.',
  '-and': 'y: deben cumplirse las dos condiciones.', '-or': 'o: basta con que se cumpla una.', '-not': 'niega la condición.',
};
const PS_PARAMS = {
  '-path': 'la ruta del archivo o carpeta.', '-recurse': 'también entra en todas las subcarpetas.', '-filter': 'solo los nombres que encajan con el patrón.',
  '-force': 'incluye ocultos o actúa sin preguntar.', '-name': 'el nombre del elemento.', '-descending': 'ordena de mayor a menor.',
  '-first': 'solo los primeros N resultados.', '-last': 'solo los últimos N resultados.', '-property': 'las propiedades (columnas) que se usan.',
  '-tail': 'solo las últimas N líneas.', '-totalcount': 'solo las primeras N líneas.', '-value': 'el contenido que se escribe.',
  '-itemtype': 'qué se crea: File (archivo) o Directory (carpeta).', '-destination': 'adónde se copia o mueve.', '-pattern': 'el texto o patrón que se busca.',
  '-count': 'cuántas veces o cuántos elementos.', '-file': 'solo archivos, sin carpetas.', '-directory': 'solo carpetas.', '-id': 'el número de identificación (PID).',
  '-erroraction': 'qué hacer si hay un error (por ejemplo SilentlyContinue para callarlo).', '-encoding': 'la codificación del texto.', '-newname': 'el nombre nuevo.',
  '-computername': 'el equipo de destino.', '-format': 'el formato de salida.', '-sum': 'suma los valores.', '-average': 'calcula la media.', '-line': 'cuenta líneas.',
};
const CMD_MODS = {
  s: 'también busca en todas las subcarpetas.', b: 'formato simple: solo los nombres.', q: 'modo silencioso: no pide confirmación.',
  f: 'fuerza la acción (incluye archivos de solo lectura).', e: 'copia también las subcarpetas, incluidas las vacías.', a: 'muestra todo o filtra por atributos.',
  i: 'no distingue mayúsculas y minúsculas.', v: 'muestra las líneas que NO contienen el texto.', c: 'solo cuenta las líneas que coinciden.',
  n: 'muestra el número de línea.', t: 'el valor actual sin pedir uno nuevo.', all: 'muestra toda la información.', p: 'pide confirmación o muestra por páginas.',
};

// Piezas de la línea: palabras, textos entre comillas, bloques { } y operadores.
function trocear(linea) {
  const t = [], s = String(linea);
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    const op = ['2>&1', '2>>', '>>', '||', '&&', '2>', '|', ';', '&', '>', '<'].find(o => s.startsWith(o, i));
    if (op && !(op === '2>' && /\S/.test(s[i - 1] || ' '))) { t.push({ v: op, op: true }); i += op.length; continue; }
    let j = i, prof = 0, q = null;
    while (j < s.length) {
      const d = s[j];
      if (q) { if (d === q) q = null; j++; continue; }
      if (d === '"' || d === "'") { q = d; j++; continue; }
      if (d === '{' || d === '(') prof++;
      else if ((d === '}' || d === ')') && prof) prof--;
      else if (!prof && (/\s/.test(d) || /^(\|\||&&|\||;|&|>|<)/.test(s.slice(j)))) break;
      j++;
    }
    t.push({ v: s.slice(i, j) });
    i = j;
  }
  return t;
}

// Catálogo de una consola: resumen, opciones y alias de los motores.
function catalogo(consola, TE, LE) {
  if (POSIX(consola)) {
    const MAN = LE.MAN || {};
    return {
      nombres: Object.keys(MAN),
      resumen: n => MAN[n] && MAN[n].resumen,
      opcion: (n, f) => { const o = MAN[n] && MAN[n].opciones.find(x => x.split(/\s{2,}|,\s*/)[0].trim() === f || x.startsWith(f + ' ')); return o ? o.replace(/^\S+\s+/, '') : null; },
    };
  }
  if (consola === 'cmd') {
    const H = TE.CMD_HELP || {}, AL = TE.CMD_ALIAS || {};
    return {
      nombres: [...Object.keys(H), ...Object.keys(AL)],
      alias: n => AL[lc(n)] || null,
      resumen: n => { const h = H[AL[lc(n)] || lc(n)]; return h && h[0]; },
      opcion: (n, f) => {
        const h = H[AL[lc(n)] || lc(n)], m = h && new RegExp(`^\\s*${f.replace('/', '\\/')}\\s+(.+)$`, 'im').exec(h[1]);
        return m ? m[1] : (f[0] === '/' && CMD_MODS[lc(f.slice(1))]) || null;
      },
    };
  }
  const H = TE.PS_HELP || {}, AL = TE.PS_ALIAS || {};
  const canon = n => AL[lc(n)] || Object.keys(H).find(k => lc(k) === lc(n)) || null;
  return {
    nombres: Object.keys(H),
    alias: n => (AL[lc(n)] ? AL[lc(n)] : null),
    resumen: n => { const c = canon(n); return c && H[c] && H[c][0]; },
    opcion: (n, f) => PS_PARAMS[lc(f)] || null,
  };
}

const quita = s => String(s).replace(/\.$/, '');
const primeraMayus = s => s.charAt(0).toUpperCase() + s.slice(1);

// Devuelve [[pieza, explicación], ...]. consola: cmd | ps | lin | srv. TE y LE: motores de Windows y Linux.
function explicar(consola, linea, TE, LE) {
  const cat = catalogo(consola, TE, LE), filas = [];
  let comando = null, esperaComando = true, trasRedir = false;
  for (const tk of trocear(linea)) {
    const v = tk.v;
    if (tk.op) {
      filas.push([v, OPERADORES[v]]);
      if (SEPARA.has(v)) { esperaComando = true; comando = null; }
      trasRedir = REDIRIGE.has(v);
      continue;
    }
    if (trasRedir) { filas.push([v, 'archivo de la redirección.']); trasRedir = false; continue; }
    if (/^\(/.test(v)) { filas.push([v, 'expresión entre paréntesis: la condición o la lista, que se calcula primero.']); continue; }
    if (esperaComando) {
      if (PALABRAS[lc(v)]) { filas.push([v, PALABRAS[lc(v)]]); continue; }
      esperaComando = false;
      comando = v;
      const al = cat.alias && cat.alias(v), res = cat.resumen(v);
      if (consola === 'ps' && al && lc(al) !== lc(v)) filas.push([v, `alias de ${al}: ${quita(res || '')}.`]);
      else if (res) filas.push([v, primeraMayus(quita(res)) + '.']);
      else {
        const sug = SUG.sugerir(consola, v, cat.nombres);
        filas.push([v, `no existe en esta consola.${sug ? ' ' + sug : ''}`]);
      }
      if (POSIX(consola) && v === 'sudo') esperaComando = true;
      continue;
    }
    if (PALABRAS[lc(v)] && POSIX(consola)) { filas.push([v, PALABRAS[lc(v)]]); if (['then', 'do', 'else'].includes(lc(v))) esperaComando = true; continue; }
    if (consola === 'ps' && PS_OPS[lc(v)]) { filas.push([v, PS_OPS[lc(v)]]); continue; }
    // Linux: -la = -l y -a
    if (POSIX(consola) && /^-[a-zA-Z]{2,}$/.test(v) && !cat.opcion(comando, v)) {
      for (const letra of v.slice(1)) filas.push(['-' + letra, cat.opcion(comando, '-' + letra) || `opción -${letra} de ${comando}.`]);
      continue;
    }
    if (/^--?[a-zA-Z0-9]/.test(v) && (consola !== 'cmd' || /^-[a-zA-Z]/.test(v))) { filas.push([v, cat.opcion(comando, v) || `opción ${v} de ${comando}.`]); continue; }
    if (consola === 'cmd' && /^\/[a-zA-Z?]/.test(v)) { filas.push([v, v === '/?' ? 'muestra la ayuda del comando.' : cat.opcion(comando, v) || `modificador ${v} de ${comando}.`]); continue; }
    if (/^["']/.test(v)) { filas.push([v, 'texto entre comillas: va junto como una sola pieza.']); continue; }
    if (/^\{/.test(v)) { filas.push([v, 'bloque de código; dentro, $_ es el elemento que se está procesando.']); continue; }
    if (/^\$\w|^%\w+%$/.test(v)) { filas.push([v, 'variable: se sustituye por su valor.']); continue; }
    if (/[*?]/.test(v)) { filas.push([v, 'patrón con comodines: * es cualquier texto y ? un solo carácter.']); continue; }
    if (/^\d+$/.test(v)) { filas.push([v, 'número.']); continue; }
    filas.push([v, 'argumento: un nombre, una ruta o un valor para el comando.']);
  }
  // Todas con mayúscula inicial y punto final, vengan del catálogo o de aquí.
  return filas.map(([p, t]) => [p, /[.?!»]$/.test(t) ? primeraMayus(t) : primeraMayus(t) + '.']);
}

const api = { explicar, trocear };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Explicar = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
