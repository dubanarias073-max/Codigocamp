"""Lógica del perfil: vidas, racha, XP, premios y desafíos. Aquí se decide cuánto progreso gana el usuario."""
import re
import secrets
import unicodedata
from datetime import timedelta, timezone

from sqlalchemy import func

from models import CompletedLevel, Course, DailyActivity, DailyChallenge, LessonDone, MonthChallenge, Profile, db, utcnow
from constantes import DAILY_CHALLENGES, ENCARGOS, ENCARGOS_POR_DIA, MAX_VIDAS, MAX_VIDAS_REGEN, MESES, META_MES, MINUTOS_VIDA, PREMIO_MES, PUNTOS_POR_DESAFIO


def ensure_identity(profile, name):
    chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    profile.codigo = "".join(secrets.choice(chars) for _ in range(6))
    base = unicodedata.normalize("NFKD", name.lower()).encode("ascii", "ignore").decode()
    base = re.sub(r"[^a-z0-9]", "", base)[:12] or "usuario"
    profile.alias = f"{base}{secrets.randbelow(9000) + 1000}"


def get_profile(user):
    profile = user.profile
    if profile is None:
        profile = Profile(user=user)
        ensure_identity(profile, user.nombre)
        db.session.add(profile)
        db.session.flush()
    if not profile.alias or not profile.codigo:
        ensure_identity(profile, user.nombre)
    refresh_lives(profile)
    _salvarrachas_al_dia(profile)
    return profile


def _salvarrachas_al_dia(profile):
    """Si ya terminó un día sin práctica y hay salvarrachas, se gasta en ese momento (no cuando la persona vuelve)."""
    u = profile.ultima_actividad
    if not u or not profile.salvarrachas or not profile.racha_actual:
        return
    try:
        from servicios.racha import aplicar_salvarrachas
        from servicios.zona import hoy_de
        aplicar_salvarrachas(profile, hoy_de(profile))
    except Exception:  # noqa: BLE001
        pass


def serialize_user(user, profile):
    return {
        "id": user.id, "nombre": user.nombre, "email": user.email,
        "onboarding": profile.onboarding_completo, "tema": profile.tema, "idioma": profile.idioma or "es", "buscable_correo": profile.buscable_correo is not False,
        "alias": profile.alias, "codigo": profile.codigo, "avatar": "",
        "desde": user.creado_en.date().isoformat(),
        **_extras(user.id),
        **_marca_admin(user),
    }


def _marca_admin(user):
    # Solo la cuenta del administrador recibe «admin»: al resto no se le dice ni que existe un panel.
    from servicios.admin import es_admin
    return {"admin": True} if es_admin(user) else {}


def _extras(usuario_id):
    from rutas.cosmeticos import equipados_de, foto_url
    from servicios.terminos import acepto_actual
    from servicios.premium import estado
    cosmeticos = equipados_de(usuario_id)
    try:   # tu propio fondo de pantalla (Premium) va por delante del fondo de la Tienda
        from rutas.premium import fondo_para_cosmeticos
        propio = fondo_para_cosmeticos(usuario_id)
        if propio:
            cosmeticos = {**cosmeticos, "fondo": propio}
    except Exception:   # noqa: BLE001 — el fondo nunca debe romper el inicio de sesión
        pass
    return {"foto": foto_url(usuario_id), "cosmeticos": cosmeticos, "terminos": acepto_actual(usuario_id), "premium": estado(usuario_id)}


def _user(user):
    profile = get_profile(user)
    data = serialize_user(user, profile)
    db.session.commit()
    return data


def _infinitas(profile):
    from servicios.premium import vidas_infinitas
    return vidas_infinitas(profile.usuario_id)


