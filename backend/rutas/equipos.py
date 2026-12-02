"""Equipos: programar en grupo como en GitHub, con repositorios alojados en CódigoCamp.

  · Equipos con miembros e invitaciones (dueño, editor, lector).
  · Repositorios Git de verdad: se clonan y se envían con el Git de Trabajo, con el de tu computador (Conector),
    un editor profesional o GitHub Desktop:   git clone <dirección>/git/<equipo>/<repo>.git
    Desde fuera del navegador Git pide usuario y contraseña: tu correo y una «clave de Git» (Equipos → Claves).
  · Ver el código, las ramas y los commits con sus cambios; descargar en .zip.
  · Tareas (tablero pendiente / en curso / hecha), solicitudes de cambio (pull requests) con revisión y fusión,
    y la actividad del equipo (quién envió qué).
"""
import hashlib
import io
import re
import secrets
from datetime import timedelta

from flask import Blueprint, Response, current_app, jsonify, request, send_file
from flask_login import current_user, login_required
from sqlalchemy import func

from models import (ActividadEquipo, ClaveGit, ComentarioEquipo, Equipo, EquipoMiembro, MensajeEquipo, Profile, RepoEquipo,
                    SolicitudCambio, TareaEquipo, User, db, utcnow)
from servicios import repos_equipo as R
from utilidades import api_error, client_ip, json_body, parse_integer, too_many

bp = Blueprint("equipos", __name__)

MAX_EQUIPOS = 30
ROLES = ("dueno", "editor", "lector")
ESTADOS_TAREA = ("pendiente", "en_curso", "hecha")
ETIQUETAS = ("", "error", "mejora", "idea", "duda", "docs")
NOMBRE_REPO = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,59}$")
NOMBRE_RAMA = re.compile(r"^(?!.*\.\.)(?!/)(?!.*/$)(?!.*\.lock$)[A-Za-z0-9._/-]{1,120}$")


class No(Exception):
    def __init__(self, mensaje, estado=400):
        super().__init__(mensaje)
        self.mensaje, self.estado = mensaje, estado


@bp.errorhandler(No)
def _no(error):
    return api_error(error.mensaje, error.estado)


@bp.errorhandler(R.ErrorRepo)
def _error_repo(error):
    return api_error(str(error), 400)


# ------------------------------------------------------------------------------------------------ ayudas ----
def _persona(uid, cache=None):
    if cache is not None and uid in cache:
        return cache[uid]
    from rutas.cosmeticos import foto_url
    u = db.session.get(User, uid) if uid else None
    p = Profile.query.filter_by(usuario_id=uid).first() if uid else None
    dato = {"id": uid, "nombre": u.nombre if u else "Alguien", "alias": p.alias if p else None, "avatar": p.avatar if p else None,
            "foto": foto_url(uid) if uid else None}
    if cache is not None:
        cache[uid] = dato
    return dato


def _miembro(eid, uid):
    return EquipoMiembro.query.filter_by(equipo_id=eid, usuario_id=uid).first()


def _equipo(eid, rol_minimo="lector", uid=None):
    """El equipo y tu membresía. Si no eres miembro activo, 404 (no se revela que existe)."""
    uid = uid or current_user.id
    e = db.session.get(Equipo, eid)
    m = _miembro(eid, uid) if e else None
    if not e or not m or m.estado != "activo":
        raise No("No encontramos ese equipo.", 404)
    if ROLES.index(m.rol) > ROLES.index(rol_minimo):
        raise No({"editor": "Solo el dueño o los editores pueden hacer eso.", "dueno": "Solo el dueño del equipo puede hacer eso."}[rol_minimo], 403)
    return e, m


def _repo(e, rid):
    r = RepoEquipo.query.filter_by(id=rid, equipo_id=e.id).first()
    if not r:
        raise No("No encontramos ese repositorio.", 404)
    return r


def _git(r):
    return R.abrir(R.ruta_repo(current_app, r.equipo_id, r.id))


def _base():
    return request.host_url.rstrip("/")


def _limites_de(dueno_id):
    from servicios.premium import limites_equipo
    l = limites_equipo(dueno_id)
    return {"miembros": l["miembros"], "repos": l["repos"], "repo_mb": l["repo_mb"]}


def url_repo(r):
    return f"{_base()}/git/{r.equipo_id}/{r.nombre}.git"


def actividad(eid, tipo, texto, uid=None, **datos):
    db.session.add(ActividadEquipo(equipo_id=eid, usuario_id=uid if uid is not None else current_user.id, tipo=tipo, texto=texto[:300], datos=datos))


def _avisar(uids, titulo, cuerpo, url="/pages/trabajo.html#equipo"):
    from rutas.social import avisar
    for uid in set(uids):
        if uid and uid != getattr(current_user, "id", None):
            avisar(uid, titulo, cuerpo, url)


def _activos(eid):
    return [m.usuario_id for m in EquipoMiembro.query.filter_by(equipo_id=eid, estado="activo")]


def _iso(fecha):
    return fecha.isoformat() if fecha else None


def _item_repo(r, abiertas=None):
    item = {"id": r.id, "nombre": r.nombre, "descripcion": r.descripcion, "protegida": r.protegida, "url": url_repo(r),
            "actualizado": _iso(r.actualizado_en), "vacio": True, "rama": "main", "ramas": 0, "ultimo": None,
            "solicitudes": abiertas.get(r.id, 0) if abiertas is not None else 0}
    try:
        g = _git(r)
        item["vacio"] = R.vacio(g)
        if not item["vacio"]:
            lista = R.ramas(g)
            item.update(rama=R.rama_defecto(g), ramas=len(lista))
            ultimo = R.commits(g, item["rama"], 1)
            item["ultimo"] = ultimo[0] if ultimo else None
    except R.ErrorRepo:
        item["roto"] = True
    return item


# ----------------------------------------------------------------------------------------------- equipos ----
@bp.get("/api/equipos/")
@login_required
def mis_equipos():
    filas = EquipoMiembro.query.filter_by(usuario_id=current_user.id).all()
    equipos, invitaciones = [], []
    for m in filas:
        e = db.session.get(Equipo, m.equipo_id)
        if not e:
            continue
        base = {"id": e.id, "nombre": e.nombre, "emoji": e.emoji, "descripcion": e.descripcion}
        if m.estado == "invitado":
            invitaciones.append({**base, "por": _persona(m.invitado_por) if m.invitado_por else None})
        else:
            base.update(rol=m.rol, miembros=EquipoMiembro.query.filter_by(equipo_id=e.id, estado="activo").count(),
                        repos=RepoEquipo.query.filter_by(equipo_id=e.id).count(),
                        tareas=TareaEquipo.query.filter(TareaEquipo.equipo_id == e.id, TareaEquipo.estado != "hecha").count(),
                        mis_tareas=TareaEquipo.query.filter(TareaEquipo.equipo_id == e.id, TareaEquipo.estado != "hecha", TareaEquipo.asignado_id == current_user.id).count())
            equipos.append(base)
    equipos.sort(key=lambda x: x["nombre"].lower())
    claves = ClaveGit.query.filter_by(usuario_id=current_user.id).count()
    return jsonify(equipos=equipos, invitaciones=invitaciones, claves=claves, correo=current_user.email, base=_base())


