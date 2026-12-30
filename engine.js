// Motor del simulador: disco C: virtual + intérpretes de CMD y PowerShell. Sin DOM.
(function (root) {
'use strict';
const VFS = typeof require === 'function' ? require('./core/vfs.js') : root.VFS;
const { splitTop } = typeof require === 'function' ? require('./core/parser.js') : root.Parser;
const TOPO = typeof require === 'function' ? require('./sim/topology.js') : root.Topology;
const RT = typeof require === 'function' ? require('./core/runtime.js') : root.Runtime;
const PROC = typeof require === 'function' ? require('./sim/procesos.js') : root.Procesos;
const LAB = typeof require === 'function' ? require('./sim/laboratorio.js') : root.Laboratorio;
const HERR = typeof require === 'function' ? require('./core/herramientas.js') : root.Herramientas;
const SUG = typeof require === 'function' ? require('./core/sugerencias.js') : root.Sugerencias;
const USER = 'Alumno', HOST = 'PC-PRACTICAS', SERIAL = '5A3C-91F2', FREE = 120034123776;
const HOME = ['Users', USER];
const lc = s => String(s).toLowerCase();
const pad = (n, w = 2) => String(n).padStart(w, '0');

// ---------- disco virtual ----------
const D = (n, kids = []) => { const d = { n, d: 1, k: {}, m: Date.now() }; for (const c of kids) d.k[lc(c.n)] = c; return d; };
const F = (n, x = '', b) => (b == null ? { n, d: 0, x, m: Date.now() } : { n, d: 0, x: '', b, m: Date.now() });

function defaultFS() {
  return D('C:', [
    D('Program Files', [D('Common Files'), D('Herramientas')]),
    D('Users', [
      D(USER, [
        D('Documentos', [
          F('apuntes.txt', 'Apuntes de terminal\n- dir / Get-ChildItem: lista archivos\n- cd / Set-Location: cambia de carpeta\n- type / Get-Content: muestra un archivo\n'),
          F('tareas.txt', 'Repasar comandos de CMD\nPracticar PowerShell el lunes\nEntregar el informe el viernes\nCopia de seguridad el viernes\n'),
          F('informe.docx', '', 18432),
        ]),
        D('Descargas', [F('instalador.exe', '', 2457600), F('foto.jpg', '', 348160)]),
        D('Escritorio', [F('leeme.txt', 'Bienvenido al simulador.\nNada de lo que hagas aquí toca tu equipo real.\n')]),
        D('Imágenes', [F('vacaciones.png', '', 1048576)]),
        D('Música'),
      ]),
      D('Public'),
    ]),
    D('Windows', [D('System32', [F('cmd.exe', '', 289792), F('notepad.exe', '', 360448), D('drivers')]), D('Temp')]),
  ]);
}

const pstr = parts => 'C:\\' + parts.join('\\');
const kids = dir => Object.values(dir.k).sort((a, b) => a.n.localeCompare(b.n, 'es', { sensitivity: 'base' }));
const size = n => (n.d ? 0 : n.b != null ? n.b : new TextEncoder().encode(n.x).length);
const touch = n => { n.m = Date.now(); };
const addChild = (dir, node) => { dir.k[lc(node.n)] = node; touch(dir); };
const delChild = (dir, name) => { delete dir.k[lc(name)]; touch(dir); };
const clone = n => JSON.parse(JSON.stringify(n));
const textLines = x => (x ? x.replace(/\n$/, '').split('\n') : []);
const hasWild = VFS.tieneComodin;
const wildRe = p => VFS.regexComodin(p, true);
const startsWith = (a, b) => b.length <= a.length && b.every((s, i) => lc(s) === lc(a[i]));

const walk = (fs, parts) => VFS.buscar(fs, parts, VFS.claveWin);
const canon = (fs, parts) => VFS.canonico(fs, parts, VFS.claveWin);
// Devuelve la ruta como lista de tramos (sin la unidad) o null si la unidad no existe.
const resolve = (cwd, p) => VFS.resolverWin(cwd, p);
// Rutas que existen (admite comodines en el último tramo).
function glob(fs, cwd, p) {
  const parts = resolve(cwd, p);
  if (!parts) return null;
  const last = parts[parts.length - 1];
  if (last && hasWild(last)) {
    const par = walk(fs, parts.slice(0, -1));
    if (!par || !par.d) return [];
    const base = canon(fs, parts.slice(0, -1)), re = wildRe(last);
    return kids(par).filter(k => re.test(k.n)).map(k => ({ parts: [...base, k.n], node: k }));
  }
  const n = walk(fs, parts);
  return n ? [{ parts: canon(fs, parts), node: n }] : [];
}
function mkdirp(fs, parts) {
  let n = fs;
  for (const p of parts) {
    let c = n.k[lc(p)];
    if (!c) { c = D(p); addChild(n, c); }
    if (!c.d) return null;
    n = c;
  }
  return n;
}
function writeFile(fs, parts, text, append) {
  const par = walk(fs, parts.slice(0, -1));
  if (!par || !par.d || !parts.length) return 'nopath';
  const ex = par.k[lc(parts[parts.length - 1])];
  if (ex && ex.d) return 'isdir';
  if (ex && ex.ro) return 'ro';
  if (ex) { if (ex.b != null) { delete ex.b; ex.x = ''; } ex.x = append ? ex.x + text : text; touch(ex); touch(par); }
  else addChild(par, F(parts[parts.length - 1], text));
  return null;
}

const fdate = t => { const d = new Date(t); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
const ftime = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const thou = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const longDate = d => d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' ' + d.toLocaleTimeString('es-ES');

// ---------- análisis de líneas ----------
function tokenize(s, ps) {
  const out = []; let cur = '', q = null, has = false, qt = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === q) q = null; else cur += ch; continue; }
    if (ps && ch === '{' && !cur && !has) {
      let depth = 0, j = i;
      for (; j < s.length; j++) { if (s[j] === '{') depth++; else if (s[j] === '}' && --depth === 0) break; }
      out.push({ v: s.slice(i, j + 1), q: '{' }); i = j; continue;
    }
    if (ch === '"' || (ps && ch === "'")) { q = ch; has = true; qt = qt || ch; continue; }
    if (/\s/.test(ch)) { if (cur || has) { out.push({ v: cur, q: qt }); cur = ''; has = false; qt = null; } continue; }
    cur += ch;
  }
  if (cur || has) out.push({ v: cur, q: qt });
  return out;
}
// Parte s por separadores que no estén entre comillas, llaves o paréntesis.
function redirect(s, ps) {
  const p = splitTop(s, ['>>', '>'], ps);
  if (p.length < 2) return { cmd: s };
  let cmd = p[0].s, errOnly = false;
  if (/\s2$/.test(cmd)) { errOnly = true; cmd = cmd.slice(0, -1); }
  const target = (tokenize(p[1].s, ps)[0] || {}).v || '';
  return errOnly ? { cmd, errNull: true } : { cmd: cmd.trimEnd(), file: target, append: p[0].sep === '>>' };
}
const safeArith = s => {
  s = s.replace(/(\d+(?:\.\d+)?)\s*(kb|mb|gb)\b/gi, (m, n, u) => String(n * 1024 ** ({ kb: 1, mb: 2, gb: 3 })[lc(u)]));
  if (!/^[\d\s+\-*/%().]+$/.test(s) || !/\d/.test(s)) return undefined;
  try { return Function('"use strict";return (' + s + ')')(); } catch (e) { return undefined; }
};

// ---------- datos simulados ----------
// Procesos del disco (st.procs si se han detenido algunos; si no, la lista de sim/procesos.js).
const procRows = st => PROC.filasWindows(st && st.procs).map(({ nombre: n, id }) => ({ T: 'row', cols: ['Handles', 'NPM(K)', 'PM(K)', 'WS(K)', 'CPU(s)', 'Id', 'SI', 'ProcessName'],
  Handles: (id * 7) % 1900 + 120, 'NPM(K)': (id % 40) + 6, 'PM(K)': (id * 13) % 90000 + 2100, 'WS(K)': (id * 17) % 160000 + 4800,
  'CPU(s)': id ? ((id * 3) % 900) / 10 + 0.03 : 0, Id: id, SI: id < 700 ? 0 : 1, ProcessName: n, Name: n }));
const SERVICES = [['Running', 'AudioSrv', 'Audio de Windows'], ['Running', 'BITS', 'Servicio de transferencia inteligente en segundo plano'], ['Running', 'Dhcp', 'Cliente DHCP'], ['Running', 'Dnscache', 'Cliente DNS'], ['Stopped', 'Fax', 'Fax'], ['Running', 'Spooler', 'Cola de impresión'], ['Running', 'Themes', 'Temas'], ['Stopped', 'W32Time', 'Hora de Windows'], ['Stopped', 'WinRM', 'Administración remota de Windows'], ['Running', 'WSearch', 'Windows Search'], ['Running', 'wuauserv', 'Windows Update']];
// Estado de los servicios y de las cuentas del disco: valores de fábrica más lo guardado, saneado (un disco importado puede traer cualquier cosa).
function svcDe(st) {
  const g = st.servicios && typeof st.servicios === 'object' ? st.servicios : {}, out = {};
  for (const [estado, n] of SERVICES) out[n] = { estado: g[n] && ['Running', 'Stopped'].includes(g[n].estado) ? g[n].estado : estado };
  return (st.servicios = out);
}
const USUARIOS = [['Administrador', false, 'Cuenta integrada para la administración del equipo'], ['Alumno', true, 'Cuenta de prácticas'], ['Ana', true, 'Compañera de soporte técnico'], ['Invitado', false, 'Cuenta integrada para el acceso como invitado']];
function usrDe(st) {
  const g = st.usuarios && typeof st.usuarios === 'object' ? st.usuarios : {}, out = {};
  for (const [n, activa] of USUARIOS) out[n] = { activa: g[n] && typeof g[n].activa === 'boolean' ? g[n].activa : activa };
  return (st.usuarios = out);
}
// Servicio por nombre corto o nombre visible, sin distinguir mayúsculas: fila de SERVICES o undefined.
const buscaSvc = n => SERVICES.find(([, k, d]) => lc(k) === lc(n) || lc(d) === lc(n));
const buscaUsr = n => USUARIOS.find(([k]) => lc(k) === lc(n));
const svcRows = st => { const e = svcDe(st); return SERVICES.map(([, Name, DisplayName]) => ({ T: 'row', cols: ['Status', 'Name', 'DisplayName'], Status: e[Name].estado, Name, DisplayName })); };
const fakeIp = h => TOPO.ipFalsa(h);
const hostOk = h => /^\d+\.\d+\.\d+\.\d+$/.test(h) || lc(h) === 'localhost' || lc(h) === lc(HOST) || /^[\w-]+(\.[\w-]+)+$/.test(h);
const PAL = '0c0c0c 0037da 13a10e 3a96dd c50f1f 881798 c19c00 cccccc 767676 3b78ff 16c60c 61d6d6 e74856 b4009e f9f1a5 f2f2f2'.split(' ');
const PS_COLORS = { black: 0, darkblue: 1, darkgreen: 2, darkcyan: 3, darkred: 4, darkmagenta: 5, darkyellow: 6, gray: 7, darkgray: 8, blue: 9, green: 10, cyan: 11, red: 12, magenta: 13, yellow: 14, white: 15 };

function defaultEnv() {
  return { USERNAME: USER, COMPUTERNAME: HOST, USERPROFILE: pstr(HOME), HOMEDRIVE: 'C:', HOMEPATH: '\\Users\\' + USER,
    OS: 'Windows_NT', PATH: 'C:\\Windows\\system32;C:\\Windows', TEMP: pstr([...HOME, 'AppData', 'Local', 'Temp']), windir: 'C:\\Windows', PROMPT: '$P$G' };
}
const envKey = (env, k) => Object.keys(env).find(x => lc(x) === lc(k));
const getEnv = (env, k) => { const key = envKey(env, k); return key ? env[key] : undefined; };
const setEnv = (env, k, v) => { const key = envKey(env, k) || k; if (v === '' || v == null) delete env[key]; else env[key] = v; };

// =====================================================================
// CMD
// =====================================================================
const CMD_HELP = {
  cd: ['Muestra el nombre del directorio actual o cambia a otro.', 'CD [unidad:][ruta]\nCD ..   sube un nivel\nCD \\    va a la raíz del disco'],
  cls: ['Borra la pantalla.', 'CLS'],
  color: ['Cambia los colores de la consola.', 'COLOR [fondo][texto]   p. ej. COLOR 0A = texto verde sobre negro\n0 Negro  1 Azul  2 Verde  3 Aguamarina  4 Rojo  5 Púrpura  6 Amarillo  7 Blanco\n8 Gris   9 Azul claro  A Verde claro  B Aguamarina claro  C Rojo claro\nD Púrpura claro  E Amarillo claro  F Blanco brillante\nCOLOR sin nada vuelve a los colores originales.'],
  copy: ['Copia uno o más archivos en otra ubicación.', 'COPY origen [destino]'],
  date: ['Muestra la fecha.', 'DATE [/T]'],
  del: ['Elimina uno o más archivos.', 'DEL [/Q] archivos\n  /Q  No pide confirmación al borrar con comodines'],
  dir: ['Muestra los archivos y subdirectorios de un directorio.', 'DIR [ruta][nombre] [/B]\n  /B  Formato simple: solo nombres\nAdmite comodines: DIR *.txt'],
  if: ['Ejecuta un comando solo si se cumple una condición.', 'IF [NOT] EXIST ruta comando             si existe (o no) un archivo o carpeta\nIF [/I] texto1==texto2 comando         si dos textos son iguales (/I: sin distinguir mayúsculas)\nIF n1 GTR n2 comando                   compara números: EQU NEQ LSS LEQ GTR GEQ\nIF condición (comando) ELSE (comando)  con alternativa (los paréntesis son obligatorios)\nEjemplo: IF EXIST notas.txt (TYPE notas.txt) ELSE (ECHO No hay notas)'],
  for: ['Repite un comando para cada elemento de un conjunto.', 'FOR %i IN (a b c) DO comando          para cada palabra\nFOR %f IN (*.txt) DO comando         para cada archivo\nFOR /D %d IN (*) DO comando          para cada carpeta\nFOR /L %n IN (inicio,paso,fin) DO comando   para contar\nVarios comandos: DO (comando1 & comando2)\nAnteponer @ al comando evita que se muestre cada vuelta.\nEjemplo: FOR /L %n IN (1,1,3) DO MD Tema%n'],
  doskey: ['Muestra el historial de comandos.', 'DOSKEY /HISTORY'],
  echo: ['Muestra un mensaje. Con > lo guarda en un archivo; con >> lo añade al final.', 'ECHO [mensaje]\nECHO texto > archivo.txt\nECHO texto >> archivo.txt\nECHO.   muestra una línea en blanco'],
  exit: ['Sale del intérprete de comandos.', 'EXIT'],
  find: ['Busca una cadena de texto en archivos o en la salida de otro comando.', 'FIND [/V] [/C] [/N] [/I] "cadena" [archivo...]\n  /V  Líneas que NO contienen la cadena\n  /C  Solo cuenta las líneas\n  /N  Muestra el número de línea\n  /I  No distingue mayúsculas\nEjemplo: TYPE notas.txt | FIND "hola"'],
  help: ['Muestra ayuda de los comandos.', 'HELP [comando]   o   comando /?'],
  hostname: ['Muestra el nombre del equipo.', 'HOSTNAME'],
  ipconfig: ['Muestra la configuración de red (simulada).', 'IPCONFIG [/ALL | /FLUSHDNS]\n  /ALL       Muestra toda la información\n  /FLUSHDNS  Vacía la caché de resolución de DNS'],
  md: ['Crea un directorio, y los intermedios que falten.', 'MD ruta   (también MKDIR)'],
  more: ['Muestra la salida pantalla a pantalla.', 'comando | MORE'],
  move: ['Mueve archivos y carpetas.', 'MOVE origen destino'],
  ping: ['Comprueba la conexión con otro equipo (respuestas simuladas, sin red real). Con -t se repite hasta Ctrl+C.', 'PING [-n número | -t] destino'],
  tracert: ['Muestra por qué equipos pasa la conexión hasta el destino (simulado).', 'TRACERT destino'],
  nslookup: ['Pregunta al DNS la IP de un nombre (simulado).', 'NSLOOKUP nombre'],
  netstat: ['Muestra las conexiones de red activas (simulado).', 'NETSTAT [-a]'],
  net: ['Inicia o detiene servicios y gestiona cuentas de usuario.', 'NET START [servicio]\nNET STOP servicio\nNET USER [usuario [/ACTIVE:YES|NO]]\n  /ACTIVE:YES  Activa la cuenta\n  /ACTIVE:NO   Desactiva la cuenta'],
  sc: ['Consulta, inicia o detiene servicios de Windows.', 'SC QUERY [servicio]\nSC START servicio\nSC STOP servicio'],
  attrib: ['Muestra o cambia los atributos de un archivo: R (solo lectura) y H (oculto).', 'ATTRIB [+r|-r] [+h|-h] ruta'],
  powershell: ['Abre PowerShell dentro de esta ventana. Escribe EXIT para volver.', 'POWERSHELL'],
  rd: ['Elimina un directorio.', 'RD [/S] [/Q] ruta   (también RMDIR)\n  /S  Elimina también todo su contenido\n  /Q  No pide confirmación con /S'],
  ren: ['Cambia el nombre de un archivo o carpeta.', 'REN ruta\\nombre nombre_nuevo   (también RENAME)'],
  set: ['Muestra, crea o quita variables de entorno.', 'SET                 lista las variables\nSET NOMBRE=valor    crea o cambia una\nSET NOMBRE=         la quita\nSET /A 2+3*4        calcula\nUsa %NOMBRE% para leerla: ECHO %USERNAME%'],
  sort: ['Ordena líneas de texto.', 'SORT [archivo]   o   comando | SORT'],
  systeminfo: ['Muestra la configuración del equipo (simulada).', 'SYSTEMINFO'],
  tasklist: ['Muestra los procesos en ejecución.', 'TASKLIST'],
  time: ['Muestra la hora.', 'TIME [/T]'],
  title: ['Cambia el título de la ventana.', 'TITLE texto'],
  tree: ['Muestra la estructura de carpetas como un árbol.', 'TREE [ruta] [/F]\n  /F  Muestra también los archivos'],
  type: ['Muestra el contenido de un archivo de texto.', 'TYPE archivo'],
  ver: ['Muestra la versión.', 'VER'],
  findstr: ['Busca texto en archivos o en la salida de otro comando.', 'FINDSTR [/I] [/N] [/V] [/R] [/C:"frase"] "palabras" [archivo ...]\n  /I          sin distinguir mayúsculas\n  /N          muestra el número de línea\n  /V          muestra las líneas que NO coinciden\n  /R          usa expresión regular\n  /C:"frase"  busca la frase exacta\nSin /C, cada palabra separada por espacios es una alternativa.'],
  fc: ['Compara dos archivos y muestra las líneas que cambian.', 'FC archivo1 archivo2\nCódigo de salida 1 si hay diferencias.'],
  taskkill: ['Termina procesos por nombre de imagen o por PID.', 'TASKKILL [/F] /IM nombre.exe | /PID número\n  /F   fuerza el cierre (en el simulador el proceso se termina igual)'],
  icacls: ['Muestra los permisos (ACL) de un archivo o carpeta. En el simulador solo se pueden leer.', 'ICACLS ruta'],
  certutil: ['Calcula el hash de un archivo. En el simulador solo está -hashfile con SHA256.', 'CERTUTIL -hashfile archivo [SHA256]'],
  xcopy: ['Copia archivos y carpetas.', 'XCOPY origen [destino] [/E] [/S]\n  /E  copia también las subcarpetas\n  /S  igual que /E (en el simulador no se distinguen las vacías)'],
  robocopy: ['Copia carpetas (versión simplificada).', 'ROBOCOPY origen destino [/E] [/L]\n  /E  incluye las subcarpetas\n  /L  solo lista lo que copiaría\n/MIR y /PURGE borran archivos del destino y no están en el simulador.'],
  wmic: ['Consulta datos del sistema con alias (simulado).', 'WMIC ALIAS get CAMPO1,CAMPO2\nAlias disponibles: os, computersystem, logicaldisk, process'],
  curl: ['Pide una página web y muestra la respuesta (red simulada).', 'CURL [-I] [-i] [-s] [-o archivo] URL'],
  whoami: ['Muestra el usuario actual.', 'WHOAMI'],
};
const CMD_ALIAS = { chdir: 'cd', mkdir: 'md', rmdir: 'rd', erase: 'del', rename: 'ren' };
const SYNTAX = 'La sintaxis del comando no es correcta.';
const NOFILE = 'El sistema no puede encontrar el archivo especificado.';
const NOPATH = 'El sistema no puede encontrar la ruta especificada.';
const BUSY = 'El proceso no tiene acceso al archivo porque está siendo utilizado por otro proceso.';

const switches = a => new Set(a.filter(x => x[0] === '/').flatMap(x => x.split('/').filter(Boolean).map(lc)));
const plain = a => a.filter(x => x[0] !== '/');
const parent = (fs, parts) => walk(fs, parts.slice(0, -1));
const inCwd = (ctx, parts) => startsWith(ctx.fr.cwd, parts);

