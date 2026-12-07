"""🌐 Ciudad del Código en línea: ves a las demás personas caminar por las islas, hay un chat como el de Roblox
(ventana con los mensajes + burbuja sobre la mascota, con filtro que tapa groserías y datos personales con ###)
y emociones con la mascota.

Cada navegador manda su posición más o menos cada segundo y recibe a quienes están cerca. No hay sockets: con
consultas cortas alcanza y funciona en cualquier hosting."""
import re
from datetime import timedelta, timezone

from flask import Blueprint, jsonify
from flask_login import current_user, login_required

from models import Bloqueo, CiudadMensaje, CiudadPresencia, PerfilExtra, Profile, User, db, utcnow
from utilidades import api_error, json_body, too_many

bp = Blueprint("ciudad_online", __name__)

ACTIVO_SEG = 12          # sin noticias en este tiempo = ya no está en línea
CERCA_PX = 2600          # solo se mandan quienes están a esta distancia
MAX_JUGADORES = 40
MENSAJE_SEG = 7          # cuánto dura una burbuja
EMOTE_SEG = 4
EMOTES = {"saludo", "baila", "celebra", "ama", "asombro", "guino", "pensando", "triste", "dormido", "fuego", "preocupado", "alarma", "espia", "tapa"}

# Frases seguras (como el chat seguro de Club Penguin): siempre se pueden usar, sin filtro.
FRASES = {
    "Saludos": ["¡Hola!", "¿Qué más?", "¡Bienvenido a la ciudad!", "¡Chao, nos vemos!", "¿De qué isla eres?", "¡Buenas!"],
    "Código": ["¿En qué curso vas?", "¡Me sale error en la línea 1!", "Ya abrí la Isla de los Lenguajes", "¿Me ayudas con un bug?",
               "¡Funcionó a la primera!", "Python > todo 🐍", "¿Tabs o espacios?", "Olvidé el punto y coma… otra vez",
               "¿Alguien sabe de SQL?", "¡Me falta un trabajo para abrir el puente!"],
    "Juego": ["¡Vamos en carro!", "¡Sígueme!", "¡Cuidado, la policía!", "Encontré un paquete escondido", "¿Echamos una carrera?",
              "¡Mira mi carro nuevo!", "Esperen, ya voy", "¿Dónde está el banco?", "Te veo en la plaza"],
    "Reacciones": ["Jajaja", "¡Genial!", "😮", "Qué buena", "¡Gracias!", "Lo siento", "¡Sí!", "No", "Tengo hambre de código"],
}
_FRASES_SET = {f for lista in FRASES.values() for f in lista}

# Filtro del texto libre: groserías y datos personales (teléfonos, correos, enlaces, redes) se tapan.
_MALAS = ["hijueputa", "hpta", "hp", "gonorrea", "malparido", "marica", "puta", "puto", "mierda", "carajo", "pendejo", "imbécil", "imbecil",
          "idiota", "estúpido", "estupido", "verga", "culo", "chimba", "perra", "zorra", "maricon", "maricón", "coño", "joder", "cabrón", "cabron",
          "fuck", "shit", "bitch", "sexo", "porno", "nude", "desnud", "matar", "suicid"]
_RE_MALAS = re.compile(r"\b(" + "|".join(re.escape(m) for m in sorted(_MALAS, key=len, reverse=True)) + r")\w*", re.I)
_RE_PERSONAL = re.compile(r"(https?://\S+|www\.\S+|\S+@\S+\.\S+|\b\d[\d\s\-]{6,}\d\b|\b(insta|instagram|whatsapp|wpp|tiktok|telegram|discord|snap|facebook|dirección|direccion|vivo en)\b)", re.I)


def filtrar(texto):
    t = re.sub(r"\s+", " ", str(texto or "")).strip()[:80]
    t = _RE_PERSONAL.sub("####", t)
    t = _RE_MALAS.sub(lambda m: "#" * len(m.group(0)), t)
    try:   # palabras que agregó el administrador
        from servicios.ciudad import palabras_prohibidas
        extra = palabras_prohibidas()
    except Exception:
        extra = []
    if extra:
        t = re.compile(r"\b(" + "|".join(re.escape(x) for x in extra) + r")\w*", re.I).sub(lambda m: "#" * len(m.group(0)), t)
    return t


