"""Avisos del escudo para la persona: ve lo que se bloqueó, conversa con el administrador y sabe si su archivo volvió.

  GET  /api/avisos                    → sus avisos de los últimos 120 días, con la conversación
  POST /api/avisos/<id>/mensaje       → le escribe al administrador (máx. 12 mensajes por hora). JSON {"texto"} o
                                        multipart (texto + hasta 4 imágenes o videos de apoyo, 25 MB cada uno)
  GET  /api/avisos/adjunto/<u>/<id>   → un adjunto (solo su dueño o el administrador)
"""
import json
import secrets
from datetime import timedelta
from pathlib import Path

from flask import Blueprint, abort, current_app, jsonify, request, send_file
from flask_login import current_user, login_required

from models import Incidente, MensajeIncidente, db, utcnow
from servicios.moderacion import ETIQUETAS
from utilidades import api_error, json_body, too_many

bp = Blueprint("avisos", __name__)


MAX_ADJUNTOS, MAX_BYTES = 4, 25 * 1024 * 1024
FIRMAS = [(b"\x89PNG\r\n\x1a\n", "image/png", ".png"), (b"\xff\xd8\xff", "image/jpeg", ".jpg"), (b"GIF87a", "image/gif", ".gif"),
          (b"GIF89a", "image/gif", ".gif"), (b"\x1aE\xdf\xa3", "video/webm", ".webm")]


def _tipo_adjunto(cabeza):
    """Solo imágenes y videos de verdad (por su contenido, no por el nombre)."""
    for firma, tipo, ext in FIRMAS:
        if cabeza.startswith(firma):
            return tipo, ext
    if cabeza[:4] == b"RIFF" and cabeza[8:12] == b"WEBP":
        return "image/webp", ".webp"
    if cabeza[4:8] == b"ftyp":
        marca = cabeza[8:12]
        return ("video/quicktime", ".mov") if marca == b"qt  " else ("video/mp4", ".mp4")
    return None, None


def _carpeta_adjuntos(uid):
    return Path(current_app.config["ALMACEN_ARCHIVOS"]) / "_avisos" / str(int(uid))


def mensaje_json(m, uid):
    try:
        adj = json.loads(m.adjuntos) if m.adjuntos else []
    except ValueError:
        adj = []
    return {"autor": m.autor, "texto": m.texto, "via": m.via, "creado": _iso(m.creado_en),
            "adjuntos": [{**a, "url": f"/api/avisos/adjunto/{int(uid)}/{a['id']}"} for a in adj if isinstance(a, dict) and a.get("id")]}


def _guardar_adjuntos(archivos):
    from servicios.antivirus import revisar_archivo_completo
    guardados = []
    carpeta = _carpeta_adjuntos(current_user.id)
    carpeta.mkdir(parents=True, exist_ok=True)
    for f in archivos[:MAX_ADJUNTOS]:
        cabeza = f.stream.read(16)
        tipo, ext = _tipo_adjunto(cabeza)
        if not tipo:
            raise ValueError(f"«{f.filename}» no es una imagen (PNG, JPG, GIF, WEBP) ni un video (MP4, MOV, WEBM).")
        ident = secrets.token_hex(12) + ext
        destino = carpeta / ident
        total = len(cabeza)
        with open(destino, "wb") as out:
            out.write(cabeza)
            while True:
                trozo = f.stream.read(1 << 20)
                if not trozo:
                    break
                total += len(trozo)
                if total > MAX_BYTES:
                    out.close(); destino.unlink(missing_ok=True)
                    raise ValueError(f"«{f.filename}» pesa más de 25 MB.")
                out.write(trozo)
        if revisar_archivo_completo(str(destino), f"apoyo{ext}", aprender=False):
            destino.unlink(missing_ok=True)
            raise ValueError(f"El escudo detuvo «{f.filename}»: no parece una imagen o video normal.")
        guardados.append({"id": ident, "nombre": (f.filename or "adjunto")[:120], "tipo": tipo, "bytes": total})
    return guardados


