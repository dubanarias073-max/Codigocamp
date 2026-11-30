"""Cuarentena del escudo: lo que el antivirus detecta NO se borra; se guarda aparte hasta que el administrador decida.

  ALMACEN_ARCHIVOS/_cuarentena/<usuario>/<token>.bin   (los bytes, nunca accesibles para la persona)
  ALMACEN_ARCHIVOS/_cuarentena/<usuario>/<token>.json  ({"nombre", "origen": "editor"|"subida", "tipo", "sha256"})

Si el administrador pulsa «Ignorar» (no era peligroso), el archivo vuelve al proyecto de la persona y su huella queda
permitida para ella (el antivirus no lo vuelve a bloquear). Las cuarentenas que nadie revisa se borran a las 24 horas:
el aviso y su conversación siguen igual, solo deja de poder restaurarse (y lo dice con un mensaje claro).
"""
import hashlib
import json
import os
import secrets
import shutil
import time
from pathlib import Path

from flask import current_app

HORAS = 24


def _carpeta(uid):
    return Path(current_app.config["ALMACEN_ARCHIVOS"]) / "_cuarentena" / str(int(uid))


def permitido(uid, sha256):
    from models import ArchivoPermitido
    return bool(sha256) and ArchivoPermitido.query.filter_by(usuario_id=int(uid), sha256=sha256).first() is not None


def permitir(uid, sha256):
    from models import ArchivoPermitido, db
    if sha256 and not permitido(uid, sha256):
        db.session.add(ArchivoPermitido(usuario_id=int(uid), sha256=sha256))


def guardar(uid, datos=None, *, ruta_origen=None, nombre="", origen="subida", tipo=""):
    """Guarda en cuarentena bytes (`datos`) o un archivo temporal (`ruta_origen`, se MUEVE). Devuelve el token."""
    carpeta = _carpeta(uid)
    carpeta.mkdir(parents=True, exist_ok=True)
    token = secrets.token_hex(16)
    destino = carpeta / f"{token}.bin"
    if ruta_origen is not None:
        shutil.move(str(ruta_origen), destino)
    else:
        destino.write_bytes(datos if isinstance(datos, bytes) else str(datos or "").encode("utf-8"))
    h = hashlib.sha256()
    with open(destino, "rb") as f:
        for trozo in iter(lambda: f.read(1 << 20), b""):
            h.update(trozo)
    (carpeta / f"{token}.json").write_text(json.dumps({"nombre": str(nombre)[:300], "origen": origen, "tipo": str(tipo)[:100],
                                                        "sha256": h.hexdigest(), "creado": time.time()}), encoding="utf-8")
    _limpiar_viejas(carpeta)
    return token


