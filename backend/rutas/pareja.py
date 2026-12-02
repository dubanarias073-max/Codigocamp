"""Programar en pareja (o en grupo, hasta 6) en tiempo real, como Live Share de un editor profesional.

El servidor no entiende el código: solo REENVÍA los cambios (actualizaciones de Yjs, un CRDT que mezcla solo las
ediciones de todos sin conflictos), dónde está el cursor de cada uno y el chat. Los navegadores se enteran con
«long polling» (cada pedido espera hasta 20 s a que haya algo nuevo), que funciona con `flask run` sin nada extra.
Las salas viven en memoria: si el servidor se reinicia, se cierran (los archivos se guardan en Trabajo de cada uno).
"""
import base64
import secrets
import threading
import time

from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from utilidades import api_error, json_body, too_many

bp = Blueprint("pareja", __name__)

MAX_SALAS_POR_PERSONA, MAX_PERSONAS, MAX_SALAS = 3, 6, 200
MAX_UPDATE, MAX_LOG, ESPERA, INACTIVA = 2 * 1024 * 1024, 400, 20, 6 * 3600
COLORES = ["#1cb0f6", "#ff9600", "#ce82ff", "#58cc02", "#ff4b4b", "#facc15"]

_salas = {}
_lock = threading.Lock()


class Sala:
    def __init__(self, codigo, dueno, nombre, titulo):
        self.codigo, self.dueno, self.titulo = codigo, dueno, titulo
        self.log = []                 # [(n, b64)]
        self.base = 0                 # número del primer cambio en el log (los anteriores están en `estado`)
        self.estado = None            # b64 del documento completo (al compactar)
        self.n = 0
        self.awareness = {}           # uid -> (b64, momento)
        self.chat = []                # [(n, uid, nombre, texto, momento)]
        self.chat_n = 0
        self.personas = {dueno: {"nombre": nombre, "color": COLORES[0], "visto": time.time()}}
        self.cerrada = False
        self.ultimo = time.time()
        self.cond = threading.Condition()

    def tocar(self):
        self.ultimo = time.time()
        with self.cond:
            self.cond.notify_all()


def _limpiar():
    ahora = time.time()
    for c in [c for c, s in _salas.items() if s.cerrada or ahora - s.ultimo > INACTIVA]:
        s = _salas.pop(c)
        s.cerrada = True
        s.tocar()


def _sala(codigo):
    s = _salas.get(str(codigo))
    return s if s and not s.cerrada else None


def _b64_ok(x, maximo=MAX_UPDATE):
    if not isinstance(x, str) or len(x) > maximo * 4 // 3 + 8:
        return False
    try:
        base64.b64decode(x, validate=True)
        return True
    except ValueError:
        return False


def _info(s, uid):
    activos = {u: p for u, p in s.personas.items() if time.time() - p["visto"] < 45}
    return {"codigo": s.codigo, "titulo": s.titulo, "dueno": s.dueno, "soy_dueno": uid == s.dueno,
            "personas": [{"id": u, "nombre": p["nombre"], "color": p["color"], "dueno": u == s.dueno} for u, p in activos.items()],
            "color": s.personas.get(uid, {}).get("color", COLORES[0])}


@bp.post("/api/pareja/")
@login_required
def crear():
    data = json_body()
    if isinstance(data, tuple):
        return data
    inicial = data.get("estado")
    if inicial is not None and not _b64_ok(inicial):
        return api_error("Los archivos iniciales no son válidos o son demasiado grandes (máximo 2 MB).")
    if too_many(f"pareja:{current_user.id}", 10, 3600):
        return api_error("Creaste muchas salas seguidas. Espera un poco.", 429)
    with _lock:
        _limpiar()
        if sum(1 for s in _salas.values() if s.dueno == current_user.id) >= MAX_SALAS_POR_PERSONA:
            return api_error(f"Ya tienes {MAX_SALAS_POR_PERSONA} salas abiertas. Cierra alguna primero.")
        if len(_salas) >= MAX_SALAS:
            return api_error("Hay demasiadas salas abiertas en el servidor. Inténtalo más tarde.", 503)
        codigo = secrets.token_urlsafe(8)
        s = Sala(codigo, current_user.id, current_user.nombre.split(" ")[0], " ".join(str(data.get("titulo") or "Sesión en pareja").split())[:60])
        if inicial:
            s.estado, s.base, s.n = inicial, 1, 1
        _salas[codigo] = s
    return jsonify(sala=_info(s, current_user.id), enlace=f"/pages/trabajo.html?sala={codigo}"), 201


