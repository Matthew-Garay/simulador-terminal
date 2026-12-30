// Motor del simulador de Linux: un bash simplificado sobre un disco virtual en memoria.
// Sin DOM. Funciona en el navegador (window.LinuxEngine) y en Node (module.exports).
(function (root) {
'use strict';
const VFS = typeof require === 'function' ? require('./core/vfs.js') : root.VFS;
const TOPO = typeof require === 'function' ? require('./sim/topology.js') : root.Topology;
const RT = typeof require === 'function' ? require('./core/runtime.js') : root.Runtime;
const PROC = typeof require === 'function' ? require('./sim/procesos.js') : root.Procesos;
const LAB = typeof require === 'function' ? require('./sim/laboratorio.js') : root.Laboratorio;
const HERR = typeof require === 'function' ? require('./core/herramientas.js') : root.Herramientas;
const SUG = typeof require === 'function' ? require('./core/sugerencias.js') : root.Sugerencias;

const USER = 'alumno', HOST = 'pc-practicas', HOST_SERVIDOR = 'web01', SHELL_PID = 1210;
const HOME = ['home', USER];
const MAX_STEPS = 10000, MAX_DEPTH = 8, MAX_SEQ = 10000;
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const BIT = { r: 0, w: 1, x: 2 };
const T0 = Date.UTC(2026, 11, 1, 9, 0);              // fecha fija de los archivos de ejemplo
const ENC = new TextEncoder();

// ---------- utilidades ----------
const cmpName = (a, b) => a.localeCompare(b, 'en');
const pad2 = n => String(n).padStart(2, '0');
const bytes = s => ENC.encode(s).length;
const lines = s => (s ? (s.endsWith('\n') ? s.slice(0, -1) : s).split('\n') : []);
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const child = (dir, name) => (dir && dir.d && hasOwn(dir.k, name) ? dir.k[name] : null);
const kidsOf = dir => Object.keys(dir.k).sort(cmpName).map(k => dir.k[k]);
const owner = c => (c.root ? 'root' : USER);
const absPath = parts => '/' + parts.join('/');
const OK = (o = '', code = 0) => ({ o, e: '', code });
const E = (msg, code = 1) => ({ o: '', e: msg + '\n', code });
class ShellErr extends Error { constructor(msg, code = 2) { super(msg); this.code = code; } }

// ---------- nodos del disco ----------
const newDir = (name, own, perm = 'rwxr-xr-x', m = Date.now()) => ({ d: 1, n: name, o: own, g: own, p: perm, m, k: {} });
const newFile = (name, text, own, perm = 'rw-r--r--', m = Date.now()) => ({ d: 0, n: name, o: own, g: own, p: perm, m, x: text });
const add = (dir, ...nodes) => { for (const n of nodes) dir.k[n.n] = n; return dir; };

function defaultFS() {
  const u = USER;
  const documentos = add(newDir('Documentos', u, 'rwxr-xr-x', T0),
    newFile('apuntes.txt', 'Apuntes de Linux\n- pwd: dónde estoy\n- ls: qué hay aquí\n- cd: cambiar de carpeta\n- cat: leer un archivo\n', u, 'rw-r--r--', T0),
    newFile('tareas.txt', 'Repasar comandos de Linux\nPracticar grep el lunes\nEntregar el informe el viernes\nCopia de seguridad el viernes\n', u, 'rw-r--r--', T0),
    newFile('notas.md', '# Notas\n\nLos permisos se ven con ls -l.\n', u, 'rw-r--r--', T0));
  const alumno = add(newDir(USER, u, 'rwxr-xr-x', T0), documentos,
    add(newDir('Descargas', u, 'rwxr-xr-x', T0), newFile('instalador.sh', '#!/bin/bash\necho "Instalando..."\n', u, 'rw-r--r--', T0)),
    add(newDir('Escritorio', u, 'rwxr-xr-x', T0), newFile('leeme.txt', 'Bienvenido al simulador de Linux.\nNada de lo que hagas aquí toca tu equipo real.\n', u, 'rw-r--r--', T0)),
    newDir('proyectos', u, 'rwxr-xr-x', T0),
    newFile('.bashrc', 'alias ll="ls -la"\n', u, 'rw-r--r--', T0));
  const syslog = Object.assign(newFile('syslog',
    'Dec 18 09:00:01 pc-practicas systemd[1]: Started Session 1 of user alumno.\n' +
    'Dec 18 09:00:02 pc-practicas kernel: Linux version 6.8.0-simulado\n' +
    'Dec 18 09:05:17 pc-practicas sshd[812]: Server listening on 0.0.0.0 port 22.\n' +
    'Dec 18 09:10:44 pc-practicas cron[644]: (root) CMD (run-parts /etc/cron.hourly)\n', 'root', 'rw-r-----', T0), { g: 'adm' });
  return add(newDir('/', 'root'),
    newDir('bin', 'root'),
    add(newDir('etc', 'root'),
      newFile('hostname', HOST + '\n', 'root'),
      newFile('os-release', 'NAME="Ubuntu"\nVERSION_ID="24.04"\nID=ubuntu\nPRETTY_NAME="Ubuntu 24.04 LTS (simulado)"\n', 'root'),
      newFile('passwd', 'root:x:0:0:root:/root:/bin/bash\nalumno:x:1000:1000:Alumno:/home/alumno:/bin/bash\n', 'root')),
    add(newDir('home', 'root'), alumno),
    add(newDir('root', 'root', 'rwx------'), newFile('secreto.txt', 'Solo root puede leer esto.\n', 'root', 'rw-------')),
    newDir('tmp', 'root', 'rwxrwxrwt'),
    add(newDir('usr', 'root'), newDir('bin', 'root'), newDir('share', 'root')),
    add(newDir('var', 'root'), add(newDir('log', 'root'), syslog)));
}

const PROCS0 = PROC.linuxBase(USER, SHELL_PID);

function defaultEnv() {
  return { USER, LOGNAME: USER, HOME: '/home/' + USER, SHELL: '/bin/bash', PWD: '/home/' + USER,
    HOSTNAME: HOST, PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'es_ES.UTF-8', TERM: 'xterm-256color' };
}

// ---------- rutas y permisos ----------
const resolvePath = (cwd, p) => VFS.resolverPosix(cwd, p, '/home/' + USER);
const walk = (fs, parts) => VFS.buscar(fs, parts, VFS.clavePosix);

function allowed(node, perm, root) {
  if (root) return true;
  const who = node.o === USER ? 0 : node.g === USER ? 1 : 2;
  return node.p[who * 3 + BIT[perm]] === perm;
}
const writable = (dir, c) => allowed(dir, 'w', c.root) && allowed(dir, 'x', c.root);

// Busca una ruta. Devuelve {parts, node, par, name} o {err} (mensajes como en bash).
function lookup(c, p) {
  const parts = resolvePath(c.cwd, p);
  let n = c.fs, par = null;
  for (const name of parts) {
    if (!n.d) return { parts, err: 'Not a directory' };
    if (!allowed(n, 'x', c.root)) return { parts, err: 'Permission denied' };
    par = n; n = child(n, name);
    if (!n) return { parts, err: 'No such file or directory', par };
  }
  return { parts, node: n, par, name: parts.length ? parts[parts.length - 1] : '' };
}
// Para crear o borrar: carpeta contenedora y nombre nuevo.
function where(c, p) {
  const parts = resolvePath(c.cwd, p);
  if (!parts.length) return { err: 'File exists' };
  const name = parts[parts.length - 1];
  const r = lookup(c, absPath(parts.slice(0, -1)));
  if (r.err) return { err: r.err };
  if (!r.node.d) return { err: 'Not a directory' };
  return { dir: r.node, name, parts };
}
function readFile(c, p) {
  const r = lookup(c, p);
  if (r.err) return { err: r.err };
  if (r.node.d) return { err: 'Is a directory' };
  if (!allowed(r.node, 'r', c.root)) return { err: 'Permission denied' };
  return { text: r.node.x };
}
// Escribe texto en un archivo (lo crea si no existe). Devuelve null o un mensaje de error.
function saveFile(c, p, text, append) {
  const r = lookup(c, p);
  if (!r.err) {
    if (r.node.d) return 'Is a directory';
    if (!allowed(r.node, 'w', c.root)) return 'Permission denied';
    r.node.x = append ? r.node.x + text : text;
    r.node.m = Date.now();
    return null;
  }
  if (r.err !== 'No such file or directory') return r.err;
  const w = where(c, p);
  if (w.err) return w.err;
  if (!writable(w.dir, c)) return 'Permission denied';
  w.dir.k[w.name] = newFile(w.name, text, owner(c));
  w.dir.m = Date.now();
  return null;
}
function mkdirP(c, p) {
  let n = c.fs;
  for (const name of resolvePath(c.cwd, p)) {
    if (!n.d) return 'Not a directory';
    let next = child(n, name);
    if (!next) {
      if (!writable(n, c)) return 'Permission denied';
      next = newDir(name, owner(c)); n.k[name] = next; n.m = Date.now();
    }
    n = next;
  }
  return null;
}
function cloneNode(node, name, c) {
  const own = owner(c), m = Date.now();
  if (!node.d) return newFile(name, node.x, own, node.p, m);
  const d = newDir(name, own, node.p, m);
  for (const k of Object.keys(node.k)) d.k[k] = cloneNode(node.k[k], k, c);
  return d;
}
function applyMode(p, mode) {
  if (/^[0-7]{3,4}$/.test(mode)) {
    return mode.slice(-3).split('').map(d => (+d & 4 ? 'r' : '-') + (+d & 2 ? 'w' : '-') + (+d & 1 ? 'x' : '-')).join('');
  }
  const cur = p.split('');
  for (const clause of mode.split(',')) {
    const m = /^([ugoa]*)([-+=])([rwx]*)$/.exec(clause);
    if (!m) return null;
    const targets = new Set();
    for (const ch of m[1] || 'a') {
      if (ch === 'a') { targets.add(0); targets.add(1); targets.add(2); } else targets.add({ u: 0, g: 1, o: 2 }[ch]);
    }
    for (const t of targets) {
      if (m[2] === '=') for (const b of 'rwx') cur[t * 3 + BIT[b]] = '-';
      for (const b of m[3]) cur[t * 3 + BIT[b]] = m[2] === '-' ? '-' : b;
    }
  }
  return cur.join('');
}

// ---------- opciones y formato ----------
function parseFlags(a, name, letters) {
  const flags = new Set(), rest = [];
  let endOpts = false;
  for (const x of a) {
    if (!endOpts && x === '--') { endOpts = true; continue; }
    if (!endOpts && x.length > 1 && x[0] === '-') {
      for (const ch of x.slice(1)) {
        if (!letters.includes(ch)) return { err: `${name}: invalid option -- '${ch}'\nTry '${name} --help' for more information.` };
        flags.add(ch);
      }
    } else rest.push(x);
  }
  return { flags, rest };
}
const fmtDate = m => { const d = new Date(m); return `${MON[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
function fmtSize(b) {
  if (b < 1024) return String(b);
  const u = ['K', 'M', 'G'];
  let v = b, i = -1;
  while (v >= 1024 && i < 2) { v /= 1024; i++; }
  return (v < 10 ? v.toFixed(1) : String(Math.ceil(v))) + u[i];
}
const sizeOf = (n, human) => { const b = n.d ? 4096 : bytes(n.x); return human ? fmtSize(b) : String(b); };
const wildRe = (p, ci) => VFS.regexComodin(p, ci);

// ---------- comandos ----------
const LX = {};

LX.pwd = (a, c) => OK(absPath(c.cwd) + '\n');

LX.cd = (a, c) => {
  if (a.length > 1) return E('bash: cd: too many arguments');
  const target = a[0] ?? '~';
  const r = lookup(c, target);
  if (r.err) return E(`bash: cd: ${target}: ${r.err}`);
  if (!r.node.d) return E(`bash: cd: ${target}: Not a directory`);
  if (!allowed(r.node, 'x', c.root)) return E(`bash: cd: ${target}: Permission denied`);
  c.setCwd(r.parts);
  return OK();
};

LX.ls = (a, c) => {
  const p = parseFlags(a, 'ls', 'alhR1');
  if (p.err) return E(p.err, 2);
  const F = p.flags, paths = p.rest.length ? p.rest : ['.'];
  const human = F.has('h');
  const files = [], dirs = [];
  let e = '', code = 0;
  for (const path of paths) {
    const r = lookup(c, path);
    if (r.err) { e += `ls: cannot access '${path}': ${r.err}\n`; code = 2; continue; }
    (r.node.d ? dirs : files).push({ name: path, node: r.node });
  }
  const entriesOf = d => {
    const list = [];
    if (F.has('a')) list.push({ name: '.', node: d }, { name: '..', node: d });
    for (const k of kidsOf(d)) if (F.has('a') || k.n[0] !== '.') list.push({ name: k.n, node: k });
    return list;
  };
  const longRow = x => {
    const n = x.node;
    const links = n.d ? String(2 + kidsOf(n).filter(k => k.d).length).padStart(2) : ' 1';
    const size = sizeOf(n, human).padStart(human ? 5 : 6);
    return `${(n.d ? 'd' : '-') + n.p} ${links} ${n.o.padEnd(7)} ${n.g.padEnd(7)} ${size} ${fmtDate(n.m)} ${x.name}`;
  };
  const rowsOf = (list, isDirList) => {
    if (!list.length) return [];
    if (F.has('l')) {
      if (!isDirList) return list.map(longRow);   // ls -l archivo: sin línea "total"
      const total = list.reduce((s, x) => s + Math.ceil((x.node.d ? 4096 : bytes(x.node.x)) / 4096) * 4, 0);
      return [`total ${total}`, ...list.map(longRow)];
    }
    if (!list.length) return [];
    if (F.has('1') || !c.tty) return list.map(x => x.name);
    return [list.map(x => x.name).join('  ')];
  };
  let o = '';
  const emit = arr => { for (const l of arr) o += l + '\n'; };
  emit(rowsOf(files, false));
  for (const d of dirs) {
    if (!allowed(d.node, 'r', c.root)) { e += `ls: cannot open directory '${d.name}': Permission denied\n`; code = 2; continue; }
    if (paths.length > 1) o += (o ? '\n' : '') + d.name + ':\n';
    emit(rowsOf(entriesOf(d.node), true));
  }
  return { o, e, code };
};

LX.cat = (a, c) => {
  const p = parseFlags(a, 'cat', 'n');
  if (p.err) return E(p.err, 1);
  let o = '', e = '', code = 0, num = 1;
  for (const f of p.rest.length ? p.rest : ['-']) {
    let text;
    if (f === '-') { if (c.stdin == null) continue; text = c.stdin; }
    else { const r = readFile(c, f); if (r.err) { e += `cat: ${f}: ${r.err}\n`; code = 1; continue; } text = r.text; }
    if (p.flags.has('n')) { for (const l of lines(text)) o += `${String(num++).padStart(6)}\t${l}\n`; }
    else o += text;
  }
  return { o, e, code };
};

LX.echo = a => {
  let nl = true, args = a;
  if (args[0] === '-n') { nl = false; args = args.slice(1); }
  return OK(args.join(' ') + (nl ? '\n' : ''));
};

LX.printf = a => {
  if (!a.length) return E('printf: usage: printf [-v var] format [arguments]', 2);
  let i = 1;
  const txt = a[0].replace(/%[sd]/g, () => (i < a.length ? a[i++] : ''))
    .replace(/\\n/g, '\n').replace(/\\t/g, '\t');
  return OK(txt);
};

LX.mkdir = (a, c) => {
  const p = parseFlags(a, 'mkdir', 'p');
  if (p.err) return E(p.err, 1);
  if (!p.rest.length) return E("mkdir: missing operand\nTry 'mkdir --help' for more information.", 1);
  let e = '', code = 0;
  for (const x of p.rest) {
    if (p.flags.has('p')) { const err = mkdirP(c, x); if (err) { e += `mkdir: cannot create directory '${x}': ${err}\n`; code = 1; } continue; }
    const w = where(c, x);
    if (w.err) { e += `mkdir: cannot create directory '${x}': ${w.err}\n`; code = 1; continue; }
    if (child(w.dir, w.name)) { e += `mkdir: cannot create directory '${x}': File exists\n`; code = 1; continue; }
    if (!writable(w.dir, c)) { e += `mkdir: cannot create directory '${x}': Permission denied\n`; code = 1; continue; }
    w.dir.k[w.name] = newDir(w.name, owner(c)); w.dir.m = Date.now();
  }
  return { o: '', e, code };
};

LX.rmdir = (a, c) => {
  if (!a.length) return E("rmdir: missing operand\nTry 'rmdir --help' for more information.", 1);
  let e = '', code = 0;
  for (const x of a) {
    const r = lookup(c, x);
    if (r.err) { e += `rmdir: failed to remove '${x}': ${r.err}\n`; code = 1; continue; }
    if (!r.node.d) { e += `rmdir: failed to remove '${x}': Not a directory\n`; code = 1; continue; }
    if (Object.keys(r.node.k).length) { e += `rmdir: failed to remove '${x}': Directory not empty\n`; code = 1; continue; }
    if (!r.par || !writable(r.par, c)) { e += `rmdir: failed to remove '${x}': Permission denied\n`; code = 1; continue; }
    delete r.par.k[r.name]; r.par.m = Date.now();
  }
  return { o: '', e, code };
};

LX.rm = (a, c) => {
  const p = parseFlags(a, 'rm', 'rfR');
  if (p.err) return E(p.err, 1);
  if (!p.rest.length) return E("rm: missing operand\nTry 'rm --help' for more information.", 1);
  const rec = p.flags.has('r') || p.flags.has('R'), force = p.flags.has('f');
  let e = '', code = 0;
  for (const x of p.rest) {
    if (VFS.protegida(resolvePath(c.cwd, x), { recursivo: rec }) === 'raiz') { e += "rm: it is dangerous to operate recursively on '/'\n"; code = 1; continue; }
    const r = lookup(c, x);
    if (r.err) { if (!force) { e += `rm: cannot remove '${x}': ${r.err}\n`; code = 1; } continue; }
    if (r.node.d && !rec) { e += `rm: cannot remove '${x}': Is a directory\n`; code = 1; continue; }
    if (!r.par || !writable(r.par, c)) { e += `rm: cannot remove '${x}': Permission denied\n`; code = 1; continue; }
    delete r.par.k[r.name]; r.par.m = Date.now();
  }
  return { o: '', e, code };
};

// cp y mv comparten la lógica de "destino": si es carpeta, se entra en ella.
function destOf(c, dest) {
  const dr = lookup(c, dest);
  const isDir = !dr.err && dr.node.d;
  return { isDir, dr };
}

LX.cp = (a, c) => {
  const p = parseFlags(a, 'cp', 'rR');
  if (p.err) return E(p.err, 1);
  if (p.rest.length < 2) return E(p.rest.length ? `cp: missing destination file operand after '${p.rest[0]}'` : 'cp: missing file operand', 1);
  const rec = p.flags.has('r') || p.flags.has('R');
  const srcs = p.rest.slice(0, -1), dest = p.rest[p.rest.length - 1];
  const { isDir, dr } = destOf(c, dest);
  if (srcs.length > 1 && !isDir) return E(`cp: target '${dest}' is not a directory`, 1);
  let e = '', code = 0;
  for (const s of srcs) {
    const sr = lookup(c, s);
    if (sr.err) { e += `cp: cannot stat '${s}': ${sr.err}\n`; code = 1; continue; }
    if (sr.node.d && !rec) { e += `cp: -r not specified; omitting directory '${s}'\n`; code = 1; continue; }
    if (!allowed(sr.node, 'r', c.root)) { e += `cp: cannot open '${s}' for reading: Permission denied\n`; code = 1; continue; }
    let dirNode, name;
    if (isDir) { dirNode = dr.node; name = sr.name; }
    else {
      const w = where(c, dest);
      if (w.err) { e += `cp: cannot create regular file '${dest}': ${w.err}\n`; code = 1; continue; }
      dirNode = w.dir; name = w.name;
    }
    const ex = child(dirNode, name);
    if (ex && ex === sr.node) { e += `cp: '${s}' and '${dest}' are the same file\n`; code = 1; continue; }
    if (ex && ex.d && !sr.node.d) { e += `cp: cannot overwrite directory '${dest}' with non-directory\n`; code = 1; continue; }
    if (ex ? !allowed(ex, 'w', c.root) : !writable(dirNode, c)) { e += `cp: cannot create regular file '${dest}': Permission denied\n`; code = 1; continue; }
    dirNode.k[name] = cloneNode(sr.node, name, c);
    dirNode.m = Date.now();
  }
  return { o: '', e, code };
};

LX.mv = (a, c) => {
  const p = parseFlags(a, 'mv', 'fi');
  if (p.err) return E(p.err, 1);
  if (p.rest.length < 2) return E(p.rest.length ? `mv: missing destination file operand after '${p.rest[0]}'` : 'mv: missing file operand', 1);
  const srcs = p.rest.slice(0, -1), dest = p.rest[p.rest.length - 1];
  const { isDir, dr } = destOf(c, dest);
  if (srcs.length > 1 && !isDir) return E(`mv: target '${dest}' is not a directory`, 1);
  let e = '', code = 0;
  for (const s of srcs) {
    const sr = lookup(c, s);
    if (sr.err) { e += `mv: cannot stat '${s}': ${sr.err}\n`; code = 1; continue; }
    let dirNode, name, target;
    if (isDir) { dirNode = dr.node; name = sr.name; target = [...dr.parts, name]; }
    else {
      const w = where(c, dest);
      if (w.err) { e += `mv: cannot move '${s}' to '${dest}': ${w.err}\n`; code = 1; continue; }
      dirNode = w.dir; name = w.name; target = w.parts;
    }
    const inside = target.length >= sr.parts.length && sr.parts.every((x, i) => x === target[i]);
    if (sr.node.d && inside) { e += `mv: cannot move '${s}' to a subdirectory of itself, '${dest}'\n`; code = 1; continue; }
    const ex = child(dirNode, name);
    if (ex === sr.node) continue;
    if (ex && ex.d && !sr.node.d) { e += `mv: cannot overwrite directory '${dest}' with non-directory\n`; code = 1; continue; }
    if (!sr.par || !writable(sr.par, c) || !writable(dirNode, c)) { e += `mv: cannot move '${s}' to '${dest}': Permission denied\n`; code = 1; continue; }
    delete sr.par.k[sr.name]; sr.par.m = Date.now();
    sr.node.n = name; dirNode.k[name] = sr.node; dirNode.m = Date.now();
  }
  return { o: '', e, code };
};

LX.touch = (a, c) => {
  const p = parseFlags(a, 'touch', '');
  if (p.err) return E(p.err, 1);
  if (!p.rest.length) return E("touch: missing file operand\nTry 'touch --help' for more information.", 1);
  let e = '', code = 0;
  for (const f of p.rest) {
    const r = lookup(c, f);
    if (!r.err) { r.node.m = Date.now(); continue; }
    if (r.err !== 'No such file or directory') { e += `touch: cannot touch '${f}': ${r.err}\n`; code = 1; continue; }
    const w = where(c, f);
    if (w.err) { e += `touch: cannot touch '${f}': ${w.err}\n`; code = 1; continue; }
    if (!writable(w.dir, c)) { e += `touch: cannot touch '${f}': Permission denied\n`; code = 1; continue; }
    w.dir.k[w.name] = newFile(w.name, '', owner(c)); w.dir.m = Date.now();
  }
  return { o: '', e, code };
};

function headTail(a, c, name, fromEnd) {
  let n = 10; const files = [];
  for (let k = 0; k < a.length; k++) {
    const x = a[k];
    if (x === '-n') n = parseInt(a[++k], 10);
    else if (/^-\d+$/.test(x)) n = parseInt(x.slice(1), 10);
    else if (x.length > 1 && x[0] === '-') return E(`${name}: invalid option -- '${x[1]}'`, 1);
    else files.push(x);
  }
  if (Number.isNaN(n) || n < 0) return E(`${name}: invalid number of lines`, 1);
  let o = '', e = '', code = 0;
  const srcs = files.length ? files : ['-'];
  srcs.forEach((f, idx) => {
    let text, label = f;
    if (f === '-') { if (c.stdin == null) return; text = c.stdin; label = 'standard input'; }
    else { const r = readFile(c, f); if (r.err) { e += `${name}: cannot open '${f}' for reading: ${r.err}\n`; code = 1; return; } text = r.text; }
    if (files.length > 1) o += (idx ? '\n' : '') + `==> ${label} <==\n`;
    const ls = lines(text);
    const pick = fromEnd ? ls.slice(Math.max(0, ls.length - n)) : ls.slice(0, n);
    o += pick.map(l => l + '\n').join('');
  });
  return { o, e, code };
}
LX.head = (a, c) => headTail(a, c, 'head', false);
LX.tail = (a, c) => headTail(a, c, 'tail', true);

LX.wc = (a, c) => {
  const p = parseFlags(a, 'wc', 'lwc');
  if (p.err) return E(p.err, 1);
  const want = ['l', 'w', 'c'].filter(k => p.flags.size === 0 || p.flags.has(k));
  const srcs = p.rest.length ? p.rest : ['-'];
  const count = t => ({ l: (t.match(/\n/g) || []).length, w: t.split(/\s+/).filter(Boolean).length, c: bytes(t) });
  const fmt = (v, name) => {
    const w = want.length === 1 ? 1 : 7;
    const nums = want.map(k => String(v[k]).padStart(w)).join(' ');
    return name ? `${nums} ${name}` : nums;
  };
  let o = '', e = '', code = 0;
  const tot = { l: 0, w: 0, c: 0 };
  for (const f of srcs) {
    let text, name = f;
    if (f === '-') { if (c.stdin == null) continue; text = c.stdin; name = ''; }
    else { const r = readFile(c, f); if (r.err) { e += `wc: ${f}: ${r.err}\n`; code = 1; continue; } text = r.text; }
    const v = count(text);
    for (const k of ['l', 'w', 'c']) tot[k] += v[k];
    o += fmt(v, name) + '\n';
  }
  if (srcs.length > 1) o += fmt(tot, 'total') + '\n';
  return { o, e, code };
};

function walkFiles(dir, label, out, c) {
  for (const k of kidsOf(dir)) {
    const path = label.replace(/\/$/, '') + '/' + k.n;
    if (k.d) walkFiles(k, path, out, c);
    else if (allowed(k, 'r', c.root)) out.push({ label: path, text: k.x });
  }
}
LX.grep = (a, c) => {
  const p = parseFlags(a, 'grep', 'ivncrlEH');
  if (p.err) return E(p.err, 2);
  if (!p.rest.length) return E("Usage: grep [OPTION]... PATTERNS [FILE]...\nTry 'grep --help' for more information.", 2);
  const [pat, ...files] = p.rest;
  let re;
  try { re = new RegExp(pat, p.flags.has('i') ? 'i' : ''); } catch (er) { return E('grep: Invalid regular expression', 2); }
  const F = p.flags, rec = F.has('r');
  const targets = [];
  let e = '', code = 0;
  if (!files.length) {
    if (c.stdin == null) return OK('', 1);
    targets.push({ label: '', text: c.stdin });
  } else {
    for (const f of files) {
      const r = lookup(c, f);
      if (r.err) { e += `grep: ${f}: ${r.err}\n`; code = 2; continue; }
      if (r.node.d) {
        if (!rec) { e += `grep: ${f}: Is a directory\n`; code = 2; continue; }
        walkFiles(r.node, f, targets, c);
        continue;
      }
      if (!allowed(r.node, 'r', c.root)) { e += `grep: ${f}: Permission denied\n`; code = 2; continue; }
      targets.push({ label: f, text: r.node.x });
    }
  }
  const multi = files.length > 1 || rec;
  let o = '', matched = false;
  for (const t of targets) {
    const pre = multi && t.label ? t.label + ':' : '';
    let count = 0;
    lines(t.text).forEach((l, i) => {
      if (re.test(l) === F.has('v')) return;
      count++; matched = true;
      if (!F.has('c') && !F.has('l')) o += pre + (F.has('n') ? (i + 1) + ':' : '') + l + '\n';
    });
    if (F.has('c')) o += pre + count + '\n';
    if (F.has('l') && count) o += t.label + '\n';
  }
  if (code === 0 && !matched) code = 1;
  return { o, e, code };
};

// Filtros de find por tamaño (-size +1k, -size -2M, -size 512c), por permisos (-perm 644, -perm -644) y por dueño.
function filtroTamano(texto) {
  const m = /^([+-]?)(\d+)([ckMG]?)$/.exec(texto);
  if (!m) return null;
  const n = +m[2] * ({ '': 512, c: 1, k: 1024, M: 1048576, G: 1073741824 })[m[3]];
  return node => { const b = node.d ? 0 : bytes(node.x); return m[1] === '+' ? b > n : m[1] === '-' ? b < n : b === n; };
}
function filtroPerm(texto) {
  const menos = texto[0] === '-', modo = menos ? texto.slice(1) : texto;
  if (!/^[0-7]{3,4}$/.test(modo)) return null;
  const quiero = parseInt(modo, 8);
  const octal = p => [0, 3, 6].map(i => (p[i] === 'r' ? 4 : 0) + (p[i + 1] === 'w' ? 2 : 0) + (p[i + 2] === 'x' || p[i + 2] === 's' || p[i + 2] === 't' ? 1 : 0)).join('');
  return node => { const tengo = parseInt(octal(node.p || ''), 8); return menos ? (tengo & quiero) === quiero : tengo === quiero; };
}
LX.find = (a, c) => {
  let start = '.', k = 0;
  if (a.length && a[0][0] !== '-') { start = a[0]; k = 1; }
  let name = null, type = null, ci = false;
  const filtros = [];
  for (; k < a.length; k++) {
    const x = a[k];
    if (x === '-name' || x === '-iname') { name = a[++k] ?? ''; ci = x === '-iname'; }
    else if (x === '-type') type = a[++k];
    else if (x === '-size') { const f = filtroTamano(a[++k] ?? ''); if (!f) return E(`find: invalid -size '${a[k]}'`, 1); filtros.push(f); }
    else if (x === '-perm') { const f = filtroPerm(a[++k] ?? ''); if (!f) return E(`find: invalid mode '${a[k]}'`, 1); filtros.push(f); }
    else if (x === '-user') { const u = a[++k] ?? ''; filtros.push(node => node.o === u); }
    else return E(`find: unknown predicate '${x}'`, 1);
  }
  const r = lookup(c, start);
  if (r.err) return E(`find: '${start}': ${r.err}`, 1);
  const re = name !== null ? wildRe(name, ci) : null;
  const out = []; let e = '', code = 0;
  const visit = (node, shown) => {
    const typeOk = !type || (type === 'd' ? node.d : type === 'f' ? !node.d : true);
    const nameOk = !re || re.test(node.n);
    const extraOk = filtros.every(f => f(node));
    if (typeOk && nameOk && extraOk) out.push(shown);
    if (!node.d) return;
    if (!allowed(node, 'r', c.root)) { e += `find: '${shown}': Permission denied\n`; code = 1; return; }
    for (const k of kidsOf(node)) visit(k, shown.replace(/\/$/, '') + '/' + k.n);
  };
  visit(r.node, start);
  return { o: out.map(x => x + '\n').join(''), e, code };
};

LX.sort = (a, c) => {
  const p = parseFlags(a, 'sort', 'rnu');
  if (p.err) return E(p.err, 2);
  let arr = [], e = '', code = 0;
  for (const f of p.rest.length ? p.rest : ['-']) {
    if (f === '-') { if (c.stdin != null) arr.push(...lines(c.stdin)); continue; }
    const r = readFile(c, f);
    if (r.err) { e += `sort: cannot read: ${f}: ${r.err}\n`; code = 2; continue; }
    arr.push(...lines(r.text));
  }
  const cmpStr = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  arr.sort(p.flags.has('n') ? (x, y) => ((parseFloat(x) || 0) - (parseFloat(y) || 0)) || cmpStr(x, y) : cmpStr);
  if (p.flags.has('r')) arr.reverse();
  if (p.flags.has('u')) arr = arr.filter((l, i) => i === 0 || l !== arr[i - 1]);
  return { o: arr.map(l => l + '\n').join(''), e, code };
};

LX.uniq = (a, c) => {
  const p = parseFlags(a, 'uniq', 'c');
  if (p.err) return E(p.err, 1);
  let text;
  if (p.rest.length) { const r = readFile(c, p.rest[0]); if (r.err) return E(`uniq: ${p.rest[0]}: ${r.err}`, 1); text = r.text; }
  else { if (c.stdin == null) return OK(''); text = c.stdin; }
  const groups = [];
  for (const l of lines(text)) {
    const last = groups[groups.length - 1];
    if (last && last.l === l) last.n++; else groups.push({ l, n: 1 });
  }
  return OK(groups.map(g => (p.flags.has('c') ? String(g.n).padStart(7) + ' ' : '') + g.l + '\n').join(''));
};

LX.cut = (a, c) => {
  let delim = '\t', list = null;
  const args = [];
  for (let k = 0; k < a.length; k++) {
    const x = a[k];
    if (x === '-d') delim = a[++k] ?? '';
    else if (x.startsWith('-d')) delim = x.slice(2);
    else if (x === '-f') list = a[++k];
    else if (x.startsWith('-f')) list = x.slice(2);
    else args.push(x);
  }
  if (delim === '\\t') delim = '\t';
  if (list == null) return E("cut: you must specify the list of fields\nTry 'cut --help' for more information.", 1);
  const fields = [];
  for (const part of list.split(',')) {
    const m = /^(\d+)(?:-(\d+))?$/.exec(part);
    if (!m) return E(`cut: invalid field value '${part}'`, 1);
    const from = +m[1], to = m[2] ? +m[2] : from;
    for (let f = from; f <= to; f++) fields.push(f);
  }
  let text;
  if (args.length) { const r = readFile(c, args[0]); if (r.err) return E(`cut: ${args[0]}: ${r.err}`, 1); text = r.text; }
  else { if (c.stdin == null) return OK(''); text = c.stdin; }
  const o = lines(text).map(l => {
    if (!l.includes(delim)) return l;
    const parts = l.split(delim);
    return fields.filter(f => f <= parts.length).map(f => parts[f - 1]).join(delim);
  }).map(x => x + '\n').join('');
  return OK(o);
};

const expandSet = s => {
  const src = s.replace(/\\n/g, '\n').replace(/\\t/g, '\t'), out = [];
  for (let i = 0; i < src.length; i++) {
    if (src[i + 1] === '-' && i + 2 < src.length) {
      for (let k = src.charCodeAt(i); k <= src.charCodeAt(i + 2); k++) out.push(String.fromCharCode(k));
      i += 2;
    } else out.push(src[i]);
  }
  return out;
};
LX.tr = (a, c) => {
  const del = a[0] === '-d', sets = del ? a.slice(1) : a;
  if (c.stdin == null) return OK('');
  const text = c.stdin;
  if (del) { const d = new Set(expandSet(sets[0] ?? '')); return OK([...text].filter(ch => !d.has(ch)).join('')); }
  if (sets.length < 2) return E("tr: missing operand\nTry 'tr --help' for more information.", 1);
  const from = expandSet(sets[0]), to = expandSet(sets[1]);
  const map = new Map();
  from.forEach((ch, i) => map.set(ch, to[Math.min(i, to.length - 1)] ?? ch));
  return OK([...text].map(ch => (map.has(ch) ? map.get(ch) : ch)).join(''));
};

LX.sed = (a, c) => {
  let inPlace = false; const args = [];
  for (const x of a) {
    if (x === '-i') inPlace = true;
    else if (x.length > 1 && x[0] === '-') return E(`sed: invalid option -- '${x[1]}'`, 1);
    else args.push(x);
  }
  if (!args.length) return E('Usage: sed [OPTION]... {script} [input-file]...', 1);
  const m = /^s\/((?:[^/\\]|\\.)*)\/((?:[^/\\]|\\.)*)\/([gi]*)$/.exec(args[0]);
  if (!m) return E('sed: -e expression #1, char 0: en este simulador solo se admite s/patrón/texto/', 1);
  let re;
  try { re = new RegExp(m[1], m[3]); } catch (er) { return E('sed: invalid regular expression', 1); }
  const rep = m[2].replace(/\\(\d)/g, '$$$1').replace(/&/g, '$$&');
  const apply = t => lines(t).map(l => l.replace(re, rep) + '\n').join('');
  const files = args.slice(1);
  if (!files.length) return c.stdin == null ? OK('') : OK(apply(c.stdin));
  let o = '', e = '', code = 0;
  for (const f of files) {
    if (inPlace) {
      const r = lookup(c, f);
      if (r.err) { e += `sed: can't read ${f}: ${r.err}\n`; code = 2; continue; }
      if (r.node.d) { e += `sed: couldn't edit ${f}: not a regular file\n`; code = 4; continue; }
      if (!allowed(r.node, 'w', c.root)) { e += `sed: couldn't edit ${f}: Permission denied\n`; code = 4; continue; }
      r.node.x = apply(r.node.x); r.node.m = Date.now();
    } else {
      const rr = readFile(c, f);
      if (rr.err) { e += `sed: can't read ${f}: ${rr.err}\n`; code = 2; continue; }
      o += apply(rr.text);
    }
  }
  return { o, e, code };
};