@bp.post("/api/equipos/")
@login_required
def crear_equipo():
    data = json_body()
    if not isinstance(data, dict):
        return data
    nombre = str(data.get("nombre") or "").strip()[:60]
    if len(nombre) < 2:
        return api_error("Ponle un nombre a tu equipo (mínimo 2 letras).")
    from servicios.premium import es_premium, limites_equipo
    propios = limites_equipo(current_user.id)["propios"]
    if Equipo.query.filter_by(dueno_id=current_user.id).count() >= propios:
        return api_error(f"Puedes ser dueño de hasta {propios} equipo{'s' if propios != 1 else ''}." + ("" if es_premium(current_user.id) else " Con Premium 👑 puedes crear más."), 402 if not es_premium(current_user.id) else 400)
    if EquipoMiembro.query.filter_by(usuario_id=current_user.id, estado="activo").count() >= MAX_EQUIPOS:
        return api_error(f"Ya estás en {MAX_EQUIPOS} equipos.")
    if too_many(f"equipo-crear:{current_user.id}", 10, 3600):
        return api_error("Creaste muchos equipos seguidos. Espera un rato.", 429)
    e = Equipo(nombre=nombre, descripcion=str(data.get("descripcion") or "").strip()[:300], emoji=(str(data.get("emoji") or "🚀").strip() or "🚀")[:8],
               dueno_id=current_user.id)
    db.session.add(e)
    db.session.flush()
    db.session.add(EquipoMiembro(equipo_id=e.id, usuario_id=current_user.id, rol="dueno", estado="activo"))
    actividad(e.id, "equipo", f"creó el equipo «{nombre}»")
    db.session.commit()
    return jsonify(id=e.id), 201


@bp.get("/api/equipos/<int:eid>")
@login_required
def ver_equipo(eid):
    e, m = _equipo(eid)
    cache = {}
    miembros = []
    for x in EquipoMiembro.query.filter_by(equipo_id=eid).order_by(EquipoMiembro.creado_en):
        if x.estado != "activo" and m.rol != "dueno" and x.usuario_id != current_user.id:
            continue
        miembros.append({**_persona(x.usuario_id, cache), "rol": x.rol, "estado": x.estado,
                         "tareas": TareaEquipo.query.filter(TareaEquipo.equipo_id == eid, TareaEquipo.asignado_id == x.usuario_id, TareaEquipo.estado != "hecha").count()})
    miembros.sort(key=lambda p: (p["estado"] != "activo", ROLES.index(p["rol"]), p["nombre"].lower()))
    abiertas = dict(db.session.query(SolicitudCambio.repo_id, func.count()).join(RepoEquipo, RepoEquipo.id == SolicitudCambio.repo_id)
                    .filter(RepoEquipo.equipo_id == eid, SolicitudCambio.estado == "abierta").group_by(SolicitudCambio.repo_id).all())
    repos = [_item_repo(r, abiertas) for r in RepoEquipo.query.filter_by(equipo_id=eid).order_by(RepoEquipo.actualizado_en.desc())]
    return jsonify(equipo={"id": e.id, "nombre": e.nombre, "descripcion": e.descripcion, "emoji": e.emoji, "dueno_id": e.dueno_id, "creado": _iso(e.creado_en)},
                   mi_rol=m.rol, yo=current_user.id, miembros=miembros, repos=repos,
                   tareas=TareaEquipo.query.filter(TareaEquipo.equipo_id == eid, TareaEquipo.estado != "hecha").count(),
                   solicitudes=sum(abiertas.values()), base=_base(), correo=current_user.email,
                   limites=_limites_de(e.dueno_id))


@bp.patch("/api/equipos/<int:eid>")
@login_required
def editar_equipo(eid):
    e, _ = _equipo(eid, "dueno")
    data = json_body()
    if not isinstance(data, dict):
        return data
    if "nombre" in data:
        nombre = str(data["nombre"] or "").strip()[:60]
        if len(nombre) < 2:
            return api_error("El nombre necesita al menos 2 letras.")
        e.nombre = nombre
    if "descripcion" in data:
        e.descripcion = str(data["descripcion"] or "").strip()[:300]
    if "emoji" in data:
        e.emoji = (str(data["emoji"] or "🚀").strip() or "🚀")[:8]
    db.session.commit()
    return jsonify(ok=True)


@bp.delete("/api/equipos/<int:eid>")
@login_required
def borrar_equipo(eid):
    e, _ = _equipo(eid, "dueno")
    data = request.get_json(silent=True) or {}
    if str(data.get("confirmar") or "").strip() != e.nombre:
        return api_error(f"Para borrar el equipo escribe su nombre exacto: {e.nombre}")
    for r in RepoEquipo.query.filter_by(equipo_id=eid):
        R.mover_a_borrados(current_app, R.ruta_repo(current_app, eid, r.id))
    db.session.delete(e)
    db.session.commit()
    return jsonify(ok=True)


def _buscar_persona(texto):
    texto = str(texto or "").strip().lstrip("@")
    if not texto:
        return None
    p = Profile.query.filter(func.lower(Profile.alias) == texto.lower()).first() or Profile.query.filter(func.upper(Profile.codigo) == texto.upper()).first()
    if p:
        return p.usuario_id
    u = User.query.filter(func.lower(User.email) == texto.lower()).first()
    if u:
        perfil = Profile.query.filter_by(usuario_id=u.id).first()
        if perfil is None or perfil.buscable_correo:
            return u.id
    return None


@bp.post("/api/equipos/<int:eid>/invitar")
@login_required
def invitar(eid):
    e, m = _equipo(eid, "editor")
    data = json_body()
    if not isinstance(data, dict):
        return data
    uid = parse_integer(data.get("usuario_id"), 0) or _buscar_persona(data.get("quien"))
    if not uid or not db.session.get(User, uid):
        return api_error("No encontramos a esa persona. Escribe su @alias, su código de amigo o su correo.")
    if uid == current_user.id:
        return api_error("Ya estás en el equipo 😄")
    from servicios.premium import limites_equipo
    tope_m = limites_equipo(e.dueno_id)["miembros"]
    if EquipoMiembro.query.filter_by(equipo_id=eid).count() >= tope_m:
        return api_error(f"Este equipo puede tener hasta {tope_m} personas." + (" Si el dueño es Premium 👑, pueden ser más." if tope_m < 100 else ""))
    if too_many(f"equipo-invitar:{current_user.id}", 40, 3600):
        return api_error("Enviaste muchas invitaciones. Espera un rato.", 429)
    rol = data.get("rol") if data.get("rol") in ("editor", "lector") else "editor"
    if m.rol != "dueno":
        rol = "editor" if rol == "editor" else "lector"
    existe = _miembro(eid, uid)
    if existe:
        return api_error("Esa persona ya está en el equipo." if existe.estado == "activo" else "Ya la invitaste: falta que acepte.")
    db.session.add(EquipoMiembro(equipo_id=eid, usuario_id=uid, rol=rol, estado="invitado", invitado_por=current_user.id))
    actividad(eid, "miembro", f"invitó a {_persona(uid)['nombre']} como {'editor' if rol == 'editor' else 'lector'}")
    db.session.commit()
    _avisar([uid], f"{e.emoji} Te invitaron a «{e.nombre}»", f"{current_user.nombre} quiere programar contigo en equipo.")
    return jsonify(ok=True), 201


@bp.post("/api/equipos/<int:eid>/responder")
@login_required
def responder_invitacion(eid):
    m = _miembro(eid, current_user.id)
    e = db.session.get(Equipo, eid)
    if not m or not e or m.estado != "invitado":
        return api_error("Esa invitación ya no existe.", 404)
    data = request.get_json(silent=True) or {}
    if data.get("aceptar"):
        if EquipoMiembro.query.filter_by(usuario_id=current_user.id, estado="activo").count() >= MAX_EQUIPOS:
            return api_error(f"Ya estás en {MAX_EQUIPOS} equipos.")
        m.estado = "activo"
        m.creado_en = utcnow()
        actividad(eid, "miembro", "se unió al equipo 🎉")
        _avisar([e.dueno_id, m.invitado_por], f"{e.emoji} {current_user.nombre} se unió", f"Ya es parte de «{e.nombre}».")
    else:
        db.session.delete(m)
    db.session.commit()
    return jsonify(ok=True)