@bp.get("/api/avisos/adjunto/<int:uid>/<ident>")
@login_required
def ver_adjunto(uid, ident):
    from servicios.admin import modo_activo
    if not (current_user.id == uid or modo_activo()) or not __import__("re").fullmatch(r"[0-9a-f]{24}\.(png|jpg|gif|webp|mp4|mov|webm)", ident):
        abort(404)
    ruta = _carpeta_adjuntos(uid) / ident
    if not ruta.exists():
        abort(404)
    r = send_file(ruta, conditional=True, max_age=3600)
    r.headers["X-Content-Type-Options"] = "nosniff"
    r.headers["Content-Security-Policy"] = "default-src 'none'; sandbox"
    return r


def _cuarentena_existe(i):
    from servicios.cuarentena import existe
    return existe(i.usuario_id, i.cuarentena)


def _iso(d):
    return d.isoformat() if d else None


def _aviso(i):
    mensajes = MensajeIncidente.query.filter_by(incidente_id=i.id).order_by(MensajeIncidente.id).all()
    return {"id": i.id, "tipo": i.tipo, "gravedad": i.gravedad, "gravedad_txt": ETIQUETAS.get(i.gravedad, i.gravedad), "motivo": i.motivo,
            "explicacion": i.explicacion, "origen": i.origen, "creado": _iso(i.creado_en), "archivo": i.archivo_nombre,
            "en_cuarentena": bool(i.cuarentena) and not i.restaurado_en and _cuarentena_existe(i), "restaurado": _iso(i.restaurado_en),
            "estado": {"pendiente": "En revisión", "ignorado": "Revisado: no era peligroso", "advertido": "Advertencia",
                       "bloqueado": "Cuenta bloqueada"}.get(i.estado, i.estado),
            "mensajes": [mensaje_json(m, i.usuario_id) for m in mensajes],
            "sin_leer": sum(1 for m in mensajes if m.autor == "admin" and not m.leido)}


@bp.get("/api/avisos")
@login_required
def mis_avisos():
    filas = (Incidente.query.filter(Incidente.usuario_id == current_user.id, Incidente.creado_en >= utcnow() - timedelta(days=120))
             .order_by(Incidente.id.desc()).limit(50).all())
    datos = [_aviso(i) for i in filas]
    # Al abrir la página, las respuestas del administrador quedan leídas
    ids = [i.id for i in filas]
    if ids:
        MensajeIncidente.query.filter(MensajeIncidente.incidente_id.in_(ids), MensajeIncidente.autor == "admin",
                                      MensajeIncidente.leido.is_(False)).update({"leido": True}, synchronize_session=False)
        db.session.commit()
    return jsonify(avisos=datos)


@bp.get("/api/avisos/sin-leer")
@login_required
def sin_leer():
    n = (MensajeIncidente.query.join(Incidente, Incidente.id == MensajeIncidente.incidente_id)
         .filter(Incidente.usuario_id == current_user.id, MensajeIncidente.autor == "admin", MensajeIncidente.leido.is_(False)).count())
    return jsonify(sin_leer=n)


@bp.post("/api/avisos/<int:iid>/mensaje")
@login_required
def escribir(iid):
    archivos = request.files.getlist("adjuntos") if request.files else []
    if archivos or request.form:
        data = request.form
    else:
        data = json_body()
        if isinstance(data, tuple):
            return data
    inc = db.session.get(Incidente, iid)
    if not inc or inc.usuario_id != current_user.id:
        return api_error("Ese aviso no existe.", 404)
    texto = str(data.get("texto") or "").strip()
    if not (2 <= len(texto) <= 2000 or (archivos and len(texto) <= 2000)):
        return api_error("Escribe tu mensaje (entre 2 y 2000 caracteres).")
    if len(archivos) > MAX_ADJUNTOS:
        return api_error(f"Puedes adjuntar hasta {MAX_ADJUNTOS} imágenes o videos por mensaje.")
    if too_many(f"aviso-msg:{current_user.id}", 12, 3600):
        return api_error("Ya enviaste varios mensajes: espera a que el administrador te responda.", 429)
    try:
        adjuntos = _guardar_adjuntos(archivos) if archivos else []
    except ValueError as e:
        return api_error(str(e), 422)
    m = MensajeIncidente(incidente_id=iid, autor="usuario", via="web", texto=texto or "(adjuntos)",
                         adjuntos=json.dumps(adjuntos) if adjuntos else None)
    db.session.add(m)
    db.session.commit()
    return jsonify(ok=True, aviso=_aviso(inc))
