// Referencia de comandos del simulador.
// Los textos de Linux salen de LinuxEngine.MAN, los de CMD de TermEngine.CMD_HELP
// y los de PowerShell de TermEngine.PS_HELP. Aquí solo se añaden ejemplos y consejos.
// Navegador: window.ComandosRef. Node: module.exports.
(function (root) {

  // Consejos para usar cada comando bien (Linux)
  const LIN_TIPS = {
    ls: 'Usa ls -la para ver también los archivos ocultos y los permisos. Es lo primero que haces al entrar en una carpeta.',
    cd: 'cd sin nada te lleva a tu carpeta personal. Si te pierdes, pwd te dice dónde estás.',
    cat: 'cat sirve para archivos cortos. Para archivos largos, usa head o tail.',
    echo: 'Las comillas agrupan el texto. Con > reemplazas el archivo; con >> añades al final.',
    mkdir: 'Con -p creas una ruta completa de una vez: mkdir -p proyectos/web/css.',
    rm: 'No hay papelera: lo que borras con rm no vuelve. Mira antes con ls lo que vas a borrar.',
    cp: 'Sin -r, cp no copia carpetas. Si el destino es una carpeta existente, los archivos entran dentro.',
    mv: 'mv también renombra: el mismo comando sirve para mover y para cambiar de nombre.',
    head: 'Úsalo para ver el principio de un archivo grande sin abrirlo entero.',
    tail: 'tail muestra el final, ideal para leer las últimas líneas de un registro.',
    grep: 'Es el buscador de texto de Linux. Combínalo con | para filtrar la salida de cualquier comando.',
    find: 'Escribe el patrón entre comillas (-name "*.txt") para que el shell no lo expanda antes de tiempo.',
    sort: 'sort ordena las líneas de texto. Combínalo con uniq para contar las repetidas.',
    uniq: 'uniq solo quita las líneas repetidas que están seguidas: ordena antes con sort.',
    cut: 'cut trabaja por columnas. Con -d eliges el separador y con -f la columna.',
    sed: 'Sin -i, sed no cambia el archivo: solo muestra el resultado. Compruébalo antes de usar -i.',
    chmod: 'Mira los permisos actuales con ls -l antes de cambiarlos. Con 755 o 644 cubres la mayoría de casos.',
    kill: 'Busca el PID con ps antes de cerrar un proceso. Prueba primero la señal normal, sin -9.',
    sudo: 'Úsalo solo cuando haga falta. Como root puedes romper el sistema sin que nadie te avise.',
    man: 'man es la primera fuente cuando no recuerdas una opción. En un Linux real, sales del manual con q.',
    wc: 'wc -l cuenta líneas: sirve para comprobar que un resultado tiene el tamaño que esperas.',
  };

  // Consejos (CMD)
  const CMD_TIPS = {
    del: 'Antes de borrar con comodines (*.txt), mira qué coincide con dir *.txt.',
    rd: 'Sin /s, rd solo borra carpetas vacías. Con /s borra todo lo que contengan, sin vuelta atrás.',
    find: 'FIND distingue mayúsculas. Con /I las ignora.',
    if: 'En ELSE, los paréntesis son obligatorios.',
    for: 'Antepón @ al comando para no ver cada vuelta del bucle.',
    set: 'Las variables que creas con SET solo existen mientras esta ventana está abierta.',
    tree: 'Con /f muestra también los archivos, no solo las carpetas.',
    md: 'MD crea también las carpetas intermedias: md Proyectos\\Web\\css crea las tres.',
  };

  // Consejos (PowerShell)
  const PS_TIPS = {
    'Get-ChildItem': 'Es el equivalente de dir y ls. Con -Recurse baja por todas las subcarpetas.',
    'Where-Object': 'Filtra objetos. Dentro de las llaves, $_ es el objeto que se está mirando.',
    'Select-Object': 'Elige propiedades (-Property) o las primeras N (-First N).',
    'Sort-Object': 'Ordena por una propiedad. Con -Descending, de mayor a menor.',
    'Remove-Item': 'Igual que rm: no hay papelera. Para carpetas con contenido, usa -Recurse.',
    'Get-Help': 'Con -Examples ves solo los ejemplos de un cmdlet.',
    'Get-Command': 'Lista lo que puedes ejecutar. Es la forma de descubrir comandos nuevos.',
    'Get-Content': 'Lee un archivo como texto. Su salida se puede pasar a Select-String con |.',
  };

  // Ejemplos (CMD). Están escritos para el disco del simulador.
  const EJ_CMD = {
    cd: ['cd Documentos', 'cd ..'],
    cls: ['cls'],
    color: ['color 0A', 'color'],
    copy: ['copy Documentos\\apuntes.txt Documentos\\copia.txt'],
    date: ['date /T'],
    del: ['del Documentos\\copia.txt'],
    dir: ['dir Documentos', 'dir Documentos /b'],
    if: ['if exist Documentos (echo sí) else (echo no)'],
    for: ['for %i in (a b c) do @echo %i', 'for /l %n in (1,1,3) do @echo %n'],
    doskey: ['doskey /HISTORY'],
    echo: ['echo Hola mundo', 'echo Hola > saludo.txt', 'echo más >> saludo.txt'],
    find: ['find "viernes" Documentos\\tareas.txt', 'type Documentos\\tareas.txt | find /I "VIERNES"'],
    help: ['help copy'],
    hostname: ['hostname'],
    ipconfig: ['ipconfig', 'ipconfig /flushdns'],
    net: ['net start', 'net user', 'net user Alumno'],
    sc: ['sc query Spooler'],
    md: ['md Practicas\\Nueva', 'md Proyectos\\Web\\css'],
    more: ['type Documentos\\tareas.txt | more'],
    move: ['move saludo.txt Documentos'],
    ping: ['ping -n 2 localhost'],
    rd: ['rd /s /q Proyectos\\Web'],
    ren: ['ren Documentos\\copia.txt copia2.txt'],
    set: ['set NOMBRE=Ana', 'echo %NOMBRE%', 'set /A 2+3*4'],
    sort: ['sort Documentos\\tareas.txt'],
    systeminfo: ['systeminfo'],
    tasklist: ['tasklist'],
    time: ['time /T'],
    title: ['title Práctica'],
    tree: ['tree /f'],
    type: ['type Documentos\\apuntes.txt'],
    ver: ['ver'],
    findstr: ['findstr /i tarea Documentos\\tareas.txt', 'type Documentos\\tareas.txt | findstr /n /i "entregar"'],
    fc: ['fc Documentos\\apuntes.txt Documentos\\tareas.txt'],
    taskkill: ['taskkill /IM notepad.exe'],
    icacls: ['icacls Documentos\\apuntes.txt'],
    certutil: ['certutil -hashfile Documentos\\apuntes.txt SHA256'],
    xcopy: ['xcopy Documentos Copia /E'],
    robocopy: ['robocopy Documentos Respaldo /E /L'],
    wmic: ['wmic os get Caption,Version'],
    curl: ['curl -I https://example.com'],
    whoami: ['whoami'],
  };

  // Ejemplos de PowerShell que sustituyen a los del texto de ayuda, para que
  // funcionen en el disco del simulador y no dejen la sesión en otra carpeta.
  const EJ_PS = {
    'Set-Location': ['Set-Location Documentos', 'Set-Location ..'],
    'Remove-Item': ['New-Item -ItemType Directory Pruebas', 'Remove-Item Pruebas -Recurse'],
  };

  // Los ejemplos de Linux traen una nota tras una flecha ("→ resultado"); se quita.
  const limpia = e => e.split('   →')[0].trim();

  function buildComandos(TE, LE) {
    // Consola Linux del PC: sin los comandos de servidor. Consola srv: todos.
    const enLista = (sololaServidor) => Object.entries(LE.MAN)
      .filter(([, m]) => sololaServidor || !m.servidor)
      .map(([n, m]) => ({
        n, q: m.resumen, s: m.sintaxis,
        o: m.opciones.filter(x => !x.startsWith('(')),
        ej: m.ejemplos.map(limpia),
        t: LIN_TIPS[n] || '',
      }));
    const lin = enLista(false);
    const srv = enLista(true);
    const cmd = Object.entries(TE.CMD_HELP).map(([n, [q, s]]) => ({
      n, q, s, o: [], ej: EJ_CMD[n] || [], t: CMD_TIPS[n] || '',
    }));
    const ps = Object.entries(TE.PS_HELP).map(([n, h]) => ({
      n, q: h[0], s: h[1] || '', o: [], ej: EJ_PS[n] || [...new Set(h.slice(2))], t: PS_TIPS[n] || '',
    }));
    return { lin, srv, cmd, ps };
  }

  const api = { buildComandos, LIN_TIPS, CMD_TIPS, PS_TIPS, EJ_CMD, EJ_PS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ComandosRef = api;
})(typeof window !== 'undefined' ? window : globalThis);
