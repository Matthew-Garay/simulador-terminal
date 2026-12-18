// Procesos simulados de cada sistema. Los usan tasklist, Get-Process, Stop-Process, ps y kill.
(function (root) {
'use strict';

// Procesos de Windows: [nombre, PID]. Los nombres de sistema no se pueden detener.
const WINDOWS = [['Idle', 0], ['System', 4], ['svchost', 1088], ['dwm', 1204], ['svchost', 1236], ['svchost', 1580], ['csrss', 652], ['winlogon', 740], ['lsass', 812], ['explorer', 4812], ['SearchHost', 6620], ['RuntimeBroker', 6044], ['notepad', 7720], ['cmd', 8840], ['conhost', 8852], ['powershell', 9056]];
const PROTEGIDOS_WIN = ['Idle', 'System', 'csrss', 'winlogon', 'lsass', 'svchost', 'dwm'];

// Procesos base de Linux. Recibe el usuario y el PID de la terminal abierta.
function linuxBase(user, shellPid) {
  return [
    { pid: 1, ppid: 0, user: 'root', cpu: 0.0, mem: 0.1, tty: '?', stat: 'Ss', cmd: '/sbin/init' },
    { pid: 644, ppid: 1, user: 'root', cpu: 0.0, mem: 0.2, tty: '?', stat: 'Ss', cmd: '/usr/sbin/cron -f' },
    { pid: 812, ppid: 1, user: 'root', cpu: 0.0, mem: 0.1, tty: '?', stat: 'Ss', cmd: 'sshd: /usr/sbin/sshd -D' },
    { pid: 1024, ppid: 1, user: 'root', cpu: 0.1, mem: 0.4, tty: '?', stat: 'Ssl', cmd: '/usr/lib/systemd/systemd-journald' },
    { pid: 1190, ppid: 1, user: user, cpu: 0.0, mem: 0.3, tty: '?', stat: 'Ss', cmd: '/usr/lib/systemd/systemd --user' },
    { pid: shellPid, ppid: 1190, user: user, cpu: 0.0, mem: 0.2, tty: 'pts/0', stat: 'Ss', cmd: '-bash' },
  ];
}

// Filas de Windows a partir de una lista [nombre, PID] (el estado puede tener una lista propia).
function filasWindows(lista) {
  return (lista || WINDOWS).map(([nombre, id]) => ({ nombre, id }));
}

const api = { WINDOWS, PROTEGIDOS_WIN, linuxBase, filasWindows };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Procesos = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
