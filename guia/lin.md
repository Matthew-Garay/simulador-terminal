# Guía de Linux (bash)

Generada desde el simulador (11 lecciones). No la edites a mano: cambia lecciones.js y ejecuta `node scripts/exportar-lecciones.js`.

## La terminal y el prompt

*Básico* · Linux (bash)

**Objetivo:** Entender qué es la terminal, cómo se escribe un comando y qué dice el prompt.

### Paso 1

Una terminal es una ventana de texto por la que das órdenes al sistema. Cada orden es un comando, que puede llevar opciones (empiezan por `-`) y argumentos (aquello sobre lo que actúa). Ejemplo: en `ls -l /home`, el comando es `ls`, la opción es `-l` y el argumento es `/home`.

### Paso 2

Mira el prompt: `alumno@pc-practicas:~$`. Te dice quién eres (`alumno`), en qué equipo estás (`pc-practicas`) y en qué carpeta estás (`~` es tu carpeta personal, `/home/alumno`). El `$` indica un usuario normal; con `#` estarías como administrador (root).

### Paso 3

Pregunta quién eres y en qué equipo estás.

```
whoami
```

Salida esperada:

```
alumno
```

### Paso 4



```
hostname
```

Salida esperada:

```
pc-practicas
```

### Paso 5

`echo` escribe lo que le pasas. Las comillas agrupan el texto.

```
echo "Hola, Linux"
```

Salida esperada:

```
Hola, Linux
```

### Paso 6

Linux distingue mayúsculas: `Documentos` y `documentos` son carpetas distintas. Es de los errores más comunes al venir de Windows.

```
ls documentos
```

Este comando da error a propósito, para que lo reconozcas.

### Paso 7

Cuando algo falla, bash te avisa. Este comando no existe:

```
comandoquenoexiste
```

Este comando da error a propósito, para que lo reconozcas.

### Errores frecuentes

- `command not found`: El comando no existe o está mal escrito. Revisa la ortografía. Con `which nombre` compruebas si está instalado.
- `No such file or directory`: La ruta o el archivo no existe. Revisa mayúsculas y la carpeta en la que estás (`pwd`).
- `Permission denied`: No tienes permiso. Mira los permisos con `ls -l` (lección 8). Usa `sudo` solo si de verdad debes.
- `Is a directory`: Intentaste tratar una carpeta como si fuera un archivo, por ejemplo `cat Documentos`.

### Para repasar

- Comando + opciones + argumentos.
- El prompt indica usuario, equipo y carpeta.
- Linux distingue mayúsculas de minúsculas.

---

## Moverte por el sistema de archivos

*Básico* · Linux (bash)

**Objetivo:** Usar pwd, ls, cd y entender rutas absolutas y relativas.

### Paso 1

Todo cuelga de una única raíz, `/`. Tu carpeta personal es `/home/alumno`, que se abrevia `~`. Una ruta **absoluta** empieza por `/` y sirve desde cualquier sitio. Una ruta **relativa** parte de donde estás.

```
pwd
```

Salida esperada:

```
/home/alumno
```

### Paso 2

`ls` lista el contenido de la carpeta actual.

```
ls
```

Salida esperada:

```
Descargas  Documentos  Escritorio  proyectos
```

### Paso 3

Los archivos que empiezan por punto están ocultos; `-a` los muestra. `.` es la carpeta actual y `..` la carpeta padre.

```
ls -a
```

### Paso 4

`-l` muestra el formato largo: permisos, dueño, tamaño y fecha. Lo leeremos a fondo en la lección 8.

```
ls -l Documentos
```

### Paso 5

`cd` cambia de carpeta. Entra en Documentos y comprueba con `pwd`. Fíjate en cómo cambia el prompt.

```
cd Documentos
```

### Paso 6



```
pwd
```

Salida esperada:

```
/home/alumno/Documentos
```

### Paso 7

`cd ..` sube un nivel. `cd ~` (o solo `cd`) vuelve a tu carpeta personal.

```
cd ..
```

### Paso 8



```
cd ~
```

