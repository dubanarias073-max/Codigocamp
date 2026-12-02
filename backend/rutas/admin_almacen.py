"""Panel de administrador: el almacén de cada cuenta y la papelera de virus.

· Almacén: todo lo que una cuenta tiene guardado en el servidor, para verlo y borrarlo:
    - archivos del proyecto de Trabajo (texto y binarios: imágenes, PDF, videos…), es decir, su «nube»
    - archivos subidos (tabla archivos_trabajo), adjuntos de chats y de la IA, con dónde se usan
    - foto de perfil, fondo propio de Premium, adjuntos de avisos, versiones guardadas del proyecto y cuarentena
· Papelera de virus: todo lo que el antivirus bloqueó y quedó en cuarentena (de todas las cuentas), para eliminarlo
  para siempre o vaciarla entera.

Nada se ejecuta: los archivos se sirven como descarga o, si son imágenes, video, audio, PDF o texto, para verlos aquí.
"""
import json
import mimetypes
from pathlib import Path

from flask import Blueprint, current_app, jsonify, request, send_file

from models import Attachment, Incidente, MensajeIncidente, ProfilePhoto, Profile, User, UserWorkspace, WorkspaceFile, db, utcnow
from servicios import admin as adm
from utilidades import api_error, json_body

bp = Blueprint("admin_almacen", __name__)
requiere_admin = adm.requiere_admin

SEGUROS = {"image/png", "image/jpeg", "image/gif", "image/webp", "image/avif", "image/bmp", "video/mp4", "video/webm", "video/ogg",
           "video/quicktime", "audio/mpeg", "audio/mp4", "audio/wav", "audio/ogg", "application/pdf", "text/plain"}


def _base():
    return Path(current_app.config["ALMACEN_ARCHIVOS"])


def _iso_ts(ts):
    from datetime import datetime, timezone
    return datetime.fromtimestamp(ts, tz=timezone.utc).isoformat() if ts else None


def _iso(d):
    return d.isoformat() if d else None


def _zonas(uid):
    """Carpetas del disco que pertenecen a la cuenta (nombre visible → carpeta)."""
    b = _base()
    return {"cuenta": b / str(uid), "fondos": b / "_fondos" / str(uid), "avisos": b / "_avisos" / str(uid),
            "cuarentena": b / "_cuarentena" / str(uid)}


def _dentro(carpeta, rel):
    """Ruta segura dentro de la carpeta (sin salirse con ../)."""
    destino = (carpeta / rel).resolve()
    if carpeta.resolve() not in destino.parents and destino != carpeta.resolve():
        return None
    return destino


def _leer_proyecto(uid):
    from rutas.trabajo import leer_proyecto
    ws = UserWorkspace.query.filter_by(usuario_id=uid).first()
    return ws, (leer_proyecto(ws) or {"files": {}, "folders": [], "git": {}}) if ws else None


def _marcador(texto):
    from rutas.archivos import MARCADOR
    if isinstance(texto, str) and texto.startswith("cc"):
        m = MARCADOR.match(texto)
        if m:
            partes = texto.split(":")
            return {"hash": m.group(1), "tipo": partes[3] if len(partes) > 4 else "", "bytes": int(partes[-1]) if partes[-1].isdigit() else 0}
    return None


def _tipo_texto(ruta):
    t, _ = mimetypes.guess_type(ruta)
    return t or "text/plain"


