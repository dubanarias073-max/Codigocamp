"""Panel de administrador: cómo les va a las personas con los retos.

· Retos que más se fallan (del repaso inteligente: cada fallo deja el reto en repaso_retos).
· Lecciones muy difíciles (pocas estrellas de media) o demasiado fáciles (casi todos con 3 estrellas).
· Abandono: en qué lección de cada curso deja de avanzar la gente (caída de completados entre una lección y la siguiente).
"""
from flask import Blueprint, jsonify, request
from sqlalchemy import func

from models import Challenge, CompletedLevel, Course, Level, RepasoReto, Section, Stage, db
from servicios import admin as adm

bp = Blueprint("admin_retos", __name__)


def _ruta_niveles(curso_id=None):
    q = (db.session.query(Level.id, Level.titulo, Level.tipo, Section.titulo, Stage.orden, Section.orden, Level.orden, Course.slug, Course.nombre)
         .join(Section, Level.seccion_id == Section.id).join(Stage, Section.etapa_id == Stage.id).join(Course, Stage.curso_id == Course.id))
    if curso_id:
        q = q.filter(Course.id == curso_id)
    return q.order_by(Course.id, Stage.orden, Section.orden, Level.orden).all()


@bp.get("/api/admin/estadisticas-retos")
@adm.requiere_admin
def estadisticas():
    curso_id = request.args.get("curso", type=int)
    niveles = _ruta_niveles(curso_id)
    info = {n[0]: {"nivel": n[1], "tipo": n[2], "seccion": n[3], "curso": n[8], "slug": n[7]} for n in niveles}
    ids = list(info)
    comp = {}
    if ids:
        for nid, cuantos, est, veces in (db.session.query(CompletedLevel.nivel_id, func.count(), func.avg(CompletedLevel.estrellas), func.avg(CompletedLevel.veces))
                                         .filter(CompletedLevel.nivel_id.in_(ids)).group_by(CompletedLevel.nivel_id)):
            comp[nid] = (cuantos, float(est or 0), float(veces or 0))

    # retos que más se fallan: personas que lo fallaron / personas que terminaron su lección
    fallados = []
    q = (db.session.query(RepasoReto.reto_id, func.count(), func.sum(RepasoReto.fallos), Challenge.nivel_id, Challenge.enunciado, Challenge.tipo)
         .join(Challenge, RepasoReto.reto_id == Challenge.id).group_by(RepasoReto.reto_id, Challenge.nivel_id, Challenge.enunciado, Challenge.tipo))
    if curso_id:
        q = q.filter(Challenge.nivel_id.in_(ids or [0]))
    for rid, personas, fallos, nid, enunciado, tipo in q.order_by(func.count().desc()).limit(400):
        base = max(personas, comp.get(nid, (0,))[0])
        if nid not in info:
            continue
        fallados.append({"reto_id": rid, "nivel_id": nid, "enunciado": (enunciado or "")[:160], "tipo": tipo, "personas": personas,
                         "fallos": int(fallos or 0), "tasa": round(100 * personas / base) if base else 0, **info[nid]})
    fallados.sort(key=lambda x: (x["tasa"] if x["personas"] >= 3 else 0, x["personas"]), reverse=True)

    lecciones = [{"nivel_id": nid, "completados": c[0], "estrellas": round(c[1], 2), "veces": round(c[2], 2), **info[nid]}
                 for nid, c in comp.items() if info[nid]["tipo"] == "leccion" and c[0] >= 3]
    dificiles = sorted((x for x in lecciones if x["estrellas"] < 2.2), key=lambda x: x["estrellas"])[:25]
    faciles = sorted((x for x in lecciones if x["estrellas"] >= 2.9 and x["completados"] >= 5), key=lambda x: -x["completados"])[:25]

    # abandono: mayor caída entre lecciones seguidas del mismo curso
    abandono, previo = [], {}
    for n in niveles:
        if n[2] != "leccion":
            continue
        actual = comp.get(n[0], (0,))[0]
        ant = previo.get(n[7])
        if ant and ant[1] >= 3 and actual < ant[1]:
            abandono.append({"nivel_id": n[0], "antes": ant[1], "despues": actual, "caida": round(100 * (ant[1] - actual) / ant[1]),
                             "desde": ant[0], **info[n[0]]})
        previo[n[7]] = (n[1], actual)
    abandono.sort(key=lambda x: (x["antes"] - x["despues"], x["caida"]), reverse=True)

    cursos = [{"id": c.id, "nombre": c.nombre} for c in Course.query.order_by(Course.nombre)]
    total = sum(c[0] for c in comp.values())
    return jsonify(cursos=cursos, curso=curso_id, completados=total, en_repaso=sum(x["personas"] for x in fallados),
                   lecciones_con_datos=len(lecciones), fallados=fallados[:40], dificiles=dificiles, faciles=faciles, abandono=abandono[:25])


