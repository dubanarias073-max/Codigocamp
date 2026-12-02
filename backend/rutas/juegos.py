"""Álbum de cartas, regalos entre amigos, perfil a tu gusto, minijuegos y cosquillas a Codi (más el álbum en el panel)."""
import random
import re

from flask import Blueprint, current_app, jsonify
from flask_login import current_user, login_required

from cosmeticos import POR_CLAVE as COSMETICOS
from models import CartaObtenida, Course, LogroObtenido, OwnedCosmetic, Profile, Regalo, StoreItem, User, db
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
            "activo": A.config_poderes()["activo"], "tam": A.config_poderes()["mazo"],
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
            if len(actual) >= cfg["mazo"]:
                return api_error(f"Tu mazo está lleno ({cfg['mazo']} cartas): quita una primero.")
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
          "bug": "Caza el bug", "completa": "Completa el código", "parejas": "Parejas", "verdadero": "Verdadero o falso"}


def juego_del_dia(fecha):
    """Un minijuego distinto cada día da premio doble (igual para todos)."""
    claves = list(JUEGOS)
    return claves[fecha.toordinal() % len(claves)]
PREMIADAS_AL_DIA = 6
# Personajes de las carreras (los dibujos están en js/corredores.js); algunos se desbloquean jugando
CORREDORES = ("codi", "bit", "byte", "pixel", "chip", "debug", "nube", "compi", "ram", "cache", "llaves", "monitor", "terminal", "mouse", "glitch", "dorado")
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
    return jsonify(records=records, premiadas=premiadas, max_premiadas=PREMIADAS_AL_DIA, nivel=p.nivel, ranking=tabla, juegos=JUEGOS,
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
        puntos = max(0, min(int(data.get("puntos") or 0), 250 if juego.startswith("carrera") else 100))
        precision = max(0, min(int(data.get("precision") or 0), 100))
        posicion = max(1, min(int(data.get("posicion") or 4), 4))
    except (TypeError, ValueError):
        return api_error("Resultado no válido.")
    p = _perfil_bloqueado()
    del_dia = juego == juego_del_dia(hoy_de(p))
    hoy = hoy_de(p).isoformat()
    cuenta = A.leer(p.usuario_id, "minijuegos_hoy", {}) or {}
    hechas = int(cuenta.get(hoy, 0))
    records = dict(A.leer(p.usuario_id, "minijuegos", {}) or {})
    r = dict(records.get(juego) or {"mejor": 0, "partidas": 0})
    nuevo_record = puntos > r.get("mejor", 0) and (precision >= 80 or not juego.startswith("carrera"))
    if nuevo_record:
        r["mejor"] = puntos
    r["partidas"] = r.get("partidas", 0) + 1
    if juego.startswith("carrera") and posicion == 1:
        r["ganadas"] = r.get("ganadas", 0) + 1
    records[juego] = r
    A.guardar(p.usuario_id, "minijuegos", records)
    gano = (posicion == 1) if juego.startswith("carrera") else puntos >= 60
    premios, xp, gemas = [], 0, 0
    if hechas < PREMIADAS_AL_DIA and (puntos > 0):
        xp = 10 + (5 if gano else 0)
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
    return jsonify(ok=True, xp=xp * multiplicador(p, "xp"), diamantes=gemas, del_dia=del_dia and bool(xp), record=nuevo_record, mejor=r["mejor"], premiadas=min(hechas + 1, PREMIADAS_AL_DIA),
                   max_premiadas=PREMIADAS_AL_DIA, desafios_completados=premios)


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
