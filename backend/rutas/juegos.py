"""Álbum de cartas, regalos entre amigos, perfil a tu gusto, minijuegos y cosquillas a Codi (más el álbum en el panel)."""
import random
import re
from datetime import datetime, timedelta

from flask import Blueprint, current_app, jsonify, request
from flask_login import current_user, login_required

from cosmeticos import POR_CLAVE as COSMETICOS
from models import CartaObtenida, Course, LogroObtenido, OwnedCosmetic, Profile, Regalo, StoreItem, User, db, utcnow
from servicios import admin as adm
from servicios import album as A
from servicios.enganche import POR_CLAVE_LOGRO, dar_logro
from servicios.perfil import award_xp, get_profile
from servicios.premium import poner_ajuste
from utilidades import api_error, json_body, too_many

bp = Blueprint("juegos", __name__)


def _perfil_bloqueado():
    get_profile(current_user)
    return Profile.query.filter_by(usuario_id=current_user.id).with_for_update().one()


# =========================================================================================== álbum ====
def _sobre_diario(profile):
    """El sobre gratis del día: se puede abrir si hoy ya practicaste y aún no lo abriste."""
    from servicios.zona import hoy_de
    hoy = hoy_de(profile).isoformat()
    return profile.ultima_actividad is not None and profile.ultima_actividad.isoformat() == hoy and A.leer(profile.usuario_id, "sobre_diario") != hoy


def _carta_publica(c, mia=None, en_mazo=False):
    return {**c, "tengo": mia.cantidad if mia else 0, "brillante": bool(mia and mia.brillante), "nueva": bool(mia and mia.nueva),
            "polvo": A.POLVO_REPETIDA[c["rareza"]], "crear": A.POLVO_CREAR[c["rareza"]],
            "poder": A.poder_de(c, bool(mia and mia.brillante)), "en_mazo": en_mazo}


def _poderes_publicos(p, cat, tengo):
    from servicios.zona import hoy_de
    efx = A.efectos(p.usuario_id, cat, tengo)
    return {"mazo": A.mazo(p.usuario_id, cat, tengo), "efectos": efx, "usos": A.usos(p.usuario_id, hoy_de(p), efx),
            "activo": A.config_poderes()["activo"], "tam": A.tam_mazo(p.usuario_id),
            "tipos": {k: {"nombre": v["nombre"], "emoji": v["emoji"]} for k, v in A.PODERES.items()}}


@bp.get("/api/album/")
@login_required
def album():
    p = get_profile(current_user)
    A.sincronizar_etapa(p)
    cat, tengo, pags = A.catalogo(), A.mias(current_user.id), A.paginas()
    premiadas = set(A.leer(current_user.id, "paginas_premiadas", []) or [])
    paginas = []
    for pid, info in pags.items():
        claves = [k for k, c in cat.items() if c["pagina"] == pid]
        if not claves:
            continue
        paginas.append({"id": pid, **info, "total": len(claves), "tengo": sum(1 for k in claves if k in tengo), "premiada": pid in premiadas})
    db.session.commit()
    poderes = _poderes_publicos(p, cat, tengo)
    return jsonify(paginas=paginas, cartas=[_carta_publica(c, tengo.get(k), k in poderes["mazo"]) for k, c in cat.items()], sobres=A.sobres(current_user.id), poderes=poderes,
                   polvo=int(A.leer(current_user.id, "polvo", 0) or 0), sobre_diario=_sobre_diario(p), diamantes=p.diamante,
                   precios={"sobre": A.SOBRE_PRECIO, "dorado": A.SOBRE_DORADO_PRECIO}, total=len(cat), tengo=len([k for k in cat if k in tengo]),
                   legendaria_en=max(1, A.LEGENDARIA_ASEGURADA - int(A.leer(current_user.id, "sin_legendaria", 0) or 0)),
                   por_rareza={r: {"total": sum(1 for c in cat.values() if c["rareza"] == r),
                                   "tengo": sum(1 for k, c in cat.items() if c["rareza"] == r and k in tengo)} for r in A.RAREZAS})


@bp.post("/api/album/sobre")
@login_required
def abrir_sobre():
    """modo: diario (gratis si hoy practicaste) | guardado (de logros o eventos) | comprar | dorado."""
    data = json_body()
    if isinstance(data, tuple):
        return data
    modo = data.get("modo")
    if too_many(f"sobre:{current_user.id}", 40, 60):
        return api_error("Más despacio 😅", 429)
    p = _perfil_bloqueado()
    dorado = modo == "dorado"
    if modo == "diario":
        if not _sobre_diario(p):
            return api_error("El sobre gratis sale cada día que practicas (y ya lo abriste hoy o aún no practicas).")
        from servicios.zona import hoy_de
        A.guardar(p.usuario_id, "sobre_diario", hoy_de(p).isoformat())
    elif modo == "guardado":
        if A.sobres(p.usuario_id) <= 0:
            return api_error("No tienes sobres guardados.")
        A.dar_sobres(p.usuario_id, -1)
    elif modo in ("comprar", "dorado"):
        precio = A.SOBRE_DORADO_PRECIO if dorado else A.SOBRE_PRECIO
        if p.diamante < precio:
            return api_error("No tienes suficientes diamantes.")
        p.diamante -= precio
    else:
        return api_error("¿Qué sobre quieres abrir?")
    salen = A.abrir_sobre(p.usuario_id, dorado=dorado)
    cat = A.catalogo()
    logros = []
    if any(x["brillante"] for x in salen):
        x = dar_logro(p, "holografica")
        if x:
            logros.append(x)
    paginas = A.revisar_paginas(p)
    db.session.commit()
    return jsonify(cartas=[{**cat[x["clave"]], **x} for x in salen if x["clave"] in cat], paginas=paginas, logros=logros,
                   sobres=A.sobres(p.usuario_id), diamantes=p.diamante)


@bp.post("/api/album/polvo")
@login_required
def a_polvo():
    """Convierte las repetidas en polvo de estrella (deja una de cada carta). {clave} o {todas: true}."""
    data = json_body()
    if isinstance(data, tuple):
        return data
    cat = A.catalogo()
    q = CartaObtenida.query.filter(CartaObtenida.usuario_id == current_user.id, CartaObtenida.cantidad > 1)
    if not data.get("todas"):
        q = q.filter(CartaObtenida.clave == str(data.get("clave") or ""))
    ganado = 0
    for c in q.all():
        rareza = cat.get(c.clave, {}).get("rareza", "comun")
        ganado += (c.cantidad - 1) * A.POLVO_REPETIDA[rareza]
        c.cantidad = 1
    if not ganado:
        return api_error("No tienes cartas repetidas.")
    polvo = A.sumar(current_user.id, "polvo", ganado)
    db.session.commit()
    return jsonify(ok=True, ganado=ganado, polvo=polvo)


@bp.post("/api/album/crear")
@login_required
def crear_carta():
    data = json_body()
    if isinstance(data, tuple):
        return data
    c = A.catalogo().get(str(data.get("clave") or ""))
    if not c or not c["en_sobres"]:
        return api_error("Esa carta no se puede crear con polvo.")
    if CartaObtenida.query.filter_by(usuario_id=current_user.id, clave=c["clave"]).first():
        return api_error("Ya tienes esa carta.")
    costo = A.POLVO_CREAR[c["rareza"]]
    polvo = int(A.leer(current_user.id, "polvo", 0) or 0)
    if polvo < costo:
        return api_error(f"Te falta polvo de estrella: necesitas {costo} ✨.")
    A.guardar(current_user.id, "polvo", polvo - costo)
    A.dar_carta(current_user.id, c["clave"])
    p = _perfil_bloqueado()
    paginas = A.revisar_paginas(p)
    db.session.commit()
    return jsonify(ok=True, polvo=polvo - costo, paginas=paginas)


@bp.post("/api/album/mazo")
@login_required
def poner_en_mazo():
    """{clave, poner: true|false}: pone o quita una carta de tu mazo de poderes."""
    data = json_body()
    if isinstance(data, tuple):
        return data
    cfg = A.config_poderes()
    if not cfg["activo"]:
        return api_error("Los poderes de las cartas están apagados por ahora.")
    clave = str(data.get("clave") or "")
    cat, tengo = A.catalogo(), A.mias(current_user.id)
    actual = A.mazo(current_user.id, cat, tengo)
    if data.get("poner", True):
        if clave not in cat or clave not in tengo:
            return api_error("Solo puedes poner cartas que tienes.")
        if clave not in actual:
            if len(actual) >= A.tam_mazo(current_user.id):
                return api_error(f"Tu mazo está lleno ({A.tam_mazo(current_user.id)} cartas): quita una primero.")
            actual.append(clave)
    else:
        actual = [c for c in actual if c != clave]
    A.guardar(current_user.id, "mazo", actual)
    db.session.commit()
    return jsonify(ok=True, poderes=_poderes_publicos(get_profile(current_user), cat, tengo))


@bp.post("/api/album/poder")
@login_required
def usar_poder():
    """{tipo: "vidas"|"racha"}: usa el poder de tu mazo (vidas una vez al día; salvarrachas cada N días)."""
    from constantes import MAX_SALVARRACHAS_PREMIO, MAX_VIDAS
    from servicios.zona import hoy_de
    data = json_body()
    if isinstance(data, tuple):
        return data
    tipo = data.get("tipo")
    p = _perfil_bloqueado()
    hoy = hoy_de(p)
    efx = A.efectos(p.usuario_id)
    u = A.usos(p.usuario_id, hoy, efx)
    usado = dict(A.leer(p.usuario_id, "poder_usado", {}) or {})
    if tipo == "vidas":
        if not u["vidas"]:
            return api_error("Ya usaste la recarga de hoy (o no tienes cartas de vidas en tu mazo).")
        if p.vidas >= MAX_VIDAS:
            return api_error("Ya tienes las vidas llenas: guárdala para cuando la necesites.")
        antes = p.vidas
        p.vidas = min(MAX_VIDAS, p.vidas + efx["vidas"])
        texto = f"❤️ +{p.vidas - antes} vida{'' if p.vidas - antes == 1 else 's'}"
    elif tipo == "racha":
        if u["racha_en"] is None or u["racha_en"] > 0:
            return api_error("Tu salvarrachas todavía no está listo." if u["racha_en"] else "No tienes cartas de Codi en tu mazo.")
        if p.salvarrachas >= MAX_SALVARRACHAS_PREMIO:
            return api_error("Ya tienes el máximo de salvarrachas.")
        p.salvarrachas += 1
        texto = "🧊 +1 salvarrachas"
    else:
        return api_error("¿Qué poder quieres usar?")
    usado[tipo] = hoy.isoformat()
    A.guardar(p.usuario_id, "poder_usado", usado)
    db.session.commit()
    return jsonify(ok=True, texto=texto, vidas=p.vidas, salvarrachas=p.salvarrachas)


@bp.post("/api/album/vistas")
@login_required
def cartas_vistas():
    CartaObtenida.query.filter_by(usuario_id=current_user.id, nueva=True).update({CartaObtenida.nueva: False})
    db.session.commit()
    return jsonify(ok=True)


# ========================================================================================= regalos ====
@bp.get("/api/regalos/")
@login_required
def regalos():
    recibidos = Regalo.query.filter_by(para_id=current_user.id, abierto=False).order_by(Regalo.id).all()
    nombres = {u.id: u.nombre for u in User.query.filter(User.id.in_([r.de_id for r in recibidos] or [0])).all()}
    return jsonify(pendientes=[_regalo_publico(r, nombres.get(r.de_id, "Un amigo")) for r in recibidos])


def _regalo_publico(r, de_nombre):
    if r.tipo == "carta":
        c = A.catalogo().get(r.clave, {})
        nombre, emoji = c.get("nombre", "Carta"), c.get("emoji") or "🃏"
    else:
        c = COSMETICOS.get(r.clave) or {}
        nombre, emoji = c.get("nombre", r.clave), "🎁"
    return {"id": r.id, "de": de_nombre, "tipo": r.tipo, "clave": r.clave, "nombre": nombre, "emoji": emoji, "mensaje": r.mensaje,
            "rareza": c.get("rareza", "comun")}


@bp.post("/api/regalos/")
@login_required
def regalar():
    """{amigo_id, tipo: cosmetico|carta, clave, mensaje}. El cosmético lo paga quien regala; la carta debe ser repetida."""
    from servicios.racha_amigos import son_amigos
    data = json_body()
    if isinstance(data, tuple):
        return data
    try:
        amigo = int(data.get("amigo_id"))
    except (TypeError, ValueError):
        return api_error("Elige a quién regalar.")
    if amigo == current_user.id or not son_amigos(current_user.id, amigo):
        return api_error("Solo puedes regalarle a tus amigos.")
    if too_many(f"regalo:{current_user.id}", 20, 3600):
        return api_error("Regalaste mucho en poco tiempo. Espera un rato.", 429)
    tipo, clave = data.get("tipo"), str(data.get("clave") or "")
    mensaje = re.sub(r"\s+", " ", str(data.get("mensaje") or "")).strip()[:140]
    p = _perfil_bloqueado()
    if tipo == "cosmetico":
        item = StoreItem.query.filter_by(clave=clave, activo=True).first()
        if not item or clave not in COSMETICOS or COSMETICOS[clave].get("exclusivo") or COSMETICOS[clave].get("retirado"):
            return api_error("Ese artículo no se puede regalar.")
        if OwnedCosmetic.query.filter_by(usuario_id=amigo, clave=clave).first() or Regalo.query.filter_by(para_id=amigo, clave=clave, abierto=False).first():
            return api_error("Tu amigo ya tiene ese artículo (o ya se lo regalaron).")
        from servicios.ofertas import ofertas_vigentes, precio_con_oferta
        from servicios.zona import hoy_de
        precio = precio_con_oferta(item, ofertas_vigentes(hoy_de(p), StoreItem.query.filter_by(activo=True).all()))
        if p.diamante < precio:
            return api_error("No tienes suficientes diamantes.")
        p.diamante -= precio
    elif tipo == "carta":
        c = CartaObtenida.query.filter_by(usuario_id=current_user.id, clave=clave).first()
        if not c or c.cantidad < 2:
            return api_error("Solo puedes regalar cartas repetidas.")
        c.cantidad -= 1
    else:
        return api_error("¿Qué quieres regalar?")
    db.session.add(Regalo(de_id=current_user.id, para_id=amigo, tipo=tipo, clave=clave, mensaje=mensaje))
    logro = dar_logro(p, "generoso")
    db.session.commit()
    try:
        from servicios import push
        push.enviar(current_app._get_current_object(), amigo, f"🎁 {current_user.nombre} te envió un regalo", mensaje or "¡Ábrelo en CódigoCamp!",
                    url="/pages/inicio.html", etiqueta="regalo")
    except Exception:  # noqa: BLE001
        pass
    return jsonify(ok=True, diamantes=p.diamante, logro=logro)


