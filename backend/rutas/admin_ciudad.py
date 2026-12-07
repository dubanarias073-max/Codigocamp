"""🏙️ Panel de administración de la Ciudad del Código.

Todo lo de la ciudad se puede cambiar sin tocar código: reglas y premios, interruptores (cerrar la ciudad, apagar el
chat, el modo online, las fechorías, la policía…), el catálogo de vehículos, mejoras, kiosco y propiedades (agregar,
editar, quitar de la venta, borrar o volver a fábrica), los encargos (crear, editar, ocultar) y la moderación (borrar
mensajes, silenciar, expulsar, reiniciar o corregir a un jugador).

Es estricto: todo se valida (tipos, largos, rangos, ids), lo peligroso pide motivo y cada cambio queda en la
bitácora con quién, qué y cuándo."""
import re
from datetime import timedelta

from flask import Blueprint, jsonify
from flask_login import current_user

from models import CiudadMensaje, CiudadPresencia, PerfilExtra, User, db, utcnow
from servicios import admin as adm
from servicios import album as A
from servicios import ciudad as CI
from servicios.premium import ajuste, poner_ajuste
from utilidades import api_error, json_body

bp = Blueprint("admin_ciudad", __name__)

CATALOGOS = {"vehiculos": "VEHICULOS", "mejoras": "MEJORAS", "kiosco": "KIOSCO", "propiedades": "PROPIEDADES"}
FORMAS = ["patineta", "bici", "scooter", "moto", "compacto", "taxi", "camion", "jeep", "pickup", "deportivo", "bus", "limusina", "hover", "carreras", "glitch",
          "patrulla", "jetski", "lancha", "helicoptero", "avion"]
MEDIOS = ("tierra", "anfibio", "agua", "aire")
RE_ID = re.compile(r"^[a-z][a-z0-9_]{1,29}$")
TIPOS_MISION = ("opcion", "escribir", "linea", "ordenar")
LENGUAJES = ("html", "css", "javascript", "js", "python", "sql", "bash", "java", "csharp", "php", "otro")


class Invalido(Exception):
    pass


def _texto(v, campo, minimo=1, maximo=200):
    t = re.sub(r"\s+", " ", str(v or "")).strip()
    if len(t) < minimo or len(t) > maximo:
        raise Invalido(f"«{campo}» debe tener entre {minimo} y {maximo} caracteres.")
    return t


def _entero(v, campo, minimo, maximo):
    try:
        n = float(v)
    except (TypeError, ValueError):
        raise Invalido(f"«{campo}» debe ser un número.") from None
    if n != n or n < minimo or n > maximo:
        raise Invalido(f"«{campo}» debe estar entre {minimo} y {maximo}.")
    return n


def _cfg():
    return dict(ajuste("ciudad_cfg", {}) or {})


def _guardar(c, que):
    """Guarda la configuración y deja constancia en la bitácora."""
    poner_ajuste("ciudad_cfg", c)
    bit = list(ajuste("ciudad_bitacora", []) or [])
    bit.append({"quien": current_user.nombre if current_user.is_authenticated else "?", "id": getattr(current_user, "id", None),
                "que": que[:300], "cuando": utcnow().isoformat()})
    poner_ajuste("ciudad_bitacora", bit[-300:])
    db.session.commit()
    CI.aplicar()


def _anotar(que):
    bit = list(ajuste("ciudad_bitacora", []) or [])
    bit.append({"quien": current_user.nombre, "id": current_user.id, "que": que[:300], "cuando": utcnow().isoformat()})
    poner_ajuste("ciudad_bitacora", bit[-300:])


def _respuesta(fn):
    try:
        return fn()
    except Invalido as e:
        db.session.rollback()
        return api_error(str(e))


