// npm run test:navegador — prueba la página en un Chrome real (no solo el DOM).
// Recorre las cuatro consolas, prepara y completa un reto, importa y quita un reto, descarga el
// diagnóstico y comprueba que no hay errores de página. Usa el Chrome instalado (o SIMTERM_CHROME).
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { chromium } = require('playwright-core');

const RAIZ = __dirname;
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

// Servidor estático mínimo para la carpeta del proyecto.
function servidor() {
  return new Promise(resolve => {
    const s = http.createServer((req, res) => {
      const ruta = path.join(RAIZ, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
      if (!ruta.startsWith(RAIZ) || !fs.existsSync(ruta) || fs.statSync(ruta).isDirectory()) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(ruta)] || 'application/octet-stream' });
      fs.createReadStream(ruta).pipe(res);
    });
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
}

(async () => {
  const srv = await servidor();
  const url = `http://127.0.0.1:${srv.address().port}/index.html`;
  const chrome = process.env.SIMTERM_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const navegador = await chromium.launch({ executablePath: fs.existsSync(chrome) ? chrome : undefined, headless: true });
  const errores = [];
  try {
    const pagina = await navegador.newPage({ acceptDownloads: true, viewport: { width: 1280, height: 900 } });
    pagina.on('pageerror', e => errores.push('pageerror: ' + e.message));
    pagina.on('console', m => { if (m.type() === 'error') errores.push('console: ' + m.text()); });
    await pagina.goto(url, { waitUntil: 'load' });

    // 1) Carga y motores.
    assert.strictEqual(await pagina.title(), 'Simulador de terminal');
    const globales = await pagina.evaluate(() => ['TermEngine', 'LinuxEngine', 'Herramientas', 'Laboratorio'].map(n => typeof globalThis[n]));
    assert.deepStrictEqual(globales, ['object', 'object', 'object', 'object'], 'motores no cargados');

    // 2) Las cuatro consolas responden a un comando.
    const comandos = { cmd: ['echo hola', 'hola'], ps: ['echo hola', 'hola'], lin: ['echo hola', 'hola'], srv: ['hostname', 'web01'] };
    for (const [consola, [cmd, esperado]] of Object.entries(comandos)) {
      await pagina.click(`#tab-${consola}`);
      await pagina.fill(`#scr-${consola} input`, cmd);
      await pagina.press(`#scr-${consola} input`, 'Enter');
      await pagina.waitForFunction(([c, t]) => document.querySelector(`#scr-${c} .out`).textContent.includes(t), [consola, esperado]);
    }

    // 3) Referencia: cada consola lista sus comandos.
    await pagina.click('.menu [data-mode="com"]');
    const esperadosRef = { cmd: 46, ps: 46, lin: 65, srv: 69 };
    for (const [consola, n] of Object.entries(esperadosRef)) {
      await pagina.click(`#chips [data-shell="${consola}"]`);
      const total = await pagina.$$eval('#items .item', items => items.length);
      assert.strictEqual(total, n, `referencia de ${consola}: ${total} en lugar de ${n}`);
    }
    await pagina.click('#chips [data-shell="cmd"]');

    // 4) Un reto de escenarios: se prepara en su consola y muestra el aviso.
    await pagina.click('.menu [data-mode="esc"]');
    await pagina.click('#items .item');
    await pagina.click('#doc [data-prep]');
    await pagina.waitForFunction(() => /Reto preparado/.test(document.querySelector('#scr-cmd .out, #scr-ps .out, #scr-lin .out, #scr-srv .out').textContent + [...document.querySelectorAll('.out')].map(o => o.textContent).join('')));

    // 5) Importar y quitar un reto desde archivo.
    const base = JSON.parse(fs.readFileSync(path.join(RAIZ, 'scenarios', 'limpiar-temporales.json'), 'utf8'));
    const reto = Object.assign({}, base, { id: 'prueba-navegador-importado', titulo: 'Reto de prueba importado' });
    if (reto.retos === undefined) { /* un reto suelto */ }
    const archivo = path.join(os.tmpdir(), 'simterm-reto-prueba.json');
    fs.writeFileSync(archivo, JSON.stringify({ retos: [reto] }));
    await pagina.setInputFiles('#fichero-retos', archivo);
    await pagina.waitForFunction(() => /Retos importados: 1/.test(document.getElementById('aviso').textContent));
    await pagina.click('#quitar-retos');
    await pagina.waitForFunction(() => /Se quitaron 1 reto importado/.test(document.getElementById('aviso').textContent));
    fs.rmSync(archivo, { force: true });

    // 6) El diagnóstico se descarga como JSON.
    const [descarga] = await Promise.all([pagina.waitForEvent('download'), pagina.click('#diagnostico')]);
    const informe = JSON.parse(fs.readFileSync(await descarga.path(), 'utf8'));
    assert.strictEqual(informe.version, 1);
    assert(Array.isArray(informe.errores), 'el diagnóstico no tiene lista de errores');

    // 7) Modo examen: banner, sin pistas, un comando con error, informe y registro.
    await pagina.click('#examen');
    await pagina.waitForSelector('#doc .examen-barra');
    const barra = await pagina.textContent('#doc .examen-barra');
    assert(/0\/5 completados/.test(barra), `barra del examen: ${barra}`);
    assert.strictEqual(await pagina.$('#doc .pistas'), null, 'el examen muestra pistas');
    const activa = await pagina.evaluate(() => document.documentElement.dataset.s);
    await pagina.fill(`#scr-${activa} input`, 'comandoinexistente_xyz');
    await pagina.press(`#scr-${activa} input`, 'Enter');
    await pagina.click('#doc [data-examen="terminar"]');
    await pagina.waitForFunction(() => /Informe del examen/.test(document.getElementById('doc').textContent));
    const informeTexto = await pagina.textContent('#doc');
    assert(/Completados 0 de 5/.test(informeTexto), `informe: ${informeTexto}`);
    assert(/comandos con error 1 de 1/.test(informeTexto), `informe sin error contado: ${informeTexto}`);
    const guardados = await pagina.evaluate(() => JSON.parse(localStorage.getItem('simterm-examenes') || '[]').length);
    assert.strictEqual(guardados, 1, 'el informe no se guardó en localStorage');
    await pagina.click('#doc [data-examen="cerrar"]');
    const etiqueta = await pagina.textContent('#examen');
    assert(/Iniciar examen/.test(etiqueta), `el examen sigue activo: ${etiqueta}`);

    // 8) Sin errores de página durante la prueba.
    assert.deepStrictEqual(errores, [], 'errores de página');
    console.log('test-navegador: carga, 4 consolas, referencia, reto, importación, diagnóstico, examen y sin errores de página');
  } finally {
    await navegador.close();
    srv.close();
  }
})().catch(e => {
  console.error('test-navegador FALLA:', e.message);
  process.exitCode = 1;
});