LX.awk = (a, c) => {
  let fsep = null, k = 0;
  if (a[0] === '-F') { fsep = a[1]; k = 2; }
  else if (a[0] && a[0].startsWith('-F')) { fsep = a[0].slice(2); k = 1; }
  const prog = a[k] ?? '', files = a.slice(k + 1);
  const m = /^\s*\{\s*print\s*(.*?)\s*\}\s*$/.exec(prog);
  if (!m) return E("awk: en este simulador solo se admite el programa {print ...}", 2);
  const items = m[1] ? m[1].split(/\s*,\s*/) : ['$0'];
  let text = '', e = '', code = 0;
  if (!files.length) { if (c.stdin == null) return OK(''); text = c.stdin; }
  else for (const f of files) {
    const r = readFile(c, f);
    if (r.err) { e += `awk: ${f}: ${r.err}\n`; code = 2; continue; }
    text += r.text;
  }
  let o = '';
  for (const l of lines(text)) {
    const fields = fsep ? l.split(fsep) : l.trim().split(/\s+/);
    const val = t => {
      if (/^\$\d+$/.test(t)) { const n = +t.slice(1); return n === 0 ? l : (fields[n - 1] ?? ''); }
      if (/^".*"$/.test(t)) return t.slice(1, -1);
      return t;
    };
    o += items.map(val).join(' ') + '\n';
  }
  return { o, e, code };
};