@bp.post("/api/regalos/<int:rid>/abrir")
@login_required
def abrir_regalo(rid):
    r = db.session.get(Regalo, rid)
    if not r or r.para_id != current_user.id or r.abierto:
        return api_error("Ese regalo no existe.", 404)
    r.abierto = True
    if r.tipo == "cosmetico":
        from rutas.cosmeticos import dar_cosmetico
        dar_cosmetico(current_user.id, r.clave, "regalo")
    else:
        A.dar_carta(current_user.id, r.clave)
        A.revisar_paginas(_perfil_bloqueado())
    de = db.session.get(User, r.de_id)
    out = _regalo_publico(r, de.nombre if de else "Un amigo")
    db.session.commit()
    return jsonify(ok=True, regalo=out)


# =================================================================================== perfil a tu gusto ====
# (clave, nombre, nivel mínimo)
BANNERS = [("ninguno", "Sin banner", 1), ("aurora", "Aurora", 1), ("atardecer", "Atardecer", 1), ("oceano", "Océano", 3), ("bosque", "Bosque", 5),
           ("galaxia", "Galaxia", 10), ("neon", "Neón", 15), ("matrix", "Lluvia de código", 25), ("lava", "Volcán", 35), ("oro", "Oro de leyenda", 50)]
BANNER_POR_CLAVE = {b[0]: b for b in BANNERS}


def personalizacion_publica(usuario_id, profile=None):
    """Lo que se ve en tu perfil (y el de tus amigos): banner, frase, lenguaje favorito, logro destacado, título y forma de Codi."""
    datos = (A.leer(usuario_id, "perfil", {}) or {})
    profile = profile or Profile.query.filter_by(usuario_id=usuario_id).first()
    lenguaje = None
    if datos.get("lenguaje"):
        c = Course.query.filter_by(slug=datos["lenguaje"]).first()
        if c:
            lenguaje = {"slug": c.slug, "nombre": c.nombre, "color": getattr(c, "color", ""), "sigla": getattr(c, "sigla", "")}
    logro = None
    if datos.get("logro") in POR_CLAVE_LOGRO and LogroObtenido.query.filter_by(usuario_id=usuario_id, clave=datos["logro"]).first():
        x = POR_CLAVE_LOGRO[datos["logro"]]
        logro = {"clave": x[0], "nombre": x[1], "emoji": x[3]}
    titulo = datos.get("titulo") if datos.get("titulo") in A.titulos_de(usuario_id) else None
    nivel = profile.nivel if profile else 1
    banner = datos.get("banner") if datos.get("banner") in BANNER_POR_CLAVE and nivel >= BANNER_POR_CLAVE[datos["banner"]][2] else "ninguno"
    return {"banner": banner, "frase": datos.get("frase") or "", "lenguaje": lenguaje, "logro": logro, "titulo": titulo,
            "etapa": A.etapa_de_nivel(nivel), "companero": datos.get("companero") or "codi"}


@bp.get("/api/perfil/personalizar")
@login_required
def ver_personalizar():
    p = get_profile(current_user)
    mios = [POR_CLAVE_LOGRO[l.clave] for l in LogroObtenido.query.filter_by(usuario_id=current_user.id).all() if l.clave in POR_CLAVE_LOGRO]
    mejor, ganadas = _stats_carrera(current_user.id)
    return jsonify(actual=personalizacion_publica(current_user.id, p), nivel=p.nivel, mejor_ppm=mejor, ganadas=ganadas,
                   banners=[{"clave": c, "nombre": n, "nivel": lv, "libre": p.nivel >= lv} for c, n, lv in BANNERS],
                   logros=[{"clave": x[0], "nombre": x[1], "emoji": x[3]} for x in mios], titulos=A.titulos_de(current_user.id),
                   cursos=[{"slug": c.slug, "nombre": c.nombre} for c in Course.query.order_by(Course.nombre).all()])


@bp.post("/api/perfil/personalizar")
@login_required
def guardar_personalizar():
    data = json_body()
    if isinstance(data, tuple):
        return data
    p = get_profile(current_user)
    datos = dict(A.leer(current_user.id, "perfil", {}) or {})
    if "banner" in data:
        b = BANNER_POR_CLAVE.get(data["banner"])
        if not b:
            return api_error("Ese banner no existe.")
        if p.nivel < b[2]:
            return api_error(f"Ese banner se desbloquea en el nivel {b[2]}.")
        datos["banner"] = b[0]
    if "frase" in data:
        frase = re.sub(r"\s+", " ", str(data["frase"] or "")).strip()
        if len(frase) > 80:
            return api_error("La frase puede tener hasta 80 caracteres.")
        datos["frase"] = frase
    if "lenguaje" in data:
        slug = str(data["lenguaje"] or "")
        if slug and not Course.query.filter_by(slug=slug).first():
            return api_error("Ese curso no existe.")
        datos["lenguaje"] = slug
    if "logro" in data:
        clave = str(data["logro"] or "")
        if clave and not LogroObtenido.query.filter_by(usuario_id=current_user.id, clave=clave).first():
            return api_error("Solo puedes destacar logros que ya tienes.")
        datos["logro"] = clave
    if "companero" in data:   # 🤖 tu compañero de estudio (sale en Inicio, en las lecciones, en la liga…)
        cid = str(data["companero"] or "codi")
        if cid not in CORREDORES:
            return api_error("Ese compañero no existe.")
        if cid in REQUISITOS:
            tipo, valor = REQUISITOS[cid]
            mejor, ganadas = _stats_carrera(current_user.id)
            if {"ppm": mejor, "ganadas": ganadas, "nivel": p.nivel}[tipo] < valor:
                return api_error("Todavía no desbloqueas ese compañero.")
        datos["companero"] = cid
    if "titulo" in data:
        t = str(data["titulo"] or "")
        if t and t not in A.titulos_de(current_user.id):
            return api_error("Ese título se gana completando una página del álbum.")
        datos["titulo"] = t
    A.guardar(current_user.id, "perfil", datos)
    db.session.commit()
    return jsonify(ok=True, actual=personalizacion_publica(current_user.id, p))


# ====================================================================================== minijuegos ====
JUEGOS = {"carrera_texto": "Carrera de mecanografía", "carrera_codigo": "Carrera de código", "ordenar": "Ordena el código", "imprime": "¿Qué imprime?",
          "bug": "Caza el bug", "completa": "Completa el código", "parejas": "Parejas", "verdadero": "Verdadero o falso",
          "mecanografia": "Mecanografía libre"}


def juego_del_dia(fecha):
    """Un minijuego distinto cada día da premio doble (igual para todos)."""
    claves = list(JUEGOS)
    return claves[fecha.toordinal() % len(claves)]
PREMIADAS_AL_DIA = 6
PREMIADAS_PREMIUM = 12


def config_minijuegos():
    """Lo que el administrador ajusta: partidas con premio al día (gratis y Premium)."""
    from servicios.premium import ajuste
    c = ajuste("minijuegos_cfg", None) or {}
    def num(k, d, lo, hi):
        try:
            return max(lo, min(hi, int(c.get(k) if c.get(k) is not None else d)))
        except (TypeError, ValueError):
            return d
    return {"premiadas": num("premiadas", PREMIADAS_AL_DIA, 1, 50), "premiadas_premium": num("premiadas_premium", PREMIADAS_PREMIUM, 1, 100)}


def premiadas_de(usuario_id):
    """Partidas con premio al día (Premium: más; lo ajusta el administrador)."""
    from servicios.premium import premium_real
    cfg = config_minijuegos()
    return cfg["premiadas_premium"] if premium_real(usuario_id) else cfg["premiadas"]
# Personajes de las carreras (los dibujos están en js/corredores.js); algunos se desbloquean jugando
CORREDORES = ("codi", "bit", "byte", "pixel", "chip", "debug", "nube", "compi", "ram", "cache", "llaves", "monitor", "terminal", "glitch", "dorado")
REQUISITOS = {"glitch": ("ganadas", 5), "dorado": ("nivel", 30)}


def _stats_carrera(usuario_id):
    rec = A.leer(usuario_id, "minijuegos", {}) or {}
    mejor = max((rec.get(j, {}) or {}).get("mejor", 0) for j in ("carrera_texto", "carrera_codigo"))
    ganadas = sum((rec.get(j, {}) or {}).get("ganadas", 0) for j in ("carrera_texto", "carrera_codigo"))
    return mejor, ganadas


@bp.post("/api/minijuegos/corredor")
@login_required
def elegir_corredor():
    data = json_body()
    if isinstance(data, tuple):
        return data
    cid = str(data.get("id") or "")
    if cid not in CORREDORES:
        return api_error("Ese personaje no existe.")
    if cid in REQUISITOS:
        tipo, valor = REQUISITOS[cid]
        mejor, ganadas = _stats_carrera(current_user.id)
        tiene = {"ppm": mejor, "ganadas": ganadas, "nivel": get_profile(current_user).nivel}[tipo]
        if tiene < valor:
            return api_error("Todavía no desbloqueas ese personaje.")
    A.guardar(current_user.id, "corredor", cid)
    db.session.commit()
    return jsonify(ok=True, corredor=cid)


@bp.get("/api/minijuegos/")
@login_required
def minijuegos():
    from servicios.zona import hoy_de
    p = get_profile(current_user)
    records = A.leer(current_user.id, "minijuegos", {}) or {}
    hoy = hoy_de(p).isoformat()
    premiadas = (A.leer(current_user.id, "minijuegos_hoy", {}) or {}).get(hoy, 0)
    # Récords de tus amigos (para picarse)
    from models import Friendship, PerfilExtra
    amigos = [f.a_usuario_id if f.de_usuario_id == current_user.id else f.de_usuario_id for f in Friendship.query.filter(
        Friendship.estado == "aceptada", (Friendship.de_usuario_id == current_user.id) | (Friendship.a_usuario_id == current_user.id)).all()]
    ids = amigos + [current_user.id]
    nombres = {u.id: u.nombre.split(" ")[0] for u in User.query.filter(User.id.in_(ids)).all()}
    tabla = {j: [] for j in JUEGOS}
    for e in PerfilExtra.query.filter(PerfilExtra.usuario_id.in_(ids)).all():
        for j, r in ((e.datos or {}).get("minijuegos") or {}).items():
            if j in tabla and isinstance(r, dict):
                tabla[j].append({"nombre": nombres.get(e.usuario_id, "?"), "yo": e.usuario_id == current_user.id, "mejor": r.get("mejor", 0)})
    for j in tabla:
        tabla[j] = sorted(tabla[j], key=lambda x: -x["mejor"])[:10]
    mejor, ganadas = _stats_carrera(current_user.id)
    return jsonify(records=records, premiadas=premiadas, max_premiadas=premiadas_de(p.usuario_id), nivel=p.nivel, ranking=tabla, juegos=JUEGOS,
                   corredor=A.leer(current_user.id, "corredor", "codi") or "codi", mejor_ppm=mejor, ganadas=ganadas,
                   juego_del_dia=juego_del_dia(hoy_de(p)))


@bp.post("/api/minijuegos/resultado")
@login_required
def resultado_minijuego():
    """{juego, puntos (ppm en carreras), precision, posicion (carreras: 1 = ganaste)} → premio (unas pocas partidas al día) y récord."""
    from servicios.zona import hoy_de
    data = json_body()
    if isinstance(data, tuple):
        return data
    juego = data.get("juego")
    if juego not in JUEGOS:
        return api_error("Ese minijuego no existe.")
    if too_many(f"minijuego:{current_user.id}", 30, 600):
        return api_error("Muchas partidas seguidas: descansa un poco 😉", 429)
    try:
        puntos = max(0, min(int(data.get("puntos") or 0), 250 if juego.startswith("carrera") or juego == "mecanografia" else 100))
        precision = max(0, min(int(data.get("precision") or 0), 100))
        posicion = max(1, min(int(data.get("posicion") or 4), 4))
    except (TypeError, ValueError):
        return api_error("Resultado no válido.")
    dif = data.get("dificultad") if data.get("dificultad") in ("facil", "medio", "dificil") else "medio"
    p = _perfil_bloqueado()
    del_dia = juego == juego_del_dia(hoy_de(p))
    hoy = hoy_de(p).isoformat()
    cuenta = A.leer(p.usuario_id, "minijuegos_hoy", {}) or {}
    hechas = int(cuenta.get(hoy, 0))
    records = dict(A.leer(p.usuario_id, "minijuegos", {}) or {})
    r = dict(records.get(juego) or {"mejor": 0, "partidas": 0})
    # el récord general es de medio o difícil (en fácil los textos son cortos); cada dificultad guarda además el suyo
    nuevo_record = puntos > r.get("mejor", 0) and (precision >= 80 or not juego.startswith("carrera")) and not (juego.startswith("carrera") and dif == "facil")
    if nuevo_record:
        r["mejor"] = puntos
    if juego.startswith("carrera") and precision >= 80:
        pd = dict(r.get("por_dificultad") or {})
        pd[dif] = max(int(pd.get(dif) or 0), puntos)
        r["por_dificultad"] = pd
    r["partidas"] = r.get("partidas", 0) + 1
    if juego.startswith("carrera") and posicion == 1:
        r["ganadas"] = r.get("ganadas", 0) + 1
    records[juego] = r
    A.guardar(p.usuario_id, "minijuegos", records)
    gano = (posicion == 1) if juego.startswith("carrera") else puntos >= 60
    premios, xp, gemas = [], 0, 0
    if hechas < premiadas_de(p.usuario_id) and (puntos > 0):
        xp = 10 + (5 if gano else 0) + (5 if juego.startswith("carrera") and dif == "dificil" and gano else 0)
        gemas = 3 if gano else 0
        if del_dia:
            xp, gemas = xp * 2, max(2, gemas * 2)
        p.diamante += gemas
        A.guardar(p.usuario_id, "minijuegos_hoy", {hoy: hechas + 1})
        premios += award_xp(p, xp)
    if juego.startswith("carrera") and posicion == 1 and precision >= 85:
        x = dar_logro(p, "carrera")
        if x:
            premios.append(x)
    if juego.startswith("carrera") and puntos >= 80 and precision >= 90:
        x = dar_logro(p, "dedos_fuego")
        if x:
            premios.append(x)
    db.session.commit()
    from servicios.eventos_juego import multiplicador
    return jsonify(ok=True, xp=xp * multiplicador(p, "xp"), diamantes=gemas, del_dia=del_dia and bool(xp), record=nuevo_record, mejor=r["mejor"], premiadas=min(hechas + 1, premiadas_de(p.usuario_id)),
                   max_premiadas=premiadas_de(p.usuario_id), desafios_completados=premios)