def progress(user):
    profile = get_profile(user)
    lessons = db.session.query(Course.slug, func.count(LessonDone.id)).join(
        LessonDone, LessonDone.curso_id == Course.id,
    ).filter(LessonDone.usuario_id == user.id).group_by(Course.slug).all()
    completed_count = CompletedLevel.query.filter_by(usuario_id=user.id).count()
    db.session.commit()
    return {
        "perfil": {
            "xp": profile.xp, "xp_total": profile.xp_total, "nivel": profile.nivel,
            "xp_nivel": profile.xp_total % 100,
            "diamante": profile.diamante, "vidas": profile.vidas,
            "segundos_vida": seconds_to_next_life(profile), "salvarrachas": profile.salvarrachas,
            "dias_para_salvarrachas": 10 - (profile.racha_actual % 10),
            "racha_actual": profile.racha_actual, "racha_maxima": profile.racha_maxima,
            "vidas_infinitas": _infinitas(profile),
            "practicado_hoy": _practicado_hoy(profile),
            "meta_minutos": profile.meta_minutos,
        },
        "curso_actual": {"slug": profile.curso_actual.slug, "nombre": profile.curso_actual.nombre} if profile.curso_actual else None,
        "lecciones_hechas": {slug: count for slug, count in lessons},
        "niveles_hechos": completed_count,
        "evento": _evento(profile),
        "regalos": _regalos(user.id),
        "companero": _companero(user.id),
    }


def _companero(usuario_id):
    from servicios.album import leer
    from rutas.juegos import CORREDORES
    c = (leer(usuario_id, "perfil", {}) or {}).get("companero")
    return c if c in CORREDORES else "codi"


def _regalos(usuario_id):
    from models import Regalo
    return Regalo.query.filter_by(para_id=usuario_id, abierto=False).count()


def _evento(profile):
    from servicios.eventos_juego import evento_de
    return evento_de(profile)


def _practicado_hoy(profile):
    from servicios.zona import hoy_de
    return profile.ultima_actividad == hoy_de(profile)