LX.tee = (a, c) => {
  const app = a.includes('-a'), files = a.filter(x => x !== '-a');
  const text = c.stdin ?? '';
  let e = '', code = 0;
  for (const f of files) { const err = saveFile(c, f, text, app); if (err) { e += `tee: ${f}: ${err}\n`; code = 1; } }
  return { o: text, e, code };
};

LX.chmod = (a, c) => {
  if (a.length < 2) return E("chmod: missing operand\nTry 'chmod --help' for more information.", 1);
  const [mode, ...files] = a;
  if (applyMode('rwxrwxrwx', mode) === null) return E(`chmod: invalid mode: '${mode}'`, 1);
  let e = '', code = 0;
  for (const f of files) {
    const r = lookup(c, f);
    if (r.err) { e += `chmod: cannot access '${f}': ${r.err}\n`; code = 1; continue; }
    if (!c.root && r.node.o !== USER) { e += `chmod: changing permissions of '${f}': Operation not permitted\n`; code = 1; continue; }
    r.node.p = applyMode(r.node.p, mode);
  }
  return { o: '', e, code };
};

LX.file = (a, c) => {
  let o = '', e = '', code = 0;
  for (const f of a) {
    const r = lookup(c, f);
    if (r.err) { e += `${f}: cannot open (${r.err})\n`; code = 1; continue; }
    const n = r.node;
    let t;
    if (n.d) t = 'directory';
    else if (n.x === '') t = 'empty';
    else if (n.x.startsWith('#!')) t = n.x.includes('bash') ? 'Bourne-Again shell script, ASCII text executable' : 'script text executable';
    else t = /^[\x00-\x7F]*$/.test(n.x) ? 'ASCII text' : 'UTF-8 Unicode text';
    o += `${f}: ${t}\n`;
  }
  return { o, e, code };
};

LX.du = (a, c) => {
  const p = parseFlags(a, 'du', 'hs');
  if (p.err) return E(p.err, 1);
  const human = p.flags.has('h'), summary = p.flags.has('s');
  const fmt = kb => (human ? fmtSize(kb * 1024) : String(kb));
  let o = '', e = '', code = 0;
  for (const path of p.rest.length ? p.rest : ['.']) {
    const r = lookup(c, path);
    if (r.err) { e += `du: cannot access '${path}': ${r.err}\n`; code = 1; continue; }
    const rows = [];
    const size = (n, label) => {
      if (!n.d) return Math.ceil(bytes(n.x) / 1024);
      let total = 4;
      for (const k of kidsOf(n)) total += size(k, label + '/' + k.n);
      if (!summary) rows.push(`${fmt(total)}\t${label}`);
      return total;
    };
    const total = size(r.node, path);
    if (summary || !r.node.d) rows.push(`${fmt(total)}\t${path}`);
    o += rows.map(x => x + '\n').join('');
  }
  return { o, e, code };
};

LX.df = a => {
  const h = a.includes('-h');
  return OK(h
    ? 'Filesystem      Size  Used Avail Use% Mounted on\n/dev/sda1        50G   12G   36G  25% /\ntmpfs           7.8G     0  7.8G   0% /dev/shm\n/dev/sda2       200G   90G  100G  48% /home\n'
    : 'Filesystem     1K-blocks      Used Available Use% Mounted on\n/dev/sda1      52428800  12582912  38797312  25% /\ntmpfs            8192000         0   8192000   0% /dev/shm\n/dev/sda2      209715200  94371840 104857600  48% /home\n');
};

LX.free = a => {
  const head = '               total        used        free      shared  buff/cache   available';
  if (a.includes('-h')) return OK(`${head}\nMem:            16Gi       6.7Gi       4.0Gi        51Mi       5.0Gi       8.5Gi\nSwap:          2.0Gi          0B       2.0Gi\n`);
  return OK(`${head}\nMem:        16384000     6987000     4201000       52000     5196000     8896000\nSwap:        2097148           0     2097148\n`);
};

LX.ps = (a, c) => {
  const procs = c.sh.st.procs;
  if (a.includes('aux') || a.includes('-aux')) {
    const head = 'USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND';
    const rows = procs.map(p => `${p.user.padEnd(12)}${String(p.pid).padStart(4)} ${p.cpu.toFixed(1).padStart(4)} ${p.mem.toFixed(1).padStart(4)} ${String(2000 + (p.pid * 37) % 60000).padStart(6)} ${String(1000 + (p.pid * 7) % 20000).padStart(5)} ${p.tty.padEnd(8)} ${p.stat.padEnd(4)} 09:00   0:00 ${p.cmd}`);
    return OK([head, ...rows].join('\n') + '\n');
  }
  if (a.includes('-ef')) {
    const head = 'UID          PID    PPID  C STIME TTY          TIME CMD';
    const rows = procs.map(p => `${(p.user === 'root' ? 'root' : USER).padEnd(12)}${String(p.pid).padStart(6)}${String(p.ppid).padStart(7)}  0 09:00 ${p.tty.padEnd(10)} 00:00:00 ${p.cmd}`);
    return OK([head, ...rows].join('\n') + '\n');
  }
  const mine = procs.filter(p => p.user === USER && p.tty === 'pts/0');
  const rows = mine.map(p => `${String(p.pid).padStart(7)} ${p.tty.padEnd(8)} 00:00:00 ${p.cmd.replace(/^-/, '')}`);
  rows.push(`${'1400'.padStart(7)} ${'pts/0'.padEnd(8)} 00:00:00 ps`);
  return OK(['    PID TTY          TIME CMD', ...rows].join('\n') + '\n');
};

LX.kill = (a, c) => {
  if (!a.length) return E('kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ...', 2);
  const args = a[0][0] === '-' ? a.slice(1) : a;
  let e = '', code = 0;
  for (const x of args) {
    if (!/^\d+$/.test(x)) { e += `bash: kill: ${x}: arguments must be process or job IDs\n`; code = 1; continue; }
    const pid = +x;
    if (pid === SHELL_PID) { c.sh.exit = true; continue; }
    const pr = c.sh.st.procs.find(p => p.pid === pid);
    if (!pr) { e += `bash: kill: (${x}) - No such process\n`; code = 1; continue; }
    if (pr.user !== USER && !c.root) { e += `bash: kill: (${x}) - Operation not permitted\n`; code = 1; continue; }
    c.sh.st.procs = c.sh.st.procs.filter(p => p !== pr);
  }
  return { o: '', e, code };
};

// ---------- red: ping, ip, traceroute, nslookup, netstat (datos de sim/topology.js) ----------
const redLin = st => {
  if (!st.red) st.red = TOPO.estadoInicial();
  if (st.servidor) st.red.enLab = true;
  return st.red;
};
// Estadísticas de ping en el formato de Linux.
function statsPing(h, resps) {
  const ok = resps.filter(x => x.ok), n = resps.length;
  const perdida = n ? Math.round(100 * (n - ok.length) / n) : 0;
  let t = `--- ${h} ping statistics ---\n${n} packets transmitted, ${ok.length} received, ${perdida}% packet loss, time ${n * 1000 + 1}ms`;
  if (ok.length) {
    const ts = ok.map(x => x.ms), media = (ts.reduce((p, q) => p + q, 0) / ts.length).toFixed(3);
    t += `\nrtt min/avg/max/mdev = ${Math.min(...ts)}.000/${media}/${Math.max(...ts)}.000/0.000 ms`;
  }
  return t;
}
LX.ping = (a, c) => {
  let count = 0; const args = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '-c') count = parseInt(a[++i], 10) || 0;
    else if (/^-c\d+$/.test(a[i])) count = +a[i].slice(2);
    else if (a[i][0] === '-') return E(`ping: invalid option -- '${a[i].replace(/^-+/, '')}'`, 2);
    else args.push(a[i]);
  }
  if (!args.length) return E('Uso: ping [-c cuenta] destino', 2);
  const h = args[0], red = redLin(c.sh.st);
  const r = TOPO.resolver(h, red);
  if (!r.ok) return E(r.motivo === 'dns' ? `ping: ${h}: Temporary failure in name resolution` : `ping: ${h}: Name or service not known`, 2);
  const ip = r.ip, origen = h === ip ? ip : `${h} (${ip})`;
  const cabecera = `PING ${h} (${ip}) 56(84) bytes of data.`;
  const linea = (x, i) => `64 bytes from ${origen}: icmp_seq=${i + 1} ttl=64 time=${x.ms} ms`;
  if (count > 0) {
    const resps = [];
    for (let i = 0; i < count; i++) resps.push(TOPO.respuesta(ip, red, i));
    const lineas = resps.map((x, i) => (x.ok ? linea(x, i) : null)).filter(Boolean);
    return OK([cabecera, ...lineas, statsPing(h, resps)].join('\n') + '\n');
  }
  // Sin -c, ping no termina: una respuesta por segundo hasta Ctrl+C.
  c.sh.print(cabecera + '\n');
  const resps = [];
  c.sh.job = new RT.Trabajo({
    intervaloMs: 1000,
    paso: i => { const x = TOPO.respuesta(ip, red, i); resps.push(x); return { lineas: x.ok ? [linea(x, i)] : [], fin: false }; },
    cierre: () => statsPing(h, resps).split('\n'),
  });
  return OK();
};
LX.ip = (a, c) => {
  const sub = a[0];
  if (!['a', 'addr', 'address', 'addresses'].includes(sub)) return E(`Object "${sub || ''}" is unknown, try "ip help".`, 1);
  const up = redLin(c.sh.st).interfaz;
  const mac = TOPO.MAC_LOCAL.toLowerCase().replace(/-/g, ':');
  const lineas = [
    '1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536 qdisc noqueue state UNKNOWN group default qlen 1000',
    '    link/loopback 00:00:00:00:00:00 brd 00:00:00:00:00:00',
    '    inet 127.0.0.1/8 scope host lo',
    `2: eth0: <${up ? 'BROADCAST,MULTICAST,UP,LOWER_UP' : 'NO-CARRIER,BROADCAST,MULTICAST,UP'}> mtu 1500 qdisc fq_codel state ${up ? 'UP' : 'DOWN'} group default qlen 1000`,
    `    link/ether ${mac} brd ff:ff:ff:ff:ff:ff`,
  ];
  if (up && c.sh.st.servidor) lineas.push(`    inet ${LAB.IP_SERVIDOR}/24 brd 192.168.56.255 scope global eth0`);
  else if (up) lineas.push(`    inet ${TOPO.LOCAL_IP}/24 brd 192.168.1.255 scope global dynamic eth0`);
  return OK(lineas.join('\n') + '\n');
};
LX.traceroute = (a, c) => {
  const h = a.filter(x => !/^-/.test(x))[0];
  if (!h) return E('Usage: traceroute host', 1);
  const t = TOPO.traza(h, redLin(c.sh.st));
  if (t.error) return E(t.error === 'dns' ? `traceroute: Warning: ${h}: Temporary failure in name resolution` : `traceroute: unknown host ${h}`, 1);
  const lineas = [`traceroute to ${h} (${t.ip}), 30 hops max, 60 byte packets`];
  for (const s of t.saltos) {
    const n = String(s.n).padStart(2);
    if (!s.ok) { lineas.push(`${n}  * * *`); continue; }
    const f = k => `${(s.ms + 0.4 * k).toFixed(3)} ms`;
    lineas.push(`${n}  ${s.nombre === s.ip ? s.ip : `${s.nombre} (${s.ip})`}  ${f(0)}  ${f(1)}  ${f(2)}`);
  }
  return OK(lineas.join('\n') + '\n');
};
LX.nslookup = (a, c) => {
  const h = a[0], red = redLin(c.sh.st);
  const cab = `Server:\t\t${TOPO.DNS.ip}\nAddress:\t${TOPO.DNS.ip}#53\n`;
  if (!h) return OK(cab);
  if (!red.dns) return OK(`${cab}\n;; connection timed out; no servers could be reached\n`, 1);
  const q = TOPO.consulta(h, red);
  if (!q.ok) return OK(`${cab}\n** server can't find ${h}: NXDOMAIN\n`, 1);
  return OK(`${cab}\nNon-authoritative answer:\nName:\t${q.nombre}\nAddress: ${q.ip}\n`);
};
LX.netstat = (a, c) => {
  const out = ['Active Internet connections (w/o servers)', 'Proto Recv-Q Send-Q Local Address           Foreign Address         State'];
  if (a.some(x => /^-[a-z]*a/.test(x) || x === '--all')) out.push('tcp        0      0 0.0.0.0:22              0.0.0.0:*               LISTEN');
  for (const k of TOPO.conexiones(redLin(c.sh.st))) out.push(`tcp        0      0 ${k.local.padEnd(25)} ${k.remota.padEnd(23)} ${k.estado}`);
  return OK(out.join('\n') + '\n');
};