def info(uid, token):
    try:
        meta = json.loads((_carpeta(uid) / f"{token}.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    meta["bytes"] = (_carpeta(uid) / f"{token}.bin").stat().st_size if (_carpeta(uid) / f"{token}.bin").exists() else 0
    return meta


def borrar(uid, token):
    for ext in (".bin", ".json"):
        try:
            (_carpeta(uid) / f"{token}{ext}").unlink()
        except OSError:
            pass


def ruta_bin(uid, token):
    return _carpeta(uid) / f"{token}.bin"


def existe(uid, token):
    return bool(token) and (_carpeta(uid) / f"{token}.bin").exists()


def limpiar_todas(app):
    """Borra las cuarentenas de más de 24 h de todas las cuentas (se llama cada hora)."""
    raiz = Path(app.config["ALMACEN_ARCHIVOS"]) / "_cuarentena"
    if raiz.exists():
        for carpeta in raiz.iterdir():
            if carpeta.is_dir():
                _limpiar_viejas(carpeta)


def _limpiar_viejas(carpeta):
    limite = time.time() - HORAS * 3600
    for f in carpeta.glob("*.bin"):
        try:
            if f.stat().st_mtime < limite:
                f.unlink()
                f.with_suffix(".json").unlink(missing_ok=True)
        except OSError:
            pass


def _nombre_libre(files, ruta):
    if ruta not in files:
        return ruta
    base, punto, ext = ruta.rpartition(".")
    if not punto or "/" in ext:
        base, ext = ruta, ""
    for n in range(1, 100):
        candidata = f"{base} (restaurado{'' if n == 1 else f' {n}'}){'.' + ext if ext else ''}"
        if candidata not in files:
            return candidata
    return f"{ruta}.restaurado-{secrets.token_hex(3)}"


def restaurar(usuario, token):
    """Devuelve el archivo al proyecto de la persona y lo deja permitido. Devuelve la ruta donde quedó."""
    from models import UserWorkspace, WorkspaceFile, db, utcnow
    from rutas.trabajo import _escribir_proyecto, dueno_de, leer_proyecto
    meta = info(usuario.id, token)
    origen_bin = _carpeta(usuario.id) / f"{token}.bin"
    if not meta or not origen_bin.exists():
        raise ValueError("Ese archivo ya no está en cuarentena: las cuarentenas se borran a las 24 horas (o ya se había restaurado). "
                         "Pídele a la persona que lo vuelva a subir; como lo marcaste como seguro, puedes escribirle por aquí.")
    ws = UserWorkspace.query.filter_by(usuario_id=usuario.id).first()
    if ws is None:
        ws = UserWorkspace(usuario_id=usuario.id)
        db.session.add(ws)
        db.session.flush()
    proyecto = leer_proyecto(ws) or {"files": {}, "folders": [], "git": {}}
    files, folders = proyecto.setdefault("files", {}), proyecto.setdefault("folders", [])
    nombre = (meta.get("nombre") or "archivo-restaurado").lstrip("/")
    if meta.get("origen") == "editor":
        ruta = _nombre_libre(files, nombre)
        files[ruta] = origen_bin.read_bytes().decode("utf-8", "replace")
    else:
        from rutas.archivos import _ruta
        sha, tamano = meta["sha256"], origen_bin.stat().st_size
        final = _ruta(usuario.id, sha)
        final.parent.mkdir(parents=True, exist_ok=True)
        if not final.exists():
            shutil.copyfile(origen_bin, final)
        if WorkspaceFile.query.filter_by(usuario_id=usuario.id, hash=sha).first() is None:
            db.session.add(WorkspaceFile(usuario_id=usuario.id, hash=sha, tipo=(meta.get("tipo") or "application/octet-stream")[:100], tamano=tamano))
        ruta = _nombre_libre(files, f"restaurados/{os.path.basename(nombre) or 'archivo'}")
        tipo = meta.get("tipo") or "application/octet-stream"
        if "/" not in tipo:
            tipo = "application/octet-stream"
        files[ruta] = f"ccbin:v1:{sha}:{tipo}:{tamano}"
    carpeta = ruta.rpartition("/")[0]
    while carpeta:
        if carpeta not in folders:
            folders.append(carpeta)
        carpeta = carpeta.rpartition("/")[0]
    _escribir_proyecto(usuario.id, {**proyecto, "_dueno": dueno_de(usuario)})
    ws.actualizado_en = utcnow()
    permitir(usuario.id, meta.get("sha256"))
    # Era un falso positivo: si el antivirus había aprendido su huella, la olvida (si no, bloquearía a todos los demás)
    from servicios.heuristicas import olvidar
    olvidar(meta.get("sha256"))
    borrar(usuario.id, token)
    return ruta


_limpieza = False


def iniciar_limpieza(app):
    """Cada hora borra las cuarentenas vencidas (más de 24 h sin revisar). Nunca en las pruebas."""
    global _limpieza
    if _limpieza or app.testing:
        return
    _limpieza = True
    import threading

    def bucle():
        while True:
            try:
                limpiar_todas(app)
            except Exception as e:  # noqa: BLE001
                app.logger.debug("No se pudieron limpiar las cuarentenas: %s", e)
            time.sleep(3600)

    threading.Thread(target=bucle, daemon=True, name="limpiar-cuarentenas").start()