@bp.get("/api/pareja/<codigo>")
@login_required
def ver(codigo):
    s = _sala(codigo)
    if not s:
        return api_error("Esta sala ya se cerró o el enlace no es válido.", 404)
    with _lock:
        if current_user.id not in s.personas:
            activos = sum(1 for p in s.personas.values() if time.time() - p["visto"] < 45)
            if activos >= MAX_PERSONAS:
                return api_error(f"La sala está llena (máximo {MAX_PERSONAS} personas).", 403)
            usados = {p["color"] for p in s.personas.values()}
            s.personas[current_user.id] = {"nombre": current_user.nombre.split(" ")[0], "color": next((c for c in COLORES if c not in usados), COLORES[len(s.personas) % 6]), "visto": time.time()}
            s.chat_n += 1
            s.chat.append((s.chat_n, 0, "CódigoCamp", f"{current_user.nombre.split(' ')[0]} entró a la sala 👋", time.time()))
    s.tocar()
    return jsonify(sala=_info(s, current_user.id))


@bp.get("/api/pareja/<codigo>/recibir")
@login_required
def recibir(codigo):
    """Long polling: devuelve lo nuevo desde `desde` (cambios), `chat` (mensajes) o espera hasta 20 s."""
    s = _sala(codigo)
    if not s or current_user.id not in s.personas:
        return api_error("Esta sala ya se cerró.", 410)
    try:
        desde, chat_desde = int(request.args.get("desde", 0)), int(request.args.get("chat", 0))
    except ValueError:
        return api_error("Parámetros no válidos.")
    s.personas[current_user.id]["visto"] = time.time()
    fin = time.time() + min(ESPERA, max(0, float(request.args.get("esperar", ESPERA))))
    firma_aw = request.args.get("aw", "")
    with s.cond:
        while True:
            nuevo = s.n > desde or s.chat_n > chat_desde or s.cerrada
            aw = {str(u): b for u, (b, t) in s.awareness.items() if u != current_user.id and time.time() - t < 60}
            firma = str(hash(tuple(sorted(aw.items()))))
            if nuevo or firma != firma_aw or time.time() >= fin:
                break
            s.cond.wait(timeout=max(0.1, fin - time.time()))
    if s.cerrada:
        return jsonify(cerrada=True)
    salida = {"hasta": s.n, "chat_hasta": s.chat_n, "aw": aw, "aw_firma": firma, "sala": _info(s, current_user.id)}
    if desde < s.base:          # se compactó: se manda el documento completo y lo que vino después
        salida["estado"] = s.estado
        salida["updates"] = [b for n, b in s.log]
    else:
        salida["updates"] = [b for n, b in s.log if n > desde]
    salida["chat"] = [{"n": n, "id": u, "nombre": nom, "texto": t, "t": int(m * 1000)} for n, u, nom, t, m in s.chat if n > chat_desde][-100:]
    return jsonify(salida)


@bp.post("/api/pareja/<codigo>/enviar")
@login_required
def enviar(codigo):
    s = _sala(codigo)
    if not s or current_user.id not in s.personas:
        return api_error("Esta sala ya se cerró.", 410)
    data = json_body()
    if isinstance(data, tuple):
        return data
    if too_many(f"pareja-env:{current_user.id}", 1200, 60):
        return api_error("Demasiados cambios por minuto.", 429)
    update, aw, texto = data.get("update"), data.get("awareness"), str(data.get("mensaje") or "").strip()
    with s.cond:
        if update is not None:
            if not _b64_ok(update):
                return api_error("Cambio no válido.")
            s.n += 1
            s.log.append((s.n, update))
        if aw is not None and _b64_ok(aw, 64 * 1024):
            s.awareness[current_user.id] = (aw, time.time())
        if texto:
            s.chat_n += 1
            s.chat.append((s.chat_n, current_user.id, s.personas[current_user.id]["nombre"], texto[:1000], time.time()))
            s.chat = s.chat[-300:]
        s.personas[current_user.id]["visto"] = time.time()
        s.ultimo = time.time()
        s.cond.notify_all()
    return jsonify(ok=True, n=s.n, compactar=len(s.log) > MAX_LOG)


