"""Comunidad: publicar proyectos de Trabajo para que otros los vean, prueben (si son páginas web), den «me gusta» y
hagan una copia en su propio Trabajo.

· Se publica una COPIA FIJA (cambiar el proyecto después no cambia lo publicado; se puede volver a publicar).
· Todo pasa por el antivirus. Las imágenes del proyecto se copian a almacen_archivos/_comunidad/<id>/.
· Las páginas se ven en /c/<id>/ aisladas (sandbox), con el mismo motor que la vista en vivo de Trabajo.
· Con 3 reportes un proyecto se oculta hasta que el administrador lo revise.
"""
import html as _html
import mimetypes
import re
import shutil
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

from flask import Blueprint, Response, current_app, jsonify, redirect, request, send_file
from flask_login import current_user, login_required

from models import MeGusta, ProyectoPublicado, ReporteProyecto, User, UserWorkspace, WorkspaceFile, db
from servicios.admin import es_admin, requiere_admin
from utilidades import api_error, json_body, parse_integer, too_many

bp = Blueprint("comunidad", __name__)

MAX_ARCHIVOS, MAX_TEXTO, MAX_PUBLICADOS, REPORTES_OCULTAR = 300, 2 * 1024 * 1024, 30, 3
_MARCADOR = re.compile(r"^cc(?:img|bin):v1:([a-f0-9]{64}):")
_IGNORAR = re.compile(r"(^|/)(node_modules|\.git|__pycache__|\.venv|venv|dist|build|\.next)(/|$)")
LENGUAJES = {"py": "Python", "js": "JavaScript", "mjs": "JavaScript", "jsx": "React", "tsx": "React", "ts": "TypeScript", "html": "Web", "css": "Web",
             "java": "Java", "c": "C", "cpp": "C++", "cs": "C#", "go": "Go", "rs": "Rust", "rb": "Ruby", "php": "PHP", "kt": "Kotlin", "swift": "Swift",
             "lua": "Lua", "r": "R", "sql": "SQL", "sh": "Terminal"}


def _carpeta(pid):
    return Path(current_app.config["ALMACEN_ARCHIVOS"]) / "_comunidad" / str(int(pid))


def _lenguaje(rutas):
    c = Counter(LENGUAJES.get(r.rsplit(".", 1)[-1].lower()) for r in rutas if "." in r.rsplit("/", 1)[-1])
    c.pop(None, None)
    return c.most_common(1)[0][0] if c else "Otro"


def _autor(uid):
    from rutas.cosmeticos import foto_url
    from models import Profile
    u = db.session.get(User, uid)
    p = Profile.query.filter_by(usuario_id=uid).first()
    return {"id": uid, "nombre": u.nombre if u else "¿?", "alias": p.alias if p else None, "foto": foto_url(uid)}


def _principal(archivos):
    """El archivo que se muestra primero (index.html, main.py, App.jsx…)."""
    prefer = ("index.html", "main.py", "app.py", "src/App.jsx", "src/App.tsx", "src/main.jsx", "index.js", "main.js", "Main.java", "main.c", "main.cpp", "main.go")
    for p in prefer:
        if p in archivos and not _MARCADOR.match(str(archivos[p])):
            return p
    textos = sorted(r for r, t in archivos.items() if isinstance(t, str) and not _MARCADOR.match(t))
    return textos[0] if textos else None


def _tarjeta(p, likes_mios=()):
    principal = _principal(p.archivos or {})
    vista = "\n".join(str((p.archivos or {}).get(principal, "")).splitlines()[:14]) if principal else ""
    return {"id": p.id, "titulo": p.titulo, "descripcion": p.descripcion, "lenguaje": p.lenguaje, "web": p.web, "me_gusta": p.me_gusta,
            "copias": p.copias, "vistas": p.vistas, "autor": _autor(p.usuario_id), "mio": current_user.is_authenticated and p.usuario_id == current_user.id,
            "yo_gusta": p.id in likes_mios, "archivos": len(p.archivos or {}), "principal": principal, "vista": vista[:1200],
            "creado": (p.creado_en if p.creado_en.tzinfo else p.creado_en.replace(tzinfo=timezone.utc)).isoformat(), "oculto": p.oculto, "reportes": p.reportes,
            "motivo_oculto": p.motivo_oculto if p.oculto and current_user.is_authenticated and (p.usuario_id == current_user.id or es_admin(current_user)) else None}