// ---------- servidor: systemctl, journalctl, ss y nmap (solo en el disco del servidor, salvo nmap) ----------
const UNIDADES = {
  nginx: { descripcion: 'A high performance web server and a reverse proxy server', log: '/var/log/nginx/error.log', pid: 2044 },
  sshd: { descripcion: 'OpenBSD Secure Shell server', log: '/var/log/auth.log', pid: 812 },
};
const SIN_SYSTEMD = "System has not been booted with systemd as init system (PID 1). Can't operate.\nFailed to connect to bus: Host is down";
const esServidor = c => !!c.sh.st.servidor;
const nombreUnidad = t => String(t || '').replace(/\.service$/, '');
const ETIQUETA = { active: 'active (running)', failed: 'failed (Result: exit-code)', inactive: 'inactive (dead)' };
function estadoUnidad(nombre, srv) {
  const s = srv[nombre], u = UNIDADES[nombre];
  const icono = s.estado === 'active' ? '●' : s.estado === 'failed' ? '×' : '○';
  const lineas = [`${icono} ${nombre}.service - ${u.descripcion}`,
    `     Loaded: loaded (/usr/lib/systemd/system/${nombre}.service; enabled; preset: enabled)`,
    `     Active: ${ETIQUETA[s.estado]}`];
  if (s.estado === 'failed') lineas.push(`    Process: 2050 ExecStartPre=/usr/sbin/${nombre} -t (code=exited, status=1/FAILURE)`);
  return lineas.join('\n') + '\n';
}
LX.systemctl = (a, c) => {
  if (!esServidor(c)) return E(SIN_SYSTEMD, 1);
  const [orden, ...resto] = a;
  const nombre = nombreUnidad(resto[0]);
  const srv = c.sh.st.servicios;
  if (!orden) return E('Uso: systemctl status|start|stop|restart|is-active|enable|disable <unidad>', 1);
  if (orden === 'status' || orden === 'is-active') {
    if (!UNIDADES[nombre]) return E(`Unit ${nombre}.service could not be found.`, 4);
    const activo = srv[nombre].estado === 'active';
    if (orden === 'is-active') return OK(srv[nombre].estado + '\n', activo ? 0 : 3);
    return OK(estadoUnidad(nombre, srv), activo ? 0 : 3);
  }
  if (!['start', 'stop', 'restart', 'reload', 'enable', 'disable'].includes(orden)) return E(`Unknown operation '${orden}'.`, 1);
  if (!c.root) return E(`Failed to ${orden} ${nombre}.service: Interactive authentication required.`, 1);
  if (!UNIDADES[nombre]) return E(`Failed to ${orden} ${nombre}.service: Unit ${nombre}.service not found.`, 5);
  if (orden === 'enable' || orden === 'disable') return OK();
  if (orden === 'stop') { srv[nombre].estado = 'inactive'; return OK(); }
  // start, restart y reload: nginx comprueba su configuración antes de arrancar.
  if (nombre === 'nginx') {
    const conf = walk(c.sh.st.fs, ['etc', 'nginx', 'nginx.conf']);
    const err = !conf ? { linea: 0, directiva: 'open' } : LAB.nginxSintaxis(conf.x);
    if (err) {
      srv.nginx.estado = 'failed';
      return E(`Job for nginx.service failed because the control process exited with error code.\nSee "systemctl status nginx.service" and "journalctl -xeu nginx.service" for details.`, 1);
    }
  }
  srv[nombre].estado = 'active';
  return OK();
};
LX.journalctl = (a, c) => {
  let unidad = null, n = null, prioridad = null;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '-u') unidad = nombreUnidad(a[++i]);
    else if (a[i] === '-n') n = parseInt(a[++i], 10) || null;
    else if (a[i] === '-p') prioridad = a[++i];
  }
  if (unidad && !UNIDADES[unidad]) return OK('-- No entries --\n');
  const ruta = unidad ? UNIDADES[unidad].log : '/var/log/syslog';
  const f = walk(c.sh.st.fs, ruta.split('/').filter(Boolean));
  if (!f) return OK('-- No entries --\n');
  if (!allowed(f, 'r', c.root)) return E('No journal files were opened due to insufficient permissions.', 1);
  let lineas = f.x.split('\n').filter(Boolean);
  if (prioridad === 'err' || prioridad === '3') lineas = lineas.filter(l => /error|emerg|fail/i.test(l));
  if (n) lineas = lineas.slice(-n);
  return OK(lineas.join('\n') + '\n');
};
LX.ss = (a, c) => {
  const banderas = a.filter(x => /^-/.test(x)).join('');
  const out = ['Netid State  Recv-Q Send-Q Local Address:Port Peer Address:Port Process'];
  if (esServidor(c) && /l/.test(banderas)) {
    for (const s of LAB.escuchando(c.sh.st.servicios)) {
      out.push(`tcp   LISTEN 0      128          0.0.0.0:${s.puerto}        0.0.0.0:*     users:(("${s.programa}",pid=${s.pid},fd=3))`);
    }
  }
  return OK(out.join('\n') + '\n');
};
LX.nmap = (a, c) => {
  let opcionPuertos = null, soloDescubrir = false; const objetivos = [];
  for (let i = 0; i < a.length; i++) {
    if (a[i] === '-p') opcionPuertos = a[++i];
    else if (a[i].startsWith('-p')) opcionPuertos = a[i].slice(2);
    else if (a[i] === '-sn') soloDescubrir = true;
    else if (a[i][0] !== '-') objetivos.push(a[i]);
  }
  if (!objetivos.length) return E('WARNING: No targets were specified, so 0 hosts scanned.', 1);
  const rango = LAB.rango(opcionPuertos);
  if (!rango) return E(`nmap: invalid port specification "${opcionPuertos}"`, 1);
  const r = LAB.escanear(objetivos[0], { rango });
  if (r.error) return E(`Warning: ${r.error}`, 1);
  const out = ['Starting Nmap 7.94 ( https://nmap.org )'];
  for (const h of r.hosts) {
    const cab = h.nombre ? `${h.nombre} (${h.ip})` : h.ip;
    out.push(`Nmap scan report for ${cab}`);
    if (!h.activo) { out.push('Note: Host seems down. If it is really up, but blocking our ping probes, try -Pn'); continue; }
    if (soloDescubrir) { out.push('Host is up.'); continue; }
    out.push('Host is up (0.0010s latency).');
    if (!h.abiertos.length) { out.push(`All ${h.cerrados} scanned ports on ${cab} are closed`); continue; }
    if (h.cerrados) out.push(`Not shown: ${h.cerrados} closed tcp ports (reset)`);
    out.push('PORT     STATE SERVICE');
    for (const p of h.abiertos) out.push(`${(p.p + '/tcp').padEnd(9)}open  ${p.servicio}`);
    out.push('');
  }
  const arriba = r.hosts.filter(h => h.activo).length;
  out.push(`Nmap done: ${r.direcciones} IP address${r.direcciones === 1 ? '' : 'es'} (${arriba} host${arriba === 1 ? '' : 's'} up) scanned`);
  return OK(out.join('\n') + '\n');
};

// Disco del servidor: el disco base más los registros, la configuración de nginx y sshd, y la web.
function generarAuthLog() {
  const lineas = [];
  const usuarios = ['root', 'admin', 'ubuntu', 'test', 'oracle'];
  for (let i = 0; i < 38; i++) {
    const m = 1 + (i * 7) % 58, s = (i * 13) % 60;
    lineas.push(`Dec 18 09:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} web01 sshd[${4000 + i * 37}]: Failed password for ${usuarios[i % usuarios.length]} from 203.0.113.45 port ${40000 + i * 91} ssh2`);
  }
  for (let i = 0; i < 4; i++) {
    lineas.push(`Dec 18 10:${String(10 + i * 3).padStart(2, '0')}:21 web01 sshd[${5100 + i * 11}]: Failed password for invalid user guest from 198.51.100.7 port ${51200 + i * 17} ssh2`);
  }
  lineas.push('Dec 18 10:20:02 web01 sshd[5230]: Accepted password for alumno from 192.168.56.5 port 50022 ssh2');
  lineas.push('Dec 18 10:25:40 web01 sshd[5260]: Accepted publickey for alumno from 192.168.56.5 port 50040 ssh2');
  return lineas.join('\n') + '\n';
}
const NGINX_CONF = ['user www-data;', 'worker_processes auto;', 'pid /run/nginx.pid;', '', 'events {', '  worker_connections 768;', '}', '',
  'http {', '  sendfile on;', '  keepalive_timeout 65;', '  default_type application/octet-stream;', '  access_log /var/log/nginx/access.log;',
  '  error_log /var/log/nginx/error.log;', '', '  server {', '    listn 80;', '    server_name web01.lab.local;', '    root /var/www/html;', '    index index.html;', '  }', '}', ''].join('\n');
const NGINX_ERROR = '2026/12/18 09:58:03 [notice] 2044#2044: signal process started\n' +
  '2026/12/18 10:00:01 [emerg] 2050#2050: unknown directive "listn" in /etc/nginx/nginx.conf:17\n';
const SSHD_CONF = 'Port 22\nPermitRootLogin yes\nPasswordAuthentication yes\nPubkeyAuthentication yes\nMaxAuthTries 6\n';
function serviciosIniciales() { return { nginx: { estado: 'failed' }, sshd: { estado: 'active' } }; }
// Un disco importado puede traer cualquier cosa: solo se aceptan los servicios conocidos y estados válidos.
function sanearServicios(guardados) {
  const base = serviciosIniciales();
  if (!guardados || typeof guardados !== 'object') return base;
  for (const k of Object.keys(base)) {
    const e = guardados[k] && guardados[k].estado;
    if (['active', 'inactive', 'failed'].includes(e)) base[k] = { estado: e };
  }
  return base;
}
function defaultFSServidor() {
  const fs = defaultFS();
  const log = fs.k.var.k.log;
  const nginx = add(newDir('nginx', 'root', 'rwxr-xr-x', T0), newFile('error.log', NGINX_ERROR, 'root', 'rw-r-----', T0), newFile('access.log', '', 'root', 'rw-r-----', T0));
  add(log, newFile('auth.log', generarAuthLog(), 'root', 'rw-r-----', T0), nginx);
  add(fs.k.etc, add(newDir('nginx', 'root', 'rwxr-xr-x', T0), newFile('nginx.conf', NGINX_CONF, 'root', 'rw-r--r--', T0)),
    add(newDir('ssh', 'root', 'rwxr-xr-x', T0), newFile('sshd_config', SSHD_CONF, 'root', 'rw-r--r--', T0)));
  add(fs.k.var, add(newDir('www', 'root', 'rwxr-xr-x', T0), add(newDir('html', 'root', 'rwxr-xr-x', T0), newFile('index.html', '<h1>web01</h1>\n', 'root', 'rw-r--r--', T0))));
  return fs;
}
function createStateServidor(saved) {
  if (saved && saved.fs && saved.fs.d) return { fs: saved.fs, env: saved.env || defaultEnv(), done: saved.done || {}, procs: saved.procs || PROCS0.map(p => ({ ...p })), red: saved.red, servicios: sanearServicios(saved.servicios), servidor: true };
  return { fs: defaultFSServidor(), env: defaultEnv(), done: {}, procs: PROCS0.map(p => ({ ...p })), servicios: serviciosIniciales(), servidor: true };
}

// Nombre de host de la sesión que ejecuta el comando (web01 en el servidor).
const hostDe = c => (c && c.sh && c.sh.se && c.sh.se.host) || HOST;
LX.uname = (a, c) => {
  const H = hostDe(c);
  if (a.includes('-a')) return OK(`Linux ${H} 6.8.0-simulado #1 SMP x86_64 GNU/Linux\n`);
  if (a.includes('-r')) return OK('6.8.0-simulado\n');
  if (a.includes('-m')) return OK('x86_64\n');
  if (a.includes('-n')) return OK(H + '\n');
  return OK('Linux\n');
};
LX.hostname = (a, c) => OK(hostDe(c) + '\n');
LX.whoami = () => OK(USER + '\n');
LX.id = () => OK(`uid=1000(${USER}) gid=1000(${USER}) groups=1000(${USER}),27(sudo)\n`);

LX.date = a => {
  const d = new Date();
  const hh = pad2(d.getHours()), mm = pad2(d.getMinutes()), ss = pad2(d.getSeconds());
  const f = a.find(x => x.startsWith('+'));
  if (f) {
    const t = f.slice(1)
      .replace(/%F/g, `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`)
      .replace(/%T/g, `${hh}:${mm}:${ss}`).replace(/%H/g, hh).replace(/%M/g, mm).replace(/%S/g, ss).replace(/%Y/g, String(d.getFullYear()));
    return OK(t + '\n');
  }
  return OK(`${DAY[d.getDay()]} ${MON[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${hh}:${mm}:${ss} ${d.getFullYear()}\n`);
};

LX.uptime = () => {
  const d = new Date();
  return OK(` ${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())} up 3 days,  2:14,  1 user,  load average: 0.08, 0.10, 0.12\n`);
};

LX.env = c => OK(Object.keys(c.env).sort(cmpName).map(k => `${k}=${c.env[k]}`).join('\n') + '\n');
LX.printenv = (a, c) => {
  if (!a.length) return LX.env(c);
  let o = '', code = 0;
  for (const k of a) { if (hasOwn(c.env, k)) o += c.env[k] + '\n'; else code = 1; }
  return OK(o, code);
};
LX.export = (a, c) => {
  let e = '', code = 0;
  for (const x of a) {
    const i = x.indexOf('=');
    if (i < 0) continue;
    const k = x.slice(0, i);
    if (!/^[A-Za-z_]\w*$/.test(k)) { e += `bash: export: '${x}': not a valid identifier\n`; code = 1; continue; }
    c.env[k] = x.slice(i + 1);
  }
  return { o: '', e, code };
};
LX.unset = (a, c) => { for (const k of a) delete c.env[k]; return OK(); };

LX.history = c => OK(c.sh.se.hist.map((l, i) => `${String(i + 1).padStart(5)}  ${l}\n`).join(''));
LX.clear = c => { c.sh.clear = true; return OK(); };
LX.exit = c => { c.sh.exit = true; return OK(); };
LX.true = () => OK();
LX.false = () => OK('', 1);
LX.sleep = a => (a.length && /^\d+(\.\d+)?$/.test(a[0]) ? OK() : E(`sleep: invalid time interval '${a[0] ?? ''}'`, 1));

LX.seq = a => {
  if (!a.length || a.some(x => !/^-?\d+(\.\d+)?$/.test(x))) return E('seq: invalid argument', 1);
  const nums = a.map(Number);
  let first = 1, step = 1, last;
  if (a.length === 1) last = nums[0];
  else if (a.length === 2) { first = nums[0]; last = nums[1]; }
  else { first = nums[0]; step = nums[1]; last = nums[2]; }
  if (step === 0) return E('seq: zero increment', 1);
  const out = [];
  for (let v = first; step > 0 ? v <= last : v >= last; v += step) {
    out.push(v);
    if (out.length > MAX_SEQ) return E('seq: demasiados números (más de 10.000)', 1);
  }
  return OK(out.map(x => x + '\n').join(''));
};

LX.which = a => {
  let o = '', code = 0;
  for (const n of a) { if (hasOwn(LX, n)) o += `/usr/bin/${n}\n`; else code = 1; }
  return OK(o, code);
};
// Los comandos de servidor (systemctl, journalctl, ss, nmap) solo aparecen en la consola del servidor.
const soloServidor = n => !!(MAN[n] && MAN[n].servidor);
LX.help = (a, c) => {
  const srv = !!c && esServidor(c);
  const nombres = Object.keys(LX).filter(n => srv || !soloServidor(n)).sort(cmpName);
  return OK('Comandos disponibles en este simulador:\n' + nombres.join('  ') + '\n\nEscribe man <comando> para ver su manual.\n');
};

// Evalúa expresiones de test / [ ]. Devuelve {code, e}.
function evalTest(a, c) {
  let neg = false;
  if (a[0] === '!' && a.length > 1) { neg = true; a = a.slice(1); }
  let r;
  if (a.length === 0) r = false;
  else if (a.length === 1) r = a[0] !== '';
  else if (a.length === 2) {
    const [op, x] = a;
    const nd = ['-z', '-n'].includes(op) ? null : lookup(c, x);
    const ok = !!nd && !nd.err;
    switch (op) {
      case '-z': r = x === ''; break;
      case '-n': r = x !== ''; break;
      case '-e': r = ok; break;
      case '-f': r = ok && !nd.node.d; break;
      case '-d': r = ok && nd.node.d; break;
      case '-r': r = ok && allowed(nd.node, 'r', c.root); break;
      case '-w': r = ok && allowed(nd.node, 'w', c.root); break;
      case '-x': r = ok && allowed(nd.node, 'x', c.root); break;
      case '-s': r = ok && !nd.node.d && nd.node.x.length > 0; break;
      default: return { code: 2, e: `bash: test: ${op}: unary operator expected\n` };
    }
  } else if (a.length === 3) {
    const [x, op, y] = a;
    const isNum = v => /^-?\d+$/.test(v);
    switch (op) {
      case '=': case '==': r = x === y; break;
      case '!=': r = x !== y; break;
      case '-eq': case '-ne': case '-lt': case '-le': case '-gt': case '-ge': {
        if (!isNum(x) || !isNum(y)) return { code: 2, e: `bash: [: ${!isNum(x) ? x : y}: integer expression expected\n` };
        const p1 = +x, p2 = +y;
        r = { '-eq': p1 === p2, '-ne': p1 !== p2, '-lt': p1 < p2, '-le': p1 <= p2, '-gt': p1 > p2, '-ge': p1 >= p2 }[op];
        break;
      }
      default: return { code: 2, e: `bash: test: ${op}: binary operator expected\n` };
    }
  } else return { code: 2, e: 'bash: test: too many arguments\n' };
  if (neg) r = !r;
  return { code: r ? 0 : 1, e: '' };
}
LX.test = (a, c) => evalTest(a, c);
LX['['] = (a, c) => {
  if (a[a.length - 1] !== ']') return E("bash: [: missing ']'", 2);
  return evalTest(a.slice(0, -1), c);
};

LX.basename = a => {
  if (!a.length) return E('basename: missing operand', 1);
  let b = a[0].replace(/\/+$/, '').split('/').pop();
  if (a[1] && b.endsWith(a[1])) b = b.slice(0, -a[1].length);
  return OK(b + '\n');
};
LX.dirname = a => {
  if (!a.length) return E('dirname: missing operand', 1);
  const s = a[0].replace(/\/+$/, ''), i = s.lastIndexOf('/');
  return OK((i < 0 ? '.' : i === 0 ? '/' : s.slice(0, i)) + '\n');
};

LX.tree = (a, c) => {
  const path = a[0] ?? '.';
  const r = lookup(c, path);
  if (r.err) return E(`${path} [error opening dir]\n\n0 directories, 0 files`, 2);
  if (!r.node.d) return OK(path + '\n');
  let o = path + '\n', dirs = 0, files = 0;
  const rec = (n, pre) => {
    const list = kidsOf(n).filter(k => k.n[0] !== '.');
    list.forEach((k, i) => {
      const last = i === list.length - 1;
      o += pre + (last ? '└── ' : '├── ') + k.n + '\n';
      if (k.d) { dirs++; rec(k, pre + (last ? '    ' : '│   ')); } else files++;
    });
  };
  rec(r.node, '');
  o += `\n${dirs} director${dirs === 1 ? 'y' : 'ies'}, ${files} file${files === 1 ? '' : 's'}\n`;
  return OK(o);
};