function ipconfig(ctx, all) {
  const o = ctx.o;
  o('\nConfiguración IP de Windows\n');
  if (all) o(`   Nombre de host. . . . . . . . . : ${HOST}\n   Tipo de nodo. . . . . . . . . . : híbrido\n   Enrutamiento IP habilitado. . . : no\n`);
  o('Adaptador de Ethernet Ethernet:\n');
  if (!redDe(ctx.st).interfaz) return o('   Estado de los medios. . . . . . . . . . . : medios desconectados');
  o('   Sufijo DNS específico para la conexión. . :');
  if (all) o('   Descripción . . . . . . . . . . . . . . . : Adaptador de red simulado\n   Dirección física. . . . . . . . . . . . . : 00-15-5D-4A-21-7C\n   DHCP habilitado . . . . . . . . . . . . . : sí');
  o('   Vínculo: dirección IPv6 local. . . : fe80::1c2b:3a4d:5e6f:7a8b%12\n   Dirección IPv4. . . . . . . . . . . . . . : 192.168.1.35\n   Máscara de subred . . . . . . . . . . . . : 255.255.255.0\n   Puerta de enlace predeterminada . . . . . : 192.168.1.1');
  if (all) o('   Servidor DHCP . . . . . . . . . . . . . . : 192.168.1.1\n   Servidores DNS. . . . . . . . . . . . . . : 192.168.1.1\n                                               8.8.8.8');
}

