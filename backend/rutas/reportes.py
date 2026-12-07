"""Reportar a una persona (chat, Comunidad, equipo, duelo o perfil) y revisarlo en el panel del administrador.

La persona reportada no sabe quién la reportó. El administrador ve el porqué (categoría, lo que escribieron, dónde pasó y,
si fue en el chat, los últimos mensajes) y decide: descartar, advertir (queda en su historial y le llega por correo) o
bloquear la cuenta. A quien reportó le llega un aviso cuando se revisa.
"""
from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required
from sqlalchemy import func

from models import Friendship, Message, Profile, ReporteUsuario, User, db, utcnow
from servicios.admin import correo_admin, es_admin, requiere_admin
from utilidades import api_error, json_body, parse_integer, too_many

bp = Blueprint("reportes", __name__)

CATEGORIAS = {
    "acoso": "Acoso, insultos o amenazas",
    "sexual": "Contenido o mensajes sexuales",
    "odio": "Odio o discriminación",
    "spam": "Spam, publicidad o estafa",
    "suplantacion": "Se hace pasar por otra persona",
    "trampa": "Hace trampa (duelos, ligas, retos)",
    "datos": "Pide o publica datos personales",
    "otro": "Otro motivo",
}
DONDES = {"chat": "Chat", "comunidad": "Comunidad", "equipo": "Equipo", "duelo": "Duelo", "perfil": "Perfil", "liga": "Liga", "ciudad": "Ciudad del Código"}


def _avisar(uid, titulo, cuerpo, url):
    try:
        from rutas.social import avisar
        avisar(uid, titulo, cuerpo, url)
    except Exception:  # noqa: BLE001
        pass


def _persona(uid):
    u = db.session.get(User, uid)
    p = Profile.query.filter_by(usuario_id=uid).first()
    return {"id": uid, "nombre": u.nombre if u else "¿?", "email": u.email if u else "", "alias": p.alias if p else None,
            "activo": bool(u and u.activo)}


@bp.get("/api/reportes/motivos")
def motivos():
    return jsonify(motivos=[{"clave": k, "texto": v} for k, v in CATEGORIAS.items()])


@bp.post("/api/reportes/usuario")
@login_required
def reportar_usuario():
    """{usuario_id | amistad_id, categoria, motivo, donde}"""
    data = json_body()
    if not isinstance(data, dict):
        return data
    evidencia = None
    uid = parse_integer(data.get("usuario_id"), 0)
    amistad_id = parse_integer(data.get("amistad_id"), 0)
    if amistad_id:
        a = db.session.get(Friendship, amistad_id)
        if not a or current_user.id not in (a.de_usuario_id, a.a_usuario_id):
            return api_error("No encontramos esa conversación.", 404)
        uid = a.a_usuario_id if a.de_usuario_id == current_user.id else a.de_usuario_id
        # Los últimos mensajes de la conversación sirven de prueba para el administrador
        ultimos = Message.query.filter(Message.amistad_id == a.id, Message.borrado_en.is_(None)).order_by(Message.id.desc()).limit(20).all()
        evidencia = {"mensajes": [{"de": "reportado" if m.autor_id == uid else "reportante", "texto": m.texto,
                                   "fecha": m.creado_en.isoformat() if m.creado_en else None} for m in reversed(ultimos)]}
    if data.get("donde") == "ciudad" and uid:
        from rutas.ciudad_online import evidencia_ciudad
        evidencia = evidencia_ciudad(uid)
    reportado = db.session.get(User, uid) if uid else None
    if not reportado or uid == current_user.id:
        return api_error("No puedes reportar a esa persona.")
    if es_admin(reportado):
        return api_error("No se puede reportar al administrador.")
    texto = str(data.get("motivo") or "").strip()[:500]
    categoria = data.get("categoria") if data.get("categoria") in CATEGORIAS else "otro"
    if categoria == "otro" and len(texto) < 5:
        return api_error("Cuéntanos qué pasó para poder revisarlo.")
    if too_many(f"reportar-usuario:{current_user.id}", 10, 3600):
        return api_error("Enviaste muchos reportes seguidos. Espera un rato.", 429)
    if ReporteUsuario.query.filter_by(reportante_id=current_user.id, reportado_id=uid, estado="pendiente").first():
        return jsonify(ok=True, ya=True)
    r = ReporteUsuario(reportante_id=current_user.id, reportado_id=uid, categoria=categoria, motivo=texto,
                       donde=data.get("donde") if data.get("donde") in DONDES else "perfil", evidencia=evidencia)
    db.session.add(r)
    db.session.commit()
    admin = User.query.filter(func.lower(User.email) == correo_admin().lower()).first()
    if admin:
        _avisar(admin.id, f"🚩 Reportaron a {reportado.nombre}", f"{CATEGORIAS[categoria]} ({DONDES[r.donde]}){': ' + texto[:90] if texto else ''}",
                "/pages/admin.html#reportes")
    return jsonify(ok=True), 201


