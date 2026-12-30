// «¿Quisiste decir…?»: cuando un comando no existe, sugiere el equivalente de esta consola
// (ls en CMD → dir) o el comando conocido más parecido (ipconfg → ipconfig).
// Sin DOM: window.Sugerencias en el navegador y module.exports en Node.
(function (root) {
'use strict';
const lc = s => String(s).toLowerCase();

// Comandos de otra consola → cómo se escribe en esta.
const WIN_DESDE_LINUX = { ls: 'dir', clear: 'cls', cat: 'type', rm: 'del', cp: 'copy', mv: 'move', pwd: 'cd', touch: 'type nul> archivo.txt', grep: 'findstr', ifconfig: 'ipconfig', ip: 'ipconfig', man: 'help', ps: 'tasklist', kill: 'taskkill', traceroute: 'tracert', head: 'more', which: 'where', nano: 'notepad', vi: 'notepad', sudo: 'ejecuta la consola como administrador; sudo no existe en Windows' };
const EQUIV = {
  cmd: WIN_DESDE_LINUX,
  ps: { grep: 'Select-String', touch: 'New-Item archivo.txt', ifconfig: 'ipconfig', ip: 'Get-NetIPAddress', which: 'Get-Command', head: 'Get-Content archivo.txt -TotalCount 10', tail: 'Get-Content archivo.txt -Tail 10', wc: 'Measure-Object', traceroute: 'tracert', df: 'Get-PSDrive', uname: 'Get-ComputerInfo', chmod: 'icacls', find: 'Get-ChildItem -Recurse -Filter', md5sum: 'Get-FileHash', sha256sum: 'Get-FileHash', sudo: 'ejecuta PowerShell como administrador; sudo no existe en Windows' },
  lin: { dir: 'ls', cls: 'clear', type: 'cat', copy: 'cp', del: 'rm', erase: 'rm', move: 'mv', ren: 'mv', rename: 'mv', md: 'mkdir', rd: 'rmdir', ipconfig: 'ip a', findstr: 'grep', tasklist: 'ps', taskkill: 'kill', tracert: 'traceroute', 'cd..': 'cd ..', 'cd\\': 'cd /', ver: 'uname -a', systeminfo: 'uname -a', where: 'which', help: 'man comando', notepad: 'cat archivo (aquí no hay editores)' },
};
EQUIV.srv = EQUIV.lin;
const NOMBRE = { cmd: 'CMD', ps: 'PowerShell', lin: 'Linux', srv: 'Linux' };
const CMDLET = /^[a-z]+-[a-z]+$/i;

// Distancia de edición (inserciones, borrados y cambios), sin distinguir mayúsculas.
function distancia(a, b) {
  a = lc(a); b = lc(b);
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}

// Texto de la sugerencia, o '' si no hay ninguna razonable.
// consola: cmd | ps | lin | srv. conocidos: nombres de comandos que existen en esa consola.
function sugerir(consola, nombre, conocidos) {
  const n = String(nombre || '');
  if (!n) return '';
  const eq = (EQUIV[consola] || {})[lc(n)];
  if (eq) return `¿Quisiste decir «${eq}»? En ${NOMBRE[consola]}, «${n}» se escribe así.`;
  if (consola !== 'ps' && CMDLET.test(n)) return `«${n}» es un cmdlet de PowerShell. Pruébalo en la pestaña PowerShell.`;
  const lista = conocidos || [];
  const mismo = lista.find(k => k !== n && lc(k) === lc(n));
  if (mismo) return consola === 'lin' || consola === 'srv' ? `¿Quisiste decir «${mismo}»? En Linux las mayúsculas importan.` : '';
  if (n.length <= 3) return '';
  const max = n.length >= 7 ? 2 : 1;
  let mejor = null, d = max + 1;
  for (const k of lista) { const x = distancia(n, k); if (x < d) { d = x; mejor = k; } }
  return mejor ? `¿Quisiste decir «${mejor}»?` : '';
}

const api = { sugerir, distancia, EQUIV };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Sugerencias = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
