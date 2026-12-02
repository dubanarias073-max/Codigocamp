"""Rachas con amigos: una racha compartida que sube cuando LOS DOS practican el mismo día.

· Se invita a un amigo (hasta MAX_ACTIVAS rachas a la vez) y el amigo acepta.
· Cada día que los dos practican (o un salvarrachas cubre el día de alguno), la racha sube 1.
· Si un día termina sin que los dos hayan practicado, la racha se apaga (queda la mejor) y se puede empezar otra vez.
· Cuando uno practica y el otro todavía no, al otro le llega un aviso: «Ana ya practicó: te toca a ti».
"""
from models import DailyActivity, Friendship, Profile, RachaAmigo, User, db
from servicios.zona import hoy_de

MAX_ACTIVAS = 5


def par(u1, u2):
    return (u1, u2) if u1 < u2 else (u2, u1)


def son_amigos(u1, u2):
    return Friendship.query.filter(Friendship.estado == "aceptada",
                                   ((Friendship.de_usuario_id == u1) & (Friendship.a_usuario_id == u2)) |
                                   ((Friendship.de_usuario_id == u2) & (Friendship.a_usuario_id == u1))).first() is not None


def practico(uid, dia):
    """¿Esta persona practicó (o salvó con un salvarrachas) ese día?"""
    p = Profile.query.filter_by(usuario_id=uid).first()
    if p and p.ultima_actividad == dia:
        return True
    f = DailyActivity.query.filter_by(usuario_id=uid, fecha=dia).first()
    return bool(f and (f.xp > 0 or f.niveles > 0 or f.salvada))


def viva(r, hoy):
    """La racha sigue si el último día de los dos fue hoy o ayer."""
    return bool(r.estado == "activa" and r.racha and r.ultima and (hoy - r.ultima).days <= 1)


def al_dia(r, hoy):
    """Apaga la racha si ya pasó un día completo sin que practicaran los dos."""
    if r.estado == "activa" and r.racha and r.ultima and (hoy - r.ultima).days > 1:
        r.racha = 0
    return r


def mias(uid):
    return RachaAmigo.query.filter((RachaAmigo.a_id == uid) | (RachaAmigo.b_id == uid)).all()


def otro_de(r, uid):
    return r.b_id if r.a_id == uid else r.a_id


def al_practicar(profile, hoy):
    """Lo llama update_streak al practicar: sube las rachas compartidas cuyo compañero ya practicó hoy y avisa al
    compañero que todavía no lo ha hecho. Devuelve las rachas que subieron [(nombre del amigo, racha)]."""
    subieron, avisar = [], []
    for r in mias(profile.usuario_id):
        if r.estado != "activa" or r.ultima == hoy:
            continue
        otro = otro_de(r, profile.usuario_id)
        if practico(otro, hoy):
            r.racha = r.racha + 1 if r.ultima and (hoy - r.ultima).days == 1 else 1
            r.ultima = hoy
            r.mejor = max(r.mejor or 0, r.racha)
            u = db.session.get(User, otro)
            subieron.append((u.nombre if u else "tu amigo", r.racha))
        else:
            avisar.append((otro, r))
    if avisar:
        try:
            from flask import current_app
            from servicios import push
            yo = db.session.get(User, profile.usuario_id)
            for otro, r in avisar:
                n = (r.racha or 0) + 1 if viva(r, hoy) else 1
                push.enviar(current_app._get_current_object(), otro, f"🔥 {yo.nombre if yo else 'Tu amigo'} ya practicó hoy",
                            f"Te toca a ti: haz una lección para que su racha juntos llegue a {n} día{'s' if n != 1 else ''}.",
                            "/pages/perfil.html#rachas-amigos", f"racha-amigo-{r.id}", "🔥 Practicar ahora")
        except Exception:  # noqa: BLE001 — un aviso que no sale no rompe la lección
            pass
    return subieron


def resumen(uid):
    """Para la página: rachas activas e invitaciones, con el estado de hoy de cada uno."""
    from rutas.cosmeticos import foto_url
    yo = Profile.query.filter_by(usuario_id=uid).first()
    hoy = hoy_de(yo) if yo else None
    yo_u = db.session.get(User, uid)
    salida = {"activas": [], "recibidas": [], "enviadas": [], "max": MAX_ACTIVAS,
              "yo": {"nombre": yo_u.nombre if yo_u else "Tú", "foto": foto_url(uid)}}
    for r in mias(uid):
        al_dia(r, hoy)
        otro = otro_de(r, uid)
        u = db.session.get(User, otro)
        if not u:
            continue
        p = Profile.query.filter_by(usuario_id=otro).first()
        item = {"id": r.id, "amigo_id": otro, "nombre": u.nombre, "alias": p.alias if p else "", "foto": foto_url(otro),
                "racha": r.racha if viva(r, hoy) else 0, "mejor": r.mejor or 0,
                "yo_hoy": practico(uid, hoy), "amigo_hoy": practico(otro, hoy), "hecha_hoy": r.ultima == hoy}
        if r.estado == "activa":
            salida["activas"].append(item)
        elif r.invito_id == uid:
            salida["enviadas"].append(item)
        else:
            salida["recibidas"].append(item)
    salida["activas"].sort(key=lambda x: (-x["racha"], x["nombre"]))
    db.session.commit()
    return salida


def en_riesgo(uid, hoy):
    """Rachas compartidas que se apagan hoy si esta persona no practica (el amigo ya cumplió)."""
    out = []
    for r in mias(uid):
        if r.estado == "activa" and viva(r, hoy) and r.ultima != hoy and practico(otro_de(r, uid), hoy):
            u = db.session.get(User, otro_de(r, uid))
            out.append((u.nombre if u else "tu amigo", r.racha, r.id))
    return out

