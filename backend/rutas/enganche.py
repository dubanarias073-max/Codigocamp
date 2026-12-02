"""Repaso inteligente, ligas semanales, logros, eventos de temporada y resumen del año."""
from datetime import datetime, time, timedelta

from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required

from models import LigaMiembro, Profile, User, db
from servicios import enganche as en
from servicios.perfil import award_xp, get_profile, progress, refresh_lives
from servicios.retos import challenge_item
from servicios.zona import ahora_de, hoy_de
from utilidades import api_error, json_body, parse_integer

bp = Blueprint("enganche", __name__)


def _curso(profile):
    c = profile.curso_actual
    return {"slug": c.slug if c else "", "nombre": c.nombre if c else "", "color": c.color if c else "#58cc02"}


# ---------------------------------------------------------------------------------------------- repaso ----
@bp.get("/api/repaso/")
@login_required
def repaso():
    profile = get_profile(current_user)
    hoy = hoy_de(profile)
    retos = en.sesion_repaso(current_user.id, hoy)
    db.session.commit()
    return jsonify(nivel={"id": 0, "titulo": "Repaso inteligente", "xp": 0, "seccion": "", "etapa": ""}, curso=_curso(profile),
                   retos=[challenge_item(r) for r in retos], pendientes=en.pendientes_repaso(current_user.id, hoy),
                   vidas=refresh_lives(profile), repaso=True)


@bp.get("/api/codi/estado/")
@login_required
def codi_estado():
    """Cómo debe recibirte Codi según lo que te pasó: te extrañó, tu salvarrachas te salvó, subiste de liga, tu racha
    (o la de un amigo) está en riesgo, cumpliste una meta de racha… Devuelve la reacción más importante (o ninguna)."""
    from models import RepasoReto
    from servicios import racha_amigos as RA
    from servicios.racha import salvadas_recientes
    p = get_profile(current_user)
    ahora = ahora_de(p)
    hoy = ahora.date()
    nombre = (current_user.nombre or "").split(" ")[0]
    ausente = (hoy - p.ultima_actividad).days if p.ultima_actividad else None
    hecho_hoy = p.ultima_actividad == hoy
    r = None
    liga = (LigaMiembro.query.filter(LigaMiembro.usuario_id == p.usuario_id, LigaMiembro.resultado.isnot(None))
            .order_by(LigaMiembro.semana.desc()).first())
    if ausente is not None and ausente >= 3 and p.racha_actual == 0:
        r = {"clave": "extrana", "animo": "triste", "frase": f"¡{nombre}! Te extrañé {ausente} días 🥺 ¿Volvemos con una lección cortita?"}
    elif salvadas_recientes(p.usuario_id, hoy, 1) and not hecho_hoy:
        r = {"clave": "salvada", "animo": "asombro", "frase": f"¡Uf! Tu salvarrachas protegió tu racha de {p.racha_actual} días 🧊 Hoy sí, ¿listo?"}
    elif liga and liga.semana >= hoy - timedelta(days=13) and liga.resultado == "subio":
        r = {"clave": f"liga-{liga.semana}", "animo": "celebra", "frase": "¡Subiste de división en la liga! 🏆 Estoy muy orgulloso"}
    elif liga and liga.semana >= hoy - timedelta(days=13) and liga.resultado == "bajo":
        r = {"clave": f"liga-{liga.semana}", "animo": "guino", "frase": "Esta semana bajaste de liga… ¡pero la revancha empieza hoy! 💪"}
    elif hecho_hoy and p.racha_actual in (7, 14, 30, 50, 100, 150, 200, 365, 500, 1000):
        r = {"clave": f"meta-{p.racha_actual}", "animo": "celebra", "frase": f"¡{p.racha_actual} días de racha! 🔥 Eres imparable"}
    elif not hecho_hoy and (riesgo := RA.en_riesgo(p.usuario_id, hoy)):
        amigo, dias, _ = riesgo[0]
        r = {"clave": f"amigo-{hoy}", "animo": "preocupado", "frase": f"{amigo} ya practicó hoy. ¡No dejes que se apague su racha de {dias} días! 🤝"}
    elif not hecho_hoy and p.racha_actual > 0 and ahora.hour >= 18:
        r = {"clave": f"riesgo-{hoy}", "animo": "preocupado", "frase": f"¡Tu racha de {p.racha_actual} días se apaga a medianoche! 😰 Una lección y listo"}
    elif (pend := RepasoReto.query.filter(RepasoReto.usuario_id == p.usuario_id, RepasoReto.proxima <= hoy).count()) >= 5:
        r = {"clave": f"repaso-{hoy}", "animo": "pensando", "frase": f"Tienes {pend} preguntas para repasar. ¿Las vemos? 🧠", "url": "/pages/reto.html?repaso=1"}
    return jsonify(reaccion=r)


