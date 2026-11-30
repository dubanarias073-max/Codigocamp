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
        for k, (m, u, p) in enumerate(filas, 1):
            miembros.append({"puesto": k, "id": u.id, "nombre": u.nombre, "alias": p.alias if p else None, "xp": m.xp,
                             "foto": foto_url(u.id), "racha": p.racha_actual if p else 0, "yo": u.id == current_user.id})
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