@bp.get("/api/comunidad/")
@login_required
def lista():
    orden = request.args.get("orden", "populares")
    q = ProyectoPublicado.query.filter(ProyectoPublicado.oculto.is_(False))
    texto = str(request.args.get("q", "")).strip()[:60]
    if texto:
        like = f"%{texto}%"
        q = q.filter(ProyectoPublicado.titulo.ilike(like) | ProyectoPublicado.descripcion.ilike(like) | ProyectoPublicado.lenguaje.ilike(like))
    if request.args.get("mios") == "1":
        q = ProyectoPublicado.query.filter_by(usuario_id=current_user.id)
    leng = str(request.args.get("lenguaje", ""))[:30]
    if leng:
        q = q.filter(ProyectoPublicado.lenguaje == leng)
    if orden == "nuevos":
        q = q.order_by(ProyectoPublicado.creado_en.desc())
    else:
        q = q.order_by((ProyectoPublicado.me_gusta * 3 + ProyectoPublicado.copias * 4 + ProyectoPublicado.vistas).desc(), ProyectoPublicado.creado_en.desc())
    pagina = max(1, parse_integer(request.args.get("pagina"), 1))
    filas = q.offset((pagina - 1) * 24).limit(25).all()
    mios = {m.proyecto_id for m in MeGusta.query.filter(MeGusta.usuario_id == current_user.id, MeGusta.proyecto_id.in_([f.id for f in filas])).all()} if filas else set()
    lenguajes = [l for (l,) in db.session.query(ProyectoPublicado.lenguaje).filter(ProyectoPublicado.oculto.is_(False)).distinct().all()]
    return jsonify(proyectos=[_tarjeta(p, mios) for p in filas[:24]], hay_mas=len(filas) > 24, lenguajes=sorted(lenguajes))


@bp.post("/api/comunidad/")
@login_required
def publicar():
    from rutas.trabajo import leer_proyecto
    from servicios.antivirus import revisar_texto
    data = json_body()
    if isinstance(data, tuple):
        return data
    titulo = " ".join(str(data.get("titulo") or "").split())[:80]
    descripcion = str(data.get("descripcion") or "").strip()[:500]
    carpeta = str(data.get("carpeta") or "").strip("/")
    if len(titulo) < 3:
        return api_error("Ponle un título de al menos 3 letras.")
    if ProyectoPublicado.query.filter_by(usuario_id=current_user.id).count() >= MAX_PUBLICADOS:
        return api_error(f"Puedes tener hasta {MAX_PUBLICADOS} proyectos publicados. Borra alguno para publicar otro.")
    if too_many(f"publicar:{current_user.id}", 10, 3600):
        return api_error("Espera un poco antes de publicar otra vez.", 429)
    ws = UserWorkspace.query.filter_by(usuario_id=current_user.id).first()
    proyecto = leer_proyecto(ws) or {}
    todos = proyecto.get("files") or {}
    archivos = {}
    for ruta, texto in todos.items():
        if not isinstance(texto, str) or _IGNORAR.search(ruta) or ruta.split("/")[-1].startswith(".env"):
            continue
        if carpeta and not ruta.startswith(carpeta + "/"):
            continue
        archivos[ruta[len(carpeta) + 1:] if carpeta else ruta] = texto
    if not archivos:
        return api_error("No hay archivos para publicar" + (f" en la carpeta «{carpeta}»." if carpeta else ". Guarda tu proyecto en Trabajo primero."))
    if len(archivos) > MAX_ARCHIVOS:
        return api_error(f"Son demasiados archivos (máximo {MAX_ARCHIVOS}). Publica solo una carpeta.")
    if sum(len(t) for t in archivos.values() if not _MARCADOR.match(t)) > MAX_TEXTO:
        return api_error("El proyecto es muy grande para publicarlo (máximo 2 MB de código).")
    for ruta, texto in archivos.items():
        if _MARCADOR.match(texto):
            continue
        h = revisar_texto(ruta, texto)
        if h:
            return api_error(f"El escudo encontró algo peligroso en «{ruta}»: {h['motivo']}. No se publicó.")
    web = any(r.lower().endswith((".html", ".htm")) for r in archivos)
    p = ProyectoPublicado(usuario_id=current_user.id, titulo=titulo, descripcion=descripcion, lenguaje=_lenguaje(archivos), archivos=archivos, web=web)
    db.session.add(p)
    db.session.flush()
    # Copia de las imágenes y demás binarios (así no se rompen si el autor las borra de su proyecto)
    from rutas.archivos import _ruta
    destino = _carpeta(p.id)
    for texto in archivos.values():
        m = _MARCADOR.match(texto)
        if m:
            origen = _ruta(current_user.id, m.group(1))
            if origen.exists():
                destino.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(origen, destino / m.group(1))
    db.session.commit()
    return jsonify(proyecto=_tarjeta(p)), 201