// ---------- manuales (en español, con la sintaxis real) ----------
const MAN = {
  pwd: { resumen: 'muestra la carpeta en la que estás.', sintaxis: 'pwd', opciones: ['(sin opciones en este simulador)'], ejemplos: ['pwd   →   /home/alumno'] },
  cd: { resumen: 'cambia de carpeta.', sintaxis: 'cd [ruta]', opciones: ['cd              va a tu carpeta personal (~)', 'cd ..            sube una carpeta', 'cd /             va a la raíz del sistema', 'cd ~/Documentos  entra en una carpeta de tu carpeta personal'], ejemplos: ['cd Documentos', 'cd ../..'] },
  ls: { resumen: 'lista archivos y carpetas.', sintaxis: 'ls [opciones] [ruta ...]', opciones: ['-l   formato largo: permisos, dueño, tamaño y fecha', '-a   incluye los ocultos (los que empiezan por punto)', '-h   tamaños legibles (K, M, G); úsalo con -l', '-1   una entrada por línea'], ejemplos: ['ls -la', 'ls -lh Documentos', 'ls Documentos | sort -r'] },
  cat: { resumen: 'muestra el contenido de uno o varios archivos.', sintaxis: 'cat [opciones] [archivo ...]', opciones: ['-n   numera las líneas', 'Sin archivo, lee la entrada estándar (lo que llega por | o <)'], ejemplos: ['cat apuntes.txt', 'cat -n tareas.txt'] },
  echo: { resumen: 'escribe texto en la salida.', sintaxis: 'echo [-n] [texto ...]', opciones: ['-n   no añade salto de línea al final', 'Con > o >> lo guarda en un archivo'], ejemplos: ['echo "Hola mundo"', 'echo "más" >> notas.txt'] },
  printf: { resumen: 'escribe texto con formato (%s, %d, \\n, \\t).', sintaxis: "printf 'formato' [argumentos]", opciones: ['%s   texto', '%d   número', '\\n  salto de línea'], ejemplos: ["printf 'Hola %s\\n' Ana"] },
  mkdir: { resumen: 'crea carpetas.', sintaxis: 'mkdir [-p] carpeta ...', opciones: ['-p   crea también las carpetas intermedias que falten'], ejemplos: ['mkdir practica', 'mkdir -p proyectos/web/css'] },
  rmdir: { resumen: 'borra carpetas vacías.', sintaxis: 'rmdir carpeta ...', opciones: ['Solo borra carpetas que ya no tienen nada dentro'], ejemplos: ['rmdir vacia'] },
  rm: { resumen: 'borra archivos y carpetas. No hay papelera: lo borrado no vuelve.', sintaxis: 'rm [-f] [-r] archivo ...', opciones: ['-r   borra carpetas y todo lo que contengan', '-f   no se queja si el archivo no existe'], ejemplos: ['rm tareas.txt', 'rm -r proyectos'] },
  cp: { resumen: 'copia archivos o carpetas.', sintaxis: 'cp [-r] origen ... destino', opciones: ['-r   copia carpetas completas'], ejemplos: ['cp a.txt b.txt', 'cp -r proyectos copia_proyectos', 'cp Documentos/*.txt practica/'] },
  mv: { resumen: 'mueve o renombra archivos y carpetas.', sintaxis: 'mv origen ... destino', opciones: ['Si el destino es una carpeta existente, mete dentro los orígenes', 'Si el destino no existe, renombra el origen'], ejemplos: ['mv a.txt b.txt', 'mv a.txt Documentos/'] },
  touch: { resumen: 'crea un archivo vacío, o actualiza su fecha si ya existe.', sintaxis: 'touch archivo ...', opciones: ['(sin opciones en este simulador)'], ejemplos: ['touch nuevo.txt'] },
  head: { resumen: 'muestra las primeras líneas.', sintaxis: 'head [-n N] [archivo]', opciones: ['-n N   N líneas (por defecto 10)'], ejemplos: ['head -n 3 tareas.txt'] },
  tail: { resumen: 'muestra las últimas líneas.', sintaxis: 'tail [-n N] [archivo]', opciones: ['-n N   N líneas (por defecto 10)'], ejemplos: ['tail -n 3 /var/log/syslog'] },
  wc: { resumen: 'cuenta líneas (-l), palabras (-w) y bytes (-c).', sintaxis: 'wc [-lwc] [archivo ...]', opciones: ['-l   solo líneas', '-w   solo palabras', '-c   solo bytes'], ejemplos: ['wc -l tareas.txt', 'wc -l < tareas.txt'] },
  grep: { resumen: 'busca líneas que contengan un patrón.', sintaxis: 'grep [opciones] patrón [archivo ...]', opciones: ['-i   no distingue mayúsculas', '-n   muestra el número de línea', '-v   muestra las líneas que NO coinciden', '-c   cuenta las coincidencias', '-r   busca dentro de carpetas', '-l   solo muestra los nombres de archivo'], ejemplos: ['grep -i viernes tareas.txt', 'grep -rn "TODO" proyectos'] },
  find: { resumen: 'busca archivos y carpetas por nombre o tipo.', sintaxis: 'find [ruta] [-name patrón] [-type f|d]', opciones: ['-name patrón   coincide con el nombre (admite * y ?)', '-iname          igual, sin distinguir mayúsculas', '-type f         solo archivos', '-type d         solo carpetas'], ejemplos: ['find . -name "*.txt"', 'find Documentos -type d'] },
  sort: { resumen: 'ordena líneas.', sintaxis: 'sort [-rnu] [archivo]', opciones: ['-r   orden inverso (de Z a A)', '-n   ordena como números', '-u   quita las líneas repetidas'], ejemplos: ['sort nombres.txt', 'ls | sort -r'] },
  uniq: { resumen: 'quita líneas repetidas seguidas. Casi siempre va después de sort.', sintaxis: 'uniq [-c] [archivo]', opciones: ['-c   cuenta cuántas veces aparece cada línea'], ejemplos: ['sort lista.txt | uniq -c'] },
  cut: { resumen: 'corta columnas de cada línea.', sintaxis: "cut -d 'separador' -f N[,M]", opciones: ['-d X   separador de columnas (por defecto tabulador)', '-f N   número de columna (1 es la primera)'], ejemplos: ["cut -d ':' -f 1 /etc/passwd"] },
  tr: { resumen: 'cambia o borra caracteres. Trabaja con la entrada estándar.', sintaxis: 'tr origen destino   |   tr -d caracteres', opciones: ['a-z A-Z   cambia minúsculas por mayúsculas', '-d         borra esos caracteres'], ejemplos: ['echo hola | tr a-z A-Z'] },
  sed: { resumen: 'edita texto línea a línea. Aquí solo sustitución s/patrón/texto/.', sintaxis: "sed [-i] 's/patrón/texto/[g]' [archivo]", opciones: ['g    cambia todas las coincidencias de cada línea', '-i   edita el archivo en su sitio (sin -i, solo muestra el resultado)'], ejemplos: ["sed 's/viernes/lunes/g' tareas.txt"] },
  awk: { resumen: 'procesa columnas. Aquí solo se admite {print ...}.', sintaxis: "awk [-F sep] '{print $1, $2}' [archivo]", opciones: ['$0   línea completa', '$1, $2 ...   columnas', '-F X   separador de columnas'], ejemplos: ["awk '{print $1}' tareas.txt"] },
  tee: { resumen: 'muestra la entrada y además la guarda en archivos.', sintaxis: 'tee [-a] archivo', opciones: ['-a   añade al final en vez de sobrescribir'], ejemplos: ['ls | tee lista.txt'] },
  chmod: { resumen: 'cambia los permisos de archivos y carpetas.', sintaxis: 'chmod modo archivo ...', opciones: ['Octal: 755 = rwxr-xr-x (r=4, w=2, x=1)', 'Simbólico: u+x (dueño), g-w (grupo), o=r (otros), a+r (todos), +x'], ejemplos: ['chmod +x hola.sh', 'chmod 644 notas.md'] },
  file: { resumen: 'dice qué tipo de archivo es.', sintaxis: 'file archivo ...', opciones: ['(sin opciones en este simulador)'], ejemplos: ['file hola.sh'] },
  du: { resumen: 'muestra cuánto ocupa cada carpeta.', sintaxis: 'du [-h] [-s] [ruta]', opciones: ['-h   tamaños legibles', '-s   solo el total de cada ruta'], ejemplos: ['du -sh Documentos'] },
  df: { resumen: 'muestra el espacio libre de cada disco montado (datos simulados).', sintaxis: 'df [-h]', opciones: ['-h   tamaños legibles'], ejemplos: ['df -h'] },
  free: { resumen: 'muestra la memoria RAM y swap (datos simulados).', sintaxis: 'free [-h]', opciones: ['-h   tamaños legibles'], ejemplos: ['free -h'] },
  ps: { resumen: 'lista procesos en ejecución.', sintaxis: 'ps [aux | -ef]', opciones: ['(sin opciones)   solo los de tu terminal', 'aux   todos los procesos con más detalle', '-ef   todos, con el proceso padre'], ejemplos: ['ps aux | grep bash'] },
  kill: { resumen: 'envía una señal a un proceso (por defecto, terminarlo).', sintaxis: 'kill [-señal] PID', opciones: ['Solo puedes cerrar procesos de tu usuario, salvo con sudo', 'El PID de tu propia terminal cierra la sesión'], ejemplos: ['kill 1234'] },
  uname: { resumen: 'muestra información del sistema.', sintaxis: 'uname [-a|-r|-m|-n]', opciones: ['-a   todo', '-r   versión del kernel', '-m   arquitectura', '-n   nombre del equipo'], ejemplos: ['uname -a'] },
  hostname: { resumen: 'muestra el nombre del equipo.', sintaxis: 'hostname', opciones: ['(sin opciones)'], ejemplos: ['hostname'] },
  whoami: { resumen: 'muestra tu nombre de usuario.', sintaxis: 'whoami', opciones: ['(sin opciones)'], ejemplos: ['whoami'] },
  id: { resumen: 'muestra tu identificador de usuario y tus grupos.', sintaxis: 'id', opciones: ['(sin opciones)'], ejemplos: ['id'] },
  date: { resumen: 'muestra la fecha y la hora.', sintaxis: 'date [+formato]', opciones: ['+%F   2026-12-18', '+%T   hora:minutos:segundos'], ejemplos: ['date +%F'] },
  uptime: { resumen: 'muestra cuánto lleva encendido el equipo.', sintaxis: 'uptime', opciones: ['(sin opciones)'], ejemplos: ['uptime'] },
  env: { resumen: 'lista las variables de entorno.', sintaxis: 'env', opciones: ['(sin opciones)'], ejemplos: ['env | grep HOME'] },
  export: { resumen: 'crea o cambia una variable de entorno.', sintaxis: 'export NOMBRE=valor', opciones: ['Sin =, no hace nada en este simulador'], ejemplos: ['export NOMBRE=Ana'] },
  unset: { resumen: 'borra una variable.', sintaxis: 'unset NOMBRE', opciones: ['(sin opciones)'], ejemplos: ['unset NOMBRE'] },
  history: { resumen: 'muestra los comandos anteriores de esta sesión.', sintaxis: 'history', opciones: ['(sin opciones)'], ejemplos: ['history'] },
  clear: { resumen: 'limpia la pantalla (el historial sigue igual).', sintaxis: 'clear', opciones: ['(sin opciones)'], ejemplos: ['clear'] },
  man: { resumen: 'muestra el manual de un comando.', sintaxis: 'man comando', opciones: ['(sin opciones)'], ejemplos: ['man grep'] },
  which: { resumen: 'dice dónde está un comando.', sintaxis: 'which comando ...', opciones: ['(sin opciones)'], ejemplos: ['which ls'] },
  seq: { resumen: 'genera una lista de números.', sintaxis: 'seq [inicio [paso]] fin', opciones: ['seq 5        → 1 2 3 4 5', 'seq 5 -1 1  → 5 4 3 2 1'], ejemplos: ['seq 1 3 | sort -r'] },
  sudo: { resumen: 'ejecuta un comando como administrador (root).', sintaxis: 'sudo comando [argumentos]', opciones: ['En un equipo real te pediría tu contraseña; aquí se ejecuta directamente', 'Úsalo con cuidado: root puede borrar o cambiar cualquier cosa'], ejemplos: ['sudo tail -n 3 /var/log/syslog'] },
  test: { resumen: 'comprueba una condición (archivo, texto o número). Devuelve 0 si es verdadera.', sintaxis: 'test expresión   o   [ expresión ]', opciones: ['-e -f -d   existe / es archivo / es carpeta', '-r -w -x   permiso de lectura / escritura / ejecución', '-z -n      texto vacío / no vacío', '= !=       textos iguales / distintos', '-eq -ne -lt -le -gt -ge   números'], ejemplos: ['[ -f tareas.txt ] && echo "existe"', '[ 5 -gt 3 ] && echo mayor'] },
  sleep: { resumen: 'espera unos segundos (aquí no espera de verdad).', sintaxis: 'sleep segundos', opciones: ['(sin opciones)'], ejemplos: ['sleep 1'] },
  basename: { resumen: 'quita la ruta y deja el nombre.', sintaxis: 'basename ruta [sufijo]', opciones: ['(sin opciones)'], ejemplos: ['basename Documentos/tareas.txt   → tareas.txt'] },
  dirname: { resumen: 'quita el nombre y deja la ruta.', sintaxis: 'dirname ruta', opciones: ['(sin opciones)'], ejemplos: ['dirname Documentos/tareas.txt   → Documentos'] },
  systemctl: { servidor: true, resumen: 'consulta y controla los servicios del sistema (solo en el servidor).', sintaxis: 'systemctl status|start|stop|restart|enable|disable|is-active unidad', opciones: ['status muestra el estado; no necesita sudo', 'start, stop y restart necesitan sudo', 'restart de nginx comprueba la configuración antes: si hay un error, el servicio queda en fallo'], ejemplos: ['systemctl status nginx', 'sudo systemctl restart nginx'] },
  journalctl: { servidor: true, resumen: 'muestra los registros del sistema o de una unidad.', sintaxis: 'journalctl [-u unidad] [-n líneas] [-p err]', opciones: ['-u filtra por servicio', '-n muestra solo las últimas líneas', '-p err muestra solo los errores'], ejemplos: ['sudo journalctl -u nginx -p err', 'sudo journalctl -u sshd -n 5'] },
  ss: { servidor: true, resumen: 'muestra los sockets: puertos en escucha y conexiones.', sintaxis: 'ss [-tulnp]', opciones: ['-l puertos en escucha', '-t TCP, -u UDP', '-n números en vez de nombres', '-p programa dueño del puerto'], ejemplos: ['ss -tulnp'] },
  nmap: { servidor: true, resumen: 'explora una red o un host para ver qué puertos están abiertos (simulado: solo la red 192.168.56.0/24).', sintaxis: 'nmap [-p puertos] [-sn] objetivo', opciones: ['-p 22,80 o -p 1-1000 o -p- (todos)', '-sn solo indica qué equipos responden', 'El objetivo puede ser una IP, un nombre o 192.168.56.0/24'], ejemplos: ['nmap 192.168.56.20', 'nmap -sn 192.168.56.0/24'] },
  sha256sum: { resumen: 'calcula la huella SHA-256 de uno o varios archivos. Sirve para comprobar que un archivo no ha cambiado.', sintaxis: 'sha256sum [archivo ...]', opciones: ['Sin archivo, calcula la huella de la entrada estándar', 'Cada línea: huella, dos espacios y el nombre del archivo'], ejemplos: ['sha256sum Documentos/apuntes.txt', 'cat Documentos/tareas.txt | sha256sum'] },
  diff: { resumen: 'compara dos archivos línea a línea y muestra lo que cambia.', sintaxis: 'diff [-q] archivo1 archivo2', opciones: ['Sin opciones: "<" son líneas del primero y ">" líneas del segundo', '-q   solo indica si los archivos son distintos', 'Código de salida: 0 si son iguales, 1 si no, 2 si hay error'], ejemplos: ['diff Documentos/apuntes.txt Documentos/tareas.txt', 'diff -q Documentos/apuntes.txt Documentos/tareas.txt'] },
  tar: { resumen: 'agrupa archivos y carpetas en un solo archivo (.tar) y lo extrae después.', sintaxis: 'tar opciones archivo.tar [-C carpeta] [archivo ...]', opciones: ['-c   crea un archivo nuevo con los elementos indicados', '-x   extrae el contenido del archivo', '-t   lista lo que contiene, sin extraerlo', '-f   nombre del archivo (en el simulador es obligatorio)', '-z   comprimido con gzip (.tar.gz); aquí se guarda sin comprimir', '-v   muestra cada elemento al procesarlo', '-C   cambia de carpeta antes de crear o extraer'], ejemplos: ['tar -cf copia.tar Documentos', 'tar -tf copia.tar', 'tar -czvf proyectos.tar.gz proyectos   →   crea el archivo comprimido y muestra los nombres', 'tar -xf copia.tar -C proyectos   →   extrae dentro de proyectos'] },
  less: { resumen: 'muestra el contenido de un archivo para leerlo.', sintaxis: 'less [archivo ...]', opciones: ['En el simulador muestra el archivo entero, sin paginar ni buscar: no es interactivo', 'Sin archivo, muestra la entrada estándar'], ejemplos: ['less Documentos/apuntes.txt', 'cat /etc/passwd | less'] },
  top: { resumen: 'muestra los procesos que más CPU usan, con el uso de memoria.', sintaxis: 'top [-b] [-n iteraciones]', opciones: ['En el simulador muestra una sola captura y termina, igual que top -b -n 1', 'Los procesos aparecen ordenados por uso de CPU'], ejemplos: ['top -b -n 1', 'top'] },
  pkill: { resumen: 'termina los procesos que coinciden con un nombre.', sintaxis: 'pkill [-f] nombre', opciones: ['-f   busca el texto en toda la línea de comando, no solo en el nombre', 'Si no coincide ningún proceso, no muestra nada y devuelve 1', 'Como kill: solo puedes terminar tus procesos, salvo con sudo'], ejemplos: ['pkill sleep', 'pkill -f systemd'] },
  chown: { resumen: 'cambia el dueño y el grupo de archivos y carpetas.', sintaxis: 'chown [-R] dueño[:grupo] archivo ...', opciones: ['-R   aplica el cambio a la carpeta y a todo lo que contiene', 'Solo root puede pasar un archivo a otro usuario: usa sudo'], ejemplos: ['sudo chown alumno:alumno Documentos/tareas.txt', 'sudo chown -R alumno proyectos'] },
  ifconfig: { resumen: 'muestra las interfaces de red y sus direcciones (es la versión antigua de ip).', sintaxis: 'ifconfig [eth0|lo]', opciones: ['eth0 es la tarjeta de red; lo es la interfaz de bucle local', 'En Ubuntu moderno no viene instalado (sudo apt install net-tools). Aquí se simula.'], ejemplos: ['ifconfig', 'ifconfig eth0'] },
  dig: { resumen: 'consulta el DNS para saber la IP de un nombre y muestra la respuesta.', sintaxis: 'dig [+short] nombre', opciones: ['+short   muestra solo la IP', 'NXDOMAIN: el nombre no existe', 'connection timed out: el servidor DNS no responde'], ejemplos: ['dig web01', 'dig +short example.com'] },
  curl: { resumen: 'pide una página o un recurso a un servidor web y muestra la respuesta.', sintaxis: 'curl [-I] [-i] [-s] [-o archivo] URL', opciones: ['-I   muestra solo las cabeceras HTTP', '-i   muestra cabeceras y contenido', '-s   silencioso: no muestra mensajes de error', '-o archivo   guarda la respuesta en un archivo', 'Desde el PC no hay ruta a la red del laboratorio; el servidor web01 sí responde'], ejemplos: ['curl -I http://web01   →   en el servidor responde; en el PC no hay ruta', 'curl -o pagina.html http://web01', 'curl -I https://example.com   →   sin salida a Internet en el simulador'] },
  lsb_release: { resumen: 'muestra la distribución de Linux y su versión.', sintaxis: 'lsb_release [-a] [-i] [-d] [-r] [-c] [-s]', opciones: ['-a   muestra todo', '-i   distribuidor (Ubuntu)', '-d   descripción completa', '-r   versión', '-c   nombre en clave', '-s   solo los valores, sin etiquetas'], ejemplos: ['lsb_release -a', 'lsb_release -rs'] },
  tree: { resumen: 'dibuja las carpetas en forma de árbol. (En Ubuntu real hay que instalarlo: sudo apt install tree.)', sintaxis: 'tree [ruta]', opciones: ['(sin opciones; no muestra archivos ocultos)'], ejemplos: ['tree ~'] },
  bash: { resumen: 'ejecuta un script o una orden entre comillas.', sintaxis: 'bash archivo   |   bash -c "orden"', opciones: ['No necesita permiso de ejecución: el archivo solo tiene que poder leerse'], ejemplos: ['bash hola.sh', 'bash -c "echo hola"'] },
  help: { resumen: 'lista los comandos disponibles en el simulador.', sintaxis: 'help', opciones: ['(sin opciones)'], ejemplos: ['help'] },
  exit: { resumen: 'cierra la terminal. En el simulador se abre una nueva.', sintaxis: 'exit', opciones: ['(sin opciones)'], ejemplos: ['exit'] },
};
LX.sh = LX.bash = (a, c) => {
  if (a[0] === '-c') return runText(a[1] ?? '', c, []);
  if (!a.length) return OK();
  const r = readFile(c, a[0]);
  if (r.err) return E(`bash: ${a[0]}: ${r.err}`, 127);
  return runText(r.text, c, a.slice(1));
};

