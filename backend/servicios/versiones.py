"""Historial de versiones del proyecto de Trabajo (como el «Historial local» de un editor profesional, pero en el servidor).

Antes de sobrescribir proyecto.json se guarda una copia comprimida del anterior si la última copia tiene más de
10 minutos. También se pueden guardar «puntos» a mano con nombre. Se conservan:
  · todas las de las últimas 24 horas (como mucho una cada 10 minutos),
  · una por día durante 30 días,
  · los puntos guardados a mano (hasta 30).
Están en almacen_archivos/<usuario>/_versiones/ (no borres esa carpeta).
"""
import gzip
import json
import re
import time
from pathlib import Path

CADA = 10 * 60
MAX_MANUALES = 30
NOMBRE = re.compile(r"^(\d{13})-(auto|manual|restaurar)(?:-([\w\-]{0,60}))?\.json\.gz$")


def carpeta(ruta_proyecto):
    return Path(ruta_proyecto).parent / "_versiones"


def _lista(d):
    if not d.exists():
        return []
    salida = []
    for f in d.iterdir():
        m = NOMBRE.match(f.name)
        if m:
            salida.append((int(m.group(1)), m.group(2), (m.group(3) or "").replace("-", " "), f))
    return sorted(salida, reverse=True)


def guardar(ruta_proyecto, motivo="auto", nombre="", forzar=False):
    """Copia el proyecto ACTUAL (el que está en disco) al historial. Devuelve el id o None."""
    ruta = Path(ruta_proyecto)
    if not ruta.exists():
        return None
    d = carpeta(ruta)
    ahora = int(time.time() * 1000)
    if not forzar:
        previas = [x for x in _lista(d) if x[1] == "auto"]
        if previas and ahora - previas[0][0] < CADA * 1000:
            return None
    d.mkdir(parents=True, exist_ok=True)
    limpio = re.sub(r"[^\w\-]+", "-", nombre.strip())[:60].strip("-")
    destino = d / f"{ahora}-{motivo}{'-' + limpio if limpio else ''}.json.gz"
    with open(ruta, "rb") as f, gzip.open(destino, "wb", compresslevel=6) as g:
        g.write(f.read())
    podar(d)
    return destino.name.split(".")[0]


def podar(d):
    lista = _lista(Path(d))
    ahora = time.time() * 1000
    quedan, dias = set(), set()
    manuales = [x for x in lista if x[1] in ("manual", "restaurar")][:MAX_MANUALES]
    quedan.update(x[3] for x in manuales)
    for t, motivo, _n, f in lista:
        if motivo != "auto":
            continue
        edad = ahora - t
        if edad <= 24 * 3600 * 1000:
            quedan.add(f)
        elif edad <= 30 * 24 * 3600 * 1000:
            dia = time.strftime("%Y-%m-%d", time.localtime(t / 1000))
            if dia not in dias:
                dias.add(dia)
                quedan.add(f)
    for _t, _m, _n, f in lista:
        if f not in quedan:
            try:
                f.unlink()
            except OSError:
                pass


def listar(ruta_proyecto):
    salida = []
    for t, motivo, nombre, f in _lista(carpeta(ruta_proyecto)):
        salida.append({"id": f.name.split(".")[0], "fecha": t, "motivo": motivo, "nombre": nombre, "bytes": f.stat().st_size})
    return salida


def leer(ruta_proyecto, ident):
    if not re.fullmatch(r"\d{13}-(auto|manual|restaurar)(-[\w\-]{0,60})?", str(ident)):
        return None
    f = carpeta(ruta_proyecto) / f"{ident}.json.gz"
    if not f.exists():
        return None
    with gzip.open(f, "rb") as g:
        return json.loads(g.read().decode("utf-8"))

