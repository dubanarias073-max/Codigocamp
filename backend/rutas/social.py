"""Duelos 1 contra 1 y retos entre amigos (dentro de la sección «Ligas»)."""
import random
import threading
from datetime import timedelta

from flask import Blueprint, current_app, jsonify
from flask_login import current_user, login_required
from sqlalchemy import func, or_

from models import (Challenge, Course, DailyActivity, Duelo, DueloJugada, Friendship, Level, Profile, RetoAmigo, Section, Stage, User,
                    db, utcnow)
from servicios.perfil import award_xp, get_profile
from servicios.retos import challenge_item, evaluar_respuesta
from servicios.zona import a_utc, hoy_de
from utilidades import api_error, json_body, parse_integer, too_many

bp = Blueprint("social", __name__)

PREGUNTAS_DUELO = 5
HORAS_DUELO = 48
GEMAS_GANAR, XP_GANAR, XP_JUGAR = 30, 20, 5
TIPOS_DUELO = ("opcion", "completar")
GEMAS_RETO = 50


def son_amigos(a, b):
    return Friendship.query.filter(Friendship.estado == "aceptada", or_(
        (Friendship.de_usuario_id == a) & (Friendship.a_usuario_id == b),
        (Friendship.de_usuario_id == b) & (Friendship.a_usuario_id == a))).first() is not None


def _persona(uid):
    from rutas.cosmeticos import foto_url
    u = db.session.get(User, uid)
    p = Profile.query.filter_by(usuario_id=uid).first()
    return {"id": uid, "nombre": u.nombre if u else "¿?", "alias": p.alias if p else None, "foto": foto_url(uid)}


def avisar(uid, titulo, cuerpo, url):
    """Notificación push en segundo plano (no hace esperar a quien juega)."""
    app = current_app._get_current_object()

    def tarea():
        try:
            with app.app_context():
                from servicios.push import enviar
                enviar(app, uid, titulo, cuerpo, url, "social")
        except Exception:  # noqa: BLE001
            pass
    if not app.config.get("TESTING"):
        threading.Thread(target=tarea, daemon=True).start()


# ---------------------------------------------------------------------------------------------- duelos ----
MAX_JUGADORES = 8
CANTIDADES = (5, 7, 10)
DIFICULTADES = {"facil": "Fácil", "media": "Media", "dificil": "Difícil", "progresiva": "De fácil a difícil"}
PREMIO_PUESTO = {1: (30, 20), 2: (15, 12), 3: (5, 8)}     # (diamantes, XP); el resto +5 XP por jugar


