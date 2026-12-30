{
// Diagnóstico local: los errores de la página se guardan en localStorage (sin enviar nada)
// y el botón "Diagnóstico" los descarga en un archivo JSON.
const KEY_DIAG = 'simterm-diagnostico';
const MAX_DIAG = 50;
function registraError(tipo, msg, extra) {
  try {
    const lista = JSON.parse(localStorage.getItem(KEY_DIAG) || '[]');
    lista.push({ t: new Date().toISOString(), tipo, msg: String(msg || '').slice(0, 500), ...extra });
    localStorage.setItem(KEY_DIAG, JSON.stringify(lista.slice(-MAX_DIAG)));
  } catch (err) { /* almacenamiento bloqueado o lleno: no se registra */ }
}
window.addEventListener('error', e => registraError('error', e.message, { archivo: e.filename, linea: e.lineno, columna: e.colno }));
window.addEventListener('unhandledrejection', e => registraError('promesa', e.reason && e.reason.message ? e.reason.message : e.reason));
function descargaDiagnostico() {
  let errores = [];
  try { errores = JSON.parse(localStorage.getItem(KEY_DIAG) || '[]'); } catch (err) { errores = []; }
  const informe = { version: 1, fecha: new Date().toISOString(), navegador: navigator.userAgent, errores };
  const url = URL.createObjectURL(new Blob([JSON.stringify(informe, null, 2)], { type: 'application/json' }));
  const enlace = document.createElement('a');
  enlace.href = url; enlace.download = 'simulador-diagnostico.json';
  document.body.appendChild(enlace); enlace.click(); enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  avisar(errores.length ? `Diagnóstico descargado: ${errores.length} error(es) registrados.` : 'Diagnóstico descargado: no hay errores registrados.');
}
document.getElementById('diagnostico').addEventListener('click', descargaDiagnostico);

// Modo examen: examen en curso y último informe mostrado (ver "modo examen" más abajo).
let examen = null;
let examenVista = null;
const CMD = TermEngine, LIN = LinuxEngine, LEC = LECCIONES, EXPLICAR = window.Explicar;
const COM = ComandosRef.buildComandos(CMD, LIN);
const KEY = 'simterm-v1', KEY_LIN = 'simterm-lin-v1', KEY_SRV = 'simterm-srv-v1';
const SRV = { createState: LIN.createStateServidor };
const ORDER = ['cmd', 'ps', 'lin', 'srv'];
const TITLES = { cmd: 'Símbolo del sistema', ps: 'PowerShell', lin: 'Linux · bash', srv: 'Servidor · web01' };
const NIVEL = { 'Básico': 'b', 'Intermedio': 'i', 'Avanzado': 'a' };
const SHELL_NAME = { cmd: 'CMD', ps: 'PowerShell', lin: 'Linux', srv: 'Servidor', win: 'Windows' };
const SHELLS = { com: ['cmd', 'ps', 'lin', 'srv'], lec: ['cmd', 'ps', 'lin', 'srv'], ex: ['win', 'lin', 'srv'], esc: ['cmd', 'ps', 'lin', 'srv'] };
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

const load = (k, E) => { try { return E.createState(JSON.parse(localStorage.getItem(k))); } catch (e) { return E.createState(); } };
let st = load(KEY, CMD), lst = load(KEY_LIN, LIN), sst = load(KEY_SRV, SRV);
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ fs: st.fs, env: st.env, done: st.done, red: st.red, procs: st.procs, servicios: st.servicios, usuarios: st.usuarios }));
    localStorage.setItem(KEY_LIN, JSON.stringify({ fs: lst.fs, env: lst.env, done: lst.done, procs: lst.procs, red: lst.red }));
    localStorage.setItem(KEY_SRV, JSON.stringify({ fs: sst.fs, env: sst.env, done: sst.done, procs: sst.procs, red: sst.red, servicios: sst.servicios }));
    avisoGuardado = false;
  } catch (e) {
    // Una vez por fallo seguido, para no repetirlo en cada comando.
    if (!avisoGuardado) { avisoGuardado = true; print(cur, [{ t: '[Aviso] No se pudo guardar el disco en este navegador (sin espacio o bloqueado). Si cierras la página, perderás los cambios. Usa Exportar para guardarlo en un archivo.', c: 'err' }]); }
  }
};
let avisoGuardado = false;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const md = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');
const doneEx = (sh, x) => (sh === 'srv' ? !!sst.done[x.id] : sh === 'lin' ? !!lst.done[x.id] : !!st.done[x.id]);
// Lista de retos de cada pestaña de Retos: CMD/PowerShell, Linux o servidor.
const ejerciciosDe = sh => (sh === 'srv' ? LIN.EXERCISES_SERVIDOR : sh === 'lin' ? LIN.EXERCISES : CMD.EXERCISES);
// Disco (estado) de una sesión y de una consola de escenario.
const discoDe = s => (s.t === 'srv' ? sst : s.t === 'lin' ? lst : st);
const discoPorConsola = c => (c === 'srv' ? sst : c === 'lin' ? lst : st);