# ===================================================================================== cosquillas a Codi ====
@bp.post("/api/codi/cosquillas")
@login_required
def cosquillas():
    """La mascota avisa cuando la tocaste 20 veces en un rato (logro secreto)."""
    if too_many(f"cosquillas:{current_user.id}", 5, 3600):
        return api_error("Ya basta de cosquillas 🤭", 429)
    p = _perfil_bloqueado()
    x = dar_logro(p, "cosquillas")
    db.session.commit()
    return jsonify(logro=x)


# ====================================================================================== álbum en el panel ====
@bp.get("/api/admin/album")
@adm.requiere_admin
def admin_album():
    from sqlalchemy import func
    cfg = A.config_admin()
    duenos = dict(db.session.query(CartaObtenida.clave, func.count()).group_by(CartaObtenida.clave).all())
    cat = A.catalogo(cfg, con_ocultas=True)
    pags = A.paginas(cfg)
    return jsonify(paginas=[{"id": k, **v, "cartas": sum(1 for c in cat.values() if c["pagina"] == k)} for k, v in pags.items()],
                   cartas=[{**c, "duenos": duenos.get(k, 0), "oculta": bool(c.get("oculta")), "admin": bool(c.get("admin")), "poder_fijo": c.get("poder") or "",
                             "poder": A.poder_de(c)} for k, c in cat.items()],
                   rarezas=list(A.RAREZAS), poderes={k: {"nombre": v["nombre"], "emoji": v["emoji"]} for k, v in A.PODERES.items()},
                   config_poderes=A.config_poderes(), en_mazo=_cuantos_mazo())


def _cuantos_mazo():
    """Cuántas personas tienen al menos una carta en su mazo (para ver si la gente usa los poderes)."""
    from models import PerfilExtra
    try:
        return sum(1 for e in PerfilExtra.query.all() if (e.datos or {}).get("mazo"))
    except Exception:  # noqa: BLE001
        return 0


@bp.post("/api/admin/album/poderes")
@adm.requiere_admin
def admin_poderes():
    """{activo, mazo}: enciende o apaga los poderes de las cartas y cuántas caben en el mazo."""
    data = json_body()
    if isinstance(data, tuple):
        return data
    try:
        cfg = {"activo": data.get("activo", True) is not False, "mazo": max(1, min(5, int(data.get("mazo") or 3)))}
    except (TypeError, ValueError):
        return api_error("Número de cartas no válido.")
    poner_ajuste("album_poderes", cfg)
    db.session.commit()
    return jsonify(ok=True, config_poderes=A.config_poderes())


def _guardar_cfg(cfg):
    poner_ajuste("album_admin", cfg)
    db.session.commit()


@bp.post("/api/admin/album/carta")
@adm.requiere_admin
def admin_carta():
    """Crea una carta nueva (sin clave) o edita una (las de fábrica guardan solo los cambios)."""
    data = json_body()
    if isinstance(data, tuple):
        return data
    cfg = A.config_admin()
    nombre = str(data.get("nombre") or "").strip()[:40]
    if not nombre:
        return api_error("Ponle nombre a la carta.")
    rareza = data.get("rareza") if data.get("rareza") in A.RAREZAS else "comun"
    pagina = str(data.get("pagina") or "")
    if pagina not in A.paginas(cfg):
        return api_error("Elige una página del álbum.")
    campos = {"nombre": nombre, "emoji": str(data.get("emoji") or "🃏")[:8], "rareza": rareza, "texto": str(data.get("texto") or "").strip()[:160],
              "en_sobres": data.get("en_sobres", True) is not False,
              "poder": data.get("poder") if data.get("poder") in A.PODERES else ""}
    clave = str(data.get("clave") or "")
    base = A._catalogo_base()
    if clave in base:
        cfg["cambios"][clave] = campos
    elif clave and any(x["clave"] == clave for x in cfg["cartas"]):
        cfg["cartas"] = [{**x, **campos, "pagina": pagina} if x["clave"] == clave else x for x in cfg["cartas"]]
    else:
        clave = f"admin:{re.sub(r'[^a-z0-9]+', '_', nombre.lower()).strip('_')[:30]}_{random.randint(100, 999)}"
        cfg["cartas"].append({"clave": clave, "pagina": pagina, **campos})
    _guardar_cfg(cfg)
    return jsonify(ok=True, clave=clave)


@bp.post("/api/admin/album/ocultar")
@adm.requiere_admin
def admin_ocultar():
    data = json_body()
    if isinstance(data, tuple):
        return data
    cfg = A.config_admin()
    clave = str(data.get("clave") or "")
    ocultas = set(cfg["ocultas"])
    if data.get("ocultar", True):
        ocultas.add(clave)
    else:
        ocultas.discard(clave)
    cfg["ocultas"] = sorted(ocultas)
    _guardar_cfg(cfg)
    return jsonify(ok=True)


@bp.delete("/api/admin/album/carta")
@adm.requiere_admin
def admin_borrar_carta():
    """Borra una carta creada en el panel (las de fábrica solo se ocultan). Quien la tenía la pierde."""
    data = json_body()
    if isinstance(data, tuple):
        return data
    cfg = A.config_admin()
    clave = str(data.get("clave") or "")
    if not any(x["clave"] == clave for x in cfg["cartas"]):
        return api_error("Solo se pueden borrar las cartas creadas en el panel; las de fábrica se ocultan.")
    cfg["cartas"] = [x for x in cfg["cartas"] if x["clave"] != clave]
    CartaObtenida.query.filter_by(clave=clave).delete()
    _guardar_cfg(cfg)
    return jsonify(ok=True)


@bp.post("/api/admin/album/pagina")
@adm.requiere_admin
def admin_pagina():
    data = json_body()
    if isinstance(data, tuple):
        return data
    cfg = A.config_admin()
    nombre = str(data.get("nombre") or "").strip()[:40]
    if not nombre:
        return api_error("Ponle nombre a la página.")
    try:
        premio = max(0, min(int(data.get("premio") or 150), 5000))
    except (TypeError, ValueError):
        return api_error("El premio debe ser un número.")
    campos = {"nombre": nombre, "emoji": str(data.get("emoji") or "📘")[:8], "premio": premio, "titulo": str(data.get("titulo") or "").strip()[:40],
              "texto": str(data.get("texto") or "").strip()[:160]}
    pid = str(data.get("id") or "")
    if pid in A.PAGINAS:
        return api_error("Las páginas de fábrica no se editan aquí.")
    if pid and any(p["id"] == pid for p in cfg["paginas"]):
        cfg["paginas"] = [{**p, **campos} if p["id"] == pid else p for p in cfg["paginas"]]
    else:
        pid = f"p_{re.sub(r'[^a-z0-9]+', '_', nombre.lower()).strip('_')[:24]}_{random.randint(10, 99)}"
        cfg["paginas"].append({"id": pid, **campos})
    _guardar_cfg(cfg)
    return jsonify(ok=True, id=pid)


@bp.delete("/api/admin/album/pagina")
@adm.requiere_admin
def admin_borrar_pagina():
    data = json_body()
    if isinstance(data, tuple):
        return data
    cfg = A.config_admin()
    pid = str(data.get("id") or "")
    if not any(p["id"] == pid for p in cfg["paginas"]):
        return api_error("Solo se pueden borrar páginas creadas en el panel.")
    quitar = [x["clave"] for x in cfg["cartas"] if x.get("pagina") == pid]
    cfg["paginas"] = [p for p in cfg["paginas"] if p["id"] != pid]
    cfg["cartas"] = [x for x in cfg["cartas"] if x.get("pagina") != pid]
    if quitar:
        CartaObtenida.query.filter(CartaObtenida.clave.in_(quitar)).delete(synchronize_session=False)
    _guardar_cfg(cfg)
    return jsonify(ok=True)


@bp.post("/api/admin/album/dar")
@adm.requiere_admin
def admin_dar():
    """Regala sobres o una carta a una cuenta: {usuario_id, sobres} o {usuario_id, clave}."""
    data = json_body()
    if isinstance(data, tuple):
        return data
    try:
        uid = int(data.get("usuario_id"))
    except (TypeError, ValueError):
        return api_error("Falta la cuenta.")
    if not db.session.get(User, uid):
        return api_error("Esa cuenta no existe.", 404)
    if data.get("clave"):
        if data["clave"] not in A.catalogo():
            return api_error("Esa carta no existe.")
        A.dar_carta(uid, data["clave"])
    else:
        try:
            n = max(1, min(int(data.get("sobres") or 1), 50))
        except (TypeError, ValueError):
            return api_error("¿Cuántos sobres?")
        A.dar_sobres(uid, n)
    db.session.commit()
    return jsonify(ok=True)


# ================================================================================ admin: minijuegos ====
@bp.get("/api/admin/minijuegos")
@adm.requiere_admin
def admin_minijuegos():
    """Cuánto se juega cada minijuego, los mejores récords, las mascotas más elegidas y los ajustes."""
    from collections import Counter
    from models import PerfilExtra
    from servicios import premium as P
    from servicios.zona import hoy_de
    extras = PerfilExtra.query.all()
    nombres = {u.id: u.nombre for u in User.query.with_entities(User.id, User.nombre).all()}
    stats = {k: {"partidas": 0, "jugadores": 0, "ganadas": 0, "mejor": None} for k in JUEGOS}
    mascotas, corredores, dif = Counter(), Counter(), Counter()
    for e in extras:
        d = e.datos or {}
        mascotas[(d.get("perfil") or {}).get("companero") or "codi"] += 1
        if d.get("corredor"):
            corredores[d["corredor"]] += 1
        for k, r in (d.get("minijuegos") or {}).items():
            if k not in stats or not isinstance(r, dict):
                continue
            s = stats[k]
            s["partidas"] += int(r.get("partidas") or 0); s["jugadores"] += 1; s["ganadas"] += int(r.get("ganadas") or 0)
            if r.get("mejor") and (not s["mejor"] or r["mejor"] > s["mejor"]["valor"]):
                s["mejor"] = {"valor": r["mejor"], "nombre": nombres.get(e.usuario_id, "?"), "usuario_id": e.usuario_id}
            for nd in (r.get("por_dificultad") or {}):
                dif[nd] += 1
    p = Profile.query.first()
    return jsonify(juegos=[{"id": k, "nombre": v, **stats[k]} for k, v in JUEGOS.items()], mascotas=dict(mascotas.most_common()),
                   corredores=dict(corredores.most_common()), dificultades=dict(dif), config=config_minijuegos(),
                   juego_del_dia=JUEGOS.get(juego_del_dia(hoy_de(p))) if p else None,
                   cofre={"diamantes": P.cofre_valores()["diamantes"], "polvo": P.cofre_valores()["polvo"], "sobres": P.cofre_valores()["sobres"]})


@bp.post("/api/admin/minijuegos/config")
@adm.requiere_admin
def admin_minijuegos_config():
    """{premiadas, premiadas_premium, cofre_diamantes, cofre_polvo, cofre_sobres}"""
    from servicios import premium as P
    data = json_body()
    if isinstance(data, tuple):
        return data
    try:
        cfg = {"premiadas": max(1, min(50, int(data.get("premiadas") or PREMIADAS_AL_DIA))),
               "premiadas_premium": max(1, min(100, int(data.get("premiadas_premium") or PREMIADAS_PREMIUM)))}
        cofre = {"diamantes": max(0, min(10000, int(data.get("cofre_diamantes") or 0))), "polvo": max(0, min(10000, int(data.get("cofre_polvo") or 0))),
                 "sobres": max(0, min(20, int(data.get("cofre_sobres") or 0)))}
    except (TypeError, ValueError):
        return api_error("Números no válidos.")
    poner_ajuste("minijuegos_cfg", cfg)
    poner_ajuste("premium_cofre", cofre)
    db.session.commit()
    return jsonify(ok=True, config=config_minijuegos(), cofre=P.cofre_valores())


# ================================================================================ 🏙️ Ciudad del Código ====
def _mundo():
    """Islas y encargos de la ciudad (se calculan una vez por petición)."""
    from servicios import ciudad as CI
    env = request.environ   # se guarda en la petición (g puede durar más, p. ej. en pruebas)
    if "cc.ciudad_mundo" not in env:
        from servicios.zona import hoy_de
        CI.aplicar()
        islas = CI.islas()
        env["cc.ciudad_mundo"] = (islas, CI.misiones(islas, hoy_de(get_profile(current_user)).isoformat()))
    return env["cc.ciudad_mundo"]


def _hechas_hoy(d, hoy):
    """Lo hecho que cuenta hoy: los encargos fijos (para siempre) + los del día (se renuevan a medianoche)."""
    from servicios import ciudad as CI
    fijas = [x for x in d.get("hechas") or [] if x in CI.POR_ID]
    return fijas + list((d.get("hechas_dia") or {}).get(hoy, []))


def _conteo_islas(d):
    """Trabajos hechos por isla (guardado). Si es una partida vieja, se calcula con lo que ya había hecho."""
    from servicios import ciudad as CI
    if "por_isla" in d:
        return dict(d["por_isla"])
    islas = _mundo()[0]
    grupo = {b["id"]: b["isla"] for b in islas}
    conteo = {}
    for x in d.get("hechas") or []:
        m = CI.mision(x, _mundo()[1])
        if m and grupo.get(m["distrito"]):
            conteo[grupo[m["distrito"]]] = conteo.get(grupo[m["distrito"]], 0) + 1
    return conteo