@bp.get("/api/repaso/resumen/")
@login_required
def repaso_resumen():
    """Para el perfil: cuántas preguntas falladas esperan repaso hoy, cuántas hay en total y en qué temas fallas más."""
    from collections import Counter

    from models import Challenge, Course, Level, RepasoReto, Section, Stage
    profile = get_profile(current_user)
    hoy = hoy_de(profile)
    filas = (db.session.query(RepasoReto, Section.titulo, Course.nombre)
             .join(Challenge, Challenge.id == RepasoReto.reto_id).join(Level, Level.id == Challenge.nivel_id)
             .join(Section, Section.id == Level.seccion_id).join(Stage, Stage.id == Section.etapa_id).join(Course, Course.id == Stage.curso_id)
             .filter(RepasoReto.usuario_id == current_user.id).all())
    temas = Counter()
    for r, seccion, curso in filas:
        temas[(curso, seccion)] += max(1, r.fallos)
    cajas = Counter(min(r.caja, 4) for r, _s, _c in filas)
    return jsonify(hoy=en.pendientes_repaso(current_user.id, hoy), total=len(filas),
                   cajas=[cajas.get(k, 0) for k in range(5)],
                   temas=[{"curso": c, "tema": s, "fallos": n} for (c, s), n in temas.most_common(6)])


@bp.post("/api/repaso/terminar/")
@login_required
def repaso_terminar():
    data = json_body()
    if isinstance(data, tuple):
        return data
    aciertos = max(0, min(parse_integer(data.get("aciertos"), 0), en.POR_SESION))
    fallos = max(0, min(parse_integer(data.get("fallos"), 0), 100))
    if not aciertos:
        return api_error("Responde al menos una pregunta del repaso.")
    profile = get_profile(current_user)
    xp = 5 + aciertos            # repasar da poco XP, pero cuenta para la racha, la liga y los eventos
    racha_antes, actividad_antes = profile.racha_actual, profile.ultima_actividad
    premios = award_xp(profile, xp, levels=0, perfect=fallos == 0)
    racha_hoy = profile.ultima_actividad != actividad_antes and profile.racha_actual >= 1
    db.session.commit()
    return jsonify(xp_ganado=xp, minerales_ganados={"diamante": 0}, estrellas=3 if fallos == 0 else 2 if fallos <= 2 else 1, nueva=False,
                   premios=[], racha_hoy=bool(racha_hoy), racha_antes=racha_antes, desafios_completados=premios,
                   pendientes=en.pendientes_repaso(current_user.id, hoy_de(profile)), **progress(current_user))


# ----------------------------------------------------------------------------------------------- ligas ----
def _termina(profile):
    ahora = ahora_de(profile)
    proximo = datetime.combine(en.lunes(ahora.date()) + timedelta(days=7), time(0, 0), tzinfo=ahora.tzinfo)
    return max(0, int((proximo - ahora).total_seconds()))