### Paso 9

Mira la raíz del sistema:

```
ls /
```

Salida esperada:

```
bin  etc  home  root  tmp  usr  var
```

### Errores frecuentes

- `No such file or directory`: La ruta no existe. Usa `ls` para ver qué hay en la carpeta actual.
- `Not a directory`: Intentaste entrar con `cd` en un archivo. `cd` solo entra en carpetas.
- `Permission denied`: Por ejemplo `cd /root`: la carpeta de root solo la puede abrir root.

### Para repasar

- Ruta absoluta: empieza por /. Ruta relativa: parte de donde estás.
- `.` es aquí, `..` es la carpeta de arriba, `~` es tu casa.
- `ls -a` muestra los archivos ocultos.

---

## Leer y crear archivos

*Básico* · Linux (bash)

**Objetivo:** Leer archivos con cat, head, tail y wc; crear con mkdir, touch y echo.

### Paso 1

`cat` muestra un archivo entero. Es lo primero que harás para leer textos.

```
cat Documentos/apuntes.txt
```

### Paso 2

En archivos largos, `head` muestra las primeras líneas y `tail` las últimas. `-n` indica cuántas.

```
head -n 2 Documentos/tareas.txt
```

### Paso 3



```
tail -n 1 Documentos/tareas.txt
```

Salida esperada:

```
Copia de seguridad el viernes
```

### Paso 4

`wc -l` cuenta líneas (la `l` viene de *line*).

```
wc -l Documentos/tareas.txt
```

Salida esperada:

```
4 Documentos/tareas.txt
```

### Paso 5

Crea una carpeta para practicar. `mkdir -p` no da error si ya existe.

```
mkdir -p ejemplos
```

### Paso 6

`touch` crea un archivo vacío.

```
touch ejemplos/vacio.txt
```

### Paso 7

`echo texto > archivo` crea el archivo. **Ojo**: `>` borra lo que el archivo tuviera antes.

```
echo "Hola desde la terminal" > ejemplos/hola.txt
```

### Paso 8



```
cat ejemplos/hola.txt
```

Salida esperada:

```
Hola desde la terminal
```

### Paso 9

Para añadir sin borrar, usa `>>`.

```
echo "Segunda línea" >> ejemplos/hola.txt
```

### Paso 10



```
cat ejemplos/hola.txt
```

Salida esperada:

```
Hola desde la terminal
Segunda línea
```

### Errores frecuentes

- `File exists`: Ya existe una carpeta con ese nombre. Con `mkdir -p` no pasa.
- `cannot create directory ... No such file or directory`: Falta una carpeta intermedia. Crea la ruta completa con `mkdir -p a/b/c`.

### Para repasar

- cat lee el archivo entero; head y tail recortan; wc cuenta.
- `>` sobrescribe; `>>` añade al final.
- `mkdir -p` crea rutas completas; `touch` crea archivos vacíos.

---

## Copiar, mover, renombrar y borrar

*Básico* · Linux (bash)

**Objetivo:** Usar cp, mv, rm, rmdir y entender por qué borrar es peligroso.

### Paso 1

`cp origen destino` copia. Si el destino es una carpeta que ya existe, la copia entra dentro de ella.

```
cp ejemplos/hola.txt ejemplos/copia.txt
```

### Paso 2

`mv` sirve para **mover** y para **renombrar**: es la misma orden. Si el destino no existe, se renombra.

```
mv ejemplos/copia.txt ejemplos/renombrado.txt
```

### Paso 3

Para mover a una carpeta, primero créala y luego usa `mv` con la carpeta como destino.

```
mkdir -p ejemplos/sub
```

### Paso 4



```
mv ejemplos/renombrado.txt ejemplos/sub/
```

### Paso 5

`rm` borra archivos. **No hay papelera**: lo borrado no vuelve. Antes de borrar, mira con `ls`.

```
rm ejemplos/sub/renombrado.txt
```

### Paso 6

`rmdir` borra carpetas, pero solo si están vacías.

```
rmdir ejemplos/sub
```