// ---------- consolas ----------
const S = {};
for (const t of ORDER) {
  const scr = document.getElementById('scr-' + t);
  S[t] = { t, scr, out: scr.querySelector('.out'), pr: scr.querySelector('.pr'), inp: scr.querySelector('input'),
    tab: document.getElementById('tab-' + t), se: t === 'cmd' || t === 'ps' ? CMD.newSession(t) : LIN.newSession(t === 'srv'), hi: null, draft: '', comp: null, runs: 0, job: null, timer: null };
}
let cur = S.cmd;
const isLin = s => s.t === 'lin' || s.t === 'srv';   // Linux del PC y servidor: misma gramática de comandos
const eng = s => (isLin(s) ? LIN : CMD);

function print(s, arr) {
  const f = document.createDocumentFragment();
  for (const l of arr) {
    const d = document.createElement('div');
    d.textContent = l.t;
    if (l.c) d.className = l.c;
    f.appendChild(d);
  }
  s.out.appendChild(f);
  while (s.out.childElementCount > 3000) s.out.firstChild.remove();
}
const refresh = s => { s.pr.textContent = eng(s).prompt(s.se); s.scr.scrollTop = s.scr.scrollHeight; };
// ---------- trabajos en marcha (ping -t): una línea por intervalo, Ctrl+C para parar ----------
function mostrar(s, lineas) { print(s, lineas.map(t => ({ t }))); }
function pararTrabajo(s) { clearInterval(s.timer); s.timer = null; s.job = null; }
function empezarTrabajo(s, job) {
  s.job = job;
  s.timer = setInterval(() => {
    const x = job.avanzar();
    mostrar(s, x.lineas);
    if (x.fin) { pararTrabajo(s); refresh(s); }
  }, job.intervaloMs);
}
function cancelarTrabajo(s) {
  const x = s.job.cancelar();
  pararTrabajo(s);
  mostrar(s, x.lineas);
  refresh(s);
}
function boot(s) {
  pararTrabajo(s);
  s.out.textContent = '';
  s.runs = 0;
  s.se = isLin(s) ? LIN.newSession(s.t === 'srv') : CMD.newSession(s.t);
  s.scr.style.removeProperty('--tbg'); s.scr.style.removeProperty('--tfg');
  s.tab.querySelector('.lbl').textContent = TITLES[s.t];
  const banner = isLin(s) ? (s.t === 'srv' ? LIN.BANNER_SERVIDOR : LIN.BANNER) : CMD.BANNER[s.t];
  print(s, banner.split('\n').map((t, i) => ({ t, c: i === 0 ? 'hl' : '' })));
  refresh(s);
}
function updateStatus() {
  document.getElementById('st-shell').textContent = TITLES[cur.t];
  document.getElementById('st-runs').textContent = `${cur.runs} ${cur.runs === 1 ? 'comando' : 'comandos'} en esta sesión`;
}
function run(s, line) {
  print(s, [{ t: eng(s).prompt(s.se) + line }]);
  s.runs++;
  ESC.registrarUso(discoDe(s).done, line);
  const r = isLin(s) ? LIN.exec(discoDe(s), s.se, line) : CMD.exec(st, s.se, line);
  if (r.clear) s.out.textContent = '';
  print(s, r.out);
  contarErroresExamen(r);
  if (r.job) empezarTrabajo(s, r.job);
  if (r.color !== undefined) {
    if (r.color) { s.scr.style.setProperty('--tbg', r.color.bg); s.scr.style.setProperty('--tfg', r.color.fg); }
    else { s.scr.style.removeProperty('--tbg'); s.scr.style.removeProperty('--tfg'); }
  }
  if (r.title !== undefined) s.tab.querySelector('.lbl').textContent = r.title || TITLES[s.t];
  if (r.reset) print(s, [{ t: '' }, { t: isLin(s) ? '[Sesión cerrada con exit. Se abrió una terminal nueva.]' : '[La sesión terminó. Se abrió una nueva.]' }, { t: '' }]);
  if (isLin(s)) LIN.checkExercises(discoDe(s)); else CMD.checkExercises(st);
  comprobarEscenarios(s);
  actualizaExamen();
  save();
  paintGlobal();
  renderNav();
  refresh(s);
  updateStatus();
}
// «Explícame»: explica el comando escrito (o el último ejecutado) pieza a pieza, sin ejecutarlo.
function explicarEn(s) {
  const linea = s.inp.value.trim() || s.se.hist[s.se.hist.length - 1] || '';
  if (!linea) { print(s, [{ t: 'Escribe un comando y pulsa Explícame para ver qué hace cada parte.', c: 'hl' }]); refresh(s); return; }
  const filas = EXPLICAR.explicar(s.t, linea, CMD, LIN);
  print(s, [{ t: `Explicación de: ${linea}`, c: 'hl' }, ...filas.map(([p, t]) => ({ t: `  • ${p}: ${t}` })), { t: '' }]);
  refresh(s);
}
document.getElementById('explica').addEventListener('click', () => { explicarEn(cur); cur.inp.focus({ preventScroll: true }); });
function pick(s) {
  cur = s;
  document.documentElement.dataset.s = s.t;   // acento de la consola activa
  for (const x of Object.values(S)) {
    const on = x === s;
    x.tab.setAttribute('aria-selected', on); x.tab.tabIndex = on ? 0 : -1; x.scr.hidden = !on;
  }
  refresh(s);
  updateStatus();
}
for (const s of Object.values(S)) {
  s.tab.addEventListener('click', () => { pick(s); s.inp.focus(); });
  s.scr.addEventListener('click', () => { if (getSelection().isCollapsed) s.inp.focus({ preventScroll: true }); });
  s.inp.addEventListener('input', () => { s.comp = null; });
  s.inp.addEventListener('keydown', e => {
    const k = e.ctrlKey && /^[lc]$/i.test(e.key) ? 'ctrl-' + e.key.toLowerCase() : e.key;
    if (k === 'ctrl-c' && !s.job && s.inp.selectionStart !== s.inp.selectionEnd) return; // con texto marcado, Ctrl+C copia
    if (accion(s, k, e.shiftKey)) e.preventDefault();
  });
}
// Una acción de consola; la usan el teclado y los botones del móvil. Devuelve true si la atendió.
function accion(s, k, shift) {
  const h = s.se.hist, inp = s.inp;
  // Con un trabajo en marcha (ping -t), Ctrl+C lo para y Enter no lanza otro comando.
  if (s.job && k === 'ctrl-c') { cancelarTrabajo(s); return true; }
  if (s.job && k === 'Enter') return true;
  if (k === 'Enter') { const v = inp.value; inp.value = ''; s.hi = null; s.comp = null; run(s, v); }
  else if (k === 'ArrowUp' || k === 'ArrowDown') {
    if (!h.length) return false;
    if (s.hi === null) { s.draft = inp.value; s.hi = h.length; }
    s.hi = Math.max(0, Math.min(h.length, s.hi + (k === 'ArrowUp' ? -1 : 1)));
    inp.value = s.hi === h.length ? s.draft : h[s.hi];
    inp.setSelectionRange(inp.value.length, inp.value.length);
  } else if (k === 'Tab') {
    if (!s.comp) s.comp = { list: isLin(s) ? LIN.complete(discoDe(s), s.se, inp.value) : CMD.complete(st, s.se, inp.value), i: -1 };
    const c = s.comp;
    if (c.list.length) { c.i = (c.i + (shift ? -1 : 1) + c.list.length) % c.list.length; inp.value = c.list[c.i]; }
  } else if (k === 'ctrl-l') { s.out.textContent = ''; refresh(s); }
  else if (k === 'ctrl-c') {
    print(s, [{ t: eng(s).prompt(s.se) + inp.value + '^C' }]);
    inp.value = ''; s.comp = null;
    if (!isLin(s)) CMD.top(s.se).pending = null;
    refresh(s);
  } else if (k === 'Escape') { inp.value = ''; s.comp = null; }
  else return false;
  return true;
}
// Barra de teclas del móvil: Tab, flechas, Ctrl+C y los símbolos difíciles de teclear.
const teclas = document.querySelector('.mkeys');
// Sin esto, tocar un botón quita el foco al campo y el teclado del móvil se cierra.
['pointerdown', 'mousedown'].forEach(t => teclas.addEventListener(t, e => { if (e.target.closest('button')) e.preventDefault(); }));
teclas.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const s = cur, i = s.inp;
  if (b.dataset.k) accion(s, b.dataset.k, false);
  else {
    i.setRangeText(b.dataset.i, i.selectionStart, i.selectionEnd, 'end');
    if (b.dataset.i === '{ }') i.setSelectionRange(i.selectionStart - 1, i.selectionStart - 1); // cursor dentro de las llaves
    s.comp = null;
  }
  i.focus({ preventScroll: true });
});
document.querySelector('.bar').addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const i = ORDER.indexOf(cur.t), n = S[ORDER[(i + (e.key === 'ArrowRight' ? 1 : ORDER.length - 1)) % ORDER.length]];
  pick(n); n.tab.focus();
});