@bp.get("/api/liga/")
@login_required
def liga():
    from rutas.cosmeticos import foto_url
    profile = get_profile(current_user)
    semana = en.lunes(hoy_de(profile))
    division, ultima, premios = en.estado_liga(profile, semana)
    yo = LigaMiembro.query.filter_by(usuario_id=current_user.id, semana=semana).first()
    resultado = None
    if ultima and ultima.resultado and not ultima.visto:
        resultado = {"semana": ultima.semana.isoformat(), "puesto": ultima.puesto, "resultado": ultima.resultado, "xp": ultima.xp,
                     "antes": en.division_info(ultima.division), "ahora": en.division_info(en._division_siguiente(ultima)),
                     "premio": en.PREMIO_PUESTO.get(ultima.puesto, 0) if ultima.xp > 0 and LigaMiembro.query.filter_by(semana=ultima.semana, grupo=ultima.grupo).count() >= en.MIN_PREMIO else 0}
    miembros = []
    if yo:
        filas = (db.session.query(LigaMiembro, User, Profile).join(User, User.id == LigaMiembro.usuario_id)
                 .outerjoin(Profile, Profile.usuario_id == LigaMiembro.usuario_id)
                 .filter(LigaMiembro.semana == semana, LigaMiembro.grupo == yo.grupo)
                 .order_by(LigaMiembro.xp.desc(), LigaMiembro.id).all())
        from models import PerfilExtra
        companeros = {e.usuario_id: (e.datos or {}).get("companero") for e in PerfilExtra.query.filter(PerfilExtra.usuario_id.in_([u.id for _m, u, _p in filas])).all()}
        for k, (m, u, p) in enumerate(filas, 1):
            miembros.append({"puesto": k, "id": u.id, "nombre": u.nombre, "alias": p.alias if p else None, "xp": m.xp,
                             "foto": foto_url(u.id), "racha": p.racha_actual if p else 0, "yo": u.id == current_user.id,
                             "companero": companeros.get(u.id) or "codi"})
    n = len(miembros)
    db.session.commit()
    return jsonify(
        division=en.division_info(yo.division if yo else division), divisiones=[en.division_info(k) for k in range(len(en.DIVISIONES))],
        unido=bool(yo), semana=semana.isoformat(), termina_en=_termina(profile), miembros=miembros,
        suben=en.SUBEN if (yo and yo.division < len(en.DIVISIONES) - 1) else 0,
        bajan=en.BAJAN if (yo and yo.division > 0 and n >= en.MIN_BAJAR) else 0,
        premios_podio=en.PREMIO_PUESTO, minimo_premio=en.MIN_PREMIO, resultado=resultado, premios=premios,
    )


@bp.post("/api/liga/visto")
@login_required
def liga_visto():
    profile = get_profile(current_user)
    semana = en.lunes(hoy_de(profile))
    for m in LigaMiembro.query.filter(LigaMiembro.usuario_id == current_user.id, LigaMiembro.semana < semana, LigaMiembro.visto.is_(False)).all():
        m.visto = True
    db.session.commit()
    return jsonify(ok=True)


# --------------------------------------------------------------------------------- logros, eventos, año ----
@bp.get("/api/logros/")
@login_required
def logros():
    lista = en.lista_logros(current_user.id)
    en.LogroObtenido.query.filter_by(usuario_id=current_user.id, visto=False).update({"visto": True})
    db.session.commit()
    return jsonify(logros=lista, tienes=sum(1 for l in lista if l["tiene"]), total=len(lista))


@bp.get("/api/eventos/")
@login_required
def eventos():
    profile = get_profile(current_user)
    en.asegurar_cosmeticos_evento()
    db.session.commit()
    return jsonify(eventos=en.info_eventos(current_user.id, hoy_de(profile)))


def _resumen_disponible(hoy):
    """El resumen del año se destaca en diciembre y la primera quincena de enero (del año que termina)."""
    if hoy.month == 12:
        return hoy.year
    if hoy.month == 1 and hoy.day <= 15:
        return hoy.year - 1
    return None


@bp.get("/api/resumen-anual/")
@login_required
def resumen_anual():
    profile = get_profile(current_user)
    hoy = hoy_de(profile)
    anio = parse_integer(request.args.get("anio"), _resumen_disponible(hoy) or hoy.year)
    if anio < 2020 or anio > hoy.year:
        return api_error("Año no válido.")
    return jsonify(en.resumen_anual(current_user.id, anio))


