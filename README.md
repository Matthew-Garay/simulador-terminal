# Simulador de terminal

Practica **CMD**, **PowerShell** y **Linux (bash)** en el navegador, sobre discos virtuales. Nada toca tu equipo real.

**Úsalo aquí:** https://matthew-garay.github.io/simulador-terminal/

## Qué incluye

- **Tres consolas:** Símbolo del sistema, PowerShell y Linux (bash), con salidas y errores parecidos a los reales.
- **Linux (bash simplificado):** `pwd`, `ls` (`-l -a -h -1`), `cd`, `cat`, `head`, `tail`, `wc`, `mkdir -p`, `touch`, `cp -r`, `mv`, `rm -r`, `rmdir`, `grep` (`-i -n -v -c -r -l`), `find` (`-name`, `-type`), `sort`, `uniq`, `cut`, `tr`, `sed s///` (con `-i`), `awk {print}`, `tee`, `chmod` (octal y simbólico), `file`, `du`, `df`, `free`, `ps`, `kill`, `uname`, `id`, `date`, `env`, `export`, `history`, `man`, `seq`, `sudo`, `test` / `[ ]`, `tree` y `bash script.sh`.
  - Tuberías `|`, redirecciones `>`, `>>`, `<`, `2>`, comodines `*` y `?`, variables `$VAR`, `$?`, aritmética `$((…))`, `&&`, `||`, `;`.
  - Bucles `for` y `while`, y `if … then … else … fi`.
  - Permisos reales de dueño, grupo y otros: `Permission denied` aparece donde bash lo daría.
  - Scripts ejecutables con `./archivo.sh`, que necesitan `chmod +x`.
  - No simulado: `$(…)`, `break`, `continue`, procesos en segundo plano `&` y redirección de otros descriptores.
- **Lecciones paso a paso** (23): 11 de Linux, 6 de CMD y 6 de PowerShell. Cada paso con comando trae un botón **Usar en la consola**.
- **15 ejercicios de Linux y 13 de CMD/PowerShell,** que se marcan solos cuando el disco queda como piden.
- **Comandos:** referencia de los 54 comandos de Linux, 33 de CMD y 34 de PowerShell que el simulador entiende. Cada uno trae resumen, sintaxis, opciones, ejemplos que puedes pulsar y un consejo de uso.

## Cómo aprender con él

1. Empieza por las **lecciones de nivel Básico** de la consola que quieras.
2. Haz los **ejercicios** en orden: cada uno usa lo que creaste en el anterior.
3. Usa **Comandos** como referencia: lee la sintaxis, pulsa un ejemplo y cambia un argumento para ver qué pasa.
4. Si algo falla, lee el mensaje de error: casi siempre dice qué archivo o qué palabra falta.
- El disco se guarda en tu navegador. **Reiniciar discos** lo deja como al principio.

## Pruebas

```bash
node test.js               # motor de CMD y PowerShell
node test-linux.js         # motor de Linux
node test-lecciones.js     # cada comando de cada lección funciona en su consola
node test-comandos.js      # cada ejemplo de la referencia se ejecuta en su consola
```

## Archivos

| Archivo | Contenido |
|---|---|
| `index.html` | Interfaz, ejercicios y lecciones |
| `engine.js` | Motor de CMD y PowerShell |
| `linux.js` | Motor de Linux (bash simplificado) |
| `lecciones.js` | Texto y comandos de las lecciones |
| `comandos.js` | Referencia de comandos: ejemplos y consejos |
| `img/` | Iconos de los créditos |
| `test*.js` | Pruebas de cada motor y de las lecciones |
