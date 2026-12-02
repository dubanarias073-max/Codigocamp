"""Notificaciones como las de Duolingo: qué aviso le toca a cada persona y cuándo.

Lo mismo sirve para los dos caminos:
  · App de Android: la app pregunta a /api/notificaciones/app/ (con la sesión de la app) y las muestra ella misma.
    La respuesta dice cuándo volver a preguntar, así llega justo a las 3, 2 y 1 hora de perder la racha.
  · Navegador (Web Push): servicios/push.py revisa cada 10 minutos y las manda.
Los correos siguen en servicios/correo.py (aviso de la tarde y «últimas horas»).

Avisos (cada uno una vez al día y por canal):
  🔔 recordatorio  a la hora elegida (o la de siempre) si hoy no has practicado
  🧊 salvarrachas  en la mañana, si ayer no practicaste y un salvarrachas protegió tu racha
  🔥 racha-3h / racha-2h / racha-1h  las últimas 3 horas antes de perder la racha (solo el más urgente)
  🎯 encargos      a las 20 h si ya practicaste pero te faltan encargos del día
  🧠 repaso        preguntas falladas esperando (si no tienes racha que salvar)
  🏆 liga          el domingo por la tarde: la liga termina hoy
  🏅 medalla       los últimos 3 días del mes si te falta poco para la medalla
De noche (22 h a 8 h) no se manda nada, salvo las últimas horas de la racha.
"""
import calendar
from datetime import datetime, timedelta

HORA_DEFECTO = 19
NOCHE_DESDE, NOCHE_HASTA = 22, 8
ULTIMAS = (("racha-1h", 1), ("racha-2h", 2), ("racha-3h", 3))   # de la más urgente a la menos
TIPOS = ("recordatorio", "ultimas_horas", "encargos", "repaso", "liga", "medalla", "premium")


def ajustes_de(usuario_id):
    from models import AjustesAvisos, db
    a = db.session.get(AjustesAvisos, usuario_id)
    if a is None:
        a = AjustesAvisos(usuario_id=usuario_id, recordatorio=True, ultimas_horas=True, encargos=True, repaso=True,
                          liga=True, medalla=True, premium=True)
        db.session.add(a)
        db.session.flush()
    return a


def publico(a, perfil=None):
    habitual = perfil.hora_habitual if perfil is not None and perfil.hora_habitual is not None else HORA_DEFECTO
    return {**{k: bool(getattr(a, k)) for k in TIPOS}, "hora": a.hora, "hora_habitual": min(21, max(9, habitual))}


def guardar(a, data):
    for k in TIPOS:
        if k in data:
            setattr(a, k, bool(data[k]))
    if "hora" in data:
        h = data["hora"]
        a.hora = None if h in (None, "", "auto") else max(8, min(21, int(h)))
    return a


def hora_recordatorio(a, perfil):
    if a.hora is not None:
        return a.hora
    habitual = perfil.hora_habitual if perfil.hora_habitual is not None else HORA_DEFECTO
    return min(21, max(9, habitual))


def _ya(usuario_id, tipo, dia, marcar=True):
    from models import AvisoEnviado, db
    if AvisoEnviado.query.filter_by(usuario_id=usuario_id, tipo=tipo, fecha=dia).first():
        return True
    if marcar:
        db.session.add(AvisoEnviado(usuario_id=usuario_id, tipo=tipo, fecha=dia))
        db.session.flush()
    return False


def _plural(n, palabra):
    return f"{n} {palabra}{'s' if n != 1 else ''}"