@bp.patch("/api/equipos/<int:eid>/miembros/<int:uid>")
@login_required
def cambiar_rol(eid, uid):
    e, _ = _equipo(eid, "dueno")
    x = _miembro(eid, uid)
    data = request.get_json(silent=True) or {}
    if not x or uid == current_user.id:
        return api_error("No puedes cambiar ese rol.")
    rol = data.get("rol")
    if rol == "dueno":
        if x.estado != "activo":
            return api_error("Solo puedes pasarle el equipo a alguien que ya aceptó.")
        yo = _miembro(eid, current_user.id)
        yo.rol, x.rol, e.dueno_id = "editor", "dueno", uid
        actividad(eid, "miembro", f"le pasó el equipo a {_persona(uid)['nombre']} 👑")
    elif rol in ("editor", "lector"):
        x.rol = rol
    else:
        return api_error("Rol no válido.")
    db.session.commit()
    return jsonify(ok=True)


@bp.delete("/api/equipos/<int:eid>/miembros/<int:uid>")
@login_required
def quitar_miembro(eid, uid):
    if uid == current_user.id:     # salir del equipo
        e, m = _equipo(eid)
        if m.rol == "dueno":
            return api_error("Eres el dueño: pásale el equipo a otra persona (Miembros → 👑) o bórralo.")
        db.session.delete(m)
        actividad(eid, "miembro", "salió del equipo")
        TareaEquipo.query.filter_by(equipo_id=eid, asignado_id=uid).update({"asignado_id": None})
        db.session.commit()
        return jsonify(ok=True)
    e, _ = _equipo(eid, "dueno")
    x = _miembro(eid, uid)
    if not x:
        return api_error("Esa persona no está en el equipo.", 404)
    nombre = _persona(uid)["nombre"]
    db.session.delete(x)
    TareaEquipo.query.filter_by(equipo_id=eid, asignado_id=uid).update({"asignado_id": None})
    actividad(eid, "miembro", f"sacó a {nombre} del equipo" if x.estado == "activo" else f"canceló la invitación de {nombre}")
    db.session.commit()
    return jsonify(ok=True)


@bp.get("/api/equipos/<int:eid>/actividad")
@login_required
def ver_actividad(eid):
    _equipo(eid)
    cache = {}
    filas = ActividadEquipo.query.filter_by(equipo_id=eid).order_by(ActividadEquipo.id.desc()).limit(80).all()
    return jsonify(actividad=[{"id": a.id, "tipo": a.tipo, "texto": a.texto, "datos": a.datos or {}, "fecha": _iso(a.creado_en),
                               "quien": _persona(a.usuario_id, cache) if a.usuario_id else None} for a in filas])


# ---------------------------------------------------------------------------------------------- claves Git ----
@bp.get("/api/equipos/claves")
@login_required
def mis_claves():
    filas = ClaveGit.query.filter_by(usuario_id=current_user.id).order_by(ClaveGit.id.desc()).all()
    return jsonify(correo=current_user.email, claves=[{"id": c.id, "nombre": c.nombre, "final": c.final, "creada": _iso(c.creado_en), "usada": _iso(c.usado_en)} for c in filas])


@bp.post("/api/equipos/claves")
@login_required
def crear_clave():
    data = request.get_json(silent=True) or {}
    if ClaveGit.query.filter_by(usuario_id=current_user.id).count() >= 10:
        return api_error("Tienes 10 claves: borra alguna que ya no uses.")
    if too_many(f"clavegit:{current_user.id}", 10, 3600):
        return api_error("Creaste muchas claves seguidas. Espera un rato.", 429)
    clave = "ccg_" + secrets.token_urlsafe(24)
    db.session.add(ClaveGit(usuario_id=current_user.id, nombre=(str(data.get("nombre") or "Mi computador").strip() or "Mi computador")[:40],
                            huella=hashlib.sha256(clave.encode()).hexdigest(), final=clave[-4:]))
    db.session.commit()
    return jsonify(clave=clave, usuario=current_user.email), 201


@bp.delete("/api/equipos/claves/<int:cid>")
@login_required
def borrar_clave(cid):
    c = ClaveGit.query.filter_by(id=cid, usuario_id=current_user.id).first()
    if not c:
        return api_error("Esa clave no existe.", 404)
    db.session.delete(c)
    db.session.commit()
    return jsonify(ok=True)


# ---------------------------------------------------------------------------------------------- repositorios ----
@bp.post("/api/equipos/<int:eid>/repos")
@login_required
def crear_repo(eid):
    e, _ = _equipo(eid, "editor")
    data = json_body()
    if not isinstance(data, dict):
        return data
    nombre = re.sub(r"\s+", "-", str(data.get("nombre") or "").strip())[:60]
    if nombre.lower().endswith(".git"):
        nombre = nombre[:-4]
    if not NOMBRE_REPO.fullmatch(nombre):
        return api_error("Nombre no válido: usa letras, números, guiones, puntos o _ (por ejemplo «tienda-web»).")
    if RepoEquipo.query.filter(RepoEquipo.equipo_id == eid, func.lower(RepoEquipo.nombre) == nombre.lower()).first():
        return api_error("Ya hay un repositorio con ese nombre en el equipo.")
    from servicios.premium import es_premium, limites_equipo
    tope = limites_equipo(e.dueno_id)["repos"]
    if RepoEquipo.query.filter_by(equipo_id=eid).count() >= tope:
        return api_error(f"Este equipo puede tener hasta {tope} repositorios." + ("" if es_premium(e.dueno_id) else " Si el dueño es Premium 👑, pueden tener más."))
    r = RepoEquipo(equipo_id=eid, nombre=nombre, descripcion=str(data.get("descripcion") or "").strip()[:300], creado_por=current_user.id,
                   protegida=bool(data.get("protegida")))
    db.session.add(r)
    db.session.flush()
    R.crear(R.ruta_repo(current_app, eid, r.id), nombre, r.descripcion, (current_user.nombre, current_user.email), con_readme=data.get("readme", True) is not False)
    actividad(eid, "repo", f"creó el repositorio {nombre}", repo=r.id)
    db.session.commit()
    return jsonify(repo=_item_repo(r)), 201


@bp.patch("/api/equipos/<int:eid>/repos/<int:rid>")
@login_required
def editar_repo(eid, rid):
    e, m = _equipo(eid, "editor")
    r = _repo(e, rid)
    data = json_body()
    if not isinstance(data, dict):
        return data
    if "descripcion" in data:
        r.descripcion = str(data["descripcion"] or "").strip()[:300]
    if "protegida" in data:
        if m.rol != "dueno":
            return api_error("Solo el dueño puede proteger o desproteger la rama principal.", 403)
        r.protegida = bool(data["protegida"])
        actividad(eid, "repo", f"{'protegió' if r.protegida else 'desprotegió'} la rama principal de {r.nombre}", repo=r.id)
    if "nombre" in data and data["nombre"] != r.nombre:
        if m.rol != "dueno":
            return api_error("Solo el dueño puede cambiar el nombre.", 403)
        nombre = re.sub(r"\s+", "-", str(data["nombre"] or "").strip())[:60]
        if not NOMBRE_REPO.fullmatch(nombre) or RepoEquipo.query.filter(RepoEquipo.equipo_id == eid, RepoEquipo.id != rid, func.lower(RepoEquipo.nombre) == nombre.lower()).first():
            return api_error("Ese nombre no es válido o ya existe.")
        actividad(eid, "repo", f"le cambió el nombre a {r.nombre} → {nombre} (actualiza la dirección: git remote set-url origin …)", repo=r.id)
        r.nombre = nombre
    db.session.commit()
    return jsonify(repo=_item_repo(r))