def _ciudad_estado(uid, p):
    from servicios import ciudad as CI
    from servicios.zona import hoy_de
    d = A.leer(uid, "ciudad", {}) or {}
    hoy = hoy_de(p).isoformat()
    premiadas = int((d.get("premiadas") or {}).get(hoy, 0))
    rep = int(d.get("reputacion") or 0)
    hechas = _hechas_hoy(d, hoy)
    abiertas = CI.islas_abiertas(hechas, *_mundo(), conteo=_conteo_islas(d))
    props = [k for k in d.get("propiedades") or [] if k in CI.PROPIEDADES]
    renta = sum(CI.PROPIEDADES[k]["renta"] for k in props) if d.get("renta_dia") != hoy else 0
    return d, hoy, premiadas, {
        "dinero": int(d.get("dinero") or 0), "reputacion": rep, "estrellas": CI.estrellas(rep), "hechas": hechas,
        "premiadas": premiadas, "max_premiadas": CI.PREMIADAS_DIA, "islas_abiertas": abiertas,
        "garaje": [k for k in d.get("garaje") or [] if k in CI.VEHICULOS],
        "vehiculo": d.get("vehiculo") if d.get("vehiculo") in CI.VEHICULOS and d.get("vehiculo") in (d.get("garaje") or []) else "",
        "color": d.get("color") or CI.COLORES_VEHICULO[0], "colores": d.get("colores") or [CI.COLORES_VEHICULO[0]],
        "mejoras": [k for k in d.get("mejoras") or [] if k in CI.MEJORAS], "propiedades": props, "renta_pendiente": renta,
        "pistas": int(d.get("pistas") or 0), "cafes": int(d.get("cafes") or 0), "mapas": int(d.get("mapas") or 0), "paquetes": list(d.get("paquetes") or []),
        "racha_dif": int(d.get("racha_dif") or 0), "confianza": _confianza(d), "nivel_confianza": CI.nivel_confianza(_confianza(d)),
        "factor_pago": round(CI.factor_pago(_confianza(d), rep), 2), "bono_estrella": CI.BONO_ESTRELLA,
        "siguiente_estrella": next((x for x in (100, 350, 900, 1800, 3000) if x > rep), None), "busqueda": int(d.get("busqueda") or 0) if CI.interruptor("policia") else 0,
        "ficha": _ficha(d)[0] if CI.interruptor("policia") else 0, "ficha_hasta": (_ficha(d)[1].isoformat() if _ficha(d)[1] and CI.interruptor("policia") else None),   # policía apagada desde el admin: nadie te persigue
        "hackeadas": list(d.get("hackeadas") or []), "robos_hoy": int((d.get("robos") or {}).get(hoy, 0)), "arrestos": int(d.get("arrestos") or 0), "robado": d.get("robado") or "",
        "vip": CI.vip_del_dia(hoy, abiertas, _mundo()[1]), "activo": (d.get("activo") or {}).get("id", ""),
        "modalidades": CI.MODALIDADES, "clima": CI.clima_del_dia(hoy), "historia": _historia_estado(d), "camino": _camino_info(d, abiertas),
        "carreras_hoy": int((d.get("carreras") or {}).get(hoy, 0)), "carreras_dia": CI.CARRERAS_DIA, "carreras_mejor": d.get("carreras_mejor") or {},
        "titulo": d.get("titulo") or "", "interruptores": {k: CI.interruptor(k) for k in CI.INTERRUPTORES},
        "por_isla": _conteo_islas(d), "siguiente_isla": _siguiente_isla(d, abiertas), "trabajos_isla": CI.TRABAJOS_ISLA,
        "casa_abierta": _casa_abierta(d), "casas_robadas": list((d.get("casas_robadas") or {}).get(hoy, [])),
        "objetos_casa": {k: [v[0], v[1], v[2]] for k, v in CI.OBJETOS_CASA.items()},
        "bolsa": {k: int(v) for k, v in (d.get("bolsa") or {}).items() if k in CI.OBJETOS_CASA and int(v) > 0},
        "catalogo_muebles": {k: list(v) for k, v in CI.MUEBLES.items()}, "muebles": d.get("muebles") or {}, "casa_muebles": d.get("casa_muebles") or [],
        "metro_precio": CI.METRO_PRECIO, "taxi": [CI.TAXI_MIN, CI.TAXI_MAX],
        "venta": CI.VENTA_FICHADO if (int(d.get("busqueda") or 0) or _ficha(d)[0]) else CI.VENTA_COMPRAVENTA, "devolver_confianza": CI.DEVOLVER_CONFIANZA,
        "eventos_hoy": int((d.get("eventos") or {}).get(hoy, 0)), "eventos_dia": CI.EVENTOS_DIA,
        "eventos": {k: {"titulo": e["titulo"], "texto": e["texto"], "ops": {o: {"msg": v["msg"], "malo": v.get("confianza", 0) < 0} for o, v in e["ops"].items()}} for k, e in CI.EVENTOS.items()}}


def _siguiente_isla(d, abiertas):
    """Qué isla sigue y cuánto falta: «7 de 15 trabajos en la Isla de los Lenguajes para abrir la Isla de Datos»."""
    from servicios import ciudad as CI
    islas, mis = _mundo()
    grupo = {b["id"]: b["isla"] for b in islas}
    orden = [g for g in CI.GRUPOS if any(b["isla"] == g["id"] for b in islas)]
    ab = {grupo.get(b) for b in abiertas}
    conteo = _conteo_islas(d)
    for k in range(1, len(orden)):
        if orden[k]["id"] not in ab:
            prev = orden[k - 1]
            de_prev = [m for m in mis if grupo.get(m["distrito"]) == prev["id"]]
            hechas = set(_hechas_hoy(d, ""))
            hechos = max(sum(1 for m in de_prev if m["id"] in hechas), int(conteo.get(prev["id"], 0)))
            return {"id": orden[k]["id"], "nombre": orden[k]["nombre"], "desde": prev["id"], "desde_nombre": prev["nombre"],
                    "hechos": hechos, "meta": min(CI.TRABAJOS_ISLA, len(de_prev))}
    return None


def _casa_abierta(d):
    from servicios import ciudad as CI
    ab = d.get("casa_abierta") or {}
    try:
        if ab and utcnow() < datetime.fromisoformat(ab["hasta"]):
            return {"id": ab["id"], "hasta": ab["hasta"], "tomados": ab.get("tomados", []), "objetos": CI.objetos_de_casa(ab["id"])}
    except (KeyError, TypeError, ValueError):
        pass
    return None


def _historia_estado(d):
    from servicios import ciudad as CI
    h = d.get("historia") or {}
    cap, paso, karma = int(h.get("cap") or 0), int(h.get("paso") or 0), int(h.get("karma") or 0)
    if cap >= len(CI.HISTORIA):
        return {"cap": cap, "paso": 0, "terminada": True, "karma": karma}
    return {"cap": cap, "paso": paso, "terminada": False, "karma": karma}


def _camino_info(d, abiertas):
    """El camino de vida (policía, delincuente o ciudadano) y el nivel en el que vas, sin la respuesta."""
    from servicios import caminos as K
    h = _historia_estado(d)
    c = d.get("camino") or {}
    tipo = c.get("tipo")
    if tipo not in K.CAMINOS:
        return {"tipo": "", "puede_elegir": h["terminada"], "sugerido": K.camino_por_karma(h["karma"]), "opciones": K.resumen()}
    n = int(c.get("nivel") or 1)
    info = {"tipo": tipo, "nombre": K.CAMINOS[tipo]["nombre"], "nivel": n, "paso": int(c.get("paso") or 0), "honor": int(c.get("honor") or 0),
            "rango": K.rango(tipo, min(n, K.NIVELES)), "villano": K.CAMINOS[tipo]["villano"], "niveles": K.NIVELES, "arcos": [a["titulo"] for a in K.CAMINOS[tipo]["arcos"]],
            "terminado": n > K.NIVELES, "final": c.get("final"), "decisiones": c.get("decisiones") or {}, "vehiculo": K.PREMIO_VEHICULO[tipo],
            "giro": c.get("giro"), "otros": {k: int(v.get("nivel") or 1) for k, v in (c.get("progreso") or {}).items() if k != tipo}}
    if n <= K.NIVELES:
        info["actual"] = K.publico(K.nivel(tipo, n, c.get("sitios") or K.sitios_nivel(tipo, n, abiertas)))
    return info


def _sancion(d):
    """¿Está expulsado de la ciudad? Devuelve el mensaje o None."""
    from datetime import datetime
    hasta = d.get("expulsado_hasta")
    if not hasta:
        return None
    try:
        fin = datetime.fromisoformat(hasta)
    except ValueError:
        return None
    if fin.tzinfo is None:
        from datetime import timezone
        fin = fin.replace(tzinfo=timezone.utc)
    if fin <= utcnow():
        return None
    return f"Un administrador te sacó de la Ciudad del Código hasta el {fin.strftime('%d/%m %H:%M')} (UTC). Motivo: {d.get('expulsado_motivo') or 'no respetar las normas'}."


def _confianza(d):
    from servicios import ciudad as CI
    return int(d["confianza"]) if d.get("confianza") is not None else CI.CONFIANZA_INICIAL


def _cambiar_confianza(d, delta, rol=True):
    d["confianza"] = max(0, min(100, _confianza(d) + delta))
    if rol:
        _revisar_rol(d)


def _revisar_rol(d):
    """El rol no es para siempre: un policía que roba pierde la placa y pasa a la historia del ladrón; un ladrón que
    trabaja honrado deja la calle; un ciudadano se tuerce o lo recluta la comisaría. Cada camino guarda su avance."""
    from servicios import ciudad as CI
    c = d.get("camino") or {}
    tipo, conf = c.get("tipo"), _confianza(d)
    nuevo = None
    if tipo == "policia" and conf < CI.GIRO_POLICIA_A_LADRON:
        nuevo = "delincuente"
    elif tipo == "delincuente" and conf >= CI.GIRO_LADRON_A_CIUDADANO:
        nuevo = "ciudadano"
    elif tipo == "ciudadano" and conf < CI.GIRO_CIUDADANO_A_LADRON:
        nuevo = "delincuente"
    elif tipo == "ciudadano" and conf >= CI.GIRO_CIUDADANO_A_POLICIA and not _ficha(d)[0] and not int(d.get("busqueda") or 0):
        nuevo = "policia"
    if not nuevo:
        return None
    prog = dict(c.get("progreso") or {})
    prog[tipo] = {k: c.get(k) for k in ("nivel", "paso", "honor", "decisiones", "final") if c.get(k) is not None}
    otro = prog.get(nuevo) or {"nivel": 1, "paso": 0, "honor": 0}
    titulo, texto = CI.GIROS[(tipo, nuevo)]
    d["camino"] = {**otro, "tipo": nuevo, "sitios": [], "progreso": prog,
                   "giro": {"id": utcnow().isoformat(), "de": tipo, "a": nuevo, "titulo": titulo, "texto": texto}}
    if nuevo == "policia":
        d["busqueda"] = 0
    return nuevo


def _castigo(d, cual):
    from servicios import ciudad as CI
    d["reputacion"] = max(0, int(d.get("reputacion") or 0) - CI.REP_CASTIGO[cual])


FICHA_MIN = 20   # minutos que la policía te tiene fichado después de tu último delito


def _ficha(d):
    """Cuántas estrellas tienes en tu ficha (aunque ya te hayas escapado) y hasta cuándo dura."""
    f = d.get("ficha") or {}
    try:
        hasta = datetime.fromisoformat(f["hasta"])
    except (KeyError, TypeError, ValueError):
        return 0, None
    return (int(f.get("nivel") or 0), hasta) if utcnow() < hasta else (0, None)


def _buscar(d, estrellas):
    """Las estrellas se acumulan: si hiciste algo malo hace poco (aunque te hayas escapado), sigues fichado y el
    siguiente delito suma encima. La ficha se borra si pasan FICHA_MIN minutos sin delitos, o si pagas en la comisaría."""
    from servicios import ciudad as CI
    if not CI.interruptor("policia"):
        return
    ficha, _hasta = _ficha(d)
    nuevo = max(0, min(CI.MAX_BUSQUEDA, max(int(d.get("busqueda") or 0), ficha) + estrellas))
    d["busqueda"] = nuevo
    d["ficha"] = {"nivel": nuevo, "hasta": (utcnow() + timedelta(minutes=FICHA_MIN)).isoformat()}


def _ciudad_premio(p, d, hoy, dinero=0, gemas=0, xp=0):
    """Suma dinero de la ciudad y, si hay, diamantes y XP de la app."""
    d["dinero"] = int(d.get("dinero") or 0) + dinero
    premios = []
    if gemas:
        p.diamante += gemas
    if xp:
        premios += award_xp(p, xp)
    return premios


@bp.get("/api/ciudad/")
@login_required
def ciudad():
    from servicios import ciudad as CI
    p = get_profile(current_user)
    CI.aplicar()
    if not CI.interruptor("abierta"):
        return api_error("La Ciudad del Código está cerrada por mantenimiento. Vuelve en un rato.", 503)
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    if _sancion(_d):
        return api_error(_sancion(_d), 403)
    islas, mis = _mundo()
    return jsonify(islas=islas, grupos=CI.grupos_publicos(), abre_con=CI.TRABAJOS_ISLA, premio_isla=CI.PREMIO_ISLA,
                   misiones=[CI.publica(m, current_user.id) for m in mis],
                   capitulos=[{"id": c["id"], "titulo": c["titulo"], "isla": c["isla"], "premio": c["premio"], "pasos": c["pasos"]} for c in CI.HISTORIA],
                   tiendas={"vehiculos": {k: v for k, v in CI.VEHICULOS.items() if (v.get("activo", True) and not v.get("premio")) or k in est["garaje"]}, "colores": CI.COLORES_VEHICULO, "pintura": CI.PRECIO_PINTURA,
                            "mejoras": CI.MEJORAS, "propiedades": CI.PROPIEDADES, "kiosco": CI.KIOSCO},
                   cien=_cien(_d, est), total_paquetes=len(islas) * CI.PAQUETES_POR_ISLA, paquetes_isla=CI.PAQUETES_POR_ISLA, pago_paquete=CI.PAGO_PAQUETE, fechorias=CI.FECHORIAS, robos_dia=CI.ROBOS_DIA,
                   multa_estrella=CI.MULTA_POR_ESTRELLA, precio_despiste=CI.PRECIO_DESPISTE,
                   corredor=A.leer(current_user.id, "corredor", "codi") or "codi", yo_id=current_user.id,
                   yo=((p.alias if p.alias else (current_user.nombre or "Tú").split(" ")[0]) or "Tú")[:20], **est)