@bp.post("/api/pareja/<codigo>/compactar")
@login_required
def compactar(codigo):
    """Un participante manda el documento completo (hasta el cambio `hasta`) y se borra el log viejo."""
    s = _sala(codigo)
    if not s or current_user.id not in s.personas:
        return api_error("Esta sala ya se cerró.", 410)
    data = json_body()
    if isinstance(data, tuple):
        return data
    estado, hasta = data.get("estado"), data.get("hasta")
    if not _b64_ok(estado, 8 * MAX_UPDATE) or not isinstance(hasta, int) or hasta > s.n or hasta < s.base:
        return api_error("Estado no válido.")
    with s.cond:
        s.estado = estado
        s.log = [(n, b) for n, b in s.log if n > hasta]
        s.base = hasta + 1 if hasta else s.base
    return jsonify(ok=True)


@bp.post("/api/pareja/<codigo>/cerrar")
@login_required
def cerrar(codigo):
    s = _sala(codigo)
    if not s:
        return jsonify(ok=True)
    if s.dueno != current_user.id:
        with s.cond:
            s.personas.pop(current_user.id, None)
            s.awareness.pop(current_user.id, None)
            s.chat_n += 1
            s.chat.append((s.chat_n, 0, "CódigoCamp", f"{current_user.nombre.split(' ')[0]} salió de la sala", time.time()))
            s.cond.notify_all()
        return jsonify(ok=True, salio=True)
    with _lock:
        _salas.pop(s.codigo, None)
    s.cerrada = True
    s.tocar()
    return jsonify(ok=True)


@bp.get("/api/pareja/mias")
@login_required
def mias():
    with _lock:
        _limpiar()
        lista = [_info(s, current_user.id) for s in _salas.values() if current_user.id in s.personas]
    return jsonify(salas=lista)


@bp.post("/api/pareja/guardar-en-trabajo")
@login_required
def guardar_en_trabajo():
    """Guarda los archivos de la sala en TU proyecto de Trabajo, en la carpeta indicada (sobrescribe esas rutas)."""
    import re
    from datetime import datetime, timezone
    from models import UserWorkspace, db
    from rutas.trabajo import _escribir_proyecto, dueno_de, leer_proyecto
    from servicios.antivirus import revisar_texto
    data = json_body()
    if isinstance(data, tuple):
        return data
    carpeta = str(data.get("carpeta") or "").strip().strip("/")
    archivos = data.get("archivos") if isinstance(data.get("archivos"), dict) else {}
    valida = re.compile(r"^(?!.*(^|/)\.\.(/|$))[^\x00<>:\"|?*\\]{1,300}$")
    if (carpeta and not valida.match(carpeta)) or not archivos or len(archivos) > 300:
        return api_error("Nada que guardar o carpeta no válida.")
    if sum(len(str(t)) for t in archivos.values()) > 2 * 1024 * 1024:
        return api_error("Son demasiados datos (máximo 2 MB).")
    limpios = {}
    for ruta, texto in archivos.items():
        if not isinstance(ruta, str) or not isinstance(texto, str) or not valida.match(ruta):
            return api_error(f"Ruta no válida: {str(ruta)[:80]}")
        h = revisar_texto(ruta, texto)
        if h:
            return api_error(f"El escudo encontró algo peligroso en «{ruta}»: {h['motivo']}")
        limpios[f"{carpeta}/{ruta}" if carpeta else ruta] = texto
    ws = UserWorkspace.query.filter_by(usuario_id=current_user.id).first()
    if ws is None:
        ws = UserWorkspace(usuario_id=current_user.id, archivos={}, carpetas=[], git={})
        db.session.add(ws)
    proyecto = leer_proyecto(ws) or {"files": {}, "folders": [], "git": {}}
    files, folders = dict(proyecto.get("files") or {}), list(proyecto.get("folders") or [])
    files.update(limpios)
    for ruta in limpios:
        partes = ruta.split("/")[:-1]
        for k in range(1, len(partes) + 1):
            f = "/".join(partes[:k])
            if f not in folders:
                folders.append(f)
    proyecto.update(files=files, folders=folders)
    proyecto.setdefault("git", {})
    _escribir_proyecto(current_user.id, {**proyecto, "_dueno": dueno_de(current_user)})
    ws.actualizado_en = datetime.now(timezone.utc)
    db.session.commit()
    return jsonify(ok=True, guardados=len(limpios))