def _visible(pid):
    p = db.session.get(ProyectoPublicado, pid)
    if not p or (p.oculto and not (current_user.is_authenticated and (p.usuario_id == current_user.id or es_admin(current_user)))):
        return None
    return p


@bp.get("/api/comunidad/<int:pid>")
@login_required
def ver(pid):
    p = _visible(pid)
    if not p:
        return api_error("Ese proyecto no existe o fue ocultado.", 404)
    if p.usuario_id != current_user.id:
        p.vistas += 1
        db.session.commit()
    yo = MeGusta.query.filter_by(usuario_id=current_user.id, proyecto_id=p.id).first() is not None
    archivos = {r: (t if not _MARCADOR.match(t) else "(imagen o archivo binario)") for r, t in (p.archivos or {}).items()}
    return jsonify(proyecto={**_tarjeta(p, {p.id} if yo else ()), "archivos_contenido": archivos})


@bp.post("/api/comunidad/<int:pid>/megusta")
@login_required
def megusta(pid):
    p = _visible(pid)
    if not p:
        return api_error("Ese proyecto no existe.", 404)
    ya = MeGusta.query.filter_by(usuario_id=current_user.id, proyecto_id=p.id).first()
    if ya:
        db.session.delete(ya)
        p.me_gusta = max(0, p.me_gusta - 1)
    else:
        db.session.add(MeGusta(usuario_id=current_user.id, proyecto_id=p.id))
        p.me_gusta += 1
    db.session.commit()
    return jsonify(me_gusta=p.me_gusta, yo_gusta=not ya)