def _estado_ciudad(uid):
    from servicios import album as A
    return A.leer(uid, "ciudad", {}) or {}


def _hasta(valor):
    from datetime import datetime
    if not valor:
        return None
    try:
        f = datetime.fromisoformat(valor)
    except ValueError:
        return None
    f = f.replace(tzinfo=timezone.utc) if f.tzinfo is None else f
    return f if f > utcnow() else None


def _num(v, minimo, maximo, defecto=0.0):
    try:
        v = float(v)
    except (TypeError, ValueError):
        return defecto
    return defecto if v != v else max(minimo, min(maximo, v))


def _publico(pr, perfiles, extras, usuarios, ahora, mensajes):
    u, perfil, extra = usuarios.get(pr.usuario_id), perfiles.get(pr.usuario_id), (extras.get(pr.usuario_id) or {})
    ciudad = extra.get("ciudad") or {}
    rep = int(ciudad.get("reputacion") or 0)
    from servicios.ciudad import estrellas
    nombre = (perfil.alias if perfil and perfil.alias else (u.nombre.split(" ")[0] if u and u.nombre else "Jugador"))
    en = pr.emote_en.replace(tzinfo=timezone.utc) if pr.emote_en and pr.emote_en.tzinfo is None else pr.emote_en
    emote = pr.emote if en and (ahora - en).total_seconds() < EMOTE_SEG else ""
    m = mensajes.get(pr.usuario_id)
    return {"id": pr.usuario_id, "nombre": nombre[:20], "corredor": extra.get("corredor") or "codi", "x": round(pr.x), "y": round(pr.y),
            "dir": pr.dir, "ang": round(pr.ang, 2), "barrio": pr.barrio, "en_auto": pr.en_auto, "vehiculo": pr.vehiculo, "color": pr.color,
            "emote": emote, "estrellas": estrellas(rep), "busqueda": int(ciudad.get("busqueda") or 0), "camino": (ciudad.get("camino") or {}).get("tipo") or "", "nivel": perfil.nivel if perfil else 1,
            "mensaje": {"id": m.id, "texto": m.texto} if m else None}


