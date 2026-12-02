"""Recuperar la racha perdida con diamantes (como «reparar racha» de Duolingo).

Si se te pasó un día (o dos) y no tenías salvarrachas, la racha se pierde. Durante los 3 días siguientes puedes
recuperarla pagando diamantes: los días que faltaron quedan como «salvados» (🧊) y la racha sigue como si nada.
Sirve tanto si todavía no has vuelto a practicar como si ya volviste y la racha empezó otra vez en 1.
"""
from datetime import timedelta

DIAS_PARA_RECUPERAR = 3      # se puede recuperar hasta 3 días después del primer día perdido
MINIMO = 2                   # solo rachas de 2 días o más


def costo(racha):
    return min(1200, 200 + racha * 10)


def guardar_perdida(profile, hoy):
    from models import RachaPerdida, db
    r = db.session.get(RachaPerdida, profile.usuario_id)
    if r is None:
        r = RachaPerdida(usuario_id=profile.usuario_id)
        db.session.add(r)
    r.racha, r.ultima, r.volvio, r.reparada = profile.racha_actual, profile.ultima_actividad, hoy, False


def estado(profile, hoy):
    """{racha, costo, faltan:[fechas], vence, modo} o None si no hay nada que recuperar."""
    from models import RachaPerdida, db
    u = profile.ultima_actividad
    if u and profile.racha_actual >= MINIMO and u < hoy:
        dias = (hoy - u).days
        auto = dias == 2 and profile.salvarrachas > 0          # el salvarrachas la salva solo al volver
        if dias >= 2 and not auto and dias - 1 <= DIAS_PARA_RECUPERAR:
            return {"modo": "pendiente", "racha": profile.racha_actual, "costo": costo(profile.racha_actual),
                    "faltan": [u + timedelta(days=k) for k in range(1, dias)], "vence": u + timedelta(days=DIAS_PARA_RECUPERAR + 1)}
    r = db.session.get(RachaPerdida, profile.usuario_id)
    if r and not r.reparada and r.racha >= MINIMO and profile.ultima_actividad and profile.ultima_actividad >= r.volvio:
        perdido = r.ultima + timedelta(days=1)
        if (hoy - perdido).days < DIAS_PARA_RECUPERAR and (r.volvio - r.ultima).days - 1 <= DIAS_PARA_RECUPERAR:
            return {"modo": "reiniciada", "racha": r.racha, "costo": costo(r.racha),
                    "faltan": [r.ultima + timedelta(days=k) for k in range(1, (r.volvio - r.ultima).days)], "vence": perdido + timedelta(days=DIAS_PARA_RECUPERAR)}
    return None


def recuperar(profile, hoy):
    """Cobra los diamantes y arregla la racha. Devuelve (ok, mensaje, racha_nueva)."""
    from models import DailyActivity, RachaPerdida, db
    e = estado(profile, hoy)
    if not e:
        return False, "No hay ninguna racha para recuperar.", profile.racha_actual
    if profile.diamante < e["costo"]:
        return False, f"Te faltan {e['costo'] - profile.diamante} diamantes para recuperarla.", profile.racha_actual
    profile.diamante -= e["costo"]
    for dia in e["faltan"]:
        fila = DailyActivity.query.filter_by(usuario_id=profile.usuario_id, fecha=dia).first()
        if not fila:
            fila = DailyActivity(usuario_id=profile.usuario_id, fecha=dia, xp=0, niveles=0, perfectos=0, lecciones=0, mensajes=0, ia=0, ejecuciones=0)
            db.session.add(fila)
        fila.salvada = True
    if e["modo"] == "pendiente":
        profile.ultima_actividad = hoy - timedelta(days=1)   # si practica hoy, la racha sube
    else:
        r = db.session.get(RachaPerdida, profile.usuario_id)
        profile.racha_actual = r.racha + profile.racha_actual
        r.reparada = True
    profile.racha_maxima = max(profile.racha_maxima, profile.racha_actual)
    db.session.flush()
    return True, f"¡Recuperaste tu racha de {profile.racha_actual} días! 🔥", profile.racha_actual