# ------------------------------------------------------------------------------------------- ver ----
@bp.get("/api/admin/ciudad")
@adm.requiere_admin
def ver():
    CI.aplicar()
    c = _cfg()
    extras = PerfilExtra.query.all()
    nombres = {u.id: u.nombre for u in User.query.with_entities(User.id, User.nombre).all()}
    jugadores, total_dinero, trabajos, arrestos, buscados, garajes = [], 0, 0, 0, 0, {}
    for e in extras:
        d = (e.datos or {}).get("ciudad")
        if not isinstance(d, dict):
            continue
        dinero = int(d.get("dinero") or 0)
        total_dinero += dinero
        n = len(d.get("hechas") or []) + sum(len(v) for v in (d.get("hechas_dia") or {}).values())
        trabajos += n
        arrestos += int(d.get("arrestos") or 0)
        buscados += 1 if int(d.get("busqueda") or 0) else 0
        for v in d.get("garaje") or []:
            garajes[v] = garajes.get(v, 0) + 1
        jugadores.append({"usuario_id": e.usuario_id, "nombre": nombres.get(e.usuario_id, "?"), "dinero": dinero, "trabajos": n,
                          "reputacion": int(d.get("reputacion") or 0), "confianza": d.get("confianza", CI.CONFIANZA_INICIAL),
                          "busqueda": int(d.get("busqueda") or 0), "arrestos": int(d.get("arrestos") or 0), "fechorias": int(d.get("fechorias") or 0),
                          "historia": (d.get("historia") or {}).get("cap", 0), "titulo": d.get("titulo") or "",
                          "camino": (d.get("camino") or {}).get("tipo") or "", "camino_nivel": int((d.get("camino") or {}).get("nivel") or 0),
                          "expulsado_hasta": d.get("expulsado_hasta"), "silencio_hasta": d.get("silencio_hasta")})
    jugadores.sort(key=lambda j: -j["trabajos"])
    ahora = utcnow()
    en_linea = CiudadPresencia.query.filter(CiudadPresencia.actualizado_en >= ahora - timedelta(seconds=12)).all()
    chat = CiudadMensaje.query.order_by(CiudadMensaje.id.desc()).limit(150).all()
    fabrica = [{"id": m["id"], "barrio": m["distrito"], "quien": m["quien"], "tipo": m["tipo"], "dif": m["dif"], "jefe": m["jefe"], "pregunta": m["pregunta"]}
               for m in CI._MISIONES_FABRICA]
    return jsonify(
        reglas={**CI.REGLAS_BASE, **(c.get("reglas") or {})}, reglas_base=CI.REGLAS_BASE, limites=CI.LIMITES,
        interruptores={k: CI.interruptor(k) for k in CI.INTERRUPTORES}, palabras=c.get("palabras") or [],
        catalogos={k: getattr(CI, v) for k, v in CATALOGOS.items()}, base={k: CI._BASE[v] for k, v in CATALOGOS.items()},
        borrados=c.get("borrados") or {}, formas=FORMAS, garajes=garajes,
        barrios=[{"id": b["id"], "nombre": b["nombre"], "isla": b["isla_nombre"]} for b in CI.islas()],
        fabrica=fabrica, extra=c.get("misiones_extra") or [], ocultas=c.get("ocultas") or [],
        historia=[{"id": h["id"], "titulo": h["titulo"], "pasos": len(h["pasos"])} for h in CI.HISTORIA],
        resumen={"jugadores": len(jugadores), "dinero": total_dinero, "trabajos": trabajos, "arrestos": arrestos, "buscados": buscados,
                 "en_linea": len(en_linea), "mensajes_24h": CiudadMensaje.query.filter(CiudadMensaje.creado_en >= ahora - timedelta(hours=24)).count()},
        jugadores=jugadores[:200],
        en_linea=[{"usuario_id": p.usuario_id, "nombre": nombres.get(p.usuario_id, "?"), "barrio": p.barrio, "en_auto": p.en_auto} for p in en_linea],
        chat=[{"id": m.id, "usuario_id": m.usuario_id, "nombre": nombres.get(m.usuario_id, "?"), "texto": m.texto, "fecha": m.creado_en.isoformat() if m.creado_en else None} for m in chat],
        bitacora=list(reversed(ajuste("ciudad_bitacora", []) or []))[:120])


