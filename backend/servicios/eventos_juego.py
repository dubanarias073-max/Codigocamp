"""⚡ Eventos de juego: XP doble, diamantes dobles (con cofres legendarios) o los dos a la vez.

· Fines de semana automáticos (sábado y domingo, hora de cada persona). Por defecto se turnan: una semana XP doble,
  la siguiente diamantes dobles y la otra los dos. El administrador puede apagarlos o fijar el tipo.
· Eventos a mano desde el panel (nombre, tipo, desde y hasta).
Configuración en AjusteGeneral["eventos_juego"]: {"fin_de_semana": "turnar"|"xp"|"diamantes"|"todo"|"apagado", "manuales": [...]}.
"""
from datetime import datetime, timedelta

TIPOS = {
    "xp": {"nombre": "XP doble", "emoji": "⚡", "xp": 2, "diamantes": 1, "texto": "Todo lo que hagas da el doble de experiencia."},
    "diamantes": {"nombre": "Diamantes dobles", "emoji": "💎", "xp": 1, "diamantes": 2, "texto": "Diamantes dobles y un cofre legendario al día por tu primera lección."},
    "todo": {"nombre": "Doble de todo", "emoji": "🎉", "xp": 2, "diamantes": 2, "texto": "XP doble, diamantes dobles y un cofre legendario al día."},
}
TURNO = ("xp", "diamantes", "todo")
PREMIO_LEGENDARIO = 100


def configuracion():
    from servicios.premium import ajuste
    c = ajuste("eventos_juego", None) or {}
    finde = c.get("fin_de_semana", "turnar")
    return {"fin_de_semana": finde if finde in ("turnar", "apagado", *TIPOS) else "turnar",
            "manuales": [m for m in (c.get("manuales") or []) if isinstance(m, dict) and m.get("tipo") in TIPOS]}


def _fecha(txt):
    try:
        return datetime.fromisoformat(str(txt)).replace(tzinfo=None)
    except (TypeError, ValueError):
        return None


def evento_en(ahora, cfg=None):
    """El evento activo en ese momento (hora local de la persona, sin zona) o None."""
    cfg = cfg or configuracion()
    local = ahora.replace(tzinfo=None)
    for m in cfg["manuales"]:
        desde, hasta = _fecha(m.get("desde")), _fecha(m.get("hasta"))
        if desde and hasta and desde <= local < hasta:
            t = TIPOS[m["tipo"]]
            return {**t, "tipo": m["tipo"], "nombre": str(m.get("nombre") or t["nombre"])[:60], "hasta": hasta.isoformat(), "origen": "panel"}
    modo = cfg["fin_de_semana"]
    if modo != "apagado" and local.weekday() >= 5:
        tipo = TURNO[local.isocalendar()[1] % 3] if modo == "turnar" else modo
        lunes = (local + timedelta(days=7 - local.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
        return {**TIPOS[tipo], "tipo": tipo, "nombre": f"Fin de semana: {TIPOS[tipo]['nombre']}", "hasta": lunes.isoformat(), "origen": "fin_de_semana"}
    return None


def evento_de(profile):
    from servicios.zona import ahora_de
    try:
        return evento_en(ahora_de(profile))
    except Exception:  # noqa: BLE001 — un evento nunca debe impedir guardar el progreso
        return None


def multiplicador(profile, que):
    ev = evento_de(profile)
    m = ev[que] if ev else 1
    # 👑 Premium: XP doble los fines de semana (no se suma con un evento: el máximo es doble)
    if que == "xp" and m < 2:
        try:
            from servicios.premium import premium_real
            from servicios.zona import hoy_de
            if hoy_de(profile).weekday() >= 5 and premium_real(profile.usuario_id):
                m = 2
        except Exception:  # noqa: BLE001
            pass
    return m


def cofre_legendario(profile):
    """En eventos de diamantes: la primera lección nueva del día trae un cofre legendario (una vez al día)."""
    from models import StreakReward, db
    from servicios.zona import hoy_de
    ev = evento_de(profile)
    if not ev or ev["diamantes"] < 2:
        return None
    clave = f"evento-leg-{hoy_de(profile).isoformat()}"
    if StreakReward.query.filter_by(usuario_id=profile.usuario_id, clave=clave).first():
        return None
    db.session.add(StreakReward(usuario_id=profile.usuario_id, clave=clave))
    profile.diamante += PREMIO_LEGENDARIO
    from servicios.album import dar_sobres
    dar_sobres(profile.usuario_id, 1)
    return {"clave": clave, "titulo": f"{ev['nombre']}: tu cofre legendario de hoy", "encabezado": "👑 ¡Cofre legendario!",
            "premio": f"+{PREMIO_LEGENDARIO} diamantes y un sobre del álbum 🃏", "datos": {"diamante": PREMIO_LEGENDARIO}, "cofre": "legendario"}