### Paso 7

Para una carpeta con contenido, `rm -r` la borra con todo dentro. Es muy potente: revisa la ruta dos veces. Aquí la raíz está protegida:

```
rm -rf /
```

Este comando da error a propósito, para que lo reconozcas.

### Errores frecuentes

- `Is a directory`: `rm` sin `-r` no borra carpetas. Usa `rm -r` (con cuidado).
- `Directory not empty`: `rmdir` solo borra carpetas vacías. Vacíala o usa `rm -r`.
- `cannot stat ... No such file or directory`: El origen de `cp` o `mv` no existe. Revisa el nombre con `ls`.
- `-r not specified; omitting directory`: `cp` no copia carpetas sin `-r`.

### Para repasar

- `cp` copia; `mv` mueve o renombra.
- `rm` no tiene papelera: piénsalo antes de pulsar Enter.
- `rmdir` solo vacías; `rm -r` borra con todo dentro.

---

## Redirecciones: >, >>, < y 2>

*Intermedio* · Linux (bash)

**Objetivo:** Mandar la salida, la entrada y los errores a archivos.

### Paso 1

Cada programa tiene tres canales: **entrada** (lo que lee), **salida** (lo que muestra) y **errores**. Con `>`, `>>`, `<` y `2>` los redirigimos a archivos.

### Paso 2

`>` envía la salida de un comando a un archivo.

```
ls Documentos > ejemplos/lista.txt
```

### Paso 3



```
cat ejemplos/lista.txt
```

Salida esperada:

```
apuntes.txt
notas.md
tareas.txt
```

### Paso 4

`>>` añade al final del archivo.

```
echo "línea extra" >> ejemplos/lista.txt
```

### Paso 5

`<` toma la entrada de un archivo: `wc` cuenta las líneas que le llegan.

```
wc -l < Documentos/tareas.txt
```

Salida esperada:

```
4
```

### Paso 6

`2>` redirige solo los errores. Así el mensaje de error va a un archivo y la pantalla queda limpia.

```
ls carpeta_inexistente 2> ejemplos/errores.txt
```

### Paso 7



```
cat ejemplos/errores.txt
```

Salida esperada:

```
ls: cannot access 'carpeta_inexistente': No such file or directory
```

### Paso 8

Trampa: `>` crea o vacía el archivo **antes** de ejecutar el comando, aunque el comando falle.

```
ls no_existe > ejemplos/vacio2.txt
```

Este comando da error a propósito, para que lo reconozcas.

### Errores frecuentes

- `No such file or directory (con <)`: El archivo que intentas leer con `<` no existe.
- `ambiguous redirect`: El nombre del archivo tiene espacios. Pon comillas: `> "mi archivo.txt"`.
- `Permission denied (con >)`: No puedes escribir en esa carpeta. Mira los permisos con `ls -l`.

### Para repasar

- `>` sobrescribe; `>>` añade.
- `<` toma la entrada de un archivo.
- `2>` separa los errores de la salida normal.

---

## Tuberías (|): encadenar comandos

*Intermedio* · Linux (bash)

**Objetivo:** Pasar la salida de un comando como entrada del siguiente.

### Paso 1

La tubería `|` toma la **salida** de un comando y la pasa como **entrada** del siguiente. No crea archivos intermedios: es lo que hace de Linux una herramienta tan potente.

```
ls Documentos | wc -l
```

Salida esperada:

```
3
```

### Paso 2

Filtra líneas de un archivo:

```
cat Documentos/tareas.txt | grep viernes
```

Salida esperada:

```
Entregar el informe el viernes
Copia de seguridad el viernes
```

### Paso 3

Ordena una lista al revés:

```
ls Documentos | sort -r
```

Salida esperada:

```
tareas.txt
notas.md
apuntes.txt
```

### Paso 4

Encadena tres o más: lee, filtra y cuenta.

```
cat Documentos/tareas.txt | grep -i viernes | wc -l
```

Salida esperada:

```
2
```

### Paso 5

`head` sirve para recortar la salida de cualquier comando.