def pendientes():
    return db.session.query(ReporteUsuario.reportado_id).filter_by(estado="pendiente").distinct().count()


# ------------------------------------------------------------------------------------------- administrador ----
@bp.get("/api/admin/reportes")
@requiere_admin
def admin_lista():
    estado = request.args.get("estado", "pendiente")
    q = ReporteUsuario.query
    if estado in ("pendiente", "descartado", "advertido", "bloqueado"):
        q = q.filter_by(estado=estado)
    filas = q.order_by(ReporteUsuario.id.desc()).limit(300).all()
    grupos = {}
    for r in filas:
        g = grupos.setdefault(r.reportado_id, {"usuario": _persona(r.reportado_id), "reportes": [], "categorias": {},
                                               "total": ReporteUsuario.query.filter_by(reportado_id=r.reportado_id).count()})
        g["categorias"][r.categoria] = g["categorias"].get(r.categoria, 0) + 1
        g["reportes"].append({"id": r.id, "categoria": r.categoria, "categoria_texto": CATEGORIAS.get(r.categoria, r.categoria), "motivo": r.motivo,
                              "donde": DONDES.get(r.donde, r.donde), "evidencia": r.evidencia, "estado": r.estado, "nota": r.nota,
                              "fecha": r.creado_en.isoformat() if r.creado_en else None, "reportante": _persona(r.reportante_id)})
    lista = sorted(grupos.values(), key=lambda g: -len(g["reportes"]))
    for g in lista:
        g["categorias"] = [{"clave": k, "texto": CATEGORIAS.get(k, k), "n": n} for k, n in sorted(g["categorias"].items(), key=lambda x: -x[1])]
    return jsonify(grupos=lista, por_revisar=pendientes())


@bp.post("/api/admin/reportes/usuario/<int:uid>/<accion>")
@requiere_admin
def admin_decidir(uid, accion):
    """descartar | advertir | bloquear: se aplica a todos los reportes pendientes contra esa persona."""
    u = db.session.get(User, uid)
    if not u:
        return api_error("Esa cuenta no existe.", 404)
    if accion not in ("descartar", "advertir", "bloquear"):
        return api_error("Acción no válida.", 404)
    data = request.get_json(silent=True) or {}
    nota = str(data.get("nota") or data.get("mensaje") or "").strip()[:300]
    filas = ReporteUsuario.query.filter_by(reportado_id=uid, estado="pendiente").all()
    if accion == "advertir":
        from rutas.admin import advertir_usuario
        mensaje = str(data.get("mensaje") or "").strip()[:500]
        if not mensaje:
            return api_error("Escribe el mensaje de la advertencia.")
        advertir_usuario(u, mensaje, data.get("gravedad") or "media", origen="reportes de otras personas")
    elif accion == "bloquear":
        if es_admin(u):
            return api_error("No puedes bloquear la cuenta del administrador.")
        from rutas.admin import _bloquear
        _bloquear(u, nota or "Varias personas lo reportaron por no cumplir las normas.")
    estado = {"descartar": "descartado", "advertir": "advertido", "bloquear": "bloqueado"}[accion]
    for r in filas:
        r.estado, r.nota, r.revisado_en = estado, nota or None, utcnow()
    db.session.commit()
    texto = {"descartado": "Lo revisamos y no encontramos una falta. Si vuelve a pasar, repórtalo otra vez.",
             "advertido": "Lo revisamos y la persona recibió una advertencia. ¡Gracias por avisar!",
             "bloqueado": "Lo revisamos y la cuenta fue bloqueada. ¡Gracias por cuidar CódigoCamp!"}[estado]
    for rid in {r.reportante_id for r in filas}:
        _avisar(rid, "🚩 Revisamos tu reporte", texto, "/pages/inicio.html")
    return jsonify(ok=True, revisados=len(filas))
