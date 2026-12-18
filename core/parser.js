// Utilidades de análisis compartidas por los motores. Sin DOM.
// Funciona en el navegador (window.Parser) y en Node (module.exports).
(function (root) {
'use strict';

// Divide s por los separadores de seps, ignorando lo que va entre comillas
// y, si ps es true (PowerShell), lo que va entre paréntesis o llaves.
// Devuelve [{ s: trozo, sep: separador que lo cierra o null }].
function splitTop(s, seps, ps) {
  const out = []; let q = null, depth = 0, start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === q) q = null; continue; }
    if (ch === '"' || (ps && ch === "'")) { q = ch; continue; }
    if (ps && (ch === '{' || ch === '(')) { depth++; continue; }
    if (ps && (ch === '}' || ch === ')')) { depth--; continue; }
    if (depth) continue;
    const sep = seps.find(x => s.startsWith(x, i));
    if (sep) { out.push({ s: s.slice(start, i), sep }); i += sep.length - 1; start = i + 1; }
  }
  out.push({ s: s.slice(start), sep: null });
  return out;
}

const api = { splitTop };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Parser = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