# --------------------------------------------------------------------------------------------- almacén ----
@bp.get("/api/admin/almacen")
@requiere_admin
def almacen_general():
    """Todas las cuentas con archivos guardados y cuánto ocupa cada una (para entrar a ver y borrar)."""
    from sqlalchemy import func
    subidos = dict(db.session.query(WorkspaceFile.usuario_id, func.count()).group_by(WorkspaceFile.usuario_id).all())
    pesos, cuantos = {}, {}
    b = _base()
    for zona in ("", "_fondos", "_avisos", "_cuarentena"):
        raiz = b / zona if zona else b
        if not raiz.exists():
            continue
        for carpeta in raiz.iterdir():
            if not carpeta.is_dir() or not carpeta.name.isdigit():
                continue
            uid = int(carpeta.name)
            for archivo in carpeta.rglob("*"):
                if archivo.is_file():
                    try:
                        pesos[uid] = pesos.get(uid, 0) + archivo.stat().st_size
                        cuantos[uid] = cuantos.get(uid, 0) + 1
                    except OSError:
                        pass
    ids = set(pesos) | set(subidos)
    usuarios = {u.id: u for u in User.query.filter(User.id.in_(list(ids) or [0])).all()}
    filas = [{"id": uid, "nombre": usuarios[uid].nombre, "email": usuarios[uid].email, "bytes": pesos.get(uid, 0),
              "archivos": cuantos.get(uid, 0), "subidos": subidos.get(uid, 0)} for uid in ids if uid in usuarios]
    filas.sort(key=lambda x: x["bytes"], reverse=True)
    return jsonify(cuentas=filas, total=sum(x["bytes"] for x in filas))


# --------------------------------------------------------------- explorador de la carpeta del almacén ----
ZONAS_NOMBRE = {"_cuarentena": "Cuarentena del antivirus", "_fondos": "Fondos propios (Premium)", "_avisos": "Adjuntos de avisos",
                "correos": "Correos guardados (modo sin servidor de correo)", "_versiones": "Versiones guardadas del proyecto"}


def _ruta_segura(rel):
    base = _base().resolve()
    rel = str(rel or "").strip().strip("/").replace("\\", "/")
    if any(p in ("..", "") for p in rel.split("/")) and rel:
        return None
    destino = (base / rel).resolve() if rel else base
    return destino if destino == base or base in destino.parents else None


@bp.get("/api/admin/almacen/explorar")
@requiere_admin
def explorar():
    """Lo que hay en una carpeta de backend/almacen_archivos (carpetas primero). Las carpetas con número son cuentas."""
    rel = request.args.get("ruta", "")
    carpeta = _ruta_segura(rel)
    if carpeta is None:
        return api_error("Ruta no válida.")
    if not carpeta.exists():
        if rel:
            return api_error("Esa carpeta ya no existe.", 404)
        return jsonify(ruta="", items=[], raiz=str(_base()))
    if not carpeta.is_dir():
        return api_error("Eso es un archivo, no una carpeta.")
    base = _base().resolve()
    nombres = {}
    numeros = [int(x.name) for x in carpeta.iterdir() if x.is_dir() and x.name.isdigit()]
    if numeros:
        nombres = {u.id: f"{u.nombre} · {u.email}" for u in User.query.filter(User.id.in_(numeros)).all()}
    items = []
    for x in carpeta.iterdir():
        try:
            st = x.stat()
        except OSError:
            continue
        es_dir = x.is_dir()
        peso, cuantos = st.st_size, 0
        if es_dir:
            peso = 0
            for y in x.rglob("*"):
                if y.is_file():
                    try:
                        peso += y.stat().st_size; cuantos += 1
                    except OSError:
                        pass
        nota = nombres.get(int(x.name)) if es_dir and x.name.isdigit() else ZONAS_NOMBRE.get(x.name)
        if not es_dir and x.name == "proyecto.json":
            nota = "Proyecto de Trabajo (la «nube» de la cuenta)"
        items.append({"nombre": x.name, "ruta": x.resolve().relative_to(base).as_posix(), "carpeta": es_dir, "bytes": peso, "archivos": cuantos,
                      "fecha": _iso_ts(st.st_mtime), "tipo": "" if es_dir else (mimetypes.guess_type(x.name)[0] or ""), "nota": nota or ""})
    items.sort(key=lambda i: (not i["carpeta"], i["nombre"].lower()))
    return jsonify(ruta=carpeta.relative_to(base).as_posix() if carpeta != base else "", items=items, raiz=str(_base()))