@bp.delete("/api/equipos/<int:eid>/repos/<int:rid>")
@login_required
def borrar_repo(eid, rid):
    e, _ = _equipo(eid, "dueno")
    r = _repo(e, rid)
    data = request.get_json(silent=True) or {}
    if str(data.get("confirmar") or "").strip() != r.nombre:
        return api_error(f"Para borrarlo escribe su nombre exacto: {r.nombre}")
    R.mover_a_borrados(current_app, R.ruta_repo(current_app, eid, rid))
    actividad(eid, "repo", f"borró el repositorio {r.nombre}")
    db.session.delete(r)
    db.session.commit()
    return jsonify(ok=True)


@bp.get("/api/equipos/<int:eid>/repos/<int:rid>")
@login_required
def ver_repo(eid, rid):
    e, m = _equipo(eid)
    r = _repo(e, rid)
    g = _git(r)
    rama = request.args.get("rama") or None
    datos = R.arbol(g, rama, request.args.get("ruta", ""))
    return jsonify(repo=_item_repo(r), ramas=R.ramas(g), rama=rama or R.rama_defecto(g), mi_rol=m.rol, **datos)


@bp.get("/api/equipos/<int:eid>/repos/<int:rid>/archivo")
@login_required
def ver_archivo(eid, rid):
    e, _ = _equipo(eid)
    r = _repo(e, rid)
    info, datos = R.archivo(_git(r), request.args.get("rama") or None, request.args.get("ruta", ""))
    if request.args.get("descargar"):
        return send_file(io.BytesIO(datos), as_attachment=True, download_name=info["ruta"].split("/")[-1] or "archivo")
    return jsonify(info)


@bp.get("/api/equipos/<int:eid>/repos/<int:rid>/commits")
@login_required
def ver_commits(eid, rid):
    e, _ = _equipo(eid)
    r = _repo(e, rid)
    limite = min(max(parse_integer(request.args.get("limite"), 30), 1), 100)
    lista = R.commits(_git(r), request.args.get("rama") or None, limite + 1, parse_integer(request.args.get("saltar"), 0), request.args.get("ruta") or None)
    return jsonify(commits=lista[:limite], hay_mas=len(lista) > limite)


@bp.get("/api/equipos/<int:eid>/repos/<int:rid>/commits/<sha>")
@login_required
def ver_commit(eid, rid, sha):
    e, _ = _equipo(eid)
    r = _repo(e, rid)
    return jsonify(R.detalle_commit(_git(r), sha))


@bp.get("/api/equipos/<int:eid>/repos/<int:rid>/comparar")
@login_required
def comparar(eid, rid):
    e, _ = _equipo(eid)
    r = _repo(e, rid)
    g = _git(r)
    return jsonify(R.comparar(g, request.args.get("destino") or R.rama_defecto(g), request.args.get("origen", "")))


@bp.get("/api/equipos/<int:eid>/repos/<int:rid>/zip")
@login_required
def descargar_zip(eid, rid):
    e, _ = _equipo(eid)
    r = _repo(e, rid)
    rama = request.args.get("rama") or None
    datos = R.zip_de(_git(r), rama, r.nombre)
    return send_file(io.BytesIO(datos), as_attachment=True, download_name=f"{r.nombre}.zip", mimetype="application/zip")


@bp.post("/api/equipos/<int:eid>/repos/<int:rid>/subir")
@login_required
def subir_archivos(eid, rid):
    """Sube archivos de Trabajo (o de la carpeta de tu equipo) como un commit, igual que «Subir archivos» de GitHub."""
    import base64
    e, m = _equipo(eid, "editor")
    r = _repo(e, rid)
    data = json_body()
    if not isinstance(data, dict):
        return data
    archivos = data.get("archivos")
    if not isinstance(archivos, dict) or not archivos:
        return api_error("No llegaron archivos.")
    if len(archivos) > 3000:
        return api_error("Son demasiados archivos (máximo 3000). Sube la carpeta sin node_modules, venv ni builds.")
    if too_many(f"repo-subir:{current_user.id}", 30, 3600):
        return api_error("Subiste muchas veces seguidas. Espera un rato.", 429)
    datos, total = {}, 0
    for ruta, valor in archivos.items():
        if isinstance(valor, dict) and "b64" in valor:
            try:
                b = base64.b64decode(valor["b64"], validate=True)
            except ValueError:
                return api_error(f"«{ruta}» llegó dañado.")
        elif isinstance(valor, str):
            b = valor.encode("utf-8")
        else:
            continue
        total += len(b)
        if total > 60 * 1024 * 1024:
            return api_error("Pesa más de 60 MB: sube solo el código (sin videos, builds ni dependencias).")
        datos[str(ruta)] = b
    g = _git(r)
    principal = R.rama_defecto(g)
    rama = str(data.get("rama") or principal).strip()
    if not NOMBRE_RAMA.fullmatch(rama):
        return api_error("Nombre de rama no válido.")
    if r.protegida and rama == principal and m.rol != "dueno" and not R.vacio(g):
        return api_error("La rama principal está protegida: sube a una rama nueva (por ejemplo «mi-cambio») y abre una solicitud de cambio.", 409)
    mensaje = str(data.get("mensaje") or "").strip()[:300] or f"Subido desde Trabajo ({len(datos)} archivos)"
    with R.candado(g.path):
        antes = R.refs_actuales(g)
        sha = R.subir(g, rama, datos, mensaje, (current_user.nombre, current_user.email), reemplazar=bool(data.get("reemplazar")))
    r.actualizado_en = utcnow()
    nueva = bool(antes) and f"refs/heads/{rama}" not in antes
    actividad(eid, "push", f"subió {len(datos)} archivo{'s' if len(datos) != 1 else ''} a {'la rama nueva ' if nueva else ''}{rama} de {r.nombre}",
              repo=r.id, rama=rama, commits=[{"sha": sha[:7], "titulo": mensaje.split(chr(10))[0], "autor": current_user.nombre}])
    db.session.commit()
    return jsonify(ok=True, sha=sha, rama=rama)


# ------------------------------------------------ trabajar el repositorio DENTRO de Trabajo (misma interfaz) ----
@bp.get("/api/equipos/<int:eid>/repos/<int:rid>/espacio")
@login_required
def espacio_repo(eid, rid):
    """Todo el repositorio (una rama) para abrirlo en Trabajo como tu proyecto: explorador, editor, terminal, ▶."""
    e, m = _equipo(eid)
    r = _repo(e, rid)
    g = _git(r)
    rama = (request.args.get("rama") or "").strip() or (None if R.vacio(g) else R.rama_defecto(g)) or "main"
    if not NOMBRE_RAMA.fullmatch(rama):
        return api_error("Nombre de rama no válido.")
    existe = not R.vacio(g) and any(x["nombre"] == rama for x in R.ramas(g))
    datos = R.archivos_espacio(g, rama) if existe else {"sha": None, "archivos": {}, "binarios": [], "truncado": False}
    if not existe and not R.vacio(g):   # rama nueva: arranca con lo de la principal
        datos = R.archivos_espacio(g, R.rama_defecto(g))
    principal = None if R.vacio(g) else R.rama_defecto(g)
    return jsonify(equipo={"id": e.id, "nombre": e.nombre, "emoji": e.emoji}, repo=_item_repo(r), rama=rama, rama_nueva=not existe,
                   ramas=[] if R.vacio(g) else R.ramas(g), principal=principal, mi_rol=m.rol,
                   protegida=bool(r.protegida and rama == principal and m.rol != "dueno" and not R.vacio(g)), **datos)