@bp.post("/api/comunidad/<int:pid>/copiar")
@login_required
def copiar(pid):
    """Copia el proyecto a tu Trabajo, en la carpeta comunidad/<nombre>/."""
    from rutas.archivos import _ruta
    from rutas.trabajo import _escribir_proyecto, dueno_de, leer_proyecto
    p = _visible(pid)
    if not p:
        return api_error("Ese proyecto no existe.", 404)
    if too_many(f"copiar:{current_user.id}", 20, 3600):
        return api_error("Espera un poco antes de copiar otro proyecto.", 429)
    ws = UserWorkspace.query.filter_by(usuario_id=current_user.id).first()
    if ws is None:
        ws = UserWorkspace(usuario_id=current_user.id, archivos={}, carpetas=[], git={})
        db.session.add(ws)
    proyecto = leer_proyecto(ws) or {"files": {}, "folders": [], "git": {}}
    files, folders = dict(proyecto.get("files") or {}), list(proyecto.get("folders") or [])
    base = re.sub(r"[^a-z0-9_-]+", "-", p.titulo.lower()).strip("-")[:40] or f"proyecto-{p.id}"
    destino, n = f"comunidad/{base}", 2
    while any(r.startswith(destino + "/") for r in files) or destino in folders:
        destino, n = f"comunidad/{base}-{n}", n + 1
    for ruta, texto in (p.archivos or {}).items():
        m = _MARCADOR.match(texto)
        if m:   # imagen: se copia al almacén de quien copia
            origen = _carpeta(p.id) / m.group(1)
            if not origen.exists():
                continue
            final = _ruta(current_user.id, m.group(1))
            if not final.exists():
                final.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(origen, final)
            if not WorkspaceFile.query.filter_by(usuario_id=current_user.id, hash=m.group(1)).first():
                partes = texto.split(":")
                tipo = partes[4] if len(partes) > 4 else (mimetypes.guess_type(ruta)[0] or "application/octet-stream")
                db.session.add(WorkspaceFile(usuario_id=current_user.id, hash=m.group(1), tipo=tipo[:100], tamano=final.stat().st_size))
        files[f"{destino}/{ruta}"] = texto
    for f in ("comunidad", destino):
        if f not in folders:
            folders.append(f)
    proyecto.update(files=files, folders=folders)
    proyecto.setdefault("git", {})
    _escribir_proyecto(current_user.id, {**proyecto, "_dueno": dueno_de(current_user)})
    ws.actualizado_en = datetime.now(timezone.utc)
    if p.usuario_id != current_user.id:
        p.copias += 1
    db.session.commit()
    return jsonify(ok=True, carpeta=destino)


@bp.delete("/api/comunidad/<int:pid>")
@login_required
def borrar(pid):
    p = db.session.get(ProyectoPublicado, pid)
    if not p or (p.usuario_id != current_user.id and not es_admin(current_user)):
        return api_error("No puedes borrar ese proyecto.", 404)
    db.session.delete(p)
    db.session.commit()
    shutil.rmtree(_carpeta(pid), ignore_errors=True)
    return jsonify(ok=True)


CATEGORIAS = {
    "sexual": "Contenido sexual o para adultos",
    "odio": "Violencia, odio o discriminación",
    "acoso": "Acoso, insultos o burlas a alguien",
    "spam": "Spam o publicidad",
    "copia": "Copiado de otra persona (plagio)",
    "virus": "Virus, estafa o código malicioso",
    "datos": "Datos personales de alguien",
    "otro": "Otro motivo",
}


def _avisar(uid, titulo, cuerpo, url="/pages/comunidad.html"):
    try:
        from rutas.social import avisar
        avisar(uid, titulo, cuerpo, url)
    except Exception:  # noqa: BLE001 - el aviso es opcional
        pass


def _avisar_admin(titulo, cuerpo):
    from servicios.admin import correo_admin
    from models import User
    from sqlalchemy import func
    u = User.query.filter(func.lower(User.email) == correo_admin().lower()).first()
    if u:
        _avisar(u.id, titulo, cuerpo, "/pages/admin.html#comunidad")


@bp.get("/api/comunidad/motivos-reporte")
def motivos_reporte():
    return jsonify(motivos=[{"clave": k, "texto": v} for k, v in CATEGORIAS.items()])


