"""Programas que se ejecutan EN el servidor de forma interactiva (como en la terminal de VS Code).

El programa queda corriendo: la terminal de Trabajo va pidiendo lo que imprime y le manda cada línea que escribes
(input(), Scanner, scanf, cin, Console.ReadLine…). Límites para que nadie deje procesos colgados:
  · máximo 2 programas a la vez por persona y 8 en todo el servidor;
  · si la página deja de preguntar por la salida (cerraste la pestaña) se detiene a los 45 s;
  · 10 minutos como máximo en total (el tiempo de CPU ya lo limita el ejecutor);
  · la salida guardada se recorta a 1 MB (se conservan los últimos bytes).
"""
import os
import secrets
import shutil
import signal
import subprocess
import threading
import time

MAX_POR_PERSONA = 2
MAX_TOTAL = 8
SIN_PREGUNTAR = 45          # s sin que la página pida salida → se detiene
MAXIMO_TOTAL = 600          # s
MAX_BUFFER = 1_000_000

_sesiones = {}
_lock = threading.Condition()


class SinCupo(ValueError):
    pass


class _Sesion:
    def __init__(self, uid, proc, carpeta, limpiar=None):
        self.id = secrets.token_urlsafe(12)
        self.uid = uid
        self.proc = proc
        self.carpeta = carpeta
        self.limpiar = limpiar
        self.buffer = bytearray()
        self.inicio_buffer = 0          # posición absoluta del primer byte guardado
        self.fin = False
        self.codigo = None
        self.creada = time.monotonic()
        self.visto = time.monotonic()


def _total(uid=None):
    return sum(1 for s in _sesiones.values() if not s.fin and (uid is None or s.uid == uid))


def _leer(s):
    fd = s.proc.stdout.fileno()
    while True:
        try:
            trozo = os.read(fd, 65536)
        except OSError:
            trozo = b""
        if not trozo:
            break
        with _lock:
            s.buffer += trozo
            if len(s.buffer) > MAX_BUFFER:
                cortar = len(s.buffer) - MAX_BUFFER
                del s.buffer[:cortar]
                s.inicio_buffer += cortar
            _lock.notify_all()
    codigo = s.proc.wait()
    with _lock:
        s.fin = True
        s.codigo = codigo
        _lock.notify_all()
    _cerrar(s)


def _cerrar(s):
    try:
        if s.proc.stdin:
            s.proc.stdin.close()
    except OSError:
        pass
    if s.limpiar:
        try:
            s.limpiar()
        except Exception:
            pass
    if s.carpeta:
        shutil.rmtree(s.carpeta, ignore_errors=True)


def _matar(s):
    if s.proc.poll() is not None:
        return
    try:
        if os.name != "nt":
            os.killpg(s.proc.pid, signal.SIGKILL)
        else:
            subprocess.run(["taskkill", "/F", "/T", "/PID", str(s.proc.pid)], capture_output=True, timeout=10)
    except (OSError, subprocess.SubprocessError):
        pass
    try:
        s.proc.kill()
    except OSError:
        pass


def _vigilar():
    while True:
        time.sleep(5)
        ahora = time.monotonic()
        with _lock:
            for sid, s in list(_sesiones.items()):
                if not s.fin and (ahora - s.visto > SIN_PREGUNTAR or ahora - s.creada > MAXIMO_TOTAL):
                    _matar(s)
                if s.fin and ahora - s.visto > 120:
                    del _sesiones[sid]


threading.Thread(target=_vigilar, daemon=True, name="vigilar-ejecuciones").start()


def iniciar(uid, cmd, cwd, env, preexec=None, carpeta=None, limpiar=None):
    """Arranca el programa con entrada/salida por tubería. Devuelve el id de la sesión."""
    with _lock:
        if _total(uid) >= MAX_POR_PERSONA:
            raise SinCupo("Ya tienes 2 programas esperando datos. Termina o detén uno (Ctrl+C) antes de ejecutar otro.")
        if _total() >= MAX_TOTAL:
            raise SinCupo("El servidor está ejecutando muchos programas ahora mismo. Inténtalo en un momento.")
    extra = {}
    if os.name != "nt":
        extra["start_new_session"] = True     # así se puede detener el programa con todos sus hijos
    else:
        extra["creationflags"] = getattr(subprocess, "CREATE_NEW_PROCESS_GROUP", 0)
    proc = subprocess.Popen(cmd, cwd=cwd, env=env, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                            preexec_fn=preexec, bufsize=0, **extra)
    s = _Sesion(uid, proc, carpeta, limpiar)
    with _lock:
        _sesiones[s.id] = s
    threading.Thread(target=_leer, args=(s,), daemon=True, name=f"ejecucion-{s.id}").start()
    return s.id


def _mia(sid, uid):
    s = _sesiones.get(sid)
    if not s or s.uid != uid:
        raise KeyError("Ese programa ya no existe (terminó o se detuvo).")
    return s


def leer(sid, uid, desde=0, esperar=1.5):
    """Lo que imprimió el programa desde la posición `desde`. Espera hasta `esperar` s si todavía no hay nada nuevo."""
    limite = time.monotonic() + max(0.0, min(esperar, 5.0))
    with _lock:
        s = _mia(sid, uid)
        s.visto = time.monotonic()
        while True:
            fin_abs = s.inicio_buffer + len(s.buffer)
            if desde < fin_abs or s.fin:
                break
            resto = limite - time.monotonic()
            if resto <= 0:
                break
            _lock.wait(min(resto, 0.5))
        desde = max(desde, s.inicio_buffer)
        datos = bytes(s.buffer[desde - s.inicio_buffer:])
        fin_abs = s.inicio_buffer + len(s.buffer)
        return {"texto": datos.decode("utf-8", "replace"), "desde": fin_abs, "fin": s.fin and desde + len(datos) >= fin_abs,
                "codigo": s.codigo}


def escribir(sid, uid, texto):
    with _lock:
        s = _mia(sid, uid)
        s.visto = time.monotonic()
        if s.fin:
            return False
    datos = str(texto)[:20000].encode("utf-8")
    try:
        s.proc.stdin.write(datos)
        s.proc.stdin.flush()
        return True
    except (OSError, ValueError):
        return False


def cerrar_entrada(sid, uid):
    """Ctrl+D: fin de la entrada (el programa recibe EOF)."""
    with _lock:
        s = _mia(sid, uid)
    try:
        s.proc.stdin.close()
    except OSError:
        pass


def detener(sid, uid):
    with _lock:
        s = _mia(sid, uid)
    _matar(s)