@bp.post("/api/ciudad/resolver")
@login_required
def ciudad_resolver():
    """{id, respuesta}: ¿arreglaste el código? Si sí, cobras el trabajo (y en los primeros del día, XP y diamantes)."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    m = CI.mision(str(data.get("id") or ""), _mundo()[1])
    if not m:
        return api_error("Ese encargo no existe.")
    respuesta = data.get("respuesta", data.get("opcion"))
    if respuesta is None or respuesta == "":
        return api_error("Escribe o elige una respuesta.")
    p = _perfil_bloqueado()
    d, hoy, premiadas, est = _ciudad_estado(current_user.id, p)
    if m["distrito"] not in est["islas_abiertas"]:
        return api_error("Esa isla todavía está cerrada.")
    if est["busqueda"]:
        return api_error("Con la policía detrás de ti nadie te abre la puerta. Piérdela o entrégate primero.", 409)
    mod = CI.modalidad(m)
    activo = d.get("activo") or {}
    if mod == "entrega" and activo.get("id") != m["id"]:
        return api_error("Primero recoge el arreglo con el cliente y llévalo al punto de entrega.")
    paso2 = mod == "doble" and int(data.get("paso") or 1) == 2
    doble = d.get("doble") or {}
    revisar = m
    if paso2:
        if doble.get("id") != m["id"]:
            return api_error("Primero resuelve el primer problema.")
        revisar = CI.mision(doble.get("reto"), _mundo()[1]) or m
    seguidos = dict(d.get("fallos_mision") or {})
    # un servidor se revisa con el estado que guarda el servidor, no con lo que mande el navegador
    sesion = _sesion_pc(d, "m:" + revisar["id"], revisar["pc"]) if revisar.get("tipo") == "pc" else None
    if not CI.es_correcta(revisar, current_user.id, respuesta, sesion):
        d["fallos"] = int(d.get("fallos") or 0) + 1
        d["racha_dif"] = 0
        seguidos[m["id"]] = int(seguidos.get(m["id"], 0)) + 1
        policia = seguidos[m["id"]] >= CI.FALLOS_POLICIA
        if policia:
            seguidos[m["id"]] = 0
            f = CI.FECHORIAS["mal_trabajo"]
            _buscar(d, f["estrellas"]); _cambiar_confianza(d, f["confianza"]); _castigo(d, "mal_trabajo")
        d["fallos_mision"] = seguidos
        A.guardar(current_user.id, "ciudad", d)
        db.session.commit()
        _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
        if policia:
            return jsonify(ok=False, policia=True, mensaje="Dañaste el código tres veces y el cliente llamó a la policía.", **est)
        if revisar.get("tipo") == "pc":
            from servicios import computador as PC
            return jsonify(ok=False, mensaje=PC.revisar_pc(revisar["pc"], respuesta, sesion)[1], intentos_quedan=CI.FALLOS_POLICIA - seguidos[m["id"]], **est)
        return jsonify(ok=False, mensaje="Ese no es el arreglo. Vuelve a leer el código con calma: el error está en un detalle.",
                       intentos_quedan=CI.FALLOS_POLICIA - seguidos[m["id"]], **est)
    seguidos.pop(m["id"], None)
    d["fallos_mision"] = seguidos
    d.get("pc_sesiones", {}).pop("m:" + revisar["id"], None)   # resuelto: el servidor se cierra
    if mod == "doble" and not paso2:
        # primer problema listo: el cliente tiene otro
        import random as _r
        otros = [x for x in _mundo()[1] if x["distrito"] == m["distrito"] and x["id"] != m["id"] and x["tipo"] in ("opcion", "escribir", "linea")]
        segundo = _r.choice(otros) if otros else None
        if segundo:
            d["doble"] = {"id": m["id"], "reto": segundo["id"]}
            A.guardar(current_user.id, "ciudad", d)
            db.session.commit()
            return jsonify(ok=True, sigue=True, mensaje="¡Uno menos! Pero el cliente tiene otro problema…", reto=CI.publica(segundo, current_user.id), **est)
    d.pop("doble", None)
    bono = 0
    if mod == "urgente" and activo.get("id") == m["id"] and utcnow().timestamp() - float(activo.get("desde") or 0) <= CI.MODALIDADES["urgente"]["segundos"] + 5:
        bono = CI.MODALIDADES["urgente"]["bono"]
    elif mod in ("entrega", "doble"):
        bono = CI.MODALIDADES[mod]["bono"]
    if activo.get("id") == m["id"]:
        d.pop("activo", None)
    antes = est["islas_abiertas"]
    nueva = m["id"] not in est["hechas"]
    pr = CI.premio_de(m)
    factor = CI.factor_pago(_confianza(d), int(d.get("reputacion") or 0))
    pago = round((m["pago"] if nueva else m["pago"] // 4) * factor * (1 + bono))
    confia = _confianza(d) >= 40
    if nueva:
        _cambiar_confianza(d, CI.SUBE_CONFIANZA["jefe" if m["jefe"] else m["dif"]])
    else:
        _cambiar_confianza(d, 1)
    if m["id"] in (d.get("hackeadas") or []):
        d["hackeadas"] = [x for x in d["hackeadas"] if x != m["id"]]
    d["reputacion"] = int(d.get("reputacion") or 0) + (pago // 2 if nueva else 5)
    if nueva:
        conteo = _conteo_islas(d)
        if CI.es_diaria(m):
            d["hechas_dia"] = {hoy: list((d.get("hechas_dia") or {}).get(hoy, [])) + [m["id"]]}
        else:
            d["hechas"] = list(d.get("hechas") or []) + [m["id"]]
        g_isla = CI.isla_de_barrio(m["distrito"], _mundo()[0])
        conteo[g_isla] = conteo.get(g_isla, 0) + 1
        d["por_isla"] = conteo
    d["racha_dif"] = int(d.get("racha_dif") or 0) + 1 if m["dif"] != "facil" else int(d.get("racha_dif") or 0)
    xp = gemas = 0
    if premiadas < CI.PREMIADAS_DIA:
        xp, gemas = (pr["xp"], pr["gemas"] if confia else 0) if nueva else (5, 0)
        if nueva and confia and m["id"] in est["vip"]:
            gemas *= 2
        d["premiadas"] = {hoy: premiadas + 1}
    elif nueva and m["jefe"] and confia:
        gemas = pr["gemas"]          # el gran trabajo siempre paga sus diamantes la primera vez
    premios = _ciudad_premio(p, d, hoy, pago, gemas, xp)
    isla_nueva = None
    despues = CI.islas_abiertas(_hechas_hoy(d, hoy), *_mundo(), conteo=d.get("por_isla"))
    if len(despues) > len(antes):
        isla_nueva = CI.isla_de_barrio(despues[-1], _mundo()[0])
        _ciudad_premio(p, d, hoy, CI.PREMIO_ISLA["dinero"], CI.PREMIO_ISLA["gemas"])
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, nueva=nueva, pago=pago, xp=xp, diamantes=gemas, explicacion=revisar["explicacion"], isla_nueva=isla_nueva, sin_confianza=not confia,
                   bono=round(bono * 100),
                   desafios_completados=premios, diamantes_total=p.diamante, **est)


def _pc_abierto(d, est, data):
    """(clave, pc) del computador que el jugador tiene abierto: el de una misión (id) o el paso de su camino (camino)."""
    from servicios import ciudad as CI
    from servicios import caminos as K
    if data.get("camino"):
        c = d.get("camino") or {}
        if not c.get("tipo") or int(c.get("nivel") or 1) > K.NIVELES:
            return None, None
        n = int(c.get("nivel") or 1)
        nv = K.nivel(c["tipo"], n, c.get("sitios") or K.sitios_nivel(c["tipo"], n, est["islas_abiertas"]))
        idx = min(int(c.get("paso") or 0), len(nv["pasos"]) - 1)
        paso = nv["pasos"][idx]
        return (f"c:{c['tipo']}:{n}:{idx}", paso.get("pc")) if paso.get("tipo") == "pc" else (None, None)
    m = CI.mision(str(data.get("id") or ""), _mundo()[1])
    if m and m.get("tipo") == "pc":
        return f"m:{m['id']}", m.get("pc")
    return None, None


def _sesion_pc(d, clave, pc):
    """El estado vivo del computador de una misión. Lo guarda el servidor en la partida del jugador; el navegador no lo manda."""
    from servicios import computador as PC
    ses = d.setdefault("pc_sesiones", {})
    if clave not in ses:
        ses[clave] = PC.sesion_nueva(pc)
    return ses[clave]


def _vista_pc(d, clave, pc):
    """Lo que ve el jugador al abrir el computador. Un servidor muestra solo su presentación (su estado lo lleva el servidor);
    un computador normal muestra el estado que guarda el servidor, tal como lo dejó la última vez."""
    from servicios import computador as PC
    if pc.get("servidor"):
        return PC.escenario(pc)
    ses = _sesion_pc(d, clave, pc)
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    return ses


@bp.get("/api/ciudad/pc")
@login_required
def ciudad_pc():
    """?id=: el computador (o servidor) del cliente tal como está, para revisarlo en CódigOS."""
    from servicios import ciudad as CI
    m = CI.mision(str(request.args.get("id") or ""), _mundo()[1])
    if not m or m.get("tipo") != "pc":
        return api_error("Ese computador no existe.", 404)
    d, _h, _pr, est = _ciudad_estado(current_user.id, _perfil_bloqueado())
    return jsonify(ok=True, pc=_vista_pc(d, f"m:{m['id']}", m["pc"]))


@bp.get("/api/ciudad/pc-camino")
@login_required
def ciudad_pc_camino():
    """El computador del paso actual de tu camino (cuando el paso es arreglar un computador de verdad)."""
    d, _h, _pr, est = _ciudad_estado(current_user.id, _perfil_bloqueado())
    clave, pc = _pc_abierto(d, est, {"camino": True})
    if not pc:
        return api_error("Ahora no hay ningún computador para revisar.", 404)
    return jsonify(ok=True, pc=_vista_pc(d, clave, pc))


@bp.post("/api/ciudad/pc/accion")
@login_required
def ciudad_pc_accion():
    """Una acción en el computador que tienes abierto: una línea de la terminal (servidor o escritorio) o una acción del
    escritorio. La aplica el servidor. Devuelve el estado nuevo solo en el escritorio (el del servidor no se muestra)."""
    from servicios import escritorio_pc as ES
    from servicios import terminal_servidor as TS
    data = request.get_json(silent=True) or {}
    linea = str(data.get("linea") or "")[:200]
    d, _h, _pr, est = _ciudad_estado(current_user.id, _perfil_bloqueado())
    clave, pc = _pc_abierto(d, est, data)
    if not pc:
        return api_error("Ese computador no existe.", 404)
    ses = _sesion_pc(d, clave, pc)
    try:
        if pc.get("servidor"):
            if data.get("accion") != "cmd":
                raise ValueError("Ese servidor solo se maneja con su terminal.")
            res = TS.ejecutar(ses, linea)
        elif data.get("accion") == "cmd":
            res = ES.terminal(ses, linea)
        else:
            ES.accion(ses, data)
            res = {}
    except ValueError as er:
        return jsonify(ok=False, mensaje=str(er))
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    if pc.get("servidor"):
        return jsonify(ok=True, **res)
    return jsonify(ok=True, estado=ses, **res)


@bp.post("/api/ciudad/hogar")
@login_required
def ciudad_hogar():
    """{accion: comprar|poner|quitar, id, c?, r?}: muebles de tu casa. Necesitas al menos una propiedad."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    p = _perfil_bloqueado()
    d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    acc, mid = str(data.get("accion") or ""), str(data.get("id") or "")
    if mid not in CI.MUEBLES:
        return api_error("Ese mueble no existe.")
    nombre, precio, _e, w, h = CI.MUEBLES[mid]
    inv = dict(d.get("muebles") or {})
    puestos = [x for x in (d.get("casa_muebles") or []) if isinstance(x, dict) and x.get("id") in CI.MUEBLES]
    if acc == "comprar":
        if not d.get("propiedades"):
            return api_error("Primero compra una casa: los muebles van adentro.")
        if int(d.get("dinero") or 0) < precio:
            return api_error(f"Te faltan $ {precio - int(d.get('dinero') or 0)}.")
        d["dinero"] = int(d.get("dinero") or 0) - precio
        inv[mid] = int(inv.get(mid) or 0) + 1
        msg = f"Compraste: {nombre}. Ve a tu casa para ponerlo donde quieras."
    elif acc == "poner":
        if int(inv.get(mid) or 0) < 1:
            return api_error("No tienes ese mueble guardado.")
        try:
            c, r = int(data.get("c")), int(data.get("r"))
        except (TypeError, ValueError):
            return api_error("¿Dónde lo pongo?")
        if c < 0 or r < 0 or c + w > CI.CASA_W or r + h > CI.CASA_H - 1:
            return api_error("No cabe ahí.")
        if any(not (c + w <= x["c"] or x["c"] + CI.MUEBLES[x["id"]][3] <= c or r + h <= x["r"] or x["r"] + CI.MUEBLES[x["id"]][4] <= r) for x in puestos):
            return api_error("Ahí ya hay otro mueble.")
        inv[mid] = int(inv[mid]) - 1
        puestos.append({"id": mid, "c": c, "r": r})
        msg = f"{nombre} quedó en su lugar."
    elif acc == "quitar":
        try:
            c, r = int(data.get("c")), int(data.get("r"))
        except (TypeError, ValueError):
            return api_error("¿Cuál?")
        x = next((x for x in puestos if x["id"] == mid and x["c"] == c and x["r"] == r), None)
        if not x:
            return api_error("Ese mueble no está ahí.")
        puestos.remove(x)
        inv[mid] = int(inv.get(mid) or 0) + 1
        msg = f"Guardaste: {nombre}."
    else:
        return api_error("¿Qué hago con el mueble?")
    d["muebles"] = {k: v for k, v in inv.items() if v > 0}
    d["casa_muebles"] = puestos
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, mensaje=msg, **est)