@bp.post("/api/comunidad/<int:pid>/reportar")
@login_required
def reportar(pid):
    p = _visible(pid)
    if not p or p.usuario_id == current_user.id:
        return api_error("No puedes reportar este proyecto.")
    data = json_body()
    if isinstance(data, tuple):
        return data
    if ReporteProyecto.query.filter_by(usuario_id=current_user.id, proyecto_id=p.id).first():
        return jsonify(ok=True, ya=True)
    if too_many(f"reportar:{current_user.id}", 20, 3600):
        return api_error("Enviaste muchos reportes seguidos. Espera un rato.", 429)
    categoria = data.get("categoria") if data.get("categoria") in CATEGORIAS else "otro"
    detalle = str(data.get("motivo") or "").strip()[:200]
    db.session.add(ReporteProyecto(usuario_id=current_user.id, proyecto_id=p.id, categoria=categoria, motivo=detalle))
    p.reportes += 1
    ocultado = False
    # Se oculta solo con 3 reportes, o con 1 si es algo grave (sexual, virus, datos personales) mientras lo revisas
    if not p.oculto and (p.reportes >= REPORTES_OCULTAR or categoria in ("sexual", "virus", "datos")):
        p.oculto, ocultado = True, True
        p.motivo_oculto = "Oculto mientras el administrador lo revisa (lo reportaron)."
    db.session.commit()
    _avisar_admin(f"🚩 Reportaron «{p.titulo}»", f"{CATEGORIAS[categoria]}{' · ' + detalle if detalle else ''}"
                  + (" · Se ocultó mientras lo revisas." if ocultado else f" · {p.reportes} reporte{'s' if p.reportes != 1 else ''}."))
    if ocultado:
        _avisar(p.usuario_id, "🙈 Tu proyecto quedó oculto", f"«{p.titulo}» fue reportado y está oculto mientras el administrador lo revisa.")
    return jsonify(ok=True, oculto=p.oculto)


# ---------------------------------------------------------------------------------------- administrador ----
def _reportes_de(p):
    filas = ReporteProyecto.query.filter_by(proyecto_id=p.id).order_by(ReporteProyecto.id.desc()).all()
    cuenta = {}
    for r in filas:
        cuenta[r.categoria or "otro"] = cuenta.get(r.categoria or "otro", 0) + 1
    return {"categorias": [{"clave": k, "texto": CATEGORIAS.get(k, k), "n": n} for k, n in sorted(cuenta.items(), key=lambda x: -x[1])],
            "motivos": [r.motivo for r in filas if r.motivo][:20], "pendientes": sum(1 for r in filas if not r.revisado)}


def reportes_pendientes():
    return db.session.query(ReporteProyecto.proyecto_id).filter(ReporteProyecto.revisado.isnot(True)).distinct().count()


@bp.get("/api/admin/comunidad")
@requiere_admin
def admin_lista():
    filas = ProyectoPublicado.query.filter((ProyectoPublicado.reportes > 0) | ProyectoPublicado.oculto.is_(True)).order_by(ProyectoPublicado.reportes.desc()).limit(100).all()
    todos = ProyectoPublicado.query.order_by(ProyectoPublicado.creado_en.desc()).limit(50).all()
    return jsonify(reportados=[{**_tarjeta(p), **_reportes_de(p), "motivo_oculto": p.motivo_oculto} for p in filas], recientes=[_tarjeta(p) for p in todos],
                   total=ProyectoPublicado.query.count(), categorias=CATEGORIAS, por_revisar=reportes_pendientes())