def _candidatos(perfil, a, ahora):
    """Avisos que le tocan AHORA (sin mirar si ya se mandaron). Lista de dicts en orden de prioridad."""
    from models import DailyChallenge, LigaMiembro
    uid = perfil.usuario_id
    hoy, h = ahora.date(), ahora.hour
    medianoche = datetime(hoy.year, hoy.month, hoy.day, tzinfo=ahora.tzinfo) + timedelta(days=1)
    quedan = (medianoche - ahora).total_seconds() / 3600
    practico = perfil.ultima_actividad == hoy
    racha_viva = perfil.racha_actual > 0 and perfil.ultima_actividad is not None and (hoy - perfil.ultima_actividad).days <= 1
    racha = perfil.racha_actual if racha_viva else 0
    salida = []

    # 🔥 Últimas horas para salvar la racha (aunque sea de noche: es justo cuando importa)
    if a.ultimas_horas and racha and not practico and quedan <= 3:
        for tipo, horas in ULTIMAS:
            if quedan <= horas:
                if horas == 1:
                    titulo, cuerpo = f"🚨 ¡Última hora! Tu racha de {_plural(racha, 'día')} se apaga", "Queda menos de 1 hora. Una lección de 2 minutos y la salvas."
                elif horas == 2:
                    titulo, cuerpo = f"⏰ Quedan 2 horas para tu racha de {_plural(racha, 'día')}", "Codi está preocupado 😟 Un reto rápido y listo."
                else:
                    titulo, cuerpo = f"⏳ Te quedan 3 horas para salvar tu racha de {_plural(racha, 'día')}", "Hoy todavía no practicas. ¡No dejes que se apague! 🔥"
                if perfil.salvarrachas and horas == 1:
                    cuerpo += f" (Tienes {_plural(perfil.salvarrachas, 'salvarrachas')}, pero mejor no gastarlo.)"
                salida.append({"tipo": tipo, "titulo": titulo, "cuerpo": cuerpo, "url": "/pages/inicio.html", "canal": "racha",
                               "grupo": "ultimas"})
                break

    de_dia = NOCHE_HASTA <= h < NOCHE_DESDE
    if not de_dia:
        return salida

    # 👫 Rachas con amigos: tu amigo ya practicó hoy y la racha de los dos se apaga si tú no lo haces (desde las 17 h)
    if a.recordatorio and not practico and h >= 17:
        from servicios.racha_amigos import en_riesgo
        riesgo = en_riesgo(uid, hoy)
        if riesgo:
            nombre, n, rid = max(riesgo, key=lambda x: x[1])
            otros = len(riesgo) - 1
            salida.append({"tipo": "racha-amigo", "titulo": f"👫 {nombre} ya practicó: ¡te toca!",
                           "cuerpo": f"Su racha juntos de {_plural(n, 'día')} se apaga a medianoche si no haces una lección"
                                     + (f" (y {otros} racha{'s' if otros > 1 else ''} más con amigos)." if otros else "."),
                           "url": "/pages/perfil.html#rachas-amigos", "canal": "racha"})

    # 🧊 Ayer no practicaste, pero un salvarrachas protegió tu racha (se gastó solo al terminar el día)
    if a.recordatorio and racha and not practico and perfil.ultima_actividad == hoy - timedelta(days=1):
        from models import DailyActivity
        ayer = DailyActivity.query.filter_by(usuario_id=uid, fecha=hoy - timedelta(days=1)).first()
        if ayer is not None and ayer.salvada:
            quedan_s = perfil.salvarrachas or 0
            salida.append({"tipo": "salvarrachas", "titulo": f"🧊 Un salvarrachas protegió tu racha de {_plural(racha, 'día')}",
                           "cuerpo": (f"Ayer no practicaste y se usó uno. Te {'queda' if quedan_s == 1 else 'quedan'} {quedan_s}. " if quedan_s else
                                      "Ayer no practicaste y se usó el último que tenías. ") + "¡Practica hoy para seguir! 🔥",
                           "url": "/pages/perfil.html#calendario", "canal": "racha"})

    # 🔔 Recordatorio del día, a su hora
    if a.recordatorio and not practico and h >= hora_recordatorio(a, perfil):
        if racha and a.ultimas_horas and quedan <= 3:
            pass   # ya le llega el aviso de las últimas horas (no dos a la vez)
        elif racha:
            salida.append({"tipo": "racha", "titulo": f"🔥 ¡Tu racha de {_plural(racha, 'día')} está en peligro!",
                           "cuerpo": "Una lección rápida y la salvas. Codi te espera 💙", "url": "/pages/inicio.html", "canal": "racha"})
        else:
            salida.append({"tipo": "recordatorio", "titulo": "👋 ¡Es hora de practicar!",
                           "cuerpo": f"{perfil.meta_minutos} minutos hoy y empiezas una racha nueva. 🔥", "url": "/pages/inicio.html", "canal": "recordatorio"})

    # 💔 Perdiste la racha: todavía la puedes recuperar con diamantes (un aviso al día, en la mañana)
    if a.recordatorio and h >= 9 and not racha:
        try:
            from servicios.racha import estado as estado_racha
            e = estado_racha(perfil, hoy)
        except Exception:  # noqa: BLE001
            e = None
        if e:
            quedan_d = (e["vence"] - hoy).days
            salida.append({"tipo": "racha-perdida", "titulo": f"💔 Perdiste tu racha de {_plural(e['racha'], 'día')}",
                           "cuerpo": f"Todavía la puedes recuperar con {e['costo']} 💎 ({'solo hoy' if quedan_d <= 1 else f'quedan {quedan_d} días'}).",
                           "url": "/pages/inicio.html?recuperar=1", "canal": "racha"})

    # 🧠 Repaso (si no hay racha que salvar)
    if a.repaso and not practico and not racha and h >= hora_recordatorio(a, perfil):
        from servicios.enganche import pendientes_repaso
        pend = pendientes_repaso(uid, hoy)
        if pend >= 3:
            salida.append({"tipo": "repaso", "titulo": "🧠 Hora de repasar", "cuerpo": f"Tienes {pend} preguntas que fallaste esperando. ¡Que no se te olviden!",
                           "url": "/pages/reto.html?repaso=1", "canal": "general"})

    # 🎯 Encargos del día sin terminar (ya practicó, pero le faltan)
    if a.encargos and practico and 20 <= h < NOCHE_DESDE:
        from servicios.perfil import encargos_del_dia
        hechos = DailyChallenge.query.filter_by(usuario_id=uid, fecha=hoy).count()
        total = len(encargos_del_dia(uid, hoy))
        if total and hechos < total:
            falta = total - hechos
            salida.append({"tipo": "encargos", "titulo": f"🎯 Te {'falta' if falta == 1 else 'faltan'} {_plural(falta, 'encargo')} de hoy",
                           "cuerpo": "Termínalos antes de medianoche y llena la barra del mes 🎁", "url": "/pages/recompensas.html", "canal": "general"})

    # 🏆 La liga termina hoy (domingo)
    if a.liga and hoy.weekday() == 6 and 17 <= h < 21:
        from servicios.enganche import lunes
        yo = LigaMiembro.query.filter_by(usuario_id=uid, semana=lunes(hoy)).first()
        if yo:
            puesto = LigaMiembro.query.filter(LigaMiembro.semana == yo.semana, LigaMiembro.grupo == yo.grupo, LigaMiembro.xp > yo.xp).count() + 1
            salida.append({"tipo": "liga", "titulo": "🏆 La liga termina hoy", "cuerpo": f"Vas #{puesto} con {yo.xp} XP. ¡Unas lecciones más y subes!",
                           "url": "/pages/liga.html", "canal": "general"})

    # 🏅 Últimos 3 días para la medalla del mes
    dias_mes = calendar.monthrange(hoy.year, hoy.month)[1]
    if a.medalla and dias_mes - hoy.day < 3 and 12 <= h < 21:
        try:
            from servicios.medallas import estado_del_mes
            e = estado_del_mes(uid, hoy)
            exps = e.get("experiencias") or []
            hechas = sum(1 for x in exps if x["completada"])
            if exps and not e["ganada"] and hechas >= 1:
                quedan_d = dias_mes - hoy.day + 1
                salida.append({"tipo": "medalla", "titulo": f"🏅 {'Último día' if quedan_d == 1 else f'Quedan {quedan_d} días'} para la medalla de {e['mes']}",
                               "cuerpo": f"Llevas {hechas}/{len(exps)} experiencias de «{e['nombre']}». ¡Ya casi es tuya!", "url": "/pages/recompensas.html#temporada",
                               "canal": "general"})
        except Exception:  # noqa: BLE001
            pass
    return salida