@bp.get("/api/admin/almacen/archivo")
@requiere_admin
def explorar_ver():
    """Abre un archivo del almacén: imágenes, video, audio, PDF y texto se ven aquí; lo demás se descarga. Nada se ejecuta."""
    destino = _ruta_segura(request.args.get("ruta", ""))
    if destino is None or not destino.is_file():
        return api_error("Ese archivo no existe.", 404)
    tipo = mimetypes.guess_type(destino.name)[0] or "application/octet-stream"
    if tipo.startswith("text/") or destino.suffix in (".json", ".eml", ".log", ".md", ".py", ".js", ".css", ".html", ".sql"):
        tipo = "text/plain"
    if "_cuarentena" in destino.parts:
        tipo = "application/octet-stream"   # lo bloqueado por el antivirus solo se descarga, nunca se muestra
    return _servir(destino, tipo, destino.name)


@bp.delete("/api/admin/almacen/archivo")
@requiere_admin
def explorar_borrar():
    """Borra archivos o carpetas del almacén ({rutas: [...]}). Si es un archivo subido de una cuenta, también sale de la base."""
    import shutil
    data = json_body()
    if isinstance(data, tuple):
        return data
    base = _base().resolve()
    borrados = 0
    for rel in (data.get("rutas") or [])[:200]:
        destino = _ruta_segura(rel)
        if destino is None or destino == base or not destino.exists():
            continue
        partes = destino.relative_to(base).parts
        if destino.is_dir():
            shutil.rmtree(destino, ignore_errors=True)
        else:
            if len(partes) == 3 and partes[0].isdigit() and len(partes[1]) == 2:   # <cuenta>/<ab>/<huella>: archivo subido
                uid, huella = int(partes[0]), partes[2]
                if WorkspaceFile.query.filter_by(usuario_id=uid, hash=huella).first():
                    _quitar_del_proyecto(uid, hash_=huella)
                    _borrar_subido(uid, huella)
            if "_cuarentena" in partes and destino.suffix == ".bin":
                destino.with_suffix(".json").unlink(missing_ok=True)
            destino.unlink(missing_ok=True)
        borrados += 1
    db.session.commit()
    return jsonify(ok=True, borrados=borrados)


@bp.get("/api/admin/usuarios/<int:uid>/almacen")
@requiere_admin
def almacen(uid):
    u = db.session.get(User, uid)
    if not u:
        return api_error("Esa cuenta no existe.", 404)
    ws, proyecto = _leer_proyecto(uid)
    archivos = (proyecto or {}).get("files") or {}
    usos = {}
    lista_proyecto = []
    for ruta, contenido in sorted(archivos.items()):
        m = _marcador(contenido)
        if m:
            usos.setdefault(m["hash"], []).append(ruta)
            lista_proyecto.append({"ruta": ruta, "binario": True, "hash": m["hash"], "tipo": m["tipo"], "bytes": m["bytes"]})
        else:
            texto = contenido if isinstance(contenido, str) else ""
            lista_proyecto.append({"ruta": ruta, "binario": False, "tipo": _tipo_texto(ruta), "bytes": len(texto.encode("utf-8", "ignore"))})
    adjuntos = {h for (h,) in Attachment.query.filter_by(usuario_id=uid).with_entities(Attachment.hash).all()}
    subidos = []
    for f in WorkspaceFile.query.filter_by(usuario_id=uid).order_by(WorkspaceFile.creado_en.desc()).all():
        subidos.append({"hash": f.hash, "tipo": f.tipo, "bytes": f.tamano, "creado": _iso(f.creado_en),
                        "usado_en": usos.get(f.hash, []), "adjunto": f.hash in adjuntos})
    otros = []
    foto = db.session.get(ProfilePhoto, uid)
    for zona, carpeta in _zonas(uid).items():
        if not carpeta.exists():
            continue
        for archivo in sorted(carpeta.rglob("*")):
            if not archivo.is_file():
                continue
            rel = archivo.relative_to(carpeta).as_posix()
            if zona == "cuenta" and (rel == "proyecto.json" or (len(archivo.parent.name) == 2 and archivo.parent.parent == carpeta)):
                continue   # el proyecto y los archivos subidos ya salen arriba
            que = {"cuenta": "Versión guardada del proyecto" if "_versiones" in rel else "Foto de perfil" if archivo.name.startswith("foto-") else "Archivo de la cuenta",
                   "fondos": "Fondo propio (Premium)", "avisos": "Adjunto de un aviso", "cuarentena": "Cuarentena (bloqueado por el antivirus)"}[zona]
            if zona == "cuarentena" and archivo.suffix == ".json":
                continue
            nombre = rel
            if zona == "cuarentena":
                try:
                    nombre = json.loads(archivo.with_suffix(".json").read_text(encoding="utf-8")).get("nombre") or rel
                except (OSError, ValueError):
                    pass
            st = archivo.stat()
            otros.append({"zona": zona, "ref": rel, "nombre": nombre, "que": que, "bytes": st.st_size, "fecha": _iso_ts(st.st_mtime),
                          "en_uso": bool(foto and archivo.name.startswith(f"foto-{foto.hash}"))})
    total = sum(x["bytes"] for x in lista_proyecto if not x["binario"]) + sum(x["bytes"] for x in subidos) + sum(x["bytes"] for x in otros)
    return jsonify(usuario={"id": u.id, "nombre": u.nombre, "email": u.email}, proyecto=lista_proyecto, subidos=subidos, otros=otros,
                   total=total, actualizado=_iso(ws.actualizado_en) if ws else None)


