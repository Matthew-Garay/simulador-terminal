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

// Petición HTTP simulada (curl, Invoke-RestMethod). Solo el servidor web01 del laboratorio responde:
// desde el PC no hay ruta a 192.168.56.0/24, y no hay salida a Internet en este simulador.
// opciones: { desdeLab, dns, servicios, paginaWeb }. Devuelve { ok, codigo, cabeceras, cuerpo } o { ok:false, error }.
const TEXTO_CODIGO = { 200: 'OK', 404: 'Not Found' };
function peticion(url, opciones = {}) {
  const m = /^(?:(https?):\/\/)?([^/:\s]+)(?::(\d+))?(\/\S*)?$/i.exec(String(url || '').trim());
  if (!m) return { ok: false, error: 'curl: (3) URL rejected: Malformed input to a URL function' };
  const host = m[2].toLowerCase();
  const puerto = m[3] ? Number(m[3]) : (m[1] && m[1].toLowerCase() === 'https' ? 443 : 80);
  const ruta = m[4] || '/';
  const esIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  // localhost y 127.0.0.1: en el servidor es web01 mismo; en el PC no hay nada escuchando en el 80.
  const local = host === 'localhost' || host === '127.0.0.1';
  if (local && !opciones.desdeLab) return { ok: false, error: `curl: (7) Failed to connect to ${host} port ${puerto}: Connection refused` };
  const eq = local ? HOSTS.find(h => h.ip === IP_SERVIDOR) : HOSTS.find(h => h.ip === host || h.nombre === host);
  if (!eq) {
    if (!esIp && (opciones.desdeLab || opciones.dns === false)) return { ok: false, error: `curl: (6) Could not resolve host: ${host}` };
    if (opciones.desdeLab) return { ok: false, error: `curl: (7) Failed to connect to ${host} port ${puerto}: No route to host` };
    return { ok: false, error: `curl: (7) Failed to connect to ${host} port ${puerto}: Sin salida a Internet en este simulador` };
  }
  if (!opciones.desdeLab) return { ok: false, error: `curl: (7) Failed to connect to ${eq.ip} port ${puerto}: No route to host` };
  if (!eq.puertos.some(p => p.p === puerto)) return { ok: false, error: `curl: (7) Failed to connect to ${eq.ip} port ${puerto}: Connection refused` };
  if (eq.ip !== IP_SERVIDOR || puerto !== 80) return { ok: false, error: 'curl: (52) Empty reply from server' };
  const arriba = !!(opciones.servicios && opciones.servicios.nginx && opciones.servicios.nginx.estado === 'active');
  if (!arriba) return { ok: false, error: `curl: (7) Failed to connect to ${eq.ip} port ${puerto}: Connection refused` };
  const existe = ruta === '/' || ruta === '/index.html';
  const codigo = existe ? 200 : 404;
  const cuerpo = existe ? (opciones.paginaWeb || '<h1>Bienvenido a web01</h1>\n') : '<html><body><h1>404 Not Found</h1></body></html>\n';
  const cabeceras = `HTTP/1.1 ${codigo} ${TEXTO_CODIGO[codigo]}\nServer: nginx\nContent-Type: text/html\nContent-Length: ${cuerpo.length}\n`;
  return { ok: true, codigo, cabeceras, cuerpo };
}
// Línea de comandos de curl: [-I] [-i] [-s] [-o archivo] URL.
// Devuelve { salida, guardar, archivo, codigo } o { error, codigo }. Con -o, "guardar" es el cuerpo
// y el motor decide dónde escribirlo.
function curl(args, opciones = {}) {
  const banderas = new Set();
  let archivo = null, url = null;
  for (let i = 0; i < args.length; i++) {
    const x = args[i];
    if (x === '-o') {
      archivo = args[++i];
      if (archivo == null) return { error: 'curl: option -o: requires parameter', codigo: 2 };
      continue;
    }
    if (/^-[sSiIL]+$/.test(x)) { for (const ch of x.slice(1)) banderas.add(ch); continue; }
    if (x.startsWith('-')) return { error: `curl: option ${x}: is unknown`, codigo: 2 };
    url = x;
  }
  if (!url) return { error: "curl: try 'curl --help' or 'curl --manual' for more information", codigo: 2 };
  const r = peticion(url, opciones);
  if (!r.ok) return { error: r.error, codigo: Number((/\((\d+)\)/.exec(r.error) || [0, 6])[1]) };
  const solo = banderas.has('I');
  const cabeceras = solo || banderas.has('i') ? r.cabeceras : '';
  if (archivo != null) return { salida: cabeceras, guardar: r.cuerpo, archivo, codigo: 0 };
  return { salida: cabeceras + (solo ? '' : r.cuerpo), codigo: 0 };
}
const api = { RED, IP_SERVIDOR, HOSTS, DIRECTIVAS, nginxSintaxis, escuchando, rango, escanear, peticion, curl };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Laboratorio = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