def pendientes(perfil, ahora, canal="push", marcar=True):
    """Avisos que se deben mandar ahora por ese canal («push» o «app»), marcados como enviados. Máximo 2 a la vez."""
    a = ajustes_de(perfil.usuario_id)
    hoy = ahora.date()
    try:   # si ya terminó un día sin práctica, el salvarrachas se gasta ahora (y se avisa)
        from servicios.racha import aplicar_salvarrachas
        aplicar_salvarrachas(perfil, hoy)
    except Exception:  # noqa: BLE001
        pass
    pref = "" if canal == "push" else f"{canal}:"
    salida = []
    for c in _candidatos(perfil, a, ahora):
        if c.get("grupo") == "ultimas":
            # si ya salió uno más urgente, no se manda el anterior; al mandar uno, los menos urgentes quedan hechos
            orden = [t for t, _ in ULTIMAS]
            i = orden.index(c["tipo"])
            if any(_ya(perfil.usuario_id, pref + t, hoy, marcar=False) for t in orden[:i + 1]):
                continue
            if marcar:
                for t in orden[i:]:
                    _ya(perfil.usuario_id, pref + t, hoy)
            salida.append(c)
        elif not _ya(perfil.usuario_id, pref + c["tipo"], hoy, marcar=marcar):
            salida.append(c)
        if len(salida) >= 2:
            break
    # Botón de la notificación (app de Android) y hasta cuándo sirve (las de racha se quitan solas a medianoche)
    medianoche = datetime(hoy.year, hoy.month, hoy.day, tzinfo=ahora.tzinfo) + timedelta(days=1)
    for c in salida:
        c.setdefault("accion", ACCIONES.get(c["tipo"].split("-")[0] if c["tipo"].startswith("racha-") and c["tipo"] != "racha-perdida" else c["tipo"], "Abrir"))
        if c["tipo"].startswith("racha") and c["tipo"] != "racha-perdida" or c["tipo"] in ("recordatorio", "encargos"):
            c["caduca"] = max(0, int((medianoche - ahora).total_seconds()))
    return salida