@bp.get("/api/enganche/inicio/")
@login_required
def inicio():
    """Lo que muestra la pantalla de inicio: repaso de hoy, tu liga, eventos y el resumen del año."""
    profile = get_profile(current_user)
    hoy = hoy_de(profile)
    semana = en.lunes(hoy)
    yo = LigaMiembro.query.filter_by(usuario_id=current_user.id, semana=semana).first()
    liga_info = None
    if yo:
        puesto = LigaMiembro.query.filter(LigaMiembro.semana == semana, LigaMiembro.grupo == yo.grupo,
                                          (LigaMiembro.xp > yo.xp) | ((LigaMiembro.xp == yo.xp) & (LigaMiembro.id < yo.id))).count() + 1
        liga_info = {**en.division_info(yo.division), "puesto": puesto, "xp": yo.xp}
    else:
        division, _u, _premios = en.estado_liga(profile, semana)
        liga_info = {**en.division_info(division), "puesto": None, "xp": 0}
    pendiente_resultado = LigaMiembro.query.filter(LigaMiembro.usuario_id == current_user.id, LigaMiembro.semana < semana,
                                                   LigaMiembro.visto.is_(False)).first() is not None
    activos = [e for e in en.info_eventos(current_user.id, hoy) if e["activo"]]
    sin_ver = en.LogroObtenido.query.filter_by(usuario_id=current_user.id, visto=False).count()
    db.session.commit()
    return jsonify(repaso=en.pendientes_repaso(current_user.id, hoy), liga=liga_info, liga_resultado=pendiente_resultado,
                   eventos=activos, resumen_anual=_resumen_disponible(hoy), logros_nuevos=sin_ver)


# --------------------------------------------------------------------------------------- notificaciones ----
@bp.get("/api/push/clave")
@login_required
def push_clave():
    from flask import current_app
    from servicios.push import claves
    return jsonify(clave=claves(current_app)[1])


@bp.post("/api/push/suscribir")
@login_required
def push_suscribir():
    from models import SuscripcionPush
    from servicios.push import huella
    data = json_body()
    if isinstance(data, tuple):
        return data
    sub = data.get("suscripcion") if isinstance(data.get("suscripcion"), dict) else {}
    endpoint, keys = str(sub.get("endpoint") or ""), sub.get("keys") if isinstance(sub.get("keys"), dict) else {}
    if not endpoint.startswith("https://") or len(endpoint) > 1000 or not keys.get("p256dh") or not keys.get("auth"):
        return api_error("Suscripción no válida.")
    h = huella(endpoint)
    s = SuscripcionPush.query.filter_by(huella=h).first()
    if not s:
        if SuscripcionPush.query.filter_by(usuario_id=current_user.id).count() >= 10:
            return api_error("Tienes demasiados dispositivos con notificaciones.")
        s = SuscripcionPush(huella=h, endpoint=endpoint, usuario_id=current_user.id, p256dh="", auth="")
        db.session.add(s)
    s.usuario_id, s.p256dh, s.auth = current_user.id, str(keys["p256dh"])[:200], str(keys["auth"])[:80]
    db.session.commit()
    return jsonify(ok=True)


@bp.post("/api/push/quitar")
@login_required
def push_quitar():
    from models import SuscripcionPush
    from servicios.push import huella
    data = json_body()
    if isinstance(data, tuple):
        return data
    endpoint = str(data.get("endpoint") or "")
    q = SuscripcionPush.query.filter_by(usuario_id=current_user.id)
    (q.filter_by(huella=huella(endpoint)) if endpoint else q).delete()
    db.session.commit()
    return jsonify(ok=True)


@bp.post("/api/push/probar")
@login_required
def push_probar():
    from flask import current_app
    from servicios.push import enviar
    from utilidades import too_many
    if too_many(f"push-probar:{current_user.id}", 5, 600):
        return api_error("Espera un poco antes de probar otra vez.", 429)
    n = enviar(current_app, current_user.id, "👋 ¡Hola desde CódigoCamp!", "Así te avisaremos cuando tu racha esté en peligro.", "/pages/inicio.html", "prueba")
    return jsonify(ok=bool(n), enviados=n)