# ------------------------------------------------------------------------------ reglas e interruptores ----
@bp.post("/api/admin/ciudad/ajustes")
@adm.requiere_admin
def ajustes():
    """{reglas?: {...}, interruptores?: {...}, palabras?: [...], restaurar?: "reglas"}"""
    def hacer():
        data = json_body()
        if isinstance(data, tuple):
            return data
        c = _cfg()
        cambios = []
        if data.get("restaurar") == "reglas":
            c.pop("reglas", None); cambios.append("Reglas a valores de fábrica")
        if isinstance(data.get("reglas"), dict):
            reglas = dict(c.get("reglas") or {})
            for k, v in data["reglas"].items():
                if k not in CI.LIMITES:
                    raise Invalido(f"No existe la regla «{k}».")
                lo, hi = CI.LIMITES[k]
                n = _entero(v, k, lo, hi)
                reglas[k] = n if isinstance(lo, float) or isinstance(hi, float) else int(n)
            cambios += [f"{k}={v}" for k, v in reglas.items() if (c.get("reglas") or {}).get(k) != v]
            c["reglas"] = reglas
        if isinstance(data.get("interruptores"), dict):
            inter = dict(c.get("interruptores") or {})
            for k, v in data["interruptores"].items():
                if k not in CI.INTERRUPTORES:
                    raise Invalido(f"No existe el interruptor «{k}».")
                if inter.get(k, True) != bool(v):
                    cambios.append(f"{k}: {'encendido' if v else 'APAGADO'}")
                inter[k] = bool(v)
            c["interruptores"] = inter
        if "palabras" in data:
            if not isinstance(data["palabras"], list) or len(data["palabras"]) > 500:
                raise Invalido("La lista de palabras no es válida (máximo 500).")
            pal = sorted({_texto(x, "palabra", 2, 40).lower() for x in data["palabras"] if str(x).strip()})
            c["palabras"] = pal
            cambios.append(f"palabras prohibidas: {len(pal)}")
        if not cambios:
            raise Invalido("No hay cambios para guardar.")
        _guardar(c, "Ajustes: " + ", ".join(cambios))
        return jsonify(ok=True)
    return _respuesta(hacer)


# ----------------------------------------------------------------------------------------- catálogo ----
def _validar_item(nombre, d, existente):
    item = {"nombre": _texto(d.get("nombre"), "nombre", 2, 40), "precio": int(_entero(d.get("precio"), "precio", 0, 1000000)),
            "activo": bool(d.get("activo", True))}
    if d.get("desc") is not None:
        item["desc"] = _texto(d.get("desc"), "descripción", 0, 140)
    if nombre == "vehiculos":
        item["vel"] = round(_entero(d.get("vel"), "velocidad", .5, 5), 2)
        forma = str(d.get("forma") or (existente or {}).get("forma") or "compacto")
        if forma not in FORMAS:
            raise Invalido("Esa forma de vehículo no existe.")
        item["forma"] = forma
        medio = str(d.get("medio") or ("anfibio" if d.get("agua") else (existente or {}).get("medio") or "tierra"))
        if medio not in MEDIOS:
            raise Invalido("¿Por dónde anda? Tierra, tierra y agua, solo agua o aire.")
        item["medio"], item["agua"] = medio, medio == "anfibio"
        item["premio"] = bool(d.get("premio"))
    if nombre == "kiosco":
        clave = str(d.get("clave") or (existente or {}).get("clave") or "")
        if clave not in CI.INVENTARIO:
            raise Invalido("Elige qué hace el producto (pista, café turbo o mapa del tesoro).")
        item["clave"] = clave
    if nombre == "propiedades":
        item["renta"] = int(_entero(d.get("renta"), "renta", 0, 100000))
        barrios = {b["id"] for b in CI.islas()}
        if d.get("isla") not in barrios:
            raise Invalido("Elige un barrio que exista.")
        item["isla"] = d["isla"]
    return item