@bp.post("/api/ciudad/online")
@login_required
def online():
    """{x, y, dir, ang, barrio, en_auto, vehiculo, color}: mi posición. Devuelve a quienes están cerca."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    if not CI.interruptor("online") or _hasta(_estado_ciudad(current_user.id).get("expulsado_hasta")):
        return jsonify(ok=True, apagado=True, en_linea=0, jugadores=[], chat=[])
    ahora = utcnow()
    pr = db.session.get(CiudadPresencia, current_user.id) or CiudadPresencia(usuario_id=current_user.id)
    pr.x, pr.y = _num(data.get("x"), 0, 30000), _num(data.get("y"), 0, 30000)
    pr.dir = 1 if _num(data.get("dir"), -1, 1, 1) >= 0 else -1
    pr.ang = _num(data.get("ang"), -10, 10)
    pr.barrio = str(data.get("barrio") or "")[:30]
    pr.en_auto = bool(data.get("en_auto"))
    pr.vehiculo = str(data.get("vehiculo") or "")[:20] if pr.en_auto else ""
    color = str(data.get("color") or "")
    pr.color = color if re.fullmatch(r"#[0-9a-fA-F]{6}", color) else ""
    pr.actualizado_en = ahora
    db.session.add(pr)
    db.session.commit()
    desde = ahora - timedelta(seconds=ACTIVO_SEG)
    otros = CiudadPresencia.query.join(User, User.id == CiudadPresencia.usuario_id).filter(
        CiudadPresencia.actualizado_en >= desde, CiudadPresencia.usuario_id != current_user.id, User.activo.is_(True)).all()
    bloqueados = {b.usuario_id for b in Bloqueo.query.filter(Bloqueo.usuario_id.in_([o.usuario_id for o in otros])).all()} if otros else set()
    otros = [o for o in otros if o.usuario_id not in bloqueados]
    total = len(otros) + 1
    otros.sort(key=lambda o: (o.x - pr.x) ** 2 + (o.y - pr.y) ** 2)
    otros = [o for o in otros if abs(o.x - pr.x) < CERCA_PX and abs(o.y - pr.y) < CERCA_PX][:MAX_JUGADORES]
    ids = [o.usuario_id for o in otros]
    perfiles = {p.usuario_id: p for p in Profile.query.filter(Profile.usuario_id.in_(ids)).all()} if ids else {}
    extras = {e.usuario_id: (e.datos or {}) for e in PerfilExtra.query.filter(PerfilExtra.usuario_id.in_(ids)).all()} if ids else {}
    usuarios = {u.id: u for u in User.query.filter(User.id.in_(ids)).all()} if ids else {}
    mensajes = {}
    if ids:
        for m in CiudadMensaje.query.filter(CiudadMensaje.usuario_id.in_(ids), CiudadMensaje.creado_en >= ahora - timedelta(seconds=MENSAJE_SEG)).order_by(CiudadMensaje.id).all():
            mensajes[m.usuario_id] = m
    from servicios import album as A
    yo_corredor = A.leer(current_user.id, "corredor", "codi") or "codi"   # si cambió de personaje en otra parte, la ciudad se entera
    mio = _estado_ciudad(current_user.id)
    arrestado = mio.pop("arrestado_por", None)   # otro jugador (policía) te arrestó: se avisa una sola vez
    regalos = mio.pop("regalos_nuevos", None)    # plata que te regalaron (se avisa una vez)
    if arrestado or regalos:
        A.guardar(current_user.id, "ciudad", mio)
        db.session.commit()
    return jsonify(ok=True, en_linea=total, yo_corredor=yo_corredor, arrestado=arrestado, regalos=regalos or [], dinero=int(mio.get("dinero") or 0), jugadores=[_publico(o, perfiles, extras, usuarios, ahora, mensajes) for o in otros],
                   chat=_chat(int(_num(data.get("desde"), 0, 2 ** 31)), ahora, desde))


def _chat(desde_id, ahora, activo_desde):
    """Mensajes nuevos del chat de la ciudad (de quienes están en línea), como la ventana de chat de Roblox."""
    q = CiudadMensaje.query.join(CiudadPresencia, CiudadPresencia.usuario_id == CiudadMensaje.usuario_id).filter(
        CiudadMensaje.creado_en >= ahora - timedelta(seconds=90), CiudadPresencia.actualizado_en >= activo_desde)
    filas = q.filter(CiudadMensaje.id > desde_id).order_by(CiudadMensaje.id.desc()).limit(30).all()[::-1]
    ids = {m.usuario_id for m in filas}
    perfiles = {p.usuario_id: p for p in Profile.query.filter(Profile.usuario_id.in_(ids)).all()} if ids else {}
    usuarios = {u.id: u for u in User.query.filter(User.id.in_(ids)).all()} if ids else {}

    def nombre(uid):
        p, u = perfiles.get(uid), usuarios.get(uid)
        return (p.alias if p and p.alias else (u.nombre.split(" ")[0] if u and u.nombre else "Jugador"))[:20]
    return [{"id": m.id, "de": m.usuario_id, "nombre": nombre(m.usuario_id), "texto": m.texto} for m in filas]


@bp.get("/api/ciudad/frases")
@login_required
def frases():
    return jsonify(frases=[{"nombre": k, "frases": v} for k, v in FRASES.items()], emotes=sorted(EMOTES))


@bp.post("/api/ciudad/decir")
@login_required
def decir():
    """{texto} o {frase}: una burbuja sobre tu mascota. Las frases seguras pasan tal cual; el texto libre se filtra."""
    data = json_body()
    if isinstance(data, tuple):
        return data
    from servicios import ciudad as CI
    if not CI.interruptor("chat"):
        return api_error("El chat de la ciudad está apagado por ahora.")
    est = _estado_ciudad(current_user.id)
    silencio = _hasta(est.get("silencio_hasta"))
    if silencio or _hasta(est.get("expulsado_hasta")):
        return api_error(f"Un administrador te silenció en el chat{' hasta el ' + silencio.strftime('%d/%m %H:%M') + ' (UTC)' if silencio else ''}.", 403)
    if too_many(f"ciudad-decir:{current_user.id}", 6, 10):
        return api_error("Vas muy rápido. Espera un momento.", 429)
    frase = str(data.get("frase") or "")
    if frase:
        if frase not in _FRASES_SET:
            return api_error("Esa frase no existe.")
        texto, es_frase = frase, True
    else:
        texto, es_frase = filtrar(data.get("texto")), False
        if not texto.strip("* "):
            return api_error("Escribe algo.")
    m = CiudadMensaje(usuario_id=current_user.id, texto=texto, frase=es_frase)
    db.session.add(m)
    db.session.commit()
    return jsonify(ok=True, id=m.id, texto=texto)


@bp.post("/api/ciudad/emote")
@login_required
def emote():
    """{emote}: tu mascota hace una emoción que ven los demás."""
    data = json_body()
    if isinstance(data, tuple):
        return data
    e = str(data.get("emote") or "")
    if e not in EMOTES:
        return api_error("Esa emoción no existe.")
    pr = db.session.get(CiudadPresencia, current_user.id)
    if not pr:
        return api_error("Primero entra a la ciudad.")
    pr.emote, pr.emote_en = e, utcnow()
    db.session.commit()
    return jsonify(ok=True)


@bp.post("/api/ciudad/salir")
@login_required
def salir():
    """Al cerrar la ciudad: dejas de aparecer para los demás."""
    pr = db.session.get(CiudadPresencia, current_user.id)
    if pr:
        db.session.delete(pr)
        db.session.commit()
    return jsonify(ok=True)


def evidencia_ciudad(uid):
    """Últimos mensajes de alguien en la ciudad (para un reporte)."""
    ultimos = CiudadMensaje.query.filter_by(usuario_id=uid).order_by(CiudadMensaje.id.desc()).limit(15).all()
    return {"mensajes": [{"de": "reportado", "texto": m.texto, "fecha": m.creado_en.isoformat() if m.creado_en else None} for m in reversed(ultimos)]}


# ------------------------------------------------------------- más cosas en línea: lista, ranking y regalos ----
REGALO_MAX = 500          # por regalo
REGALOS_DIA = 3           # regalos que puedes hacer al día
REGALO_DIST = 450         # px: hay que estar cerca, como en la vida real
_RANKING = {"t": 0, "datos": None}


def _nombres(ids):
    perfiles = {p.usuario_id: p for p in Profile.query.filter(Profile.usuario_id.in_(ids)).all()} if ids else {}
    usuarios = {u.id: u for u in User.query.filter(User.id.in_(ids)).all()} if ids else {}
    def nom(i):
        p, u = perfiles.get(i), usuarios.get(i)
        return (p.alias if p and p.alias else (u.nombre.split(" ")[0] if u and u.nombre else "Jugador"))[:20]
    return nom


@bp.get("/api/ciudad/jugadores")
@login_required
def jugadores():
    """Quién está en línea ahora en la ciudad (y en qué barrio), para buscarlo o ir hacia allá."""
    from servicios import ciudad as CI
    if not CI.interruptor("online"):
        return jsonify(ok=True, jugadores=[])
    desde = utcnow() - timedelta(seconds=ACTIVO_SEG)
    otros = CiudadPresencia.query.join(User, User.id == CiudadPresencia.usuario_id).filter(
        CiudadPresencia.actualizado_en >= desde, User.activo.is_(True)).limit(80).all()
    nom = _nombres([o.usuario_id for o in otros])
    extras = {e.usuario_id: (e.datos or {}) for e in PerfilExtra.query.filter(PerfilExtra.usuario_id.in_([o.usuario_id for o in otros])).all()} if otros else {}
    salida = []
    for o in otros:
        c = (extras.get(o.usuario_id) or {}).get("ciudad") or {}
        salida.append({"id": o.usuario_id, "nombre": nom(o.usuario_id), "barrio": o.barrio, "x": round(o.x), "y": round(o.y), "yo": o.usuario_id == current_user.id,
                       "camino": (c.get("camino") or {}).get("tipo") or "", "busqueda": int(c.get("busqueda") or 0), "en_auto": o.en_auto})
    salida.sort(key=lambda j: (not j["yo"], j["nombre"].lower()))
    return jsonify(ok=True, jugadores=salida)


@bp.get("/api/ciudad/ranking")
@login_required
def ranking():
    """Los mejores de la ciudad: los más ricos, la mejor reputación y los que van más lejos en su camino."""
    import time
    if not _RANKING["datos"] or time.time() - _RANKING["t"] > 60:
        filas = []
        for e in PerfilExtra.query.all():
            c = (e.datos or {}).get("ciudad")
            if not isinstance(c, dict):
                continue
            filas.append((e.usuario_id, int(c.get("dinero") or 0), int(c.get("reputacion") or 0), int((c.get("camino") or {}).get("nivel") or 0), (c.get("camino") or {}).get("tipo") or ""))
        _RANKING.update(t=time.time(), datos=filas)
    filas = _RANKING["datos"]
    activos = {u.id for u in User.query.filter(User.id.in_([f[0] for f in filas]), User.activo.is_(True)).all()} if filas else set()
    filas = [f for f in filas if f[0] in activos]
    def top(k):
        orden = sorted(filas, key=lambda f: -f[k])
        mi = next((i + 1 for i, f in enumerate(orden) if f[0] == current_user.id and f[k] > 0), None)
        return orden[:10], mi
    out = {}
    ids = set()
    for nombre, k in (("dinero", 1), ("reputacion", 2), ("camino", 3)):
        lista, mi = top(k)
        out[nombre] = {"lista": lista, "mi_puesto": mi}
        ids |= {f[0] for f in lista}
    nom = _nombres(list(ids))
    for nombre, k in (("dinero", 1), ("reputacion", 2), ("camino", 3)):
        out[nombre]["lista"] = [{"id": f[0], "nombre": nom(f[0]), "valor": f[k], "camino": f[4], "yo": f[0] == current_user.id} for f in out[nombre]["lista"] if f[k] > 0]
    return jsonify(ok=True, **out)


@bp.post("/api/ciudad/regalar")
@login_required
def regalar():
    """{id, monto}: le regalas plata de la ciudad a alguien que está cerca de ti (máx. 3 al día)."""
    from servicios import album as A
    from servicios import ciudad as CI
    from servicios.perfil import get_profile
    from servicios.zona import hoy_de
    data = json_body()
    if isinstance(data, tuple):
        return data
    if not CI.interruptor("online"):
        return api_error("El modo en línea está apagado.")
    try:
        otro, monto = int(data.get("id")), int(data.get("monto"))
    except (TypeError, ValueError):
        return api_error("¿A quién y cuánto?")
    if otro == current_user.id:
        return api_error("No te puedes regalar plata a ti mismo.")
    if not 1 <= monto <= REGALO_MAX:
        return api_error(f"Puedes regalar entre $ 1 y $ {REGALO_MAX}.")
    if db.session.get(Bloqueo, otro):
        return api_error("No puedes regalarle a esa persona.")
    desde = utcnow() - timedelta(seconds=ACTIVO_SEG)
    yo_p, el_p = db.session.get(CiudadPresencia, current_user.id), db.session.get(CiudadPresencia, otro)
    def activa(pr):
        if not pr or not pr.actualizado_en:
            return False
        t = pr.actualizado_en.replace(tzinfo=timezone.utc) if pr.actualizado_en.tzinfo is None else pr.actualizado_en
        return t >= desde
    if not (activa(yo_p) and activa(el_p)):
        return api_error("Esa persona ya no está en línea.")
    if (yo_p.x - el_p.x) ** 2 + (yo_p.y - el_p.y) ** 2 > REGALO_DIST ** 2:
        return api_error("Acércate más: la plata se entrega en la mano.")
    yo = _estado_ciudad(current_user.id)
    if int(yo.get("busqueda") or 0):
        return api_error("Con la policía detrás no puedes andar repartiendo plata.")
    hoy = hoy_de(get_profile(current_user)).isoformat()
    hechos = int((yo.get("regalos_dia") or {}).get(hoy, 0))
    if hechos >= REGALOS_DIA:
        return api_error(f"Hoy ya hiciste {REGALOS_DIA} regalos.")
    if int(yo.get("dinero") or 0) < monto:
        return api_error("No tienes tanta plata.")
    el = _estado_ciudad(otro)
    yo["dinero"] = int(yo.get("dinero") or 0) - monto
    yo["regalos_dia"] = {hoy: hechos + 1}
    el["dinero"] = int(el.get("dinero") or 0) + monto
    nom = _nombres([current_user.id])(current_user.id)
    el["regalos_nuevos"] = (list(el.get("regalos_nuevos") or []) + [{"de": nom, "monto": monto}])[-5:]
    A.guardar(current_user.id, "ciudad", yo)
    A.guardar(otro, "ciudad", el)
    db.session.commit()
    return jsonify(ok=True, dinero=yo["dinero"], quedan=REGALOS_DIA - hechos - 1, mensaje=f"Le regalaste $ {monto}.")
