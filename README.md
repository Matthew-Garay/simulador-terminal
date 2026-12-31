<div align="center">

<img src="favicon.svg" alt="Logo de Simulador de terminal" width="88">

# Simulador de terminal

**Practica CMD, PowerShell y Linux con lecciones, ejercicios y averías reales de soporte, sin tocar tu equipo.**

CMD, PowerShell y bash &nbsp;·&nbsp; JavaScript &nbsp;·&nbsp; 45 retos

</div>

<br>

## Cómo usarlo

**En línea (recomendado):** entra en **[matthew-garay.github.io/simulador-terminal](https://matthew-garay.github.io/simulador-terminal/)**. No hay que instalar nada.

**En tu equipo:**

```bash
git clone https://github.com/Matthew-Garay/simulador-terminal.git
cd simulador-terminal
```

```bash
python -m http.server 8000
```

Después abre <http://localhost:8000>.

## Requisitos

<table>
  <tr>
    <td align="center" valign="top" width="56"><img src="assets/requirements/navegador.svg" alt="" width="40" height="40"></td>
    <td valign="top"><b>Navegador actual</b><br><sub>En computadora o en móvil. El disco virtual se guarda en él.</sub></td>
  </tr>
  <tr>
    <td align="center" valign="top" width="56"><img src="assets/requirements/nodejs.svg" alt="" width="40" height="40"></td>
    <td valign="top"><b>Node.js (opcional)</b><br><sub>Solo para las pruebas y para generar los catálogos.</sub></td>
  </tr>
</table>

## Qué incluye

- **Cuatro consolas:** Símbolo del sistema, PowerShell, Linux (bash) y **Servidor web01** (laboratorio de red 192.168.56.0/24).
- **Linux (bash simplificado):** `pwd`, `ls` (`-l -a -h -1`), `cd`, `cat`, `head`, `tail`, `wc`, `mkdir -p`, `touch`, `cp -r`, `mv`, `rm -r`, `rmdir`, `grep` (`-i -n -v -c -r -l`), `find` (`-name`, `-type`, `-size`, `-perm`, `-user`), `sort`, `uniq`, `cut`, `tr`, `sed s///` (con `-i`), `awk {print}`, `tee`, `chmod` (octal y simbólico), `file`, `du`, `df`, `free`, `ps`, `kill`, `uname`, `id`, `date`, `env`, `export`, `history`, `man`, `seq`, `sudo`, `test` / `[ ]`, `tree`, `ping`, `ip`, `traceroute`, `nslookup`, `netstat` y `bash script.sh`.
  - Tuberías `|`, redirecciones `>`, `>>`, `<`, `2>`, `2> /dev/null`, comodines `*` y `?`, variables `$VAR`, `$?`, aritmética `$((…))`, `&&`, `||`, `;`.
  - Bucles `for` y `while`, y `if … then … else … fi`.
  - Permisos reales de dueño, grupo y otros: `Permission denied` aparece donde bash lo daría.
  - Scripts ejecutables con `./archivo.sh`, que necesitan `chmod +x`.
  - No simulado: `$(…)`, `break`, `continue`, procesos en segundo plano `&` y redirección de otros descriptores.
- **Servidor web01:** `systemctl` (status, start, stop, restart, enable, disable, is-active; con `sudo` para cambiar estados), `journalctl` (`-u`, `-n`, `-p err`), `ss -tulnp`, `nmap` (`-p`, `-sn`, `-pN`) sobre la red del laboratorio y registros reales de `/var/log/auth.log`, `/var/log/nginx/error.log` y la configuración de nginx y sshd.
- **Expresiones de PowerShell:** comparaciones sueltas (`5 -gt 3` da `True`), unir con `+` (`"Hola " + $nombre`), listas (`$a = 1,2,3`, `$a[0]`, `$a.Count`, `@(...)`) y `$?`. En CMD, `dir /s` y error con modificadores que no existen, como el real.
- **Redes en CMD y PowerShell:** `ping` (con `-t` y Ctrl+C), `tracert`, `nslookup`, `netstat`, `attrib`, `ipconfig`, `Test-Connection`, `Resolve-DnsName` y `Stop-Process` (con procesos protegidos).
- **Lecciones paso a paso** (27): 11 de Linux, 6 de CMD, 6 de PowerShell y 4 del servidor. Cada paso con comando trae un botón **Escribir en la consola**.
- **32 ejercicios** (15 de Linux, 13 de CMD/PowerShell y 4 del servidor), que se marcan solos cuando el disco queda como piden. Van por niveles (**Básico**, **Intermedio** y **Avanzado**) y cada uno trae **tres pistas** antes de la solución: la solución se desbloquea al ver la tercera pista o al completar el ejercicio. Con los 13 escenarios, la cabecera cuenta **45 retos**.
- **Escenarios** (13): retos con una preparación del disco, pistas en tres niveles y una validación por estado (archivos, contenido, permisos, servicios, cuentas o red). Cuatro son de **soporte técnico en Windows**: nadie puede imprimir (servicio Spooler detenido), las páginas no cargan (caché DNS dañada), el disco C: casi lleno y una cuenta de usuario desactivada. Cuatro son incidentes del servidor: un disco lleno, un intento de fuerza bruta en `auth.log`, nginx caído y un reconocimiento de red con nmap. Puedes **importar más escenarios** desde un archivo JSON con el botón Importar retos (`formato` `simterm-retos`, o una lista, o un solo reto); se guardan en tu navegador y se pueden quitar.
- **Comandos:** referencia de 65 comandos de Linux, 4 de servidor, 48 de CMD y 53 de PowerShell. Cada uno trae resumen, sintaxis, opciones, ejemplos que puedes pulsar y un consejo de uso.
- **Equivalencias:** 28 filas que comparan CMD, PowerShell y Linux por navegación, texto, sistema, red y archivos (`datos/equivalencias.json`).
- **¿Quisiste decir…?** Si escribes un comando de otra consola (`ls` en CMD, `dir` en Linux, `grep` en PowerShell) o lo escribes mal (`ipconfg`), el error viene con el comando correcto.
- **Explícame:** el botón de la barra de estado explica cada parte del comando escrito (o del último) sin ejecutarlo: el comando, sus opciones, los comodines, las tuberías y las redirecciones.
- **Soporte en Windows:** servicios que se inician y detienen de verdad (`net start`, `net stop`, `sc`, `Start-Service`, `Stop-Service`, `Restart-Service`), cuentas locales (`net user`, `Get-LocalUser`, `Enable-LocalUser`) y caché DNS (`ipconfig /flushdns`, `Clear-DnsClientCache`).
- **Modo sin ayuda:** oculta la sintaxis y, en los retos, las pistas y la solución.
- **Tema claro u oscuro,** panel de sintaxis plegable y un acento de color por consola.
- **En el móvil,** una barra de teclas con Tab, ↑, ↓, Ctrl+C, Limpiar, ⏎ y los símbolos difíciles de teclear (`\ / | $ - " % ~ { }`).

## Cómo aprender con él

1. Empieza por las **lecciones de nivel Básico** de la consola que quieras.
2. Haz los **ejercicios** en orden: cada uno usa lo que creaste en el anterior.
3. Prueba los **escenarios**: prepara el reto, lee el objetivo y usa las pistas solo si las necesitas. Activa **Sin ayuda** para practicar sin apoyo.
4. Usa **Comandos** como referencia: lee la sintaxis, pulsa un ejemplo y cambia un argumento para ver qué pasa.
5. Si algo falla, lee el mensaje de error: casi siempre dice qué archivo o qué palabra falta, y si el comando es de otra consola te dice cuál usar. Si no entiendes un comando, pulsa **Explícame**.

- El disco se guarda en tu navegador. **Reiniciar discos** lo deja como al principio (pulsa dos veces para confirmar).
- **Exportar** y **Importar** guardan y cargan el disco completo (los cuatro entornos) en un archivo JSON.

## Generar los catálogos

Los archivos `commands.json` y `challenges.json` se generan desde el código, los datos y los escenarios:

```bash
node scripts/generar-catalogo.js              # escribe commands.json y challenges.json
node scripts/generar-catalogo.js --verificar  # falla si están desactualizados
```

Los escenarios viven en `scenarios/` y se listan en `scenarios/indice.json`.

## Pruebas

```bash
node test.js                # motor de CMD y PowerShell
node test-linux.js          # motor de Linux
node test-red.js            # red: ping, traceroute, nslookup, netstat, atributos y PowerShell de red
node test-laboratorio.js    # servidor: nginx, systemctl, journalctl, ss, nmap, find y servicios de los escenarios
node test-escenarios.js     # los escenarios son válidos, se pueden preparar y se resuelven con el motor
node test-parser.js         # analizador compartido: separadores, comillas, códigos de salida
node test-vfs.js            # disco virtual: rutas, comodines, borrado, validación y exportación
node test-lecciones.js      # cada comando de cada lección funciona en su consola
node test-ayudas.js         # ¿quisiste decir? y explícame
node test-comandos.js       # cada ejemplo de la referencia se ejecuta en su consola
node test-catalogo.js       # commands.json y challenges.json coinciden con el código
node test-golden.js         # la salida de los motores no cambia sin querer (compara con golden.json)
node test-herramientas.js    # SHA-256 (contra crypto de Node), diff, fc, tar, curl y los comandos nuevos de CMD y PowerShell
```

## Estructura del proyecto

| Archivo | Contenido |
|---|---|
| `index.html` | Interfaz: consolas, referencia, lecciones, retos y escenarios |
| `core/vfs.js` | Disco virtual: rutas, comodines, validación, exportación e importación |
| `core/herramientas.js` | SHA-256, comparación de textos (formatos de diff y fc) y archivos comprimidos simulados |
| `core/parser.js` | Separación de comandos (`\|`, `;`, `&&`, `\|\|`) respetando comillas |
| `core/runtime.js` | Trabajos en segundo plano (`ping -t`) y cancelación con Ctrl+C |
| `core/escenarios.js` | Motor de escenarios: preparación, pruebas y progreso |
| `engine.js` | Motor de CMD y PowerShell |
| `linux.js` | Motor de Linux y del servidor web01 |
| `sim/topology.js` | Red simulada: equipos, DNS y rutas |
| `sim/procesos.js` | Procesos simulados de Windows y Linux |
| `sim/laboratorio.js` | Red del laboratorio 192.168.56.0/24 y escaneo de puertos |
| `lecciones.js` | Texto y comandos de las lecciones |
| `comandos.js` | Referencia de comandos: ejemplos y consejos |
| `commands.json`, `challenges.json` | Catálogos generados (ver arriba) |
| `datos/equivalencias.json` | Tabla de equivalencias entre CMD, PowerShell y Linux |
| `scenarios/` | Escenarios en JSON y su índice |
| `scripts/generar-catalogo.js` | Generador de `commands.json` y `challenges.json` |
| `golden.json` | Salida de referencia de los motores (para `test-golden.js`) |
| `img/` | Iconos de los créditos |
| `test*.js` | Pruebas de cada parte |

## Preguntas frecuentes

<details>
<summary><b>¿Puedo dañar mi PC?</b></summary>

No. Los comandos actúan sobre un disco virtual dentro del navegador.

</details>

<details>
<summary><b>¿Cómo empiezo de cero?</b></summary>

Pulsa <b>Reiniciar discos</b> dos veces.

</details>

<details>
<summary><b>¿Puedo pasar mi avance a otro equipo?</b></summary>

Sí, con <b>Exportar</b> e <b>Importar</b>.

</details>

## Contacto

<div align="center">

<a href="https://matthew-garay.github.io/simulador-terminal/" title="Página del proyecto"><img src="assets/contact/web.svg" alt="Página del proyecto" width="52" height="52"></a>&nbsp;&nbsp;&nbsp;&nbsp;<a href="https://github.com/Matthew-Garay" title="GitHub"><img src="assets/contact/github.svg" alt="GitHub" width="52" height="52"></a>&nbsp;&nbsp;&nbsp;&nbsp;<a href="https://www.linkedin.com/in/matthewgarayperez/" title="LinkedIn"><img src="assets/contact/linkedin.svg" alt="LinkedIn" width="52" height="52"></a>

</div>

<br>

---

<div align="center">

<sub><b>Simulador de terminal</b> &nbsp;·&nbsp; <a href="LICENSE">Licencia MIT</a></sub><br>
<sub>Windows y PowerShell son marcas de Microsoft.</sub>

</div>