@bp.post("/api/admin/ciudad/catalogo")
@adm.requiere_admin
def catalogo():
    """{catalogo, id, accion: guardar|borrar|restaurar, datos?}"""
    def hacer():
        data = json_body()
        if isinstance(data, tuple):
            return data
        nombre, iid, accion = str(data.get("catalogo") or ""), str(data.get("id") or ""), str(data.get("accion") or "")
        if nombre not in CATALOGOS:
            raise Invalido("Ese catálogo no existe.")
        if not RE_ID.match(iid):
            raise Invalido("El id debe empezar con letra y usar solo minúsculas, números y _ (2 a 30).")
        c = _cfg()
        base = CI._BASE[CATALOGOS[nombre]]
        over = dict(c.get(nombre) or {})
        borr = dict(c.get("borrados") or {})
        lista = list(borr.get(nombre) or [])
        if accion == "guardar":
            actual = getattr(CI, CATALOGOS[nombre]).get(iid)
            over[iid] = _validar_item(nombre, data.get("datos") or {}, actual)
            if iid in lista:
                lista.remove(iid)
            que = f"{'Editó' if actual else 'Agregó'} {nombre[:-1] if nombre != 'kiosco' else 'producto'} «{iid}»"
        elif accion == "borrar":
            if not data.get("confirmo"):
                raise Invalido("Confirma que quieres borrarlo.")
            over.pop(iid, None)
            if iid in base and iid not in lista:
                lista.append(iid)
            que = f"Borró «{iid}» de {nombre}"
        elif accion == "restaurar":
            over.pop(iid, None)
            if iid in lista:
                lista.remove(iid)
            if iid not in base:
                raise Invalido("Ese no venía de fábrica.")
            que = f"Restauró «{iid}» de {nombre} a fábrica"
        else:
            raise Invalido("Acción no válida.")
        c[nombre] = over
        borr[nombre] = lista
        c["borrados"] = borr
        _guardar(c, que)
        return jsonify(ok=True)
    return _respuesta(hacer)


# ----------------------------------------------------------------------------------------- encargos ----
def _validar_mision(d):
    barrios = {b["id"] for b in CI.islas()}
    tipo = str(d.get("tipo") or "")
    if tipo not in TIPOS_MISION:
        raise Invalido("Tipo de encargo no válido.")
    if d.get("distrito") not in barrios:
        raise Invalido("Elige un barrio que exista.")
    leng = str(d.get("lenguaje") or "otro")
    if leng not in LENGUAJES:
        raise Invalido("Lenguaje no válido.")
    dif = str(d.get("dif") or "medio")
    if dif not in ("facil", "medio", "dificil"):
        raise Invalido("Dificultad no válida.")
    m = {"distrito": d["distrito"], "tipo": tipo, "lenguaje": leng, "dif": dif, "jefe": bool(d.get("jefe")),
         "cliente": str(d.get("cliente") or "pixel")[:20], "quien": _texto(d.get("quien"), "quién pide", 2, 50),
         "historia": _texto(d.get("historia"), "historia", 5, 300), "pregunta": _texto(d.get("pregunta"), "pregunta", 5, 200),
         "codigo": str(d.get("codigo") or "")[:1500], "explicacion": _texto(d.get("explicacion"), "explicación", 5, 300),
         "pago": int(_entero(d.get("pago") or CI.PREMIO["jefe" if d.get("jefe") else dif]["base"], "pago", 10, 100000))}
    if tipo == "opcion":
        ops = [_texto(o, "opción", 1, 120) for o in (d.get("opciones") or []) if str(o).strip()]
        if not 2 <= len(ops) <= 6 or len(set(ops)) != len(ops):
            raise Invalido("Pon entre 2 y 6 opciones distintas.")
        correcta = int(_entero(d.get("correcta"), "opción correcta", 0, len(ops) - 1))
        m.update(opciones=ops, correcta=correcta)
    elif tipo == "escribir":
        ac = [_texto(a, "respuesta aceptada", 1, 120) for a in (d.get("aceptadas") or []) if str(a).strip()]
        if not ac:
            raise Invalido("Pon al menos una respuesta aceptada.")
        m["aceptadas"] = ac[:10]
    elif tipo == "linea":
        lineas = m["codigo"].split("\n")
        if len(lineas) < 2:
            raise Invalido("El código debe tener al menos 2 líneas.")
        m["correcta"] = int(_entero(d.get("correcta"), "línea con el error", 0, len(lineas) - 1))
    else:
        lin = [str(x)[:160] for x in (d.get("lineas") or []) if str(x).strip()]
        if not 3 <= len(lin) <= 10 or len(set(lin)) != len(lin):
            raise Invalido("Para ordenar pon entre 3 y 10 líneas distintas, en el orden correcto.")
        m["lineas"] = lin
    return m


