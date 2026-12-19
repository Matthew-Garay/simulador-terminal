# Guía de Servidor web01 (Linux)

Generada desde el simulador (4 lecciones). No la edites a mano: cambia lecciones.js y ejecuta `node scripts/exportar-lecciones.js`.

## El servidor y sus servicios

*Básico* · Servidor web01 (Linux)

**Objetivo:** Saber en qué servidor estás y comprobar si un servicio funciona.

### Paso 1

Estás en `web01`, el servidor del laboratorio. Su prompt muestra el equipo (`alumno@web01`). Este servidor es un simulador: lo que cambies aquí no afecta a tu PC.

### Paso 2

Pregunta el nombre del equipo.

```
hostname
```

Salida esperada:

```
web01
```

### Paso 3

`systemctl` consulta a systemd por los servicios. `status` muestra el estado sin cambiarlo, así que no necesita sudo.

```
systemctl status sshd
```

Salida esperada:

```
...
```

### Paso 4

`is-active` responde en una sola palabra: `active` si el servicio funciona, `failed` si ha fallado.

```
systemctl is-active sshd
```

Salida esperada:

```
active
```

### Paso 5

nginx está caído. Comprueba su estado.

```
systemctl is-active nginx
```

Salida esperada:

```
failed
```

### Paso 6

Arrancar, parar o reiniciar un servicio cambia el sistema, así que pide permisos de administrador: pon `sudo` delante.

```
systemctl restart nginx
```

Este comando da error a propósito, para que lo reconozcas.

### Errores frecuentes

- `Interactive authentication required`: Cambiar un servicio sin sudo. Añade sudo delante del comando.

### Para repasar

- systemctl status SERVICIO muestra el estado y no cambia nada.
- systemctl is-active SERVICIO responde active o failed.
- start, stop, restart y reload necesitan sudo.

---

## Leer los registros

*Básico* · Servidor web01 (Linux)

**Objetivo:** Encontrar por qué falla un servicio mirando sus registros.

### Paso 1

Los registros de un servicio se leen con `journalctl -u`, que filtra por unidad. `-n 5` muestra solo las últimas 5 líneas. Los registros del sistema son de root, así que pide sudo.

```
sudo journalctl -u nginx -n 5
```

Salida esperada:

```
...
```

### Paso 2

`-p err` muestra solo los errores. Aquí aparece la causa del fallo de nginx.

```
sudo journalctl -u nginx -p err
```

Salida esperada:

```
...
```

### Paso 3

Otros registros son archivos de texto. `tail -n 3` muestra sus últimas líneas.

```
sudo tail -n 3 /var/log/nginx/error.log
```

Salida esperada:

```
...
```

### Paso 4

`/var/log/auth.log` guarda los accesos y solo lo puede leer root. Sin sudo no se abre.

```
tail -n 3 /var/log/auth.log
```

Este comando da error a propósito, para que lo reconozcas.

### Paso 5

Con sudo, cuenta cuántas veces aparece la palabra Failed.

```
sudo grep -c Failed /var/log/auth.log
```

Salida esperada:

```
...
```

### Errores frecuentes

- `Permission denied`: Leer un registro de root sin sudo.

### Para repasar

- journalctl -u UNIDAD muestra los registros de un servicio.
- tail -n N muestra las últimas líneas de un archivo.
- grep -c cuenta las líneas que coinciden.

---

## Puertos en escucha con ss

*Intermedio* · Servidor web01 (Linux)

**Objetivo:** Ver qué servicios escuchan conexiones y en qué puerto.

### Paso 1

`ss -tulnp` lista los puertos en escucha: `-t` TCP, `-u` UDP, `-l` solo los que escuchan, `-n` números en lugar de nombres y `-p` el proceso que los usa.

```
ss -tulnp
```

Salida esperada:

```
...
```

### Paso 2

Un puerto en `LISTEN` espera conexiones. Aquí solo escucha el 22 de sshd: nginx está caído, así que su puerto 80 no aparece.

```
ss -tln
```

Salida esperada:

```
...
```

### Paso 3

Filtra la salida con grep para ver solo el puerto 22.

```
ss -tln | grep ':22 '
```

Salida esperada:

```
...
```

### Errores frecuentes

- `LISTEN`: El servicio está activo y acepta conexiones en ese puerto.

### Para repasar

- ss -tulnp: puertos TCP y UDP en escucha, con el proceso que los usa.
- Un servicio caído no aparece en ss.
- grep filtra la salida de ss.

---

## Reconocer la red con nmap

*Avanzado* · Servidor web01 (Linux)

**Objetivo:** Descubrir los equipos de una red y sus puertos abiertos, solo en redes en las que tienes permiso.

### Paso 1

`nmap` explora equipos y puertos. Es una herramienta de auditoría: úsala solo donde tienes permiso. El laboratorio es la red 192.168.56.0/24.

### Paso 2

`-sn` descubre qué equipos responden, sin mirar sus puertos.

```
nmap -sn 192.168.56.0/24
```

Salida esperada:

```
...
```

### Paso 3

Sin opciones, nmap mira los puertos más habituales de un equipo.

```
nmap 192.168.56.20
```

Salida esperada:

```
...
```

### Paso 4

`-p` elige los puertos. `-p 3306` mira solo el de MySQL.

```
nmap -p 3306 192.168.56.20
```

Salida esperada:

```
...
```

### Paso 5

Un puerto debe ser un número. Prueba con un texto para ver el error.

```
nmap -p abc 192.168.56.20
```

Este comando da error a propósito, para que lo reconozcas.

### Errores frecuentes

- `invalid port specification`: El valor de -p debe ser un número o una lista de números.

### Para repasar

- nmap -sn RED descubre equipos.
- nmap IP muestra los puertos abiertos de un equipo.
- Explora solo redes en las que tienes permiso.