ACCIONES = {"racha-amigo": "🔥 Practicar ahora", "racha": "🔥 Practicar ahora", "recordatorio": "▶ Empezar lección", "racha-perdida": "💎 Recuperar racha",
            "salvarrachas": "🔥 Practicar hoy", "repaso": "🧠 Repasar", "encargos": "🎯 Ver encargos", "liga": "🏆 Ver la liga",
            "medalla": "🏅 Ver medalla", "premium": "👑 Ver Premium"}


def proxima_revision(perfil, ahora):
    """Segundos hasta el próximo momento en que podría tocar un aviso (la app vuelve a preguntar entonces)."""
    a = ajustes_de(perfil.usuario_id)
    hoy = ahora.date()
    base = datetime(hoy.year, hoy.month, hoy.day, tzinfo=ahora.tzinfo)
    momentos = [base + timedelta(hours=hora_recordatorio(a, perfil)), base + timedelta(hours=20), base + timedelta(hours=21),
                base + timedelta(hours=12), base + timedelta(hours=17)]
    momentos += [base + timedelta(hours=24 - horas, seconds=30) for _, horas in ULTIMAS]
    momentos += [base + timedelta(days=1, hours=NOCHE_HASTA)]
    futuros = [m for m in momentos if m > ahora + timedelta(seconds=20)]
    seg = min((m - ahora).total_seconds() for m in futuros) if futuros else 3600
    return int(max(120, min(seg, 3 * 3600)))