@bp.post("/api/admin/ciudad/mision")
@adm.requiere_admin
def mision():
    """{mision: {...}, id?}: crea o edita un encargo propio del administrador."""
    def hacer():
        data = json_body()
        if isinstance(data, tuple):
            return data
        m = _validar_mision(data.get("mision") or {})
        c = _cfg()
        extra = list(c.get("misiones_extra") or [])
        iid = str(data.get("id") or "")
        if iid:
            if not any(x.get("id") == iid for x in extra):
                raise Invalido("Ese encargo no existe (solo se editan los creados aquí).")
            extra = [{**m, "id": iid} if x.get("id") == iid else x for x in extra]
            que = f"Editó el encargo «{iid}»"
        else:
            if len(extra) >= 500:
                raise Invalido("Ya hay 500 encargos propios. Borra alguno.")
            n = max([int(x["id"][1:]) for x in extra if re.fullmatch(r"x\d+", x.get("id", ""))] + [0]) + 1
            iid = f"x{n}"
            extra.append({**m, "id": iid})
            que = f"Creó el encargo «{iid}» en {m['distrito']}"
        c["misiones_extra"] = extra
        _guardar(c, que)
        return jsonify(ok=True, id=iid)
    return _respuesta(hacer)


@bp.post("/api/admin/ciudad/mision/borrar")
@adm.requiere_admin
def mision_borrar():
    def hacer():
        data = json_body()
        if isinstance(data, tuple):
            return data
        iid = str(data.get("id") or "")
        c = _cfg()
        extra = list(c.get("misiones_extra") or [])
        if not any(x.get("id") == iid for x in extra):
            raise Invalido("Ese encargo no existe.")
        if not data.get("confirmo"):
            raise Invalido("Confirma que quieres borrarlo.")
        c["misiones_extra"] = [x for x in extra if x.get("id") != iid]
        _guardar(c, f"Borró el encargo «{iid}»")
        return jsonify(ok=True)
    return _respuesta(hacer)


@bp.post("/api/admin/ciudad/ocultar")
@adm.requiere_admin
def ocultar():
    """{id, oculta}: oculta o muestra un encargo (de fábrica, propio o un reto de Aprende «a123»)."""
    def hacer():
        data = json_body()
        if isinstance(data, tuple):
            return data
        iid = str(data.get("id") or "")
        if not re.fullmatch(r"[a-z]\d{1,6}", iid):
            raise Invalido("Id de encargo no válido.")
        c = _cfg()
        oc = set(c.get("ocultas") or [])
        if data.get("oculta"):
            oc.add(iid)
        else:
            oc.discard(iid)
        c["ocultas"] = sorted(oc)
        _guardar(c, f"{'Ocultó' if data.get('oculta') else 'Mostró'} el encargo «{iid}»")
        return jsonify(ok=True)
    return _respuesta(hacer)


# --------------------------------------------------------------------------------------- moderación ----
@bp.post("/api/admin/ciudad/chat/borrar")
@adm.requiere_admin
def chat_borrar():
    data = json_body()
    if isinstance(data, tuple):
        return data
    ids = data.get("ids") if isinstance(data.get("ids"), list) else [data.get("id")]
    ids = [int(x) for x in ids if str(x).isdigit()][:200]
    if not ids:
        return api_error("¿Qué mensajes?")
    n = CiudadMensaje.query.filter(CiudadMensaje.id.in_(ids)).delete(synchronize_session=False)
    _anotar(f"Borró {n} mensaje(s) del chat")
    db.session.commit()
    return jsonify(ok=True, borrados=n)


