# Guía de PowerShell

Generada desde el simulador (6 lecciones). No la edites a mano: cambia lecciones.js y ejecuta `node scripts/exportar-lecciones.js`.

## Verbo-sustantivo y objetos

*Básico* · PowerShell

**Objetivo:** Entender los cmdlets y que devuelven objetos, no solo texto.

### Paso 1

PowerShell usa **cmdlets** con forma `Verbo-Sustantivo`. `Get-` significa leer, `Set-` cambiar, `New-` crear, `Remove-` borrar.

```
Get-Location
```

### Paso 2

Los cmdlets devuelven **objetos** con propiedades, no solo texto. `Get-Help` explica cualquier cmdlet.

```
Get-Help Copy-Item
```

### Paso 3

Los nombres de CMD siguen funcionando porque son **alias** de cmdlets: `dir`, `cd`, `ls`.

```
dir
```

### Paso 4

`Get-Date` devuelve un objeto de fecha.

```
Get-Date
```

### Errores frecuentes

- `No se reconoce el término`: El cmdlet no existe o tiene un error. Revisa el verbo y el sustantivo con `Get-Command`.

### Para repasar

- Verbo-Sustantivo: Get, Set, New, Remove.
- Devuelven objetos con propiedades.
- Get-Help explica; los alias facilitan la transición desde CMD.

---

## Navegar con PowerShell

*Básico* · PowerShell

**Objetivo:** Usar Get-ChildItem y Set-Location, y filtrar por archivos o carpetas.

### Paso 1

`Get-ChildItem` lista el contenido. Es el equivalente de `dir`.

```
Get-ChildItem
```

### Paso 2

`Set-Location` cambia de carpeta. Su alias es `cd`.

```
Set-Location Documentos
```

### Paso 3



```
Set-Location ..
```

### Paso 4

`-File` muestra solo archivos y `-Directory`, solo carpetas.

```
Get-ChildItem -File
```

### Paso 5

`-Recurse` baja por todas las subcarpetas.

```
Get-ChildItem -Recurse
```

### Errores frecuentes

- `Cannot find path`: La carpeta no existe. Revisa el nombre con `Get-ChildItem`.

### Para repasar

- Get-ChildItem lista (dir); Set-Location cambia (cd).
- -File y -Directory filtran.
- -Recurse entra en todas las subcarpetas.

---

## Crear, leer y escribir archivos

*Básico* · PowerShell

**Objetivo:** Crear carpetas y archivos y manipularlos con cmdlets.

### Paso 1

`New-Item -ItemType Directory` crea una carpeta.

```
New-Item -ItemType Directory Ejemplos
```

### Paso 2

`Set-Content` escribe texto (sobrescribe).

```
Set-Content Ejemplos\hola.txt "Hola desde PowerShell"
```

### Paso 3

`Add-Content` añade al final.

```
Add-Content Ejemplos\hola.txt "Segunda línea"
```

### Paso 4

`Get-Content` lee el archivo.

```
Get-Content Ejemplos\hola.txt
```

### Paso 5

Copiar, renombrar y mover:

```
Copy-Item Ejemplos\hola.txt Ejemplos\copia.txt
```

### Paso 6



```
Rename-Item Ejemplos\copia.txt nuevo.txt
```

### Paso 7



```
Move-Item Ejemplos\nuevo.txt Documentos
```

### Paso 8

`Remove-Item -Recurse` borra una carpeta con todo lo que contenga.

```
Remove-Item Ejemplos -Recurse
```

### Errores frecuentes

- `Cannot find path ... because it does not exist`: La ruta no existe. Crea primero la carpeta.

### Para repasar

- New-Item crea; Set-Content escribe; Add-Content añade; Get-Content lee.
- Copy-Item, Rename-Item, Move-Item y Remove-Item operan sobre archivos.
- Remove-Item -Recurse borra carpetas con contenido.

---

## El pipeline con objetos

*Intermedio* · PowerShell

**Objetivo:** Filtrar, ordenar y medir objetos con Where-Object, Sort-Object, Select-Object y Measure-Object.

### Paso 1

El pipeline `|` pasa **objetos** completos. `Where-Object` filtra por una condición sobre sus propiedades.

```
Get-ChildItem Documentos | Where-Object { $_.Name -like "*.txt" }
```

### Paso 2

`$_` es el objeto actual. `Select-Object` escoge propiedades.

```
Get-ChildItem Documentos | Select-Object Name
```

### Paso 3

`Sort-Object` ordena por una propiedad.

```
Get-ChildItem Documentos | Sort-Object Name
```

### Paso 4

`Measure-Object` cuenta o suma.

```
Get-ChildItem Documentos | Measure-Object
```

### Paso 5

`Format-Table` muestra la tabla con las columnas que elijas.

```
Get-ChildItem Documentos | Format-Table Name
```

### Errores frecuentes

- `Propiedad inexistente`: Revisa el nombre de la propiedad con `Get-Member` (Name, Length...).

### Para repasar

- El pipeline pasa objetos, no texto.
- $_ es el objeto actual dentro de llaves.
- Where, Select, Sort y Measure transforman la lista.

---

## Bucles en PowerShell

*Avanzado* · PowerShell

**Objetivo:** Repetir con foreach, for, while, do-until y ForEach-Object.

### Paso 1

`foreach ($i in 1..3) { ... }` recorre una lista de números.

```
foreach ($i in 1..3) { "Vuelta $i" }
```

### Paso 2

`for (inicio; condición; paso) { ... }` es el bucle clásico.

```
for ($i = 1; $i -le 5; $i++) { $i }
```

### Paso 3

`while` repite mientras se cumpla la condición. Aquí cuenta hacia atrás.

```
$n = 3; while ($n -gt 0) { $n; $n-- }
```

### Paso 4

`do { ... } until (condición)` se ejecuta al menos una vez.

```
$n = 1; do { $n; $n++ } until ($n -gt 3)
```

### Paso 5

`break` sale del bucle.

```
foreach ($i in 1..10) { if ($i -eq 4) { break }; $i }
```

### Paso 6

`ForEach-Object` recorre objetos del pipeline.

```
Get-ChildItem Documentos\*.txt | ForEach-Object { $_.Name }
```

### Errores frecuentes

- `Llaves sin cerrar`: Cada bloque `{ }` necesita su cierre. Revisa paréntesis y llaves.

### Para repasar

- foreach recorre; for cuenta; while y do-until repiten por condición.
- break sale del bucle.
- ForEach-Object recorre el pipeline.

---

## Variables y condiciones

*Intermedio* · PowerShell

**Objetivo:** Guardar valores con $ y decidir con if / else.

### Paso 1

Las variables empiezan por `$` y se asignan con `=`. No hace falta declararlas.

```
$x = 5; "x vale $x"
```

### Paso 2

`if (condición) { ... } else { ... }` decide.

```
if ($x -gt 3) { "mayor" } else { "menor" }
```

### Paso 3

`Test-Path` comprueba si una ruta existe.

```
if (Test-Path Documentos) { "existe" } else { "no existe" }
```

### Paso 4

Las cadenas con comillas dobles expanden variables; las simples no.

```
$nombre = "Ana"; "Hola $nombre"
```

### Errores frecuentes

- `Falta la condición entre paréntesis`: En PowerShell la condición del if va entre paréntesis: `if ($x -gt 3) { ... }`.

### Para repasar

- $variable = valor.
- if (condición) { } else { }.
- Test-Path comprueba rutas; -gt, -eq y -lt comparan.
