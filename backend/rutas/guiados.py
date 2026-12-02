"""Proyectos guiados en Trabajo (servicios/proyectos_guiados.py): lista, empezar y revisar cada paso."""
from flask import Blueprint, jsonify
from flask_login import current_user, login_required

from models import ProyectoGuiado, db
from servicios import proyectos_guiados as PG
from servicios.perfil import get_profile
from utilidades import api_error, json_body, too_many

bp = Blueprint("guiados", __name__)


def _avances():
    return {a.proyecto: a for a in ProyectoGuiado.query.filter_by(usuario_id=current_user.id).all()}


@bp.get("/api/proyectos-guiados/")
@login_required
def lista():
    av = _avances()
    return jsonify(proyectos=[PG.publico(p, av.get(p["id"])) for p in PG.PROYECTOS], premio=PG.PREMIO_DIAMANTES)


@bp.post("/api/proyectos-guiados/<pid>/empezar")
@login_required
def empezar(pid):
    p = PG.POR_ID.get(pid)
    if not p:
        return api_error("Ese proyecto no existe.", 404)
    a = ProyectoGuiado.query.filter_by(usuario_id=current_user.id, proyecto=pid).first()
    if not a:
        a = ProyectoGuiado(usuario_id=current_user.id, proyecto=pid, codigo="", paso=0, terminado=False)
        db.session.add(a)
        db.session.commit()
    return jsonify(proyecto=PG.publico(p, a))


@bp.post("/api/proyectos-guiados/<pid>/comprobar")
@login_required
def comprobar(pid):
    """Revisa el paso actual con los archivos de proyectos/<pid>/ que manda Trabajo ({archivos: {ruta: texto}})."""
    p = PG.POR_ID.get(pid)
    if not p:
        return api_error("Ese proyecto no existe.", 404)
    if too_many(f"guiado:{current_user.id}", 60, 600):
        return api_error("Espera un momento antes de volver a comprobar.", 429)
    data = json_body()
    if isinstance(data, tuple):
        return data
    archivos = {str(k)[:200]: str(v)[:200_000] for k, v in (data.get("archivos") or {}).items() if isinstance(v, str)}
    a = ProyectoGuiado.query.filter_by(usuario_id=current_user.id, proyecto=pid).first()
    if not a:
        a = ProyectoGuiado(usuario_id=current_user.id, proyecto=pid, codigo="", paso=0, terminado=False)
        db.session.add(a)
    if a.terminado:
        return jsonify(ok=True, terminado=True, proyecto=PG.publico(p, a))
    faltan = PG.revisar(pid, a.paso, archivos)
    if faltan:
        db.session.commit()
        return jsonify(ok=False, faltan=faltan, proyecto=PG.publico(p, a))
    a.paso += 1
    premio = 0
    if a.paso >= len(p["pasos"]):
        a.terminado = True
        perfil = get_profile(current_user)
        perfil.diamante += PG.PREMIO_DIAMANTES
        premio = PG.PREMIO_DIAMANTES
        from servicios.enganche import dar_logro
        dar_logro(perfil, "primer_proyecto")
    db.session.commit()
    return jsonify(ok=True, terminado=a.terminado, premio=premio, proyecto=PG.publico(p, a))


@bp.post("/api/proyectos-guiados/<pid>/reiniciar")
@login_required
def reiniciar(pid):
    a = ProyectoGuiado.query.filter_by(usuario_id=current_user.id, proyecto=pid).first()
    if a and not a.terminado:
        a.paso = 0
        db.session.commit()
    p = PG.POR_ID.get(pid)
    return jsonify(proyecto=PG.publico(p, a) if p else None)