```
ls /etc | head -n 2
```

Salida esperada:

```
hostname
os-release
```

### Paso 6

`cut` corta columnas. `-d " "` indica el separador (un espacio) y `-f 1` la primera columna.

```
cut -d " " -f 1 Documentos/tareas.txt
```

### Errores frecuentes

- `Si la tubería no muestra nada`: Prueba el primer comando solo. Si ya está vacío, el resto no tiene nada que procesar.
- `No such file or directory (en el primer comando)`: La tubería no hace que los archivos existan: el primer comando debe poder leerlo.

### Para repasar

- `|` pasa la salida de uno como entrada del siguiente.
- No crea archivos intermedios.
- grep, sort, head, cut y wc son los comandos que más se encadenan.

---

## Buscar texto y archivos

*Intermedio* · Linux (bash)

**Objetivo:** Usar grep para buscar dentro de archivos y find para buscar por nombre o tipo.

### Paso 1

`grep patrón archivo` muestra las **líneas** que contienen el patrón. `-i` ignora mayúsculas.

```
grep -i viernes Documentos/tareas.txt
```

### Paso 2

`-n` añade el número de línea.

```
grep -n lunes Documentos/tareas.txt
```

Salida esperada:

```
2:Practicar grep el lunes
```

### Paso 3

`-v` invierte: muestra las líneas que NO coinciden.

```
grep -v viernes Documentos/tareas.txt
```

### Paso 4

`-r` busca dentro de todas las carpetas.

```
grep -rn viernes Documentos
```

### Paso 5

`find` busca por **nombre** o **tipo**. Las comillas evitan que el shell expanda el comodín `*` antes de tiempo.

```
find . -name "*.txt"
```

### Paso 6

`-type f` solo archivos; `-type d` solo carpetas.

```
find Documentos -type f
```

### Paso 7

`grep` no muestra nada y devuelve código 1 cuando no hay coincidencias. No es un error grave, es una respuesta.

```
grep zzz Documentos/tareas.txt; echo $?
```

Salida esperada:

```
1
```

### Errores frecuentes

- `find: 'x': No such file or directory`: La carpeta donde buscas no existe.
- `Invalid regular expression`: El patrón de grep tiene un símbolo especial mal cerrado, como un paréntesis.

### Para repasar

- grep busca dentro de archivos; find busca archivos y carpetas.
- Usa comillas en los patrones con *.
- -i, -n, -v y -r son las opciones más útiles de grep.

---

## Permisos: leer, escribir y ejecutar

*Intermedio* · Linux (bash)

**Objetivo:** Leer ls -l, cambiar permisos con chmod y entender Permission denied.

### Paso 1

Cada archivo tiene tres grupos de permisos: **dueño**, **grupo** y **otros**. Cada uno puede tener `r` (leer), `w` (escribir) y `x` (ejecutar). En `-rw-r--r--`: el primer `-` indica archivo (una `d` indicaría carpeta); luego `rw-` es el dueño, `r--` el grupo y `r--` los demás.

```
echo "texto de prueba" > ejemplos/permisos.txt
```

### Paso 2



```
ls -l ejemplos/permisos.txt
```

Salida esperada:

```
-rw-r--r-- 1 alumno alumno ... permisos.txt
```

### Paso 3

En octal, r vale 4, w vale 2 y x vale 1. Se suman. `600` = `rw-------` (solo el dueño). `755` = `rwxr-xr-x`.

```
chmod 600 ejemplos/permisos.txt
```

### Paso 4



```
ls -l ejemplos/permisos.txt
```

Salida esperada:

```
-rw------- 1 alumno alumno ... permisos.txt
```

### Paso 5

En forma simbólica: `u` dueño, `g` grupo, `o` otros, `a` todos; `+` añade, `-` quita, `=` fija.

```
chmod a+r ejemplos/permisos.txt
```

### Paso 6

Los permisos explican el `Permission denied`. `/var/log/syslog` es de root y del grupo adm, y tú no estás en ese grupo:

```
cat /var/log/syslog
```

