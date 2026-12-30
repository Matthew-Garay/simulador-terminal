// Red simulada fija: equipos, DNS y puerta de enlace. Sin red real.
// La usan los comandos de red de CMD, PowerShell y Linux, así que sus resultados son coherentes.
// El estado (red) guarda los fallos del escenario: interfaz, puerta, DNS y equipos caídos.
(function (root) {
'use strict';

const LOCAL_IP = '192.168.1.35';
const NOMBRE_LOCAL = 'PC-PRACTICAS';
const MAC_LOCAL = '00-15-5D-4A-21-7C';
const PUERTA = { nombre: 'router', ip: '192.168.1.1', ms: 2 };
const DNS = { nombre: 'dns.google', ip: '8.8.8.8', ms: 14 };
// Equipos de la red local, indexados por nombre.
const EQUIPOS = {
  'servidor-archivos': { ip: '192.168.1.20', ms: 1 },
  impresora: { ip: '192.168.1.50', ms: 2 },
};
// Nombres que resuelve el DNS. Los dominios que no están aquí reciben una IP fija por nombre.
const REGISTROS = {
  'servidor-archivos': '192.168.1.20',
  impresora: '192.168.1.50',
  'www.ejemplo.es': '93.184.216.34',
  'intranet.ejemplo.es': '192.168.1.20',
};
// Conexiones TCP establecidas desde este equipo. Las que dependen de un equipo solo se ven si responde.
const CONEXIONES = [
  { local: LOCAL_IP, puerto: 49712, remota: '192.168.1.20', rpuerto: 445, equipo: 'servidor-archivos' },
  { local: LOCAL_IP, puerto: 49810, remota: '93.184.216.34', rpuerto: 443, equipo: null },
];
const ESTADO_INICIAL = { interfaz: true, puerta: true, dns: true, cacheDns: true, caidos: [] };

const lc = s => String(s).toLowerCase();
const esIp = s => /^\d+\.\d+\.\d+\.\d+$/.test(s);
// Equipo de la red local por IP: { nombre, ip, ms } o undefined.
const equipoPorIp = ip => { const n = Object.keys(EQUIPOS).find(k => EQUIPOS[k].ip === ip); return n ? { nombre: n, ip, ms: EQUIPOS[n].ms } : undefined; };

// Estado de red de un disco. Un escenario puede cortarla cambiando estos valores.
function estadoInicial(red) {
  const base = Object.assign({}, ESTADO_INICIAL, red || {});
  return Object.assign(base, { caidos: [...((red && red.caidos) || ESTADO_INICIAL.caidos)] });
}

// Dirección IP a partir de un nombre (para dominios que no están en la tabla).
function ipFalsa(h) {
  if (esIp(h)) return h;
  if (lc(h) === 'localhost') return '127.0.0.1';
  let x = 0;
  for (const c of lc(h)) x = (x * 31 + c.charCodeAt(0)) >>> 0;
  return `${(x % 120) + 20}.${(x >>> 8) % 250}.${(x >>> 16) % 250}.${(x >>> 24) % 250 + 1}`;
}

// Resuelve un nombre. Devuelve { ok: true, ip } o { ok: false, motivo } con motivo 'dns' o 'no-existe'.
function resolver(nombre, red) {
  const n = lc(nombre);
  if (esIp(n)) return { ok: true, ip: n };
  if (n === 'localhost') return { ok: true, ip: '127.0.0.1' };
  if (n === lc(NOMBRE_LOCAL)) return { ok: true, ip: LOCAL_IP };
  if (!/^[\w-]+(\.[\w-]+)*$/.test(n)) return { ok: false, motivo: 'no-existe' };
  if (!red.dns) return { ok: false, motivo: 'dns' };
  // Caché DNS dañada de Windows: fallan los nombres aunque el servidor DNS responda (nslookup no la usa).
  if (red.cacheDns === false) return { ok: false, motivo: 'dns' };
  if (REGISTROS[n]) return { ok: true, ip: REGISTROS[n] };
  if (/^[\w-]+(\.[\w-]+)+$/.test(n)) return { ok: true, ip: ipFalsa(n) };
  return { ok: false, motivo: 'no-existe' };
}

// Ruta que sigue un paquete hasta una IP: lista de saltos.
function saltos(ip) {
  if (ip.startsWith('127.') || ip === LOCAL_IP) return [];
  const local = equipoPorIp(ip);
  if (local) return [{ ip, nombre: local.nombre, ms: local.ms }];
  const salto = { ip: PUERTA.ip, nombre: PUERTA.nombre, ms: PUERTA.ms };
  if (ip === DNS.ip) return [salto, { ip, nombre: DNS.nombre, ms: DNS.ms }];
  return [salto, { ip, nombre: ip, ms: 9 + (ip.length % 7) }];
}

// ¿Llega un paquete a esta IP? Un equipo marcado como caído no responde.
// Sin interfaz no sale nada (solo el bucle local). La red local y la puerta responden si la interfaz está activa;
// Internet y el DNS dependen de la puerta de enlace.
// La red del laboratorio solo se alcanza desde dentro de ella (el servidor web01).
const PREFIJO_LAB = '192.168.56.';
function alcanzable(ip, red) {
  if (ip.startsWith('127.')) return true;
  if (red.caidos.includes(ip) || !red.interfaz) return false;
  if (ip.startsWith(PREFIJO_LAB) && !red.enLab) return false;
  if (ip === LOCAL_IP || ip === PUERTA.ip || equipoPorIp(ip)) return true;
  return !!red.puerta;
}

// Tiempo de ida y vuelta de la respuesta número i. Mismas fórmulas que la versión anterior.
function latencia(ip, i) {
  if (ip.startsWith('127.')) return 1;
  return 12 + ((ip.length * 7 + i * 5) % 9);
}

// Respuesta número i a un ping hacia ip: { ok, ms, ttl } o { ok: false }.
function respuesta(ip, red, i) {
  if (!alcanzable(ip, red)) return { ok: false };
  return { ok: true, ms: latencia(ip, i), ttl: ip.startsWith('127.') ? 128 : 117 };
}

// Resultado de n pings a un destino: { nombre, ip, respuestas } o { error }.
function ping(destino, red, n) {
  const r = resolver(destino, red);
  if (!r.ok) return { error: r.motivo };
  const respuestas = [];
  for (let i = 0; i < n; i++) respuestas.push(respuesta(r.ip, red, i));
  return { nombre: destino, ip: r.ip, respuestas };
}

// Traza de saltos: { nombre, ip, saltos: [{ n, ip, nombre, ms, ok }] } o { error }.
// Cada salto responde según la misma regla que un ping.
function traza(destino, red) {
  const r = resolver(destino, red);
  if (!r.ok) return { error: r.motivo };
  const lista = saltos(r.ip);
  const out = lista.map((s, i) => ({ n: i + 1, ip: s.ip, nombre: s.nombre, ms: s.ms + i * 4, ok: alcanzable(s.ip, red) }));
  out.push({ n: lista.length + 1, ip: r.ip, nombre: destino, ms: latencia(r.ip, 0) + 3, ok: alcanzable(r.ip, red) });
  return { nombre: destino, ip: r.ip, saltos: out };
}

// Consulta DNS (nslookup): { ok: true, ip, servidor, nombre } o { ok: false, motivo: 'dns' | 'no-existe' }.
function consulta(nombre, red) {
  if (esIp(lc(nombre))) return { ok: false, motivo: 'no-existe' };
  const r = resolver(nombre, red);
  if (!r.ok) return r;
  return { ok: true, ip: r.ip, servidor: DNS.ip, nombre: lc(nombre) };
}

// Conexiones TCP visibles (netstat): las que dependen de un equipo solo aparecen si ese equipo responde.
function conexiones(red) {
  if (!red.interfaz) return [];
  return CONEXIONES.filter(c => !c.equipo || alcanzable(EQUIPOS[c.equipo].ip, red))
    .map(c => ({ local: `${c.local}:${c.puerto}`, remota: `${c.remota}:${c.rpuerto}`, estado: 'ESTABLISHED' }));
}

const api = { LOCAL_IP, NOMBRE_LOCAL, MAC_LOCAL, PUERTA, DNS, EQUIPOS, REGISTROS, CONEXIONES, estadoInicial, ipFalsa,
  resolver, consulta, alcanzable, latencia, respuesta, ping, traza, conexiones, saltos };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Topology = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