@bp.post("/api/admin/comunidad/<int:pid>/<accion>")
@requiere_admin
def admin_accion(pid, accion):
    """restaurar | ocultar | borrar — y si se pide, una advertencia formal al autor (queda en su historial y le llega por correo)."""
    from models import User
    p = db.session.get(ProyectoPublicado, pid)
    if not p:
        return api_error("No existe.", 404)
    data = request.get_json(silent=True) or {}
    motivo = str(data.get("motivo") or "").strip()[:300]
    autor = db.session.get(User, p.usuario_id)
    titulo = p.titulo
    reportantes = [r.usuario_id for r in ReporteProyecto.query.filter_by(proyecto_id=p.id).filter(ReporteProyecto.revisado.isnot(True))]
    if accion == "restaurar":
        estaba_oculto = p.oculto
        p.oculto, p.reportes, p.motivo_oculto = False, 0, None
        ReporteProyecto.query.filter_by(proyecto_id=p.id).delete()
        if estaba_oculto:
            _avisar(p.usuario_id, "✅ Tu proyecto volvió a la Comunidad", f"Revisamos «{titulo}» y está bien. ¡Ya se ve otra vez!")
        respuesta_reportantes = None
    elif accion == "ocultar":
        p.oculto = True
        p.motivo_oculto = motivo or "Lo ocultó el administrador por no cumplir las normas de la Comunidad."
        ReporteProyecto.query.filter_by(proyecto_id=p.id).update({ReporteProyecto.revisado: True})
        _avisar(p.usuario_id, "🙈 Ocultamos tu proyecto", f"«{titulo}»: {p.motivo_oculto}")
        respuesta_reportantes = f"Revisamos «{titulo}» y lo ocultamos. ¡Gracias por cuidar la Comunidad!"
    elif accion == "borrar":
        db.session.delete(p)
        shutil.rmtree(_carpeta(pid), ignore_errors=True)
        _avisar(autor.id if autor else 0, "🗑️ Borramos tu proyecto", f"«{titulo}» se quitó de la Comunidad{': ' + motivo if motivo else ' por no cumplir las normas'}.")
        respuesta_reportantes = f"Revisamos «{titulo}» y lo quitamos de la Comunidad. ¡Gracias por avisar!"
    else:
        return api_error("Acción no válida.")
    advertencia = None
    if data.get("advertir") and autor and accion != "restaurar":
        from rutas.admin import advertir_usuario
        mensaje = str(data.get("mensaje") or "").strip()[:500] or (
            f"Tu proyecto «{titulo}» de la Comunidad no cumple las normas{': ' + motivo if motivo else ''}. Si se repite, tu cuenta puede ser bloqueada.")
        advertir_usuario(autor, mensaje, data.get("gravedad") or "media", origen=f"Comunidad: «{titulo}»")
        advertencia = mensaje
    db.session.commit()
    if respuesta_reportantes:
        for uid in set(reportantes):
            _avisar(uid, "🚩 Revisamos tu reporte", respuesta_reportantes)
    return jsonify(ok=True, advertencia=advertencia)


# ------------------------------------------------------------------------------- páginas en vivo (/c/<id>/) ----
def _cab(resp):
    from rutas.live import _cabeceras
    resp = _cabeceras(resp)
    resp.headers["Cache-Control"] = "public, max-age=60"
    return resp


def _publico(pid):
    p = db.session.get(ProyectoPublicado, pid)
    return p if p and not p.oculto else None


@bp.get("/c/<int:pid>")
def raiz_c(pid):
    return redirect(f"/c/{pid}/", 302)


@bp.get("/c/<int:pid>/__cc_version")
def version_c(pid):
    p = _publico(pid)
    return _cab(jsonify(v=p.creado_en.isoformat() if p else None))


@bp.post("/c/<int:pid>/__cc_enlace")
def enlace_c(pid):
    from servicios.seguridad_enlaces import revisar_enlace
    from utilidades import client_ip
    if _publico(pid) is None:
        return jsonify(nivel="bloqueado", motivo="Este proyecto ya no está publicado."), 404
    if too_many(f"c-enlace:{client_ip()}", 60, 60):
        return jsonify(nivel="advertencia", motivo="Se revisaron muchos enlaces seguidos."), 429
    data = request.get_json(silent=True) or {}
    return jsonify(revisar_enlace(str(data.get("url", ""))[:4000]))


@bp.get("/c/<int:pid>/__cc_proyecto")
def proyecto_c(pid):
    p = _publico(pid)
    if p is None:
        return _cab(jsonify(error="Este proyecto ya no está publicado.")), 404
    carpetas = sorted({"/".join(r.split("/")[:k]) for r in p.archivos for k in range(1, r.count("/") + 1)})
    return _cab(jsonify(files=p.archivos, folders=carpetas, v=p.creado_en.isoformat()))


