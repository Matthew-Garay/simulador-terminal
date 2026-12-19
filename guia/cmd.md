# Guía de Símbolo del sistema (CMD)

Generada desde el simulador (6 lecciones). No la edites a mano: cambia lecciones.js y ejecuta `node scripts/exportar-lecciones.js`.

## Qué es el Símbolo del sistema

*Básico* · Símbolo del sistema (CMD)

**Objetivo:** Conocer la sintaxis de CMD y encontrar ayuda dentro de la consola.

### Paso 1

El Símbolo del sistema (CMD) es la consola clásica de Windows. Cada orden tiene la forma `comando /opción argumento`. Las opciones empiezan por `/` (en Linux empiezan por `-`).

### Paso 2

El prompt `C:\Users\Alumno>` muestra la carpeta actual. Escribe `cd` sin nada para ver dónde estás.

```
cd
```

### Paso 3

`help` lista los comandos. `help copy` explica uno en concreto. Muchos comandos también aceptan `/?`.

```
help copy
```

### Paso 4

Las rutas usan `\`: `C:\Users\Alumno\Documentos`. Dentro de la carpeta actual basta con el nombre.

### Paso 5

Compruébalo:

```
whoami
```

### Errores frecuentes

- `'xyz' no se reconoce como un comando`: El comando no existe o está mal escrito.
- `El sistema no puede encontrar la ruta especificada`: La carpeta no existe. Revisa el nombre o usa `dir` para ver qué hay.

### Para repasar

- Forma: comando /opción argumento.
- El prompt muestra la carpeta actual.
- `help comando` explica un comando.

---

## Moverte por carpetas

*Básico* · Símbolo del sistema (CMD)

**Objetivo:** Usar cd, dir y las rutas con \.

### Paso 1

`cd carpeta` entra. `cd ..` sube una. `cd \` va a la raíz de C:.

```
cd Documentos
```

### Paso 2



```
cd ..
```

### Paso 3



```
cd \
```

### Paso 4

`dir` lista el contenido de la carpeta. `dir /b` muestra solo los nombres.

```
dir
```

### Paso 5



```
dir /b
```

### Paso 6

Una ruta completa empieza por la unidad y el `\`:

```
cd \Users\Alumno\Documentos
```

### Paso 7

Vuelve a tu carpeta personal para seguir con las siguientes lecciones:

```
cd \Users\Alumno
```

### Errores frecuentes

- `El sistema no puede encontrar la ruta especificada`: La ruta no existe. Revisa las mayúsculas y los nombres con `dir`.

### Para repasar

- cd entra; cd .. sube; cd \ va a la raíz.
- dir lista; dir /b solo nombres.
- Rutas con \: C:\Users\Alumno.

---

## Archivos y carpetas

*Básico* · Símbolo del sistema (CMD)

**Objetivo:** Crear, copiar, mover, renombrar y borrar desde CMD.

### Paso 1

`md` crea una carpeta.

```
md Ejemplos
```

### Paso 2

`echo texto > archivo` crea un archivo; `>>` añade al final.

```
echo Hola desde CMD > Ejemplos\hola.txt
```

### Paso 3



```
echo Segunda linea >> Ejemplos\hola.txt
```

### Paso 4

`type` muestra el contenido de un archivo.

```
type Ejemplos\hola.txt
```

### Paso 5

`copy` copia.

```
copy Ejemplos\hola.txt Ejemplos\copia.txt
```

### Paso 6

`ren` cambia el nombre.

```
ren Ejemplos\copia.txt nuevo.txt
```

### Paso 7

`move` mueve a otra carpeta.

```
move Ejemplos\nuevo.txt Documentos
```

### Paso 8

`del` borra un archivo.

```
del Documentos\nuevo.txt
```

### Paso 9

`rd /s /q` borra una carpeta con todo lo que tenga, sin preguntar.

```
rd /s /q Ejemplos
```

### Errores frecuentes

- `El directorio no está vacío`: `rd` sin `/s` solo borra carpetas vacías.
- `No se encuentra el archivo`: El archivo que quieres borrar, copiar o mover no existe.
- `Acceso denegado`: No tienes permisos para esa carpeta o archivo.

### Para repasar

- md crea; type muestra; copy, ren, move y del trabajan con archivos.
- echo > crea o sobrescribe; >> añade.
- rd /s /q borra con todo dentro, sin preguntar.

---

## Buscar, filtrar y tuberías

*Intermedio* · Símbolo del sistema (CMD)

**Objetivo:** Usar find, sort, tree y | en CMD.

### Paso 1

`find "texto" archivo` busca **texto dentro del archivo** (no nombres de archivo).

```
find "viernes" Documentos\tareas.txt
```

### Paso 2

La tubería `|` pasa la salida de un comando a otro, igual que en Linux.

```
type Documentos\tareas.txt | find /c "viernes"
```

### Paso 3

Filtrar nombres: `dir /b` lista solo nombres y `find` busca en esa lista.

```
dir /b | find ".txt"
```

### Paso 4

`sort` ordena las líneas.

```
type Documentos\tareas.txt | sort
```

### Paso 5

`tree /f` dibuja la carpeta como árbol y `/f` añade los archivos.

```
tree /f Documentos
```

### Paso 6

Redirige una lista a un archivo:

```
dir > Documentos\lista.txt
```

### Errores frecuentes

- `FIND: Parámetro formato no correcto`: Te faltan comillas o la opción tiene un error de escritura.

### Para repasar

- find busca texto dentro de archivos.
- | encadena comandos.
- sort ordena; tree dibuja carpetas.

---

## Bucles y condiciones en CMD

*Avanzado* · Símbolo del sistema (CMD)

**Objetivo:** Repetir con FOR y decidir con IF.

### Paso 1

`FOR %i IN (a b c) DO comando` repite para cada elemento. Con `@` delante, no se muestra cada comando en cada vuelta.

```
for %i in (a b c) do @echo %i
```

### Paso 2

`FOR /L %n IN (inicio,paso,fin)` cuenta números.

```
for /l %n in (1,1,5) do @echo %n
```

### Paso 3

`FOR %f IN (carpeta\*.txt)` recorre archivos que coincidan con el comodín.

```
for %f in (Documentos\*.txt) do @echo %f
```

### Paso 4

`IF EXIST ruta (...) ELSE (...)` decide si algo existe.

```
if exist Documentos (echo sí) else (echo no)
```

### Paso 5

`IF` también compara números: `EQU NEQ LSS LEQ GTR GEQ`.

```
if 5 GTR 3 echo mayor
```

### Errores frecuentes

- `La sintaxis del comando no es correcta`: Revisa paréntesis y espacios: en FOR y en IF son obligatorios.

### Para repasar

- FOR %i IN (...) DO repite; FOR /L cuenta.
- IF EXIST comprueba archivos; IF a GTR b compara números.
- @ oculta el comando en cada vuelta.

---

## Variables y entorno

*Intermedio* · Símbolo del sistema (CMD)

**Objetivo:** Crear variables con SET, leerlas con %NOMBRE% y calcular con SET /A.

### Paso 1

`SET` lista las variables. `SET NOMBRE=valor` crea una.

```
set X=5
```

### Paso 2

Para leerla se usa `%X%`.

```
echo %X%
```

### Paso 3

`SET /A` calcula operaciones con números.

```
set /a 2+3*4
```

### Paso 4

Hay variables del sistema, como `%USERNAME%` y `%COMPUTERNAME%`.

```
echo %USERNAME%
```

### Paso 5

Para borrar una variable, `SET` sin valor:

```
set X=
```

### Paso 6

Si la variable no existe, CMD muestra el texto tal cual:

```
echo %X%
```

### Errores frecuentes

- `%X% se muestra literal`: La variable no existe. Crea la variable con SET antes de usarla.

### Para repasar

- SET crea o borra variables.
- %NOMBRE% las lee.
- SET /A calcula.
