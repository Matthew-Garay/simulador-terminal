// Lecciones del simulador. Cada paso puede llevar un comando que el alumno prueba con un botón.
// Convenciones: `texto` admite `código` entre comas invertidas. "cmd" se ejecuta en la consola
// de su pestaña; "salida" es un ejemplo que se muestra tal cual; "error": true indica que el
// comando debe fallar (es parte de la lección).
(function (root) {
'use strict';

const LECCIONES = {
  lin: [
    {
      id: 'lin-1', nivel: 'Básico', titulo: 'La terminal y el prompt',
      objetivo: 'Entender qué es la terminal, cómo se escribe un comando y qué dice el prompt.',
      pasos: [
        { texto: 'Una terminal es una ventana de texto por la que das órdenes al sistema. Cada orden es un comando, que puede llevar opciones (empiezan por `-`) y argumentos (aquello sobre lo que actúa). Ejemplo: en `ls -l /home`, el comando es `ls`, la opción es `-l` y el argumento es `/home`.' },
        { texto: 'Mira el prompt: `alumno@pc-practicas:~$`. Te dice quién eres (`alumno`), en qué equipo estás (`pc-practicas`) y en qué carpeta estás (`~` es tu carpeta personal, `/home/alumno`). El `$` indica un usuario normal; con `#` estarías como administrador (root).' },
        { texto: 'Pregunta quién eres y en qué equipo estás.', cmd: 'whoami', salida: 'alumno' },
        { texto: '', cmd: 'hostname', salida: 'pc-practicas' },
        { texto: '`echo` escribe lo que le pasas. Las comillas agrupan el texto.', cmd: 'echo "Hola, Linux"', salida: 'Hola, Linux' },
        { texto: 'Linux distingue mayúsculas: `Documentos` y `documentos` son carpetas distintas. Es de los errores más comunes al venir de Windows.', cmd: 'ls documentos', error: true },
        { texto: 'Cuando algo falla, bash te avisa. Este comando no existe:', cmd: 'comandoquenoexiste', error: true },
      ],
      errores: [
        { msg: 'command not found', que: 'El comando no existe o está mal escrito. Revisa la ortografía. Con `which nombre` compruebas si está instalado.' },
        { msg: 'No such file or directory', que: 'La ruta o el archivo no existe. Revisa mayúsculas y la carpeta en la que estás (`pwd`).' },
        { msg: 'Permission denied', que: 'No tienes permiso. Mira los permisos con `ls -l` (lección 8). Usa `sudo` solo si de verdad debes.' },
        { msg: 'Is a directory', que: 'Intentaste tratar una carpeta como si fuera un archivo, por ejemplo `cat Documentos`.' },
      ],
      repaso: ['Comando + opciones + argumentos.', 'El prompt indica usuario, equipo y carpeta.', 'Linux distingue mayúsculas de minúsculas.'],
    },
    {
      id: 'lin-2', nivel: 'Básico', titulo: 'Moverte por el sistema de archivos',
      objetivo: 'Usar pwd, ls, cd y entender rutas absolutas y relativas.',
      pasos: [
        { texto: 'Todo cuelga de una única raíz, `/`. Tu carpeta personal es `/home/alumno`, que se abrevia `~`. Una ruta **absoluta** empieza por `/` y sirve desde cualquier sitio. Una ruta **relativa** parte de donde estás.', cmd: 'pwd', salida: '/home/alumno' },
        { texto: '`ls` lista el contenido de la carpeta actual.', cmd: 'ls', salida: 'Descargas  Documentos  Escritorio  proyectos' },
        { texto: 'Los archivos que empiezan por punto están ocultos; `-a` los muestra. `.` es la carpeta actual y `..` la carpeta padre.', cmd: 'ls -a' },
        { texto: '`-l` muestra el formato largo: permisos, dueño, tamaño y fecha. Lo leeremos a fondo en la lección 8.', cmd: 'ls -l Documentos' },
        { texto: '`cd` cambia de carpeta. Entra en Documentos y comprueba con `pwd`. Fíjate en cómo cambia el prompt.', cmd: 'cd Documentos' },
        { texto: '', cmd: 'pwd', salida: '/home/alumno/Documentos' },
        { texto: '`cd ..` sube un nivel. `cd ~` (o solo `cd`) vuelve a tu carpeta personal.', cmd: 'cd ..' },
        { texto: '', cmd: 'cd ~' },
        { texto: 'Mira la raíz del sistema:', cmd: 'ls /', salida: 'bin  etc  home  root  tmp  usr  var' },
      ],
      errores: [
        { msg: 'No such file or directory', que: 'La ruta no existe. Usa `ls` para ver qué hay en la carpeta actual.' },
        { msg: 'Not a directory', que: 'Intentaste entrar con `cd` en un archivo. `cd` solo entra en carpetas.' },
        { msg: 'Permission denied', que: 'Por ejemplo `cd /root`: la carpeta de root solo la puede abrir root.' },
      ],
      repaso: ['Ruta absoluta: empieza por /. Ruta relativa: parte de donde estás.', '`.` es aquí, `..` es la carpeta de arriba, `~` es tu casa.', '`ls -a` muestra los archivos ocultos.'],
    },
    {
      id: 'lin-3', nivel: 'Básico', titulo: 'Leer y crear archivos',
      objetivo: 'Leer archivos con cat, head, tail y wc; crear con mkdir, touch y echo.',
      pasos: [
        { texto: '`cat` muestra un archivo entero. Es lo primero que harás para leer textos.', cmd: 'cat Documentos/apuntes.txt' },
        { texto: 'En archivos largos, `head` muestra las primeras líneas y `tail` las últimas. `-n` indica cuántas.', cmd: 'head -n 2 Documentos/tareas.txt' },
        { texto: '', cmd: 'tail -n 1 Documentos/tareas.txt', salida: 'Copia de seguridad el viernes' },
        { texto: '`wc -l` cuenta líneas (la `l` viene de *line*).', cmd: 'wc -l Documentos/tareas.txt', salida: '4 Documentos/tareas.txt' },
        { texto: 'Crea una carpeta para practicar. `mkdir -p` no da error si ya existe.', cmd: 'mkdir -p ejemplos' },
        { texto: '`touch` crea un archivo vacío.', cmd: 'touch ejemplos/vacio.txt' },
        { texto: '`echo texto > archivo` crea el archivo. **Ojo**: `>` borra lo que el archivo tuviera antes.', cmd: 'echo "Hola desde la terminal" > ejemplos/hola.txt' },
        { texto: '', cmd: 'cat ejemplos/hola.txt', salida: 'Hola desde la terminal' },
        { texto: 'Para añadir sin borrar, usa `>>`.', cmd: 'echo "Segunda línea" >> ejemplos/hola.txt' },
        { texto: '', cmd: 'cat ejemplos/hola.txt', salida: 'Hola desde la terminal\nSegunda línea' },
      ],
      errores: [
        { msg: 'File exists', que: 'Ya existe una carpeta con ese nombre. Con `mkdir -p` no pasa.' },
        { msg: 'cannot create directory ... No such file or directory', que: 'Falta una carpeta intermedia. Crea la ruta completa con `mkdir -p a/b/c`.' },
      ],
      repaso: ['cat lee el archivo entero; head y tail recortan; wc cuenta.', '`>` sobrescribe; `>>` añade al final.', '`mkdir -p` crea rutas completas; `touch` crea archivos vacíos.'],
    },
    {
      id: 'lin-4', nivel: 'Básico', titulo: 'Copiar, mover, renombrar y borrar',
      objetivo: 'Usar cp, mv, rm, rmdir y entender por qué borrar es peligroso.',
      pasos: [
        { texto: '`cp origen destino` copia. Si el destino es una carpeta que ya existe, la copia entra dentro de ella.', cmd: 'cp ejemplos/hola.txt ejemplos/copia.txt' },
        { texto: '`mv` sirve para **mover** y para **renombrar**: es la misma orden. Si el destino no existe, se renombra.', cmd: 'mv ejemplos/copia.txt ejemplos/renombrado.txt' },
        { texto: 'Para mover a una carpeta, primero créala y luego usa `mv` con la carpeta como destino.', cmd: 'mkdir -p ejemplos/sub' },
        { texto: '', cmd: 'mv ejemplos/renombrado.txt ejemplos/sub/' },
        { texto: '`rm` borra archivos. **No hay papelera**: lo borrado no vuelve. Antes de borrar, mira con `ls`.', cmd: 'rm ejemplos/sub/renombrado.txt' },
        { texto: '`rmdir` borra carpetas, pero solo si están vacías.', cmd: 'rmdir ejemplos/sub' },
        { texto: 'Para una carpeta con contenido, `rm -r` la borra con todo dentro. Es muy potente: revisa la ruta dos veces. Aquí la raíz está protegida:', cmd: 'rm -rf /', error: true },
      ],
      errores: [
        { msg: 'Is a directory', que: '`rm` sin `-r` no borra carpetas. Usa `rm -r` (con cuidado).' },
        { msg: 'Directory not empty', que: '`rmdir` solo borra carpetas vacías. Vacíala o usa `rm -r`.' },
        { msg: 'cannot stat ... No such file or directory', que: 'El origen de `cp` o `mv` no existe. Revisa el nombre con `ls`.' },
        { msg: '-r not specified; omitting directory', que: '`cp` no copia carpetas sin `-r`.' },
      ],
      repaso: ['`cp` copia; `mv` mueve o renombra.', '`rm` no tiene papelera: piénsalo antes de pulsar Enter.', '`rmdir` solo vacías; `rm -r` borra con todo dentro.'],
    },
    {
      id: 'lin-5', nivel: 'Intermedio', titulo: 'Redirecciones: >, >>, < y 2>',
      objetivo: 'Mandar la salida, la entrada y los errores a archivos.',
      pasos: [
        { texto: 'Cada programa tiene tres canales: **entrada** (lo que lee), **salida** (lo que muestra) y **errores**. Con `>`, `>>`, `<` y `2>` los redirigimos a archivos.', },
        { texto: '`>` envía la salida de un comando a un archivo.', cmd: 'ls Documentos > ejemplos/lista.txt' },
        { texto: '', cmd: 'cat ejemplos/lista.txt', salida: 'apuntes.txt\nnotas.md\ntareas.txt' },
        { texto: '`>>` añade al final del archivo.', cmd: 'echo "línea extra" >> ejemplos/lista.txt' },
        { texto: '`<` toma la entrada de un archivo: `wc` cuenta las líneas que le llegan.', cmd: 'wc -l < Documentos/tareas.txt', salida: '4' },
        { texto: '`2>` redirige solo los errores. Así el mensaje de error va a un archivo y la pantalla queda limpia.', cmd: 'ls carpeta_inexistente 2> ejemplos/errores.txt' },
        { texto: '', cmd: 'cat ejemplos/errores.txt', salida: "ls: cannot access 'carpeta_inexistente': No such file or directory" },
        { texto: 'Trampa: `>` crea o vacía el archivo **antes** de ejecutar el comando, aunque el comando falle.', cmd: 'ls no_existe > ejemplos/vacio2.txt', error: true },
      ],
      errores: [
        { msg: 'No such file or directory (con <)', que: 'El archivo que intentas leer con `<` no existe.' },
        { msg: 'ambiguous redirect', que: 'El nombre del archivo tiene espacios. Pon comillas: `> "mi archivo.txt"`.' },
        { msg: 'Permission denied (con >)', que: 'No puedes escribir en esa carpeta. Mira los permisos con `ls -l`.' },
      ],
      repaso: ['`>` sobrescribe; `>>` añade.', '`<` toma la entrada de un archivo.', '`2>` separa los errores de la salida normal.'],
    },
    {
      id: 'lin-6', nivel: 'Intermedio', titulo: 'Tuberías (|): encadenar comandos',
      objetivo: 'Pasar la salida de un comando como entrada del siguiente.',
      pasos: [
        { texto: 'La tubería `|` toma la **salida** de un comando y la pasa como **entrada** del siguiente. No crea archivos intermedios: es lo que hace de Linux una herramienta tan potente.', cmd: 'ls Documentos | wc -l', salida: '3' },
        { texto: 'Filtra líneas de un archivo:', cmd: 'cat Documentos/tareas.txt | grep viernes', salida: 'Entregar el informe el viernes\nCopia de seguridad el viernes' },
        { texto: 'Ordena una lista al revés:', cmd: 'ls Documentos | sort -r', salida: 'tareas.txt\nnotas.md\napuntes.txt' },
        { texto: 'Encadena tres o más: lee, filtra y cuenta.', cmd: 'cat Documentos/tareas.txt | grep -i viernes | wc -l', salida: '2' },
        { texto: '`head` sirve para recortar la salida de cualquier comando.', cmd: 'ls /etc | head -n 2', salida: 'hostname\nos-release' },
        { texto: '`cut` corta columnas. `-d " "` indica el separador (un espacio) y `-f 1` la primera columna.', cmd: 'cut -d " " -f 1 Documentos/tareas.txt' },
      ],
      errores: [
        { msg: 'Si la tubería no muestra nada', que: 'Prueba el primer comando solo. Si ya está vacío, el resto no tiene nada que procesar.' },
        { msg: 'No such file or directory (en el primer comando)', que: 'La tubería no hace que los archivos existan: el primer comando debe poder leerlo.' },
      ],
      repaso: ['`|` pasa la salida de uno como entrada del siguiente.', 'No crea archivos intermedios.', 'grep, sort, head, cut y wc son los comandos que más se encadenan.'],
    },
    {
      id: 'lin-7', nivel: 'Intermedio', titulo: 'Buscar texto y archivos',
      objetivo: 'Usar grep para buscar dentro de archivos y find para buscar por nombre o tipo.',
      pasos: [
        { texto: '`grep patrón archivo` muestra las **líneas** que contienen el patrón. `-i` ignora mayúsculas.', cmd: 'grep -i viernes Documentos/tareas.txt' },
        { texto: '`-n` añade el número de línea.', cmd: 'grep -n lunes Documentos/tareas.txt', salida: '2:Practicar grep el lunes' },
        { texto: '`-v` invierte: muestra las líneas que NO coinciden.', cmd: 'grep -v viernes Documentos/tareas.txt' },
        { texto: '`-r` busca dentro de todas las carpetas.', cmd: 'grep -rn viernes Documentos' },
        { texto: '`find` busca por **nombre** o **tipo**. Las comillas evitan que el shell expanda el comodín `*` antes de tiempo.', cmd: 'find . -name "*.txt"' },
        { texto: '`-type f` solo archivos; `-type d` solo carpetas.', cmd: 'find Documentos -type f' },
        { texto: '`grep` no muestra nada y devuelve código 1 cuando no hay coincidencias. No es un error grave, es una respuesta.', cmd: 'grep zzz Documentos/tareas.txt; echo $?', salida: '1' },
      ],
      errores: [
        { msg: 'find: \'x\': No such file or directory', que: 'La carpeta donde buscas no existe.' },
        { msg: 'Invalid regular expression', que: 'El patrón de grep tiene un símbolo especial mal cerrado, como un paréntesis.' },
      ],
      repaso: ['grep busca dentro de archivos; find busca archivos y carpetas.', 'Usa comillas en los patrones con *.', '-i, -n, -v y -r son las opciones más útiles de grep.'],
    },
    {
      id: 'lin-8', nivel: 'Intermedio', titulo: 'Permisos: leer, escribir y ejecutar',
      objetivo: 'Leer ls -l, cambiar permisos con chmod y entender Permission denied.',
      pasos: [
        { texto: 'Cada archivo tiene tres grupos de permisos: **dueño**, **grupo** y **otros**. Cada uno puede tener `r` (leer), `w` (escribir) y `x` (ejecutar). En `-rw-r--r--`: el primer `-` indica archivo (una `d` indicaría carpeta); luego `rw-` es el dueño, `r--` el grupo y `r--` los demás.', cmd: 'echo "texto de prueba" > ejemplos/permisos.txt' },
        { texto: '', cmd: 'ls -l ejemplos/permisos.txt', salida: '-rw-r--r-- 1 alumno alumno ... permisos.txt' },
        { texto: 'En octal, r vale 4, w vale 2 y x vale 1. Se suman. `600` = `rw-------` (solo el dueño). `755` = `rwxr-xr-x`.', cmd: 'chmod 600 ejemplos/permisos.txt' },
        { texto: '', cmd: 'ls -l ejemplos/permisos.txt', salida: '-rw------- 1 alumno alumno ... permisos.txt' },
        { texto: 'En forma simbólica: `u` dueño, `g` grupo, `o` otros, `a` todos; `+` añade, `-` quita, `=` fija.', cmd: 'chmod a+r ejemplos/permisos.txt' },
        { texto: 'Los permisos explican el `Permission denied`. `/var/log/syslog` es de root y del grupo adm, y tú no estás en ese grupo:', cmd: 'cat /var/log/syslog', error: true },
        { texto: 'Con `sudo` lo ejecutas como administrador:', cmd: 'sudo cat /var/log/syslog' },
        { texto: 'Para ejecutar un script necesitas el permiso `x`:', cmd: 'echo \'echo Hola desde un script\' > ejemplos/saluda.sh' },
        { texto: '', cmd: './ejemplos/saluda.sh', error: true },
        { texto: 'Añade `x` y vuelve a probar:', cmd: 'chmod +x ejemplos/saluda.sh' },
        { texto: '', cmd: './ejemplos/saluda.sh', salida: 'Hola desde un script' },
      ],
      errores: [
        { msg: 'Permission denied', que: 'Falta un permiso (leer, escribir o ejecutar). Mira `ls -l` y corrígelo con `chmod`.' },
        { msg: 'Operation not permitted (chmod)', que: 'Solo el dueño (o root) puede cambiar los permisos de un archivo.' },
        { msg: 'invalid mode', que: 'El modo de chmod no es válido. Usa tres cifras de 0 a 7 o una forma como `u+x`.' },
      ],
      repaso: ['rwx en tres grupos: dueño, grupo y otros.', 'Octal: r=4, w=2, x=1; se suman.', 'Un script necesita permiso x para ejecutarse.'],
    },
    {
      id: 'lin-9', nivel: 'Intermedio', titulo: 'Variables, $? y && / ||',
      objetivo: 'Guardar valores, leer el código de salida y encadenar órdenes según su resultado.',
      pasos: [
        { texto: 'Una variable guarda un valor. Se asigna sin espacios alrededor del `=` y se usa con `$`.', cmd: 'NOMBRE=Ana' },
        { texto: '', cmd: 'echo "Hola $NOMBRE"', salida: 'Hola Ana' },
        { texto: 'Las comillas simples **no** expanden la variable. Compara:', cmd: "echo 'Hola $NOMBRE'", salida: 'Hola $NOMBRE' },
        { texto: '`export` la convierte en variable de entorno, visible para otros programas. `printenv` la muestra.', cmd: 'export CURSO=Linux' },
        { texto: '', cmd: 'printenv CURSO', salida: 'Linux' },
        { texto: '`$?` guarda el código de salida del último comando: `0` significa éxito; cualquier otro número, fallo.', cmd: 'ls no_existe', error: true },
        { texto: '', cmd: 'echo $?', salida: '2' },
        { texto: '`&&` ejecuta el segundo comando solo si el primero tuvo éxito; `||` solo si falló.', cmd: 'mkdir -p ejemplos && echo "carpeta lista"', salida: 'carpeta lista' },
        { texto: '', cmd: 'ls no_existe || echo "falló, pero seguimos"', error: true },
        { texto: 'Nota: en bash real existe `$(comando)` para usar una salida como valor. Aquí no está simulado: usa tuberías o archivos temporales.' },
      ],
      errores: [
        { msg: '$(...) no está simulado', que: 'La sustitución de comandos no está en este simulador. Usa `|` o un archivo intermedio.' },
        { msg: 'command not found', que: 'Revisa el nombre del comando y que esté escrito igual que en la lección.' },
      ],
      repaso: ['`VAR=valor` asigna; `$VAR` lee.', 'Comillas dobles expanden; simples no.', '`$?` = 0 si todo fue bien; `&&` y `||` deciden según eso.'],
    },
    {
      id: 'lin-10', nivel: 'Avanzado', titulo: 'Bucles y condiciones en bash',
      objetivo: 'Repetir órdenes con for y while, y decidir con if y [ ].',
      pasos: [
        { texto: '`for variable in lista; do ...; done` repite para cada elemento. La lista puede ser palabras o un comodín.', cmd: 'for f in ejemplos/*.txt; do echo "Archivo: $f"; done' },
        { texto: '', cmd: 'for i in 1 2 3; do echo "Vuelta $i"; done', salida: 'Vuelta 1\nVuelta 2\nVuelta 3' },
        { texto: '`$((…))` calcula números. Así puedes contar dentro de un `while`: mientras `n` sea mayor que 0, muéstralo y réstale 1.', cmd: 'n=3; while [ $n -gt 0 ]; do echo $n; n=$((n-1)); done', salida: '3\n2\n1' },
        { texto: '`if` decide. `[ ... ]` es la prueba (`test`). `-f` comprueba que sea archivo, `-d` carpeta, `-s` que tenga contenido, `-z` que un texto esté vacío, `-gt` es "mayor que".', cmd: 'if [ -f ejemplos/hola.txt ]; then echo existe; else echo falta; fi', salida: 'existe' },
        { texto: 'Combinado: un bucle con una condición. Solo muestra los archivos que tienen contenido.', cmd: 'for f in ejemplos/*.txt; do if [ -s "$f" ]; then echo "$f tiene contenido"; fi; done' },
        { texto: 'Operadores de números: `-eq` igual, `-ne` distinto, `-lt` menor, `-le` menor o igual, `-gt` mayor, `-ge` mayor o igual.', cmd: '[ 5 -ge 5 ] && echo "sí"', salida: 'sí' },
        { texto: 'Aquí no están `break`, `continue` ni `$(...)`. El simulador corta cualquier bucle que pase de 10.000 pasos para que no se quede colgado.' },
      ],
      errores: [
        { msg: "syntax error: unexpected end of file (falta 'done')", que: 'Falta el `done` que cierra el bucle. Cada `for` y `while` necesita su `do` y su `done`.' },
        { msg: 'integer expression expected', que: 'Usas `-gt` o `-lt` con algo que no es un número. Para textos usa `=` o `!=`.' },
        { msg: 'bucle detenido', que: 'El bucle no termina: la condición nunca deja de cumplirse. Revisa que la variable cambie.' },
      ],
      repaso: ['for repite para cada elemento; while repite mientras se cumpla.', 'if [ ... ] decide con -f, -d, -s, -z y operadores numéricos.', '$((…)) hace aritmética dentro de la línea.'],
    },
    {
      id: 'lin-11', nivel: 'Avanzado', titulo: 'Procesos, sistema y administración',
      objetivo: 'Ver el sistema, los procesos y el espacio; usar sudo y leer manuales.',
      pasos: [
        { texto: 'Datos del sistema: `uname -a` (kernel y arquitectura), `id` (tu usuario y tus grupos).', cmd: 'uname -a', salida: 'Linux pc-practicas 6.8.0-simulado #1 SMP x86_64 GNU/Linux' },
        { texto: '', cmd: 'id' },
        { texto: '`ps` lista procesos. Cada uno tiene un PID, su identificador. Tu terminal aparece como `bash`.', cmd: 'ps' },
        { texto: '`ps aux` muestra todos los procesos del sistema, con su dueño, uso de CPU y memoria.', cmd: 'ps aux' },
        { texto: '`kill PID` envía una señal (por defecto, terminar). Solo puedes cerrar procesos de tu usuario; los de root necesitan `sudo`.', cmd: 'kill 812', error: true },
        { texto: 'Espacio y memoria: `df -h` (discos), `free -h` (RAM) y `du -sh` (tamaño de una carpeta).', cmd: 'df -h' },
        { texto: '', cmd: 'free -h' },
        { texto: '', cmd: 'du -sh Documentos' },
        { texto: '`sudo` ejecuta un comando como administrador (root). Úsalo solo cuando lo necesites y revisa el comando antes.', cmd: 'sudo tail -n 2 /var/log/syslog' },
        { texto: '`man` abre el manual de un comando y `comando --help` da un resumen rápido.', cmd: 'man tail' },
        { texto: '', cmd: 'tail --help' },
        { texto: 'Para cerrar la sesión, escribe `exit`. En el simulador se abre una terminal nueva.' },
      ],
      errores: [
        { msg: 'No such process', que: 'El PID no existe. Búscalo con `ps` o `ps aux`.' },
        { msg: 'Operation not permitted (kill)', que: 'El proceso es de otro usuario (root, por ejemplo). Necesitas `sudo`.' },
        { msg: 'No manual entry for...', que: 'El manual no existe o el nombre está mal. Prueba `help` para ver los comandos disponibles.' },
      ],
      repaso: ['uname, id, uptime: información del sistema.', 'ps y ps aux listan procesos; kill los cierra por PID.', 'df, free y du miden espacio y memoria; sudo actúa como root; man y --help explican.'],
    },
  ],

  cmd: [
    {
      id: 'cmd-1', nivel: 'Básico', titulo: 'Qué es el Símbolo del sistema',
      objetivo: 'Conocer la sintaxis de CMD y encontrar ayuda dentro de la consola.',
      pasos: [
        { texto: 'El Símbolo del sistema (CMD) es la consola clásica de Windows. Cada orden tiene la forma `comando /opción argumento`. Las opciones empiezan por `/` (en Linux empiezan por `-`).' },
        { texto: 'El prompt `C:\\Users\\Alumno>` muestra la carpeta actual. Escribe `cd` sin nada para ver dónde estás.', cmd: 'cd' },
        { texto: '`help` lista los comandos. `help copy` explica uno en concreto. Muchos comandos también aceptan `/?`.', cmd: 'help copy' },
        { texto: 'Las rutas usan `\\`: `C:\\Users\\Alumno\\Documentos`. Dentro de la carpeta actual basta con el nombre.' },
        { texto: 'Compruébalo:', cmd: 'whoami' },
      ],
      errores: [
        { msg: "'xyz' no se reconoce como un comando", que: 'El comando no existe o está mal escrito.' },
        { msg: 'El sistema no puede encontrar la ruta especificada', que: 'La carpeta no existe. Revisa el nombre o usa `dir` para ver qué hay.' },
      ],
      repaso: ['Forma: comando /opción argumento.', 'El prompt muestra la carpeta actual.', '`help comando` explica un comando.'],
    },
    {
      id: 'cmd-2', nivel: 'Básico', titulo: 'Moverte por carpetas',
      objetivo: 'Usar cd, dir y las rutas con \\.',
      pasos: [
        { texto: '`cd carpeta` entra. `cd ..` sube una. `cd \\` va a la raíz de C:.', cmd: 'cd Documentos' },
        { texto: '', cmd: 'cd ..' },
        { texto: '', cmd: 'cd \\' },
        { texto: '`dir` lista el contenido de la carpeta. `dir /b` muestra solo los nombres.', cmd: 'dir' },
        { texto: '', cmd: 'dir /b' },
        { texto: 'Una ruta completa empieza por la unidad y el `\\`:', cmd: 'cd \\Users\\Alumno\\Documentos' },
        { texto: 'Vuelve a tu carpeta personal para seguir con las siguientes lecciones:', cmd: 'cd \\Users\\Alumno' },
      ],
      errores: [
        { msg: 'El sistema no puede encontrar la ruta especificada', que: 'La ruta no existe. Revisa las mayúsculas y los nombres con `dir`.' },
      ],
      repaso: ['cd entra; cd .. sube; cd \\ va a la raíz.', 'dir lista; dir /b solo nombres.', 'Rutas con \\: C:\\Users\\Alumno.'],
    },
    {
      id: 'cmd-3', nivel: 'Básico', titulo: 'Archivos y carpetas',
      objetivo: 'Crear, copiar, mover, renombrar y borrar desde CMD.',
      pasos: [
        { texto: '`md` crea una carpeta.', cmd: 'md Ejemplos' },
        { texto: '`echo texto > archivo` crea un archivo; `>>` añade al final.', cmd: 'echo Hola desde CMD > Ejemplos\\hola.txt' },
        { texto: '', cmd: 'echo Segunda linea >> Ejemplos\\hola.txt' },
        { texto: '`type` muestra el contenido de un archivo.', cmd: 'type Ejemplos\\hola.txt' },
        { texto: '`copy` copia.', cmd: 'copy Ejemplos\\hola.txt Ejemplos\\copia.txt' },
        { texto: '`ren` cambia el nombre.', cmd: 'ren Ejemplos\\copia.txt nuevo.txt' },
        { texto: '`move` mueve a otra carpeta.', cmd: 'move Ejemplos\\nuevo.txt Documentos' },
        { texto: '`del` borra un archivo.', cmd: 'del Documentos\\nuevo.txt' },
        { texto: '`rd /s /q` borra una carpeta con todo lo que tenga, sin preguntar.', cmd: 'rd /s /q Ejemplos' },
      ],
      errores: [
        { msg: 'El directorio no está vacío', que: '`rd` sin `/s` solo borra carpetas vacías.' },
        { msg: 'No se encuentra el archivo', que: 'El archivo que quieres borrar, copiar o mover no existe.' },
        { msg: 'Acceso denegado', que: 'No tienes permisos para esa carpeta o archivo.' },
      ],
      repaso: ['md crea; type muestra; copy, ren, move y del trabajan con archivos.', 'echo > crea o sobrescribe; >> añade.', 'rd /s /q borra con todo dentro, sin preguntar.'],
    },
    {
      id: 'cmd-4', nivel: 'Intermedio', titulo: 'Buscar, filtrar y tuberías',
      objetivo: 'Usar find, sort, tree y | en CMD.',
      pasos: [
        { texto: '`find "texto" archivo` busca **texto dentro del archivo** (no nombres de archivo).', cmd: 'find "viernes" Documentos\\tareas.txt' },
        { texto: 'La tubería `|` pasa la salida de un comando a otro, igual que en Linux.', cmd: 'type Documentos\\tareas.txt | find /c "viernes"' },
        { texto: 'Filtrar nombres: `dir /b` lista solo nombres y `find` busca en esa lista.', cmd: 'dir /b | find ".txt"' },
        { texto: '`sort` ordena las líneas.', cmd: 'type Documentos\\tareas.txt | sort' },
        { texto: '`tree /f` dibuja la carpeta como árbol y `/f` añade los archivos.', cmd: 'tree /f Documentos' },
        { texto: 'Redirige una lista a un archivo:', cmd: 'dir > Documentos\\lista.txt' },
      ],
      errores: [
        { msg: 'FIND: Parámetro formato no correcto', que: 'Te faltan comillas o la opción tiene un error de escritura.' },
      ],
      repaso: ['find busca texto dentro de archivos.', '| encadena comandos.', 'sort ordena; tree dibuja carpetas.'],
    },
    {
      id: 'cmd-5', nivel: 'Avanzado', titulo: 'Bucles y condiciones en CMD',
      objetivo: 'Repetir con FOR y decidir con IF.',
      pasos: [
        { texto: '`FOR %i IN (a b c) DO comando` repite para cada elemento. Con `@` delante, no se muestra cada comando en cada vuelta.', cmd: 'for %i in (a b c) do @echo %i' },
        { texto: '`FOR /L %n IN (inicio,paso,fin)` cuenta números.', cmd: 'for /l %n in (1,1,5) do @echo %n' },
        { texto: '`FOR %f IN (carpeta\\*.txt)` recorre archivos que coincidan con el comodín.', cmd: 'for %f in (Documentos\\*.txt) do @echo %f' },
        { texto: '`IF EXIST ruta (...) ELSE (...)` decide si algo existe.', cmd: 'if exist Documentos (echo sí) else (echo no)' },
        { texto: '`IF` también compara números: `EQU NEQ LSS LEQ GTR GEQ`.', cmd: 'if 5 GTR 3 echo mayor' },
      ],
      errores: [
        { msg: 'La sintaxis del comando no es correcta', que: 'Revisa paréntesis y espacios: en FOR y en IF son obligatorios.' },
      ],
      repaso: ['FOR %i IN (...) DO repite; FOR /L cuenta.', 'IF EXIST comprueba archivos; IF a GTR b compara números.', '@ oculta el comando en cada vuelta.'],
    },
    {
      id: 'cmd-6', nivel: 'Intermedio', titulo: 'Variables y entorno',
      objetivo: 'Crear variables con SET, leerlas con %NOMBRE% y calcular con SET /A.',
      pasos: [
        { texto: '`SET` lista las variables. `SET NOMBRE=valor` crea una.', cmd: 'set X=5' },
        { texto: 'Para leerla se usa `%X%`.', cmd: 'echo %X%' },
        { texto: '`SET /A` calcula operaciones con números.', cmd: 'set /a 2+3*4' },
        { texto: 'Hay variables del sistema, como `%USERNAME%` y `%COMPUTERNAME%`.', cmd: 'echo %USERNAME%' },
        { texto: 'Para borrar una variable, `SET` sin valor:', cmd: 'set X=' },
        { texto: 'Si la variable no existe, CMD muestra el texto tal cual:', cmd: 'echo %X%' },
      ],
      errores: [
        { msg: '%X% se muestra literal', que: 'La variable no existe. Crea la variable con SET antes de usarla.' },
      ],
      repaso: ['SET crea o borra variables.', '%NOMBRE% las lee.', 'SET /A calcula.'],
    },
  ],

  ps: [
    {
      id: 'ps-1', nivel: 'Básico', titulo: 'Verbo-sustantivo y objetos',
      objetivo: 'Entender los cmdlets y que devuelven objetos, no solo texto.',
      pasos: [
        { texto: 'PowerShell usa **cmdlets** con forma `Verbo-Sustantivo`. `Get-` significa leer, `Set-` cambiar, `New-` crear, `Remove-` borrar.', cmd: 'Get-Location' },
        { texto: 'Los cmdlets devuelven **objetos** con propiedades, no solo texto. `Get-Help` explica cualquier cmdlet.', cmd: 'Get-Help Copy-Item' },
        { texto: 'Los nombres de CMD siguen funcionando porque son **alias** de cmdlets: `dir`, `cd`, `ls`.', cmd: 'dir' },
        { texto: '`Get-Date` devuelve un objeto de fecha.', cmd: 'Get-Date' },
      ],
      errores: [
        { msg: 'No se reconoce el término', que: 'El cmdlet no existe o tiene un error. Revisa el verbo y el sustantivo con `Get-Command`.' },
      ],
      repaso: ['Verbo-Sustantivo: Get, Set, New, Remove.', 'Devuelven objetos con propiedades.', 'Get-Help explica; los alias facilitan la transición desde CMD.'],
    },
    {
      id: 'ps-2', nivel: 'Básico', titulo: 'Navegar con PowerShell',
      objetivo: 'Usar Get-ChildItem y Set-Location, y filtrar por archivos o carpetas.',
      pasos: [
        { texto: '`Get-ChildItem` lista el contenido. Es el equivalente de `dir`.', cmd: 'Get-ChildItem' },
        { texto: '`Set-Location` cambia de carpeta. Su alias es `cd`.', cmd: 'Set-Location Documentos' },
        { texto: '', cmd: 'Set-Location ..' },
        { texto: '`-File` muestra solo archivos y `-Directory`, solo carpetas.', cmd: 'Get-ChildItem -File' },
        { texto: '`-Recurse` baja por todas las subcarpetas.', cmd: 'Get-ChildItem -Recurse' },
      ],
      errores: [
        { msg: 'Cannot find path', que: 'La carpeta no existe. Revisa el nombre con `Get-ChildItem`.' },
      ],
      repaso: ['Get-ChildItem lista (dir); Set-Location cambia (cd).', '-File y -Directory filtran.', '-Recurse entra en todas las subcarpetas.'],
    },
    {
      id: 'ps-3', nivel: 'Básico', titulo: 'Crear, leer y escribir archivos',
      objetivo: 'Crear carpetas y archivos y manipularlos con cmdlets.',
      pasos: [
        { texto: '`New-Item -ItemType Directory` crea una carpeta.', cmd: 'New-Item -ItemType Directory Ejemplos' },
        { texto: '`Set-Content` escribe texto (sobrescribe).', cmd: 'Set-Content Ejemplos\\hola.txt "Hola desde PowerShell"' },
        { texto: '`Add-Content` añade al final.', cmd: 'Add-Content Ejemplos\\hola.txt "Segunda línea"' },
        { texto: '`Get-Content` lee el archivo.', cmd: 'Get-Content Ejemplos\\hola.txt' },
        { texto: 'Copiar, renombrar y mover:', cmd: 'Copy-Item Ejemplos\\hola.txt Ejemplos\\copia.txt' },
        { texto: '', cmd: 'Rename-Item Ejemplos\\copia.txt nuevo.txt' },
        { texto: '', cmd: 'Move-Item Ejemplos\\nuevo.txt Documentos' },
        { texto: '`Remove-Item -Recurse` borra una carpeta con todo lo que contenga.', cmd: 'Remove-Item Ejemplos -Recurse' },
      ],
      errores: [
        { msg: 'Cannot find path ... because it does not exist', que: 'La ruta no existe. Crea primero la carpeta.' },
      ],
      repaso: ['New-Item crea; Set-Content escribe; Add-Content añade; Get-Content lee.', 'Copy-Item, Rename-Item, Move-Item y Remove-Item operan sobre archivos.', 'Remove-Item -Recurse borra carpetas con contenido.'],
    },
    {
      id: 'ps-4', nivel: 'Intermedio', titulo: 'El pipeline con objetos',
      objetivo: 'Filtrar, ordenar y medir objetos con Where-Object, Sort-Object, Select-Object y Measure-Object.',
      pasos: [
        { texto: 'El pipeline `|` pasa **objetos** completos. `Where-Object` filtra por una condición sobre sus propiedades.', cmd: 'Get-ChildItem Documentos | Where-Object { $_.Name -like "*.txt" }' },
        { texto: '`$_` es el objeto actual. `Select-Object` escoge propiedades.', cmd: 'Get-ChildItem Documentos | Select-Object Name' },
        { texto: '`Sort-Object` ordena por una propiedad.', cmd: 'Get-ChildItem Documentos | Sort-Object Name' },
        { texto: '`Measure-Object` cuenta o suma.', cmd: 'Get-ChildItem Documentos | Measure-Object' },
        { texto: '`Format-Table` muestra la tabla con las columnas que elijas.', cmd: 'Get-ChildItem Documentos | Format-Table Name' },
      ],
      errores: [
        { msg: 'Propiedad inexistente', que: 'Revisa el nombre de la propiedad con `Get-Member` (Name, Length...).' },
      ],
      repaso: ['El pipeline pasa objetos, no texto.', '$_ es el objeto actual dentro de llaves.', 'Where, Select, Sort y Measure transforman la lista.'],
    },
    {
      id: 'ps-5', nivel: 'Avanzado', titulo: 'Bucles en PowerShell',
      objetivo: 'Repetir con foreach, for, while, do-until y ForEach-Object.',
      pasos: [
        { texto: '`foreach ($i in 1..3) { ... }` recorre una lista de números.', cmd: 'foreach ($i in 1..3) { "Vuelta $i" }' },
        { texto: '`for (inicio; condición; paso) { ... }` es el bucle clásico.', cmd: 'for ($i = 1; $i -le 5; $i++) { $i }' },
        { texto: '`while` repite mientras se cumpla la condición. Aquí cuenta hacia atrás.', cmd: '$n = 3; while ($n -gt 0) { $n; $n-- }' },
        { texto: '`do { ... } until (condición)` se ejecuta al menos una vez.', cmd: '$n = 1; do { $n; $n++ } until ($n -gt 3)' },
        { texto: '`break` sale del bucle.', cmd: 'foreach ($i in 1..10) { if ($i -eq 4) { break }; $i }' },
        { texto: '`ForEach-Object` recorre objetos del pipeline.', cmd: 'Get-ChildItem Documentos\\*.txt | ForEach-Object { $_.Name }' },
      ],
      errores: [
        { msg: 'Llaves sin cerrar', que: 'Cada bloque `{ }` necesita su cierre. Revisa paréntesis y llaves.' },
      ],
      repaso: ['foreach recorre; for cuenta; while y do-until repiten por condición.', 'break sale del bucle.', 'ForEach-Object recorre el pipeline.'],
    },
    {
      id: 'ps-6', nivel: 'Intermedio', titulo: 'Variables y condiciones',
      objetivo: 'Guardar valores con $ y decidir con if / else.',
      pasos: [
        { texto: 'Las variables empiezan por `$` y se asignan con `=`. No hace falta declararlas.', cmd: '$x = 5; "x vale $x"' },
        { texto: '`if (condición) { ... } else { ... }` decide.', cmd: 'if ($x -gt 3) { "mayor" } else { "menor" }' },
        { texto: '`Test-Path` comprueba si una ruta existe.', cmd: 'if (Test-Path Documentos) { "existe" } else { "no existe" }' },
        { texto: 'Las cadenas con comillas dobles expanden variables; las simples no.', cmd: '$nombre = "Ana"; "Hola $nombre"' },
      ],
      errores: [
        { msg: 'Falta la condición entre paréntesis', que: 'En PowerShell la condición del if va entre paréntesis: `if ($x -gt 3) { ... }`.' },
      ],
      repaso: ['$variable = valor.', 'if (condición) { } else { }.', 'Test-Path comprueba rutas; -gt, -eq y -lt comparan.'],
    },
  ],
  srv: [
    {
      id: 'srv-1', nivel: 'Básico', titulo: 'El servidor y sus servicios',
      objetivo: 'Saber en qué servidor estás y comprobar si un servicio funciona.',
      pasos: [
        { texto: 'Estás en `web01`, el servidor del laboratorio. Su prompt muestra el equipo (`alumno@web01`). Este servidor es un simulador: lo que cambies aquí no afecta a tu PC.' },
        { texto: 'Pregunta el nombre del equipo.', cmd: 'hostname', salida: 'web01' },
        { texto: '`systemctl` consulta a systemd por los servicios. `status` muestra el estado sin cambiarlo, así que no necesita sudo.', cmd: 'systemctl status sshd', salida: '...' },
        { texto: '`is-active` responde en una sola palabra: `active` si el servicio funciona, `failed` si ha fallado.', cmd: 'systemctl is-active sshd', salida: 'active' },
        { texto: 'nginx está caído. Comprueba su estado.', cmd: 'systemctl is-active nginx', salida: 'failed' },
        { texto: 'Arrancar, parar o reiniciar un servicio cambia el sistema, así que pide permisos de administrador: pon `sudo` delante.', cmd: 'systemctl restart nginx', error: true },
      ],
      errores: [
        { msg: 'Interactive authentication required', que: 'Cambiar un servicio sin sudo. Añade sudo delante del comando.' },
      ],
      repaso: ['systemctl status SERVICIO muestra el estado y no cambia nada.', 'systemctl is-active SERVICIO responde active o failed.', 'start, stop, restart y reload necesitan sudo.'],
    },
    {
      id: 'srv-2', nivel: 'Básico', titulo: 'Leer los registros',
      objetivo: 'Encontrar por qué falla un servicio mirando sus registros.',
      pasos: [
        { texto: 'Los registros de un servicio se leen con `journalctl -u`, que filtra por unidad. `-n 5` muestra solo las últimas 5 líneas. Los registros del sistema son de root, así que pide sudo.', cmd: 'sudo journalctl -u nginx -n 5', salida: '...' },
        { texto: '`-p err` muestra solo los errores. Aquí aparece la causa del fallo de nginx.', cmd: 'sudo journalctl -u nginx -p err', salida: '...' },
        { texto: 'Otros registros son archivos de texto. `tail -n 3` muestra sus últimas líneas.', cmd: 'sudo tail -n 3 /var/log/nginx/error.log', salida: '...' },
        { texto: '`/var/log/auth.log` guarda los accesos y solo lo puede leer root. Sin sudo no se abre.', cmd: 'tail -n 3 /var/log/auth.log', error: true },
        { texto: 'Con sudo, cuenta cuántas veces aparece la palabra Failed.', cmd: 'sudo grep -c Failed /var/log/auth.log', salida: '...' },
      ],
      errores: [
        { msg: 'Permission denied', que: 'Leer un registro de root sin sudo.' },
      ],
      repaso: ['journalctl -u UNIDAD muestra los registros de un servicio.', 'tail -n N muestra las últimas líneas de un archivo.', 'grep -c cuenta las líneas que coinciden.'],
    },
    {
      id: 'srv-3', nivel: 'Intermedio', titulo: 'Puertos en escucha con ss',
      objetivo: 'Ver qué servicios escuchan conexiones y en qué puerto.',
      pasos: [
        { texto: '`ss -tulnp` lista los puertos en escucha: `-t` TCP, `-u` UDP, `-l` solo los que escuchan, `-n` números en lugar de nombres y `-p` el proceso que los usa.', cmd: 'ss -tulnp', salida: '...' },
        { texto: 'Un puerto en `LISTEN` espera conexiones. Aquí solo escucha el 22 de sshd: nginx está caído, así que su puerto 80 no aparece.', cmd: 'ss -tln', salida: '...' },
        { texto: 'Filtra la salida con grep para ver solo el puerto 22.', cmd: "ss -tln | grep ':22 '", salida: '...' },
      ],
      errores: [
        { msg: 'LISTEN', que: 'El servicio está activo y acepta conexiones en ese puerto.' },
      ],
      repaso: ['ss -tulnp: puertos TCP y UDP en escucha, con el proceso que los usa.', 'Un servicio caído no aparece en ss.', 'grep filtra la salida de ss.'],
    },
    {
      id: 'srv-4', nivel: 'Avanzado', titulo: 'Reconocer la red con nmap',
      objetivo: 'Descubrir los equipos de una red y sus puertos abiertos, solo en redes en las que tienes permiso.',
      pasos: [
        { texto: '`nmap` explora equipos y puertos. Es una herramienta de auditoría: úsala solo donde tienes permiso. El laboratorio es la red 192.168.56.0/24.' },
        { texto: '`-sn` descubre qué equipos responden, sin mirar sus puertos.', cmd: 'nmap -sn 192.168.56.0/24', salida: '...' },
        { texto: 'Sin opciones, nmap mira los puertos más habituales de un equipo.', cmd: 'nmap 192.168.56.20', salida: '...' },
        { texto: '`-p` elige los puertos. `-p 3306` mira solo el de MySQL.', cmd: 'nmap -p 3306 192.168.56.20', salida: '...' },
        { texto: 'Un puerto debe ser un número. Prueba con un texto para ver el error.', cmd: 'nmap -p abc 192.168.56.20', error: true },
      ],
      errores: [
        { msg: 'invalid port specification', que: 'El valor de -p debe ser un número o una lista de números.' },
      ],
      repaso: ['nmap -sn RED descubre equipos.', 'nmap IP muestra los puertos abiertos de un equipo.', 'Explora solo redes en las que tienes permiso.'],
    },
  ],
};

if (typeof module !== 'undefined' && module.exports) module.exports = LECCIONES;
else root.LECCIONES = LECCIONES;
})(typeof globalThis !== 'undefined' ? globalThis : this);