def _servir(ruta, tipo, nombre):
    seguro = tipo in SEGUROS
    r = send_file(ruta, mimetype=tipo if seguro else "application/octet-stream", as_attachment=not seguro, download_name=nombre, max_age=0)
    r.headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; sandbox"
    r.headers["X-Content-Type-Options"] = "nosniff"
    r.headers["Cache-Control"] = "no-store"
    return r


@bp.get("/api/admin/usuarios/<int:uid>/almacen/ver")
@requiere_admin
def ver_archivo(uid):
    """Ver o descargar un archivo del almacén de la cuenta. zona = proyecto | subido | cuenta | fondos | avisos | cuarentena."""
    zona, ref = request.args.get("zona", ""), request.args.get("ref", "")
    if zona == "proyecto":
        _ws, proyecto = _leer_proyecto(uid)
        contenido = ((proyecto or {}).get("files") or {}).get(ref)
        if contenido is None:
            return api_error("Ese archivo ya no está en el proyecto.", 404)
        m = _marcador(contenido)
        if not m:
            return jsonify(ruta=ref, texto=contenido[:400_000], cortado=len(contenido) > 400_000)
        zona, ref = "subido", m["hash"]
    if zona == "subido":
        from rutas.archivos import _ruta
        f = WorkspaceFile.query.filter_by(usuario_id=uid, hash=ref).first()
        if not f or not _ruta(uid, ref).exists():
            return api_error("Ese archivo ya no está en el disco.", 404)
        return _servir(_ruta(uid, ref), f.tipo, request.args.get("nombre") or ref[:12])
    carpeta = _zonas(uid).get(zona)
    destino = _dentro(carpeta, ref) if carpeta else None
    if not destino or not destino.is_file():
        return api_error("Ese archivo ya no existe.", 404)
    tipo = "application/octet-stream" if zona == "cuarentena" else (mimetypes.guess_type(destino.name)[0] or "application/octet-stream")
    if zona == "cuenta" and destino.name.startswith("foto-"):
        foto = db.session.get(ProfilePhoto, uid)
        tipo = foto.tipo if foto and destino.name.startswith(f"foto-{foto.hash}") else tipo
    return _servir(destino, tipo, destino.name)