function manSummary(name) {
  const m = MAN[name];
  return `${m.sintaxis}\n    ${m.resumen}\n`;
}
function manText(name) {
  const m = MAN[name];
  return ['NOMBRE', `    ${name} - ${m.resumen}`, '', 'SINOPSIS', `    ${m.sintaxis}`, '', 'OPCIONES',
    ...m.opciones.map(o => '    ' + o), '', 'EJEMPLOS', ...m.ejemplos.map(x => '    ' + x), ''].join('\n') + '\n';
}
LX.man = a => {
  if (!a.length) return E("What manual page do you want?\nFor example, try 'man man'.", 1);
  let o = '', e = '', code = 0;
  for (const n of a) {
    if (MAN[n]) o += manText(n);
    else if (hasOwn(LX, n)) e += `No hay manual de ${n} en este simulador. Prueba: ${n} --help\n`;
    else { e += `No manual entry for ${n}\n`; code = 16; }
  }
  return { o, e, code };
};

// ---------- tokenizador y analizador ----------
function tokenize(src) {
  const toks = [];
  let cur = null;
  const push = () => { if (cur) { toks.push(cur); cur = null; } };
  const addSeg = (t, s) => {
    if (!cur) cur = { k: 'w', segs: [] };
    const last = cur.segs[cur.segs.length - 1];
    if (last && last.t === t) last.s += s; else cur.segs.push({ t, s });
  };
  const op = (v, n) => { push(); toks.push({ k: 'op', v }); i += n; };
  let i = 0;
  while (i < src.length) {
    const ch = src[i], nx = src[i + 1];
    if (ch === ' ' || ch === '\t') { push(); i++; continue; }
    if (ch === '#' && !cur) break;
    if (ch === '2' && nx === '>' && !cur) { if (src[i + 2] === '>') op('2>>', 3); else op('2>', 2); continue; }
    if (ch === '>') { if (nx === '>') op('>>', 2); else op('>', 1); continue; }
    if (ch === '<') { op('<', 1); continue; }
    if (ch === '|') { if (nx === '|') op('||', 2); else op('|', 1); continue; }
    if (ch === '&') { if (nx === '&') op('&&', 2); else throw new ShellErr("el operador & (segundo plano) no está simulado", 2); continue; }
    if (ch === ';') { op(';', 1); continue; }
    if (ch === "'") {
      const j = src.indexOf("'", i + 1);
      if (j < 0) throw new ShellErr("unexpected EOF while looking for matching ''", 2);
      addSeg('sq', src.slice(i + 1, j)); i = j + 1; continue;
    }
    if (ch === '"') {
      let j = i + 1;
      addSeg('dq', '');   // "" cuenta como argumento aunque esté vacío
      while (j < src.length && src[j] !== '"') {
        if (src[j] === '\\' && '"\\$'.includes(src[j + 1])) { addSeg('sq', src[j + 1]); j += 2; }   // \$ es un $ literal
        else { addSeg('dq', src[j]); j++; }
      }
      if (j >= src.length) throw new ShellErr('unexpected EOF while looking for matching \'"\'', 2);
      i = j + 1; continue;
    }
    if (ch === '\\') { addSeg('sq', nx ?? ''); i += 2; continue; }
    if (ch === '$' && nx === '(' && src[i + 2] === '(') {          // $((aritmética))
      const j = src.indexOf('))', i + 3);
      if (j < 0) throw new ShellErr("syntax error: falta '))' en la expresión aritmética", 2);
      addSeg('raw', src.slice(i, j + 2)); i = j + 2; continue;
    }
    if (ch === '$' && nx === '(') throw new ShellErr('$(...) (sustitución de comandos) no está simulado; usa una tubería |', 2);
    if (ch === '(' || ch === ')') throw new ShellErr(`syntax error near unexpected token '${ch}'`, 2);
    addSeg('raw', ch); i++;
  }
  push();
  return toks;
}

const isKw = (tok, kws) => !!tok && tok.k === 'w' && tok.segs.length === 1 && tok.segs[0].t === 'raw' && kws.includes(tok.segs[0].s);
const isOp = (tok, ops) => !!tok && tok.k === 'op' && ops.includes(tok.v);
const tokText = tok => (!tok ? 'newline' : tok.k === 'op' ? tok.v : tok.segs.map(s => s.s).join(''));

function parse(toks) {
  let p = 0;
  const peek = () => toks[p];

  function seq(stop) {
    const items = [];
    for (;;) {
      while (isOp(peek(), [';'])) p++;
      const t = peek();
      if (!t || isKw(t, stop)) break;
      items.push(andOr());
      const nx = peek();
      if (isOp(nx, [';'])) { p++; continue; }
      if (!nx || isKw(nx, stop)) break;
      throw new ShellErr(`syntax error near unexpected token '${tokText(nx)}'`, 2);
    }
    return items;
  }
  function andOr() {
    let left = pipeline();
    while (isOp(peek(), ['&&', '||'])) {
      const o = toks[p++].v;
      left = { type: 'and-or', op: o, left, right: pipeline() };
    }
    return left;
  }
  function pipeline() {
    const first = command();
    if (!isOp(peek(), ['|'])) return first;
    const cmds = [first];
    while (isOp(peek(), ['|'])) { p++; cmds.push(command()); }
    if (cmds.some(x => x.type !== 'simple')) throw new ShellErr('for, while o if dentro de una tubería no está simulado', 2);
    return { type: 'pipe', cmds };
  }
  function command() {
    const t = peek();
    if (isKw(t, ['for'])) return forLoop();
    if (isKw(t, ['while'])) return whileLoop();
    if (isKw(t, ['if'])) return ifStmt();
    if (isKw(t, ['then', 'do', 'done', 'fi', 'else', 'elif'])) throw new ShellErr(`syntax error near unexpected token '${t.segs[0].s}'`, 2);
    return simple();
  }
  function simple() {
    const words = [], redirs = [];
    for (let t = peek(); t; t = peek()) {
      if (t.k === 'w') { words.push(t); p++; continue; }
      if (isOp(t, ['>', '>>', '<', '2>', '2>>'])) {
        p++;
        const target = peek();
        if (!target || target.k !== 'w') throw new ShellErr(`syntax error near unexpected token '${tokText(target)}'`, 2);
        p++;
        redirs.push({ op: t.v, word: target });
        continue;
      }
      break;
    }
    if (!words.length && !redirs.length) throw new ShellErr(`syntax error near unexpected token '${tokText(peek())}'`, 2);
    return { type: 'simple', words, redirs };
  }
  function forLoop() {
    p++;
    const v = peek();
    if (!v || v.k !== 'w') throw new ShellErr("syntax error: expected a variable name after 'for'", 2);
    p++;
    const items = [];
    if (isKw(peek(), ['in'])) {
      p++;
      while (peek() && peek().k === 'w' && !isKw(peek(), ['do'])) items.push(toks[p++]);
    }
    if (isOp(peek(), [';'])) p++;
    if (!isKw(peek(), ['do'])) throw new ShellErr("syntax error: expected 'do'", 2);
    p++;
    const body = seq(['done']);
    if (!isKw(peek(), ['done'])) throw new ShellErr("syntax error: unexpected end of file (falta 'done')", 2);
    p++;
    return { type: 'for', name: v.segs.map(s => s.s).join(''), items, body };
  }
  function whileLoop() {
    p++;
    const cond = seq(['do']);
    if (!isKw(peek(), ['do'])) throw new ShellErr("syntax error: expected 'do'", 2);
    p++;
    const body = seq(['done']);
    if (!isKw(peek(), ['done'])) throw new ShellErr("syntax error: unexpected end of file (falta 'done')", 2);
    p++;
    return { type: 'while', cond, body };
  }
  function ifStmt() {
    p++;
    const cond = seq(['then']);
    if (!isKw(peek(), ['then'])) throw new ShellErr("syntax error: expected 'then'", 2);
    p++;
    const thenB = seq(['else', 'fi']);
    let elseB = null;
    if (isKw(peek(), ['else'])) { p++; elseB = seq(['fi']); }
    if (!isKw(peek(), ['fi'])) throw new ShellErr("syntax error: unexpected end of file (falta 'fi')", 2);
    p++;
    return { type: 'if', cond, then: thenB, else: elseB };
  }

  const items = seq([]);
  if (p < toks.length) throw new ShellErr(`syntax error near unexpected token '${tokText(peek())}'`, 2);
  return items;
}

// ---------- expansión ----------
// Aritmética de $((...)): solo números y + - * / % con paréntesis.
function arith(expr, sh) {
  const e = expr.replace(/\$?([A-Za-z_]\w*)/g, (m, name) => {
    const v = hasOwn(sh.st.env, name) ? sh.st.env[name] : '0';
    return /^-?\d+$/.test(v) ? v : '0';
  });
  if (!/^[\d\s+\-*/%().]+$/.test(e)) return '0';
  try {
    const r = Function('"use strict"; return (' + e + ');')();
    return Number.isFinite(r) ? String(Math.trunc(r)) : '0';
  } catch (er) { return '0'; }
}

function expandVars(s, sh) {
  s = s.replace(/\$\(\(((?:[^()]|\([^()]*\))*)\)\)/g, (m, expr) => arith(expr, sh));
  return s.replace(/\$(\{\w+\}|\w+|\?)/g, (m, g) => {
    if (g === '?') return String(sh.last);
    const name = g.replace(/[{}]/g, '');
    if (/^\d+$/.test(name)) return sh.pos[+name - 1] ?? '';
    return hasOwn(sh.st.env, name) ? sh.st.env[name] : '';
  });
}
function globMatch(sh, pat) {
  const parts = pat.split('/'), abs = pat.startsWith('/');
  const dirPath = parts.slice(0, -1).join('/') || (abs ? '/' : '.');
  const last = parts[parts.length - 1];
  const c = { fs: sh.st.fs, cwd: sh.se.cwd, root: false };
  const r = lookup(c, dirPath);
  if (r.err || !r.node.d || !allowed(r.node, 'r', false)) return [];
  const re = wildRe(last, false);
  const names = Object.keys(r.node.k)
    .filter(n => re.test(n) && (n[0] !== '.' || last[0] === '.'))
    .sort(cmpName);
  const prefix = parts.length > 1 ? (dirPath === '/' ? '/' : dirPath + '/') : '';
  return names.map(n => prefix + n);
}
function expandWord(w, sh) {
  let text = w.segs.map(sg => (sg.t === 'sq' ? sg.s : expandVars(sg.s, sh))).join('');
  const quoted = w.segs.some(sg => sg.t !== 'raw');
  if (!quoted && (text === '~' || text.startsWith('~/'))) text = '/home/' + USER + text.slice(1);
  if (!quoted && /[*?]/.test(text)) {
    const m = globMatch(sh, text);
    if (m.length) return m;
  }
  if (!quoted && text === '') return [];
  return [text];
}

// ---------- herramientas nuevas: sha256sum, diff, tar, less, top, pkill, chown, ifconfig, dig, curl, lsb_release ----------
const CUENTAS = ['root', USER];
const enCarpeta = (c, dir) => {
  const r = lookup(c, dir);
  if (r.err) return { err: `tar: ${dir}: Cannot change directory: ${r.err}` };
  if (!r.node.d) return { err: `tar: ${dir}: Not a directory` };
  return { c: { ...c, cwd: r.parts } };
};

LX.sha256sum = (a, c) => {
  const p = parseFlags(a, 'sha256sum', '');
  if (p.err) return E(p.err, 1);
  let o = '', e = '', code = 0;
  for (const f of p.rest.length ? p.rest : ['-']) {
    let texto;
    if (f === '-') { if (c.stdin == null) continue; texto = c.stdin; }
    else {
      const r = readFile(c, f);
      if (r.err) { e += `sha256sum: ${f}: ${r.err}\n`; code = 1; continue; }
      texto = r.text;
    }
    o += `${HERR.sha256(texto)}  ${f}\n`;
  }
  return { o, e, code };
};

LX.diff = (a, c) => {
  const p = parseFlags(a, 'diff', 'q');
  if (p.err) return E(p.err, 2);
  if (p.rest.length === 0) return E('diff: missing operand', 2);
  if (p.rest.length === 1) return E(`diff: missing operand after '${p.rest[0]}'`, 2);
  const [fa, fb] = p.rest;
  const ra = readFile(c, fa), rb = readFile(c, fb);
  if (ra.err || rb.err) {
    let e = '';
    if (ra.err) e += `diff: ${fa}: ${ra.err}\n`;
    if (rb.err) e += `diff: ${fb}: ${rb.err}\n`;
    return { o: '', e, code: 2 };
  }
  const salida = HERR.diffNormal(lines(ra.text), lines(rb.text));
  if (!salida.length) return OK();
  if (p.flags.has('q')) return OK(`Files ${fa} and ${fb} differ\n`, 1);
  return OK(salida.join('\n') + '\n', 1);
};

// tar simulado: el archivo guarda las entradas en un formato propio (core/herramientas.js).
LX.tar = (a, c) => {
  const USO = "tar: You must specify one of the '-Acdtrux', --delete, --diff, or --test-label options\nTry 'tar --help' or 'tar --usage' for more information.";
  if (!a.length) return E(USO, 2);
  const op = { modo: null, z: false, v: false, archivo: null, dir: null };
  const operandos = [];
  let err = null;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    if (i > 0 && !x.startsWith('-')) { operandos.push(x); continue; }
    const letras = x.startsWith('-') ? x.slice(1) : x;
    for (const ch of letras) {
      if (ch === 'c' || ch === 'x' || ch === 't') op.modo = ch;
      else if (ch === 'z') op.z = true;
      else if (ch === 'v') op.v = true;
      else if (ch === 'f') { op.archivo = a[++i]; if (op.archivo == null) err = "tar: option requires an argument -- 'f'"; }
      else if (ch === 'C') { op.dir = a[++i]; if (op.dir == null) err = "tar: option requires an argument -- 'C'"; }
      else err = `tar: invalid option -- '${ch}'`;
    }
  }
  if (err) return E(`${err}\n${"Try 'tar --help' or 'tar --usage' for more information."}`, 2);
  if (!op.modo) return E(USO, 2);
  if (op.archivo == null) return E('tar: no archive name given (use -f ARCHIVO)', 2);

  if (op.modo === 'c') {
    if (!operandos.length) return E('tar: Cowardly refusing to create an empty archive', 2);
    let base = c;
    if (op.dir != null) { const d = enCarpeta(c, op.dir); if (d.err) return E(d.err, 2); base = d.c; }
    const entradas = [];
    let o = '', e = '', code = 0;
    const recoge = (nodo, ruta) => {
      entradas.push({ ruta, d: nodo.d ? 1 : 0, p: nodo.p, x: nodo.d ? '' : nodo.x });
      if (op.v) o += ruta + (nodo.d ? '/' : '') + '\n';
      if (nodo.d) for (const nombre of Object.keys(nodo.k).sort()) recoge(nodo.k[nombre], ruta + '/' + nombre);
    };
    for (const nombre of operandos) {
      const r = lookup(base, nombre);
      if (r.err) { e += `tar: ${nombre}: Cannot stat: ${r.err}\n`; code = 2; continue; }
      recoge(r.node, nombre.replace(/^\/+/, '').replace(/\/+$/, ''));
    }
    const err2 = saveFile(c, op.archivo, HERR.empaquetar(entradas), false);
    if (err2) return { o, e: e + `tar: ${op.archivo}: Cannot open: ${err2}\n`, code: 2 };
    return { o, e, code };
  }

  const leido = readFile(c, op.archivo);
  if (leido.err) return E(`tar: ${op.archivo}: Cannot open: ${leido.err}\ntar: Error is not recoverable: exiting now`, 2);
  const entradas = HERR.leerArchivo(leido.text);
  if (!entradas) return E('tar: This does not look like a tar archive\ntar: Exiting with failure status due to previous errors', 2);

  if (op.modo === 't') {
    return OK(entradas.map(x => x.ruta + (x.d ? '/' : '') + '\n').join(''));
  }

  // extracción: con nombres, solo esas rutas
  const elegidas = operandos.length
    ? entradas.filter(x => operandos.some(n => x.ruta === n || x.ruta.startsWith(n + '/')))
    : entradas;
  let dest = c;
  if (op.dir != null) { const d = enCarpeta(c, op.dir); if (d.err) return E(d.err, 2); dest = d.c; }
  let o = '', e = '', code = 0;
  for (const x of elegidas) {
    if (x.d) {
      const err3 = mkdirP(dest, x.ruta);
      if (err3) { e += `tar: ${x.ruta}: Cannot mkdir: ${err3}\n`; code = 2; continue; }
    } else {
      const corte = x.ruta.lastIndexOf('/');
      if (corte > 0) {
        const err4 = mkdirP(dest, x.ruta.slice(0, corte));
        if (err4) { e += `tar: ${x.ruta}: Cannot open: ${err4}\n`; code = 2; continue; }
      }
      const err5 = saveFile(dest, x.ruta, x.x, false);
      if (err5) { e += `tar: ${x.ruta}: Cannot open: ${err5}\n`; code = 2; continue; }
    }
    if (op.v) o += x.ruta + (x.d ? '/' : '') + '\n';
  }
  if (code) e += 'tar: Exiting with failure status due to previous errors\n';
  return { o, e, code };
};