Este comando da error a propósito, para que lo reconozcas.

### Paso 7

Con `sudo` lo ejecutas como administrador:

```
sudo cat /var/log/syslog
```

### Paso 8

Para ejecutar un script necesitas el permiso `x`:

```
echo 'echo Hola desde un script' > ejemplos/saluda.sh
```

### Paso 9



```
./ejemplos/saluda.sh
```

Este comando da error a propósito, para que lo reconozcas.

### Paso 10

Añade `x` y vuelve a probar:

```
chmod +x ejemplos/saluda.sh
```

### Paso 11



```
./ejemplos/saluda.sh
```

Salida esperada:

```
Hola desde un script
```

### Errores frecuentes

- `Permission denied`: Falta un permiso (leer, escribir o ejecutar). Mira `ls -l` y corrígelo con `chmod`.
- `Operation not permitted (chmod)`: Solo el dueño (o root) puede cambiar los permisos de un archivo.
- `invalid mode`: El modo de chmod no es válido. Usa tres cifras de 0 a 7 o una forma como `u+x`.

### Para repasar

- rwx en tres grupos: dueño, grupo y otros.
- Octal: r=4, w=2, x=1; se suman.
- Un script necesita permiso x para ejecutarse.

---

## Variables, $? y && / ||

*Intermedio* · Linux (bash)

**Objetivo:** Guardar valores, leer el código de salida y encadenar órdenes según su resultado.

### Paso 1

Una variable guarda un valor. Se asigna sin espacios alrededor del `=` y se usa con `$`.

```
NOMBRE=Ana
```

### Paso 2



```
echo "Hola $NOMBRE"
```

Salida esperada:

```
Hola Ana
```

### Paso 3

Las comillas simples **no** expanden la variable. Compara:

```
echo 'Hola $NOMBRE'
```

Salida esperada:

```
Hola $NOMBRE
```

### Paso 4

`export` la convierte en variable de entorno, visible para otros programas. `printenv` la muestra.

```
export CURSO=Linux
```

### Paso 5



```
printenv CURSO
```

Salida esperada:

```
Linux
```

### Paso 6

`$?` guarda el código de salida del último comando: `0` significa éxito; cualquier otro número, fallo.

```
ls no_existe
```

Este comando da error a propósito, para que lo reconozcas.

### Paso 7



```
echo $?
```

Salida esperada:

```
2
```

### Paso 8

`&&` ejecuta el segundo comando solo si el primero tuvo éxito; `||` solo si falló.

```
mkdir -p ejemplos && echo "carpeta lista"
```

Salida esperada:

```
carpeta lista
```

### Paso 9



```
ls no_existe || echo "falló, pero seguimos"
```

Este comando da error a propósito, para que lo reconozcas.

### Paso 10

Nota: en bash real existe `$(comando)` para usar una salida como valor. Aquí no está simulado: usa tuberías o archivos temporales.

### Errores frecuentes

- `$(...) no está simulado`: La sustitución de comandos no está en este simulador. Usa `|` o un archivo intermedio.
- `command not found`: Revisa el nombre del comando y que esté escrito igual que en la lección.

### Para repasar

- `VAR=valor` asigna; `$VAR` lee.
- Comillas dobles expanden; simples no.
- `$?` = 0 si todo fue bien; `&&` y `||` deciden según eso.

---

## Bucles y condiciones en bash

*Avanzado* · Linux (bash)

**Objetivo:** Repetir órdenes con for y while, y decidir con if y [ ].

### Paso 1

`for variable in lista; do ...; done` repite para cada elemento. La lista puede ser palabras o un comodín.

```
for f in ejemplos/*.txt; do echo "Archivo: $f"; done
```

### Paso 2



```
for i in 1 2 3; do echo "Vuelta $i"; done
```

Salida esperada:

```
Vuelta 1
Vuelta 2
Vuelta 3
```

### Paso 3

`$((…))` calcula números. Así puedes contar dentro de un `while`: mientras `n` sea mayor que 0, muéstralo y réstale 1.