def _quitar_del_proyecto(uid, rutas=None, hash_=None):
    """Quita del proyecto de Trabajo las rutas dadas (o las que usan ese archivo subido). Devuelve cuántas quitó."""
    from rutas.trabajo import _escribir_proyecto, dueno_de
    ws, proyecto = _leer_proyecto(uid)
    if not ws or not proyecto:
        return 0
    files = proyecto.setdefault("files", {})
    quitar = set(rutas or ())
    if hash_:
        quitar |= {r for r, t in files.items() if (_marcador(t) or {}).get("hash") == hash_}
    # una carpeta: todo lo que tiene adentro
    for r in list(quitar):
        if r.endswith("/") or r in (proyecto.get("folders") or []):
            base = r.rstrip("/") + "/"
            quitar |= {x for x in files if x.startswith(base)}
            proyecto["folders"] = [f for f in proyecto.get("folders") or [] if not (f == r.rstrip("/") or f.startswith(base))]
    n = 0
    for r in quitar:
        if r in files:
            del files[r]
            n += 1
    if n or quitar:
        u = db.session.get(User, uid)
        _escribir_proyecto(uid, {**proyecto, "_dueno": dueno_de(u)})
        ws.actualizado_en = utcnow()
    return n


def _borrar_subido(uid, huella):
    from rutas.archivos import _ruta
    WorkspaceFile.query.filter_by(usuario_id=uid, hash=huella).delete()
    Attachment.query.filter_by(usuario_id=uid, hash=huella).delete()
    try:
        _ruta(uid, huella).unlink()
    except OSError:
        pass


@bp.delete("/api/admin/usuarios/<int:uid>/almacen")
@requiere_admin
def borrar_archivo(uid):
    data = json_body()
    if isinstance(data, tuple):
        return data
    zona, refs = str(data.get("zona") or ""), data.get("refs") or ([data["ref"]] if data.get("ref") else [])
    refs = [str(r) for r in refs if str(r).strip()][:500]
    if not refs:
        return api_error("No elegiste ningún archivo.")
    borrados = 0
    if zona == "proyecto":
        _ws, proyecto = _leer_proyecto(uid)
        files = ((proyecto or {}).get("files") or {})
        huellas = {(_marcador(files.get(r)) or {}).get("hash") for r in refs} - {None}
        borrados = _quitar_del_proyecto(uid, rutas=refs)
        # si el binario ya no lo usa nada más (ni el proyecto ni un adjunto), se borra del disco también
        _ws, despues = _leer_proyecto(uid)
        usados = {(_marcador(t) or {}).get("hash") for t in ((despues or {}).get("files") or {}).values()}
        adj = {h for (h,) in Attachment.query.filter_by(usuario_id=uid).with_entities(Attachment.hash).all()}
        for h in huellas - usados - adj:
            _borrar_subido(uid, h)
    elif zona == "subido":
        for h in refs:
            _quitar_del_proyecto(uid, hash_=h)
            _borrar_subido(uid, h)
            borrados += 1
    elif zona in _zonas(uid):
        carpeta = _zonas(uid)[zona]
        for ref in refs:
            destino = _dentro(carpeta, ref)
            if not destino or not destino.is_file():
                continue
            if zona == "cuenta" and destino.name == "proyecto.json":
                continue
            if zona == "cuenta" and destino.name.startswith("foto-"):
                foto = db.session.get(ProfilePhoto, uid)
                if foto and destino.name.startswith(f"foto-{foto.hash}"):
                    db.session.delete(foto)   # sin foto: vuelve a la inicial del nombre
            if zona == "fondos":
                p = Profile.query.filter_by(usuario_id=uid).first()
                if p and p.fondo and p.fondo.split("|")[0] == destino.name:
                    p.fondo = None
            if zona == "cuarentena":
                _marcar_eliminado(uid, destino.stem)
                destino.with_suffix(".json").unlink(missing_ok=True)
            destino.unlink(missing_ok=True)
            borrados += 1
    else:
        return api_error("Zona no válida.")
    db.session.commit()
    return jsonify(ok=True, borrados=borrados)


