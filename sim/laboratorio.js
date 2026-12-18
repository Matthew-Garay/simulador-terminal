// Laboratorio de servidor: red fija 192.168.56.0/24 con hosts predefinidos, validación de nginx,
// escaneo simulado con nmap y puertos en escucha. Todo es ficticio: no sale nada a una red real.
(function (root) {
'use strict';

const RED = '192.168.56.0/24';
const IP_SERVIDOR = '192.168.56.10';
// Hosts del laboratorio. web01 es este servidor.
const HOSTS = [
  { ip: '192.168.56.1', nombre: 'gateway-lab', puertos: [], activo: true },
  { ip: '192.168.56.10', nombre: 'web01', puertos: [{ p: 22, servicio: 'ssh' }, { p: 80, servicio: 'http' }], activo: true },
  { ip: '192.168.56.20', nombre: 'db01', puertos: [{ p: 22, servicio: 'ssh' }, { p: 3306, servicio: 'mysql' }], activo: true },
  { ip: '192.168.56.30', nombre: 'ftp01', puertos: [{ p: 21, servicio: 'ftp' }, { p: 22, servicio: 'ssh' }], activo: true },
];

// Directivas que nginx acepta en este laboratorio (una lista corta, suficiente para practicar).
const DIRECTIVAS = new Set(['user', 'worker_processes', 'pid', 'events', 'worker_connections', 'http', 'sendfile',
  'keepalive_timeout', 'default_type', 'access_log', 'error_log', 'server', 'listen', 'server_name', 'root', 'index',
  'location', 'include', 'types', 'gzip', 'return', 'try_files']);

// Comprueba la sintaxis de nginx.conf. Devuelve null si está bien, o { linea, directiva }.
function nginxSintaxis(texto) {
  const lineas = String(texto).split('\n');
  for (let i = 0; i < lineas.length; i++) {
    const t = lineas[i].trim();
    if (!t || t.startsWith('#') || t.startsWith('}') || t === '{') continue;
    const d = t.split(/\s+/)[0].replace(/[;{]$/, '');
    if (!DIRECTIVAS.has(d)) return { linea: i + 1, directiva: d };
  }
  return null;
}

// Puertos en escucha de este servidor, según los servicios activos (para ss -tulnp).
function escuchando(servicios) {
  const out = [];
  if (servicios.sshd && servicios.sshd.estado === 'active') out.push({ puerto: 22, programa: 'sshd', pid: 812 });
  if (servicios.nginx && servicios.nginx.estado === 'active') out.push({ puerto: 80, programa: 'nginx', pid: 2044 });
  return out;
}

// Rango de puertos de una opción -p: "22", "1-1000", "-" (todos) o "22,80". Devuelve [inicio, fin] o null.
function rango(opcion) {
  if (!opcion) return [1, 10000];  // nmap sin -p cubre los puertos comunes (incluido el 3306)
  if (opcion === '-') return [1, 65535];
  const r = /^(\d+)-(\d+)$/.exec(opcion);
  if (r) return [+r[1], +r[2]];
  if (/^\d+$/.test(opcion)) return [+opcion, +opcion];
  return null;
}

// Escaneo de nmap sobre un objetivo: IP, nombre de host o la red entera.
// Devuelve { hosts: [{ ip, nombre, abiertos: [{p, servicio}], cerrados }], direcciones, error? }.
function escanear(objetivo, opciones = {}) {
  let lista;
  if (objetivo === RED) lista = HOSTS;
  else {
    const h = HOSTS.find(x => x.ip === objetivo || x.nombre === objetivo.toLowerCase());
    if (h) lista = [h];
    else if (/^\d+\.\d+\.\d+\.\d+$/.test(objetivo)) lista = [{ ip: objetivo, nombre: null, puertos: [], activo: false }];
    else return { error: `Failed to resolve "${objetivo}".` };
  }
  const direcciones = objetivo === RED ? 256 : 1;
  const [ini, fin] = opciones.rango || [1, 10000];
  const hosts = lista.map(h => {
    const abiertos = h.puertos.filter(x => x.p >= ini && x.p <= fin).sort((a, b) => a.p - b.p);
    const cerrados = (fin - ini + 1) - abiertos.length;
    return { ip: h.ip, nombre: h.nombre, abiertos, cerrados, activo: h.activo !== false };
  });
  return { hosts, direcciones };
}

const api = { RED, IP_SERVIDOR, HOSTS, DIRECTIVAS, nginxSintaxis, escuchando, rango, escanear };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Laboratorio = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