LX.less = (a, c) => {
  if (!a.length) {
    if (c.stdin == null) return E('Missing filename ("less --help" for help)', 1);
    return OK(c.stdin);
  }
  let o = '', e = '', code = 0;
  for (const f of a) {
    const r = readFile(c, f);
    if (r.err) { e += `${f}: ${r.err}\n`; code = 1; continue; }
    o += r.text;
  }
  return { o, e, code };
};

// Una sola captura, como top -b -n 1. Cifras de memoria coherentes con free.
LX.top = (a, c) => {
  const procs = [...c.sh.st.procs].sort((x, y) => (y.cpu - x.cpu) || (x.pid - y.pid));
  const uso = Math.min(100, procs.reduce((s, p) => s + p.cpu, 0));
  const cab = [
    `top - ${LX.uptime().o.trim()}`,
    `Tasks: ${procs.length + 1} total,   1 running, ${procs.length} sleeping,   0 stopped,   0 zombie`,
    `%Cpu(s): ${uso.toFixed(1)} us,  0.0 sy,  0.0 ni, ${(100 - uso).toFixed(1)} id,  0.0 wa,  0.0 hi,  0.0 si,  0.0 st`,
    'MiB Mem :  16000.0 total,   4102.5 free,   6823.2 used,   5074.2 buff/cache',
    'MiB Swap:   2048.0 total,   2048.0 free,      0.0 used.   8687.5 avail Mem',
    '',
    `${'PID'.padStart(7)} ${'USER'.padEnd(9)} S  ${'%CPU'.padStart(5)} ${'%MEM'.padStart(5)} COMMAND`,
  ];
  const filas = procs.map(p => `${String(p.pid).padStart(7)} ${p.user.padEnd(9)} ${(p.stat || 'S')[0]}  ${p.cpu.toFixed(1).padStart(5)} ${p.mem.toFixed(1).padStart(5)} ${p.cmd}`);
  return OK([...cab, ...filas].join('\n') + '\n');
};

// Busca procesos por nombre (o por la línea completa con -f). Solo se mata lo que se puede matar.
LX.pkill = (a, c) => {
  const full = a.some(x => /^-[a-zA-Z]*f/.test(x));
  const nombres = a.filter(x => !x.startsWith('-'));
  if (!nombres.length) return E('pkill: no process selection criteria', 2);
  const buscado = nombres[0];
  const base = p => p.cmd.split(' ')[0].split('/').pop().replace(/:$/, '').replace(/^-/, '');
  const encontrados = c.sh.st.procs.filter(p => (full ? p.cmd.includes(buscado) : base(p) === buscado));
  if (!encontrados.length) return { o: '', e: '', code: 1 };
  let e = '', code = 0;
  for (const pr of encontrados) {
    if (pr.pid === SHELL_PID) { c.sh.exit = true; continue; }
    if (pr.user !== USER && !c.root) { e += `pkill: killing pid ${pr.pid} failed: Operation not permitted\n`; code = 1; continue; }
    c.sh.st.procs = c.sh.st.procs.filter(p => p !== pr);
  }
  return { o: '', e, code };
};

const cambiaDueno = (nodo, usuario, grupo, recursivo) => {
  nodo.o = usuario;
  if (grupo) nodo.g = grupo;
  if (recursivo && nodo.d) for (const h of Object.values(nodo.k)) cambiaDueno(h, usuario, grupo, true);
};
LX.chown = (a, c) => {
  const recursivo = a.some(x => /^-[a-zA-Z]*R/.test(x));
  const args = a.filter(x => !x.startsWith('-'));
  if (!args.length) return E('chown: missing operand', 1);
  if (args.length < 2) return E(`chown: missing operand after '${args[0]}'`, 1);
  const [quien, ...rutas] = args;
  const [usuario, grupo] = quien.split(':');
  if (!CUENTAS.includes(usuario) || (grupo && !CUENTAS.includes(grupo))) return E(`chown: invalid user: '${quien}'`, 1);
  let e = '', code = 0;
  for (const ruta of rutas) {
    const r = lookup(c, ruta);
    if (r.err) { e += `chown: cannot access '${ruta}': ${r.err}\n`; code = 1; continue; }
    if (!c.root && (usuario !== r.node.o || (grupo && grupo !== r.node.g))) {
      e += `chown: changing ownership of '${ruta}': Operation not permitted\n`; code = 1; continue;
    }
    cambiaDueno(r.node, usuario, grupo || null, recursivo);
  }
  return { o: '', e, code };
};

LX.ifconfig = (a, c) => {
  const srv = esServidor(c);
  const up = redLin(c.sh.st).interfaz;
  if (a.length && !['eth0', 'lo'].includes(a[0])) return E(`${a[0]}: error fetching interface information: Device not found`, 1);
  const ip = srv ? LAB.IP_SERVIDOR : TOPO.LOCAL_IP;
  const bcast = srv ? '192.168.56.255' : '192.168.1.255';
  const mac = TOPO.MAC_LOCAL.toLowerCase().replace(/-/g, ':');
  const eth0 = [
    `eth0: flags=${up ? '4163<UP,BROADCAST,RUNNING,MULTICAST>' : '4098<BROADCAST,MULTICAST>'}  mtu 1500`,
    ...(up ? [`        inet ${ip}  netmask 255.255.255.0  broadcast ${bcast}`] : []),
    `        ether ${mac}  txqueuelen 1000  (Ethernet)`,
  ];
  const lo = [
    'lo: flags=73<UP,LOOPBACK,RUNNING>  mtu 65536',
    '        inet 127.0.0.1  netmask 255.0.0.0',
    '        loop  txqueuelen 1000  (Bucle local)',
  ];
  const bloques = !a.length ? [eth0, lo] : a[0] === 'eth0' ? [eth0] : [lo];
  return OK(bloques.map(b => b.join('\n')).join('\n') + '\n');
};

// Consulta DNS simulada (sim/topology.js). Sin servidor DNS responde "connection timed out".
const VERSION_DIG = '9.18.30-0ubuntu0.24.04.2-Ubuntu';
LX.dig = (a, c) => {
  const corto = a.includes('+short');
  const nombres = a.filter(x => !x.startsWith('+') && !x.startsWith('@'));
  if (!nombres.length) return E('dig: no name to look up', 1);
  const h = nombres[0];
  const red = redLin(c.sh.st);
  const cab = `; <<>> DiG ${VERSION_DIG} <<>> ${h}\n;; global options: +cmd\n`;
  if (!red.dns) return { o: corto ? '' : `${cab};; connection timed out; no servers could be reached\n`, e: '', code: 9 };
  const q = TOPO.consulta(h, red);
  if (corto) return OK(q.ok ? q.ip + '\n' : '');
  if (!q.ok) {
    return OK(`${cab};; Got answer:\n;; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN, id: 4321\n;; flags: qr rd ra; QUERY: 1, ANSWER: 0, AUTHORITY: 0, ADDITIONAL: 1\n\n;; QUESTION SECTION:\n;${h}.\t\t\tIN\tA\n\n;; SERVER: ${TOPO.DNS.ip}#53(${TOPO.DNS.ip}) (UDP)\n`);
  }
  return OK(`${cab};; Got answer:\n;; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 4321\n;; flags: qr rd ra; QUERY: 1, ANSWER: 1, AUTHORITY: 0, ADDITIONAL: 1\n\n;; QUESTION SECTION:\n;${q.nombre}.\t\t\tIN\tA\n\n;; ANSWER SECTION:\n${q.nombre}.\t\t300\tIN\tA\t${q.ip}\n\n;; SERVER: ${q.servidor}#53(${q.servidor}) (UDP)\n`);
};

// curl contra la red simulada (sim/laboratorio.js). Solo el servidor web01 responde.
LX.curl = (a, c) => {
  const srv = esServidor(c);
  const red = redLin(c.sh.st);
  const web = srv ? walk(c.fs, ['var', 'www', 'html', 'index.html']) : null;
  const r = LAB.curl(a, {
    desdeLab: srv,
    dns: red.dns,
    servicios: c.sh.st.servicios,
    paginaWeb: web && !web.d ? web.x : undefined,
  });
  const silencioso = a.some(x => /^-[A-Za-z]*s/.test(x));
  if (r.error) return { o: '', e: silencioso ? '' : r.error + '\n', code: r.codigo || 6 };
  if (r.guardar != null) {
    const err = saveFile(c, r.archivo, r.guardar, false);
    if (err) return { o: '', e: 'curl: (23) Failure writing output to destination\n', code: 23 };
    return OK(r.salida || '');
  }
  return OK(r.salida || '');
};

const DISTRIBUCION = { i: 'Ubuntu', d: 'Ubuntu 24.04 LTS', r: '24.04', c: 'noble' };
LX.lsb_release = a => {
  const ops = new Set();
  for (const x of a) {
    if (x === '--all') ops.add('a');
    else if (x === '--short') ops.add('s');
    else if (x.startsWith('-')) {
      for (const ch of x.slice(1)) {
        if (!'aidrcs'.includes(ch)) return E(`lsb_release: invalid option -- '${ch}'`, 1);
        ops.add(ch);
      }
    } else return E(`lsb_release: unrecognized argument '${x}'`, 1);
  }
  if (!ops.size) return OK('No LSB modules are available.\n');
  const filas = [['i', 'Distributor ID'], ['d', 'Description'], ['r', 'Release'], ['c', 'Codename']]
    .filter(([k]) => ops.has('a') || ops.has(k));
  if (ops.has('s')) return OK(filas.map(([k]) => DISTRIBUCION[k] + '\n').join(''));
  const cab = ops.has('a') ? 'No LSB modules are available.\n' : '';
  return OK(cab + filas.map(([k, nombre]) => `${nombre}:\t${DISTRIBUCION[k]}\n`).join(''));
};

// ---------- ejecución ----------
// Pistas para los errores más comunes: una línea que indica la causa probable y qué mirar.
const PISTAS = [
  [/Connection refused/, 'El servicio no responde en ese puerto. Comprueba si está activo con: systemctl status nginx'],
  [/No route to host/, 'Esa red no es accesible desde este equipo. La red del laboratorio solo responde desde el servidor web01.'],
  [/Could not resolve host|NXDOMAIN/, 'El nombre no existe en el DNS. Mira la respuesta completa con dig.'],
  [/Permission denied|Operation not permitted/, 'No tienes permiso para esta acción. Revisa dueño y permisos con ls -l; para cambios de administrador usa sudo.'],
  [/No such file or directory/, 'La ruta no existe o está mal escrita. Mira qué hay en la carpeta actual con ls.'],
  [/command not found/, 'El comando no existe aquí. Escribe help para ver los disponibles o man <comando> para su manual.'],
];
const pistaLin = e => {
  const nf = /bash: (\S+): command not found/.exec(e);
  const sug = nf && SUG.sugerir('lin', nf[1], Object.keys(LX));
  if (sug) return sug + '\n';
  const p = PISTAS.find(([re]) => re.test(e));
  return p ? `Pista: ${p[1]}\n` : '';
};

function ctxOf(sh, root) { return { fs: sh.st.fs, cwd: sh.se.cwd, env: sh.st.env, root, sh }; }

function invoke(name, args, cc) {
  if (name.includes('/')) return runPath(name, args, cc);
  if (name === 'sudo') {
    if (!args.length) return E('usage: sudo command', 1);
    return invoke(args[0], args.slice(1), { ...cc, root: true });
  }
  if (args.length === 1 && args[0] === '--help' && MAN[name]) return OK(manSummary(name));
  if (!hasOwn(LX, name)) return E(`bash: ${name}: command not found`, 127);
  return LX[name](args, cc);
}
function runPath(name, args, cc) {
  const r = lookup(cc, name);
  if (r.err) return E(`bash: ${name}: ${r.err}`, 127);
  if (r.node.d) return E(`bash: ${name}: Is a directory`, 126);
  if (!allowed(r.node, 'x', cc.root)) return E(`bash: ${name}: Permission denied`, 126);
  return runText(r.node.x, { ...cc, stdin: null }, args);
}

