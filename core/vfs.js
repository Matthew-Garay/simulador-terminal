// Sistema de archivos virtual compartido por los motores de CMD/PowerShell y de Linux.
// Sin DOM. Funciona en el navegador (window.VFS) y en Node (module.exports).
//
// Un árbol es un nodo { n, d, k, m, ... }:
//   - directorio: d = 1 y k = { clave: nodo } (la clave es el nombre tal cual en Linux,
//     y el nombre en minúsculas en Windows, porque allí no distingue mayúsculas).
//   - archivo:    d = 0 y x = texto (o b = tamaño de un binario simulado en Windows).
(function (root) {
'use strict';

const VERSION = 2;
const FORMATO = 'simterm-disco';
const MAX_NODOS = 50000;
const MAX_PROFUNDIDAD = 64;

const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const lc = s => String(s).toLowerCase();
const identidad = s => s;

// Clave con la que se guarda un nombre: minúsculas en Windows, tal cual en Linux.
const claveWin = lc;
const clavePosix = identidad;

// ---------- rutas ----------

// Ruta de Linux relativa a cwd (lista de tramos). "~" apunta a homePath (p. ej. "/home/alumno").
function resolverPosix(cwd, p, homePath) {
  let s = String(p);
  if (s === '~' || s.startsWith('~/')) s = homePath + s.slice(1);
  const out = s.startsWith('/') ? [] : cwd.slice();
  for (const seg of s.split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') out.pop(); else out.push(seg);
  }
  return out;
}

// Ruta de Windows relativa a cwd. Devuelve null si la unidad no es C:.
function resolverWin(cwd, p) {
  let s = String(p).replace(/\//g, '\\');
  let partes;
  if (/^[a-z]:/i.test(s)) {
    if (!/^c:/i.test(s)) return null;
    s = s.slice(2);
    partes = s.startsWith('\\') ? [] : cwd.slice();
  } else {
    partes = s.startsWith('\\') ? [] : cwd.slice();
  }
  for (const seg of s.split('\\')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') partes.pop(); else partes.push(seg);
  }
  return partes;
}

// Busca un nodo por tramos. Devuelve el nodo o null. keyOf decide cómo se guarda cada nombre.
function buscar(fs, partes, keyOf = identidad) {
  let n = fs;
  for (const p of partes) {
    if (!n || !n.d) return null;
    const k = keyOf(p);
    if (!hasOwn(n.k, k)) return null;
    n = n.k[k];
  }
  return n || null;
}

// Nombres canónicos (con las mayúsculas originales) de una ruta que ya existe.
function canonico(fs, partes, keyOf = identidad) {
  const out = [];
  let n = fs;
  for (const p of partes) {
    n = n.k[keyOf(p)];
    out.push(n.n);
  }
  return out;
}

// Hijos ordenados por nombre.
function hijos(dir, orden) {
  const lista = Object.values(dir.k);
  return orden ? lista.sort(orden) : lista;
}

// Pone a un nodo un nombre y lo guarda en el directorio padre.
function agregar(dir, nodo, keyOf = identidad) {
  dir.k[keyOf(nodo.n)] = nodo;
  return dir;
}

// ---------- comodines ----------

// Convierte un patrón con * y ? en una expresión regular que debe cubrir todo el nombre.
function regexComodin(patron, ignorarMayusculas) {
  const cuerpo = String(patron).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp('^' + cuerpo + '$', ignorarMayusculas ? 'i' : '');
}
const tieneComodin = s => /[*?]/.test(s);

// ---------- borrado seguro ----------

// Motivo por el que no se debe borrar una ruta (o null si se puede borrar).
// "raiz": la raíz del disco. "hogar": la carpeta del usuario, que solo se borra con -r.
function protegida(partes, { homeParts = [], recursivo = false } = {}) {
  if (!partes.length) return 'raiz';
  const igual = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  if (igual(partes, homeParts) && !recursivo) return 'hogar';
  return null;
}

// ---------- exportar e importar ----------

// Comprueba la estructura de un árbol. Devuelve null si es válido o un mensaje de error.
function validarArbol(nodo, keyOf, contador = { n: 0 }, profundidad = 0) {
  if (!nodo || typeof nodo !== 'object') return 'nodo que no es un objeto';
  if (++contador.n > MAX_NODOS) return `demasiados elementos (máximo ${MAX_NODOS})`;
  if (profundidad > MAX_PROFUNDIDAD) return `carpetas demasiado anidadas (máximo ${MAX_PROFUNDIDAD})`;
  const raiz = profundidad === 0 && nodo.n === '/';   // la raíz de Linux se llama "/"
  if (typeof nodo.n !== 'string' || !nodo.n.length || (!raiz && /[\\/\0]/.test(nodo.n))) return `nombre no válido: ${JSON.stringify(nodo.n)}`;
  if (nodo.d === 1) {
    if (!nodo.k || typeof nodo.k !== 'object' || Array.isArray(nodo.k)) return `carpeta «${nodo.n}» sin contenido válido`;
    for (const clave of Object.keys(nodo.k)) {
      const hijo = nodo.k[clave];
      if (hijo && typeof hijo.n === 'string' && keyOf(hijo.n) !== clave) return `clave «${clave}» no coincide con «${hijo.n}»`;
      const err = validarArbol(hijo, keyOf, contador, profundidad + 1);
      if (err) return err;
    }
    return null;
  }
  if (nodo.d === 0) {
    if (nodo.x !== undefined && typeof nodo.x !== 'string') return `archivo «${nodo.n}» con contenido no válido`;
    if (nodo.b !== undefined && (typeof nodo.b !== 'number' || nodo.b < 0)) return `archivo «${nodo.n}» con tamaño no válido`;
    return null;
  }
  return `elemento «${nodo.n}» sin tipo válido`;
}

// Estado completo -> texto JSON con cabecera de formato y versión.
// srv (disco del servidor) es opcional: los discos guardados antes de existir no lo traen.
function exportar({ cmd, lin, srv }) {
  const datos = { formato: FORMATO, version: VERSION, cmd, lin };
  if (srv !== undefined) datos.srv = srv;
  return JSON.stringify(datos, null, 1) + '\n';
}

// Texto JSON -> { ok: true, estado } o { ok: false, error }.
// Acepta la versión 1 (el estado de CMD y Linux guardado antes de existir la cabecera) y la 2.
function importar(texto) {
  let datos;
  try { datos = JSON.parse(texto); } catch (e) { return { ok: false, error: 'El archivo no es JSON válido.' }; }
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) return { ok: false, error: 'El contenido no es un objeto.' };
  if (datos.formato !== undefined && datos.formato !== FORMATO) return { ok: false, error: `Formato desconocido: ${JSON.stringify(datos.formato)}.` };
  if (datos.formato === undefined) {
    // Versión 1: solo tenía los discos, sin cabecera.
    if (datos.fs) return { ok: false, error: 'Versión 1 no admitida aquí: abre el disco con la versión actual de la página.' };
    return { ok: false, error: 'Falta la cabecera de formato.' };
  }
  if (datos.version !== VERSION) return { ok: false, error: `Versión ${JSON.stringify(datos.version)} no admitida (se espera ${VERSION}).` };
  const discos = [['cmd', claveWin], ['lin', clavePosix]];
  if (datos.srv !== undefined) discos.push(['srv', clavePosix]);
  for (const [nombre, keyOf] of discos) {
    const e = datos[nombre];
    if (!e || typeof e !== 'object') return { ok: false, error: `Falta el disco «${nombre}».` };
    if (!e.fs || e.fs.d !== 1) return { ok: false, error: `El disco «${nombre}» no tiene una carpeta raíz válida.` };
    const err = validarArbol(e.fs, keyOf);
    if (err) return { ok: false, error: `Disco «${nombre}»: ${err}.` };
    if (e.env !== undefined && (typeof e.env !== 'object' || Array.isArray(e.env))) return { ok: false, error: `Disco «${nombre}»: variables de entorno no válidas.` };
    if (e.done !== undefined && (typeof e.done !== 'object' || Array.isArray(e.done))) return { ok: false, error: `Disco «${nombre}»: progreso no válido.` };
  }
  const estado = { cmd: datos.cmd, lin: datos.lin };
  if (datos.srv !== undefined) estado.srv = datos.srv;
  return { ok: true, estado };
}

const api = {
  VERSION, FORMATO, claveWin, clavePosix,
  resolverPosix, resolverWin, buscar, canonico, hijos, agregar,
  regexComodin, tieneComodin, protegida,
  validarArbol, exportar, importar,
};
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.VFS = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