@bp.get("/api/admin/lenguajes")
@adm.requiere_admin
def lenguajes_servidor():
    """Qué lenguajes ejecuta este servidor por su cuenta (Sistema → Lenguajes)."""
    from servicios.lenguajes import MODOS, estado
    return jsonify(**estado(), modos=MODOS)


# ====================================================================================== entrevistas ====
@bp.get("/api/admin/entrevistas")
@adm.requiere_admin
def admin_entrevistas():
    """Cómo les va en las entrevistas simuladas: cuántas, notas, por cargo, competencias flojas y preguntas que más cuestan."""
    from collections import Counter, defaultdict
    from datetime import timedelta

    from models import Entrevista, User
    from servicios import entrevistas as E
    from models import utcnow
    try:
        dias = max(1, min(int(request.args.get("dias") or 30), 365))
    except ValueError:
        dias = 30
    desde = utcnow() - timedelta(days=dias)
    todas = Entrevista.query.filter(Entrevista.creado_en >= desde).order_by(Entrevista.id.desc()).all()
    hechas = [e for e in todas if e.estado == "terminada" and e.puntaje is not None]
    por_rol = defaultdict(list)
    competencias = defaultdict(list)
    preguntas = defaultdict(list)
    veredictos, entrevistadores = Counter(), Counter()
    for e in hechas:
        por_rol[e.rol].append(e.puntaje)
        inf = e.informe or {}
        veredictos[inf.get("veredicto") or "?"] += 1
        entrevistadores[E.entrevistador_de(e)[0]] += 1
        for k, v in (inf.get("competencias") or {}).items():
            if isinstance(v, (int, float)):
                competencias[k].append(v)
        for p in inf.get("preguntas") or []:
            if p.get("tipo") not in ("codigo", "repregunta") and p.get("pregunta"):
                preguntas[p["pregunta"][:160]].append(p.get("puntaje") or 0)
    prom = lambda xs: round(sum(xs) / len(xs)) if xs else None   # noqa: E731
    nombres = {u.id: u.nombre for u in User.query.filter(User.id.in_([e.usuario_id for e in todas[:15]] or [0])).all()}
    return jsonify(
        dias=dias, total=len(todas), terminadas=len(hechas), abandonadas=sum(1 for e in todas if e.estado == "abandonada"),
        en_curso=sum(1 for e in todas if e.estado == "en_curso"), promedio=prom([e.puntaje for e in hechas]),
        con_ia=sum(1 for e in todas if e.con_ia), personas=len({e.usuario_id for e in todas}),
        por_rol=sorted([{"rol": E.ROLES.get(r, ("💼", r))[1], "emoji": E.ROLES.get(r, ("💼", r))[0], "cantidad": len(v), "promedio": prom(v)} for r, v in por_rol.items()],
                       key=lambda x: -x["cantidad"]),
        competencias={E.COMPETENCIAS.get(k, k): prom(v) for k, v in competencias.items()},
        veredictos=dict(veredictos), entrevistadores=dict(entrevistadores.most_common()),
        dificiles=sorted([{"pregunta": q, "veces": len(v), "promedio": prom(v)} for q, v in preguntas.items() if len(v) >= 2],
                         key=lambda x: x["promedio"])[:10],
        recientes=[{"id": e.id, "usuario_id": e.usuario_id, "nombre": nombres.get(e.usuario_id, "?"), "rol": E.ROLES.get(e.rol, ("💼", e.rol))[1],
                    "empresa": e.empresa, "estado": e.estado, "puntaje": e.puntaje, "fecha": e.creado_en.isoformat() if e.creado_en else None,
                    "entrevistador": E.entrevistador_de(e)[0]} for e in todas[:15]],
    )