# ------------------------------------------------------------------- ajustes de notificaciones (Duolingo) ----
@bp.get("/api/notificaciones/ajustes")
@login_required
def notif_ajustes():
    from servicios.notificaciones import ajustes_de, publico
    a = ajustes_de(current_user.id)
    db.session.commit()
    return jsonify(ajustes=publico(a, get_profile(current_user)))


@bp.post("/api/notificaciones/ajustes")
@login_required
def notif_guardar():
    from servicios.notificaciones import ajustes_de, guardar, publico
    data = json_body()
    if isinstance(data, tuple):
        return data
    try:
        a = guardar(ajustes_de(current_user.id), data)
    except (TypeError, ValueError):
        return api_error("Hora no válida.")
    db.session.commit()
    return jsonify(ajustes=publico(a, get_profile(current_user)))


@bp.get("/api/notificaciones/app/")
def notif_app():
    """La app de Android pregunta qué notificaciones mostrar ahora (con la sesión de la app: ?t=… como el widget).
    Responde los avisos y en cuántos segundos volver a preguntar."""
    from flask import request as rq
    from rutas.cosmeticos import _usuario_de_enlace
    from servicios.notificaciones import pendientes, proxima_revision
    from utilidades import too_many
    token = rq.args.get("t") or rq.headers.get("X-Widget-Token", "")
    if token:
        if too_many(f"notif-app:{rq.remote_addr}", 120, 600):
            return api_error("Demasiadas consultas.", 429)
        usuario = _usuario_de_enlace(token)
    else:
        usuario = current_user if current_user.is_authenticated else None
    if not usuario:
        return api_error("Tu sesión de CódigoCamp se cerró.", 401)
    p = get_profile(usuario)
    ahora = ahora_de(p)
    avisos = pendientes(p, ahora, canal="app", marcar=rq.args.get("probar") != "1")
    proxima = proxima_revision(p, ahora)
    db.session.commit()
    r = jsonify(avisos=[{k: x[k] for k in ("tipo", "titulo", "cuerpo", "url", "canal", "accion", "caduca") if k in x} for x in avisos], proxima=proxima,
                racha=p.racha_actual, practicado_hoy=p.ultima_actividad == ahora.date())
    r.headers["Cache-Control"] = "no-store"
    return r


# ------------------------------------------------------------------------ recuperar la racha con diamantes ----
@bp.get("/api/racha/recuperar")
@login_required
def racha_estado():
    from servicios.racha import estado, salvadas_recientes
    p = get_profile(current_user)
    hoy = hoy_de(p)
    e = estado(p, hoy)
    db.session.commit()
    if not e:
        # 🧊 ¿Un salvarrachas protegió la racha hace poco? La página lo avisa una vez por día salvado.
        salvadas = salvadas_recientes(p.usuario_id, hoy) if p.racha_actual and p.ultima_actividad and (hoy - p.ultima_actividad).days <= 1 else []
        return jsonify(puede=False, salvadas=[d.isoformat() for d in salvadas], racha=p.racha_actual, salvarrachas=p.salvarrachas,
                       practicado_hoy=p.ultima_actividad == hoy)
    return jsonify(puede=True, modo=e["modo"], racha=e["racha"], costo=e["costo"], diamantes=p.diamante,
                   dias=len(e["faltan"]), vence=e["vence"].isoformat())


@bp.post("/api/racha/recuperar")
@login_required
def racha_recuperar():
    from servicios.racha import recuperar
    p = get_profile(current_user)
    ok, mensaje, racha = recuperar(p, hoy_de(p))
    if not ok:
        db.session.rollback()
        return api_error(mensaje, 400)
    db.session.commit()
    return jsonify(ok=True, mensaje=mensaje, racha=racha, diamantes=p.diamante)