// escribe un comando en una consola (sin ejecutarlo)
function put(t, text) {
  const s = S[t]; pick(s); s.inp.value = text; s.comp = null; s.inp.focus({ preventScroll: true });
  document.querySelector('.stage').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}
document.addEventListener('click', e => { const b = e.target.closest('.ej'); if (b) put(b.dataset.t, b.dataset.c); });

// ---------- panel de referencia ----------
const nav = { mode: 'com', shell: 'cmd', key: null, q: '', visible: [], pista: {} };

function itemsFor() {
  if (nav.mode === 'com') return COM[nav.shell].map(c => ({ key: c.n, title: c.n, sub: c.q, c }));
  if (nav.mode === 'lec') return LEC[nav.shell].map((l, i) => ({ key: String(i), title: l.titulo, sub: l.nivel, l }));
  if (nav.mode === 'esc') return ESCS.filter(e => e.consola === nav.shell).map(e => ({ key: e.id, title: e.titulo, sub: escHecho(e) ? 'Completado' : 'Pendiente', e, done: escHecho(e) }));
  const lista = ejerciciosDe(nav.shell);
  return lista.map(x => {
    const done = doneEx(nav.shell, x);
    return { key: x.id, title: x.title, sub: `${x.nivel} · ${done ? 'Completado' : 'Pendiente'}`, x, done };
  });
}
function renderNav() {
  for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-selected', String(b.dataset.mode === nav.mode));
  document.getElementById('chips').innerHTML = SHELLS[nav.mode].map(s =>
    `<button class="chip" type="button" data-shell="${s}" aria-pressed="${s === nav.shell}">${SHELL_NAME[s]}</button>`).join('');
  const todos = itemsFor();
  const lista = nav.q ? todos.filter(i => (i.title + ' ' + i.sub).toLowerCase().includes(nav.q)) : todos;
  nav.visible = lista;
  if (!lista.some(i => i.key === nav.key)) nav.key = lista.length ? lista[0].key : null;
  const meta = document.getElementById('meta');
  if (nav.mode === 'esc') meta.textContent = escError ? ESC_ERROR : progresoEsc();
  else if (nav.mode === 'ex') meta.textContent = ['Básico', 'Intermedio', 'Avanzado'].map(n => [n, todos.filter(i => i.x.nivel === n)])
    .filter(([, l]) => l.length).map(([n, l]) => `${n} ${l.filter(i => i.done).length}/${l.length}`).join(' · ');
  else if (nav.mode === 'com') meta.textContent = `${lista.length} ${lista.length === 1 ? 'comando' : 'comandos'}`;
  else meta.textContent = `${lista.length} lecciones`;
  const items = document.getElementById('items');
  items.classList.toggle('mono', nav.mode === 'com');
  items.innerHTML = lista.map(i => `<button class="item${i.done ? ' done' : ''}" type="button" data-key="${esc(i.key)}" aria-current="${i.key === nav.key}">` +
    `<span class="it-t">${esc(i.title)}</span><span class="it-s">${esc(i.sub || '')}</span></button>`).join('') ||
    '<p class="vacio">Nada coincide con la búsqueda.</p>';
  renderDoc();
}
function pager() {
  const lista = nav.visible;
  const i = lista.findIndex(x => x.key === nav.key);
  return `<nav class="pager" aria-label="Anterior y siguiente">` +
    `<button type="button" data-step="-1"${i <= 0 ? ' disabled' : ''}>Anterior</button>` +
    `<span>${i + 1} de ${lista.length}</span>` +
    `<button type="button" data-step="1"${i >= lista.length - 1 ? ' disabled' : ''}>Siguiente</button></nav>`;
}
function docCom(c) {
  return `<h2><code>${esc(c.n)}</code></h2>
    <p class="doc-q">${esc(c.q)}</p>
    <h3>Sintaxis</h3>
    <pre class="sint">${esc(c.s)}</pre>
    ${c.o.length ? `<h3>Opciones</h3><ul class="opc">${c.o.map(o => `<li>${md(o)}</li>`).join('')}</ul>` : ''}
    ${c.ej.length ? `<h3>Pruébalo</h3><ul class="ejs">${c.ej.map(e => `<li><code>${esc(e)}</code><button class="ej" type="button" data-t="${nav.shell}" data-c="${esc(e)}">Escribir en la consola</button></li>`).join('')}</ul>` : ''}
    ${c.t ? `<p class="consejo"><strong>Consejo.</strong> ${esc(c.t)}</p>` : ''}
    ${pager()}`;
}
function docLec(l) {
  const pasos = l.pasos.map(p => `<li>${p.texto ? `<p>${md(p.texto)}</p>` : ''}` +
    `${p.cmd ? `<div class="paso-cmd"><code>${esc(p.cmd)}</code><button class="ej" type="button" data-t="${nav.shell}" data-c="${esc(p.cmd)}">Escribir en la consola</button>${p.error ? '<span class="tag-err">Debe fallar</span>' : ''}</div>` : ''}` +
    `${p.salida ? `<pre class="salida">${esc(p.salida)}</pre>` : ''}</li>`).join('');
  return `<span class="badge ${NIVEL[l.nivel] || ''}">${esc(l.nivel)}</span>
    <h2>${esc(l.titulo)}</h2>
    <p class="doc-q">${md(l.objetivo)}</p>
    <ol class="pasos">${pasos}</ol>
    <h3>Errores comunes</h3>
    <dl class="errs">${l.errores.map(e => `<div><dt><code>${esc(e.msg)}</code></dt><dd>${md(e.que)}</dd></div>`).join('')}</dl>
    <h3>Para recordar</h3>
    <ul class="opc">${l.repaso.map(r => `<li>${md(r)}</li>`).join('')}</ul>
    ${pager()}`;
}
function docEx(x) {
  const hecho = doneEx(nav.shell, x), vistas = nav.pista[x.id] || 0;
  const sol = nav.shell === 'lin' || nav.shell === 'srv' ? [[nav.shell, x.lin]] : [['cmd', x.cmd], ['ps', x.ps]];
  const solucion = `<details class="sol"${vistas >= 3 && !hecho ? ' open' : ''}><summary>Ver la solución</summary>
      <ul class="ejs">${sol.map(([t, c]) => `<li><span class="sl">${SHELL_NAME[t]}</span><code>${esc(c)}</code><button class="ej" type="button" data-t="${t}" data-c="${esc(c)}">Escribir en la consola</button></li>`).join('')}</ul>
    </details>`;
  // Primero las pistas, de una en una; la solución, después de la tercera (o si ya está hecho).
  const ayuda = sinPistas()
    ? '<p class="consejo"><strong>Modo sin ayuda.</strong> No hay pistas ni solución. Usa la ayuda de los comandos (help, man o Get-Help).</p>'
    : `<h3>Pistas</h3>
      ${vistas ? `<ol class="pistas">${x.pistas.slice(0, vistas).map(p => `<li>${md(p)}</li>`).join('')}</ol>` : ''}
      ${vistas < 3 ? `<button type="button" class="acc" data-pista="${esc(x.id)}">${vistas ? 'Siguiente pista' : 'Dame una pista'} (${vistas}/3)</button>` : ''}
      ${vistas >= 3 || hecho ? solucion : '<p class="doc-q">La solución aparece después de la tercera pista.</p>'}`;
  return `<span class="badge ${NIVEL[x.nivel] || ''}">${esc(x.nivel)}</span>
    <h2>${esc(x.title)}</h2>
    <p class="doc-q">${esc(x.text)}</p>
    <span class="ex-estado${hecho ? ' ok' : ''}">${hecho ? 'Completado' : 'Pendiente'}</span>
    ${ayuda}
    ${pager()}`;
}
function renderDocBase() {
  const doc = document.getElementById('doc');
  const it = nav.visible.find(i => i.key === nav.key);
  // Modo sin ayuda: la referencia y las lecciones (la sintaxis) no se muestran.
  if (sinAyuda && (nav.mode === 'com' || nav.mode === 'lec')) {
    doc.innerHTML = '<p class="consejo"><strong>Modo sin ayuda.</strong> La sintaxis está oculta. Usa help, man o Get-Help en la consola.</p>';
    return;
  }
  if (!it) { doc.innerHTML = '<p class="vacio">Elige algo de la lista.</p>'; return; }
  doc.innerHTML = nav.mode === 'com' ? docCom(it.c) : nav.mode === 'lec' ? docLec(it.l) : nav.mode === 'esc' ? docEsc(it.e) : docEx(it.x);
}
for (const b of document.querySelectorAll('[data-mode]')) {
  b.addEventListener('click', () => {
    nav.mode = b.dataset.mode;
    if (!SHELLS[nav.mode].includes(nav.shell)) nav.shell = SHELLS[nav.mode][0];
    nav.key = null; nav.q = '';
    document.getElementById('buscar').value = '';
    renderNav();
  });
}
document.querySelector('.menu').addEventListener('click', e => {
  const c = e.target.closest('[data-shell]');
  if (c) { nav.shell = c.dataset.shell; nav.key = null; renderNav(); return; }
  const it = e.target.closest('[data-key]');
  if (it) { nav.key = it.dataset.key; renderNav(); }
});
document.getElementById('doc').addEventListener('click', e => {
  const pr = e.target.closest('[data-prep]');
  if (pr) { prepararEscenario(ESCS.find(x => x.id === pr.dataset.prep)); return; }
  const pi = e.target.closest('[data-pista]');
  if (pi) { const id = pi.dataset.pista; nav.pista[id] = Math.min(3, (nav.pista[id] || 0) + 1); renderDoc(); return; }
  const sp = e.target.closest('[data-step]');
  if (!sp) return;
  const i = nav.visible.findIndex(x => x.key === nav.key);
  const n = nav.visible[i + Number(sp.dataset.step)];
  if (n) { nav.key = n.key; renderNav(); document.querySelector('.deck').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }
});
document.getElementById('buscar').addEventListener('input', e => { nav.q = e.target.value.trim().toLowerCase(); renderNav(); });