@bp.post("/api/equipos/<int:eid>/repos/<int:rid>/enviar")
@login_required
def enviar_repo(eid, rid):
    """⬆ Enviar al equipo desde Trabajo: un commit con lo que cambiaste (y lo que borraste). Si alguien cambió los
    mismos archivos después de que abriste el repositorio, avisa para traer sus cambios primero (como git pull)."""
    e, m = _equipo(eid, "editor")
    r = _repo(e, rid)
    data = json_body()
    if not isinstance(data, dict):
        return data
    cambios = data.get("cambios") or {}
    borrados = [str(x) for x in (data.get("borrados") or [])][:3000]
    if not isinstance(cambios, dict) or (not cambios and not borrados):
        return api_error("No hay cambios para enviar.")
    if len(cambios) > 3000:
        return api_error("Son demasiados archivos (máximo 3000).")
    if too_many(f"repo-subir:{current_user.id}", 60, 3600):
        return api_error("Enviaste muchas veces seguidas. Espera un rato.", 429)
    datos, total = {}, 0
    for ruta, texto in cambios.items():
        if not isinstance(texto, str):
            continue
        b = texto.encode("utf-8")
        total += len(b)
        if total > 60 * 1024 * 1024:
            return api_error("Pesa más de 60 MB: envía solo el código.")
        datos[str(ruta)] = b
    g = _git(r)
    principal = None if R.vacio(g) else R.rama_defecto(g)
    rama = str(data.get("rama") or principal or "main").strip()
    if not NOMBRE_RAMA.fullmatch(rama):
        return api_error("Nombre de rama no válido.")
    if r.protegida and rama == principal and m.rol != "dueno" and not R.vacio(g):
        return api_error("La rama principal está protegida: envía a una rama nueva y abre una solicitud de cambio.", 409)
    mensaje = str(data.get("mensaje") or "").strip()[:300] or "Cambios desde Trabajo"
    base = str(data.get("base") or "").strip()
    with R.candado(g.path):
        existe = not R.vacio(g) and any(x["nombre"] == rama for x in R.ramas(g))
        if existe and base and not data.get("forzar"):
            otros = R.cambiados_desde(g, base, rama)
            if otros is None:
                return api_error("Tu copia es de un commit que ya no existe. Trae los cambios del equipo.", 409)
            choque = sorted(otros & (set(datos) | set(borrados)))
            if choque:
                r_err = jsonify(error="Alguien cambió estos mismos archivos mientras trabajabas. Trae los cambios del equipo y vuelve a enviar.",
                                choques=choque[:50])
                r_err.status_code = 409
                return r_err
        try:
            sha = R.subir(g, rama, datos, mensaje, (current_user.nombre, current_user.email),
                          desde=None if existe else principal, borrar=borrados)
        except R.ErrorRepo as x:
            return api_error(str(x), 409 if "cambios" in str(x) else 400)
    r.actualizado_en = utcnow()
    n = len(datos) + len(borrados)
    actividad(eid, "push", f"envió {n} cambio{'s' if n != 1 else ''} a {rama} de {r.nombre} desde Trabajo",
              repo=r.id, rama=rama, commits=[{"sha": sha[:7], "titulo": mensaje.split(chr(10))[0], "autor": current_user.nombre}])
    db.session.commit()
    return jsonify(ok=True, sha=sha, rama=rama)


# ------------------------------------------------------------------------------- chat del equipo ----
_EN_LINEA = {}   # {equipo_id: {usuario_id: (momento, repo, rama, archivo)}} — quién está trabajando ahora


def _mensaje_json(x, cache):
    return {"id": x.id, "texto": x.texto, "datos": x.datos or {}, "autor": _persona(x.usuario_id, cache), "fecha": _iso(x.creado_en)}


@bp.get("/api/equipos/<int:eid>/chat")
@login_required
def chat_equipo(eid):
    e, _ = _equipo(eid)
    import time as _t
    desde = parse_integer(request.args.get("desde"), 0) or 0
    # Presencia: estás en el chat (y en qué archivo/repositorio trabajas)
    vivos = _EN_LINEA.setdefault(e.id, {})
    vivos[current_user.id] = (_t.time(), request.args.get("repo", ""), request.args.get("rama", "")[:60], request.args.get("archivo", "")[:200])
    for uid in [u for u, v in vivos.items() if _t.time() - v[0] > 45]:
        vivos.pop(uid, None)
    q = MensajeEquipo.query.filter(MensajeEquipo.equipo_id == e.id)
    lista = (q.filter(MensajeEquipo.id > desde).order_by(MensajeEquipo.id).limit(100).all() if desde
             else list(reversed(q.order_by(MensajeEquipo.id.desc()).limit(60).all())))
    cache = {}
    en_linea = [{**_persona(uid, cache), "repo": v[1], "rama": v[2], "archivo": v[3]} for uid, v in vivos.items()]
    return jsonify(mensajes=[_mensaje_json(x, cache) for x in lista], en_linea=en_linea, yo=current_user.id)


@bp.post("/api/equipos/<int:eid>/chat")
@login_required
def escribir_chat_equipo(eid):
    e, _ = _equipo(eid)
    data = json_body()
    if not isinstance(data, dict):
        return data
    texto = str(data.get("texto") or "").strip()[:1000]
    if not texto:
        return api_error("Escribe un mensaje.")
    if too_many(f"chat-equipo:{current_user.id}", 30, 60):
        return api_error("Vas muy rápido. Espera un momento.", 429)
    extra = data.get("datos") if isinstance(data.get("datos"), dict) else {}
    datos = {k: str(extra[k])[:300] for k in ("archivo", "repo", "rama", "codigo") if extra.get(k)}
    if "codigo" in datos:
        datos["codigo"] = str(extra["codigo"])[:2000]
    x = MensajeEquipo(equipo_id=e.id, usuario_id=current_user.id, texto=texto, datos=datos)
    db.session.add(x)
    db.session.commit()
    return jsonify(mensaje=_mensaje_json(x, {})), 201


@bp.delete("/api/equipos/<int:eid>/repos/<int:rid>/ramas/<path:rama>")
@login_required
def borrar_rama(eid, rid, rama):
    e, _ = _equipo(eid, "editor")
    r = _repo(e, rid)
    g = _git(r)
    if rama == R.rama_defecto(g):
        return api_error("La rama principal no se puede borrar.")
    with R.candado(g.path):
        R.borrar_rama(g, rama)
    actividad(eid, "push", f"borró la rama {rama} de {r.nombre}", repo=r.id)
    db.session.commit()
    return jsonify(ok=True)


# ----------------------------------------------------------------------------------------------- tareas ----
def _item_tarea(t, cache):
    return {"id": t.id, "numero": t.numero, "titulo": t.titulo, "cuerpo": t.cuerpo, "estado": t.estado, "etiqueta": t.etiqueta,
            "asignado": _persona(t.asignado_id, cache) if t.asignado_id else None, "autor": _persona(t.autor_id, cache) if t.autor_id else None,
            "creada": _iso(t.creado_en), "actualizada": _iso(t.actualizado_en),
            "comentarios": ComentarioEquipo.query.filter_by(tarea_id=t.id).count()}