def refresh_lives(profile):
    if profile.vidas >= MAX_VIDAS_REGEN:
        return profile.vidas
    last = profile.vidas_actualizadas
    if last.tzinfo is None:
        last = last.replace(tzinfo=timezone.utc)
    elapsed = int((utcnow() - last).total_seconds() // (MINUTOS_VIDA * 60))
    if elapsed > 0:
        profile.vidas = min(MAX_VIDAS_REGEN, profile.vidas + elapsed)
        profile.vidas_actualizadas = utcnow() if profile.vidas >= MAX_VIDAS_REGEN else last + timedelta(minutes=MINUTOS_VIDA * elapsed)
    return profile.vidas


def seconds_to_next_life(profile):
    if profile.vidas >= MAX_VIDAS_REGEN:
        return 0
    last = profile.vidas_actualizadas
    if last.tzinfo is None:
        last = last.replace(tzinfo=timezone.utc)
    remaining = MINUTOS_VIDA * 60 - (utcnow() - last).total_seconds()
    return max(0, int(remaining))


def lose_life(profile):
    from servicios.premium import vidas_infinitas
    if vidas_infinitas(profile.usuario_id):
        return    # Premium: vidas infinitas
    if profile.vidas >= MAX_VIDAS_REGEN:
        profile.vidas_actualizadas = utcnow()
    profile.vidas = max(0, profile.vidas - 1)


def dar_salvarrachas(profile, cantidad, tope=None):
    """Suma salvarrachas sin pasar del tope (y sin quitar los que ya tenga por encima de él)."""
    from constantes import MAX_SALVARRACHAS_PREMIO
    tope = MAX_SALVARRACHAS_PREMIO if tope is None else tope
    profile.salvarrachas = max(profile.salvarrachas, min(tope, profile.salvarrachas + int(cantidad)))


def update_streak(profile):
    """Actualiza la racha del día y devuelve los premios de racha que se acaban de ganar."""
    from servicios.zona import hoy_de
    today = hoy_de(profile)   # el día donde está la persona (su dispositivo), no el del servidor
    if profile.ultima_actividad == today:
        return []
    from servicios.racha import aplicar_salvarrachas
    aplicar_salvarrachas(profile, today)   # los días sin práctica que ya pasaron gastan salvarrachas (si hay)
    days = (today - profile.ultima_actividad).days if profile.ultima_actividad else None
    if days == 1:
        profile.racha_actual += 1
    else:
        if profile.ultima_actividad and profile.racha_actual >= 2:   # se perdió: se guarda por si la quiere recuperar
            from servicios.racha import guardar_perdida
            guardar_perdida(profile, today)
        profile.racha_actual = 1
    profile.racha_maxima = max(profile.racha_maxima, profile.racha_actual)
    profile.ultima_actividad = today
    db.session.flush()
    try:   # rachas con amigos: suben si el amigo ya practicó hoy (y si no, le llega un aviso)
        from servicios.racha_amigos import al_practicar
        al_practicar(profile, today)
    except Exception:  # noqa: BLE001
        pass
    return premios_de_racha(profile, today)


def _uso_salvarrachas(usuario_id, desde, hasta):
    return DailyActivity.query.filter(DailyActivity.usuario_id == usuario_id, DailyActivity.fecha >= desde,
                                      DailyActivity.fecha <= hasta, DailyActivity.salvada.is_(True)).count() > 0


def premios_de_racha(profile, today):
    """Premios por mantener la racha:
    · cada 10 días seguidos, +1 salvarrachas (puede pasar de 2);
    · semana perfecta: practicaste de lunes a domingo sin usar salvarrachas;
    · mes perfecto: todos los días del mes sin perder la racha ni usar salvarrachas."""
    import calendar as _cal
    from constantes import PREMIO_MES_PERFECTO, PREMIO_SEMANA_PERFECTA, SALVARRACHAS_CADA
    from models import StreakReward
    racha = profile.racha_actual
    ganados = []

    def entregar(clave, premio, titulo, encabezado, cofre):
        if StreakReward.query.filter_by(usuario_id=profile.usuario_id, clave=clave).first():
            return
        db.session.add(StreakReward(usuario_id=profile.usuario_id, clave=clave))
        apply_reward(profile, {k: v for k, v in premio.items() if k in ("xp", "diamante", "vidas")})
        if premio.get("salvarrachas"):
            dar_salvarrachas(profile, premio["salvarrachas"])
        ganados.append({"clave": clave, "titulo": titulo, "encabezado": encabezado, "premio": reward_text(premio),
                        "datos": dict(premio), "cofre": cofre})

    if racha and racha % SALVARRACHAS_CADA == 0:
        inicio = today - timedelta(days=racha - 1)
        entregar(f"racha{racha}-{inicio.isoformat()}", {"salvarrachas": 1}, f"¡{racha} días seguidos! Te ganaste un salvarrachas",
                 f"🔥 {racha} días de racha", "plata")
    if today.weekday() == 6 and racha >= 7 and not _uso_salvarrachas(profile.usuario_id, today - timedelta(days=6), today):
        anio, semana, _ = today.isocalendar()
        entregar(f"semana-{anio}-{semana:02d}", PREMIO_SEMANA_PERFECTA, "Practicaste todos los días de la semana sin usar salvarrachas",
                 "⭐ ¡Semana perfecta!", "oro")
    ultimo = _cal.monthrange(today.year, today.month)[1]
    primero = today.replace(day=1)
    if today.day == ultimo and racha >= ultimo and not _uso_salvarrachas(profile.usuario_id, primero, today):
        entregar(f"mes-{today:%Y-%m}", PREMIO_MES_PERFECTO,
                 f"Todo {MESES[today.month - 1]} sin perder la racha ni usar salvarrachas", "👑 ¡Mes perfecto!", "legendario")
    return ganados


def reward_text(reward):
    labels = {"diamante": ("diamante", "diamantes"), "xp": ("XP", "XP"), "vidas": ("vida", "vidas"), "salvarrachas": ("salvarrachas", "salvarrachas")}
    return " y ".join(f"+{amount} {labels[key][0 if amount == 1 else 1]}" for key, amount in reward.items())


def apply_reward(profile, reward):
    from servicios.eventos_juego import multiplicador
    for key in ("xp", "diamante"):
        amount = reward.get(key, 0) * (multiplicador(profile, "diamantes") if key == "diamante" and reward.get(key) else 1)   # ⚡ eventos
        if key == "diamante" and amount:
            from servicios.album import con_bono
            amount = con_bono(profile, "diamantes", amount)   # 🃏 cartas del mazo
        setattr(profile, key, getattr(profile, key) + amount)
        if key == "xp":
            profile.xp_total += amount
    profile.vidas = min(MAX_VIDAS, profile.vidas + reward.get("vidas", 0))


def encargos_del_dia(usuario_id, fecha):
    """Los 5 encargos de hoy para esta persona: cambian cada día (y no son los mismos para todos), siempre con uno de XP,
    uno de retos y el resto variados (Aprende, Chats, IA, Trabajo, combos)."""
    import random
    r = random.Random(f"cc-encargos-{usuario_id}-{fecha.isoformat()}")
    lista = ENCARGOS
    try:   # sin amigos, no salen encargos de Chats (se pueden superar todos estudiando solo)
        from models import Friendship
        tiene = Friendship.query.filter(Friendship.estado == "aceptada", (Friendship.de_usuario_id == usuario_id) | (Friendship.a_usuario_id == usuario_id)).first()
    except Exception:  # noqa: BLE001
        tiene = True
    if not tiene:
        lista = [e for e in ENCARGOS if e["campo"] != "mensajes"]
    por_campo = {}
    for e in lista:
        por_campo.setdefault(e["campo"], []).append(e)
    elegidos = [r.choice(por_campo["xp"]), r.choice(por_campo["niveles"] + por_campo["perfectos"])]
    resto = [e for e in lista if e not in elegidos]
    r.shuffle(resto)
    campos = {e["campo"] for e in elegidos}
    for e in resto:                       # primero de campos que aún no salieron, para que sean variados
        if len(elegidos) >= ENCARGOS_POR_DIA:
            break
        if e["campo"] not in campos:
            elegidos.append(e); campos.add(e["campo"])
    for e in resto:
        if len(elegidos) >= ENCARGOS_POR_DIA:
            break
        if e not in elegidos:
            elegidos.append(e)
    return sorted(elegidos, key=lambda e: (e["premio"].get("diamante", 0), e["clave"]))


def progreso_encargo(encargo, activity):
    """Progreso (0..meta) de un encargo; los combinados («y») cuentan solo cuando se cumplen las dos partes."""
    if not activity:
        return 0
    actual = min(encargo["meta"], getattr(activity, encargo["campo"], 0) or 0)
    extra = encargo.get("y")
    if extra and (getattr(activity, extra["campo"], 0) or 0) < extra["meta"]:
        return min(actual, encargo["meta"] - 1)
    return actual


def review_challenges(profile, activity):
    new_rewards = []
    for challenge in encargos_del_dia(profile.usuario_id, activity.fecha):
        if progreso_encargo(challenge, activity) < challenge["meta"]:
            continue
        record = DailyChallenge.query.filter_by(
            usuario_id=profile.usuario_id, clave=challenge["clave"], fecha=activity.fecha,
        ).first()
        if record:
            continue
        db.session.add(DailyChallenge(
            usuario_id=profile.usuario_id, clave=challenge["clave"], fecha=activity.fecha,
        ))
        apply_reward(profile, challenge["premio"])
        if challenge["premio"].get("salvarrachas"):
            dar_salvarrachas(profile, challenge["premio"]["salvarrachas"])
        new_rewards.append({"clave": challenge["clave"], "titulo": challenge["titulo"], "premio": reward_text(challenge["premio"]),
                            "datos": dict(challenge["premio"]), "cofre": cofre_de(challenge["premio"])})
        month = activity.fecha.replace(day=1)
        points = MonthChallenge.query.filter_by(usuario_id=profile.usuario_id, mes=month).first()
        if not points:
            points = MonthChallenge(usuario_id=profile.usuario_id, mes=month)
            db.session.add(points)
            db.session.flush()
        points.puntos += PUNTOS_POR_DESAFIO
        if points.puntos >= META_MES and not points.premio_dado:
            month_reward = dict(PREMIO_MES)
            points.premio_dado = True
            apply_reward(profile, month_reward)
            new_rewards.append({"clave": "mes", "titulo": f"Desafío de {MESES[activity.fecha.month - 1]}", "premio": reward_text(month_reward),
                                "datos": dict(month_reward), "cofre": "oro"})
    db.session.flush()   # cada acción puede completar experiencias del mes (y ganar su medalla)
    from servicios.medallas import revisar_mes
    new_rewards += revisar_mes(profile, activity.fecha)
    return new_rewards


def cofre_de(premio):
    """El cofre que se ve según lo que trae: madera, plata, oro o diamante."""
    valor = premio.get("diamante", 0) + premio.get("xp", 0) // 2 + premio.get("vidas", 0) * 8 + premio.get("salvarrachas", 0) * 40
    return "diamante" if valor >= 80 else "oro" if valor >= 40 else "plata" if valor >= 20 else "madera"


def award_xp(profile, amount, levels=0, perfect=False):
    from servicios.zona import ahora_de
    antes = profile.ultima_actividad
    ahora = ahora_de(profile)
    dias_fuera = (ahora.date() - antes).days if antes else None
    logros_racha = update_streak(profile)
    from servicios.eventos_juego import multiplicador
    amount *= multiplicador(profile, "xp")   # ⚡ XP doble en eventos
    from servicios.album import con_bono
    amount = con_bono(profile, "xp", amount)   # 🃏 cartas del mazo
    profile.xp += amount
    profile.xp_total += amount
    from servicios.zona import hoy_de
    today = hoy_de(profile)
    activity = actividad_de_hoy(profile)
    activity.xp += amount
    activity.niveles += levels
    activity.perfectos += int(perfect)
    db.session.flush()
    nuevos = logros_racha + review_challenges(profile, activity)
    try:   # liga, eventos y logros: nunca deben impedir guardar el progreso
        from servicios.enganche import al_ganar_xp
        with db.session.begin_nested():
            nuevos += al_ganar_xp(profile, amount, ahora, dias_fuera)
    except Exception:  # noqa: BLE001
        import logging
        logging.getLogger(__name__).exception("enganche falló")
    try:   # 🥚→🏆 Codi evoluciona con tu nivel: cartas de sus formas y el logro secreto de la forma dorada
        from servicios.album import sincronizar_etapa
        with db.session.begin_nested():
            nuevos += sincronizar_etapa(profile)
    except Exception:  # noqa: BLE001
        import logging
        logging.getLogger(__name__).exception("etapa de Codi falló")
    return nuevos


def actividad_de_hoy(profile):
    from servicios.zona import hoy_de
    today = hoy_de(profile)
    activity = DailyActivity.query.filter_by(usuario_id=profile.usuario_id, fecha=today).first()
    if not activity:
        activity = DailyActivity(usuario_id=profile.usuario_id, fecha=today, xp=0, niveles=0, perfectos=0, lecciones=0, mensajes=0, ia=0, ejecuciones=0)
        db.session.add(activity)
        db.session.flush()
    return activity


def contar_actividad(profile, campo, cantidad=1):
    """Suma una acción del día (lecciones, mensajes, ia, ejecuciones) y revisa los encargos. Devuelve los premios nuevos."""
    activity = actividad_de_hoy(profile)
    setattr(activity, campo, (getattr(activity, campo) or 0) + cantidad)
    db.session.flush()
    return review_challenges(profile, activity)