// Ejecuta un texto de script y devuelve su salida capturada.
function runText(text, cc, pos = []) {
  const sh = cc.sh;
  const saved = { print: sh.print, eprint: sh.eprint, pos: sh.pos };
  let o = '', e = '', code = 0;
  sh.print = s => { o += s; };
  sh.eprint = s => { e += s; };
  sh.pos = pos;
  sh.depth++;
  try {
    if (sh.depth > MAX_DEPTH) throw new ShellErr('demasiados niveles de scripts anidados', 2);
    code = runSeq(parse(tokenize(text.replace(/^#!.*\n/, ''))), sh);
  } catch (er) {
    e += er instanceof ShellErr ? `bash: ${er.message}\n` : `bash: error interno: ${er.message}\n`;
    code = er.code || 2;
  } finally {
    sh.print = saved.print; sh.eprint = saved.eprint; sh.pos = saved.pos; sh.depth--;
  }
  return { o, e, code };
}

function runSimple(node, input, sh, isLast) {
  let stdin = input, outR = null, errR = null;
  for (const r of node.redirs) {
    const t = expandWord(r.word, sh);
    if (t.length !== 1) return { o: '', e: `bash: ${t.join(' ') || r.word.segs.map(s => s.s).join('')}: ambiguous redirect\n`, code: 1 };
    const target = t[0];
    if (r.op === '<') {
      const rr = readFile(ctxOf(sh, false), target);
      if (rr.err) return { o: '', e: `bash: ${target}: ${rr.err}\n`, code: 1 };
      stdin = rr.text;
    } else if (r.op === '>' || r.op === '>>') outR = { path: target, append: r.op === '>>', nulo: target === '/dev/null' };
    else errR = { path: target, append: r.op === '2>>', nulo: target === '/dev/null' };
  }
  // Como hace bash: los archivos de salida se crean (y se vacían con >) antes de ejecutar.
  // /dev/null es un sumidero: no se crea y lo que se escribe en él se descarta.
  for (const rd of [outR, errR]) {
    if (!rd || rd.nulo) continue;
    const err = saveFile(ctxOf(sh, false), rd.path, '', rd.append);
    if (err) return { o: '', e: `bash: ${rd.path}: ${err}\n`, code: 1 };
  }
  const words = node.words.flatMap(w => expandWord(w, sh));
  const isAssign = s => /^[A-Za-z_]\w*=/.test(s);
  while (words.length && isAssign(words[0])) {
    const w = words.shift(), i = w.indexOf('=');
    sh.st.env[w.slice(0, i)] = w.slice(i + 1);
  }
  if (!words.length) return { o: '', e: '', code: 0 };

  const [name, ...args] = words;
  const cc = {
    sh, fs: sh.st.fs, cwd: sh.se.cwd, env: sh.st.env, root: false, stdin,
    tty: isLast && !outR, hist: sh.se.hist,
    setCwd: parts => { sh.se.cwd = parts; sh.st.env.PWD = absPath(parts); },
  };
  let res;
  try { res = invoke(name, args, cc); }
  catch (er) { res = { o: '', e: `bash: ${name}: error interno: ${er.message}\n`, code: 1 }; }
  let { o, e, code } = res;
  if (outR) {
    if (!outR.nulo) {
      const err = saveFile(ctxOf(sh, false), outR.path, o, true);
      if (err) { e += `bash: ${outR.path}: ${err}\n`; code = 1; }
    }
    o = '';
  }
  if (errR) {
    if (!errR.nulo) {
      const err = saveFile(ctxOf(sh, false), errR.path, e, true);
      if (err) { o += `bash: ${errR.path}: ${err}\n`; code = 1; }
    }
    e = '';
  }
  // La pista es para la pantalla: nunca se escribe en un archivo con 2>.
  if (e && code) e += pistaLin(e);
  return { o, e, code };
}

function runPipe(stages, sh) {
  let input = null, res = { o: '', e: '', code: 0 };
  for (let i = 0; i < stages.length; i++) {
    const isLast = i === stages.length - 1;
    res = runSimple(stages[i], input, sh, isLast);
    if (res.e) sh.eprint(res.e);
    if (isLast) { if (res.o) sh.print(res.o); }
    else input = res.o;
  }
  sh.last = res.code;
  return res.code;
}

function runNode(node, sh) {
  if (++sh.steps > MAX_STEPS) throw new ShellErr('bucle detenido: más de 10.000 pasos (revisa la condición o el bucle)', 1);
  switch (node.type) {
    case 'simple': return runPipe([node], sh);
    case 'pipe': return runPipe(node.cmds, sh);
    case 'and-or': {
      const l = runNode(node.left, sh);
      if ((node.op === '&&') === (l === 0)) return runNode(node.right, sh);
      return l;
    }
    case 'for': {
      let code = 0;
      const values = node.items.flatMap(w => expandWord(w, sh));
      for (const v of values) { sh.st.env[node.name] = v; code = runSeq(node.body, sh); }
      return code;
    }
    case 'while': {
      let code = 0;
      while (runSeq(node.cond, sh) === 0) code = runSeq(node.body, sh);
      return code;
    }
    case 'if': {
      if (runSeq(node.cond, sh) === 0) return runSeq(node.then, sh);
      return node.else ? runSeq(node.else, sh) : 0;
    }
    default: throw new ShellErr('nodo desconocido', 2);
  }
}
function runSeq(items, sh) {
  let code = 0;
  for (const it of items) code = runNode(it, sh);
  return code;
}

// ---------- API ----------
const BANNER = 'Terminal Linux (bash) · simulador de prácticas\nEscribe help para ver los comandos o man ls para leer un manual. Nada de esto toca tu equipo real.\n';
const BANNER_SERVIDOR = 'Servidor web01 (192.168.56.10) · red de laboratorio 192.168.56.0/24\nEscribe help para ver los comandos. Sus registros y servicios son ficticios: nada de esto toca tu equipo real.\n';

function createState(saved) {
  if (saved && saved.fs && saved.fs.d) {
    return { fs: saved.fs, env: saved.env || defaultEnv(), done: saved.done || {}, procs: saved.procs || PROCS0.map(p => ({ ...p })), red: saved.red };
  }
  return { fs: defaultFS(), env: defaultEnv(), done: {}, procs: PROCS0.map(p => ({ ...p })) };
}
// esServidor: la sesión de la consola del servidor usa el nombre de host web01.
function newSession(esServidor) { return { hist: [], cwd: HOME.slice(), last: 0, host: esServidor ? HOST_SERVIDOR : HOST }; }
function fixCwd(st, se) {
  while (se.cwd.length) {
    const n = walk(st.fs, se.cwd);
    if (n && n.d) break;
    se.cwd.pop();
  }
}
function prompt(se) {
  const cwd = se.cwd;
  const inHome = cwd.length >= HOME.length && HOME.every((x, i) => x === cwd[i]);
  const shown = inHome ? '~' + (cwd.length > HOME.length ? '/' + cwd.slice(HOME.length).join('/') : '') : absPath(cwd);
  return `${USER}@${se.host || HOST}:${shown}$ `;
}

function exec(st, se, line) {
  const out = [];
  fixCwd(st, se);
  const sh = {
    st, se, last: se.last || 0, steps: 0, depth: 0, pos: [], clear: false, exit: false,
    print: s => lines(s).forEach(t => out.push({ t })),
    eprint: s => lines(s).forEach(t => out.push({ t, c: 'err' })),
  };
  if (line.trim()) se.hist.push(line);
  try {
    runSeq(parse(tokenize(line)), sh);
  } catch (er) {
    sh.last = er.code || 2;
    const msg = er instanceof ShellErr ? `bash: ${er.message}` : `Error interno del simulador: ${er.message}`;
    out.push({ t: msg, c: 'err' });
  }
  se.last = sh.last;
  if (sh.exit) se.cwd = HOME.slice();
  return { out, error: sh.last !== 0, clear: sh.clear, reset: sh.exit, color: undefined, title: undefined, job: sh.job || null };
}

function complete(st, se, line) {
  const m = /^([\s\S]*?)([^\s]*)$/.exec(line);
  const pre = m[1], word = m[2];
  const isCmd = !pre.trim() || /(\||&&|\|\||;)\s*$/.test(pre);
  let cands;
  if (isCmd && !word.includes('/')) {
    const names = [...Object.keys(LX), 'for', 'while', 'if', 'then', 'do', 'done', 'fi', 'else'];
    cands = [...new Set(names)].filter(n => n.startsWith(word)).sort((x, y) => x.length - y.length || cmpName(x, y));
  } else {
    const i = word.lastIndexOf('/');
    const dirPart = word.slice(0, i + 1), base = word.slice(i + 1);
    const parts = resolvePath(se.cwd, dirPart || '.');
    const n = walk(st.fs, parts);
    if (!n || !n.d) return [];
    cands = kidsOf(n)
      .filter(k => k.n.startsWith(base) && (k.n[0] !== '.' || base[0] === '.'))
      .map(k => dirPart + k.n + (k.d ? '/' : ''));
  }
  return cands.map(c => pre + c);
}

const atHome = (fs, p) => walk(fs, [...HOME, ...p.split('/')]);
const linesOf = (fs, p) => { const n = atHome(fs, p); return n && !n.d ? lines(n.x) : null; };
const EXERCISES = [
  { id: 'lin-carpeta', title: 'Crea una carpeta', nivel: 'Básico',
    pistas: ['Estás en tu carpeta personal (`~`). Necesitas el comando que crea carpetas.',
      'En Linux es `mkdir`.',
      '`mkdir` y el nombre, en minúsculas: Linux distingue entre mayúsculas y minúsculas.'],
    text: 'Crea la carpeta practica dentro de tu carpeta personal (~).', lin: 'mkdir practica',
    check: fs => { const n = atHome(fs, 'practica'); return !!n && n.d; } },
  { id: 'lin-archivo', title: 'Escribe un archivo', nivel: 'Básico',
    pistas: ['Un archivo se puede crear guardando en él lo que escribe un comando.',
      '`echo` escribe texto y `>` lo manda a un archivo (y lo crea si no existe).',
      'Pon el texto entre comillas y, después de `>`, la ruta `practica/saludo.txt`.'],
    text: 'Crea practica/saludo.txt con el texto Hola mundo. Usa > para crearlo.', lin: 'echo "Hola mundo" > practica/saludo.txt',
    check: fs => { const t = linesOf(fs, 'practica/saludo.txt'); return !!t && t[0] === 'Hola mundo'; } },
  { id: 'lin-anadir', title: 'Añade sin borrar', nivel: 'Básico',
    pistas: ['Con `>` borrarías lo que ya hay. Busca la forma de añadir al final.',
      '`>>` añade en vez de reemplazar.',
      'Igual que antes, pero con `>>` y el texto Adiós.'],
    text: 'Añade la línea Adiós al final de saludo.txt con >>, sin borrar la primera.', lin: 'echo "Adiós" >> practica/saludo.txt',
    check: fs => { const t = linesOf(fs, 'practica/saludo.txt'); return !!t && t.length === 2 && t[0] === 'Hola mundo' && /^adi[oó]s$/i.test(t[1]); } },
  { id: 'lin-copia', title: 'Copia un archivo', nivel: 'Básico',
    pistas: ['Copiar deja el original donde estaba.',
      'El comando es `cp origen destino`.',
      'Origen: `practica/saludo.txt`. Destino: `practica/copia.txt`.'],
    text: 'Copia saludo.txt en copia.txt, dentro de practica.', lin: 'cp practica/saludo.txt practica/copia.txt',
    check: fs => { const a = linesOf(fs, 'practica/saludo.txt'), b = linesOf(fs, 'practica/copia.txt'); return !!a && !!b && a.join('\n') === b.join('\n'); } },
  { id: 'lin-mover', title: 'Renombra o mueve', nivel: 'Básico',
    pistas: ['En Linux no hay un comando aparte para cambiar el nombre.',
      '`mv` sirve para mover y también para renombrar.',
      '`mv ruta-actual ruta-nueva`, las dos dentro de `practica`.'],
    text: 'Renombra copia.txt a respaldo.txt con mv (dentro de practica).', lin: 'mv practica/copia.txt practica/respaldo.txt',
    check: fs => !!linesOf(fs, 'practica/respaldo.txt') && !linesOf(fs, 'practica/copia.txt') },
  { id: 'lin-ruta', title: 'Varias carpetas de golpe', nivel: 'Intermedio',
    pistas: ['`mkdir` normal falla si falta una carpeta intermedia.',
      'La opción `-p` crea todas las carpetas que falten.',
      '`mkdir -p` seguido de la ruta completa: `practica/web/css`.'],
    text: 'Crea la ruta practica/web/css de una sola vez con mkdir -p.', lin: 'mkdir -p practica/web/css',
    check: fs => { const n = atHome(fs, 'practica/web/css'); return !!n && n.d; } },
  { id: 'lin-buscar', title: 'Filtra con grep', nivel: 'Intermedio',
    pistas: ['Necesitas quedarte con las líneas de un archivo que tienen una palabra, y guardarlas.',
      '`grep` busca texto en un archivo; con `-i` no distingue mayúsculas.',
      '`grep -i palabra archivo > destino`, con `Documentos/tareas.txt` y `practica/viernes.txt`.'],
    text: 'Guarda en practica/viernes.txt las líneas de Documentos/tareas.txt que contengan viernes (sin distinguir mayúsculas).', lin: 'grep -i viernes Documentos/tareas.txt > practica/viernes.txt',
    check: fs => { const t = linesOf(fs, 'practica/viernes.txt'); return !!t && t.length === 2 && t.every(l => /viernes/i.test(l)); } },
  { id: 'lin-comodin', title: 'Usa un comodín', nivel: 'Intermedio',
    pistas: ['No escribas los archivos uno a uno: un comodín los encuentra todos.',
      '`*.txt` encaja con todos los nombres que terminan en `.txt`.',
      '`cp` con origen `Documentos/*.txt` y destino la carpeta `practica/`.'],
    text: 'Copia todos los .txt de Documentos a practica con un solo comando y el comodín *.', lin: 'cp Documentos/*.txt practica/',
    check: fs => !!atHome(fs, 'practica/apuntes.txt') && !!atHome(fs, 'practica/tareas.txt') },
  { id: 'lin-contar', title: 'Redirige la entrada', nivel: 'Intermedio',
    pistas: ['`wc -l` cuenta líneas, pero si le das el nombre del archivo, también lo escribe en la salida.',
      'Con `<`, el archivo entra por la entrada estándar y `wc` escribe solo el número.',
      '`wc -l < Documentos/tareas.txt`, y guarda la salida con `>` en `practica/lineas.txt`.'],
    text: 'Cuenta las líneas de tareas.txt y guarda solo el número en practica/lineas.txt (usa <).', lin: 'wc -l < Documentos/tareas.txt > practica/lineas.txt',
    check: fs => { const t = linesOf(fs, 'practica/lineas.txt'); return !!t && t.join('') === '4'; } },
  { id: 'lin-pipe', title: 'Encadena con |', nivel: 'Intermedio',
    pistas: ['Son dos pasos: listar y ordenar. La tubería `|` pasa la salida del primero al segundo.',
      '`ls` lista los nombres y `sort -r` los ordena al revés, de la Z a la A.',
      '`ls Documentos | sort -r`, y guarda el resultado con `>` en `practica/orden.txt`.'],
    text: 'Guarda en practica/orden.txt los nombres de Documentos ordenados de Z a A (ls | sort -r).', lin: 'ls Documentos | sort -r > practica/orden.txt',
    check: fs => { const t = linesOf(fs, 'practica/orden.txt'); return !!t && t.join(',') === 'tareas.txt,notas.md,apuntes.txt'; } },
  { id: 'lin-variable', title: 'Usa una variable', nivel: 'Avanzado',
    pistas: ['Una variable guarda un valor para usarlo después.',
      'Se crea con `NOMBRE=Ana` (sin espacios alrededor del `=`) y se lee con `$NOMBRE`. El `;` separa dos comandos en la misma línea.',
      'Usa comillas dobles para que `$NOMBRE` se sustituya: `echo "Hola $NOMBRE"`, y guarda con `>` en `practica/bienvenida.txt`.'],
    text: 'Define NOMBRE=Ana y guarda en practica/bienvenida.txt el texto Hola Ana usando $NOMBRE.', lin: 'NOMBRE=Ana; echo "Hola $NOMBRE" > practica/bienvenida.txt',
    check: fs => { const t = linesOf(fs, 'practica/bienvenida.txt'); return !!t && t[0] === 'Hola Ana'; } },
  { id: 'lin-script', title: 'Crea un script ejecutable', nivel: 'Avanzado',
    pistas: ['Un script es un archivo de texto con comandos. Para ejecutarlo hace falta el permiso de ejecución.',
      'Crea el archivo con `echo` y `>`, y dale permiso con `chmod +x`. `&&` ejecuta el segundo comando solo si el primero fue bien.',
      'Usa comillas simples para escribir la línea tal cual: `echo \'echo Hola desde un script\' > practica/hola.sh`; después, `chmod +x` sobre ese archivo.'],
    text: 'Crea practica/hola.sh con la línea echo Hola desde un script y hazlo ejecutable con chmod +x.', lin: "echo 'echo Hola desde un script' > practica/hola.sh && chmod +x practica/hola.sh",
    check: fs => { const n = atHome(fs, 'practica/hola.sh'); return !!n && !n.d && n.x.includes('echo Hola desde un script') && n.p[2] === 'x'; } },
  { id: 'lin-bucle', title: 'Repite con un bucle', nivel: 'Avanzado',
    pistas: ['Un bucle repite el mismo comando con valores distintos: 1, 2 y 3.',
      '`for i in 1 2 3; do comando; done`. Dentro, `$i` vale cada número.',
      'El comando que se repite es `mkdir` sobre `practica/tema$i`.'],
    text: 'Con un bucle for, crea tema1, tema2 y tema3 dentro de practica.', lin: 'for i in 1 2 3; do mkdir practica/tema$i; done',
    check: fs => [1, 2, 3].every(i => { const n = atHome(fs, 'practica/tema' + i); return !!n && n.d; }) },
  { id: 'lin-sudo', title: 'Usa sudo', nivel: 'Avanzado',
    pistas: ['`/var/log/syslog` solo lo puede leer el administrador: sin `sudo` da `Permission denied`.',
      '`tail -n 3` muestra las 3 últimas líneas. `sudo` delante lo ejecuta como administrador.',
      '`sudo tail -n 3` sobre `/var/log/syslog`, y guarda la salida con `>` en `practica/syslog.txt`.'],
    text: 'Como administrador (sudo), guarda las 3 últimas líneas de /var/log/syslog en practica/syslog.txt.', lin: 'sudo tail -n 3 /var/log/syslog > practica/syslog.txt',
    check: fs => { const t = linesOf(fs, 'practica/syslog.txt'); return !!t && t.length === 3; } },
  { id: 'lin-borrar', title: 'Borra una carpeta llena', nivel: 'Avanzado',
    pistas: ['`rmdir` solo borra carpetas vacías, y `proyectos` tiene archivos.',
      '`rm -r` borra una carpeta con todo lo que tiene dentro. Cuidado: en la terminal no hay papelera.',
      '`rm -r` seguido del nombre de la carpeta.'],
    text: 'Borra la carpeta proyectos con todo lo que contenga (rm -r).', lin: 'rm -r proyectos',
    check: fs => !atHome(fs, 'proyectos') },
];
// Retos del servidor web01: se guardan en el disco del servidor. check recibe también el estado completo.
const EXERCISES_SERVIDOR = [
  { id: 'srv-logs', title: 'Filtra los intentos fallidos', nivel: 'Intermedio',
    pistas: ['Los intentos de acceso fallidos se apuntan en `/var/log/auth.log`, que solo lee el administrador.',
      '`grep Failed` filtra esas líneas; `sudo` delante te da permiso para leer el archivo.',
      '`sudo grep Failed` sobre `/var/log/auth.log`, y guarda la salida con `>` en `fallidos.txt`.'],
    text: 'Con sudo, guarda en fallidos.txt (en tu carpeta personal) solo las líneas de /var/log/auth.log que contengan Failed.', lin: 'sudo grep Failed /var/log/auth.log > fallidos.txt',
    check: fs => { const t = linesOf(fs, 'fallidos.txt'); return !!t && t.length > 0 && t.every(l => /Failed/.test(l)); } },
  { id: 'srv-ip', title: 'Quién intenta entrar', nivel: 'Avanzado',
    pistas: ['Empieza por las líneas con `Failed` de `/var/log/auth.log` (con `sudo`) y mira en qué columna está la IP.',
      '`awk \'{print $11}\'` saca la IP; `sort | uniq -c` cuenta cuántas veces sale cada una; `sort -rn` pone arriba la que más.',
      'Quédate con la primera línea (`head -1`) y saca solo la IP con otro `awk \'{print $2}\'` antes de guardar en `ip-atacante.txt`.'],
    text: 'Escribe en ip-atacante.txt solo la IP con más intentos fallidos de /var/log/auth.log.', lin: "sudo grep Failed /var/log/auth.log | awk '{print $11}' | sort | uniq -c | sort -rn | head -1 | awk '{print $2}' > ip-atacante.txt",
    check: fs => { const t = linesOf(fs, 'ip-atacante.txt'); return !!t && t.length === 1 && t[0] === '203.0.113.45'; } },
  { id: 'srv-nginx', title: 'Levanta nginx', nivel: 'Avanzado',
    pistas: ['Mira primero por qué falla: `systemctl status nginx` y `journalctl -u nginx` dicen qué está mal.',
      'Hay una directiva mal escrita en `/etc/nginx/nginx.conf`. `sed -i \'s/mal/bien/\'` la corrige sin abrir un editor.',
      'Cambia `listn` por `listen` con `sudo sed -i`, y después reinicia el servicio con `sudo systemctl restart nginx`.'],
    text: 'Deja nginx activo: corrige la directiva mal escrita de /etc/nginx/nginx.conf y reinicia el servicio con sudo.', lin: "sudo sed -i 's/listn/listen/' /etc/nginx/nginx.conf && sudo systemctl restart nginx",
    check: (fs, done, st) => !!(st && st.servicios && st.servicios.nginx && st.servicios.nginx.estado === 'active') },
  { id: 'srv-puerto', title: 'Qué expone db01', nivel: 'Intermedio',
    pistas: ['`nmap` explora un equipo de la red y dice qué puertos tiene abiertos.',
      '`nmap 192.168.56.20` muestra los puertos de db01, y `grep open` deja solo los abiertos.',
      'Une los dos con `|` y guarda el resultado con `>` en `puerto-db01.txt`.'],
    text: 'Explora db01 (192.168.56.20) y guarda en puerto-db01.txt los puertos abiertos con nmap.', lin: 'nmap 192.168.56.20 | grep open > puerto-db01.txt',
    check: fs => { const t = linesOf(fs, 'puerto-db01.txt'); return !!t && t.some(l => /3306\/tcp\s+open\s+mysql/.test(l)); } },
];
function checkExercises(st) {
  const fresh = [];
  const lista = st.servidor ? EXERCISES_SERVIDOR : EXERCISES;
  for (const ex of lista) if (!st.done[ex.id] && ex.check(st.fs, st.done, st)) { st.done[ex.id] = Date.now(); fresh.push(ex.id); }
  return fresh;
}

const api = { createState, createStateServidor, newSession, exec, prompt, complete, BANNER, BANNER_SERVIDOR, EXERCISES, EXERCISES_SERVIDOR, checkExercises, MAN, HOME: HOME.slice(), commands: () => Object.keys(LX).sort(cmpName) };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.LinuxEngine = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