```
n=3; while [ $n -gt 0 ]; do echo $n; n=$((n-1)); done
```

Salida esperada:

```
3
2
1
```

### Paso 4

`if` decide. `[ ... ]` es la prueba (`test`). `-f` comprueba que sea archivo, `-d` carpeta, `-s` que tenga contenido, `-z` que un texto esté vacío, `-gt` es "mayor que".

```
if [ -f ejemplos/hola.txt ]; then echo existe; else echo falta; fi
```

Salida esperada:

```
existe
```

### Paso 5

Combinado: un bucle con una condición. Solo muestra los archivos que tienen contenido.

```
for f in ejemplos/*.txt; do if [ -s "$f" ]; then echo "$f tiene contenido"; fi; done
```

### Paso 6

Operadores de números: `-eq` igual, `-ne` distinto, `-lt` menor, `-le` menor o igual, `-gt` mayor, `-ge` mayor o igual.

```
[ 5 -ge 5 ] && echo "sí"
```

Salida esperada:

```
sí
```

### Paso 7

Aquí no están `break`, `continue` ni `$(...)`. El simulador corta cualquier bucle que pase de 10.000 pasos para que no se quede colgado.

### Errores frecuentes

- `syntax error: unexpected end of file (falta 'done')`: Falta el `done` que cierra el bucle. Cada `for` y `while` necesita su `do` y su `done`.
- `integer expression expected`: Usas `-gt` o `-lt` con algo que no es un número. Para textos usa `=` o `!=`.
- `bucle detenido`: El bucle no termina: la condición nunca deja de cumplirse. Revisa que la variable cambie.

### Para repasar

- for repite para cada elemento; while repite mientras se cumpla.
- if [ ... ] decide con -f, -d, -s, -z y operadores numéricos.
- $((…)) hace aritmética dentro de la línea.

---

## Procesos, sistema y administración

*Avanzado* · Linux (bash)

**Objetivo:** Ver el sistema, los procesos y el espacio; usar sudo y leer manuales.

### Paso 1

Datos del sistema: `uname -a` (kernel y arquitectura), `id` (tu usuario y tus grupos).

```
uname -a
```

Salida esperada:

```
Linux pc-practicas 6.8.0-simulado #1 SMP x86_64 GNU/Linux
```

### Paso 2



```
id
```

### Paso 3

`ps` lista procesos. Cada uno tiene un PID, su identificador. Tu terminal aparece como `bash`.

```
ps
```

### Paso 4

`ps aux` muestra todos los procesos del sistema, con su dueño, uso de CPU y memoria.

```
ps aux
```

### Paso 5

`kill PID` envía una señal (por defecto, terminar). Solo puedes cerrar procesos de tu usuario; los de root necesitan `sudo`.

```
kill 812
```

Este comando da error a propósito, para que lo reconozcas.

### Paso 6

Espacio y memoria: `df -h` (discos), `free -h` (RAM) y `du -sh` (tamaño de una carpeta).

```
df -h
```

### Paso 7



```
free -h
```

### Paso 8



```
du -sh Documentos
```

### Paso 9

`sudo` ejecuta un comando como administrador (root). Úsalo solo cuando lo necesites y revisa el comando antes.

```
sudo tail -n 2 /var/log/syslog
```

### Paso 10

`man` abre el manual de un comando y `comando --help` da un resumen rápido.

```
man tail
```

### Paso 11



```
tail --help
```

### Paso 12

Para cerrar la sesión, escribe `exit`. En el simulador se abre una terminal nueva.

### Errores frecuentes

- `No such process`: El PID no existe. Búscalo con `ps` o `ps aux`.
- `Operation not permitted (kill)`: El proceso es de otro usuario (root, por ejemplo). Necesitas `sudo`.
- `No manual entry for...`: El manual no existe o el nombre está mal. Prueba `help` para ver los comandos disponibles.

### Para repasar

- uname, id, uptime: información del sistema.
- ps y ps aux listan procesos; kill los cierra por PID.
- df, free y du miden espacio y memoria; sudo actúa como root; man y --help explican.
