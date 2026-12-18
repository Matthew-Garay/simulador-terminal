// Utilidades compartidas por los simuladores de CMD, PowerShell y Linux: huella SHA-256,
// comparación de textos línea a línea (formatos de diff y de fc) y archivos comprimidos simulados.
// Sin DOM: funciona en el navegador (window.Herramientas) y en Node (module.exports).
(function (root) {
'use strict';

// ---------- SHA-256 (FIPS 180-4) ----------
const K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];
const H0 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
const rot = (x, n) => (x >>> n) | (x << (32 - n));

// Huella SHA-256 de unos bytes, en hexadecimal minúscula.
function sha256Bytes(bytes) {
  const largo = bytes.length, bits = largo * 8;
  const total = Math.ceil((largo + 9) / 64) * 64;          // bytes + 0x80 + longitud de 64 bits
  const m = new Uint8Array(total);
  m.set(bytes);
  m[largo] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(total - 8, Math.floor(bits / 0x100000000));
  dv.setUint32(total - 4, bits >>> 0);
  let h = H0.slice();
  const w = new Uint32Array(64);
  for (let off = 0; off < total; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
    for (let i = 16; i < 64; i++) {
      const s0 = rot(w[i - 15], 7) ^ rot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rot(w[i - 2], 17) ^ rot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const S1 = rot(e, 6) ^ rot(e, 11) ^ rot(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = rot(a, 2) ^ rot(a, 13) ^ rot(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    h = [a, b, c, d, e, f, g, hh].map((v, i) => (h[i] + v) >>> 0);
  }
  return h.map(x => x.toString(16).padStart(8, '0')).join('');
}
// Huella de un texto (se codifica en UTF-8, como harían los archivos en disco).
function sha256(texto) {
  return sha256Bytes(new TextEncoder().encode(String(texto ?? '')));
}

// ---------- comparación línea a línea (LCS) ----------
// Tramos distintos entre dos listas de líneas: { a0, a1, b0, b1 } (a1 y b1 exclusivos, base 0).
function tramos(a, b) {
  const n = a.length, m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    }
  }
  const res = [];
  let i = 0, j = 0, cur = null;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      if (cur) { cur.a1 = i; cur.b1 = j; res.push(cur); cur = null; }
      i++; j++;
    } else {
      if (!cur) cur = { a0: i, b0: j };
      if (j < m && (i >= n || L[i][j + 1] >= L[i + 1][j])) j++;
      else i++;
    }
  }
  if (cur) { cur.a1 = i; cur.b1 = j; res.push(cur); }
  return res;
}

// Rango de líneas en formato diff: "5" o "5,7".
const rango = (ini, fin) => (ini === fin ? String(ini) : `${ini},${fin}`);

// Salida de diff en formato "normal" (la de Linux sin opciones). Devuelve una lista de líneas;
// vacía si los textos son iguales.
function diffNormal(a, b) {
  const out = [];
  for (const t of tramos(a, b)) {
    const na = t.a1 - t.a0, nb = t.b1 - t.b0;
    if (na && nb) {
      out.push(`${rango(t.a0 + 1, t.a1)}c${rango(t.b0 + 1, t.b1)}`);
      for (let k = t.a0; k < t.a1; k++) out.push(`< ${a[k]}`);
      out.push('---');
      for (let k = t.b0; k < t.b1; k++) out.push(`> ${b[k]}`);
    } else if (na) {
      out.push(`${rango(t.a0 + 1, t.a1)}d${t.b0}`);
      for (let k = t.a0; k < t.a1; k++) out.push(`< ${a[k]}`);
    } else {
      out.push(`${t.a0}a${rango(t.b0 + 1, t.b1)}`);
      for (let k = t.b0; k < t.b1; k++) out.push(`> ${b[k]}`);
    }
  }
  return out;
}

// Salida de fc (CMD): bloques "*****" con las líneas que difieren de cada archivo.
// Devuelve { lineas, iguales }.
function fcSalida(a, b, nombreA, nombreB) {
  const ts = tramos(a, b);
  const cab = `Comparando archivos ${nombreA} y ${nombreB}`;
  if (!ts.length) return { lineas: [cab, 'FC: no se encontraron diferencias'], iguales: true };
  const lineas = [cab];
  for (const t of ts) {
    lineas.push(`***** ${nombreA}`);
    for (let k = t.a0; k < t.a1; k++) lineas.push(a[k]);
    lineas.push(`***** ${nombreB}`);
    for (let k = t.b0; k < t.b1; k++) lineas.push(b[k]);
    lineas.push('*****');
  }
  return { lineas, iguales: false };
}

// ---------- archivos comprimidos simulados (tar, zip) ----------
// Un archivo comprimido es un texto con cabecera y la lista de entradas en JSON. No es un
// archivo real: el simulador lo crea y lo lee, pero no se puede abrir fuera de él.
const MARCA_ARCHIVO = 'SIMTERM-ARCHIVO 1';
function empaquetar(entradas) {
  return MARCA_ARCHIVO + '\n' + JSON.stringify(entradas) + '\n';
}
// Devuelve la lista de entradas o null si el texto no es un archivo comprimido simulado.
function leerArchivo(texto) {
  if (typeof texto !== 'string' || !texto.startsWith(MARCA_ARCHIVO + '\n')) return null;
  try {
    const e = JSON.parse(texto.slice(MARCA_ARCHIVO.length + 1));
    return Array.isArray(e) && e.every(x => x && typeof x.ruta === 'string') ? e : null;
  } catch (err) {
    return null;
  }
}

const api = { sha256, sha256Bytes, tramos, diffNormal, fcSalida, MARCA_ARCHIVO, empaquetar, leerArchivo };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Herramientas = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