@bp.get("/c/<int:pid>/__cc_bin/<huella>")
def bin_c(pid, huella):
    p = _publico(pid)
    if p is None or not re.fullmatch(r"[a-f0-9]{64}", huella or ""):
        return Response("No encontrado", 404)
    ruta = _carpeta(pid) / huella
    marcador = next((t for t in p.archivos.values() if (m := _MARCADOR.match(t)) and m.group(1) == huella), None)
    if marcador is None or not ruta.exists():
        return Response("No encontrado", 404)
    partes = marcador.split(":")
    tipo = partes[4] if len(partes) > 4 and "/" in partes[4] else "application/octet-stream"
    resp = send_file(ruta, mimetype=tipo, max_age=3600)
    resp.headers["Content-Security-Policy"] = "default-src 'none'; sandbox"
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["Cross-Origin-Resource-Policy"] = "cross-origin"
    resp.headers["Access-Control-Allow-Origin"] = "*"
    return resp


@bp.get("/c/<int:pid>/")
@bp.get("/c/<int:pid>/<path:ruta>")
def servir_c(pid, ruta=""):
    from rutas.live import CASCARON, TIPOS
    p = _publico(pid)
    if p is None:
        return _cab(Response("<!doctype html><meta charset=utf-8><body style='font:15px system-ui;padding:28px'><h2>Este proyecto ya no está publicado</h2>", 404, mimetype="text/html"))
    archivos = p.archivos or {}
    ruta = ruta.strip("/")
    if ruta == "" or any(r.startswith(ruta + "/") for r in archivos) and ruta not in archivos:
        if ruta and not request.path.endswith("/"):
            return redirect(f"/c/{pid}/{ruta}/", 302)
        cand = f"{ruta}/index.html" if ruta else "index.html"
        if cand not in archivos:
            paginas = sorted((r for r in archivos if r.lower().endswith((".html", ".htm")) and (not ruta or r.startswith(ruta + "/"))), key=lambda r: (r.count("/"), r))
            if not paginas:
                return _cab(Response("<!doctype html><meta charset=utf-8><body style='font:15px system-ui;padding:28px'><h2>Este proyecto no tiene páginas web</h2><p>Mira su código en la Comunidad.</p>", 404, mimetype="text/html"))
            return redirect(f"/c/{pid}/{paginas[0]}", 302)
        ruta = cand
    texto = archivos.get(ruta)
    if not isinstance(texto, str):
        return _cab(Response("No encontrado", 404, mimetype="text/plain"))
    m = _MARCADOR.match(texto)
    if m:
        return bin_c(pid, m.group(1))
    ext = ruta.rsplit(".", 1)[-1].lower() if "." in ruta.rsplit("/", 1)[-1] else ""
    tipo = TIPOS.get(ext) or mimetypes.guess_type(ruta)[0] or "text/plain"
    if tipo == "text/html" and request.args.get("crudo") != "1":
        html = CASCARON.replace("Vista en vivo · CódigoCamp", f"{_html.escape(p.titulo)} · Comunidad CódigoCamp").replace("En vivo · CódigoCamp", "Comunidad · CódigoCamp")
        # El cascarón (como en /live) no lleva «sandbox»: la página del estudiante corre aislada DENTRO de su iframe
        resp = Response(html, 200, content_type="text/html; charset=utf-8")
        resp.headers.update({"Cache-Control": "no-store", "Referrer-Policy": "no-referrer", "X-Content-Type-Options": "nosniff"})
        return resp
    if tipo.startswith("text/") or tipo in {"application/json", "image/svg+xml", "application/xml"}:
        tipo += "; charset=utf-8"
    return _cab(Response(texto, 200, content_type=tipo))