# ------------------------------------------------------------------------------------- papelera de virus ----
def _marcar_eliminado(uid, token):
    """El aviso sigue (cuenta para el historial de la persona), pero ya no tiene archivo que restaurar."""
    for inc in Incidente.query.filter_by(usuario_id=uid, cuarentena=token).all():
        inc.cuarentena = None
        db.session.add(MensajeIncidente(incidente_id=inc.id, autor="admin",
                                        texto=f"El archivo «{inc.archivo_nombre or 'archivo'}» se eliminó definitivamente del servidor (estaba en cuarentena por el antivirus)."))


def _cuarentenas():
    raiz = _base() / "_cuarentena"
    if not raiz.exists():
        return []
    salida = []
    tokens = {}
    for carpeta in raiz.iterdir():
        if not carpeta.is_dir() or not carpeta.name.isdigit():
            continue
        uid = int(carpeta.name)
        for b in carpeta.glob("*.bin"):
            try:
                meta = json.loads(b.with_suffix(".json").read_text(encoding="utf-8"))
            except (OSError, ValueError):
                meta = {}
            st = b.stat()
            salida.append({"usuario_id": uid, "token": b.stem, "nombre": meta.get("nombre") or b.name, "origen": meta.get("origen") or "",
                           "sha256": meta.get("sha256") or "", "bytes": st.st_size, "fecha": _iso_ts(meta.get("creado") or st.st_mtime),
                           "vence": _iso_ts((meta.get("creado") or st.st_mtime) + 24 * 3600)})
            tokens[b.stem] = salida[-1]
    if tokens:
        for inc in Incidente.query.filter(Incidente.cuarentena.in_(list(tokens))).all():
            x = tokens.get(inc.cuarentena)
            if x:
                x.update(incidente=inc.id, motivo=inc.motivo, gravedad=inc.gravedad, estado=inc.estado)
        nombres = {u.id: (u.nombre, u.email) for u in User.query.filter(User.id.in_({x["usuario_id"] for x in salida})).all()}
        for x in salida:
            x["usuario"], x["email"] = nombres.get(x["usuario_id"], ("(cuenta borrada)", ""))
    salida.sort(key=lambda x: x["fecha"] or "", reverse=True)
    return salida


@bp.get("/api/admin/papelera")
@requiere_admin
def papelera():
    lista = _cuarentenas()
    return jsonify(archivos=lista, total=sum(x["bytes"] for x in lista))


@bp.delete("/api/admin/papelera")
@requiere_admin
def vaciar_papelera():
    """Elimina para siempre los virus elegidos ({items: [{usuario_id, token}]}) o todos ({todos: true})."""
    data = json_body()
    if isinstance(data, tuple):
        return data
    elegir = None if data.get("todos") else {(int(x.get("usuario_id", 0)), str(x.get("token", ""))) for x in (data.get("items") or []) if isinstance(x, dict)}
    n = 0
    for x in _cuarentenas():
        if elegir is not None and (x["usuario_id"], x["token"]) not in elegir:
            continue
        carpeta = _base() / "_cuarentena" / str(x["usuario_id"])
        _marcar_eliminado(x["usuario_id"], x["token"])
        for ext in (".bin", ".json"):
            (carpeta / f"{x['token']}{ext}").unlink(missing_ok=True)
        n += 1
    db.session.commit()
    return jsonify(ok=True, eliminados=n)


@bp.delete("/api/admin/incidentes/<int:iid>/archivo")
@requiere_admin
def borrar_virus_incidente(iid):
    """Desde el aviso: elimina para siempre el archivo en cuarentena (el aviso se queda)."""
    inc = db.session.get(Incidente, iid)
    if not inc or not inc.cuarentena:
        return api_error("Este aviso no tiene archivo en cuarentena.", 404)
    carpeta = _base() / "_cuarentena" / str(inc.usuario_id)
    token = inc.cuarentena
    _marcar_eliminado(inc.usuario_id, token)
    for ext in (".bin", ".json"):
        (carpeta / f"{token}{ext}").unlink(missing_ok=True)
    db.session.commit()
    return jsonify(ok=True)