def _tarea(eid, tid):
    t = TareaEquipo.query.filter_by(id=tid, equipo_id=eid).first()
    if not t:
        raise No("Esa tarea no existe.", 404)
    return t


@bp.get("/api/equipos/<int:eid>/tareas")
@login_required
def ver_tareas(eid):
    _equipo(eid)
    cache = {}
    filas = TareaEquipo.query.filter_by(equipo_id=eid).order_by(TareaEquipo.actualizado_en.desc()).limit(300).all()
    return jsonify(tareas=[_item_tarea(t, cache) for t in filas])


def _asignable(eid, valor):
    if valor in (None, "", 0):
        return None
    uid = parse_integer(valor, 0)
    x = _miembro(eid, uid)
    if not x or x.estado != "activo":
        raise No("Solo puedes asignarla a alguien del equipo.")
    return uid


@bp.post("/api/equipos/<int:eid>/tareas")
@login_required
def crear_tarea(eid):
    e, _ = _equipo(eid)
    data = json_body()
    if not isinstance(data, dict):
        return data
    titulo = str(data.get("titulo") or "").strip()[:120]
    if len(titulo) < 3:
        return api_error("Escribe un título para la tarea.")
    if too_many(f"tarea:{current_user.id}", 60, 3600):
        return api_error("Creaste muchas tareas seguidas. Espera un rato.", 429)
    numero = (db.session.query(func.max(TareaEquipo.numero)).filter_by(equipo_id=eid).scalar() or 0) + 1
    t = TareaEquipo(equipo_id=eid, numero=numero, titulo=titulo, cuerpo=str(data.get("cuerpo") or "")[:8000],
                    estado=data.get("estado") if data.get("estado") in ESTADOS_TAREA else "pendiente",
                    etiqueta=data.get("etiqueta") if data.get("etiqueta") in ETIQUETAS else "", asignado_id=_asignable(eid, data.get("asignado_id")),
                    autor_id=current_user.id)
    db.session.add(t)
    actividad(eid, "tarea", f"creó la tarea #{numero}: {titulo}", tarea=numero)
    db.session.commit()
    if t.asignado_id:
        _avisar([t.asignado_id], f"{e.emoji} Nueva tarea para ti", f"#{numero} {titulo}")
    return jsonify(tarea=_item_tarea(t, {})), 201


@bp.patch("/api/equipos/<int:eid>/tareas/<int:tid>")
@login_required
def editar_tarea(eid, tid):
    e, _ = _equipo(eid)
    t = _tarea(eid, tid)
    data = json_body()
    if not isinstance(data, dict):
        return data
    if "titulo" in data:
        titulo = str(data["titulo"] or "").strip()[:120]
        if len(titulo) < 3:
            return api_error("El título es muy corto.")
        t.titulo = titulo
    if "cuerpo" in data:
        t.cuerpo = str(data["cuerpo"] or "")[:8000]
    if "etiqueta" in data and data["etiqueta"] in ETIQUETAS:
        t.etiqueta = data["etiqueta"]
    if "asignado_id" in data:
        nuevo = _asignable(eid, data["asignado_id"])
        if nuevo != t.asignado_id and nuevo:
            _avisar([nuevo], f"{e.emoji} Te asignaron una tarea", f"#{t.numero} {t.titulo}")
        t.asignado_id = nuevo
    if "estado" in data and data["estado"] in ESTADOS_TAREA and data["estado"] != t.estado:
        t.estado = data["estado"]
        actividad(eid, "tarea", {"pendiente": f"reabrió la tarea #{t.numero}", "en_curso": f"empezó la tarea #{t.numero}: {t.titulo}",
                                 "hecha": f"terminó la tarea #{t.numero}: {t.titulo} ✅"}[t.estado], tarea=t.numero)
    t.actualizado_en = utcnow()
    db.session.commit()
    return jsonify(tarea=_item_tarea(t, {}))


@bp.delete("/api/equipos/<int:eid>/tareas/<int:tid>")
@login_required
def borrar_tarea(eid, tid):
    e, m = _equipo(eid)
    t = _tarea(eid, tid)
    if t.autor_id != current_user.id and m.rol == "lector":
        return api_error("Solo quien la creó, los editores o el dueño pueden borrarla.", 403)
    db.session.delete(t)
    db.session.commit()
    return jsonify(ok=True)


def _comentarios(**filtro):
    cache = {}
    return [{"id": c.id, "texto": c.texto, "fecha": _iso(c.creado_en), "autor": _persona(c.autor_id, cache) if c.autor_id else None}
            for c in ComentarioEquipo.query.filter_by(**filtro).order_by(ComentarioEquipo.id).limit(300)]


def _texto_comentario():
    data = request.get_json(silent=True) or {}
    texto = str(data.get("texto") or "").strip()[:4000]
    if not texto:
        raise No("Escribe un comentario.")
    if too_many(f"comentario-eq:{current_user.id}", 60, 600):
        raise No("Vas muy rápido. Espera un momento.", 429)
    return texto


@bp.get("/api/equipos/<int:eid>/tareas/<int:tid>/comentarios")
@login_required
def ver_comentarios_tarea(eid, tid):
    _equipo(eid)
    return jsonify(comentarios=_comentarios(tarea_id=_tarea(eid, tid).id))


@bp.post("/api/equipos/<int:eid>/tareas/<int:tid>/comentarios")
@login_required
def comentar_tarea(eid, tid):
    e, _ = _equipo(eid)
    t = _tarea(eid, tid)
    db.session.add(ComentarioEquipo(tarea_id=t.id, autor_id=current_user.id, texto=_texto_comentario()))
    t.actualizado_en = utcnow()
    db.session.commit()
    _avisar([t.autor_id, t.asignado_id], f"💬 {current_user.nombre} comentó", f"Tarea #{t.numero} {t.titulo}")
    return jsonify(comentarios=_comentarios(tarea_id=t.id)), 201


# ------------------------------------------------------------------------------------ solicitudes de cambio ----
def _item_solicitud(s, cache):
    return {"id": s.id, "numero": s.numero, "titulo": s.titulo, "cuerpo": s.cuerpo, "origen": s.rama_origen, "destino": s.rama_destino,
            "estado": s.estado, "autor": _persona(s.autor_id, cache) if s.autor_id else None, "aprobada_por": [_persona(u, cache) for u in (s.aprobada_por or [])],
            "creada": _iso(s.creado_en), "actualizada": _iso(s.actualizado_en), "comentarios": ComentarioEquipo.query.filter_by(solicitud_id=s.id).count()}


def _solicitud(r, sid):
    s = SolicitudCambio.query.filter_by(repo_id=r.id, numero=sid).first()
    if not s:
        raise No("Esa solicitud no existe.", 404)
    return s


@bp.get("/api/equipos/<int:eid>/repos/<int:rid>/solicitudes")
@login_required
def ver_solicitudes(eid, rid):
    e, _ = _equipo(eid)
    r = _repo(e, rid)
    cache = {}
    filas = SolicitudCambio.query.filter_by(repo_id=r.id).order_by(SolicitudCambio.estado != "abierta", SolicitudCambio.id.desc()).limit(200).all()
    return jsonify(solicitudes=[_item_solicitud(s, cache) for s in filas])


