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
- **Chuleta** con equivalencias entre CMD, PowerShell y Linux.
- El disco se guarda en tu navegador. **Reiniciar discos** lo deja como al principio.

## Pruebas

```bash
node test.js               # motor de CMD y PowerShell
node test-linux.js         # motor de Linux
node test-lecciones.js     # cada comando de cada lección funciona en su consola
```

## Archivos

| Archivo | Contenido |
|---|---|
| `index.html` | Interfaz, ejercicios, lecciones y chuleta |
| `engine.js` | Motor de CMD y PowerShell |
| `linux.js` | Motor de Linux (bash simplificado) |
| `lecciones.js` | Texto y comandos de las lecciones |
| `test*.js` | Pruebas de cada motor y de las lecciones |