// ---------- escenarios: retos con preparación, pistas en tres niveles y pruebas ----------
const ESC = window.Escenarios;
const KEY_RETOS = 'simterm-retos-importados';
let ESCS = [], escError = false;
// Retos importados desde archivo: se guardan en el navegador y se validan al cargar.
let escImportados = ESC.importarTexto(localStorage.getItem(KEY_RETOS) || '[]', []).retos;
const ESC_ERROR = 'No se pudieron cargar los escenarios. Abre la página desde su dirección web, no desde un archivo local.';
let sinAyuda = localStorage.getItem('simterm-sin-ayuda') === '1';
const escHecho = e => !!discoPorConsola(e.consola).done['esc:' + e.id];
function progresoEsc() {
  const a = ESC.progreso(st.done), b = ESC.progreso(lst.done), c = ESC.progreso(sst.done);
  return `Retos: ${a.retos + b.retos + c.retos} de ${ESCS.length} · Comandos explorados: ${a.explorados + b.explorados + c.explorados}`;
}
async function cargarEscenarios() {
  let base = [];
  try {
    const datos = await (await fetch('challenges.json')).json();
    base = datos.retos.filter(e => { const err = ESC.validar(e); if (err) console.warn(err); return !err; });
  } catch (err) { escError = true; }
  // Los importados no pueden reemplazar un reto de serie con el mismo id.
  const ids = new Set(base.map(e => e.id));
  ESCS = base.concat(escImportados.filter(e => !ids.has(e.id)));
  renderNav();
  paintGlobal();
}
// Reinicia el disco de la consola del reto (CMD y PowerShell comparten disco) y monta el reto.
function prepararEscenario(e) {
  if (!e) return;
  const s = S[e.consola];
  if (e.consola === 'srv') { const hecho = sst.done; sst = LIN.createStateServidor(); sst.done = hecho; boot(S.srv); }
  else if (e.consola === 'lin') { const hecho = lst.done; lst = LIN.createState(); lst.done = hecho; boot(S.lin); }
  else { const hecho = st.done; st = CMD.createState(); st.done = hecho; boot(S.cmd); boot(S.ps); }
  ESC.preparar(e, discoDe(s), l => (isLin(s) ? LIN.exec(discoDe(s), s.se, l) : CMD.exec(st, s.se, l)));
  s.se.hist.length = 0;
  pick(s);
  print(s, [{ t: `[Reto preparado: ${e.titulo}. Lee el objetivo en el panel.]`, c: 'hl' }]);
  save(); paintGlobal(); renderNav(); updateStatus();
  s.inp.focus({ preventScroll: true });
}
// Tras cada comando: marca como completados los retos de esta consola que ya cumplen sus pruebas.
function comprobarEscenarios(s) {
  const disco = discoDe(s);
  for (const e of ESCS) {
    if (discoPorConsola(e.consola) !== disco) continue;   // el reto va en el disco de esta consola
    if (disco.done['esc:' + e.id] || !ESC.evaluar(e, disco.fs, disco).ok) continue;
    disco.done['esc:' + e.id] = Date.now();
    print(s, [{ t: `✔ Reto completado: ${e.titulo}`, c: 'hl' }]);
  }
}
function docEsc(e) {
  const hecho = escHecho(e), nivel = nav.pista[e.id] || 0, consola = SHELL_NAME[e.consola];
  return `<h2>${esc(e.titulo)}</h2>
    ${escImportados.some(x => x.id === e.id) ? '<span class="badge">Importado</span>' : ''}
    <p class="doc-q">${md(e.objetivo)}</p>
    <span class="ex-estado${hecho ? ' ok' : ''}">${hecho ? 'Completado' : 'Pendiente'}</span>
    <div class="esc-acc"><button type="button" class="acc" data-prep="${esc(e.id)}">Preparar el reto en ${consola}</button>
      <span class="doc-q">Reinicia el disco de ${consola} y monta el reto.</span></div>
    ${sinPistas()
      ? '<p class="consejo"><strong>Modo sin ayuda.</strong> No hay pistas ni solución. Usa la ayuda de los comandos (help, man o Get-Help).</p>'
      : `<h3>Pistas</h3>
        <ol class="pistas">${e.pistas.slice(0, nivel).map(p => `<li>${esc(p)}</li>`).join('')}</ol>
        ${nivel < 3 ? `<button type="button" class="acc" data-pista="${esc(e.id)}">${nivel ? 'Siguiente pista' : 'Dame una pista'} (${nivel}/3)</button>` : '<p class="doc-q">Ya tienes las tres pistas.</p>'}`}
    ${pager()}`;
}