@bp.post("/api/equipos/<int:eid>/repos/<int:rid>/solicitudes")
@login_required
def crear_solicitud(eid, rid):
    e, _ = _equipo(eid, "editor")
    r = _repo(e, rid)
    g = _git(r)
    data = json_body()
    if not isinstance(data, dict):
        return data
    origen, destino = str(data.get("origen") or "").strip(), str(data.get("destino") or R.rama_defecto(g)).strip()
    nombres = {x["nombre"] for x in R.ramas(g)}
    if origen not in nombres or destino not in nombres:
        return api_error("Elige ramas que existan en el repositorio (envía tu rama con git push primero).")
    if origen == destino:
        return api_error("La rama con tus cambios y la rama destino deben ser distintas.")
    if SolicitudCambio.query.filter_by(repo_id=r.id, rama_origen=origen, rama_destino=destino, estado="abierta").first():
        return api_error("Ya hay una solicitud abierta con esas ramas.")
    comp = R.comparar(g, destino, origen)
    if comp["estado"] == "al_dia":
        return api_error(f"«{destino}» ya tiene todo lo de «{origen}»: no hay nada que unir.")
    titulo = str(data.get("titulo") or "").strip()[:120] or (comp["commits"][0]["titulo"] if comp["commits"] else f"Unir {origen}")
    numero = (db.session.query(func.max(SolicitudCambio.numero)).filter_by(repo_id=r.id).scalar() or 0) + 1
    s = SolicitudCambio(repo_id=r.id, numero=numero, titulo=titulo, cuerpo=str(data.get("cuerpo") or "")[:8000], rama_origen=origen, rama_destino=destino,
                        autor_id=current_user.id, aprobada_por=[])
    db.session.add(s)
    actividad(eid, "solicitud", f"abrió la solicitud #{numero} en {r.nombre}: {titulo}", repo=r.id, solicitud=numero)
    db.session.commit()
    _avisar([u for u in _activos(eid)], f"{e.emoji} Revisa la solicitud #{numero}", f"{current_user.nombre}: {titulo} ({origen} → {destino})")
    return jsonify(solicitud=_item_solicitud(s, {})), 201


def _puede_fusionar(e, m, r, s, comp):
    if s.estado != "abierta":
        return False, "La solicitud no está abierta."
    if m.rol == "lector":
        return False, "Los lectores no pueden fusionar."
    if comp["estado"] == "conflictos":
        return False, "Tiene conflictos: resuélvelos en la rama antes de fusionar."
    if comp["estado"] == "al_dia":
        return False, "No hay cambios para unir."
    if r.protegida and m.rol != "dueno" and len(_activos(e.id)) > 1:
        otros = [u for u in (s.aprobada_por or []) if u != s.autor_id]
        if not otros:
            return False, "La rama principal está protegida: necesita la aprobación de otra persona del equipo."
    return True, ""


@bp.get("/api/equipos/<int:eid>/repos/<int:rid>/solicitudes/<int:sid>")
@login_required
def ver_solicitud(eid, rid, sid):
    e, m = _equipo(eid)
    r = _repo(e, rid)
    s = _solicitud(r, sid)
    g = _git(r)
    comp = {"commits": [], "cambios": [], "estado": s.estado, "conflictos": []}
    if s.estado == "abierta":
        try:
            comp = R.comparar(g, s.rama_destino, s.rama_origen)
        except R.ErrorRepo as error:
            comp["error"] = str(error)
    puede, motivo = _puede_fusionar(e, m, r, s, comp) if "error" not in comp else (False, comp["error"])
    return jsonify(solicitud=_item_solicitud(s, {}), comparacion=comp, puede_fusionar=puede, motivo=motivo, comentarios=_comentarios(solicitud_id=s.id),
                   mi_rol=m.rol, yo=current_user.id, protegida=r.protegida)


@bp.post("/api/equipos/<int:eid>/repos/<int:rid>/solicitudes/<int:sid>/<accion>")
@login_required
def accion_solicitud(eid, rid, sid, accion):
    e, m = _equipo(eid)
    r = _repo(e, rid)
    s = _solicitud(r, sid)
    data = request.get_json(silent=True) or {}
    if accion == "comentar":
        db.session.add(ComentarioEquipo(solicitud_id=s.id, autor_id=current_user.id, texto=_texto_comentario()))
        s.actualizado_en = utcnow()
        db.session.commit()
        _avisar([s.autor_id], f"💬 {current_user.nombre} comentó tu solicitud #{s.numero}", s.titulo)
        return jsonify(comentarios=_comentarios(solicitud_id=s.id))
    if accion == "aprobar":
        if s.autor_id == current_user.id:
            return api_error("No puedes aprobar tu propia solicitud: pídele a alguien del equipo que la revise.")
        lista = list(s.aprobada_por or [])
        if current_user.id in lista:
            lista.remove(current_user.id)
        else:
            lista.append(current_user.id)
            actividad(eid, "solicitud", f"aprobó la solicitud #{s.numero} de {r.nombre} 👍", repo=r.id, solicitud=s.numero)
            _avisar([s.autor_id], f"👍 {current_user.nombre} aprobó tu solicitud", f"#{s.numero} {s.titulo}")
        s.aprobada_por = lista
        s.actualizado_en = utcnow()
        db.session.commit()
        return jsonify(ok=True)
    if accion in ("cerrar", "reabrir"):
        if s.autor_id != current_user.id and m.rol == "lector":
            return api_error("Solo quien la abrió, los editores o el dueño pueden hacerlo.", 403)
        if s.estado == "fusionada":
            return api_error("Ya está fusionada.")
        s.estado = "cerrada" if accion == "cerrar" else "abierta"
        s.actualizado_en = utcnow()
        actividad(eid, "solicitud", f"{'cerró' if accion == 'cerrar' else 'reabrió'} la solicitud #{s.numero} de {r.nombre}", repo=r.id, solicitud=s.numero)
        db.session.commit()
        return jsonify(ok=True)
    if accion == "fusionar":
        g = _git(r)
        with R.candado(g.path):
            comp = R.comparar(g, s.rama_destino, s.rama_origen)
            puede, motivo = _puede_fusionar(e, m, r, s, comp)
            if not puede:
                return api_error(motivo, 409)
            mensaje = f"Fusiona la solicitud #{s.numero} desde {s.rama_origen}\n\n{s.titulo}"
            sha = R.fusionar(g, s.rama_destino, s.rama_origen, (current_user.nombre, current_user.email), mensaje)
            if data.get("borrar_rama") and s.rama_origen != R.rama_defecto(g):
                R.borrar_rama(g, s.rama_origen)
        s.estado, s.fusionada_por, s.actualizado_en = "fusionada", current_user.id, utcnow()
        r.actualizado_en = utcnow()
        actividad(eid, "solicitud", f"fusionó la solicitud #{s.numero} en {r.nombre}: {s.rama_origen} → {s.rama_destino} 🎉", repo=r.id, solicitud=s.numero, sha=sha[:7])
        db.session.commit()
        _avisar([s.autor_id], f"🎉 Se fusionó tu solicitud #{s.numero}", f"{s.titulo} ya está en {s.rama_destino}.")
        return jsonify(ok=True, sha=sha)
    return api_error("Acción no válida.", 404)


# ------------------------------------------------------------------------------------- Git por HTTP (clonar/enviar) ----
def _usuario_git():
    """Quién usa Git: la sesión del navegador (Trabajo) o, desde un computador, correo + clave de Git (Basic)."""
    if current_user.is_authenticated:
        return current_user.id
    auth = request.authorization
    if auth and auth.type == "basic" and auth.password:
        if too_many(f"git-auth:{client_ip()}", 40, 300):
            return None
        c = ClaveGit.query.filter_by(huella=hashlib.sha256(auth.password.encode()).hexdigest()).first()
        u = db.session.get(User, c.usuario_id) if c else None
        if c and u and u.activo:
            ahora = utcnow()
            usado = c.usado_en.replace(tzinfo=ahora.tzinfo) if c.usado_en and c.usado_en.tzinfo is None else c.usado_en
            if not usado or ahora - usado > timedelta(minutes=10):
                c.usado_en = ahora
                db.session.commit()
            return u.id
    return None