def _tercios(curso):
    """Divide las etapas del curso en tres tramos: fácil, media y difícil."""
    ordenes = sorted(o for (o,) in db.session.query(Stage.orden).filter(Stage.curso_id == curso.id).all())
    if not ordenes:
        return {}
    n = len(ordenes)
    corte1, corte2 = ordenes[max(0, n // 3 - 1)], ordenes[max(0, 2 * n // 3 - 1)]
    return {"facil": (ordenes[0], corte1), "media": (corte1 + 1 if n >= 3 else ordenes[0], corte2), "dificil": (corte2 + 1 if n >= 3 else ordenes[0], ordenes[-1])}


def _ids_tramo(curso, desde, hasta):
    return [i for (i,) in db.session.query(Challenge.id).join(Level, Level.id == Challenge.nivel_id).join(Section, Section.id == Level.seccion_id)
            .join(Stage, Stage.id == Section.etapa_id).filter(Stage.curso_id == curso.id, Stage.orden >= desde, Stage.orden <= hasta,
                                                             Challenge.tipo.in_(TIPOS_DUELO), Challenge.orden < 500).all()]


def _preguntas(curso, dificultad="facil", cantidad=PREGUNTAS_DUELO):
    tramos = _tercios(curso)
    if not tramos:
        return []
    if dificultad != "progresiva":
        pool = _ids_tramo(curso, *tramos[dificultad if dificultad in tramos else "facil"])
        return random.sample(pool, min(cantidad, len(pool)))
    # De fácil a difícil: en orden, primero las fáciles y al final las difíciles
    partes = [cantidad - 2 * (cantidad // 3), cantidad // 3, cantidad // 3]
    salida = []
    for (tramo, k) in zip(("facil", "media", "dificil"), partes):
        pool = [x for x in _ids_tramo(curso, *tramos[tramo]) if x not in salida]
        salida += random.sample(pool, min(k, len(pool)))
    return salida


def _jugada(duelo, uid, crear=False):
    j = DueloJugada.query.filter_by(duelo_id=duelo.id, usuario_id=uid).first()
    if j is None and crear:
        j = DueloJugada(duelo_id=duelo.id, usuario_id=uid, respuestas=[], aciertos=0, rechazado=False)
        db.session.add(j)
        db.session.flush()
    return j


def _jugadores(duelo):
    return DueloJugada.query.filter(DueloJugada.duelo_id == duelo.id, DueloJugada.rechazado.isnot(True)).order_by(DueloJugada.id).all()


def _terminada(j, n):
    return j is not None and len(j.respuestas or []) >= n


def _cerrar(duelo, premios_para=None):
    """Ordena a quienes jugaron, reparte premios por puesto (una sola vez). Devuelve los premios de `premios_para`."""
    if duelo.estado in ("terminado", "vencido", "rechazado"):
        return []
    n = len(duelo.retos)
    jugaron = [j for j in _jugadores(duelo) if _terminada(j, n)]
    if not jugaron:
        duelo.estado, duelo.terminado_en = "vencido", utcnow()
        return []
    jugaron.sort(key=lambda j: (-j.aciertos, j.ms or 10 ** 9))
    for k, j in enumerate(jugaron, 1):
        empatado = k > 1 and (j.aciertos, j.ms) == (jugaron[k - 2].aciertos, jugaron[k - 2].ms)
        j.puesto = jugaron[k - 2].puesto if empatado else k
    duelo.ganador_id = jugaron[0].usuario_id if (len(jugaron) == 1 or jugaron[1].puesto != 1) else None
    duelo.estado, duelo.terminado_en = "terminado", utcnow()
    mios = []
    varios = len(jugaron) >= 2
    for j in jugaron:
        p = Profile.query.filter_by(usuario_id=j.usuario_id).first()
        gemas, xp = PREMIO_PUESTO.get(j.puesto, (0, XP_JUGAR)) if varios else (GEMAS_GANAR, XP_GANAR)
        if j.puesto == 3 and len(jugaron) < 4:
            gemas = 0                                 # el bronce con premio solo si jugaron 4 o más
        nuevos = award_xp(p, xp)
        if gemas:
            p.diamante += gemas
            nuevos.append({"clave": f"duelo_{duelo.id}", "encabezado": "⚔️ ¡Ganaste el duelo!" if j.puesto == 1 else f"⚔️ ¡Puesto #{j.puesto} en el duelo!",
                           "titulo": f"Duelo de {len(jugaron)} personas", "premio": f"+{gemas} diamantes y +{xp} XP", "datos": {"diamante": gemas},
                           "cofre": "oro" if j.puesto == 1 else "plata"})
        if j.usuario_id == premios_para:
            mios = nuevos
        elif varios:
            avisar(j.usuario_id, "⚔️ Duelo terminado", f"Quedaste #{j.puesto}. ¡Mira los resultados!", f"/pages/duelos.html?d={duelo.id}")
    return mios


def _revisar_vencidos(uid):
    ids = [d for (d,) in db.session.query(DueloJugada.duelo_id).filter(DueloJugada.usuario_id == uid).all()]
    for d in Duelo.query.filter(Duelo.id.in_(ids), Duelo.estado.in_(("pendiente", "jugando"))).all() if ids else []:
        if a_utc(d.vence_en) < utcnow():
            _cerrar(d)


def _item(d, uid):
    n = len(d.retos)
    gente = _jugadores(d)
    mia = next((j for j in gente if j.usuario_id == uid), None)
    terminado = d.estado == "terminado"
    fin_mia = _terminada(mia, n)
    curso = db.session.get(Course, d.curso_id) if d.curso_id else None
    otros = [j for j in gente if j.usuario_id != uid]
    tabla = []
    for j in gente:
        fin = _terminada(j, n)
        ver = terminado or (fin_mia and fin)        # el puntaje ajeno se ve cuando tú ya terminaste
        tabla.append({**_persona(j.usuario_id), "yo": j.usuario_id == uid, "organiza": j.usuario_id == d.retador_id,
                      "estado": "terminado" if fin else "jugando" if j.respuestas else "sin_jugar", "avance": len(j.respuestas or []),
                      "aciertos": j.aciertos if (ver or j.usuario_id == uid) else None, "ms": j.ms if (ver or j.usuario_id == uid) else None,
                      "puesto": j.puesto if terminado else None})
    if terminado:
        tabla.sort(key=lambda x: (x["puesto"] or 99, x["ms"] or 10 ** 9))
    resultado = None
    if terminado and mia:
        resultado = "gane" if mia.puesto == 1 and d.ganador_id == uid else "empate" if mia.puesto == 1 else "perdi" if mia.puesto else None
    primero = otros[0] if otros else None
    return {
        "id": d.id, "estado": d.estado, "soy": "retador" if uid == d.retador_id else "rival", "organiza": _persona(d.retador_id),
        "rival": _persona(primero.usuario_id) if primero else _persona(d.rival_id), "jugadores": tabla, "cuantos": len(gente),
        "curso": {"nombre": curso.nombre, "slug": curso.slug, "color": curso.color} if curso else None, "preguntas": n,
        "dificultad": d.dificultad or "facil", "dificultad_txt": DIFICULTADES.get(d.dificultad or "facil"),
        "mi_estado": "terminado" if fin_mia else "jugando" if mia and mia.respuestas else "sin_jugar",
        "su_estado": tabla[0]["estado"] if len(tabla) == 2 and not tabla[0]["yo"] else (tabla[1]["estado"] if len(tabla) == 2 else None),
        "su_avance": max((x["avance"] for x in tabla if not x["yo"]), default=0),
        "mis_aciertos": mia.aciertos if mia else 0, "mi_tiempo": mia.ms if mia else None, "mi_puesto": mia.puesto if (mia and terminado) else None,
        "sus_aciertos": next((x["aciertos"] for x in tabla if not x["yo"]), None), "su_tiempo": next((x["ms"] for x in tabla if not x["yo"]), None),
        "resultado": resultado, "vence_en": a_utc(d.vence_en).isoformat(), "creado": a_utc(d.creado_en).isoformat(),
    }


def _mios_query(uid):
    ids = [d for (d,) in db.session.query(DueloJugada.duelo_id).filter(DueloJugada.usuario_id == uid, DueloJugada.rechazado.isnot(True)).all()]
    return Duelo.query.filter(Duelo.id.in_(ids or [0]))


@bp.get("/api/duelos/")
@login_required
def duelos():
    _revisar_vencidos(current_user.id)
    lista = _mios_query(current_user.id).filter(Duelo.estado != "rechazado").order_by(Duelo.creado_en.desc()).limit(40).all()
    ganados = Duelo.query.filter_by(ganador_id=current_user.id).count()
    jugados = _mios_query(current_user.id).filter(Duelo.estado == "terminado").count()
    db.session.commit()
    return jsonify(duelos=[_item(d, current_user.id) for d in lista], ganados=ganados, jugados=jugados,
                   dificultades=DIFICULTADES, cantidades=CANTIDADES, max_jugadores=MAX_JUGADORES)


@bp.post("/api/duelos/")
@login_required
def retar():
    data = json_body()
    if isinstance(data, tuple):
        return data
    crudos = data.get("amigos") if isinstance(data.get("amigos"), list) else [data.get("amigo_id")]
    invitados = list(dict.fromkeys(parse_integer(x, 0) for x in crudos if parse_integer(x, 0) and parse_integer(x, 0) != current_user.id))
    if not invitados:
        return api_error("Elige al menos a un amigo.")
    if len(invitados) > MAX_JUGADORES - 1:
        return api_error(f"Máximo {MAX_JUGADORES} personas por duelo (tú y {MAX_JUGADORES - 1} amigos).")
    if not all(son_amigos(current_user.id, x) for x in invitados):
        return api_error("Solo puedes retar a tus amigos.")
    if too_many(f"duelo:{current_user.id}", 15, 86400):
        return api_error("Ya organizaste muchos duelos hoy. ¡Juega los que tienes!", 429)
    abiertos = _mios_query(current_user.id).filter(Duelo.estado.in_(("pendiente", "jugando")), Duelo.retador_id == current_user.id).count()
    from servicios.premium import premium_real
    if abiertos >= 6 and not premium_real(current_user.id):
        return api_error("Tienes 6 duelos abiertos. Espera a que termine alguno (con Premium 👑 no hay tope).")
    dificultad = str(data.get("dificultad") or "facil")
    if dificultad not in DIFICULTADES:
        return api_error("Dificultad no válida.")
    cantidad = parse_integer(data.get("preguntas"), PREGUNTAS_DUELO)
    if cantidad not in CANTIDADES:
        cantidad = PREGUNTAS_DUELO
    profile = get_profile(current_user)
    slug = str(data.get("curso") or "")
    curso = Course.query.filter_by(slug=slug, activo=True).first() if slug else profile.curso_actual
    if curso is None:
        return api_error("Elige un curso para el duelo.")
    retos = _preguntas(curso, dificultad, cantidad)
    if len(retos) < min(cantidad, PREGUNTAS_DUELO):
        return api_error("Ese curso todavía no tiene suficientes preguntas para ese duelo.")
    d = Duelo(retador_id=current_user.id, rival_id=invitados[0], curso_id=curso.id, retos=retos, estado="pendiente", dificultad=dificultad,
              vence_en=utcnow() + timedelta(hours=HORAS_DUELO))
    db.session.add(d)
    db.session.flush()
    for uid in [current_user.id, *invitados]:
        db.session.add(DueloJugada(duelo_id=d.id, usuario_id=uid, respuestas=[], aciertos=0, rechazado=False))
    db.session.commit()
    quien = current_user.nombre.split(" ")[0]
    for uid in invitados:
        avisar(uid, f"⚔️ {quien} te invitó a un duelo" + (f" de {len(invitados) + 1}" if len(invitados) > 1 else ""),
               f"{len(retos)} preguntas de {curso.nombre} · {DIFICULTADES[dificultad]}. Tienes {HORAS_DUELO} horas.", f"/pages/duelos.html?d={d.id}")
    return jsonify(duelo=_item(d, current_user.id)), 201


def _mio(did):
    d = db.session.get(Duelo, did)
    if not d:
        return None
    j = DueloJugada.query.filter_by(duelo_id=d.id, usuario_id=current_user.id).first()
    if j is None and current_user.id in (d.retador_id, d.rival_id):    # duelos creados antes de los duelos en grupo
        j = _jugada(d, current_user.id, crear=True)
    return d if j and not j.rechazado else None


@bp.get("/api/duelos/<int:did>")
@login_required
def ver_duelo(did):
    d = _mio(did)
    if not d:
        return api_error("No encontramos ese duelo.", 404)
    if d.estado in ("pendiente", "jugando") and a_utc(d.vence_en) < utcnow():
        _cerrar(d)
        db.session.commit()
    return jsonify(duelo=_item(d, current_user.id))


@bp.post("/api/duelos/<int:did>/empezar")
@login_required
def empezar(did):
    d = _mio(did)
    if not d:
        return api_error("No encontramos ese duelo.", 404)
    if d.estado not in ("pendiente", "jugando") or a_utc(d.vence_en) < utcnow():
        return api_error("Este duelo ya terminó.")
    j = _jugada(d, current_user.id, crear=True)
    if _terminada(j, len(d.retos)):
        return api_error("Ya jugaste este duelo: espera a los demás.")
    if j.empezado_en is None:
        j.empezado_en = utcnow()
    d.estado = "jugando"
    retos = {r.id: r for r in Challenge.query.filter(Challenge.id.in_(d.retos)).all()}
    db.session.commit()
    return jsonify(preguntas=[challenge_item(retos[i]) for i in d.retos if i in retos], hechas=len(j.respuestas or []), duelo=_item(d, current_user.id))


@bp.post("/api/duelos/<int:did>/responder")
@login_required
def responder_duelo(did):
    d = _mio(did)
    if not d:
        return api_error("No encontramos ese duelo.", 404)
    data = json_body()
    if isinstance(data, tuple):
        return data
    j = _jugada(d, current_user.id)
    n = len(d.retos)
    if d.estado != "jugando" or j is None or j.empezado_en is None or _terminada(j, n):
        return api_error("No puedes responder este duelo ahora.")
    k = len(j.respuestas or [])
    reto = db.session.get(Challenge, d.retos[k])
    correcto, respuesta = evaluar_respuesta(reto, data) if reto else (False, "")
    j.respuestas = [*(j.respuestas or []), bool(correcto)]
    j.aciertos = sum(1 for x in j.respuestas if x)
    premios = []
    if len(j.respuestas) >= n:
        j.terminado_en = utcnow()
        j.ms = int((a_utc(j.terminado_en) - a_utc(j.empezado_en)).total_seconds() * 1000)
        db.session.flush()
        pendientes = [x for x in _jugadores(d) if not _terminada(x, n)]
        if not pendientes:
            premios = _cerrar(d, premios_para=current_user.id)
        else:
            for x in pendientes:
                avisar(x.usuario_id, "⚔️ Te esperan en el duelo", f"{current_user.nombre.split(' ')[0]} hizo {j.aciertos}/{n}. ¡Te toca!", f"/pages/duelos.html?d={d.id}")
    db.session.commit()
    return jsonify(correcto=bool(correcto), correcta=respuesta, explicacion=reto.explicacion if reto else "", duelo=_item(d, current_user.id),
                   desafios_completados=premios)


@bp.post("/api/duelos/<int:did>/rechazar")
@login_required
def rechazar_duelo(did):
    d = _mio(did)
    j = d and _jugada(d, current_user.id)
    if not d or d.retador_id == current_user.id or d.estado not in ("pendiente", "jugando") or not j or j.respuestas:
        return api_error("No puedes rechazar este duelo.")
    j.rechazado = True
    db.session.flush()
    restantes = _jugadores(d)
    n = len(d.retos)
    if len(restantes) <= 1:
        d.estado = "rechazado"                         # se quedó solo quien organiza
    elif all(_terminada(x, n) for x in restantes):
        _cerrar(d)
    db.session.commit()
    return jsonify(ok=True)


# ---------------------------------------------------------------------------------------- retos amigos ----
TIPOS_RETO = {"xp": ("Gana {meta} XP", 50, 5000), "niveles": ("Completa {meta} niveles", 1, 100), "dias": ("Practica {meta} días", 2, 14)}


def _progreso(uid, r, hoy):
    hasta = min(r.hasta, hoy)
    q = DailyActivity.query.filter(DailyActivity.usuario_id == uid, DailyActivity.fecha >= r.desde, DailyActivity.fecha <= hasta)
    if r.tipo == "xp":
        return int(q.with_entities(func.coalesce(func.sum(DailyActivity.xp), 0)).scalar() or 0)
    if r.tipo == "niveles":
        return int(q.with_entities(func.coalesce(func.sum(DailyActivity.niveles), 0)).scalar() or 0)
    return q.filter(DailyActivity.xp > 0).count()


def _item_reto(r, uid, hoy):
    yo, el = (r.creador_id, r.amigo_id) if uid == r.creador_id else (r.amigo_id, r.creador_id)
    mio, suyo = _progreso(yo, r, hoy), _progreso(el, r, hoy)
    return {"id": r.id, "tipo": r.tipo, "meta": r.meta, "titulo": TIPOS_RETO[r.tipo][0].format(meta=r.meta) + f" antes del {r.hasta.strftime('%d/%m')}",
            "desde": r.desde.isoformat(), "hasta": r.hasta.isoformat(), "estado": r.estado, "soy": "creador" if uid == r.creador_id else "amigo",
            "amigo": _persona(el), "mio": mio, "suyo": suyo, "dias_restantes": (r.hasta - hoy).days, "vencido": hoy > r.hasta,
            "lo_logre": mio >= r.meta, "lo_logro": suyo >= r.meta}


@bp.get("/api/retos-amigos/")
@login_required
def retos_amigos():
    profile = get_profile(current_user)
    hoy = hoy_de(profile)
    lista = (RetoAmigo.query.filter(or_(RetoAmigo.creador_id == current_user.id, RetoAmigo.amigo_id == current_user.id), RetoAmigo.estado != "rechazado",
                                    RetoAmigo.hasta >= hoy - timedelta(days=14)).order_by(RetoAmigo.creado_en.desc()).limit(30).all())
    premios = []
    for r in lista:
        if r.estado != "aceptado":
            continue
        soy_creador = r.creador_id == current_user.id
        ya = r.premio_creador if soy_creador else r.premio_amigo
        if not ya and _progreso(current_user.id, r, hoy) >= r.meta:
            if soy_creador:
                r.premio_creador = True
            else:
                r.premio_amigo = True
            profile.diamante += GEMAS_RETO
            premios.append({"clave": f"reto_amigo_{r.id}", "encabezado": "🤝 ¡Cumpliste el reto!", "titulo": TIPOS_RETO[r.tipo][0].format(meta=r.meta),
                            "premio": f"+{GEMAS_RETO} diamantes", "datos": {"diamante": GEMAS_RETO}, "cofre": "plata"})
    salida = [_item_reto(r, current_user.id, hoy) for r in lista]
    db.session.commit()
    return jsonify(retos=salida, premios=premios, tipos={k: {"texto": v[0], "min": v[1], "max": v[2]} for k, v in TIPOS_RETO.items()})


@bp.post("/api/retos-amigos/")
@login_required
def crear_reto_amigo():
    data = json_body()
    if isinstance(data, tuple):
        return data
    amigo = parse_integer(data.get("amigo_id"), 0)
    tipo = str(data.get("tipo") or "")
    if amigo == current_user.id or not son_amigos(current_user.id, amigo):
        return api_error("Solo puedes retar a tus amigos.")
    if tipo not in TIPOS_RETO:
        return api_error("Tipo de reto no válido.")
    _t, minimo, maximo = TIPOS_RETO[tipo]
    meta = max(minimo, min(maximo, parse_integer(data.get("meta"), minimo)))
    dias = max(1, min(14, parse_integer(data.get("dias"), 7)))
    if tipo == "dias" and meta > dias:
        return api_error("No puedes pedir más días de práctica que los días del reto.")
    if too_many(f"reto-amigo:{current_user.id}", 10, 86400):
        return api_error("Ya creaste muchos retos hoy.", 429)
    hoy = hoy_de(get_profile(current_user))
    r = RetoAmigo(creador_id=current_user.id, amigo_id=amigo, tipo=tipo, meta=meta, desde=hoy, hasta=hoy + timedelta(days=dias - 1), estado="pendiente")
    db.session.add(r)
    db.session.commit()
    avisar(amigo, f"🤝 {current_user.nombre.split(' ')[0]} te propone un reto", TIPOS_RETO[tipo][0].format(meta=meta) + f" en {dias} días.", "/pages/duelos.html#retos")
    return jsonify(reto=_item_reto(r, current_user.id, hoy)), 201


@bp.post("/api/retos-amigos/<int:rid>/<accion>")
@login_required
def responder_reto_amigo(rid, accion):
    r = db.session.get(RetoAmigo, rid)
    if not r or r.amigo_id != current_user.id or r.estado != "pendiente" or accion not in ("aceptar", "rechazar"):
        return api_error("No puedes responder este reto.")
    r.estado = "aceptado" if accion == "aceptar" else "rechazado"
    db.session.commit()
    if accion == "aceptar":
        avisar(r.creador_id, "🤝 ¡Reto aceptado!", f"{current_user.nombre.split(' ')[0]} aceptó tu reto. ¡A darle!", "/pages/duelos.html#retos")
    return jsonify(ok=True)


@bp.get("/api/amigos/lista-simple")
@login_required
def amigos_simple():
    """Amigos aceptados (para elegir a quién retar)."""
    filas = Friendship.query.filter(Friendship.estado == "aceptada", or_(Friendship.de_usuario_id == current_user.id, Friendship.a_usuario_id == current_user.id)).all()
    ids = [f.a_usuario_id if f.de_usuario_id == current_user.id else f.de_usuario_id for f in filas]
    return jsonify(amigos=[_persona(i) for i in ids])