@bp.post("/api/ciudad/viaje")
@login_required
def ciudad_viaje():
    """{medio: taxi|metro, metros?}: pagar un taxi (según la distancia) o el pasaje del metro."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    p = _perfil_bloqueado()
    d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    medio = str(data.get("medio") or "")
    if est["busqueda"] >= 2:
        return api_error("Con tantas estrellas nadie te lleva: el taxista ve las noticias y el metro tiene policías.", 409)
    if medio == "taxi":
        try:
            metros = max(0, float(data.get("metros") or 0))
        except (TypeError, ValueError):
            metros = 0
        precio = int(max(CI.TAXI_MIN, min(CI.TAXI_MAX, CI.TAXI_MIN + metros / 60)))
    elif medio == "metro":
        precio = CI.METRO_PRECIO
    else:
        return api_error("¿En qué te vas?")
    if int(d.get("dinero") or 0) < precio:
        return api_error(f"El pasaje cuesta $ {precio} y no te alcanza.")
    d["dinero"] = int(d.get("dinero") or 0) - precio
    d["viajes"] = int(d.get("viajes") or 0) + 1
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, precio=precio, **est)


@bp.route("/api/ciudad/hackeo", methods=["GET", "POST"])
@login_required
def ciudad_hackeo():
    """Hackeo de videojuego en el servidor de una empresa (una vez al día). GET: el estado.
    POST {accion: probar, intento: [4 cifras]} → pistas; {accion: descargar, archivo} → cobras (y te buscan)."""
    from servicios import ciudad as CI
    CI.aplicar()
    p = _perfil_bloqueado()
    d, hoy, _pr, est = _ciudad_estado(current_user.id, p)
    h = CI.hackeo_del_dia(f"hackeo-{current_user.id}-{hoy}")
    reg = dict((d.get("hackeo") or {}).get(hoy) or {"intentos": [], "abierto": False, "hecho": False})
    publico = lambda: {"empresa": h["empresa"], "archivos": [{"nombre": a, "desc": CI.HACKEO_ARCHIVOS[a][0]} for a in h["archivos"]],
                       "intentos": reg["intentos"], "max": CI.HACKEO_INTENTOS, "abierto": reg["abierto"], "hecho": reg["hecho"]}
    if request.method == "GET":
        return jsonify(ok=True, hackeo=publico())
    if not CI.interruptor("fechorias"):
        return api_error("Las fechorías están apagadas en esta ciudad.")
    data = json_body()
    if isinstance(data, tuple):
        return data
    if reg["hecho"]:
        return api_error("Hoy ya hackeaste ese servidor: cambiaron todas las claves.")
    if est["busqueda"]:
        return api_error("Con la policía encima no te puedes sentar a hackear.", 409)
    acc = str(data.get("accion") or "")
    if acc == "probar":
        if reg["abierto"]:
            return api_error("Ya abriste la clave.")
        if len(reg["intentos"]) >= CI.HACKEO_INTENTOS:
            return api_error("Se acabaron los intentos por hoy: el sistema bloqueó la cuenta.")
        try:
            intento = [int(x) for x in data.get("intento")]
        except (TypeError, ValueError):
            return api_error("La clave son 4 cifras.")
        if len(intento) != 4 or any(not 0 <= x <= 9 for x in intento):
            return api_error("La clave son 4 cifras.")
        ex, pr2 = CI.pistas_clave(h["clave"], intento)
        reg["intentos"].append({"intento": intento, "exactos": ex, "presentes": pr2})
        reg["abierto"] = ex == 4
        if not reg["abierto"] and len(reg["intentos"]) >= CI.HACKEO_INTENTOS:
            reg["hecho"] = True
            _buscar(d, 1)
            _cambiar_confianza(d, -3)
    elif acc == "descargar":
        if not reg["abierto"]:
            return api_error("Primero tienes que abrir la clave.")
        if est["robos_hoy"] >= CI.ROBOS_DIA:
            return api_error("Hoy ya hiciste suficientes fechorías.")
        arch = str(data.get("archivo") or "")
        if arch not in h["archivos"]:
            return api_error("Ese archivo no está ahí.")
        reg["hecho"] = True
        d["robos"] = {hoy: est["robos_hoy"] + 1}
        if arch != h["objetivo"]:
            d.setdefault("hackeo", {})
            d["hackeo"] = {hoy: reg}
            _buscar(d, 1)
            _cambiar_confianza(d, -4)
            A.guardar(current_user.id, "ciudad", d)
            db.session.commit()
            _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
            return jsonify(ok=True, pago=0, mensaje=f"«{arch}» no valía nada y sonó una alarma. +1 estrella.", hackeo=publico(), **est)
        import random as _r
        pago = _r.Random(f"pago-{hoy}-{current_user.id}").randint(*CI.HACKEO_PAGO) + max(0, CI.HACKEO_INTENTOS - len(reg["intentos"])) * 25
        d["dinero"] = int(d.get("dinero") or 0) + pago
        _buscar(d, 2)
        _cambiar_confianza(d, -8)
        d["hackeo"] = {hoy: reg}
        A.guardar(current_user.id, "ciudad", d)
        db.session.commit()
        _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
        return jsonify(ok=True, pago=pago, mensaje=f"Te llevaste «{arch}» y lo vendiste por $ {pago}. Rastrearon la conexión: +2 estrellas.", hackeo=publico(), **est)
    else:
        return api_error("¿Qué quieres hacer?")
    d["hackeo"] = {hoy: reg}
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, hackeo=publico(), **est)


@bp.post("/api/ciudad/aceptar")
@login_required
def ciudad_aceptar():
    """{id}: aceptas un trabajo urgente o recoges una entrega (empieza el reloj)."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    m = CI.mision(str(data.get("id") or ""), _mundo()[1])
    if not m:
        return api_error("Ese encargo no existe.")
    p = _perfil_bloqueado()
    d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    if m["distrito"] not in est["islas_abiertas"]:
        return api_error("Esa isla todavía está cerrada.")
    if est["busqueda"]:
        return api_error("Con la policía detrás nadie te da trabajo.", 409)
    d["activo"] = {"id": m["id"], "desde": utcnow().timestamp()}
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    return jsonify(ok=True, modalidad=CI.modalidad(m), segundos=CI.MODALIDADES["urgente"]["segundos"], activo=m["id"])


@bp.post("/api/ciudad/pista")
@login_required
def ciudad_pista():
    """{id}: gasta una pista del kiosco en un encargo."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    m = CI.mision(str(data.get("id") or ""), _mundo()[1])
    if not m:
        return api_error("Ese encargo no existe.")
    p = _perfil_bloqueado()
    d, _h, _pr, _e = _ciudad_estado(current_user.id, p)
    if int(d.get("pistas") or 0) < 1:
        return api_error("No tienes pistas. Cómpralas en el kiosco.")
    d["pistas"] = int(d["pistas"]) - 1
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    return jsonify(ok=True, pistas=d["pistas"], **CI.pista(m, current_user.id))


@bp.post("/api/ciudad/comprar")
@login_required
def ciudad_comprar():
    """{tipo: vehiculo|color|mejora|propiedad|kiosco, id}: compra con el dinero de la ciudad."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    tipo, cual = str(data.get("tipo") or ""), str(data.get("id") or "")
    p = _perfil_bloqueado()
    d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    if tipo == "vehiculo":
        item, lista = CI.VEHICULOS.get(cual), "garaje"
        if item and (item.get("premio") or not item.get("activo", True)):
            return api_error("Ese vehículo no está a la venta.")
    elif tipo == "color":
        item, lista = ({"nombre": "Pintura", "precio": CI.PRECIO_PINTURA} if cual in CI.COLORES_VEHICULO else None), "colores"
    elif tipo == "mejora":
        item, lista = CI.MEJORAS.get(cual), "mejoras"
        item = item if item and item.get("activo", True) else None
    elif tipo == "propiedad":
        item, lista = CI.PROPIEDADES.get(cual), "propiedades"
        if item and item["isla"] not in est["islas_abiertas"]:
            return api_error("Primero abre esa isla.")
    elif tipo == "kiosco":
        item, lista = CI.KIOSCO.get(cual), None
        item = item if item and item.get("activo", True) else None
    elif tipo == "despiste":
        if not est["busqueda"]:
            return api_error("La policía no te está buscando.")
        item, lista = {"nombre": "Pintura nueva: la policía te perdió", "precio": CI.PRECIO_DESPISTE * est["busqueda"]}, None
    else:
        item, lista = None, None
    if not item:
        return api_error("Eso no se vende aquí.")
    if lista:
        actuales = list(d.get(lista) or ([CI.COLORES_VEHICULO[0]] if lista == "colores" else []))
        if cual in actuales:
            return api_error("Ya lo tienes.")
    if int(d.get("dinero") or 0) < item["precio"]:
        return api_error(f"Te faltan $ {item['precio'] - int(d.get('dinero') or 0)}. Haz más trabajos.")
    d["dinero"] = int(d.get("dinero") or 0) - item["precio"]
    if lista:
        d[lista] = actuales + [cual]
        if tipo == "vehiculo":
            d["vehiculo"] = cual
        if tipo == "color":
            d["color"] = cual
    elif tipo == "despiste":
        d["busqueda"] = 0
    else:
        clave = item.get("clave") if item.get("clave") in CI.INVENTARIO else "pistas"
        d[clave] = int(d.get(clave) or 0) + 1
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, mensaje=f"Compraste: {item['nombre']}.", **est)


@bp.post("/api/ciudad/usar")
@login_required
def ciudad_usar():
    """{vehiculo?, color?, cafe?}: escoge un vehículo o color que ya tienes, o tómate un café turbo."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    p = _perfil_bloqueado()
    d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    if "vehiculo" in data:
        v = str(data.get("vehiculo") or "")
        if v and v not in est["garaje"]:
            return api_error("Ese vehículo no es tuyo.")
        d["vehiculo"] = v
        d.pop("robado", None)
    if data.get("soltar"):
        d.pop("robado", None)
    if "color" in data:
        c = str(data.get("color") or "")
        if c not in est["colores"]:
            return api_error("Primero compra esa pintura.")
        d["color"] = c
    if data.get("cafe"):
        if int(d.get("cafes") or 0) < 1:
            return api_error("No tienes café turbo.")
        d["cafes"] = int(d["cafes"]) - 1
    if data.get("mapa"):
        if int(d.get("mapas") or 0) < 1:
            return api_error("No tienes mapas del tesoro.")
        d["mapas"] = int(d["mapas"]) - 1
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, **est)


@bp.post("/api/ciudad/paquete")
@login_required
def ciudad_paquete():
    """{id}: encontraste un paquete escondido (cada uno paga una sola vez)."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    pk = str(data.get("id") or "")
    isla = CI.isla_de_paquete(pk, _mundo()[0])
    if not isla:
        return api_error("Ese paquete no existe.")
    p = _perfil_bloqueado()
    d, hoy, _pr, est = _ciudad_estado(current_user.id, p)
    if isla not in est["islas_abiertas"]:
        return api_error("Esa isla todavía está cerrada.")
    if pk in est["paquetes"]:
        return jsonify(ok=True, nuevo=False, **est)
    d["paquetes"] = est["paquetes"] + [pk]
    _ciudad_premio(p, d, hoy, CI.PAGO_PAQUETE["dinero"], CI.PAGO_PAQUETE["gemas"])
    todos = len(d["paquetes"]) == len(_mundo()[0]) * CI.PAQUETES_POR_ISLA
    if todos:
        _ciudad_premio(p, d, hoy, 1000, 25)
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, nuevo=True, todos=todos, pago=CI.PAGO_PAQUETE["dinero"], diamantes=CI.PAGO_PAQUETE["gemas"], **est)


@bp.post("/api/ciudad/renta")
@login_required
def ciudad_renta():
    """Cobra una vez al día lo que dejan tus propiedades."""
    p = _perfil_bloqueado()
    d, hoy, _pr, est = _ciudad_estado(current_user.id, p)
    renta = est["renta_pendiente"]
    if renta:
        d["renta_dia"] = hoy
        _ciudad_premio(p, d, hoy, renta)
        A.guardar(current_user.id, "ciudad", d)
        db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, cobrado=renta, **est)


def _reto_fechoria(uid, d, tipo, mid):
    """Para hacer algo malo hay que meterse a un sistema de verdad (del juego): archivos y tablas en la terminal.
    Cada intento trae un sistema distinto y la alarma suena si te demoras."""
    import secrets
    from servicios import caminos as K
    semilla = secrets.token_hex(6)
    info = K.fechoria(tipo, semilla)
    seg = K.FECHORIA_SEG[tipo]
    d["fechoria_pendiente"] = {"tipo": tipo, "id": mid, "semilla": semilla, "hasta": (utcnow() + timedelta(seconds=seg + 5)).isoformat()}
    return {"sistema": info["sistema"], "objetivo": info["objetivo"], "pista": info["pista"], "etiqueta": info["etiqueta"], "segundos": seg}