const C = {};
C.cls = ctx => { ctx.out.length = 0; ctx.clear = true; };
C.echo = (ctx, a, rest) => {
  if (/^[.:]/.test(rest)) return ctx.o(rest.slice(1));
  const t = rest.replace(/^\s/, '');
  if (!t.trim()) return ctx.o('ECHO está activado.');
  if (/^\s*(on|off)\s*$/i.test(t)) return;
  ctx.o(t);
};
C.cd = (ctx, a) => {
  const p = plain(a.filter(x => lc(x) !== '/d')).join(' ');
  if (!p || /^c:$/i.test(p)) return ctx.o(pstr(ctx.fr.cwd));
  const parts = resolve(ctx.fr.cwd, p);
  if (!parts) return ctx.e('El sistema no puede encontrar la unidad especificada.');
  const n = walk(ctx.fs, parts);
  if (!n) return ctx.e(NOPATH);
  if (!n.d) return ctx.e('El nombre del directorio no es válido.');
  ctx.fr.cwd = canon(ctx.fs, parts);
};
C.dir = (ctx, a) => {
  const { fs, o } = ctx, sw = switches(a), bare = sw.has('b'), rec = sw.has('s');
  const p = plain(a).join(' ') || '.';
  const parts = resolve(ctx.fr.cwd, p);
  if (!parts) return ctx.e('El sistema no puede encontrar la unidad especificada.');
  const node = walk(fs, parts), all = !!(node && node.d);
  let base, match = () => true;
  if (all) base = canon(fs, parts);
  else {
    const par = parent(fs, parts);
    if (!par || !par.d) return ctx.e(NOPATH);
    const last = parts[parts.length - 1], re = hasWild(last) ? wildRe(last) : null;
    match = k => (re ? re.test(k.n) : lc(k.n) === lc(last));
    base = canon(fs, parts.slice(0, -1));
  }
  // Una sección por carpeta; con /s también cada subcarpeta.
  const secs = [];
  const visit = dp => {
    const n = walk(fs, dp), ks = kids(n), hit = ks.filter(match);
    if (hit.length || (all && dp === base)) secs.push([dp, n, hit]);
    if (rec) ks.filter(k => k.d).forEach(k => visit([...dp, k.n]));
  };
  visit(base);
  const head = () => { o(' El volumen de la unidad C no tiene etiqueta.'); o(' El número de serie del volumen es: ' + SERIAL); o(''); };
  if (!secs.length) { if (!bare) { head(); o(' Directorio de ' + pstr(base)); o(''); } return ctx.e('No se encuentra el archivo'); }
  if (bare) return secs.forEach(([dp, , hit]) => hit.forEach(k => o(rec ? pstr([...dp, k.n]) : k.n)));
  head();
  let tf = 0, tb = 0, td = 0;
  for (const [dp, n, hit] of secs) {
    o(' Directorio de ' + pstr(dp)); o('');
    const rows = all && dp.length ? [{ n: '.', d: 1, m: n.m }, { n: '..', d: 1, m: n.m }, ...hit] : hit;
    for (const k of rows) o(`${fdate(k.m)}  ${ftime(k.m)}${k.d ? '    <DIR>          ' : thou(size(k)).padStart(18) + ' '}${k.n}`);
    const files = hit.filter(k => !k.d), bytes = files.reduce((t, k) => t + size(k), 0);
    tf += files.length; tb += bytes; td += rows.length - files.length;
    o(`${String(files.length).padStart(16)} archivos ${thou(bytes).padStart(14)} bytes`);
    if (rec) o('');
  }
  if (rec) { o('     Total de archivos listados:'); o(`${String(tf).padStart(16)} archivos ${thou(tb).padStart(14)} bytes`); }
  o(`${String(td).padStart(16)} dirs ${thou(FREE).padStart(18)} bytes libres`);
};
C.md = (ctx, a) => {
  if (!a.length) return ctx.e(SYNTAX);
  for (const p of a) {
    const parts = resolve(ctx.fr.cwd, p);
    if (!parts) { ctx.e('El sistema no puede encontrar la unidad especificada.'); continue; }
    if (walk(ctx.fs, parts)) { ctx.e(`Ya existe el subdirectorio o el archivo ${p}.`); continue; }
    if (!mkdirp(ctx.fs, parts)) ctx.e(NOPATH);
  }
};
C.rd = (ctx, a) => {
  const sw = switches(a), ps = plain(a);
  if (!ps.length) return ctx.e(SYNTAX);
  for (const p of ps) {
    const parts = resolve(ctx.fr.cwd, p), n = parts && walk(ctx.fs, parts);
    if (!n) { ctx.e(NOFILE); continue; }
    if (!n.d) { ctx.e('El nombre del directorio no es válido.'); continue; }
    if (!parts.length || inCwd(ctx, parts)) { ctx.e(BUSY); continue; }
    const kill = () => delChild(parent(ctx.fs, parts), n.n);
    if (Object.keys(n.k).length && !sw.has('s')) { ctx.e('El directorio no está vacío.'); continue; }
    if (sw.has('s') && !sw.has('q')) { ctx.confirm(`${p}, ¿Está seguro (S/N)? `, kill); return; }
    kill();
  }
};
C.del = (ctx, a) => {
  const sw = switches(a), ps = plain(a);
  if (!ps.length) return ctx.e(SYNTAX);
  for (const p of ps) {
    const parts = resolve(ctx.fr.cwd, p);
    if (!parts) { ctx.e('El sistema no puede encontrar la unidad especificada.'); continue; }
    const n = walk(ctx.fs, parts);
    let targets, ask = null;
    if (n && n.d) { targets = kids(n).filter(k => !k.d).map(k => ({ par: n, node: k })); ask = pstr(canon(ctx.fs, parts)) + '\\*'; }
    else {
      targets = (glob(ctx.fs, ctx.fr.cwd, p) || []).filter(m => !m.node.d).map(m => ({ par: parent(ctx.fs, m.parts), node: m.node }));
      if (/^\*(\.\*)?$/.test(parts[parts.length - 1] || '')) ask = pstr(parts);
      if (!targets.length) { ctx.e(`No se pudo encontrar ${pstr(parts)}`); continue; }
    }
    const kill = () => targets.forEach(t => delChild(t.par, t.node.n));
    if (ask && !sw.has('q')) { ctx.confirm(`${ask}, ¿Está seguro (S/N)? `, kill); return; }
    kill();
  }
};
C.copy = (ctx, a) => {
  const { fs } = ctx, ps = plain(a);
  if (!ps.length) return ctx.e(SYNTAX);
  const src = glob(fs, ctx.fr.cwd, ps[0]) || [];
  let files = src.filter(m => !m.node.d);
  if (src.length === 1 && src[0].node.d) files = kids(src[0].node).filter(k => !k.d).map(k => ({ parts: [...src[0].parts, k.n], node: k }));
  if (!files.length) return ctx.e(NOFILE);
  const dparts = resolve(ctx.fr.cwd, ps[1] || '.');
  if (!dparts) return ctx.e('El sistema no puede encontrar la unidad especificada.');
  const dn = walk(fs, dparts), many = hasWild(ps[0]) || files.length > 1;
  if (dn && dn.d) {
    let count = 0;
    for (const f of files) {
      if (parent(fs, f.parts) === dn) { ctx.e('El archivo no se puede copiar sobre sí mismo.'); continue; }
      if (many) ctx.o(f.node.n);
      addChild(dn, Object.assign(clone(f.node), { m: Date.now() })); count++;
    }
    return ctx.o(`        ${count} archivo(s) copiado(s).`);
  }
  if (!parent(fs, dparts) || !parent(fs, dparts).d) return ctx.e(NOPATH);
  if (files.length === 1 && dn === files[0].node) { ctx.e('El archivo no se puede copiar sobre sí mismo.'); return ctx.o('        0 archivo(s) copiado(s).'); }
  if (many) files.forEach(f => ctx.o(f.node.n));
  const text = files.map(f => (f.node.b != null ? '' : f.node.x)).join('');
  writeFile(fs, dparts, text, false);
  if (files.length === 1 && files[0].node.b != null) { const t = walk(fs, dparts); t.b = files[0].node.b; t.x = ''; }
  ctx.o(`        1 archivo(s) copiado(s).`);
};
C.move = (ctx, a) => {
  const { fs } = ctx, ps = plain(a);
  if (ps.length < 2) return ctx.e(SYNTAX);
  const src = glob(fs, ctx.fr.cwd, ps[0]) || [];
  if (!src.length) return ctx.e(NOFILE);
  const dparts = resolve(ctx.fr.cwd, ps[1]);
  if (!dparts) return ctx.e('El sistema no puede encontrar la unidad especificada.');
  const dn = walk(fs, dparts);
  let count = 0, dirs = false;
  for (const s of src) {
    let target, name;
    if (dn && dn.d) { target = dn; name = s.node.n; }
    else {
      if (src.length > 1) return ctx.e(SYNTAX);
      target = parent(fs, dparts); name = dparts[dparts.length - 1];
      if (!target || !target.d) return ctx.e(NOPATH);
    }
    const tParts = dn && dn.d ? [...dparts, name] : dparts;
    if (s.node.d && (startsWith(tParts, s.parts) || inCwd(ctx, s.parts))) { ctx.e(BUSY); continue; }
    const ex = target.k[lc(name)];
    if (ex && ex !== s.node && (ex.d || s.node.d)) { ctx.e('Acceso denegado.'); continue; }
    delChild(parent(fs, s.parts), s.node.n);
    s.node.n = name; addChild(target, s.node);
    count++; dirs = dirs || !!s.node.d;
  }
  if (count) ctx.o(`        ${count} ${dirs ? 'directorio(s)' : 'archivo(s)'} movido(s).`);
};
C.ren = (ctx, a) => {
  const ps = plain(a);
  if (ps.length !== 2 || /[\\/:]/.test(ps[1])) return ctx.e(SYNTAX);
  const parts = resolve(ctx.fr.cwd, ps[0]), n = parts && walk(ctx.fs, parts);
  if (!n || !parts.length) return ctx.e(NOFILE);
  const par = parent(ctx.fs, parts), ex = par.k[lc(ps[1])];
  if (ex && ex !== n) return ctx.e('Ya existe un archivo con el mismo nombre o no se puede encontrar el archivo.');
  delChild(par, n.n); n.n = ps[1]; addChild(par, n);
};
C.type = (ctx, a) => {
  const ps = plain(a);
  if (!ps.length) return ctx.e(SYNTAX);
  for (const p of ps) {
    const ms = glob(ctx.fs, ctx.fr.cwd, p) || [];
    if (!ms.length) { ctx.e(NOFILE); continue; }
    for (const m of ms) {
      if (m.node.d) { ctx.e('Acceso denegado.'); continue; }
      if (ms.length > 1) ctx.o('\n' + m.node.n + '\n\n');
      if (m.node.b != null) ctx.o('MZ\u0090\u0003\u0004\u00ff\u00ff\u00b8@\u000e\u001f\u00ba\u000e\u00b4\t\u00cd!\u00b8\u0001L\u00cd!');
      else if (m.node.x) ctx.o(m.node.x.replace(/\n$/, ''));
    }
  }
};
C.tree = (ctx, a) => {
  const sw = switches(a), p = plain(a).join(' ') || '.';
  const parts = resolve(ctx.fr.cwd, p), n = parts && walk(ctx.fs, parts);
  if (!n || !n.d) return ctx.e('Ruta no válida - ' + (parts ? pstr(parts).toUpperCase() : p));
  ctx.o('Listado de rutas de carpetas');
  ctx.o('El número de serie del volumen es ' + SERIAL);
  ctx.o(p === '.' ? 'C:.' : pstr(canon(ctx.fs, parts)).toUpperCase());
  let any = false;
  const rec = (node, pre) => {
    const ds = kids(node).filter(k => k.d), fl = kids(node).filter(k => !k.d);
    if (sw.has('f') && fl.length) { fl.forEach(f => ctx.o(pre + (ds.length ? '│   ' : '    ') + f.n)); ctx.o(pre + (ds.length ? '│' : '')); any = true; }
    ds.forEach((d, i) => { const last = i === ds.length - 1; any = true; ctx.o(pre + (last ? '└───' : '├───') + d.n); rec(d, pre + (last ? '    ' : '│   ')); });
  };
  rec(n, '');
  if (!any) ctx.o('No existe ninguna subcarpeta \n');
};
C.set = (ctx, a, rest) => {
  const env = ctx.st.env, t = rest.trim();
  if (!t) return Object.keys(env).sort((x, y) => lc(x).localeCompare(lc(y))).forEach(k => ctx.o(`${k}=${env[k]}`));
  const am = /^\/a\s*(.*)$/i.exec(t);
  if (am) {
    const m = /^(\w+)\s*=\s*(.+)$/.exec(am[1]), expr = m ? m[2] : am[1];
    const v = safeArith(expr.replace(/[A-Za-z_]\w*/g, k => getEnv(env, k) || '0'));
    if (v === undefined || !isFinite(v)) return ctx.e(/\/\s*0\b/.test(expr) ? 'Se intentó dividir por cero.' : 'Falta un operando.');
    const r = Math.trunc(v);
    if (m) setEnv(env, m[1], String(r));
    return ctx.o(String(r));
  }
  const i = t.indexOf('=');
  if (i < 0) {
    const ks = Object.keys(env).filter(k => lc(k).startsWith(lc(t))).sort();
    if (!ks.length) return ctx.e('No está definida la variable de entorno ' + t);
    return ks.forEach(k => ctx.o(`${k}=${env[k]}`));
  }
  if (i === 0) return ctx.e(SYNTAX);
  setEnv(env, t.slice(0, i), t.slice(i + 1));
};
C.ver = ctx => ctx.o('\nSímbolo del sistema simulado [Versión 10.0.22631 · prácticas]');
C.whoami = ctx => ctx.o(lc(HOST) + '\\' + lc(USER));
C.hostname = ctx => ctx.o(HOST);
C.ipconfig = (ctx, a) => {
  if (switches(a).has('flushdns')) { redDe(ctx.st).cacheDns = true; return ctx.o('\nConfiguración IP de Windows\n\nSe vació correctamente la caché de resolución de DNS.'); }
  ipconfig(ctx, switches(a).has('all'));
};
// net start/stop (servicios) y net user (cuentas). Subconjunto del NET real.
C.net = (ctx, a) => {
  const sub = lc(a[0] || ''), resto = a.slice(1).filter(x => x[0] !== '/'), nombre = resto.join(' ');
  if (sub === 'start' || sub === 'stop') {
    const e = svcDe(ctx.st);
    if (!nombre) {
      if (sub === 'stop') return ctx.e('La sintaxis de este comando es:\n\nNET STOP\nservicio');
      return ctx.o(['Se han iniciado estos servicios de Windows:', '', ...SERVICES.filter(([, n]) => e[n].estado === 'Running').map(([, , d]) => '   ' + d), '', 'Se ha completado el comando correctamente.'].join('\n'));
    }
    const s = buscaSvc(nombre);
    if (!s) return ctx.e('El nombre de servicio no es válido.\n\nPuede obtener más ayuda con NET HELPMSG 2185.');
    const [, n, d] = s;
    if (sub === 'start') {
      if (e[n].estado === 'Running') return ctx.e('Ya se ha iniciado el servicio solicitado.\n\nPuede obtener más ayuda con NET HELPMSG 2182.');
      e[n].estado = 'Running';
      return ctx.o(`El servicio de ${d} está iniciándose.\nEl servicio de ${d} se ha iniciado correctamente.`);
    }
    if (e[n].estado === 'Stopped') return ctx.e(`El servicio de ${d} no se ha iniciado.\n\nPuede obtener más ayuda con NET HELPMSG 3521.`);
    e[n].estado = 'Stopped';
    return ctx.o(`El servicio de ${d} está deteniéndose.\nEl servicio de ${d} se detuvo correctamente.`);
  }
  if (sub === 'user') {
    const u = usrDe(ctx.st);
    if (!nombre) return ctx.o(`\nCuentas de usuario de \\\\${HOST}\n\n${'-'.repeat(79)}\n${USUARIOS.map(([n]) => n.padEnd(25)).join('')}\nSe ha completado el comando correctamente.`);
    const r = buscaUsr(nombre);
    if (!r) return ctx.e('No se encuentra el nombre de usuario.\n\nPuede obtener más ayuda con NET HELPMSG 2221.');
    const act = a.map(x => /^\/active:(yes|no|sí|si)$/i.exec(x)).find(Boolean);
    if (act) { u[r[0]].activa = lc(act[1]) !== 'no'; return ctx.o('Se ha completado el comando correctamente.'); }
    const fila = (k, v) => k.padEnd(43) + v;
    return ctx.o([fila('Nombre de usuario', r[0]), fila('Nombre completo', ''), fila('Comentario', r[2]), fila('Cuenta activa', u[r[0]].activa ? 'Sí' : 'No'), fila('La cuenta expira', 'Nunca'), '', 'Se ha completado el comando correctamente.'].join('\n'));
  }
  ctx.e('La sintaxis de este comando es:\n\nNET\n    [ START | STOP | USER ]\n(El simulador incluye net start, net stop y net user.)');
};
// sc query/start/stop: control de servicios con el formato de sc.exe.
C.sc = (ctx, a) => {
  const sub = lc(a[0] || ''), e = svcDe(ctx.st);
  const bloque = ([, n, d], estado) => `\nSERVICE_NAME: ${n}\nDISPLAY_NAME: ${d}\n        TYPE               : 110  WIN32_OWN_PROCESS\n        STATE              : ${estado}`;
  const ESTADO = { Running: '4  RUNNING', Stopped: '1  STOPPED' };
  if (sub === 'query' && !a[1]) return ctx.o(SERVICES.filter(([, n]) => e[n].estado === 'Running').map(s => bloque(s, ESTADO.Running)).join('\n'));
  if (!['query', 'start', 'stop'].includes(sub) || !a[1]) return ctx.e('DESCRIPCIÓN:\n        SC es un programa de línea de comandos para comunicarse con los servicios.\nUSO:\n        sc query [servicio] | sc start servicio | sc stop servicio');
  const s = SERVICES.find(([, k]) => lc(k) === lc(a[1]));
  if (!s) return ctx.e(`[SC] OpenService ERROR 1060:\n\nEl servicio especificado no existe como servicio instalado.`);
  const n = s[1];
  if (sub === 'query') return ctx.o(bloque(s, ESTADO[e[n].estado]));
  if (sub === 'start') {
    if (e[n].estado === 'Running') return ctx.e('[SC] StartService ERROR 1056:\n\nYa hay una instancia del servicio en ejecución.');
    e[n].estado = 'Running'; return ctx.o(bloque(s, '2  START_PENDING'));
  }
  if (e[n].estado === 'Stopped') return ctx.e('[SC] ControlService ERROR 1062:\n\nNo se ha iniciado el servicio.');
  e[n].estado = 'Stopped'; return ctx.o(bloque(s, '3  STOP_PENDING'));
};
// Red simulada del disco (se crea la primera vez que se usa).
function redDe(st) { if (!st.red) st.red = TOPO.estadoInicial(); return st.red; }
// Línea de estadísticas de un ping (igual para ping -n y para ping -t al pulsar Ctrl+C).
function estadisticasPing(ip, resps) {
  const n = resps.length, ok = resps.filter(x => x.ok), perdidos = n - ok.length;
  let t = `\nEstadísticas de ping para ${ip}:\n    Paquetes: enviados = ${n}, recibidos = ${ok.length}, perdidos = ${perdidos}\n    (${n ? Math.round(100 * perdidos / n) : 0}% perdidos)`;
  if (ok.length) { const ts = ok.map(x => x.ms); t += `,\nTiempos aproximados de ida y vuelta en milisegundos:\n    Mínimo = ${Math.min(...ts)}ms, Máximo = ${Math.max(...ts)}ms, Media = ${Math.round(ts.reduce((x, y) => x + y) / ok.length)}ms`; }
  return t;
}
C.ping = (ctx, a) => {
  let count = 4, continuo = false; const ps = [];
  for (let i = 0; i < a.length; i++) {
    if (/^[-/]t$/i.test(a[i])) continuo = true;
    else if (/^[-/]n$/i.test(a[i])) count = Math.min(10, Math.max(1, parseInt(a[++i], 10) || 4));
    else if (a[i][0] !== '-' && a[i][0] !== '/') ps.push(a[i]);
  }
  const h = ps[0];
  if (!h) return ctx.e('Uso: ping [-n número] destino');
  const red = redDe(ctx.st);
  const r = TOPO.resolver(h, red);
  if (!r.ok) return ctx.e(r.motivo === 'dns' ? 'Error general de ping.' : `La solicitud de ping no pudo encontrar el host ${h}. Compruebe el nombre y vuelva a intentarlo.`);
  const ip = r.ip;
  const linea = x => x.ok ? `Respuesta desde ${ip}: bytes=32 tiempo${x.ms < 1 ? '<1' : '=' + x.ms}ms TTL=${x.ttl}` : 'Tiempo de espera agotado para esta solicitud.';
  ctx.o(`\nHaciendo ping a ${h === ip ? ip : `${h} [${ip}]`} con 32 bytes de datos:`);
  if (!continuo) {
    const resps = TOPO.ping(h, red, count).respuestas;
    resps.forEach(x => ctx.o(linea(x)));
    return ctx.o(estadisticasPing(ip, resps));
  }
  // -t: un ping por segundo hasta Ctrl+C; al cancelar se muestran las estadísticas acumuladas.
  const resps = [];
  ctx.job = new RT.Trabajo({
    intervaloMs: 1000,
    paso: i => { const x = TOPO.respuesta(ip, red, i); resps.push(x); return { lineas: [linea(x)], fin: false }; },
    cierre: () => estadisticasPing(ip, resps).split('\n'),
  });
};
C.tasklist = ctx => {
  ctx.o('\nNombre de imagen               PID Nombre de sesión Núm. de ses Uso de memor\n========================= ======== ================ =========== ============');
  for (const r of procRows(ctx.st)) ctx.o(`${(r.ProcessName === 'Idle' ? 'System Idle Process' : r.ProcessName === 'System' ? 'System' : r.ProcessName + '.exe').padEnd(25)} ${String(r.Id).padStart(8)} ${(r.SI ? 'Console' : 'Services').padEnd(16)} ${String(r.SI).padStart(11)} ${(thou(r['WS(K)']) + ' KB').padStart(12)}`);
};
C.tracert = (ctx, a) => {
  const h = plain(a).filter(x => !/^\d+$/.test(x))[0];
  if (!h) return ctx.e('Uso: tracert [-d] [-h saltos máximos] [-w tiempo de espera] nombre_de_destino');
  const t = TOPO.traza(h, redDe(ctx.st));
  if (t.error) return ctx.e('No se pudo resolver el nombre de sistema de destino.');
  ctx.o(`\nTraza a la ruta a ${h} [${t.ip}]\nsobre un máximo de 30 saltos:\n`);
  for (const s of t.saltos) {
    const n = String(s.n).padStart(3);
    if (!s.ok) { ctx.o(`${n}     *        *        *     Tiempo de espera agotado para esta solicitud.`); continue; }
    const ms = `${s.ms} ms`.padStart(8);
    ctx.o(`${n}  ${ms}${ms}${ms}  ${s.nombre === s.ip ? s.ip : `${s.nombre} [${s.ip}]`}`);
  }
  ctx.o('\nTraza completa.');
};
C.nslookup = (ctx, a) => {
  const h = plain(a)[0];
  const red = redDe(ctx.st);
  ctx.o(`\nServidor:  ${TOPO.DNS.nombre}\nAddress:  ${TOPO.DNS.ip}`);
  if (!h) return;
  if (!red.dns) return ctx.o(`\n*** ${TOPO.DNS.nombre} no responde: Tiempo de espera agotado`);
  const c = TOPO.consulta(h, { ...red, cacheDns: true }); // nslookup pregunta al servidor: no usa la caché local
  if (!c.ok) return ctx.o(`\n*** ${TOPO.DNS.nombre} no puede encontrar ${h}: No existe el dominio`);
  ctx.o(`\nNombre:    ${c.nombre}\nAddress:  ${c.ip}`);
};
C.netstat = (ctx, a) => {
  const sw = switches(a);
  ctx.o('\nConexiones activas\n\n  Proto  Dirección local          Dirección remota        Estado');
  if (sw.has('a')) for (const p of [135, 445]) ctx.o(`  TCP    0.0.0.0:${String(p).padEnd(18)}0.0.0.0:0              LISTENING`);
  for (const c of TOPO.conexiones(redDe(ctx.st))) ctx.o(`  TCP    ${c.local.padEnd(24)}${c.remota.padEnd(24)}${c.estado}`);
};
// attrib: muestra o cambia los atributos de solo lectura (+r / -r) y ocultos (+h / -h).
C.attrib = (ctx, a) => {
  const cambios = a.filter(x => /^[+-][rh]$/i.test(x));
  const rutas = a.filter(x => !/^[+-][rh]$/i.test(x) && x[0] !== '/');
  if (!rutas.length) return ctx.e(SYNTAX);
  for (const p of rutas) {
    const parts = resolve(ctx.fr.cwd, p);
    const n = parts && walk(ctx.fs, parts);
    if (!n) { ctx.e('El sistema no puede encontrar el archivo especificado.'); continue; }
    for (const c of cambios) {
      const on = c[0] === '+', k = lc(c[1]) === 'r' ? 'ro' : 'hid';
      if (on) n[k] = true; else delete n[k];
    }
    const marca = `${n.d ? 'D' : 'A'}  ${n.ro ? 'R' : ' '}${n.hid ? 'H' : ' '}`;
    ctx.o(`    ${marca}  ${pstr(canon(ctx.fs, parts))}`);
  }
};
C.systeminfo = ctx => ctx.o(`\nNombre de host:                            ${HOST}\nNombre del sistema operativo:              Windows 11 Pro (simulado)\nVersión del sistema operativo:             10.0.22631 N/D Compilación 22631\nPropiedad de:                              ${USER}\nTipo de sistema:                           x64-based PC\nMemoria física total:                      16.231 MB\nMemoria física disponible:                 9.874 MB\nDominio:                                   WORKGROUP\nTarjeta(s) de red:                         1 Tarjeta(s) de red instaladas.\n                                           [01]: Adaptador de red simulado\n                                                 Dirección IP: 192.168.1.35`);
C.date = (ctx, a) => {
  if (switches(a).has('t')) return ctx.o(fdate(Date.now()));
  ctx.o('La fecha actual es: ' + fdate(Date.now()));
  ctx.fr.pending = { prompt: 'Escriba la nueva fecha: (dd-mm-aa) ', any: true, yes: c2 => c2.e('Se requiere un privilegio que el cliente no posee.') };
};
C.time = (ctx, a) => {
  const d = new Date(), t = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())},${pad(Math.floor(d.getMilliseconds() / 10))}`;
  if (switches(a).has('t')) return ctx.o(ftime(d));
  ctx.o('La hora actual es: ' + t);
  ctx.fr.pending = { prompt: 'Escriba la nueva hora: ', any: true, yes: c2 => c2.e('Se requiere un privilegio que el cliente no posee.') };
};
C.color = (ctx, a) => {
  const v = lc(a[0] || '');
  if (!v) { ctx.color = null; return; }
  if (!/^[0-9a-f]{1,2}$/.test(v)) return C.help(ctx, ['color']);
  const bg = v.length === 2 ? v[0] : '0', fg = v[v.length - 1];
  if (bg === fg) { ctx.err = true; return; }
  ctx.color = { bg: '#' + PAL[parseInt(bg, 16)], fg: '#' + PAL[parseInt(fg, 16)] };
};
C.title = (ctx, a, rest) => { ctx.title = rest.trim() || null; };
C.help = (ctx, a) => {
  const k = a[0] && (CMD_ALIAS[lc(a[0])] || lc(a[0]));
  if (k) {
    const h = CMD_HELP[k];
    if (!h) return ctx.o('Este comando no es compatible con la utilidad de ayuda. Pruebe "' + a[0] + ' /?".');
    return ctx.o(h[0] + '\n\n' + h[1]);
  }
  ctx.o('Para obtener más información acerca de un comando específico, escriba HELP seguido\ndel nombre de comando (o el comando seguido de /?).\n');
  for (const [n, [d]] of Object.entries(CMD_HELP)) ctx.o(n.toUpperCase().padEnd(12) + d);
  ctx.o('\nEste es un simulador: los archivos viven en un disco C: virtual guardado en tu navegador.');
};
C.doskey = (ctx, a) => { if (switches(a).has('history')) ctx.se.hist.forEach(h => ctx.o(h)); };
C.exit = ctx => { ctx.exit = true; };
C.powershell = ctx => { ctx.push = newFrame('ps', ctx.fr.cwd); ctx.o(BANNER.ps); };
C.cmd = ctx => { ctx.push = newFrame('cmd', ctx.fr.cwd); ctx.o(BANNER.cmd); };
C.find = (ctx, a, rest, input) => {
  const sw = switches(a), ps = plain(a), pat = ps[0];
  if (pat == null) return ctx.e('FIND: formato de parámetro incorrecto');
  const hit = l => (sw.has('i') ? lc(l).includes(lc(pat)) : l.includes(pat)) !== sw.has('v');
  const show = lines => {
    const m = lines.map((l, i) => [l, i + 1]).filter(([l]) => hit(l));
    if (sw.has('c')) return m.length;
    m.forEach(([l, i]) => ctx.o(sw.has('n') ? `[${i}]${l}` : l));
    return m.length;
  };
  if (ps.length < 2) { const n = show(input || []); if (sw.has('c')) ctx.o(String(n)); if (n === 0) ctx.err = true; return; }
  for (const p of ps.slice(1)) {
    const ms = (glob(ctx.fs, ctx.fr.cwd, p) || []).filter(m => !m.node.d);
    if (!ms.length) { ctx.e('Archivo no encontrado - ' + p.toUpperCase()); continue; }
    for (const m of ms) {
      const lines = textLines(m.node.x);
      if (sw.has('c')) ctx.o(`\n---------- ${m.node.n.toUpperCase()}: ${show(lines)}`);
      else { ctx.o('\n---------- ' + m.node.n.toUpperCase()); show(lines); }
    }
  }
};
C.sort = (ctx, a, rest, input) => {
  let lines = input || [];
  const ps = plain(a);
  if (ps.length) { const n = walk(ctx.fs, resolve(ctx.fr.cwd, ps[0]) || []); if (!n || n.d) return ctx.e(NOFILE); lines = textLines(n.x); }
  [...lines].sort((x, y) => x.localeCompare(y, 'es', { sensitivity: 'base' })).forEach(l => ctx.o(l));
};
C.more = (ctx, a, rest, input) => {
  const ps = plain(a);
  if (ps.length) { const n = walk(ctx.fs, resolve(ctx.fr.cwd, ps[0]) || []); if (!n || n.d) return ctx.e('No se puede tener acceso al archivo ' + ps[0].toUpperCase()); return ctx.o(n.x.replace(/\n$/, '')); }
  (input || []).forEach(l => ctx.o(l));
};
// ---------- herramientas nuevas de CMD: findstr, fc, taskkill, icacls, certutil, xcopy, robocopy, wmic, curl ----------
const copiaArbol = (origen, destino, lista, recursivo) => {
  for (const h of kids(origen)) {
    if (h.d) {
      if (!recursivo) continue;
      let d = destino.k[lc(h.n)];
      if (!d || !d.d) { d = D(h.n); addChild(destino, d); }
      copiaArbol(h, d, lista, true);
    } else {
      addChild(destino, Object.assign(clone(h), { m: Date.now() }));
      lista.push(h.n);
    }
  }
  return lista;
};

C.findstr = (ctx, a, rest, input) => {
  const sw = switches(a);
  const ps = plain(a);
  const cflag = a.find(x => /^\/c:/i.test(x));
  let patron, archivos;
  if (cflag) { patron = cflag.slice(3).replace(/^"(.*)"$/, '$1'); archivos = ps; }
  else {
    if (!ps.length) return ctx.e(SYNTAX);
    patron = ps[0].replace(/^"(.*)"$/, '$1');
    archivos = ps.slice(1);
  }
  // Sin /C: cada palabra separada por espacios es una alternativa.
  const palabras = cflag ? [patron] : patron.split(/\s+/).filter(Boolean);
  const ci = sw.has('i');
  const cuadra = l => palabras.some(p => {
    if (sw.has('r')) { try { return new RegExp(p, ci ? 'i' : '').test(l); } catch (err) { return false; } }
    return ci ? lc(l).includes(lc(p)) : l.includes(p);
  });
  const hit = l => cuadra(l) !== sw.has('v');
  const emite = (lineas, prefijo) => {
    let n = 0;
    lineas.forEach((l, i) => {
      if (!hit(l)) return;
      n++;
      ctx.o((prefijo ? prefijo + ':' : '') + (sw.has('n') ? `${i + 1}:` : '') + l);
    });
    return n;
  };
  if (!archivos.length) {
    if (input == null) return ctx.e(SYNTAX);
    if (!emite(input, null)) ctx.err = true;
    return;
  }
  const todos = [];
  for (const p of archivos) {
    const ms = (glob(ctx.fs, ctx.fr.cwd, p) || []).filter(m => !m.node.d);
    if (!ms.length) { ctx.e(`FINDSTR: no se puede abrir ${p}`); continue; }
    todos.push(...ms);
  }
  let encontrados = 0;
  for (const m of todos) encontrados += emite(textLines(m.node.x), todos.length > 1 ? m.node.n : null);
  if (!encontrados) ctx.err = true;
};

C.fc = (ctx, a) => {
  const ps = plain(a);
  if (ps.length < 2) return ctx.e(SYNTAX);
  const leer = p => {
    const parts = resolve(ctx.fr.cwd, p);
    const n = parts && walk(ctx.fs, parts);
    return n && !n.d ? n : null;
  };
  const A = leer(ps[0]), B = leer(ps[1]);
  if (!A) return ctx.e(`FC: no se puede abrir ${ps[0]}`);
  if (!B) return ctx.e(`FC: no se puede abrir ${ps[1]}`);
  const r = HERR.fcSalida(textLines(A.x), textLines(B.x), ps[0], ps[1]);
  r.lineas.forEach(l => ctx.o(l));
  if (!r.iguales) ctx.err = true;
};

C.taskkill = (ctx, a) => {
  const nombres = [], pids = [];
  for (let i = 0; i < a.length; i++) {
    if (/^\/im$/i.test(a[i])) nombres.push(a[++i]);
    else if (/^\/pid$/i.test(a[i])) pids.push(a[++i]);
  }
  if (!nombres.length && !pids.length) return ctx.e('ERROR: Debe especificar un proceso con /PID o /IM.');
  const lista = PROC.filasWindows(ctx.st.procs);
  const ids = new Set();
  let fallo = false;
  const quitar = x => {
    if (PROC.PROTEGIDOS_WIN.includes(x.nombre)) {
      ctx.e(`ERROR: No se puede terminar el proceso "${x.nombre}.exe" con PID ${x.id}. Acceso denegado.`);
      fallo = true; return;
    }
    ids.add(x.id);
    ctx.o(`CORRECTO: el proceso "${x.nombre}.exe" con PID ${x.id} ha sido terminado.`);
  };
  for (const n of nombres) {
    const base = lc(n.replace(/\.exe$/i, ''));
    const coin = lista.filter(x => lc(x.nombre) === base);
    if (!coin.length) { ctx.e(`ERROR: el proceso "${n}" no se encuentra.`); fallo = true; continue; }
    coin.forEach(quitar);
  }
  for (const p of pids) {
    const coin = lista.filter(x => x.id === +p);
    if (!coin.length) { ctx.e(`ERROR: el proceso con PID ${p} no se encuentra.`); fallo = true; continue; }
    coin.forEach(quitar);
  }
  if (ids.size) ctx.st.procs = lista.filter(x => !ids.has(x.id)).map(x => [x.nombre, x.id]);
  if (fallo) ctx.err = true;
};

C.icacls = (ctx, a) => {
  if (a.some(x => x[0] === '/')) { ctx.err = true; return ctx.e('En el simulador icacls solo muestra los permisos; no los cambia.'); }
  const ps = plain(a);
  if (!ps.length) return ctx.e(SYNTAX);
  const parts = resolve(ctx.fr.cwd, ps[0]);
  const n = parts && walk(ctx.fs, parts);
  if (!n) return ctx.e('El sistema no puede encontrar el archivo especificado.');
  const ruta = pstr(canon(ctx.fs, parts));
  const herencia = n.d ? '(OI)(CI)' : '(I)';
  const entradas = [
    `NT AUTHORITY\\SYSTEM:${herencia}(F)`,
    `BUILTIN\\Administradores:${herencia}(F)`,
    `${HOST}\\${USER}:${herencia}(${n.ro ? 'R' : 'F'})`,
  ];
  const sangria = ' '.repeat(ruta.length + 1);
  entradas.forEach((e, i) => ctx.o((i ? sangria : ruta + ' ') + e));
  ctx.o('');
};

// Hash SHA-256 en formato de certutil: bytes en hexadecimal separados por espacios.
C.certutil = (ctx, a) => {
  const i = a.findIndex(x => /^-hashfile$/i.test(x));
  if (i < 0) return ctx.e('CertUtil: en el simulador solo está disponible -hashfile (certutil -hashfile archivo SHA256).');
  const archivo = a[i + 1];
  if (!archivo) return ctx.e(SYNTAX);
  const alg = (a[i + 2] || 'SHA256').toUpperCase();
  if (alg !== 'SHA256') { ctx.err = true; return ctx.e(`CertUtil: algoritmo ${alg} no disponible en el simulador (usa SHA256).`); }
  const parts = resolve(ctx.fr.cwd, archivo);
  const n = parts && walk(ctx.fs, parts);
  if (!n || n.d) { ctx.err = true; return ctx.e('CertUtil: -hashfile error de comando: 0x80070002 (WIN32: 2 ERROR_FILE_NOT_FOUND)'); }
  ctx.o(`SHA256 de ${archivo}:`);
  ctx.o(HERR.sha256(n.x).match(/../g).join(' '));
  ctx.o('CertUtil: El comando -hashfile se completó correctamente.');
};

C.xcopy = (ctx, a) => {
  const sw = switches(a), ps = plain(a);
  if (!ps.length) return ctx.e(SYNTAX);
  const origen = (glob(ctx.fs, ctx.fr.cwd, ps[0]) || [])[0];
  if (!origen) return ctx.e(NOFILE);
  const dparts = resolve(ctx.fr.cwd, ps[1] || '.');
  if (!dparts) return ctx.e('El sistema no puede encontrar la unidad especificada.');
  const dn = walk(ctx.fs, dparts);
  const lista = [];
  if (origen.node.d) {
    const destino = dn && dn.d ? dn : mkdirp(ctx.fs, dparts);
    if (!destino) return ctx.e(NOPATH);
    copiaArbol(origen.node, destino, lista, sw.has('e') || sw.has('s'));
  } else if (dn && dn.d) {
    addChild(dn, Object.assign(clone(origen.node), { m: Date.now() }));
    lista.push(origen.node.n);
  } else {
    const par = parent(ctx.fs, dparts);
    if (!par || !par.d) return ctx.e(NOPATH);
    addChild(par, Object.assign(clone(origen.node), { n: dparts[dparts.length - 1], m: Date.now() }));
    lista.push(origen.node.n);
  }
  lista.forEach(n => ctx.o(n));
  ctx.o(`${lista.length} archivo(s) copiado(s)`);
};

// robocopy simplificado: copia carpetas con /E (o /S); /L solo lista lo que copiaría.
C.robocopy = (ctx, a) => {
  const sw = switches(a), ps = plain(a);
  if (sw.has('mir') || sw.has('purge')) return ctx.e('ROBOCOPY: /MIR y /PURGE borran archivos del destino; no están en el simulador.');
  if (ps.length < 2) return ctx.e('ROBOCOPY     ::     Copia de archivos para Windows\n\n   Uso:  ROBOCOPY origen destino [archivo [archivo]...] [opciones]');
  const origen = walk(ctx.fs, resolve(ctx.fr.cwd, ps[0]) || []);
  if (!origen || !origen.d) return ctx.e('ERROR : No se encuentra el directorio de origen ' + ps[0]);
  const dparts = resolve(ctx.fr.cwd, ps[1]);
  if (!dparts) return ctx.e('ERROR : Ruta de destino no válida.');
  const recursivo = sw.has('e') || sw.has('s');
  const lista = [];
  const recorre = (nodo, ruta) => {
    for (const h of kids(nodo)) {
      if (h.d) { if (recursivo) recorre(h, ruta + '\\' + h.n); }
      else lista.push(ruta + '\\' + h.n);
    }
  };
  recorre(origen, pstr(canon(ctx.fs, resolve(ctx.fr.cwd, ps[0]))));
  const soloLista = sw.has('l');
  if (!soloLista) {
    const destino = walk(ctx.fs, dparts) || mkdirp(ctx.fs, dparts);
    if (!destino || !destino.d) return ctx.e('ERROR : No se puede crear el directorio de destino ' + ps[1]);
    copiaArbol(origen, destino, [], recursivo);
  }
  ctx.o('-------------------------------------------------------------------------------');
  ctx.o(`   ROBOCOPY     ::     Copia de archivos para Windows${soloLista ? ' (solo lista)' : ''}`);
  ctx.o('-------------------------------------------------------------------------------');
  ctx.o(`  Origen : ${pstr(canon(ctx.fs, resolve(ctx.fr.cwd, ps[0])))}\\`);
  ctx.o(`  Destino : ${pstr(dparts)}\\`);
  ctx.o('');
  ctx.o(`        Archivos : ${lista.length} ${soloLista ? 'listados' : 'copiados'}`);
  lista.forEach(f => ctx.o(`     ${soloLista ? 'Copiar' : 'Nuevo'}   ${f}`));
  ctx.o('-------------------------------------------------------------------------------');
};

const WMIC = {
  os: [{ Caption: 'Microsoft Windows 11 Pro', Version: '10.0.22631', BuildNumber: '22631', OSArchitecture: '64-bit', CSName: HOST }],
  computersystem: [{ Name: HOST, Manufacturer: 'Simulado', Model: 'Equipo de prácticas', TotalPhysicalMemory: '17179869184' }],
  logicaldisk: [{ DeviceID: 'C:', FileSystem: 'NTFS', Size: '375000000000', FreeSpace: String(FREE) }],
};
C.wmic = (ctx, a) => {
  if (a.length < 2 || lc(a[1]) !== 'get') return ctx.e('ERROR:\nDescripción = Sintaxis: wmic ALIAS get CAMPOS (en el simulador: os, computersystem, logicaldisk, process).');
  const alias = lc(a[0]);
  const filas = alias === 'process'
    ? PROC.filasWindows(ctx.st.procs).map(p => ({ Name: p.nombre === 'Idle' ? 'System Idle Process' : p.nombre === 'System' ? 'System' : p.nombre + '.exe', ProcessId: String(p.id) }))
    : WMIC[alias];
  if (!filas) return ctx.e('ERROR:\nDescripción = Alias no válido');
  const todas = Object.keys(filas[0]);
  const pedidas = (a[2] || todas.join(',')).split(',').map(s => s.trim()).filter(Boolean);
  const cols = pedidas.map(p => todas.find(k => lc(k) === lc(p)));
  if (cols.some(c => !c)) return ctx.e('ERROR:\nDescripción = Parámetro no válido');
  const anchos = cols.map(c => Math.max(c.length, ...filas.map(f => String(f[c]).length)));
  ctx.o(cols.map((c, i) => c.padEnd(anchos[i])).join('  ').trimEnd());
  filas.forEach(f => ctx.o(cols.map((c, i) => String(f[c]).padEnd(anchos[i])).join('  ').trimEnd()));
  ctx.o('');
};

// curl de Windows 10/11: la misma red simulada que en Linux, sin servidor en el PC.
C.curl = (ctx, a) => {
  const red = redDe(ctx.st);
  const r = LAB.curl(a, { desdeLab: false, dns: red.dns });
  if (r.error) {
    ctx.err = true;
    if (!a.some(x => /^-[A-Za-z]*s/.test(x))) ctx.e(r.error);
    return;
  }
  if (r.guardar != null) {
    const parts = resolve(ctx.fr.cwd, r.archivo);
    const err = parts && writeFile(ctx.fs, parts, r.guardar, false);
    if (!parts || err) { ctx.err = true; return ctx.e('curl: (23) Failure writing output to destination'); }
  }
  if (r.salida) r.salida.replace(/\n$/, '').split('\n').forEach(l => ctx.o(l));
};

const GUI = ['notepad', 'calc', 'explorer', 'mspaint', 'start', 'code'];

function expandPct(ctx, line) {
  return line.replace(/%([^%\s]+)%/g, (m, k) => {
    const d = new Date();
    switch (lc(k)) {
      case 'cd': return pstr(ctx.fr.cwd);
      case 'date': return fdate(d);
      case 'time': return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())},${pad(Math.floor(d.getMilliseconds() / 10))}`;
      case 'random': return String(Math.floor(Math.random() * 32768));
      case 'errorlevel': return String(ctx.st.nivel || 0);
      default: { const v = getEnv(ctx.st.env, k); return v == null ? m : v; }
    }
  });
}
function runCmdLine(ctx, line) { runCmdChain(ctx, expandPct(ctx, line)); }
// Modificadores de los comandos sencillos; otro cualquiera da error, como en CMD (los demás comandos validan los suyos).
const SWITCHES = { dir: ['b', 's'], rd: ['s', 'q'], del: ['q', 'f'], tree: ['f'], find: ['v', 'c', 'n', 'i'], cd: ['d'], date: ['t'], time: ['t'], md: [], ren: [], type: [], sort: [], more: [] };
const MAX_LOOP = 10000, TOO_MANY = 'Bucle detenido: demasiadas vueltas (más de 10.000). Revisa los límites del bucle.';
// FOR %i IN (conjunto) DO comando  ·  /L (inicio,paso,fin)  ·  /D solo carpetas
function runFor(ctx, line) {
  const m = /^\s*@?for\s+(?:\/([dl])\s+)?(\S+)\s+in\s*\(([^)]*)\)\s*(\S*)\s*([\s\S]*)$/i.exec(line);
  if (!m) return ctx.e(SYNTAX);
  const [, sw = '', v, set, kw, rest] = m;
  if (!/^%%?[a-z]$/i.test(v)) return ctx.e(`${v} no se esperaba en este momento.`);
  if (lc(kw) !== 'do' || !rest.trim()) return ctx.e(SYNTAX);
  let body = rest.trim();
  if (body.startsWith('(') && body.endsWith(')')) body = body.slice(1, -1).trim();
  let items = [];
  if (lc(sw) === 'l') {
    const [a, st, b] = set.split(/[\s,;]+/).filter(Boolean).map(Number);
    if ([a, st, b].some(x => !Number.isInteger(x))) return ctx.e(SYNTAX);
    if (st === 0 && a <= b) return ctx.e(TOO_MANY);
    for (let i = a; st > 0 ? i <= b : i >= b; i += st) { if (items.push(String(i)) > MAX_LOOP) return ctx.e(TOO_MANY); }
  } else {
    for (const t of tokenize(set.replace(/[,;=]/g, ' '), false).map(x => x.v)) {
      if (!hasWild(t)) { items.push(t); continue; }
      const pre = t.slice(0, Math.max(t.lastIndexOf('\\'), t.lastIndexOf('/')) + 1);
      for (const x of glob(ctx.fs, ctx.fr.cwd, t) || []) if (!!x.node.d === (lc(sw) === 'd')) items.push(pre + x.node.n);
    }
  }
  const re = new RegExp('%%?' + v.replace(/%/g, ''), 'g');
  for (const it of items) {
    if ((ctx.steps = (ctx.steps || 0) + 1) > MAX_LOOP) { ctx.halt = true; return ctx.e(TOO_MANY); }
    const cmd = body.replace(re, it);
    if (!cmd.startsWith('@')) { ctx.o(''); ctx.o(pstr(ctx.fr.cwd) + '>' + cmd); }
    runCmdChain(ctx, cmd);
    if (ctx.exit || ctx.push || ctx.fr.pending || ctx.halt) break;
  }
}
// IF [/I] [NOT] EXIST ruta | a==b | a EQU/NEQ/LSS/LEQ/GTR/GEQ b  comando  [ELSE comando]
function runCmdIf(ctx, line) {
  let r = line.replace(/^\s*@?if\s+/i, ''), ci = false, neg = false, m, cond;
  for (;;) {
    if ((m = /^\/i\s+/i.exec(r))) ci = true;
    else if ((m = /^not\s+/i.exec(r))) neg = true;
    else break;
    r = r.slice(m[0].length);
  }
  const W = '("[^"]*"|[^\\s=]+)';
  if ((m = /^errorlevel\s+(\d+)\s+/i.exec(r))) cond = (ctx.st.nivel || 0) >= +m[1];
  else if ((m = /^exist\s+("[^"]*"|\S+)\s+/i.exec(r))) cond = (glob(ctx.fs, ctx.fr.cwd, m[1].replace(/"/g, '')) || []).length > 0;
  else if ((m = new RegExp('^' + W + '\\s*==\\s*' + W + '\\s+').exec(r))) cond = ci ? lc(m[1]) === lc(m[2]) : m[1] === m[2];
  else if ((m = new RegExp('^' + W + '\\s+(equ|neq|lss|leq|gtr|geq)\\s+' + W + '\\s+', 'i').exec(r))) {
    const isInt = x => /^-?\d+$/.test(x), num = isInt(m[1]) && isInt(m[3]);
    const a = num ? +m[1] : ci ? lc(m[1]) : m[1], b = num ? +m[3] : ci ? lc(m[3]) : m[3];
    cond = { equ: a === b, neq: a !== b, lss: a < b, leq: a <= b, gtr: a > b, geq: a >= b }[lc(m[2])];
  } else return ctx.e(SYNTAX);
  if (neg) cond = !cond;
  r = r.slice(m[0].length).trim();
  let then = r, other = null;
  if (r.startsWith('(')) {
    const p = takePair(r, 0);
    if (!p) return ctx.e(SYNTAX);
    then = p.inner;
    const after = r.slice(p.end + 1).trim();
    if (after) {
      const e = /^else\s*/i.exec(after);
      if (!e) return ctx.e(SYNTAX);
      other = after.slice(e[0].length).trim();
      if (other.startsWith('(')) { const q = takePair(other, 0); if (!q) return ctx.e(SYNTAX); other = q.inner; }
    }
  }
  if (!then.trim()) return ctx.e(SYNTAX);
  const c = cond ? then : other;
  if (c && c.trim()) runCmdChain(ctx, c.trim());
}
function runCmdChain(ctx, line) {
  if (/^\s*@?for\s/i.test(line)) return runFor(ctx, line);
  if (/^\s*@?if\s/i.test(line)) return runCmdIf(ctx, line);
  let ok = true, prev = null;
  for (const { s, sep } of splitTop(line, ['&&', '||', '&'], false)) {
    if ((prev === '&&' && !ok) || (prev === '||' && ok)) { prev = sep; continue; }
    ok = runCmdPipe(ctx, s); prev = sep;
    if (ctx.exit || ctx.push || ctx.fr.pending || ctx.halt) break;
  }
}
function runCmdPipe(ctx, s) {
  const segs = splitTop(s, ['|'], false);
  if (segs.length > 1 && segs.some(x => !x.s.trim())) { ctx.e('No se esperaba | en este momento.'); return false; }
  let input = null, ok = true;
  segs.forEach((seg, i) => { const r = runCmdSimple(ctx, seg.s, input, i < segs.length - 1); if (Array.isArray(r)) input = r; else ok = r; });
  return ok;
}
// Nivel de error de CMD (%ERRORLEVEL%): 0 si el último comando fue bien, 1 si falló. Persiste en la sesión.
function runCmdSimple(ctx, s, input, piped) {
  const r = runCmdSimpleCore(ctx, s, input, piped);
  const ok = Array.isArray(r) ? !ctx.err : r;
  ctx.st.nivel = ok ? 0 : 1;
  return r;
}
function runCmdSimpleCore(ctx, s, input, piped) {
  s = s.trim().replace(/^@/, '');
  if (!s) return piped ? [] : true;
  const r = redirect(s, false);
  const raw = r.cmd.trim();
  const m = /^([^\s.\\/"]+)([\s\S]*)$/.exec(raw);
  const first = raw.split(/\s+/)[0];
  const notFound = () => {
    ctx.e(`'${first}' no se reconoce como un comando interno o externo,\nprograma o archivo por lotes ejecutable.`);
    const sug = SUG.sugerir('cmd', first, [...Object.keys(C), ...Object.keys(CMD_ALIAS)]);
    if (sug) ctx.e(sug);
    return piped ? [] : false;
  };
  if (!m) return notFound();
  let name = lc(m[1]), rest = m[2];
  if (/^\.exe\b/i.test(rest)) rest = rest.slice(4);
  if (/^[a-z]:$/i.test(name) && !rest.trim()) {
    if (name !== 'c:') { ctx.e('El sistema no puede encontrar la unidad especificada.'); return false; }
    return true;
  }
  name = CMD_ALIAS[name] || name;
  if (GUI.includes(name)) { ctx.o('(Simulador) Aquí no se abren programas con ventana; practica con los comandos de consola.'); return true; }
  const fn = C[name];
  if (!fn) return notFound();
  const args = tokenize(rest, false).map(t => t.v);
  const prevBuf = ctx.buf, cap = r.file || piped ? [] : prevBuf;
  ctx.buf = cap; ctx.err = false; ctx.quiet = !!r.errNull;
  const bad = SWITCHES[name] && [...switches(args)].find(x => x !== '?' && !SWITCHES[name].includes(x));
  if (bad) ctx.e(`Modificador no válido - "${bad}".`);
  else if (args.includes('/?') && CMD_HELP[name]) C.help(ctx, [name]);
  else fn(ctx, args, rest, input);
  ctx.buf = prevBuf; ctx.quiet = false;
  if (r.file) writeOut(ctx, r.file, cap.map(x => x.t), r.append);
  return piped ? cap.map(x => x.t) : !ctx.err;
}
function writeOut(ctx, target, lines, append) {
  if (/^(nul|\$null)$/i.test(target)) return;
  const parts = resolve(ctx.fr.cwd, target);
  const err = !parts ? 'nopath' : writeFile(ctx.fs, parts, lines.length ? lines.join('\n') + '\n' : '', append);
  if (err === 'ro') ctx.e(ctx.fr.type === 'ps' ? 'out-file : Acceso denegado.' : 'Acceso denegado.');
  else if (err === 'isdir') ctx.e(ctx.fr.type === 'ps' ? `out-file : No se puede tener acceso a la ruta de acceso '${pstr(parts)}' porque es un directorio.` : 'Acceso denegado.');
  else if (err) ctx.e(ctx.fr.type === 'ps' ? `out-file : No se encuentra una parte de la ruta de acceso '${parts ? pstr(parts) : target}'.` : NOPATH);
}

// =====================================================================
// PowerShell
// =====================================================================
class PsErr { constructor(cmd, msg, sug) { this.cmd = cmd; this.msg = msg; this.sug = sug; } }
const notExist = (cmd, parts) => new PsErr(cmd, `No se encuentra la ruta de acceso '${pstr(parts)}' porque no existe.`);
const item = (parts, node) => ({ T: 'item', parts, node });

function prop(o, name) {
  const k = lc(name);
  if (o && o.T === 'item') {
    const n = o.node;
    switch (k) {
      case 'name': return n.n;
      case 'fullname': return pstr(o.parts);
      case 'length': return n.d ? undefined : size(n);
      case 'extension': return n.d ? '' : (/\.[^.]*$/.exec(n.n) || [''])[0];
      case 'basename': return n.d ? n.n : n.n.replace(/\.[^.]*$/, '');
      case 'mode': return n.d ? 'd-----' : '-a----';
      case 'lastwritetime': return `${fdate(n.m)} ${ftime(n.m)}:00`;
      case 'psiscontainer': return !!n.d;
      case 'directoryname': case 'directory': return pstr(o.parts.slice(0, -1));
    }
    return undefined;
  }
  if (Array.isArray(o)) return k === 'count' || k === 'length' ? o.length : undefined;
  if (typeof o === 'string') return k === 'length' ? o.length : undefined;
  if (o && typeof o === 'object') { const key = Object.keys(o).find(x => lc(x) === k); return key && key !== 'T' && key !== 'cols' ? o[key] : undefined; }
  return undefined;
}
const truthy = v => !(v === false || v == null || v === '' || v === 0 || (Array.isArray(v) && !v.length));
function cmp(a, op, b) {
  const isN = x => typeof x === 'number' || (typeof x === 'string' && x.trim() !== '' && !isNaN(x));
  const both = isN(a) && isN(b), A = both ? +a : lc(a == null ? '' : a), B = both ? +b : lc(b == null ? '' : b);
  switch (lc(op)) {
    case 'eq': return A === B; case 'ne': return A !== B;
    case 'gt': return A > B; case 'ge': return A >= B; case 'lt': return A < B; case 'le': return A <= B;
    case 'like': return wildRe(b).test(String(a == null ? '' : a));
    case 'notlike': return !wildRe(b).test(String(a == null ? '' : a));
    case 'match': case 'notmatch': {
      let re; try { re = new RegExp(String(b), 'i'); } catch (e) { throw new PsErr('', `El patrón de expresión regular ${b} no es válido.`); }
      return re.test(String(a == null ? '' : a)) === (lc(op) === 'match');
    }
    case 'contains': return Array.isArray(a) && a.some(x => lc(x) === B);
  }
  throw new PsErr('', `Token inesperado '-${op}' en la expresión o la instrucción.`);
}
function getVar(ctx, name, cur) {
  const n = lc(name);
  switch (n) {
    case '_': return cur !== undefined ? cur : ctx.cur;
    case 'true': return true; case 'false': return false; case 'null': return null;
    case 'lastexitcode': return ctx.st.codigoExterno || 0;
    case 'home': return pstr(HOME);
    case 'pwd': return { T: 'row', cols: ['Path'], Path: pstr(ctx.fr.cwd) };
    case 'psversiontable': return [['PSVersion', '5.1.22621.4391'], ['PSEdition', 'Desktop'], ['BuildVersion', '10.0.22621.4391'], ['CLRVersion', '4.0.30319.42000'], ['WSManStackVersion', '3.0'], ['PSRemotingProtocolVersion', '2.3'], ['SerializationVersion', '1.1.0.1']].map(([Name, Value]) => ({ T: 'row', cols: ['Name', 'Value'], Name, Value }));
  }
  return ctx.fr.vars[n];
}
const STR_METHODS = { toupper: s => String(s).toUpperCase(), tolower: s => String(s).toLowerCase(), trim: s => String(s).trim(), tostring: s => fmtCell(s) };
const PROPS = '((?:\\.\\w+(?:\\(\\))?|\\[-?\\d+\\])*)';
const CMP_RE = /(^|\s)(-not|-and|-or|-eq|-ne|-gt|-ge|-lt|-le|-like|-notlike|-match|-notmatch|-contains)\s/i;
// Texto fuera de comillas, paréntesis y llaves (lo de dentro pasa a espacios).
function topText(s) {
  let q = null, d = 0, out = '';
  for (const ch of s) {
    if (q) { if (ch === q) q = null; out += ' '; continue; }
    if (ch === '"' || ch === "'") { q = ch; out += ' '; continue; }
    if (ch === '(' || ch === '{') d++;
    out += d ? ' ' : ch;
    if ((ch === ')' || ch === '}') && d) d--;
  }
  return out;
}
const toArr = v => (Array.isArray(v) ? v : v == null ? [] : [v]);
function evalExpr(ctx, s, cur) {
  s = s.trim();
  if (s === '$?') return ctx.st.exito !== false;
  let m;
  // Precedencia de PowerShell: comparación < suma < coma.
  if (CMP_RE.test(topText(s))) return evalCond(ctx, s, cur);
  const plus = splitTop(s, ['+'], true).map(x => x.s.trim());
  if (plus.length > 1 && plus.every(Boolean)) {
    let acc = evalExpr(ctx, plus[0], cur);
    for (const t of plus.slice(1)) {
      const v = evalExpr(ctx, t, cur);
      if (Array.isArray(acc)) acc = acc.concat(v);
      else if (typeof acc === 'number') { if (Array.isArray(v) || isNaN(Number(v))) throw new PsErr('', `No se puede convertir el valor "${fmtCell(v)}" en un número.`); acc += Number(v); }
      else acc = fmtCell(acc) + fmtCell(v);
    }
    return acc;
  }
  const list = splitTop(s, [','], true).map(x => x.s.trim());
  if (list.length > 1 && list.every(Boolean)) return list.map(x => evalExpr(ctx, x, cur));
  if (/^@\{/.test(s)) throw new PsErr('', 'El simulador todavía no admite tablas (@{ clave = valor }). Usa variables sueltas o listas: $a = 1,2,3');
  if ((m = new RegExp('^@\\(([\\s\\S]*)\\)' + PROPS + '$').exec(s)) && balanced(m[1])) return chain(m[1].trim() ? toArr(evalPs(ctx, m[1], cur)) : [], m[2]);
  if ((m = new RegExp('^\\(([\\s\\S]*)\\)' + PROPS + '$').exec(s)) && balanced(m[1])) return chain(evalPs(ctx, m[1], cur), m[2]);
  if (/^'[\s\S]*'$/.test(s)) return s.slice(1, -1).replace(/''/g, "'");
  if (/^"[\s\S]*"$/.test(s)) return expandStr(ctx, s.slice(1, -1), cur);
  if ((m = /^(-?\d+|\$\w+)\s*\.\.\s*(-?\d+|\$\w+)$/.exec(s))) {
    const [a, b] = [m[1], m[2]].map(x => Number(evalExpr(ctx, x, cur)));
    if (!Number.isInteger(a) || !Number.isInteger(b)) throw new PsErr('', 'Los dos extremos de un rango (1..5) deben ser números enteros.');
    if (Math.abs(b - a) >= MAX_LOOP) throw new PsErr('', 'El rango es demasiado grande para el simulador (máximo 10.000 elementos).');
    if ((ctx.cells = (ctx.cells || 0) + Math.abs(b - a) + 1) > MAX_LOOP * 10) throw new PsErr('', 'Demasiados elementos en una sola orden (más de 100.000). ¿Hay un rango dentro de un bucle?');
    return Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => (a <= b ? a + i : a - i));
  }
  if (/^\d[\d\s+\-*/%().kmgb]*$/i.test(s) || /^[(-][\d\s+\-*/%().]*$/.test(s)) {
    const v = safeArith(s);
    if (v === Infinity || v === -Infinity || Number.isNaN(v)) throw new PsErr('', 'Se intentó dividir por cero.');
    if (typeof v === 'number') return v;
  }
  if ((m = /^\$env:(\w+)$/i.exec(s))) return getEnv(ctx.st.env, m[1]);
  if ((m = new RegExp('^\\$(\\w+)' + PROPS + '$').exec(s))) return chain(getVar(ctx, m[1], cur), m[2]);
  if (/\$/.test(s) && /[+\-*/%]/.test(s) && /^[\w\s+\-*/%().$]+$/.test(s)) {
    let bad = false;
    const num = s.replace(/\$(\w+)((?:\.\w+)*)/g, (x, n, pr) => { const v = chain(getVar(ctx, n, cur), pr); if (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '' && !isNaN(v))) return '(' + v + ')'; bad = true; return x; });
    if (!bad) {
      const v = safeArith(num);
      if (v === Infinity || v === -Infinity || Number.isNaN(v)) throw new PsErr('', 'Se intentó dividir por cero.');
      if (typeof v === 'number') return v;
    }
  }
  return s;
}
function chain(v, props) {
  for (const p of (props.match(/\.\w+(?:\(\))?|\[-?\d+\]/g) || [])) {
    if (p[0] === '[') { const i = +p.slice(1, -1), arr = Array.isArray(v) || typeof v === 'string' ? v : [v]; v = arr[i < 0 ? arr.length + i : i]; continue; }
    const name = p.slice(1).replace('()', '');
    if (p.endsWith('()')) { const f = STR_METHODS[lc(name)]; if (!f) throw new PsErr('', `El método '${name}' no está disponible en el simulador.`); v = f(v); }
    else v = Array.isArray(v) && !['count', 'length'].includes(lc(name)) ? v.map(x => prop(x, name)) : prop(v, name);
  }
  return v;
}
function balanced(s) { let d = 0; for (const c of s) { if (c === '(') d++; else if (c === ')' && --d < 0) return false; } return d === 0; }
function expandStr(ctx, str, cur) {
  return str.replace(/`([nt`"$])/g, (m, c) => ({ n: '\n', t: '\t' })[c] || '\u0000' + c)
    .replace(/\$\?/g, () => fmtCell(ctx.st.exito !== false))
    .replace(/\$\(([^)]*)\)|\$env:(\w+)|\$(\w+)/gi, (m, sub, env, v) => {
      const val = sub != null ? evalPs(ctx, sub, cur) : env ? getEnv(ctx.st.env, env) : getVar(ctx, v, cur);
      return Array.isArray(val) ? val.map(fmtCell).join(' ') : fmtCell(val);
    }).replace(/\u0000(.)/g, '$1');
}
function evalCond(ctx, body, cur) {
  const parts = body.split(/\s+-(and|or)\s+/i);
  let res = evalOne(ctx, parts[0], cur);
  for (let i = 1; i < parts.length; i += 2) { const r = evalOne(ctx, parts[i + 1], cur); res = lc(parts[i]) === 'and' ? res && r : res || r; }
  return res;
}
function evalOne(ctx, s, cur) {
  s = s.trim();
  if (/^-not\s+|^!/i.test(s)) return !evalOne(ctx, s.replace(/^-not\s+|^!/i, ''), cur);
  const m = /^(.+?)\s+-(eq|ne|gt|ge|lt|le|like|notlike|match|notmatch|contains)\s+(.+)$/i.exec(s);
  if (m) return cmp(evalExpr(ctx, m[1], cur), m[2], evalExpr(ctx, m[3], cur));
  return truthy(isExpr(s) ? evalExpr(ctx, s, cur) : evalPs(ctx, s, cur));
}
const isExpr = s => /^(\$|'|"|\(|\d|-\d|@[({]|-not\s|!)/i.test(s.trim());
function evalPs(ctx, s, cur) {
  if (splitTop(s, ['|'], true).length === 1 && isExpr(s)) return evalExpr(ctx, s, cur);
  const out = runPipeline(ctx, s);
  return out.length === 1 ? out[0] : out.length ? out : null;
}

// ---------- formato de salida ----------
function fmtCell(v) {
  if (v == null) return '';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  if (typeof v === 'number') return Number.isInteger(v) ? String(v) : v.toFixed(2);
  if (Array.isArray(v)) return '{' + v.map(fmtCell).join(', ') + '}';
  if (v.T === 'item') return v.node.n;
  if (typeof v === 'object') return (v.cols || []).map(c => fmtCell(v[c])).join(' ');
  return String(v);
}
function table(L, rows, cols) {
  const w = cols.map(c => Math.max(c.length, ...rows.map(r => fmtCell(prop(r, c)).length)));
  const num = cols.map(c => rows.every(r => { const v = prop(r, c); return v == null || typeof v === 'number'; }));
  const cell = (v, i) => (num[i] ? v.padStart(w[i]) : v.padEnd(w[i]));
  L.push('', cols.map(cell).join(' ').trimEnd(), cols.map((c, i) => cell('-'.repeat(c.length), i)).join(' ').trimEnd());
  rows.forEach(r => L.push(cols.map((c, i) => cell(fmtCell(prop(r, c)), i)).join(' ').trimEnd()));
  L.push('');
}
function fmtLines(objs) {
  const L = [];
  for (let i = 0; i < objs.length;) {
    const o = objs[i];
    if (o && o.T === 'item') {
      const par = pstr(o.parts.slice(0, -1)), grp = [];
      while (i < objs.length && objs[i] && objs[i].T === 'item' && pstr(objs[i].parts.slice(0, -1)) === par) grp.push(objs[i++]);
      L.push('', '    Directorio: ' + par, '', '', 'Mode                 LastWriteTime         Length Name', '----                 -------------         ------ ----');
      for (const g of grp) L.push(`${prop(g, 'Mode')}        ${fdate(g.node.m)}     ${ftime(g.node.m)}${String(g.node.d ? '' : size(g.node)).padStart(15)} ${g.node.n}`);
      L.push('');
      continue;
    }
    if (o && o.T === 'row') {
      const sig = o.cols.join('|'), grp = [];
      while (i < objs.length && objs[i] && objs[i].T === 'row' && objs[i].cols.join('|') === sig) grp.push(objs[i++]);
      table(L, grp, o.cols);
      continue;
    }
    if (o && o.T === 'list') {
      const w = Math.max(...o.cols.map(c => c.length));
      L.push('');
      o.cols.forEach(c => L.push(`${c.padEnd(w)} : ${fmtCell(o[c])}`.trimEnd()));
      L.push('');
      i++; continue;
    }
    if (o != null) L.push(...fmtCell(o).split('\n'));
    i++;
  }
  // quita líneas vacías duplicadas entre bloques
  return L.filter((l, j) => !(l === '' && L[j - 1] === '' && j > 0));
}
const toList = o => {
  if (o && o.T === 'item') { const cols = o.node.d ? ['Name', 'FullName', 'Mode', 'LastWriteTime'] : ['Name', 'Length', 'DirectoryName', 'Mode', 'LastWriteTime']; const r = { T: 'list', cols }; cols.forEach(c => { r[c] = prop(o, c); }); return r; }
  if (o && o.T === 'row') return Object.assign({}, o, { T: 'list' });
  return o;
};

// ---------- cmdlets ----------
const P = {};
const PS_ALIAS = {};
function def(name, aliases, spec, fn, help) { P[name] = { spec, fn, help }; for (const a of aliases) PS_ALIAS[lc(a)] = name; }

function resolveParam(cmd, nm, spec) {
  const all = [...(spec.p || []), ...(spec.s || [])];
  const ex = all.find(k => lc(k) === lc(nm)) || (spec.a || {})[lc(nm)];
  if (ex) return ex;
  const m = all.filter(k => lc(k).startsWith(lc(nm)));
  if (m.length === 1) return m[0];
  if (m.length > 1) throw new PsErr(cmd, `No se puede procesar el parámetro porque el nombre de parámetro '${nm}' es ambiguo. Las posibles coincidencias son: -${m.join(' -')}.`);
  throw new PsErr(cmd, `No se encuentra ningún parámetro que coincida con el nombre del parámetro '${nm}'.`);
}
function parseArgs(cmd, args, spec) {
  const a = {}, pos = [];
  for (let i = 0; i < args.length; i++) {
    const t = args[i];
    if (!t.q && /^-[a-z]/i.test(t.v)) {
      const [nm, inline] = t.v.slice(1).split(/:(.*)/s);
      const key = resolveParam(cmd, nm, spec);
      if ((spec.s || []).includes(key)) a[key] = inline == null ? true : !/^\$?false$/i.test(inline);
      else if (inline != null && inline !== '') a[key] = inline;
      else {
        const nx = args[++i];
        if (!nx) throw new PsErr(cmd, `Falta un argumento para el parámetro '${key}'. Especifique un parámetro del tipo 'System.String' e inténtelo de nuevo.`);
        a[key] = nx.v;
      }
    } else pos.push(t.v);
  }
  for (const k of spec.pos || []) if (a[k] == null && pos.length) a[k] = pos.shift();
  if (pos.length && !spec.rest) throw new PsErr(cmd, `No se encuentra ningún parámetro de posición que acepte el argumento '${pos[0]}'.`);
  a._rest = pos;
  return a;
}
function globPs(ctx, cmd, p) {
  const parts = resolve(ctx.fr.cwd, p);
  if (!parts) throw new PsErr(cmd, `No se encuentra la unidad. No existe ninguna unidad con el nombre '${p[0]}'.`);
  const r = glob(ctx.fs, ctx.fr.cwd, p);
  if (!r.length && !hasWild(p)) throw notExist(cmd, parts);
  return r;
}
const toText = input => fmtLines(input || []);

def('Get-ChildItem', ['gci', 'ls', 'dir'], { p: ['Path', 'Filter'], s: ['Recurse', 'File', 'Directory', 'Name', 'Force'], pos: ['Path', 'Filter'], a: { ad: 'Directory', af: 'File', s: 'Recurse' } }, (ctx, a) => {
  const base = a.Path || '.', out = [];
  const re = a.Filter ? wildRe(a.Filter) : null;
  const keep = k => (!re || re.test(k.n)) && !(a.File && k.d) && !(a.Directory && !k.d);
  const list = (parts, node) => { const ks = kids(node); ks.filter(keep).forEach(k => out.push(item([...parts, k.n], k))); if (a.Recurse) ks.filter(k => k.d).forEach(k => list([...parts, k.n], k)); };
  const lastWild = hasWild(base.split(/[\\/]/).pop());
  for (const m of globPs(ctx, 'Get-ChildItem', base)) { if (m.node.d && !lastWild) list(m.parts, m.node); else if (keep(m.node)) out.push(item(m.parts, m.node)); }
  return a.Name ? out.map(o => o.node.n) : out;
}, ['Lista los archivos y carpetas de una ruta.', 'Get-ChildItem [[-Path] <ruta>] [-Filter <patrón>] [-Recurse] [-File] [-Directory] [-Name]', 'Get-ChildItem Documentos -Filter *.txt']);

def('Set-Location', ['cd', 'chdir', 'sl'], { p: ['Path'], pos: ['Path'] }, (ctx, a) => {
  if (!a.Path) return [];
  const m = globPs(ctx, 'Set-Location', a.Path).find(x => x.node.d);
  if (!m) throw notExist('Set-Location', resolve(ctx.fr.cwd, a.Path));
  ctx.fr.cwd = m.parts;
  return [];
}, ['Cambia la carpeta actual.', 'Set-Location [[-Path] <ruta>]', 'Set-Location ..']);

def('Get-Location', ['pwd', 'gl'], { p: [] }, ctx => [getVar(ctx, 'pwd')], ['Muestra la carpeta actual.', 'Get-Location', 'Get-Location']);

def('New-Item', ['ni'], { p: ['Path', 'Name', 'ItemType', 'Value'], s: ['Force'], pos: ['Path'], a: { type: 'ItemType' } }, (ctx, a) => {
  if (!a.Path && !a.Name) throw new PsErr('New-Item', 'Falta el argumento del parámetro Path. Ejemplo: New-Item notas.txt');
  const full = a.Name ? (a.Path ? a.Path + '\\' + a.Name : a.Name) : a.Path;
  const t = lc(a.ItemType || 'file');
  const isDir = 'directory'.startsWith(t) && t.length > 0;
  if (!isDir && !'file'.startsWith(t)) throw new PsErr('New-Item', `El tipo de elemento '${a.ItemType}' no es válido. Usa File o Directory.`);
  const parts = resolve(ctx.fr.cwd, full);
  if (!parts) throw new PsErr('New-Item', `No se encuentra la unidad. No existe ninguna unidad con el nombre '${full[0]}'.`);
  const ex = walk(ctx.fs, parts);
  if (ex && (!a.Force || !!ex.d !== isDir)) throw new PsErr('New-Item', `Ya existe un elemento con el nombre especificado ${pstr(canon(ctx.fs, parts))}.`);
  if (isDir) { const n = mkdirp(ctx.fs, parts); if (!n) throw new PsErr('New-Item', `No se encuentra una parte de la ruta de acceso '${pstr(parts)}'.`); return [item(canon(ctx.fs, parts), n)]; }
  const err = writeFile(ctx.fs, parts, a.Value || '', false);
  if (err) throw new PsErr('New-Item', `No se encuentra una parte de la ruta de acceso '${pstr(parts)}'.`);
  return [item(canon(ctx.fs, parts), walk(ctx.fs, parts))];
}, ['Crea un archivo o una carpeta.', 'New-Item [-Path] <ruta> [-ItemType File|Directory] [-Value <texto>] [-Force]', 'New-Item -ItemType Directory Proyectos']);

def('mkdir', ['md'], { p: ['Path'], s: ['Force'], pos: ['Path'] }, (ctx, a) => P['New-Item'].fn(ctx, { Path: a.Path, ItemType: 'Directory', Force: a.Force }),
  ['Crea una carpeta (atajo de New-Item -ItemType Directory).', 'mkdir <ruta>', 'mkdir Proyectos\\Web']);

def('Remove-Item', ['rm', 'del', 'erase', 'ri', 'rd', 'rmdir'], { p: ['Path'], s: ['Recurse', 'Force'], pos: ['Path'], pipe: true }, (ctx, a) => {
  if (!a.Path) throw new PsErr('Remove-Item', 'Falta el argumento del parámetro Path.');
  for (const p of a.Path.split(',')) {
    for (const m of globPs(ctx, 'Remove-Item', p.trim())) {
      const full = pstr(m.parts);
      if (!m.parts.length || inCwd(ctx, m.parts)) throw new PsErr('Remove-Item', `No se puede quitar el elemento ${full}: El proceso no tiene acceso al archivo '${full}' porque está siendo utilizado en otro proceso.`);
      const kill = () => delChild(parent(ctx.fs, m.parts), m.node.n);
      if (m.node.d && Object.keys(m.node.k).length && !a.Recurse) {
        ctx.o(`\nConfirmar\nEl elemento en ${full} tiene elementos secundarios y no se especificó el parámetro Recurse. Si continúa, se quitarán todos los elementos secundarios junto con el elemento. ¿Está seguro de que desea continuar?`);
        ctx.confirm('[S] Sí  [O] Sí a todo  [N] No  [T] No a todo  [?] Ayuda (el valor predeterminado es "S"): ', kill, true);
        return [];
      }
      kill();
    }
  }
  return [];
}, ['Borra archivos o carpetas.', 'Remove-Item [-Path] <ruta> [-Recurse] [-Force]', 'Remove-Item Practicas -Recurse']);

def('Get-Content', ['gc', 'cat', 'type'], { p: ['Path', 'TotalCount', 'Tail'], pos: ['Path'], a: { head: 'TotalCount', first: 'TotalCount' }, pipe: true }, (ctx, a) => {
  if (!a.Path) throw new PsErr('Get-Content', 'Falta el argumento del parámetro Path.');
  let out = [];
  for (const m of globPs(ctx, 'Get-Content', a.Path)) {
    if (m.node.d) throw new PsErr('Get-Content', `No se puede tener acceso a la ruta de acceso '${pstr(m.parts)}' porque es un directorio.`);
    out.push(...(m.node.b != null ? ['MZ\u0090\u0003\u0004\u00ff\u00ff\u00b8@'] : textLines(m.node.x)));
  }
  if (a.TotalCount) out = out.slice(0, +a.TotalCount);
  if (a.Tail) out = out.slice(-a.Tail);
  return out;
}, ['Muestra el contenido de un archivo, línea a línea.', 'Get-Content [-Path] <ruta> [-TotalCount <n>] [-Tail <n>]', 'Get-Content Documentos\\tareas.txt -Tail 2']);

function setContent(cmd, append) {
  return (ctx, a, input) => {
    if (!a.Path) throw new PsErr(cmd, 'Falta el argumento del parámetro Path.');
    const lines = a.Value != null ? [a.Value] : toText(input).filter((l, i, L) => !(l === '' && (i === 0 || i === L.length - 1)));
    const parts = resolve(ctx.fr.cwd, a.Path);
    const ex = parts && walk(ctx.fs, parts);
    let pre = '';
    if (append && ex && !ex.d && ex.x && !ex.x.endsWith('\n')) pre = '\n';
    const err = parts ? writeFile(ctx.fs, parts, pre + (lines.length ? lines.join('\n') + '\n' : ''), append) : 'nopath';
    if (err === 'ro') throw new PsErr(cmd, `Acceso denegado al escribir en '${pstr(parts)}': el archivo es de solo lectura.`);
    if (err === 'isdir') throw new PsErr(cmd, `No se puede tener acceso a la ruta de acceso '${pstr(parts)}' porque es un directorio.`);
    if (err) throw new PsErr(cmd, `No se encuentra una parte de la ruta de acceso '${parts ? pstr(parts) : a.Path}'.`);
    return [];
  };
}
def('Set-Content', ['sc'], { p: ['Path', 'Value'], pos: ['Path', 'Value'] }, setContent('Set-Content', false), ['Escribe texto en un archivo (lo reemplaza).', 'Set-Content [-Path] <ruta> [-Value] <texto>', 'Set-Content notas.txt "Hola mundo"']);
def('Add-Content', ['ac'], { p: ['Path', 'Value'], pos: ['Path', 'Value'] }, setContent('Add-Content', true), ['Añade texto al final de un archivo.', 'Add-Content [-Path] <ruta> [-Value] <texto>', 'Add-Content notas.txt "Otra línea"']);
def('Out-File', [], { p: ['FilePath', 'Encoding'], s: ['Append', 'NoClobber'], pos: ['FilePath'], a: { path: 'FilePath' } }, (ctx, a, input) => {
  if (!a.FilePath) throw new PsErr('Out-File', 'Falta el argumento del parámetro FilePath.');
  const before = ctx.out.length;
  writeOut(ctx, a.FilePath, toText(input), a.Append);
  if (ctx.out.length > before) { ctx.out.length = before; throw new PsErr('Out-File', `No se encuentra una parte de la ruta de acceso '${a.FilePath}'.`); }
  return [];
}, ['Guarda en un archivo lo que llega por la tubería, tal como se vería en pantalla.', 'comando | Out-File [-FilePath] <ruta> [-Append]', 'Get-Process | Out-File procesos.txt']);

function copyMove(cmd, move) {
  return (ctx, a) => {
    if (!a.Path) throw new PsErr(cmd, 'Falta el argumento del parámetro Path.');
    const src = globPs(ctx, cmd, a.Path);
    const dparts = resolve(ctx.fr.cwd, a.Destination || '.');
    if (!dparts) throw new PsErr(cmd, 'No se encuentra la unidad de destino.');
    const dn = walk(ctx.fs, dparts);
    for (const s of src) {
      let target, name;
      if (dn && dn.d) { target = dn; name = s.node.n; }
      else { target = parent(ctx.fs, dparts); name = dparts[dparts.length - 1]; if (!target || !target.d) throw new PsErr(cmd, `No se encuentra una parte de la ruta de acceso '${pstr(dparts)}'.`); }
      const tParts = dn && dn.d ? [...dparts, name] : dparts;
      if (s.node.d && startsWith(tParts, s.parts)) throw new PsErr(cmd, `No se puede ${move ? 'mover' : 'copiar'} el elemento ${pstr(s.parts)} dentro de sí mismo.`);
      const ex = target.k[lc(name)];
      if (ex === s.node) throw new PsErr(cmd, `No se puede sobrescribir el elemento ${pstr(s.parts)} consigo mismo.`);
      if (ex && (move || ex.d !== s.node.d) && !a.Force) throw new PsErr(cmd, 'No se puede crear un archivo que ya existe.');
      if (move) {
        if (inCwd(ctx, s.parts)) throw new PsErr(cmd, `El proceso no tiene acceso a '${pstr(s.parts)}' porque está siendo utilizado en otro proceso.`);
        delChild(parent(ctx.fs, s.parts), s.node.n); s.node.n = name; addChild(target, s.node);
      } else {
        const c = s.node.d && !a.Recurse ? D(name) : Object.assign(clone(s.node), { n: name });
        addChild(target, c);
      }
    }
    return [];
  };
}
def('Copy-Item', ['copy', 'cp', 'cpi'], { p: ['Path', 'Destination'], s: ['Recurse', 'Force'], pos: ['Path', 'Destination'], pipe: true }, copyMove('Copy-Item', false), ['Copia archivos o carpetas (para carpetas con contenido usa -Recurse).', 'Copy-Item [-Path] <origen> [-Destination] <destino> [-Recurse]', 'Copy-Item notas.txt copia.txt']);
def('Move-Item', ['move', 'mv', 'mi'], { p: ['Path', 'Destination'], s: ['Force'], pos: ['Path', 'Destination'], pipe: true }, copyMove('Move-Item', true), ['Mueve archivos o carpetas.', 'Move-Item [-Path] <origen> [-Destination] <destino>', 'Move-Item notas.txt Documentos']);
def('Rename-Item', ['ren', 'rni'], { p: ['Path', 'NewName'], pos: ['Path', 'NewName'] }, (ctx, a) => {
  if (!a.Path || !a.NewName) throw new PsErr('Rename-Item', 'Faltan argumentos. Ejemplo: Rename-Item viejo.txt nuevo.txt');
  if (/[\\/:]/.test(a.NewName)) throw new PsErr('Rename-Item', 'No se puede cambiar el nombre porque el destino especificado representa una ruta de acceso o un dispositivo.');
  const parts = resolve(ctx.fr.cwd, a.Path), n = parts && walk(ctx.fs, parts);
  if (!n || !parts.length) throw new PsErr('Rename-Item', `No se puede cambiar el nombre porque el elemento en '${a.Path}' no existe.`);
  const par = parent(ctx.fs, parts), ex = par.k[lc(a.NewName)];
  if (ex && ex !== n) throw new PsErr('Rename-Item', 'No se puede crear un archivo que ya existe.');
  delChild(par, n.n); n.n = a.NewName; addChild(par, n);
  return [];
}, ['Cambia el nombre de un archivo o carpeta.', 'Rename-Item [-Path] <ruta> [-NewName] <nombre>', 'Rename-Item copia.txt respaldo.txt']);

def('Test-Path', [], { p: ['Path', 'PathType'], pos: ['Path'] }, (ctx, a) => {
  const r = a.Path ? glob(ctx.fs, ctx.fr.cwd, a.Path) || [] : [];
  const t = lc(a.PathType || 'any');
  return [r.some(m => t === 'any' || (t === 'container') === !!m.node.d)];
}, ['Dice si una ruta existe (True o False).', 'Test-Path [-Path] <ruta> [-PathType Leaf|Container]', 'Test-Path Documentos\\tareas.txt']);

def('Write-Output', ['echo', 'write'], { p: [], rest: true }, (ctx, a) => a._rest.map(v => (v !== '' && !isNaN(v) ? +v : v)), ['Envía texto a la tubería (o a la pantalla).', 'Write-Output <texto>', 'Write-Output "Hola"']);
def('Write-Host', [], { p: ['ForegroundColor', 'BackgroundColor', 'Separator'], s: ['NoNewline'], rest: true, a: { fore: 'ForegroundColor', fg: 'ForegroundColor' } }, (ctx, a) => {
  const c = a.ForegroundColor && PS_COLORS[lc(a.ForegroundColor)];
  if (a.ForegroundColor && c == null) throw new PsErr('Write-Host', `No se puede convertir el valor "${a.ForegroundColor}" en el tipo "System.ConsoleColor". Prueba Red, Green, Yellow, Cyan...`);
  ctx.o(a._rest.join(a.Separator == null ? ' ' : a.Separator), c != null ? { fg: '#' + PAL[c] } : undefined);
  return [];
}, ['Escribe texto en pantalla, opcionalmente en color.', 'Write-Host <texto> [-ForegroundColor <color>]', 'Write-Host "Listo" -ForegroundColor Green']);
def('Clear-Host', ['cls', 'clear'], { p: [] }, ctx => { C.cls(ctx); return []; }, ['Borra la pantalla.', 'Clear-Host', 'cls']);
def('Get-Date', [], { p: ['Format'], s: [] }, (ctx, a) => {
  const d = new Date();
  if (!a.Format) return [longDate(d)];
  return [a.Format.replace(/yyyy|MM|dd|HH|mm|ss/g, t => ({ yyyy: d.getFullYear(), MM: pad(d.getMonth() + 1), dd: pad(d.getDate()), HH: pad(d.getHours()), mm: pad(d.getMinutes()), ss: pad(d.getSeconds()) })[t])];
}, ['Muestra la fecha y la hora.', 'Get-Date [-Format <formato>]', 'Get-Date -Format "dd/MM/yyyy HH:mm"']);
def('Get-Process', ['ps', 'gps'], { p: ['Name', 'Id'], pos: ['Name'] }, (ctx, a) => {
  let r = procRows(ctx.st);
  if (a.Id != null) { r = r.filter(x => x.Id === +a.Id); if (!r.length) throw new PsErr('Get-Process', `No se encuentra ningún proceso con un identificador de ${a.Id}.`); }
  if (a.Name) { const re = wildRe(a.Name); r = r.filter(x => re.test(x.ProcessName)); if (!r.length && !hasWild(a.Name)) throw new PsErr('Get-Process', `No se encuentra ningún proceso con el nombre "${a.Name}". Compruebe el nombre del proceso y vuelva a llamar al cmdlet.`); }
  return r;
}, ['Lista los procesos en ejecución (simulados).', 'Get-Process [[-Name] <nombre>] [-Id <n>]', 'Get-Process | Sort-Object WS -Descending | Select-Object -First 5']);
def('Get-Service', ['gsv'], { p: ['Name'], pos: ['Name'] }, (ctx, a) => {
  let r = svcRows(ctx.st);
  if (a.Name) { const re = wildRe(a.Name); r = r.filter(x => re.test(x.Name) || re.test(x.DisplayName)); if (!r.length && !hasWild(a.Name)) throw new PsErr('Get-Service', `No se encuentra ningún servicio con el nombre de servicio '${a.Name}'.`); }
  return r;
}, ['Lista los servicios (simulados).', 'Get-Service [[-Name] <nombre>]', 'Get-Service | Where-Object Status -eq Running']);
def('Get-Command', ['gcm'], { p: ['Name'], pos: ['Name'] }, (ctx, a) => {
  const re = a.Name ? wildRe(a.Name) : null;
  const rows = [...Object.keys(PS_ALIAS).map(k => ['Alias', `${k} -> ${PS_ALIAS[k]}`, k]), ...Object.keys(P).map(n => [n === 'mkdir' ? 'Function' : 'Cmdlet', n, n])]
    .filter(r => !re || re.test(r[2])).sort((x, y) => x[0].localeCompare(y[0]) || x[2].localeCompare(y[2]));
  if (!rows.length && a.Name && !hasWild(a.Name)) throw new PsErr('Get-Command', `El término '${a.Name}' no se reconoce como nombre de un cmdlet, función, archivo de script o programa ejecutable.`);
  return rows.map(([CommandType, Name]) => ({ T: 'row', cols: ['CommandType', 'Name'], CommandType, Name }));
}, ['Lista los comandos disponibles.', 'Get-Command [[-Name] <patrón>]', 'Get-Command *-Item']);
def('Get-Alias', ['gal'], { p: ['Name'], pos: ['Name'] }, (ctx, a) => {
  const re = a.Name ? wildRe(a.Name) : null;
  return Object.keys(PS_ALIAS).filter(k => !re || re.test(k)).sort().map(k => ({ T: 'row', cols: ['CommandType', 'Name'], CommandType: 'Alias', Name: `${k} -> ${PS_ALIAS[k]}` }));
}, ['Lista los alias (nombres cortos) de los cmdlets.', 'Get-Alias [[-Name] <alias>]', 'Get-Alias dir']);
def('Get-Help', ['help', 'man'], { p: ['Name'], s: ['Examples', 'Full', 'Detailed'], pos: ['Name'] }, (ctx, a) => {
  if (!a.Name) {
    return ['', 'TEMA', '    Ayuda del simulador de PowerShell', '', 'DESCRIPCIÓN', '    Escribe Get-Help <cmdlet> para ver cómo se usa uno. Cmdlets disponibles:', '',
      ...Object.keys(P).map(n => '    ' + n.padEnd(16) + P[n].help[0]), '', '    Get-Alias muestra los nombres cortos (cd, ls, cat...).', '    La tubería | pasa objetos de un cmdlet al siguiente.', '',
      'BUCLES Y CONDICIONES', '    foreach ($i in 1..3) { "Vuelta $i" }', '    for ($i = 0; $i -lt 3; $i++) { $i }', '    $n = 3; while ($n -gt 0) { $n; $n-- }', '    $n = 1; do { $n; $n++ } until ($n -gt 3)', '    if ($n -gt 2) { "grande" } elseif ($n -eq 2) { "dos" } else { "pequeño" }', '    break sale del bucle; continue pasa a la siguiente vuelta.', '    Get-ChildItem | ForEach-Object { $_.Name }', ''];
  }
  const name = PS_ALIAS[lc(a.Name)] || Object.keys(P).find(n => lc(n) === lc(a.Name));
  if (!name) throw new PsErr('Get-Help', `Get-Help no encuentra ayuda para el tema "${a.Name}".`);
  const [syn, sx, ex] = P[name].help, al = Object.keys(PS_ALIAS).filter(k => PS_ALIAS[k] === name);
  return ['', 'NOMBRE', '    ' + name, '', 'SINOPSIS', '    ' + syn, '', 'SINTAXIS', '    ' + sx, '', 'ALIAS', '    ' + (al.join(', ') || 'Ninguno'), '', 'EJEMPLO', '    PS C:\\> ' + ex, ''];
}, ['Muestra la ayuda de un cmdlet.', 'Get-Help [[-Name] <cmdlet>]', 'Get-Help Copy-Item']);
def('Get-History', ['h', 'history', 'ghy'], { p: [] }, ctx => ctx.se.hist.map((CommandLine, i) => ({ T: 'row', cols: ['Id', 'CommandLine'], Id: i + 1, CommandLine })), ['Muestra los comandos que has escrito.', 'Get-History', 'Get-History']);
def('Test-Connection', [], { p: ['ComputerName', 'Count'], pos: ['ComputerName'], a: { cn: 'ComputerName' } }, (ctx, a) => {
  const h = a.ComputerName;
  if (!h) throw new PsErr('Test-Connection', 'Falta el argumento del parámetro ComputerName.');
  const t = TOPO.ping(h, redDe(ctx.st), Math.min(10, +a.Count || 4));
  if (t.error) throw new PsErr('Test-Connection', `Error de prueba de conexión con el equipo '${h}': No se puede resolver el nombre de destino.`);
  const ok = t.respuestas.filter(x => x.ok);
  if (!ok.length) throw new PsErr('Test-Connection', `Error de prueba de conexión con el equipo '${h}': Se agotó el tiempo de espera de la solicitud.`);
  return ok.map(x => ({ T: 'row', cols: ['Source', 'Destination', 'IPV4Address', 'Bytes', 'Time(ms)'], Source: HOST, Destination: h, IPV4Address: t.ip, Bytes: 32, 'Time(ms)': t.ip.startsWith('127.') ? 0 : x.ms }));
}, ['Comprueba la conexión con otro equipo (simulado).', 'Test-Connection [-ComputerName] <equipo> [-Count <n>]', 'Test-Connection google.com -Count 2']);
def('Resolve-DnsName', [], { p: ['Name', 'Type'], pos: ['Name'] }, (ctx, a) => {
  const n = a.Name;
  if (!n) throw new PsErr('Resolve-DnsName', 'Falta el argumento del parámetro Name.');
  const c = TOPO.consulta(n, redDe(ctx.st));
  if (!c.ok) throw new PsErr('Resolve-DnsName', c.motivo === 'dns'
    ? `Resolve-DnsName : No se puede contactar con el servidor DNS ${TOPO.DNS.ip}.`
    : `Resolve-DnsName : No se ha podido resolver el nombre '${n}': No existe el dominio.`);
  return [{ T: 'row', cols: ['Name', 'Type', 'TTL', 'Section', 'IPAddress'], Name: c.nombre, Type: 'A', TTL: 3600, Section: 'Answer', IPAddress: c.ip }];
}, ['Resuelve un nombre de equipo o dominio con el DNS.', 'Resolve-DnsName [-Name] <nombre>', 'Resolve-DnsName www.ejemplo.es']);
// ---------- cmdlets nuevos de PowerShell ----------
def('Get-FileHash', [], { p: ['Path', 'Algorithm'], pos: ['Path'] }, (ctx, a) => {
  if (!a.Path) throw new PsErr('Get-FileHash', 'Falta el argumento del parámetro Path.');
  const alg = String(a.Algorithm || 'SHA256').toUpperCase();
  if (alg !== 'SHA256') throw new PsErr('Get-FileHash', `El algoritmo '${a.Algorithm}' no está disponible en el simulador (usa SHA256).`);
  return globPs(ctx, 'Get-FileHash', a.Path).filter(m => !m.node.d).map(m => ({
    T: 'row', cols: ['Algorithm', 'Hash', 'Path'],
    Algorithm: 'SHA256', Hash: HERR.sha256(m.node.x).toUpperCase(), Path: pstr(canon(ctx.fs, m.parts)),
  }));
}, ['Calcula la huella (hash) de un archivo. En el simulador solo está SHA256.', 'Get-FileHash [-Path] <ruta> [-Algorithm SHA256]', 'Get-FileHash Documentos\\apuntes.txt', 'Get-FileHash Documentos\\apuntes.txt -Algorithm SHA256']);

def('Get-ComputerInfo', [], { p: [], pos: [] }, () => [{
  T: 'list', cols: ['CsName', 'WindowsProductName', 'WindowsVersion', 'OsArchitecture', 'CsNumberOfLogicalProcessors', 'CsTotalPhysicalMemory'],
  CsName: HOST, WindowsProductName: 'Windows 11 Pro', WindowsVersion: '23H2', OsArchitecture: '64-bit',
  CsNumberOfLogicalProcessors: 8, CsTotalPhysicalMemory: 17179869184,
}], ['Muestra información del equipo (resumen simulado).', 'Get-ComputerInfo', 'Get-ComputerInfo | Select-Object CsName, WindowsProductName']);

def('Get-PSDrive', ['gdr'], { p: ['Name'], pos: ['Name'] }, (ctx, a) => {
  if (a.Name && !/^c:?$/i.test(String(a.Name))) throw new PsErr('Get-PSDrive', `No se encuentra la unidad. No existe ninguna unidad con el nombre '${a.Name}'.`);
  return [{
    T: 'row', cols: ['Name', 'Used (GB)', 'Free (GB)', 'Provider', 'Root', 'CurrentLocation'],
    Name: 'C', 'Used (GB)': 238.2, 'Free (GB)': +(FREE / 1073741824).toFixed(1),
    Provider: 'FileSystem', Root: 'C:\\', CurrentLocation: ctx.fr.cwd.join('\\'),
  }];
}, ['Muestra las unidades y su espacio. En el simulador solo existe la unidad C:.', 'Get-PSDrive [-Name] C', 'Get-PSDrive']);

def('Get-NetIPAddress', [], { p: [], pos: [] }, ctx => {
  const cols = ['IPAddress', 'InterfaceAlias', 'AddressFamily', 'PrefixLength'];
  const filas = [{ T: 'row', cols, IPAddress: '127.0.0.1', InterfaceAlias: 'Loopback Pseudo-Interface 1', AddressFamily: 'IPv4', PrefixLength: 8 }];
  if (redDe(ctx.st).interfaz) filas.push({ T: 'row', cols, IPAddress: TOPO.LOCAL_IP, InterfaceAlias: 'Ethernet', AddressFamily: 'IPv4', PrefixLength: 24 });
  return filas;
}, ['Muestra las direcciones IP del equipo.', 'Get-NetIPAddress', 'Get-NetIPAddress -AddressFamily IPv4']);

def('Test-NetConnection', ['tnc'], { p: ['ComputerName', 'Port'], pos: ['ComputerName'], a: { cn: 'ComputerName' } }, (ctx, a) => {
  const h = a.ComputerName;
  if (!h) throw new PsErr('Test-NetConnection', 'Falta el argumento del parámetro ComputerName.');
  const red = redDe(ctx.st);
  const r = TOPO.resolver(String(h), red);
  const ip = r.ok ? r.ip : null;
  const eco = ip ? TOPO.respuesta(ip, red, 0) : { ok: false };
  const o = {
    T: 'list', cols: ['ComputerName', 'RemoteAddress', 'InterfaceAlias', 'SourceAddress', 'PingSucceeded', 'PingReplyDetails (RTT)'],
    ComputerName: String(h), RemoteAddress: ip || '', InterfaceAlias: 'Ethernet', SourceAddress: TOPO.LOCAL_IP,
    PingSucceeded: eco.ok ? 'True' : 'False', 'PingReplyDetails (RTT)': eco.ok ? `${eco.ms} ms` : '',
  };
  if (a.Port != null) {
    const puerto = +a.Port;
    const lab = ip && LAB.HOSTS.find(x => x.ip === ip);
    const abierto = lab
      ? !!(lab.activo && lab.puertos.some(p => p.p === puerto) && TOPO.alcanzable(ip, red))
      : !!(eco.ok && [80, 443].includes(puerto));
    o.cols = [...o.cols, 'TcpTestSucceeded'];
    o.TcpTestSucceeded = abierto ? 'True' : 'False';
  }
  return [o];
}, ['Comprueba la conexión con un equipo; con -Port prueba un puerto TCP (simulado).', 'Test-NetConnection [-ComputerName] <equipo> [-Port <n>]', 'Test-NetConnection google.com', 'Test-NetConnection -ComputerName 192.168.56.10 -Port 80']);

def('Get-NetTCPConnection', [], { p: ['State'], pos: [] }, (ctx, a) => {
  const cols = ['LocalAddress', 'LocalPort', 'RemoteAddress', 'RemotePort', 'State'];
  const corta = s => { const i = s.lastIndexOf(':'); return [s.slice(0, i), +s.slice(i + 1)]; };
  if (a.State && !/^established$/i.test(String(a.State))) return [];
  return TOPO.conexiones(redDe(ctx.st)).map(c => {
    const [la, lp] = corta(c.local), [ra, rp] = corta(c.remota);
    return { T: 'row', cols, LocalAddress: la, LocalPort: lp, RemoteAddress: ra, RemotePort: rp, State: 'Established' };
  });
}, ['Muestra las conexiones TCP establecidas (simulado).', 'Get-NetTCPConnection [-State Established]', 'Get-NetTCPConnection -State Established']);

def('Invoke-RestMethod', ['irm'], { p: ['Uri'], pos: ['Uri'], a: { uri: 'Uri' } }, (ctx, a) => {
  if (!a.Uri) throw new PsErr('Invoke-RestMethod', 'Falta el argumento del parámetro Uri.');
  const r = LAB.peticion(String(a.Uri), { desdeLab: false, dns: redDe(ctx.st).dns });
  if (!r.ok) throw new PsErr('Invoke-RestMethod', `No es posible conectar con el servidor remoto: ${r.error.replace(/^curl: \(\d+\) /, '')}`);
  return r.cuerpo.replace(/\n$/, '');
}, ['Pide un recurso web y devuelve su contenido (texto o HTML, sin convertir JSON). Desde el PC no hay ruta a la red del laboratorio.', 'Invoke-RestMethod [-Uri] <url>', 'Invoke-RestMethod http://web01']);

// Archivos comprimidos simulados: el .zip guarda las entradas en el formato de core/herramientas.js.
def('Compress-Archive', [], { p: ['Path', 'DestinationPath'], s: ['Force'], pos: ['Path'] }, (ctx, a) => {
  if (!a.Path) throw new PsErr('Compress-Archive', 'Falta el argumento del parámetro Path.');
  if (!a.DestinationPath) throw new PsErr('Compress-Archive', 'Falta el argumento del parámetro DestinationPath.');
  const destino = resolve(ctx.fr.cwd, String(a.DestinationPath));
  if (!destino) throw new PsErr('Compress-Archive', 'No se encuentra la unidad especificada.');
  if (walk(ctx.fs, destino) && !a.Force) throw new PsErr('Compress-Archive', `El archivo '${a.DestinationPath}' ya existe. Use -Force para sobrescribirlo.`);
  const entradas = [];
  const recoge = (nodo, ruta) => {
    entradas.push({ ruta, d: nodo.d ? 1 : 0, x: nodo.d ? '' : nodo.x });
    if (nodo.d) for (const h of kids(nodo)) recoge(h, ruta + '/' + h.n);
  };
  for (const m of globPs(ctx, 'Compress-Archive', a.Path)) recoge(m.node, m.node.n);
  if (writeFile(ctx.fs, destino, HERR.empaquetar(entradas), false)) throw new PsErr('Compress-Archive', `No se puede crear el archivo '${a.DestinationPath}'.`);
  return [];
}, ['Crea un archivo .zip con los elementos indicados (en el simulador el zip es un formato propio, no se abre fuera).', 'Compress-Archive [-Path] <rutas> -DestinationPath <archivo.zip> [-Force]', 'Compress-Archive -Path Documentos -DestinationPath copia.zip']);

def('Expand-Archive', [], { p: ['Path', 'DestinationPath'], s: ['Force'], pos: ['Path'] }, (ctx, a) => {
  if (!a.Path) throw new PsErr('Expand-Archive', 'Falta el argumento del parámetro Path.');
  const origen = globPs(ctx, 'Expand-Archive', a.Path).filter(m => !m.node.d)[0];
  if (!origen) throw new PsErr('Expand-Archive', `No se encuentra el archivo '${a.Path}'.`);
  const entradas = HERR.leerArchivo(origen.node.x);
  if (!entradas) throw new PsErr('Expand-Archive', `El archivo '${a.Path}' no es un archivo comprimido válido.`);
  const dest = resolve(ctx.fr.cwd, a.DestinationPath ? String(a.DestinationPath) : '.');
  if (!dest) throw new PsErr('Expand-Archive', 'No se encuentra la unidad especificada.');
  const destinos = entradas.map(x => ({ x, partes: [...dest, ...x.ruta.split('/')] }));
  if (!a.Force) {
    const choca = destinos.find(d => !d.x.d && walk(ctx.fs, d.partes));
    if (choca) throw new PsErr('Expand-Archive', `El archivo '${pstr(canon(ctx.fs, choca.partes))}' ya existe. Use -Force para sobrescribirlo.`);
  }
  for (const { x, partes } of destinos) {
    if (x.d) { mkdirp(ctx.fs, partes); continue; }
    mkdirp(ctx.fs, partes.slice(0, -1));
    if (writeFile(ctx.fs, partes, x.x, false)) throw new PsErr('Expand-Archive', `No se puede escribir '${x.ruta}'.`);
  }
  return [];
}, ['Extrae un archivo .zip (simulado) en una carpeta.', 'Expand-Archive [-Path] <archivo.zip> [-DestinationPath <carpeta>] [-Force]', 'Expand-Archive -Path copia.zip -DestinationPath restaurada']);

def('Get-Acl', [], { p: ['Path'], pos: ['Path'] }, (ctx, a) => {
  if (!a.Path) throw new PsErr('Get-Acl', 'Falta el argumento del parámetro Path.');
  return globPs(ctx, 'Get-Acl', a.Path).map(m => {
    const sistema = m.parts[0] === 'Windows';
    const ro = !!m.node.ro;
    return {
      T: 'list', cols: ['Path', 'Owner', 'Access'],
      Path: 'Microsoft.PowerShell.Core\\FileSystem::' + pstr(canon(ctx.fs, m.parts)),
      Owner: sistema ? 'NT AUTHORITY\\SYSTEM' : `${HOST}\\${USER}`,
      Access: `BUILTIN\\Administradores Allow FullControl; ${HOST}\\${USER} Allow ${ro ? 'ReadAndExecute' : 'Modify, Synchronize'}`,
    };
  });
}, ['Muestra los permisos (ACL) de un archivo o carpeta. Solo lectura: el simulador no cambia permisos con Set-Acl.', 'Get-Acl [-Path] <ruta>', 'Get-Acl Documentos\\apuntes.txt']);

// Servicios: cambian el estado guardado en el disco (lo comparten CMD y PowerShell).
const svcCambia = (cmd, estado) => (ctx, a) => {
  if (!a.Name) throw new PsErr(cmd, 'Falta el nombre del servicio (-Name).');
  const s = buscaSvc(a.Name);
  if (!s) throw new PsErr(cmd, `No se encuentra ningún servicio con el nombre de servicio '${a.Name}'.`);
  svcDe(ctx.st)[s[1]].estado = estado;
  return [];
};
def('Start-Service', ['sasv'], { p: ['Name'], pos: ['Name'] }, svcCambia('Start-Service', 'Running'), ['Inicia un servicio detenido.', 'Start-Service [-Name] <nombre>', 'Start-Service Spooler']);
def('Stop-Service', ['spsv'], { p: ['Name'], s: ['Force'], pos: ['Name'] }, svcCambia('Stop-Service', 'Stopped'), ['Detiene un servicio en ejecución.', 'Stop-Service [-Name] <nombre>', 'Stop-Service Spooler']);
def('Restart-Service', [], { p: ['Name'], s: ['Force'], pos: ['Name'] }, svcCambia('Restart-Service', 'Running'), ['Reinicia un servicio (lo detiene y lo vuelve a iniciar).', 'Restart-Service [-Name] <nombre>', 'Restart-Service Spooler']);
// Cuentas locales.
def('Get-LocalUser', ['glu'], { p: ['Name'], pos: ['Name'] }, (ctx, a) => {
  const u = usrDe(ctx.st);
  let r = USUARIOS.map(([Name, , Description]) => ({ T: 'row', cols: ['Name', 'Enabled', 'Description'], Name, Enabled: u[Name].activa, Description }));
  if (a.Name) { const re = wildRe(a.Name); r = r.filter(x => re.test(x.Name)); if (!r.length && !hasWild(a.Name)) throw new PsErr('Get-LocalUser', `No se encontró el usuario ${a.Name}.`); }
  return r;
}, ['Lista las cuentas de usuario locales y si están activas.', 'Get-LocalUser [[-Name] <nombre>]', 'Get-LocalUser | Where-Object Enabled -eq $false']);
const usrCambia = (cmd, activa) => (ctx, a) => {
  const r = a.Name && buscaUsr(a.Name);
  if (!r) throw new PsErr(cmd, `No se encontró el usuario ${a.Name || ''}.`);
  usrDe(ctx.st)[r[0]].activa = activa;
  return [];
};
def('Enable-LocalUser', [], { p: ['Name'], pos: ['Name'] }, usrCambia('Enable-LocalUser', true), ['Activa una cuenta de usuario local.', 'Enable-LocalUser [-Name] <nombre>', 'Enable-LocalUser -Name Ana']);
def('Disable-LocalUser', [], { p: ['Name'], pos: ['Name'] }, usrCambia('Disable-LocalUser', false), ['Desactiva una cuenta de usuario local.', 'Disable-LocalUser [-Name] <nombre>', 'Disable-LocalUser -Name Ana']);
def('Clear-DnsClientCache', [], {}, ctx => { redDe(ctx.st).cacheDns = true; return []; }, ['Vacía la caché DNS de este equipo (como ipconfig /flushdns).', 'Clear-DnsClientCache', 'Clear-DnsClientCache']);
def('Stop-Process', [], { p: ['Name', 'Id'], s: ['Force'], pos: ['Name'] }, (ctx, a) => {
  const st = ctx.st;
  const lista = PROC.filasWindows(st.procs);
  let objetivos;
  if (a.Id != null) objetivos = lista.filter(x => x.id === +a.Id);
  else if (a.Name) { const re = wildRe(a.Name); objetivos = lista.filter(x => re.test(x.nombre)); }
  else throw new PsErr('Stop-Process', 'Falta el argumento del parámetro Name o Id.');
  if (!objetivos.length) throw new PsErr('Stop-Process', a.Id != null
    ? `No se encuentra ningún proceso con un identificador de ${a.Id}.`
    : `No se encuentra ningún proceso con el nombre "${a.Name}". Compruebe el nombre del proceso y vuelva a llamar al cmdlet.`);
  const prot = objetivos.find(x => PROC.PROTEGIDOS_WIN.includes(x.nombre));
  if (prot) throw new PsErr('Stop-Process', `Acceso denegado: no se puede detener el proceso ${prot.nombre} (${prot.id}) porque es del sistema.`);
  const ids = new Set(objetivos.map(x => x.id));
  st.procs = lista.filter(x => !ids.has(x.id)).map(x => [x.nombre, x.id]);
  return [];
}, ['Detiene procesos en marcha (simulado). Los procesos del sistema no se pueden detener.', 'Stop-Process [-Name] <nombre> | -Id <n>', 'Stop-Process -Name notepad']);
def('Select-Object', ['select'], { p: ['Property', 'First', 'Last', 'Skip', 'ExpandProperty'], s: ['Unique'], pos: ['Property'] }, (ctx, a, input) => {
  let r = input || [];
  if (a.Skip) r = r.slice(+a.Skip);
  if (a.First) r = r.slice(0, +a.First);
  if (a.Last) r = r.slice(-a.Last);
  if (a.Unique) { const seen = new Set(); r = r.filter(o => { const k = fmtCell(o); return seen.has(k) ? false : seen.add(k); }); }
  if (a.ExpandProperty) return r.map(o => prop(o, a.ExpandProperty));
  if (a.Property) { const cols = a.Property.split(',').map(s => s.trim()).filter(Boolean); r = r.map(o => { const row = { T: 'row', cols }; cols.forEach(c => { row[c] = prop(o, c); }); return row; }); }
  return r;
}, ['Elige propiedades o los primeros/últimos elementos.', 'comando | Select-Object [-Property] <p1,p2> [-First <n>] [-Last <n>]', 'Get-ChildItem | Select-Object Name, Length']);
def('Sort-Object', ['sort'], { p: ['Property'], s: ['Descending', 'Unique'], pos: ['Property'] }, (ctx, a, input) => {
  const key = o => (a.Property ? prop(o, a.Property) : o && o.T === 'item' ? o.node.n : o);
  const r = [...(input || [])].sort((x, y) => { const A = key(x), B = key(y); return typeof A === 'number' && typeof B === 'number' ? A - B : fmtCell(A).localeCompare(fmtCell(B), 'es', { sensitivity: 'base' }); });
  if (a.Descending) r.reverse();
  return r;
}, ['Ordena los objetos.', 'comando | Sort-Object [[-Property] <propiedad>] [-Descending]', 'Get-ChildItem | Sort-Object Length -Descending']);
def('Where-Object', ['where', '?'], { raw: true }, (ctx, raw, input) => {
  let test;
  if (raw.length === 1 && raw[0].q === '{') { const body = raw[0].v.slice(1, -1); test = o => truthy(evalCond(ctx, body, o)); }
  else if (raw.length) { const [p, op, val] = raw.map(x => x.v); test = o => (op ? cmp(prop(o, p), op.replace(/^-/, ''), val) : truthy(prop(o, p))); }
  else throw new PsErr('Where-Object', 'Falta la condición. Ejemplo: Where-Object { $_.Length -gt 100 }');
  return (input || []).filter(test);
}, ['Filtra los objetos que cumplen una condición.', 'comando | Where-Object { $_.Propiedad -operador valor }', 'Get-ChildItem | Where-Object { $_.Name -like "*.txt" }']);
def('ForEach-Object', ['foreach', '%'], { raw: true }, (ctx, raw, input) => {
  if (!raw.length || raw[0].q !== '{') throw new PsErr('ForEach-Object', 'Falta el bloque. Ejemplo: ForEach-Object { $_.Name }');
  const body = raw[0].v.slice(1, -1), prev = ctx.cur, out = [];
  try { for (const o of input || []) { ctx.cur = o; if (iter(ctx, body, out)) break; } }
  finally { ctx.cur = prev; }
  return out;
}, ['Ejecuta un bloque para cada objeto que llega por la tubería; $_ es el objeto actual.', 'comando | ForEach-Object { instrucciones con $_ }', 'Get-ChildItem | ForEach-Object { $_.Name.ToUpper() }']);
def('Measure-Object', ['measure'], { p: ['Property'], s: ['Sum', 'Average', 'Maximum', 'Minimum', 'Line', 'Word', 'Character'], pos: ['Property'] }, (ctx, a, input) => {
  const r = input || [];
  if (a.Line || a.Word || a.Character) {
    const t = r.map(fmtCell), o = { T: 'list', cols: ['Lines', 'Words', 'Characters', 'Property'], Property: '' };
    o.Lines = a.Line ? t.length : ''; o.Words = a.Word ? t.join(' ').split(/\s+/).filter(Boolean).length : ''; o.Characters = a.Character ? t.join('').length : '';
    return [o];
  }
  const vals = a.Property ? r.map(o => prop(o, a.Property)).filter(v => typeof v === 'number') : r.filter(v => typeof v === 'number');
  const o = { T: 'list', cols: ['Count', 'Average', 'Sum', 'Maximum', 'Minimum', 'Property'], Count: r.length, Property: a.Property || '' };
  if (a.Sum) o.Sum = vals.reduce((x, y) => x + y, 0);
  if (a.Average) o.Average = vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : null;
  if (a.Maximum) o.Maximum = vals.length ? Math.max(...vals) : null;
  if (a.Minimum) o.Minimum = vals.length ? Math.min(...vals) : null;
  return [o];
}, ['Cuenta objetos y calcula sumas o medias.', 'comando | Measure-Object [[-Property] <p>] [-Sum] [-Average] [-Maximum] [-Minimum]', 'Get-ChildItem -File | Measure-Object Length -Sum']);
def('Select-String', ['sls'], { p: ['Pattern', 'Path'], s: ['SimpleMatch', 'CaseSensitive', 'NotMatch'], pos: ['Pattern', 'Path'] }, (ctx, a, input) => {
  if (!a.Pattern) throw new PsErr('Select-String', 'Falta el argumento del parámetro Pattern.');
  let re;
  try { re = new RegExp(a.SimpleMatch ? a.Pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : a.Pattern, a.CaseSensitive ? '' : 'i'); }
  catch (e) { throw new PsErr('Select-String', `El patrón de expresión regular ${a.Pattern} no es válido.`); }
  const hit = l => re.test(l) !== !!a.NotMatch, out = [];
  const files = a.Path ? globPs(ctx, 'Select-String', a.Path) : (input || []).filter(o => o && o.T === 'item');
  const rel = parts => (startsWith(parts, ctx.fr.cwd) ? parts.slice(ctx.fr.cwd.length).join('\\') : pstr(parts));
  for (const f of files) if (!f.node.d) textLines(f.node.x).forEach((l, i) => { if (hit(l)) out.push(`${rel(f.parts)}:${i + 1}:${l}`); });
  if (!a.Path) (input || []).filter(o => !(o && o.T === 'item')).forEach(o => { const t = fmtCell(o); if (hit(t)) out.push(t); });
  return out;
}, ['Busca texto en archivos o en lo que llega por la tubería.', 'Select-String [-Pattern] <texto> [[-Path] <ruta>]', 'Select-String viernes Documentos\\*.txt']);
def('Format-List', ['fl'], { p: ['Property'], pos: ['Property'] }, (ctx, a, input) => (input || []).map(toList), ['Muestra cada objeto como lista de propiedades.', 'comando | Format-List', 'Get-ChildItem Documentos | Format-List']);
def('Format-Table', ['ft'], { p: ['Property'], s: ['AutoSize'], pos: ['Property'] }, (ctx, a, input) => (a.Property ? P['Select-Object'].fn(ctx, { Property: a.Property, _rest: [] }, input) : input || []), ['Muestra los objetos como tabla.', 'comando | Format-Table [<propiedades>]', 'Get-Process | Format-Table ProcessName, Id']);
def('Out-Host', ['oh'], { p: [] }, (ctx, a, input) => input || [], ['Muestra la salida en pantalla.', 'comando | Out-Host', 'Get-Date | Out-Host']);

const PS_EXT = ['net', 'ipconfig', 'ping', 'whoami', 'hostname', 'tasklist', 'systeminfo', 'tracert', 'nslookup', 'netstat', 'attrib',
  'taskkill', 'findstr', 'fc', 'icacls', 'certutil', 'xcopy', 'robocopy', 'wmic', 'curl'];

function runPsLine(ctx, line) {
  for (const { s } of splitTop(line, [';'], true)) {
    const t = s.trim();
    if (!t || t.startsWith('#')) continue;
    // $? indica si la última sentencia fue bien; $LASTEXITCODE, el código de un comando externo (ping, tracert...).
    ctx.err = false;
    let ok = true;
    try { runPsStatement(ctx, t); ok = !ctx.err; }
    catch (er) {
      if (!(er instanceof PsErr)) throw er;
      ok = false;
      const first = splitTop(t, ['|'], true)[0].s.trim();
      ctx.e(`${er.cmd ? er.cmd + ' : ' : ''}${er.msg}\nEn línea: 1 Carácter: 1\n+ ${t}\n+ ${'~'.repeat(Math.max(1, first.length))}`);
      if (er.sug) ctx.o(er.sug);
    }
    ctx.st.exito = ok;
    if (PS_EXT.includes(lc(t.split(/\s+/)[0]))) ctx.st.codigoExterno = ok ? 0 : 1;
    if (ctx.exit || ctx.push || ctx.fr.pending) break;
  }
}
class LoopCtl { constructor(k) { this.k = k; } }
function runPsStatement(ctx, t) {
  const out = [];
  try { runStatement(ctx, t, out); }
  catch (e) { if (!(e instanceof LoopCtl)) throw e; } // break/continue fuera de un bucle: se ignora
  finally { fmtLines(out).forEach(l => ctx.o(l)); }
}
const stopped = ctx => ctx.exit || ctx.push || ctx.fr.pending;
const tick = ctx => { if ((ctx.steps = (ctx.steps || 0) + 1) > MAX_LOOP) throw new PsErr('', TOO_MANY); };
function runBlock(ctx, body, out = []) {
  for (const { s } of splitTop(body, [';'], true)) { const t = s.trim(); if (t) runStatement(ctx, t, out); if (stopped(ctx)) break; }
  return out;
}
// Una vuelta de bucle. Devuelve true si hay que salir (break o fin de sesión).
function iter(ctx, body, out) {
  tick(ctx);
  try { runBlock(ctx, body, out); } catch (e) { if (e instanceof LoopCtl) return e.k === 'break'; throw e; }
  return !!stopped(ctx);
}
// Contenido entre el símbolo de apertura en s[i] y su cierre, respetando comillas y anidación.
function takePair(s, i, o = '(', c = ')') {
  if (s[i] !== o) return null;
  let d = 0, q = null;
  for (let j = i; j < s.length; j++) {
    const ch = s[j];
    if (q) { if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") q = ch;
    else if (ch === o) d++;
    else if (ch === c && --d === 0) return { inner: s.slice(i + 1, j), end: j };
  }
  return null;
}
// palabra (cabecera) { cuerpo }
function loopParts(t, kw) {
  const m = new RegExp('^' + kw + '\\s*\\(', 'i').exec(t);
  if (!m) return null;
  const p = takePair(t, m[0].length - 1), rest = p ? t.slice(p.end + 1).trim() : '';
  const b = takePair(rest, 0, '{', '}');
  return b && !rest.slice(b.end + 1).trim() ? { head: p.inner, body: b.inner } : { bad: true };
}
const SYN = {
  foreach: 'Sintaxis de foreach: foreach ($elemento in $coleccion) { ... }',
  for: 'Sintaxis de for: for ($i = 0; $i -lt 5; $i++) { ... }',
  while: 'Sintaxis de while: while ($n -gt 0) { ... }',
  do: 'Sintaxis de do: do { ... } while (condición)   o   do { ... } until (condición)',
  if: 'Sintaxis de if: if (condición) { ... } elseif (condición) { ... } else { ... }',
};
function runIf(ctx, t, out) {
  let rest = t;
  for (;;) {
    const m = /^(?:if|elseif)\s*\(/i.exec(rest);
    if (!m) throw new PsErr('', SYN.if);
    const p = takePair(rest, m[0].length - 1), after = p ? rest.slice(p.end + 1).trim() : '';
    const b = takePair(after, 0, '{', '}');
    if (!b) throw new PsErr('', SYN.if);
    if (truthy(evalCond(ctx, p.inner))) return runBlock(ctx, b.inner, out);
    rest = after.slice(b.end + 1).trim();
    if (!rest) return out;
    if (/^elseif\b/i.test(rest)) continue;
    const e = /^else\s*/i.exec(rest), eb = e && takePair(rest, e[0].length, '{', '}');
    if (!eb || rest.slice(eb.end + 1).trim()) throw new PsErr('', SYN.if);
    return runBlock(ctx, eb.inner, out);
  }
}
function runStatement(ctx, t, out = []) {
  let lp, m;
  if (/^(break|continue)$/i.test(t)) throw new LoopCtl(lc(t));
  if (/^if\s*\(/i.test(t)) return runIf(ctx, t, out);
  if ((lp = loopParts(t, 'foreach'))) {
    const h = !lp.bad && /^\s*\$(\w+)\s+in\s+([\s\S]+)$/i.exec(lp.head);
    if (!h) throw new PsErr('', SYN.foreach);
    let coll = evalPs(ctx, h[2]);
    coll = Array.isArray(coll) ? coll : coll == null ? [] : [coll];
    for (const v of coll) { ctx.fr.vars[lc(h[1])] = v; if (iter(ctx, lp.body, out)) break; }
    return out;
  }
  if ((lp = loopParts(t, 'for'))) {
    const parts = lp.bad ? [] : splitTop(lp.head, [';'], true).map(x => x.s.trim());
    if (parts.length !== 3) throw new PsErr('', SYN.for);
    if (parts[0]) runStatement(ctx, parts[0]);
    while (!parts[1] || truthy(evalCond(ctx, parts[1]))) {
      if (iter(ctx, lp.body, out)) break;
      if (parts[2]) runStatement(ctx, parts[2]);
    }
    return out;
  }
  if ((lp = loopParts(t, 'while'))) {
    if (lp.bad || !lp.head.trim()) throw new PsErr('', SYN.while);
    while (truthy(evalCond(ctx, lp.head))) if (iter(ctx, lp.body, out)) break;
    return out;
  }
  if ((m = /^do\s*(?=\{)/i.exec(t))) {
    const b = takePair(t, m[0].length, '{', '}'), rest = b ? t.slice(b.end + 1).trim() : '';
    const k = /^(while|until)\s*(?=\()/i.exec(rest), p = k && takePair(rest, k[0].length);
    if (!p || rest.slice(p.end + 1).trim()) throw new PsErr('', SYN.do);
    const want = lc(k[1]) === 'while';
    do { if (iter(ctx, b.inner, out)) break; } while (truthy(evalCond(ctx, p.inner)) === want);
    return out;
  }
  if ((m = /^(foreach|for|while|do|if)\b/i.exec(t)) && !/^foreach\s*-|^foreach\s*\{/i.test(t)) throw new PsErr('', SYN[lc(m[1])]);
  if ((m = /^\$(\w+)\s*(\+\+|--)$/.exec(t))) { ctx.fr.vars[lc(m[1])] = (Number(getVar(ctx, m[1])) || 0) + (m[2] === '++' ? 1 : -1); return out; }
  const asg = /^\$((?:env:)?\w+)\s*([+\-*/]?=)(?!=)\s*([\s\S]+)$/i.exec(t);
  if (asg) {
    let v = evalPs(ctx, asg[3]);
    const name = asg[1], op = asg[2][0];
    if (/^env:/i.test(name)) { setEnv(ctx.st.env, name.slice(4), fmtCell(v)); return out; }
    if (op === '+') { const old = getVar(ctx, name); v = typeof old === 'number' && typeof v === 'number' ? old + v : Array.isArray(old) ? old.concat(v) : old == null ? v : fmtCell(old) + fmtCell(v); }
    else if (op !== '=') {
      const a = Number(getVar(ctx, name)) || 0, b = Number(v);
      if (isNaN(b)) throw new PsErr('', `No se puede convertir el valor "${fmtCell(v)}" en un número.`);
      v = op === '-' ? a - b : op === '*' ? a * b : a / b;
    }
    ctx.fr.vars[lc(name)] = v;
    return out;
  }
  const r = redirect(t, true);
  const res = runPipeline(ctx, r.cmd);
  if (r.file) writeOut(ctx, r.file, fmtLines(res).filter((l, i, L) => !(l === '' && (i === 0 || i === L.length - 1))), r.append);
  else out.push(...res);
  return out;
}
function runPipeline(ctx, s) {
  const segs = splitTop(s, ['|'], true).map(x => x.s.trim());
  if (segs.length > 1 && segs.some(x => !x)) throw new PsErr('', 'No se permiten elementos de canalización vacíos.');
  let data = null;
  segs.forEach((seg, i) => { data = runPsCommand(ctx, seg, data, i === 0); });
  return data || [];
}
function runPsCommand(ctx, seg, input, first) {
  if (isExpr(seg)) {
    if (!first) throw new PsErr('', 'Las expresiones solo se permiten como primer elemento de una canalización.');
    const v = evalExpr(ctx, seg);
    return Array.isArray(v) ? v : v == null ? [] : [v];
  }
  const toks = tokenize(seg, true);
  let name = toks[0].v, args = toks.slice(1);
  const cdm = /^cd(\.\.|\\)$/i.exec(name);
  if (cdm) { name = 'Set-Location'; args = [{ v: cdm[1] }]; }
  if (/^[a-z]:$/i.test(name)) {
    if (lc(name) !== 'c:') throw new PsErr('Set-Location', `No se encuentra la unidad. No existe ninguna unidad con el nombre '${name[0]}'.`);
    return [];
  }
  const key = lc(name).replace(/\.exe$/, '');
  if (key === 'exit') { ctx.exit = true; return []; }
  if (key === 'cmd' || key === 'powershell') { C[key](ctx); return []; }
  if (PS_EXT.includes(key)) {
    const prev = ctx.buf; ctx.buf = [];
    C[key](ctx, args.map(x => x.v), seg.slice(toks[0].v.length), input ? toText(input) : null);
    const lines = ctx.buf.map(x => x.t); ctx.buf = prev;
    return lines;
  }
  if (GUI.includes(key)) { ctx.o('(Simulador) Aquí no se abren programas con ventana; practica con los comandos de consola.'); return []; }
  const canonName = PS_ALIAS[key] || Object.keys(P).find(n => lc(n) === key);
  if (!canonName) throw new PsErr(name, `El término '${name}' no se reconoce como nombre de un cmdlet, función, archivo de script o programa ejecutable. Compruebe si escribió correctamente el nombre o, si incluyó una ruta de acceso, compruebe que dicha ruta es correcta e inténtelo de nuevo.`, SUG.sugerir('ps', name, [...Object.keys(P), ...PS_EXT]));
  const c = P[canonName];
  // a, b  →  un solo argumento "a,b" (lista de PowerShell)
  for (let i = 0; i < args.length - 1; i++) if (args[i].q !== '{' && (args[i].v.endsWith(',') || args[i + 1].v.startsWith(','))) { args.splice(i, 2, { v: args[i].v + args[i + 1].v, q: args[i].q || args[i + 1].q }); i--; }
  const ex = args.map(tk => (tk.q === '{' || tk.q === "'" ? tk : !tk.q && /^\$\w+(?:\.\w+(?:\(\))?)+$/.test(tk.v) ? { v: fmtCell(evalExpr(ctx, tk.v)) } : { v: /^~(?=$|[\\/])/.test(tk.v) && !tk.q ? pstr(HOME) + tk.v.slice(1) : expandStr(ctx, tk.v), q: tk.q }));
  if (c.spec.raw) return c.fn(ctx, ex, input);
  const a = parseArgs(canonName, ex, c.spec);
  if (c.spec.pipe && !a.Path && input && input.some(o => o && o.T === 'item')) {
    return input.filter(o => o && o.T === 'item').flatMap(o => c.fn(ctx, Object.assign({}, a, { Path: pstr(o.parts) }), null));
  }
  return c.fn(ctx, a, input);
}

// =====================================================================
// API
// =====================================================================
const BANNER = {
  cmd: 'Símbolo del sistema · simulador de prácticas\nEscribe help para ver los comandos. Nada de esto toca tu equipo real.\n',
  ps: 'PowerShell · simulador de prácticas\nEscribe Get-Help para ver los cmdlets. Nada de esto toca tu equipo real.\n',
};
function newFrame(type, cwd) { return { type, cwd: (cwd || HOME).slice(), vars: {}, pending: null }; }
function createState(saved) {
  const st = saved && saved.fs && saved.fs.d && saved.fs.k && typeof saved.fs.k === 'object'
    ? { fs: saved.fs, env: saved.env || defaultEnv(), done: saved.done || {}, red: saved.red, procs: saved.procs, servicios: saved.servicios, usuarios: saved.usuarios }
    : { fs: defaultFS(), env: defaultEnv(), done: {} };
  svcDe(st); usrDe(st);
  return st;
}
function newSession(type) { return { frames: [newFrame(type)], hist: [], type }; }
const top = se => se.frames[se.frames.length - 1];
function prompt(se) { const fr = top(se); if (fr.pending) return fr.pending.prompt; return fr.type === 'ps' ? `PS ${pstr(fr.cwd)}> ` : pstr(fr.cwd) + '>'; }
function fixCwd(fs, fr) { while (fr.cwd.length && !(walk(fs, fr.cwd) || {}).d) fr.cwd.pop(); fr.cwd = canon(fs, fr.cwd); }

function exec(st, se, line) {
  const fr = top(se);
  fixCwd(st.fs, fr);
  const ctx = { st, se, fr, fs: st.fs, out: [], clear: false };
  ctx.buf = ctx.out;
  ctx.o = (t, extra) => String(t).split('\n').forEach(l => ctx.buf.push(Object.assign({ t: l }, extra)));
  ctx.e = t => { ctx.err = true; if (!ctx.quiet) String(t).split('\n').forEach(l => ctx.out.push(fr.type === 'ps' ? { t: l, c: 'err' } : { t: l })); };
  ctx.confirm = (p, yes, def) => { fr.pending = { prompt: p, yes, def }; };
  if (fr.pending) {
    const p = fr.pending, ans = lc(line.trim());
    fr.pending = null;
    if (p.any ? ans : (p.def && !ans) || /^[sy]/.test(ans) || (p.def && /^o/.test(ans))) p.yes(ctx);
  } else {
    if (line.trim()) se.hist.push(line);
    try { if (fr.type === 'cmd') runCmdLine(ctx, line); else runPsLine(ctx, line); }
    catch (er) { ctx.e('Error interno del simulador: ' + er.message + '\nSi se repite, pulsa «Reiniciar discos».'); }
  }
  if (ctx.exit) { se.frames.pop(); if (!se.frames.length) { se.frames.push(newFrame(se.type)); ctx.reset = true; } }
  if (ctx.push) se.frames.push(ctx.push);
  return { out: ctx.out, error: !!ctx.err, clear: ctx.clear, color: ctx.color, title: ctx.title, reset: !!ctx.reset, job: ctx.job || null };
}

function complete(st, se, line) {
  const fr = top(se), ps = fr.type === 'ps';
  const m = /^([\s\S]*?)("?)([^\s"]*)$/.exec(line);
  const pre = m[1], word = m[3];
  const isCmd = !pre.trim() || /[|;&]\s*$/.test(pre);
  let cands;
  if (isCmd && !/[\\/]/.test(word)) {
    const names = ps ? [...Object.keys(P), ...Object.keys(PS_ALIAS).filter(k => /^[a-z]/.test(k)), ...PS_EXT, 'exit', 'cmd', 'for', 'while', 'do', 'if', 'break', 'continue'] : [...Object.keys(C), ...Object.keys(CMD_ALIAS), 'for', 'if'];
    cands = [...new Set(names)].filter(n => lc(n).startsWith(lc(word))).sort((x, y) => x.length - y.length || x.localeCompare(y));
  } else {
    if (ps && word.startsWith('-')) return [];
    const i = Math.max(word.lastIndexOf('\\'), word.lastIndexOf('/'));
    const dirPart = word.slice(0, i + 1), base = word.slice(i + 1);
    const parts = resolve(fr.cwd, dirPart || '.'), n = parts && walk(st.fs, parts);
    if (!n || !n.d) return [];
    cands = kids(n).filter(k => lc(k.n).startsWith(lc(base))).map(k => {
      const p = (ps && !dirPart ? '.\\' : dirPart) + k.n;
      return /\s/.test(p) ? (ps ? `'${p}'` : `"${p}"`) : p;
    });
  }
  return cands.map(c => pre + c);
}

// ---------- ejercicios ----------
const at = (fs, p) => walk(fs, [...HOME, ...p.split('\\')]);
const txt = (fs, p) => { const n = at(fs, p); return n && !n.d ? textLines(n.x).map(l => l.trim()).filter(Boolean) : null; };
const EXERCISES = [
  { id: 'carpeta', title: 'Crea una carpeta', nivel: 'Básico',
    pistas: ['Estás en `C:\\Users\\Alumno`. Necesitas el comando que crea carpetas.',
      'En CMD es `md` (o `mkdir`). En PowerShell, `New-Item` con el tipo `Directory`.',
      'Escribe el comando y después el nombre: `md Nombre`, o `New-Item -ItemType Directory Nombre`.'],
    text: 'Crea la carpeta Practicas en tu carpeta personal (C:\\Users\\Alumno).', cmd: 'md Practicas', ps: 'New-Item -ItemType Directory Practicas', check: fs => !!(at(fs, 'Practicas') || {}).d },
  { id: 'archivo', title: 'Escribe un archivo', nivel: 'Básico',
    pistas: ['Un archivo se puede crear guardando en él lo que escribe un comando.',
      'En CMD, `echo` escribe texto y `>` lo manda a un archivo. En PowerShell, `Set-Content` escribe texto en un archivo.',
      'La ruta es `Practicas\\saludo.txt`: `echo texto> ruta` en CMD, o `Set-Content ruta "texto"` en PowerShell.'],
    text: 'Dentro de Practicas, crea saludo.txt con el texto Hola mundo.', cmd: 'echo Hola mundo> Practicas\\saludo.txt', ps: 'Set-Content Practicas\\saludo.txt "Hola mundo"', check: fs => { const t = txt(fs, 'Practicas\\saludo.txt'); return !!t && lc(t[0]) === 'hola mundo'; } },
  { id: 'anadir', title: 'Añade una línea', nivel: 'Básico',
    pistas: ['Si usas `>` otra vez, borras lo que había. Busca la forma de añadir al final.',
      'En CMD, `>>` añade en lugar de reemplazar. En PowerShell, `Add-Content` añade una línea.',
      'Es como el ejercicio anterior, pero con `>>` o con `Add-Content`, y el texto Adiós.'],
    text: 'Añade una segunda línea con el texto Adiós al final de saludo.txt, sin borrar la primera.', cmd: 'echo Adiós>> Practicas\\saludo.txt', ps: 'Add-Content Practicas\\saludo.txt "Adiós"', check: fs => { const t = txt(fs, 'Practicas\\saludo.txt'); return !!t && t.length >= 2 && lc(t[0]) === 'hola mundo' && /^adi[oó]s$/i.test(t[1]); } },
  { id: 'copiar', title: 'Copia un archivo', nivel: 'Básico',
    pistas: ['Necesitas copiar, no mover: el archivo original debe seguir donde está.',
      'En CMD es `copy`. En PowerShell, `Copy-Item`. Los dos reciben primero el origen y después el destino.',
      'Origen: `Practicas\\saludo.txt`. Destino: `Practicas\\copia.txt`.'],
    text: 'Haz una copia de saludo.txt llamada copia.txt en la misma carpeta.', cmd: 'copy Practicas\\saludo.txt Practicas\\copia.txt', ps: 'Copy-Item Practicas\\saludo.txt Practicas\\copia.txt', check: fs => { const a = at(fs, 'Practicas\\saludo.txt'), b = at(fs, 'Practicas\\copia.txt'); return !!(a && b && !b.d && a.x === b.x); } },
  { id: 'renombrar', title: 'Cambia un nombre', nivel: 'Básico',
    pistas: ['Cambiar el nombre no crea una copia: el nombre viejo debe desaparecer.',
      'En CMD es `ren` (o `rename`). En PowerShell, `Rename-Item`.',
      'Primero va la ruta actual (`Practicas\\copia.txt`) y después solo el nombre nuevo, sin carpeta.'],
    text: 'Cambia el nombre de copia.txt a respaldo.txt.', cmd: 'ren Practicas\\copia.txt respaldo.txt', ps: 'Rename-Item Practicas\\copia.txt respaldo.txt', check: fs => !!at(fs, 'Practicas\\respaldo.txt') && !at(fs, 'Practicas\\copia.txt') },
  { id: 'arbol', title: 'Varias carpetas de golpe', nivel: 'Intermedio',
    pistas: ['Puedes crear varias carpetas, una dentro de otra, con un solo comando.',
      '`md` y `New-Item -ItemType Directory` también crean las carpetas intermedias que falten.',
      'Pasa la ruta completa separada por `\\`: `Proyectos\\Web\\css`.'],
    text: 'Crea con un solo comando la ruta Proyectos\\Web\\css dentro de tu carpeta personal.', cmd: 'md Proyectos\\Web\\css', ps: 'New-Item -ItemType Directory Proyectos\\Web\\css', check: fs => !!(at(fs, 'Proyectos\\Web\\css') || {}).d },
  { id: 'mover', title: 'Mueve un archivo', nivel: 'Intermedio',
    pistas: ['Mover quita el archivo de su sitio y lo pone en otro.',
      'En CMD es `move`. En PowerShell, `Move-Item`. El destino puede ser una carpeta.',
      'Origen: `Practicas\\respaldo.txt`. Destino: la carpeta `Proyectos`.'],
    text: 'Mueve respaldo.txt de Practicas a la carpeta Proyectos.', cmd: 'move Practicas\\respaldo.txt Proyectos', ps: 'Move-Item Practicas\\respaldo.txt Proyectos', check: fs => !!at(fs, 'Proyectos\\respaldo.txt') && !at(fs, 'Practicas\\respaldo.txt') },
  { id: 'filtrar', title: 'Filtra con una tubería', nivel: 'Intermedio',
    pistas: ['Son tres pasos: leer el archivo, quedarte con algunas líneas y guardarlas. La tubería `|` une los pasos.',
      'En CMD: `type` lee, `find "texto"` filtra y `>` guarda. En PowerShell: `Get-Content` lee, `Where-Object` filtra y `Set-Content` guarda.',
      'En CMD, `type Documentos\\tareas.txt | find "..." > destino`. En PowerShell, la condición del filtro es `{ $_ -like "*viernes*" }`.'],
    text: 'Guarda en Proyectos\\viernes.txt solo las líneas de Documentos\\tareas.txt que contienen la palabra viernes.', cmd: 'type Documentos\\tareas.txt | find "viernes" > Proyectos\\viernes.txt', ps: 'Get-Content Documentos\\tareas.txt | Where-Object { $_ -like "*viernes*" } | Set-Content Proyectos\\viernes.txt', check: fs => { const t = txt(fs, 'Proyectos\\viernes.txt'); return !!t && t.length === 2 && t.every(l => lc(l).includes('viernes')); } },
  { id: 'procesos', title: 'Guarda la salida de un comando', nivel: 'Intermedio',
    pistas: ['Primero lista los procesos en pantalla; después guarda esa misma salida en un archivo.',
      'En CMD, `tasklist` lista los procesos. En PowerShell, `Get-Process`.',
      'Para guardar la salida: `> procesos.txt` en CMD, o `| Out-File procesos.txt` en PowerShell.'],
    text: 'Guarda la lista de procesos en marcha en procesos.txt, en tu carpeta personal.', cmd: 'tasklist > procesos.txt', ps: 'Get-Process | Out-File procesos.txt', check: fs => { const t = txt(fs, 'procesos.txt'); return !!t && t.some(l => lc(l).includes('explorer')); } },
  { id: 'borrar', title: 'Borra una carpeta llena', nivel: 'Intermedio',
    pistas: ['Una carpeta con archivos dentro no se borra con el comando normal: da error.',
      'En CMD, `rd` necesita `/s` para borrar también el contenido (y `/q` para no preguntar). En PowerShell, `Remove-Item` necesita `-Recurse`.',
      'No puedes estar dentro de `Practicas` (sal con `cd ..` si hace falta). Después bórrala con la opción que incluye el contenido.'],
    text: 'Borra la carpeta Practicas con todo lo que tenga dentro.', cmd: 'rd /s /q Practicas', ps: 'Remove-Item Practicas -Recurse', check: (fs, done) => !!done.carpeta && !at(fs, 'Practicas') },
  { id: 'bucle', title: 'Repite con un bucle', nivel: 'Avanzado',
    pistas: ['Un bucle repite el mismo comando cambiando un número: 1, 2 y 3.',
      'En CMD: `for /l %i in (inicio,paso,fin) do comando`. En PowerShell: `foreach ($i in 1..3) { comando }`.',
      'Dentro del bucle, crea `Proyectos\\Tema` seguido de la variable: `Tema%i` en CMD, o `"Proyectos\\Tema$i"` en PowerShell.'],
    text: 'Con un solo comando que use un bucle, crea las carpetas Tema1, Tema2 y Tema3 dentro de Proyectos.', cmd: 'for /l %i in (1,1,3) do md Proyectos\\Tema%i', ps: 'foreach ($i in 1..3) { New-Item -ItemType Directory "Proyectos\\Tema$i" }', check: fs => [1, 2, 3].every(i => !!(at(fs, 'Proyectos\\Tema' + i) || {}).d) },
  { id: 'copias', title: 'Un bucle sobre archivos', nivel: 'Avanzado',
    pistas: ['Hay que repetir una copia por cada `.txt` de `Documentos`. El comodín `*.txt` los encuentra todos.',
      'En CMD, `for %f in (Documentos\\*.txt) do ...` recorre los archivos. En PowerShell, `Get-ChildItem Documentos\\*.txt | ForEach-Object { ... }`, donde `$_` es cada archivo.',
      'Copia cada archivo a su mismo nombre terminado en `.bak`: `copy %f %f.bak` en CMD, o `Copy-Item` con `$_.FullName` y `"$($_.FullName).bak"` en PowerShell.'],
    text: 'Con un bucle, haz una copia .bak de cada archivo .txt de Documentos (quedarán apuntes.txt.bak y tareas.txt.bak).', cmd: 'for %f in (Documentos\\*.txt) do copy %f %f.bak', ps: 'Get-ChildItem Documentos\\*.txt | ForEach-Object { Copy-Item $_.FullName "$($_.FullName).bak" }', check: fs => !!at(fs, 'Documentos\\apuntes.txt.bak') && !!at(fs, 'Documentos\\tareas.txt.bak') },
  { id: 'cuenta', title: 'Cuenta atrás', nivel: 'Avanzado',
    pistas: ['Hay que escribir 5, 4, 3, 2 y 1, un número por línea, añadiendo al final del archivo.',
      'En CMD, `for /l` con paso `-1` cuenta hacia atrás. En PowerShell, `while ($n -gt 0) { ... }` repite mientras queden números.',
      'En cada vuelta añade el número con `>>` (CMD) o con `Add-Content` (PowerShell). En PowerShell, empieza con `$n = 5` y resta uno con `$n--`.'],
    text: 'Crea cuenta.txt en tu carpeta personal con los números del 5 al 1, uno por línea. En PowerShell, hazlo con while; en CMD, con for /l contando hacia atrás.', cmd: 'for /l %n in (5,-1,1) do @echo %n >> cuenta.txt', ps: '$n = 5; while ($n -gt 0) { Add-Content cuenta.txt $n; $n-- }', check: fs => (txt(fs, 'cuenta.txt') || []).join(',') === '5,4,3,2,1' },
];
function checkExercises(st) {
  const fresh = [];
  for (const ex of EXERCISES) if (!st.done[ex.id] && ex.check(st.fs, st.done)) { st.done[ex.id] = Date.now(); fresh.push(ex.id); }
  return fresh;
}

const PS_HELP = Object.fromEntries(Object.entries(P).filter(([, d]) => Array.isArray(d.help)).map(([n, d]) => [n, d.help]));
const api = { createState, newSession, exec, prompt, complete, top, BANNER, EXERCISES, checkExercises, walk, HOME, CMD_HELP, PS_HELP, CMD_ALIAS, PS_ALIAS };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TermEngine = api;
})(typeof self !== 'undefined' ? self : this);