// ---------- modo examen: cinco retos sin pistas, con tiempos y errores ----------
const KEY_EXAMENES = 'simterm-examenes';
const N_EXAMEN = 5;
const sinPistas = () => sinAyuda || !!examen;
const fmtTiempo = ms => { const s = Math.max(0, Math.round(ms / 1000)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
function guardaInformeExamen(resumen) {
  try {
    const lista = JSON.parse(localStorage.getItem(KEY_EXAMENES) || '[]');
    localStorage.setItem(KEY_EXAMENES, JSON.stringify([...lista, resumen].slice(-10)));
  } catch (err) { /* sin almacenamiento: el informe se muestra igual */ }
}
function actualizaBotonExamen() {
  const b = document.getElementById('examen');
  b.textContent = examen ? 'Terminar examen' : 'Iniciar examen de ' + N_EXAMEN + ' retos';
  b.setAttribute('aria-pressed', examen ? 'true' : 'false');
}
function iniciarExamen() {
  if (examen) return;
  // Se eligen retos que aún no están completados; si no hay suficientes, cualquiera.
  const pendientes = ESCS.filter(e => !escHecho(e));
  const pool = (pendientes.length >= N_EXAMEN ? pendientes : ESCS).slice();
  const elegidos = [];
  while (elegidos.length < N_EXAMEN && pool.length) elegidos.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  const ahora = Date.now();
  examen = { inicio: ahora, comandos: 0, errores: 0, retos: elegidos.map(e => ({ id: e.id, consola: e.consola, titulo: e.titulo, t0: ahora, t1: null })) };
  examenVista = null;
  document.querySelector('.seg [data-mode="esc"]').click();
  const primero = elegidos[0];
  nav.shell = primero.consola; nav.key = primero.id;
  pick(S[primero.consola]);
  actualizaBotonExamen(); renderNav(); renderDoc();
}
function contarErroresExamen(r) {
  if (!examen) return;
  examen.comandos++;
  if (r.error) examen.errores++;
}
function actualizaExamen() {
  if (!examen) return;
  for (const r of examen.retos) {
    if (r.t1) continue;
    const e = ESCS.find(x => x.id === r.id);
    if (e && escHecho(e)) r.t1 = discoPorConsola(e.consola).done['esc:' + e.id] || Date.now();
  }
  if (examen.retos.every(r => r.t1)) terminarExamen(); else renderDoc();
}
function terminarExamen() {
  if (!examen) return;
  const r = examen, fin = Date.now();
  const resumen = {
    fecha: new Date(fin).toISOString(), duracion_s: Math.round((fin - r.inicio) / 1000),
    completados: r.retos.filter(x => x.t1).length, total: r.retos.length,
    comandos: r.comandos, comandos_con_error: r.errores,
    retos: r.retos.map(x => ({ titulo: x.titulo, consola: SHELL_NAME[x.consola], completado: !!x.t1, segundos: x.t1 ? Math.round((x.t1 - x.t0) / 1000) : null })),
  };
  guardaInformeExamen(resumen);
  examen = null;
  examenVista = resumen;
  actualizaBotonExamen(); renderDoc();
}
function informeExamen(r) {
  const filas = r.retos.map(x => '<li>' + esc(x.titulo) + ' · ' + esc(x.consola) + ' · ' + (x.completado ? 'completado en ' + fmtTiempo(x.segundos * 1000) : 'no completado') + '</li>').join('');
  return '<h2>Informe del examen</h2>'
    + '<p class="doc-q">Completados ' + r.completados + ' de ' + r.total + ' · tiempo total ' + fmtTiempo(r.duracion_s * 1000) + ' · comandos con error ' + r.comandos_con_error + ' de ' + r.comandos + '.</p>'
    + '<ol>' + filas + '</ol>'
    + '<div class="esc-acc"><button type="button" class="acc" data-examen="nuevo">Nuevo examen</button> <button type="button" class="acc" data-examen="cerrar">Volver a la lista</button></div>';
}
// Capa sobre renderDocBase: informe tras terminar, o cabecera con el progreso durante el examen.
function renderDoc() {
  const doc = document.getElementById('doc');
  if (examenVista) { doc.innerHTML = informeExamen(examenVista); return; }
  renderDocBase();
  if (examen) {
    const hechos = examen.retos.filter(x => x.t1).length;
    doc.insertAdjacentHTML('afterbegin', '<p class="examen-barra"><strong>Examen</strong> · ' + hechos + '/' + examen.retos.length + ' completados · tiempo <span id="examen-tiempo">' + fmtTiempo(Date.now() - examen.inicio) + '</span> · <button type="button" class="acc" data-examen="terminar">Terminar examen</button></p>');
  }
}
document.getElementById('examen').addEventListener('click', () => (examen ? terminarExamen() : iniciarExamen()));
document.getElementById('doc').addEventListener('click', e => {
  const b = e.target.closest('[data-examen]');
  if (!b) return;
  const accion = b.dataset.examen;
  if (accion === 'terminar') terminarExamen();
  else if (accion === 'nuevo') { examenVista = null; iniciarExamen(); }
  else { examenVista = null; renderDoc(); }
});
setInterval(() => { const t = document.getElementById('examen-tiempo'); if (t && examen) t.textContent = fmtTiempo(Date.now() - examen.inicio); }, 1000);
actualizaBotonExamen();

// ---------- progreso ----------
function paintGlobal() {
  // Retos = ejercicios de las tres consolas + escenarios (incluidos los importados).
  const hechosEjercicios = CMD.EXERCISES.filter(x => st.done[x.id]).length + LIN.EXERCISES.filter(x => lst.done[x.id]).length + LIN.EXERCISES_SERVIDOR.filter(x => sst.done[x.id]).length;
  const all = CMD.EXERCISES.length + LIN.EXERCISES.length + LIN.EXERCISES_SERVIDOR.length + ESCS.length;
  const done = hechosEjercicios + ESCS.filter(escHecho).length;
  document.getElementById('total').textContent = `${done}/${all}`;
  document.getElementById('gfill').style.width = (100 * done / all) + '%';
}

// ---------- reiniciar (con doble pulsación) ----------
const rb = document.getElementById('reset');
let armed = null;
rb.addEventListener('click', () => {
  if (!armed) {
    rb.classList.add('arm'); rb.textContent = 'Pulsa otra vez: se borra todo';
    armed = setTimeout(() => { armed = null; rb.classList.remove('arm'); rb.textContent = 'Reiniciar discos'; }, 4000);
    return;
  }
  clearTimeout(armed); armed = null; rb.classList.remove('arm'); rb.textContent = 'Reiniciar discos';
  st = CMD.createState(); lst = LIN.createState(); sst = LIN.createStateServidor(); save();
  Object.values(S).forEach(boot);
  paintGlobal(); renderNav(); updateStatus(); cur.inp.focus({ preventScroll: true });
});

// ---------- disco: exportar e importar ----------
const aviso = document.getElementById('aviso');
const avisar = (texto, error) => { aviso.textContent = texto; aviso.classList.toggle('err', !!error); };
document.getElementById('exportar').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([VFS.exportar({ cmd: st, lin: lst, srv: sst })], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'simulador-disco.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  avisar('Disco exportado.');
});
const fichero = document.getElementById('fichero');
document.getElementById('importar').addEventListener('click', () => fichero.click());
fichero.addEventListener('change', async () => {
  const f = fichero.files[0];
  fichero.value = '';
  if (!f) return;
  const r = VFS.importar(await f.text());
  if (!r.ok) { avisar('No se importó: ' + r.error, true); return; }
  st = CMD.createState(r.estado.cmd); lst = LIN.createState(r.estado.lin); sst = LIN.createStateServidor(r.estado.srv); save();
  Object.values(S).forEach(boot);
  paintGlobal(); renderNav(); updateStatus(); cur.inp.focus({ preventScroll: true });
  avisar('Disco importado.');
});

// ---------- retos importados: un archivo JSON con uno o varios escenarios ----------
const ficheroRetos = document.getElementById('fichero-retos');
document.getElementById('importar-retos').addEventListener('click', () => ficheroRetos.click());
ficheroRetos.addEventListener('change', async () => {
  const f = ficheroRetos.files[0];
  ficheroRetos.value = '';
  if (!f) return;
  if (f.size > 512 * 1024) { avisar('No se importó: el archivo pasa de 512 KB.', true); return; }
  const r = ESC.importarTexto(await f.text(), ESCS.map(e => e.id));
  if (!r.ok) { avisar('No se importó ningún reto: ' + r.errores[0], true); return; }
  escImportados = escImportados.concat(r.retos);
  try { localStorage.setItem(KEY_RETOS, JSON.stringify(escImportados)); } catch (err) {}
  ESCS = ESCS.concat(r.retos);
  renderNav(); paintGlobal();
  const n = r.retos.length;
  avisar(`Retos importados: ${n}.` + (r.errores.length ? ` Omitidos: ${r.errores.length} (${r.errores[0]})` : ''), r.errores.length > 0);
});
document.getElementById('quitar-retos').addEventListener('click', () => {
  if (!escImportados.length) { avisar('No hay retos importados.'); return; }
  const n = escImportados.length, ids = new Set(escImportados.map(e => e.id));
  escImportados = [];
  try { localStorage.removeItem(KEY_RETOS); } catch (err) {}
  ESCS = ESCS.filter(e => !ids.has(e.id));
  renderNav(); paintGlobal();
  avisar(`Se quitaron ${n} ${n === 1 ? 'reto importado' : 'retos importados'}.`);
});

// ---------- arranque ----------
Object.values(S).forEach(boot);
paintGlobal();
renderNav();
pick(S.cmd);
const sinCaja = document.getElementById('sinayuda');
sinCaja.checked = sinAyuda;
sinCaja.addEventListener('change', () => {
  sinAyuda = sinCaja.checked;
  try { localStorage.setItem('simterm-sin-ayuda', sinAyuda ? '1' : '0'); } catch (err) {}
  renderDoc();
});
// ---------- tema (oscuro por defecto) y panel de sintaxis plegable ----------
const temaBoton = document.getElementById('tema');
let tema = localStorage.getItem('simterm-tema') === 'claro' ? 'claro' : 'oscuro';
const aplicarTema = () => {
  if (tema === 'claro') document.documentElement.dataset.tema = 'claro';
  else delete document.documentElement.dataset.tema;
  temaBoton.textContent = tema === 'claro' ? 'Tema oscuro' : 'Tema claro';
  temaBoton.setAttribute('aria-pressed', String(tema === 'claro'));
};
temaBoton.addEventListener('click', () => {
  tema = tema === 'claro' ? 'oscuro' : 'claro';
  try { localStorage.setItem('simterm-tema', tema); } catch (err) {}
  aplicarTema();
});
aplicarTema();
const plegarBoton = document.getElementById('plegar');
const trabajo = document.querySelector('.work');
plegarBoton.addEventListener('click', () => {
  const plegado = !trabajo.classList.contains('plegado');
  trabajo.classList.toggle('plegado', plegado);
  plegarBoton.setAttribute('aria-pressed', String(plegado));
  plegarBoton.textContent = plegado ? 'Mostrar sintaxis' : 'Ocultar sintaxis';
});
cargarEscenarios();
S.cmd.inp.focus({ preventScroll: true });
}