@bp.post("/api/admin/ciudad/jugador")
@adm.requiere_admin
def jugador():
    """{usuario_id, accion, horas?, valor?, motivo}: sanciones y correcciones a un jugador de la ciudad.

    acciones: silenciar, quitar_silencio, expulsar, perdonar, quitar_busqueda, dar_dinero, quitar_dinero, reiniciar, reiniciar_camino, borrar_chat"""
    def hacer():
        data = json_body()
        if isinstance(data, tuple):
            return data
        try:
            uid = int(data.get("usuario_id"))
        except (TypeError, ValueError):
            raise Invalido("Usuario no válido.") from None
        u = db.session.get(User, uid)
        if not u:
            raise Invalido("Ese usuario no existe.")
        accion = str(data.get("accion") or "")
        graves = ("silenciar", "expulsar", "quitar_dinero", "reiniciar", "reiniciar_camino", "borrar_chat")
        motivo = _texto(data.get("motivo"), "motivo", 5, 200) if accion in graves else str(data.get("motivo") or "")[:200]
        d = A.leer(uid, "ciudad", {}) or {}
        if accion in ("silenciar", "expulsar"):
            horas = _entero(data.get("horas"), "horas", 1, 24 * 365)
            hasta = (utcnow() + timedelta(hours=horas)).isoformat()
            d["silencio_hasta" if accion == "silenciar" else "expulsado_hasta"] = hasta
            if accion == "expulsar":
                d["expulsado_motivo"] = motivo
                pr = db.session.get(CiudadPresencia, uid)
                if pr:
                    db.session.delete(pr)
            que = f"{'Silenció' if accion == 'silenciar' else 'Expulsó'} a {u.nombre} por {int(horas)} h: {motivo}"
        elif accion == "quitar_silencio":
            d.pop("silencio_hasta", None); que = f"Quitó el silencio a {u.nombre}"
        elif accion == "perdonar":
            d.pop("expulsado_hasta", None); d.pop("expulsado_motivo", None); que = f"Dejó volver a {u.nombre} a la ciudad"
        elif accion == "quitar_busqueda":
            d["busqueda"] = 0; que = f"Quitó la búsqueda policial a {u.nombre}"
        elif accion in ("dar_dinero", "quitar_dinero"):
            n = int(_entero(data.get("valor"), "cantidad", 1, 1000000))
            d["dinero"] = max(0, int(d.get("dinero") or 0) + (n if accion == "dar_dinero" else -n))
            que = f"{'Dio' if accion == 'dar_dinero' else 'Quitó'} $ {n} a {u.nombre}" + (f": {motivo}" if motivo else "")
        elif accion == "reiniciar":
            if not data.get("confirmo"):
                raise Invalido("Confirma que quieres reiniciar su partida (no se puede deshacer).")
            d = {k: v for k, v in d.items() if k in ("silencio_hasta", "expulsado_hasta", "expulsado_motivo")}
            que = f"Reinició la partida de {u.nombre}: {motivo}"
        elif accion == "reiniciar_camino":
            if not data.get("confirmo"):
                raise Invalido("Confirma que quieres reiniciar su camino (no se puede deshacer).")
            antes = (d.get("camino") or {}).get("tipo") or "ninguno"
            d.pop("camino", None)
            que = f"Reinició el camino de {u.nombre} (era {antes}; vuelve a elegir): {motivo}"
        elif accion == "borrar_chat":
            n = CiudadMensaje.query.filter_by(usuario_id=uid).delete(synchronize_session=False)
            que = f"Borró {n} mensaje(s) de {u.nombre}: {motivo}"
        else:
            raise Invalido("Acción no válida.")
        A.guardar(uid, "ciudad", d)
        _anotar(que)
        db.session.commit()
        return jsonify(ok=True)
    return _respuesta(hacer)