@bp.post("/api/ciudad/fechoria")
@login_required
def ciudad_fechoria():
    """{tipo: virus|robo, id?, respuesta?}: el camino fácil… que también pide código y trae a la policía.

    Sin respuesta: devuelve el reto (forzar la cerradura o programar el virus). Con respuesta: si está bien, sale
    el golpe; si está mal, suena la alarma (sube la búsqueda y no te llevas nada)."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    tipo = str(data.get("tipo") or "")
    tipo = "kiosco" if tipo == "robo" else tipo
    if not CI.interruptor("fechorias"):
        return api_error("En esta ciudad hoy no se puede ir por el mal camino.")
    if tipo not in ("virus", "kiosco", "cajero", "banco", "auto", "casa"):
        return api_error("¿Qué ibas a hacer?")
    p = _perfil_bloqueado()
    d, hoy, _pr, est = _ciudad_estado(current_user.id, p)
    mid = str(data.get("id") or "") if tipo in ("virus", "casa") else ""
    if tipo == "casa":   # casas del mapa: «barrio-número»; cada una se puede robar una vez al día
        barrio = mid.rsplit("-", 1)[0]
        if not re.fullmatch(r"[a-z0-9_]+-[0-9]", mid) or barrio not in est["islas_abiertas"]:
            return api_error("Esa casa no existe.")
        if mid in (d.get("casas_robadas") or {}).get(hoy, []):
            return api_error("Esa casa ya la robaste hoy: ahora tienen todo con candado.")
    m = None
    if tipo == "virus":
        m = CI.mision(mid, _mundo()[1])
        if not m or m["distrito"] not in est["islas_abiertas"]:
            return api_error("Ese encargo no existe.")
        if m["id"] in est["hechas"] or m["id"] in est["hackeadas"]:
            return api_error("Ese cliente ya no te deja tocar su código.")
        if est["busqueda"]:
            return api_error("Con la policía detrás nadie te abre la puerta.", 409)
    elif est["robos_hoy"] >= CI.ROBOS_DIA:
        return api_error("Hoy los kioscos ya tienen la caja vacía.")
    if "respuesta" not in data:
        reto = _reto_fechoria(current_user.id, d, tipo, mid)
        A.guardar(current_user.id, "ciudad", d)
        db.session.commit()
        titulos = {"virus": "Programa el virus", "kiosco": "Fuerza la cerradura de la caja", "cajero": "Hackea el cajero",
                   "banco": "Abre la bóveda del banco", "auto": "Hackea la cerradura del carro", "casa": "Abre la cerradura inteligente"}
        return jsonify(ok=True, reto=reto, titulo=titulos[tipo], fechoria=CI.FECHORIAS[tipo])
    pend = d.get("fechoria_pendiente") or {}
    if pend.get("tipo") != tipo or pend.get("id") != mid or not pend.get("semilla"):
        return api_error("Primero entra al sistema.")
    from servicios import caminos as K
    info = K.fechoria(tipo, pend["semilla"])
    d.pop("fechoria_pendiente", None)
    if tipo != "virus":
        d["robos"] = {hoy: est["robos_hoy"] + 1}
    tarde = False
    try:
        tarde = utcnow() > datetime.fromisoformat(pend["hasta"])
    except (KeyError, TypeError, ValueError):
        pass
    bien = not tarde and K.correcta(info, data.get("respuesta"))
    if bien and CI.interruptor("imprevistos") and random.random() < CI.IMPREVISTO.get(tipo, 0):
        # el código estaba bien… pero algo salió mal
        f = CI.FECHORIAS[tipo]
        _buscar(d, f["estrellas"] + 1); _cambiar_confianza(d, f["confianza"]); _castigo(d, tipo)
        if tipo == "virus":
            d["hackeadas"] = est["hackeadas"] + [m["id"]]
        A.guardar(current_user.id, "ciudad", d)
        db.session.commit()
        _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
        return jsonify(ok=True, fallo=True, imprevisto=True, botin=0, mensaje="Tu código funcionó, pero… " + random.choice(CI.IMPREVISTOS[tipo]), **est)
    if not bien:
        _buscar(d, 1); _cambiar_confianza(d, -5); _castigo(d, "mal_trabajo")
        A.guardar(current_user.id, "ciudad", d)
        db.session.commit()
        _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
        return jsonify(ok=True, fallo=True, botin=0, mensaje="¡Sonó la alarma! Te demoraste demasiado adentro del sistema y no te llevaste nada. Ya viene la policía." if tarde
                       else "¡Sonó la alarma! Eso no era lo que buscabas y el sistema se dio cuenta. Ya viene la policía.", **est)
    if tipo == "virus":
        botin = m["pago"] * 2
        d["hackeadas"] = est["hackeadas"] + [m["id"]]
        mensaje = f"El virus funcionó: cobraste el doble a {m['quien']}. Ya llamaron a la policía."
    elif tipo == "casa":
        botin = 0
        d["casas_robadas"] = {hoy: list((d.get("casas_robadas") or {}).get(hoy, [])) + [mid]}
        d["casa_abierta"] = {"id": mid, "hasta": (utcnow() + timedelta(minutes=CI.CASA_MINUTOS)).isoformat(), "tomados": []}
        mensaje = f"Clic. La puerta se abre. Tienes {CI.CASA_MINUTOS} minutos antes de que un vecino sospeche: agarra lo que puedas y sal."
    elif tipo == "auto":
        botin = 0
        d["robado"] = random.choice(["deportivo", "compacto", "moto", "camion"])
        mensaje = f"Abriste el carro: es un {CI.VEHICULOS[d['robado']]['nombre']}. ¡El dueño ya llamó a la policía!"
    else:
        botin = random.randint(*CI.FECHORIAS[tipo]["botin"])
        mensaje = {"kiosco": f"Abriste la caja y sacaste $ {botin}. ¡Suena la alarma!", "cajero": f"El cajero escupió $ {botin}. ¡Las cámaras te vieron!",
                   "banco": f"¡Golpe al banco! Te llevaste $ {botin}. Toda la policía viene por ti."}[tipo]
    f = CI.FECHORIAS[tipo]
    if tipo != "casa":   # en una casa nadie te ve entrar: el problema es si haces ruido adentro
        _buscar(d, f["estrellas"])
    _cambiar_confianza(d, f["confianza"]); _castigo(d, tipo)
    d["dinero"] = int(d.get("dinero") or 0) + botin
    d["fechorias"] = int(d.get("fechorias") or 0) + 1
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, fallo=False, botin=botin, mensaje=mensaje, **est)


@bp.post("/api/ciudad/casa")
@login_required
def ciudad_casa():
    """{id, objeto}: adentro de una casa que abriste, te llevas un objeto. Los primeros salen en silencio; después
    un vecino escucha y sube la búsqueda. Si se acaba el tiempo, ya no se puede llevar nada más."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    p = _perfil_bloqueado()
    d, hoy, _pr, est = _ciudad_estado(current_user.id, p)
    ab = d.get("casa_abierta") or {}
    cid, obj = str(data.get("id") or ""), str(data.get("objeto") or "")
    if ab.get("id") != cid:
        return api_error("No estás adentro de esa casa.")
    try:
        vence = datetime.fromisoformat(ab["hasta"])
    except (KeyError, TypeError, ValueError):
        vence = utcnow()
    if utcnow() > vence:
        d.pop("casa_abierta", None); _buscar(d, 1)
        A.guardar(current_user.id, "ciudad", d); db.session.commit()
        _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
        return jsonify(ok=False, tarde=True, mensaje="Te demoraste: el vecino ya llamó a la policía. ¡Sal de ahí!", **est)
    if obj not in CI.objetos_de_casa(cid):
        return api_error("Eso no está en esta casa.")
    if obj in ab.get("tomados", []):
        return api_error("Eso ya lo tienes.")
    nombre, valor, _ico = CI.OBJETOS_CASA[obj]
    ab["tomados"] = list(ab.get("tomados", [])) + [obj]
    d["casa_abierta"] = ab
    ruido = len(ab["tomados"]) > CI.CASA_SIN_RUIDO
    if ruido:
        _buscar(d, 1)
    bolsa = dict(d.get("bolsa") or {})
    bolsa[obj] = int(bolsa.get(obj) or 0) + 1
    d["bolsa"] = bolsa
    d["robos_casa"] = int(d.get("robos_casa") or 0) + 1
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, objeto=nombre, valor=valor, ruido=ruido, quedan=[x for x in CI.objetos_de_casa(cid) if x not in ab["tomados"]],
                   mensaje=f"{nombre} a tu bolsa (en la compraventa te dan unos $ {int(valor * CI.VENTA_COMPRAVENTA)})." + (" Un vecino escuchó ruido… ¡sube la búsqueda!" if ruido else ""), **est)


def _cien(d, est):
    """Cuánto de la ciudad llevas (0-100) y qué falta. Cada parte pesa distinto."""
    from servicios import ciudad as CI
    from servicios import caminos as K
    islas, mis = _mundo()
    fijas = [m for m in mis if not CI.es_diaria(m)]
    hechas_fijas = sum(1 for m in fijas if m["id"] in set(d.get("hechas") or []))
    grupos = {b["isla"] for b in islas}
    grupos_ab = {b["isla"] for b in islas if b["id"] in est["islas_abiertas"]}
    c = d.get("camino") or {}
    nivel = min(K.NIVELES, max(0, int(c.get("nivel") or 1) - 1)) if c.get("tipo") else 0
    total_pk = len(islas) * CI.PAQUETES_POR_ISLA
    oros = sum(1 for s in (d.get("carreras_mejor") or {}).values() if CI.medalla(s) and CI.medalla(s)["medalla"] == "oro")
    propios = [k for k in est["garaje"] if not CI.VEHICULOS.get(k, {}).get("premio")]
    partes = [
        ("prologo", "Terminar el prólogo «El Gran Bug»", 10, 1.0 if est["historia"]["terminada"] else est["historia"]["cap"] / max(1, len(CI.HISTORIA))),
        ("islas", "Abrir las 4 islas", 10, len(grupos_ab) / max(1, len(grupos))),
        ("trabajos", f"Arreglar los {len(fijas)} encargos fijos", 15, hechas_fijas / max(1, len(fijas))),
        ("camino", "Completar los 100 niveles de tu camino", 25, nivel / K.NIVELES),
        ("paquetes", f"Encontrar los {total_pk} paquetes escondidos", 10, min(1.0, len(est["paquetes"]) / max(1, total_pk))),
        ("propiedades", f"Comprar las {len(CI.PROPIEDADES)} propiedades", 10, len(est["propiedades"]) / max(1, len(CI.PROPIEDADES))),
        ("carreras", "Ganar medalla de oro en 8 carreras", 10, min(1.0, oros / 8)),
        ("garaje", "Tener 6 vehículos propios", 5, min(1.0, len(propios) / 6)),
    ]
    total = sum(peso * frac for _id, _t, peso, frac in partes)
    pct = 100 if all(frac >= 1 for *_x, frac in partes) else min(99, int(total))
    return {"porcentaje": pct, "partes": [{"id": i, "texto": t, "peso": w, "avance": round(f, 3)} for i, t, w, f in partes],
            "hitos": HITOS_CIEN, "cobrados": [h for h in d.get("hitos_cien") or [] if h in HITOS_CIEN]}


HITOS_CIEN = {"25": {"dinero": 2000, "gemas": 20}, "50": {"dinero": 5000, "gemas": 50}, "75": {"dinero": 10000, "gemas": 100},
              "100": {"dinero": 50000, "gemas": 300, "xp": 500, "titulo": "Leyenda de la Ciudad", "vehiculo": "dorado"}}


@bp.post("/api/ciudad/vender")
@login_required
def ciudad_vender():
    """{objeto, todo?}: vende en la compraventa lo que te llevaste de las casas. Si te están buscando, pagan menos."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    p = _perfil_bloqueado()
    d, hoy, _pr, est = _ciudad_estado(current_user.id, p)
    obj = str(data.get("objeto") or "")
    bolsa = dict(d.get("bolsa") or {})
    tengo = int(bolsa.get(obj) or 0)
    if obj not in CI.OBJETOS_CASA or tengo < 1:
        return api_error("No tienes eso en la bolsa.")
    cant = tengo if data.get("todo") else 1
    precio = int(CI.OBJETOS_CASA[obj][1] * est["venta"]) * cant
    bolsa[obj] = tengo - cant
    d["bolsa"] = {k: v for k, v in bolsa.items() if v > 0}
    d["dinero"] = int(d.get("dinero") or 0) + precio
    d["vendidos"] = int(d.get("vendidos") or 0) + cant
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, cobrado=precio, mensaje=f"El Mono te dio $ {precio:,} por {CI.OBJETOS_CASA[obj][0].lower()}{' x' + str(cant) if cant > 1 else ''}.".replace(",", "."), **est)


@bp.post("/api/ciudad/devolver")
@login_required
def ciudad_devolver():
    """{objeto}: en la comisaría devuelves algo robado. Sube la confianza y baja una estrella si te buscan."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    p = _perfil_bloqueado()
    d, hoy, _pr, est = _ciudad_estado(current_user.id, p)
    obj = str(data.get("objeto") or "")
    bolsa = dict(d.get("bolsa") or {})
    if obj not in CI.OBJETOS_CASA or int(bolsa.get(obj) or 0) < 1:
        return api_error("No tienes eso en la bolsa.")
    bolsa[obj] = int(bolsa[obj]) - 1
    d["bolsa"] = {k: v for k, v in bolsa.items() if v > 0}
    if int(d.get("busqueda") or 0):
        d["busqueda"] = int(d["busqueda"]) - 1
        if d.get("ficha"):
            d["ficha"]["nivel"] = d["busqueda"]
    d["devueltos"] = int(d.get("devueltos") or 0) + 1
    _cambiar_confianza(d, CI.DEVOLVER_CONFIANZA)
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, mensaje=f"Devolviste {CI.OBJETOS_CASA[obj][0].lower()}. El Comisario Byte asiente: +{CI.DEVOLVER_CONFIANZA} de confianza.", **est)


@bp.post("/api/ciudad/evento")
@login_required
def ciudad_evento():
    """{tipo, opcion}: resuelves un evento loco de la calle. Máximo EVENTOS_DIA al día y uno cada EVENTOS_ESPERA s."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    CI.aplicar()
    p = _perfil_bloqueado()
    d, hoy, _pr, est = _ciudad_estado(current_user.id, p)
    ev = CI.EVENTOS.get(str(data.get("tipo") or ""))
    op = (ev or {}).get("ops", {}).get(str(data.get("opcion") or ""))
    if not op:
        return api_error("Ese evento no existe.")
    cuenta = dict(d.get("eventos") or {})
    if int(cuenta.get(hoy, 0)) >= CI.EVENTOS_DIA:
        return jsonify(ok=True, sin_premio=True, mensaje="Ya viste suficientes locuras por hoy. La ciudad se calma.", **est)
    try:
        ultimo = datetime.fromisoformat(d.get("evento_ultimo") or "")
        if (utcnow() - ultimo).total_seconds() < CI.EVENTOS_ESPERA:
            return api_error("Espera un momento: la ciudad todavía no se recupera del último evento.", 429)
    except (TypeError, ValueError):
        pass
    d["eventos"] = {hoy: int(cuenta.get(hoy, 0)) + 1}
    d["evento_ultimo"] = utcnow().isoformat()
    d["eventos_total"] = int(d.get("eventos_total") or 0) + 1
    ovni = d["eventos_total"] >= CI.EVENTOS_OVNI and "ovni" not in (d.get("garaje") or [])
    if ovni:
        d["garaje"] = list(d.get("garaje") or []) + ["ovni"]
    xp = int(op.get("xp") or 0)
    _ciudad_premio(p, d, hoy, int(op.get("dinero") or 0), 0, xp)
    if op.get("estrellas"):
        _buscar(d, int(op["estrellas"]))
    if op.get("confianza"):
        _cambiar_confianza(d, int(op["confianza"]))
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, mensaje=op["msg"] + (" ¡Y los extraterrestres te dejaron su platillo volador en el garaje!" if ovni else ""), vehiculo_nuevo="ovni" if ovni else "", dinero_ganado=int(op.get("dinero") or 0), malo=int(op.get("confianza") or 0) < 0, **est)


@bp.post("/api/ciudad/cien")
@login_required
def ciudad_cien():
    """{hito: "25"|"50"|"75"|"100"}: cobra el premio de ese porcentaje de la ciudad (una sola vez)."""
    data = json_body()
    if isinstance(data, tuple):
        return data
    hito = str(data.get("hito") or "")
    if hito not in HITOS_CIEN:
        return api_error("Ese premio no existe.")
    p = _perfil_bloqueado()
    d, hoy, _pr, est = _ciudad_estado(current_user.id, p)
    cien = _cien(d, est)
    if cien["porcentaje"] < int(hito):
        return api_error(f"Todavía vas en {cien['porcentaje']} %.")
    if hito in cien["cobrados"]:
        return api_error("Ese premio ya lo cobraste.")
    pr = HITOS_CIEN[hito]
    _ciudad_premio(p, d, hoy, pr["dinero"], pr["gemas"], pr.get("xp", 0))
    if pr.get("titulo"):
        d["titulo"] = pr["titulo"]
    if pr.get("vehiculo"):
        d["garaje"] = list(dict.fromkeys(list(d.get("garaje") or []) + [pr["vehiculo"]]))
    d["hitos_cien"] = cien["cobrados"] + [hito]
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, premio=pr, diamantes_total=p.diamante, **est)


def _arrestar(d, est, entrega=False):
    """Multa por estrella, menos confianza, se pierde el carro robado y, si ibas huyendo con un botín del camino, el botín."""
    from servicios import ciudad as CI
    estrellas = est["busqueda"]
    tasa = CI.MULTA_POR_ESTRELLA * estrellas * (0.5 if entrega else 1)
    multa = min(int(d.get("dinero") or 0), max(20 * estrellas, round(int(d.get("dinero") or 0) * tasa)))
    d["dinero"] = int(d.get("dinero") or 0) - multa
    d["busqueda"] = 0
    d.pop("ficha", None)   # pagaste en la comisaría: cuentas claras
    d.pop("robado", None)
    d["arrestos"] = int(d.get("arrestos") or 0) + (0 if entrega else 1)
    _cambiar_confianza(d, -10 if entrega else -20)
    _castigo(d, "entrega" if entrega else "arresto")
    perdio = False
    c = d.get("camino") or {}
    if c.get("tipo") == "delincuente" and est["camino"].get("actual"):
        pasos = est["camino"]["actual"]["pasos"]
        k = int(c.get("paso") or 0)
        if 0 < k < len(pasos) and pasos[k]["tipo"] == "escapar":
            c["paso"], perdio = k - 1, True
    if c.get("tipo") == "policia" and not entrega:
        c["honor"] = int(c.get("honor") or 0) - 1   # un policía arrestado: Asuntos Internos toma nota
    return multa, perdio


ARRESTO_PX = 150   # qué tan cerca tiene que estar el policía (en píxeles del mapa)


@bp.post("/api/ciudad/arrestar")
@login_required
def ciudad_arrestar_jugador():
    """{id}: un jugador que va por el camino de policía arresta a otro jugador buscado que está a su lado (en línea).
    El servidor revisa todo: que tú seas policía y no te busquen, que los dos estén en línea y juntos, y que al otro sí lo busquen."""
    from datetime import timezone
    from models import CiudadPresencia
    from servicios import ciudad as CI
    from rutas.ciudad_online import ACTIVO_SEG
    data = json_body()
    if isinstance(data, tuple):
        return data
    CI.aplicar()
    if not CI.interruptor("online") or not CI.interruptor("policia"):
        return api_error("Ahora mismo no se puede arrestar a nadie.")
    try:
        otro_id = int(data.get("id"))
    except (TypeError, ValueError):
        return api_error("¿A quién?")
    if otro_id == current_user.id:
        return api_error("No te puedes arrestar a ti mismo.")
    p = _perfil_bloqueado()
    d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    if (d.get("camino") or {}).get("tipo") != "policia":
        return api_error("Solo los jugadores que van por el camino de policía pueden arrestar.")
    if est["busqueda"]:
        return api_error("Un policía buscado no arresta a nadie. Primero arregla lo tuyo.")
    ahora = utcnow()
    def fresca(pr):
        if not pr or not pr.actualizado_en:
            return False
        t = pr.actualizado_en if pr.actualizado_en.tzinfo else pr.actualizado_en.replace(tzinfo=timezone.utc)
        return (ahora - t).total_seconds() <= ACTIVO_SEG
    yo_pr, otro_pr = db.session.get(CiudadPresencia, current_user.id), db.session.get(CiudadPresencia, otro_id)
    if not fresca(otro_pr) or not fresca(yo_pr):
        return api_error("Esa persona ya no está en línea.")
    if (yo_pr.x - otro_pr.x) ** 2 + (yo_pr.y - otro_pr.y) ** 2 > ARRESTO_PX ** 2:
        return api_error("Está muy lejos. Acércate más.")
    otro = db.session.get(User, otro_id)
    po = Profile.query.filter_by(usuario_id=otro_id).with_for_update().first() if otro and otro.activo else None
    if not po:
        return api_error("Esa persona ya no está en línea.")
    do, _h2, _pr2, esto = _ciudad_estado(otro_id, po)
    if not esto["busqueda"]:
        return api_error("A esa persona no la busca la policía.")
    estrellas = esto["busqueda"]
    multa, perdio = _arrestar(do, esto)
    do["arrestado_por"] = {"nombre": (current_user.nombre or "Un policía")[:20], "multa": multa, "perdio": perdio, "estrellas": estrellas}
    A.guardar(otro_id, "ciudad", do)
    recompensa = 60 * estrellas
    d["dinero"] = int(d.get("dinero") or 0) + recompensa
    d["reputacion"] = int(d.get("reputacion") or 0) + 15 * estrellas
    d["capturas"] = int(d.get("capturas") or 0) + 1
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, recompensa=recompensa, capturado_estrellas=estrellas, capturado=(otro.nombre or "el sospechoso")[:20], **est)


@bp.post("/api/ciudad/arresto")
@login_required
def ciudad_arresto():
    """{entregarse?}: la policía te atrapó (o te entregaste): multa por estrella y menos confianza."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        data = {}
    p = _perfil_bloqueado()
    d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    estrellas = est["busqueda"]
    if not estrellas:
        return jsonify(ok=True, multa=0, **est)
    entrega = bool(data.get("entregarse"))
    multa, perdio = _arrestar(d, est, entrega)
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, multa=multa, entrega=entrega, perdio_botin=perdio, **est)