def _pedir_clave(texto="Escribe tu correo de CódigoCamp y una clave de Git (Trabajo → Equipo → Claves de Git)."):
    return Response(texto + "\n", 401, {"WWW-Authenticate": 'Basic realm="CodigoCamp Git"', "Content-Type": "text/plain; charset=utf-8"})


_MANEJADORES = None


def _manejadores():
    """Como los de dulwich, pero el Git del navegador (isomorphic-git) no pide thin-pack ni ofs-delta: no se exigen
    (dulwich envía objetos completos, que todos los clientes entienden)."""
    global _MANEJADORES
    if _MANEJADORES is None:
        from dulwich.protocol import CAPABILITY_SIDE_BAND_64K
        from dulwich.server import DEFAULT_HANDLERS, UploadPackHandler

        class UploadPackFlexible(UploadPackHandler):
            @classmethod
            def required_capabilities(cls):
                return (CAPABILITY_SIDE_BAND_64K,)
        _MANEJADORES = {**DEFAULT_HANDLERS, b"git-upload-pack": UploadPackFlexible}
    return _MANEJADORES


def servir_git(eid, nombre, resto):
    """Smart HTTP de Git (info/refs, git-upload-pack, git-receive-pack) para los repositorios del equipo."""
    from dulwich.server import DictBackend
    from dulwich.web import make_wsgi_chain
    import gzip

    if resto not in ("info/refs", "git-upload-pack", "git-receive-pack"):
        return Response("Ruta de Git no válida.\n", 404)
    servicio = request.args.get("service") if resto == "info/refs" else resto
    if servicio not in ("git-upload-pack", "git-receive-pack"):
        return Response("Este servidor solo habla el protocolo «smart» de Git.\n", 403)
    uid = _usuario_git()
    if not uid:
        return _pedir_clave()
    e = db.session.get(Equipo, eid)
    m = _miembro(eid, uid) if e else None
    nombre = nombre[:-4] if nombre.lower().endswith(".git") else nombre
    r = RepoEquipo.query.filter(RepoEquipo.equipo_id == eid, func.lower(RepoEquipo.nombre) == nombre.lower()).first() if m and m.estado == "activo" else None
    if not r:
        return Response("No existe ese repositorio o no eres parte del equipo.\n", 404)
    if too_many(f"git-eq:{uid}", 400, 60):
        return Response("Demasiadas operaciones de Git seguidas. Espera un momento.\n", 429)
    ruta = R.ruta_repo(current_app, eid, r.id)
    entorno = dict(request.environ)
    entorno["PATH_INFO"] = "/" + resto
    entorno["SCRIPT_NAME"] = ""
    entorno.pop("HTTP_CONTENT_ENCODING", None)
    cuerpo = b""
    if request.method == "POST":
        cuerpo = request.get_data(cache=False)
        if (request.headers.get("Content-Encoding") or "").lower() == "gzip":
            cuerpo = gzip.decompress(cuerpo)
        entorno["wsgi.input"] = io.BytesIO(cuerpo)
        entorno["CONTENT_LENGTH"] = str(len(cuerpo))
        entorno.pop("HTTP_TRANSFER_ENCODING", None)
    app_git = make_wsgi_chain(DictBackend({"/": R.abrir(ruta)}), handlers=_manejadores())

    if resto != "git-receive-pack":
        respuesta = Response.from_app(app_git, entorno, buffered=False)
        respuesta.headers["Cache-Control"] = "no-cache"
        return respuesta

    # Enviar (push): permisos, rama protegida y tamaño, antes de tocar el repositorio
    comandos, caps = R.leer_comandos(cuerpo)
    g = R.abrir(ruta)
    principal = R.rama_defecto(g).encode()
    motivos = {}
    if m.rol == "lector":
        motivos = {ref: "eres lector en este equipo: pide al dueño que te haga editor" for _, _, ref in comandos}
    else:
        for viejo, nuevo, ref in comandos:
            if not ref.startswith(b"refs/heads/") and not ref.startswith(b"refs/tags/"):
                motivos[ref] = "solo se pueden enviar ramas y etiquetas"
            elif ref == b"refs/heads/" + principal and nuevo == R.CERO and viejo != R.CERO:
                motivos[ref] = "la rama principal no se puede borrar"
            elif r.protegida and ref == b"refs/heads/" + principal and m.rol != "dueno":
                motivos[ref] = "la rama principal esta protegida: envia tu rama y abre una solicitud de cambio"
            elif ref.startswith(b"refs/heads/") and not NOMBRE_RAMA.fullmatch(ref[11:].decode("utf-8", "replace")):
                motivos[ref] = "nombre de rama no valido"
    tope_mb = _limites_de(e.dueno_id)["repo_mb"]
    if not motivos and R.tamano(ruta) + len(cuerpo) > tope_mb * 1024 * 1024:
        motivos = {ref: f"el repositorio supera {tope_mb} MB" for _, _, ref in comandos}
    if motivos:
        primero = next(iter(motivos.values()))
        aviso = {"lector": "Eres lector: puedes clonar y descargar, pero no enviar cambios."}.get(m.rol, "")
        if "protegida" in primero:
            aviso = ("La rama principal está protegida. Haz así:\n  git switch -c mi-cambio\n  git push -u origin mi-cambio\n"
                     "y abre una solicitud de cambio en Trabajo → Equipo.")
        cuerpo_resp = R.respuesta_rechazo(comandos, caps, motivos, aviso or primero)
        return Response(cuerpo_resp, 200, {"Content-Type": "application/x-git-receive-pack-result", "Cache-Control": "no-cache"})
    with R.candado(ruta):
        antes = R.refs_actuales(g)
        # (buffered=True de Werkzeug pierde lo que dulwich escribe con write(): se lee todo aquí)
        en_curso = Response.from_app(app_git, entorno, buffered=False)
        datos = b"".join(en_curso.iter_encoded())
        respuesta = Response(datos, en_curso.status_code, {"Content-Type": en_curso.headers.get("Content-Type", "application/x-git-receive-pack-result")})
        despues = R.refs_actuales(R.abrir(ruta))
    eventos = R.resumen_push(R.abrir(ruta), antes, despues) if antes != despues else []
    if eventos:
        r.actualizado_en = utcnow()
        for ev in eventos:
            n = len(ev["commits"])
            if ev["tipo"] == "borrada":
                texto = f"borró la rama {ev['rama']} de {r.nombre}"
            elif ev["tipo"] == "nueva":
                texto = f"creó la rama {ev['rama']} en {r.nombre}" + (f" con {n} commit{'s' if n != 1 else ''}" if n else "")
            else:
                texto = f"envió {n} commit{'s' if n != 1 else ''} a {ev['rama']} de {r.nombre}" + (" (forzado ⚠️)" if ev.get("forzado") else "")
            actividad(eid, "push", texto, uid=uid, repo=r.id, rama=ev["rama"], commits=ev["commits"][:5])
        db.session.commit()
    respuesta.headers["Cache-Control"] = "no-cache"
    return respuesta


@bp.route("/git/<int:eid>/<nombre>/<path:resto>", methods=["GET", "POST"])
def git_http(eid, nombre, resto):
    return servir_git(eid, nombre, resto)
