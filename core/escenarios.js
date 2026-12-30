// Motor de escenarios: retos con preparación, pruebas, tres pistas y una solución.
// Los escenarios son JSON (carpeta scenarios/). Sin DOM: funciona en el navegador (window.Escenarios) y en Node.
//
// Progreso (guardado en el campo "done" del disco, así viaja con la exportación):
//   "esc:<id>"  -> marca de tiempo cuando se completó el reto
//   "uso:<cmd>" -> comando explorado (contador aparte de los retos)
(function (root) {
'use strict';
const VFS = typeof require === 'function' ? require('./vfs.js') : root.VFS;
const TOPO = typeof require === 'function' ? require('../sim/topology.js') : root.Topology;

const CONSOLAS = ['cmd', 'ps', 'lin', 'srv'];
const POSIX = ['lin', 'srv'];   // consolas con rutas de Linux (/...)
const TIPOS = ['existe', 'noExiste', 'contiene', 'noContiene', 'lineas', 'igual', 'escribible', 'servicio', 'usuario', 'red'];
// Estados de servicio: systemd en Linux y el Administrador de servicios en Windows.
const ESTADOS_SVC = { lin: ['active', 'inactive', 'failed'], win: ['Running', 'Stopped'] };
const CAMPOS_RED = ['interfaz', 'puerta', 'dns', 'cacheDns'];
// Caracteres que el preparador no escribe dentro de una orden (rompen comillas o redirecciones).
const PROHIBIDOS = /["'`|&%$<>]/;

const lc = s => String(s).toLowerCase();
const cadena = v => typeof v === 'string' && v.length > 0;

// Devuelve null si el escenario es válido, o un mensaje con el primer problema.
function validar(esc) {
  if (!esc || typeof esc !== 'object' || Array.isArray(esc)) return 'El escenario no es un objeto.';
  if (!cadena(esc.id) || !/^[a-z0-9-]+$/.test(esc.id)) return 'Falta un id válido (minúsculas, números y guiones).';
  if (!cadena(esc.titulo)) return `${esc.id}: falta el título.`;
  if (!CONSOLAS.includes(esc.consola)) return `${esc.id}: la consola debe ser cmd, ps, lin o srv.`;
  if (!cadena(esc.objetivo)) return `${esc.id}: falta el objetivo.`;
  if (!Array.isArray(esc.pistas) || esc.pistas.length !== 3 || !esc.pistas.every(cadena)) return `${esc.id}: debe tener exactamente 3 pistas.`;
  if (!Array.isArray(esc.pruebas) || !esc.pruebas.length) return `${esc.id}: faltan las pruebas.`;
  for (const p of esc.pruebas) {
    if (!p || !TIPOS.includes(p.tipo)) return `${esc.id}: prueba desconocida ${JSON.stringify(p && p.tipo)}.`;
    if (p.tipo === 'servicio') {
      const validos = ESTADOS_SVC[POSIX.includes(esc.consola) ? 'lin' : 'win'];
      if (!cadena(p.nombre) || !validos.includes(p.estado)) return `${esc.id}: la prueba servicio necesita nombre y estado (${validos.join(', ')}).`;
      continue;
    }
    if (p.tipo === 'usuario') {
      if (POSIX.includes(esc.consola) || !cadena(p.nombre) || typeof p.activa !== 'boolean') return `${esc.id}: la prueba usuario es de CMD o PowerShell y necesita nombre y activa (true o false).`;
      continue;
    }
    if (p.tipo === 'red') {
      if (!CAMPOS_RED.includes(p.campo) || typeof p.valor !== 'boolean') return `${esc.id}: la prueba red necesita campo (${CAMPOS_RED.join(', ')}) y valor (true o false).`;
      continue;
    }
    if (!cadena(p.ruta)) return `${esc.id}: la prueba ${p.tipo} necesita una ruta.`;
    if (p.tipo === 'contiene' || p.tipo === 'noContiene') { if (!cadena(p.texto)) return `${esc.id}: falta el texto de la prueba.`; }
    if (p.tipo === 'lineas' && !Array.isArray(p.exactas)) return `${esc.id}: la prueba lineas necesita "exactas".`;
    if (p.tipo === 'igual' && !cadena(p.otra)) return `${esc.id}: la prueba igual necesita "otra".`;
  }
  if (!Array.isArray(esc.solucion) || !esc.solucion.length) return `${esc.id}: falta la solución.`;
  const prep = esc.preparacion || {};
  const svcValidos = ESTADOS_SVC[POSIX.includes(esc.consola) ? 'lin' : 'win'];
  if (prep.servicios && (typeof prep.servicios !== 'object' || !Object.values(prep.servicios).every(e => svcValidos.includes(e)))) return `${esc.id}: preparacion.servicios debe ser { nombre: estado } con estado ${svcValidos.join(', ')}.`;
  if (prep.usuarios && (POSIX.includes(esc.consola) || typeof prep.usuarios !== 'object' || !Object.values(prep.usuarios).every(v => typeof v === 'boolean'))) return `${esc.id}: preparacion.usuarios es de CMD o PowerShell: { nombre: true o false }.`;
  const todas = [...(prep.comandos || []), ...(prep.carpetas || []), ...(prep.archivos || []).flatMap(a => [a.ruta, ...(a.lineas || [])])];
  for (const t of todas) if (PROHIBIDOS.test(t)) return `${esc.id}: la preparación contiene un carácter no permitido en «${t}».`;
  return null;
}

// Nodo de un archivo o carpeta del disco, o null. Las rutas de CMD y PS empiezan por C:\ y las de Linux por /.
function nodo(fs, ruta, consola) {
  if (POSIX.includes(consola)) {
    const partes = String(ruta).split('/').filter(Boolean);
    return VFS.buscar(fs, partes, VFS.clavePosix) || null;
  }
  const sin = String(ruta).replace(/^C:\\?/i, '');
  const partes = sin.split('\\').filter(Boolean);
  return VFS.buscar(fs, partes, VFS.claveWin) || null;
}

// Texto de un archivo (sin binarios), o null si no es un archivo de texto.
const texto = n => (n && !n.d && n.b == null ? String(n.x || '') : null);
const lineasUtiles = t => String(t).split('\n').map(l => l.trim()).filter(Boolean);

// Comprueba una prueba. Devuelve null si pasa, o el motivo.
// estado: { servicios } del disco del servidor (solo lo usa la prueba "servicio").
function comprobar(p, fs, consola, estado) {
  if (p.tipo === 'servicio') {
    const s = estado && estado.servicios && estado.servicios[p.nombre];
    if (!s) return `No existe el servicio ${p.nombre}.`;
    return s.estado === p.estado ? null : `${p.nombre} está ${s.estado} (se espera ${p.estado}).`;
  }
  if (p.tipo === 'usuario') {
    const u = estado && estado.usuarios && estado.usuarios[p.nombre];
    if (!u) return `No existe la cuenta ${p.nombre}.`;
    return u.activa === p.activa ? null : `La cuenta ${p.nombre} está ${u.activa ? 'activa' : 'desactivada'}.`;
  }
  if (p.tipo === 'red') {
    const v = estado && estado.red ? estado.red[p.campo] : undefined;
    return v === p.valor ? null : `La red no está como se espera (${p.campo}).`;
  }
  const n = nodo(fs, p.ruta, consola);
  switch (p.tipo) {
    case 'existe': return n ? null : `No existe ${p.ruta}.`;
    case 'noExiste': return n ? `Todavía existe ${p.ruta}.` : null;
    case 'contiene': case 'noContiene': {
      const t = texto(n);
      if (t === null) return `No se puede leer ${p.ruta}.`;
      const tiene = lc(t).includes(lc(p.texto));
      if (p.tipo === 'contiene') return tiene ? null : `${p.ruta} no contiene «${p.texto}».`;
      return tiene ? `${p.ruta} contiene «${p.texto}» y no debería.` : null;
    }
    case 'lineas': {
      const t = texto(n);
      if (t === null) return `No se puede leer ${p.ruta}.`;
      const got = lineasUtiles(t), want = p.exactas.map(x => String(x).trim());
      const igual = got.length === want.length && got.every((l, i) => lc(l) === lc(want[i]));
      return igual ? null : `${p.ruta} debe tener exactamente las líneas indicadas (tiene ${got.length}, se esperan ${want.length}).`;
    }
    case 'igual': {
      const m = nodo(fs, p.otra, consola), a = texto(n), b = texto(m);
      if (a === null || b === null) return `No se pueden comparar ${p.ruta} y ${p.otra}.`;
      return a === b ? null : `${p.ruta} y ${p.otra} no tienen el mismo contenido.`;
    }
    case 'escribible': {
      if (!n) return `No existe ${p.ruta}.`;
      // CMD: el atributo R bloquea la escritura. Linux: el dueño necesita el permiso w.
      const puede = POSIX.includes(consola) ? !!n.p && n.p[1] === 'w' : !n.ro;
      return puede ? null : `${p.ruta} es de solo lectura.`;
    }
    default: return `Prueba desconocida ${p.tipo}.`;
  }
}

// Evalúa todas las pruebas: { ok, fallos: [motivo] }. estado = { servicios } (opcional).
function evaluar(esc, fs, estado) {
  const fallos = [];
  for (const p of esc.pruebas) { const m = comprobar(p, fs, esc.consola, estado); if (m) fallos.push(m); }
  return { ok: fallos.length === 0, fallos };
}

// Órdenes que monta la preparación: carpetas, archivos (con sus líneas) y comandos sueltos.
function ordenesPreparar(esc) {
  const prep = esc.preparacion || {}, lin = POSIX.includes(esc.consola), ordenes = [];
  for (const c of prep.carpetas || []) ordenes.push(lin ? `mkdir -p ${c}` : `md ${c}`);
  for (const a of prep.archivos || []) {
    const lineas = a.lineas && a.lineas.length ? a.lineas : null;
    if (!lineas) { ordenes.push(lin ? `touch ${a.ruta}` : `type nul> ${a.ruta}`); continue; }
    lineas.forEach((t, i) => {
      const op = i === 0 ? '>' : '>>';
      ordenes.push(lin ? `echo '${t}' ${op} ${a.ruta}` : `echo ${t}${op}${a.ruta}`);
    });
  }
  for (const c of prep.comandos || []) ordenes.push(c);
  return ordenes;
}

// Prepara el disco para el reto: aplica la red del escenario y ejecuta las órdenes con ejecutar(línea).
// El llamador debe partir de un disco limpio (o reiniciado) antes de llamar a preparar.
function preparar(esc, estado, ejecutar) {
  const prep = esc.preparacion || {};
  estado.red = TOPO.estadoInicial(prep.red || {});
  // Servicios y cuentas: se cambian sobre los de fábrica del disco recién creado.
  for (const [n, e] of Object.entries(prep.servicios || {})) (estado.servicios = estado.servicios || {})[n] = { estado: e };
  for (const [n, a] of Object.entries(prep.usuarios || {})) (estado.usuarios = estado.usuarios || {})[n] = { activa: a };
  for (const o of ordenesPreparar(esc)) ejecutar(o);
}

// Solo los retos completados, y los comandos explorados (cuentas separadas).
function progreso(done) {
  const d = done || {};
  const claves = Object.keys(d);
  return {
    retos: claves.filter(k => k.startsWith('esc:')).length,
    explorados: claves.filter(k => k.startsWith('uso:')).length,
  };
}

// Marca el comando como explorado (primera palabra, en minúsculas).
function registrarUso(done, linea) {
  const w = lc(String(linea).trim().split(/\s+/)[0] || '').replace(/^\.?\//, '');
  if (w && /^[a-z0-9_.\-]+$/.test(w) && done) done['uso:' + w] = 1;
}

// Importa retos desde texto JSON: { formato, retos: [...] }, una lista o un solo reto.
// Devuelve { ok, retos, errores }: solo entran los retos válidos y con id que no esté ocupado.
const MAX_IMPORTAR = 50;
function importarTexto(texto, idsOcupados) {
  let datos;
  try { datos = JSON.parse(texto); } catch (e) { return { ok: false, retos: [], errores: ['El archivo no es JSON válido.'] }; }
  let lista;
  if (Array.isArray(datos)) lista = datos;
  else if (datos && typeof datos === 'object' && Array.isArray(datos.retos)) lista = datos.retos;
  else if (datos && typeof datos === 'object') lista = [datos];
  else return { ok: false, retos: [], errores: ['El contenido no es un reto ni una lista de retos.'] };
  if (lista.length > MAX_IMPORTAR) return { ok: false, retos: [], errores: [`Máximo ${MAX_IMPORTAR} retos por archivo.`] };
  const ocupados = new Set(idsOcupados || []);
  const retos = [], errores = [];
  for (const r of lista) {
    const err = validar(r);
    if (err) { errores.push(err); continue; }
    if (ocupados.has(r.id)) { errores.push(`${r.id}: ya existe un reto con ese id.`); continue; }
    ocupados.add(r.id);
    retos.push(r);
  }
  return { ok: retos.length > 0, retos, errores };
}

const api = { CONSOLAS, TIPOS, validar, nodo, comprobar, evaluar, ordenesPreparar, preparar, progreso, registrarUso, importarTexto };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Escenarios = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