@bp.post("/api/ciudad/escapar")
@login_required
def ciudad_escapar():
    """La policía te perdió de vista un rato: baja una estrella. {casa: id} si te escondiste en tu propiedad: se van todas."""
    p = _perfil_bloqueado()
    d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    data = request.get_json(silent=True) or {}
    if est["busqueda"]:
        casa = str(data.get("casa") or "")
        d["busqueda"] = 0 if casa and casa in est["propiedades"] else est["busqueda"] - 1
        A.guardar(current_user.id, "ciudad", d)
        db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, **est)


@bp.post("/api/ciudad/carrera")
@login_required
def ciudad_carrera():
    """{barrio, segundos}: terminaste una carrera callejera. Medalla según el tiempo."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    CI.aplicar()
    if not CI.interruptor("carreras"):
        return api_error("Las carreras están cerradas por ahora.")
    try:
        segundos = float(data.get("segundos"))
    except (TypeError, ValueError):
        return api_error("Tiempo no válido.")
    p = _perfil_bloqueado()
    d, hoy, _pr, est = _ciudad_estado(current_user.id, p)
    barrio = str(data.get("barrio") or "")
    if barrio not in est["islas_abiertas"]:
        return api_error("Ese barrio está cerrado.")
    if segundos < 12 or segundos > 600:
        return api_error("Ese tiempo no es posible.")
    med = CI.medalla(segundos)
    mejores = dict(d.get("carreras_mejor") or {})
    record = barrio not in mejores or segundos < mejores[barrio]
    if record:
        mejores[barrio] = round(segundos, 2)
    d["carreras_mejor"] = mejores
    dinero = gemas = 0
    if med and est["carreras_hoy"] < CI.CARRERAS_DIA:
        dinero, gemas = med["dinero"], med["gemas"]
        d["carreras"] = {hoy: est["carreras_hoy"] + 1}
        _ciudad_premio(p, d, hoy, dinero, gemas)
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, medalla=med["medalla"] if med else None, ganado=dinero, diamantes=gemas, record=record, **est)


@bp.post("/api/ciudad/historia")
@login_required
def ciudad_historia():
    """{cap, paso, respuesta?}: avanza el modo historia «El Gran Bug» un paso (los retos se revisan aquí)."""
    from servicios import ciudad as CI
    data = json_body()
    if isinstance(data, tuple):
        return data
    CI.aplicar()
    if not CI.interruptor("historia"):
        return api_error("El modo historia está en pausa por ahora.")
    p = _perfil_bloqueado()
    d, hoy, _pr, est = _ciudad_estado(current_user.id, p)
    h = est["historia"]
    if h["terminada"]:
        return api_error("Ya terminaste la historia. ¡Eres Héroe del Código!")
    try:
        cap, paso = int(data.get("cap")), int(data.get("paso"))
    except (TypeError, ValueError):
        return api_error("Paso no válido.")
    if (cap, paso) != (h["cap"], h["paso"]):
        return api_error("Ese no es el paso en el que vas.", 409)
    capitulo = CI.HISTORIA[cap]
    abiertas_g = {CI.isla_de_barrio(b, _mundo()[0]) for b in est["islas_abiertas"]}
    existe = any(i["isla"] == capitulo["isla"] for i in _mundo()[0])
    if existe and capitulo["isla"] not in abiertas_g:
        return api_error("Primero abre esa isla haciendo trabajos.")
    p_actual = capitulo["pasos"][paso]
    karma, eleccion = h["karma"], None
    if p_actual["tipo"] == "decidir":
        try:
            eleccion = p_actual["opciones"][int(data.get("opcion"))]
        except (TypeError, ValueError, IndexError):
            return api_error("Elige una opción.")
        karma += int(eleccion.get("karma") or 0)
    if p_actual["tipo"] == "reto":
        if "opciones" in p_actual:
            try:
                bien = int(data.get("respuesta")) == p_actual["correcta"]
            except (TypeError, ValueError):
                bien = False
        else:
            bien = CI.es_correcta(CI.reto_historia(p_actual), current_user.id, data.get("respuesta"))
        if not bien:
            return jsonify(ok=False, mensaje="Esa no es. Lee el código otra vez con calma.", **est)
    evento, premio = None, None
    paso += 1
    if paso >= len(capitulo["pasos"]):
        cap, paso, evento, premio = cap + 1, 0, "capitulo", capitulo["premio"]
        _ciudad_premio(p, d, hoy, premio["dinero"], premio["gemas"], 50)
        if cap >= len(CI.HISTORIA):
            evento = "final"
            d["titulo"] = "Héroe del Código"
            d["garaje"] = list(dict.fromkeys(list(d.get("garaje") or []) + ["glitchmovil"]))
            d["reputacion"] = int(d.get("reputacion") or 0) + 500
            if not (d.get("camino") or {}).get("tipo"):   # tus decisiones del prólogo deciden quién eres en la ciudad
                from servicios import caminos as K
                tipo = K.camino_por_karma(karma)
                d["camino"] = {"tipo": tipo, "nivel": 1, "paso": 0, "honor": 0, "sitios": K.sitios_nivel(tipo, 1, est["islas_abiertas"])}
    d["historia"] = {"cap": cap, "paso": paso, "karma": karma}
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, evento=evento, premio=premio, explicacion=p_actual.get("explicacion", ""), decision=(eleccion or {}).get("respuesta"),
                   diamantes_total=p.diamante, **est)


@bp.post("/api/ciudad/camino")
@login_required
def ciudad_camino():
    """{eleccion} para escoger camino (si terminaste el prólogo antes de que existieran) o {nivel, paso, respuesta?, opcion?}
    para avanzar un paso del nivel. Las respuestas de la terminal y los golpes se revisan aquí."""
    from servicios import ciudad as CI
    from servicios import caminos as K
    data = json_body()
    if isinstance(data, tuple):
        return data
    CI.aplicar()
    if not CI.interruptor("historia"):
        return api_error("El modo historia está en pausa por ahora.")
    p = _perfil_bloqueado()
    d, hoy, _pr, est = _ciudad_estado(current_user.id, p)
    cam = est["camino"]
    if not cam["tipo"]:
        if not cam["puede_elegir"]:
            return api_error("Primero termina el prólogo «El Gran Bug».")
        tipo = str(data.get("eleccion") or "")
        if tipo not in K.CAMINOS:
            return api_error("Ese camino no existe.")
        if tipo == "policia" and _confianza(d) < CI.GIRO_POLICIA_A_LADRON:
            return api_error("La comisaría no recibe a alguien con tan poca confianza. Haz trabajos honestos primero.")
        d["camino"] = {"tipo": tipo, "nivel": 1, "paso": 0, "honor": 0, "sitios": K.sitios_nivel(tipo, 1, est["islas_abiertas"])}
        A.guardar(current_user.id, "ciudad", d)
        db.session.commit()
        _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
        return jsonify(ok=True, evento="elegido", **est)
    if cam["terminado"]:
        return api_error("Ya terminaste los 100 niveles de tu camino.")
    try:
        n, paso = int(data.get("nivel")), int(data.get("paso"))
    except (TypeError, ValueError):
        return api_error("Paso no válido.")
    if (n, paso) != (cam["nivel"], cam["paso"]):
        return api_error("Ese no es el paso en el que vas.", 409)
    c = d["camino"]
    tipo = c["tipo"]
    if not c.get("sitios"):
        c["sitios"] = K.sitios_nivel(tipo, n, est["islas_abiertas"])
    nv = K.nivel(tipo, n, c["sitios"])
    p_act = nv["pasos"][paso]
    t, extra = p_act["tipo"], {}
    if t == "pc":
        from servicios import computador as PC
        clave = f"c:{tipo}:{n}:{paso}"
        sesion = _sesion_pc(d, clave, p_act["pc"])
        bien, motivo = PC.revisar_pc(p_act["pc"], data.get("respuesta"), sesion)
        if not bien:
            return jsonify(ok=False, mensaje=motivo, **est)
        d.get("pc_sesiones", {}).pop(clave, None)   # resuelto: el servidor se cierra
    if t in ("consola", "golpe"):
        if not K.correcta(nv, data.get("respuesta")):
            return jsonify(ok=False, mensaje="Eso no cuadra con lo que hay en el sistema. Revisa otra vez." if t == "consola" else "No abre. Revisa lo que averiguaste.", **est)
        extra["respuesta"] = nv["respuesta"]
    if t == "golpe" and CI.interruptor("policia"):
        _buscar(d, int(p_act.get("estrellas") or 1))
        _cambiar_confianza(d, -3, rol=False)
    if t == "escapar" and est["busqueda"] > 0:
        return jsonify(ok=False, mensaje="Todavía te buscan. Piérdele el rastro a la policía primero.", **est)
    if t == "decidir":
        try:
            i = int(data.get("opcion"))
            op = p_act["opciones"][i]
        except (TypeError, ValueError, IndexError):
            return api_error("Elige una opción.")
        c["honor"] = int(c.get("honor") or 0) + int(op["honor"])
        c.setdefault("decisiones", {})[str(n)] = i
        extra["decision"] = op["respuesta"]
    evento, premio = None, None
    paso += 1
    if paso >= len(nv["pasos"]):
        premio = nv["premio"]
        _ciudad_premio(p, d, hoy, premio["dinero"], premio["gemas"], premio["xp"])
        if tipo == "delincuente":
            _cambiar_confianza(d, -2, rol=False)
        else:
            d["reputacion"] = int(d.get("reputacion") or 0) + 10
        antes = K.rango(tipo, n)
        n, paso, evento = n + 1, 0, "nivel"
        if n == 11:
            d["garaje"] = list(dict.fromkeys(list(d.get("garaje") or []) + [K.PREMIO_VEHICULO[tipo]]))
            extra["vehiculo_nuevo"] = K.PREMIO_VEHICULO[tipo]
        if n > K.NIVELES:
            fin = K.final(tipo, c.get("honor"))
            evento, c["final"] = "final", fin
            d["titulo"] = fin["titulo"]
            extra["final"] = fin
        else:
            nuevo = K.rango(tipo, n)
            if nuevo != antes:
                d["titulo"] = nuevo
                extra["rango"] = nuevo
            c["sitios"] = K.sitios_nivel(tipo, n, est["islas_abiertas"])
    c["nivel"], c["paso"] = n, paso
    _revisar_rol(d)
    A.guardar(current_user.id, "ciudad", d)
    db.session.commit()
    _d, _h, _pr, est = _ciudad_estado(current_user.id, p)
    return jsonify(ok=True, evento=evento, premio=premio, diamantes_total=p.diamante, **extra, **est)
