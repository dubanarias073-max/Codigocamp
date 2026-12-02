"""Rachas con amigos (compartidas): ver, invitar, aceptar, rechazar y terminar."""
from flask import Blueprint, jsonify
from flask_login import current_user, login_required

from models import Profile, RachaAmigo, User, db
from servicios import racha_amigos as RA
from utilidades import api_error, json_body, too_many

bp = Blueprint("racha_amigos", __name__)


@bp.get("/api/rachas-amigos/")
@login_required
def lista():
    return jsonify(RA.resumen(current_user.id))


@bp.post("/api/rachas-amigos/")
@login_required
def invitar():
    if too_many(f"racha-amigo:{current_user.id}", 20, 3600):
        return api_error("Demasiadas invitaciones seguidas. Espera un rato.", 429)
    data = json_body()
    if isinstance(data, tuple):
        return data
    try:
        otro = int(data.get("amigo_id") or 0)
    except (TypeError, ValueError):
        otro = 0
    if not otro or otro == current_user.id or not RA.son_amigos(current_user.id, otro):
        return api_error("Solo puedes empezar una racha con tus amigos.")
    activas = [r for r in RA.mias(current_user.id) if r.estado == "activa"]
    if len(activas) >= RA.MAX_ACTIVAS:
        return api_error(f"Puedes tener hasta {RA.MAX_ACTIVAS} rachas con amigos a la vez.")
    a, b = RA.par(current_user.id, otro)
    r = RachaAmigo.query.filter_by(a_id=a, b_id=b).first()
    if r and r.estado == "activa":
        return api_error("Ya tienes una racha con esta persona.")
    if r and r.estado == "pendiente" and r.invito_id != current_user.id:
        r.estado, r.racha, r.ultima = "activa", 0, None     # los dos se invitaron: queda activa
    elif not r:
        r = RachaAmigo(a_id=a, b_id=b, invito_id=current_user.id, estado="pendiente")
        db.session.add(r)
    db.session.commit()
    try:
        from flask import current_app
        from servicios import push
        push.enviar(current_app._get_current_object(), otro, f"🔥 {current_user.nombre} quiere una racha contigo",
                    "Practiquen los dos cada día para que la racha crezca. Acepta en tu perfil.", "/pages/perfil.html#rachas-amigos",
                    f"racha-amigo-inv-{r.id}", "Ver invitación")
    except Exception:  # noqa: BLE001
        pass
    return jsonify(RA.resumen(current_user.id))


@bp.post("/api/rachas-amigos/<int:rid>/<accion>")
@login_required
def responder(rid, accion):
    r = db.session.get(RachaAmigo, rid)
    if not r or current_user.id not in (r.a_id, r.b_id):
        return api_error("Esa racha no existe.", 404)
    if accion == "aceptar":
        if r.estado != "pendiente" or r.invito_id == current_user.id:
            return api_error("No hay invitación para aceptar.")
        if len([x for x in RA.mias(current_user.id) if x.estado == "activa"]) >= RA.MAX_ACTIVAS:
            return api_error(f"Puedes tener hasta {RA.MAX_ACTIVAS} rachas con amigos a la vez.")
        r.estado, r.racha, r.ultima = "activa", 0, None
        # si los dos ya practicaron hoy, la racha empieza de una vez en 1
        from servicios.zona import hoy_de
        p = Profile.query.filter_by(usuario_id=current_user.id).first()
        hoy = hoy_de(p)
        if RA.practico(r.a_id, hoy) and RA.practico(r.b_id, hoy):
            r.racha, r.ultima, r.mejor = 1, hoy, max(r.mejor or 0, 1)
    elif accion in ("rechazar", "terminar", "cancelar"):
        db.session.delete(r)
    elif accion == "recordar":
        if too_many(f"racha-amigo-rec:{current_user.id}:{rid}", 1, 4 * 3600):
            return api_error("Ya le recordaste hace poco.", 429)
        try:
            from flask import current_app
            from servicios import push
            otro = RA.otro_de(r, current_user.id)
            push.enviar(current_app._get_current_object(), otro, f"👋 {current_user.nombre} te está esperando",
                        f"Haz una lección hoy para no perder su racha juntos de {r.racha} día{'s' if r.racha != 1 else ''}.",
                        "/pages/inicio.html", f"racha-amigo-{r.id}", "🔥 Practicar ahora")
        except Exception:  # noqa: BLE001
            pass
    else:
        return api_error("Acción no válida.")
    db.session.commit()
    return jsonify(RA.resumen(current_user.id))


_ = User
