"""Práctica: retos de código con pruebas ocultas, rutas «quiero ser…» y certificados."""
import io
import secrets
import threading
from datetime import timezone

from flask import Blueprint, Response, jsonify, request, send_file
from flask_login import current_user, login_required
from sqlalchemy import func

from models import (Certificado, CompletedLevel, Course, KataResuelta, Level, Section, Stage, db)
from servicios import katas as kt
from servicios.enganche import dar_logro
from servicios.perfil import award_xp, get_profile
from utilidades import api_error, json_body, too_many

bp = Blueprint("practica", __name__)
_cupo = threading.BoundedSemaphore(4)       # pruebas a la vez en el servidor


def _ejecutar(lenguaje, codigo, funcion, casos):
    from servicios.moderacion import frenar_codigo
    alto = frenar_codigo(None, [{"ruta": "reto." + ("py" if lenguaje == "python" else "js"), "contenido": codigo}], origen="reto de código")
    if alto:
        return None, alto
    if not _cupo.acquire(timeout=15):
        return None, api_error("El servidor está ocupado. Inténtalo en unos segundos.", 503)
    try:
        return kt.correr(lenguaje, codigo, funcion, casos), None
    except ValueError as e:
        return None, api_error(str(e))
    finally:
        _cupo.release()


def _publico_kata(k, resueltas=()):
    return {"clave": k["clave"], "titulo": k["titulo"], "dificultad": k["dificultad"], "enunciado": k["enunciado"], "funcion": k["funcion"],
            "ejemplos": [{"args": a, "esperado": e} for a, e in k["ejemplos"]], "ocultas": len(k["ocultas"]), "pista": k["pista"],
            "plantilla": k["plantilla"], "premio": {"xp": kt.PREMIO[k["dificultad"]][0], "diamantes": kt.PREMIO[k["dificultad"]][1]},
            "resuelta": sorted({l for c, l in resueltas if c == k["clave"]})}


# ------------------------------------------------------------------------------------------------ katas ----
@bp.get("/api/katas/")
@login_required
def katas():
    resueltas = {(r.clave, r.lenguaje) for r in KataResuelta.query.filter_by(usuario_id=current_user.id).all()}
    return jsonify(katas=[_publico_kata(k, resueltas) for k in kt.KATAS], resueltas=len({c for c, _l in resueltas}))


def _probar_o_enviar(clave, enviar):
    k = kt.POR_CLAVE.get(clave)
    if not k:
        return api_error("Ese reto no existe.", 404)
    data = json_body()
    if isinstance(data, tuple):
        return data
    lenguaje = str(data.get("lenguaje") or "python")
    if lenguaje not in ("python", "javascript"):
        return api_error("Elige Python o JavaScript.")
    if too_many(f"kata:{current_user.id}", 30, 60):
        return api_error("Estás probando muy seguido. Espera un momento.", 429)
    casos = k["ejemplos"] + (k["ocultas"] if enviar else [])
    r, error = _ejecutar(lenguaje, str(data.get("codigo") or ""), k["funcion"][lenguaje], casos)
    if error:
        return error
    res = r["resultados"]
    if res is None:
        return jsonify(ok=False, salida=r["salida"], ejemplos=[], ocultas=None)
    n_ej = len(k["ejemplos"])
    ejemplos = [{"args": a, "esperado": e, "ok": res[i][0], "obtenido": res[i][1]} for i, (a, e) in enumerate(k["ejemplos"])]
    ocultas = None
    premios, nueva = [], False
    if enviar:
        pasan = [x[0] for x in res[n_ej:]]
        primera = next((i for i, ok in enumerate(pasan) if not ok), None)
        ocultas = {"total": len(pasan), "pasan": sum(pasan), "primera_falla": None if primera is None else primera + 1}
        if all(x[0] for x in res):
            if not KataResuelta.query.filter_by(usuario_id=current_user.id, clave=clave, lenguaje=lenguaje).first():
                nueva = True
                db.session.add(KataResuelta(usuario_id=current_user.id, clave=clave, lenguaje=lenguaje))
                profile = get_profile(current_user)
                xp, gemas = kt.PREMIO[k["dificultad"]]
                premios = award_xp(profile, xp)
                profile.diamante += gemas
                premios.append({"clave": f"kata_{clave}_{lenguaje}", "encabezado": "🧩 ¡Reto de código resuelto!", "titulo": k["titulo"],
                                "premio": f"+{xp} XP y +{gemas} diamantes", "datos": {"diamante": gemas}, "cofre": "oro" if k["dificultad"] == "dificil" else "plata"})
                total = db.session.query(func.count(func.distinct(KataResuelta.clave))).filter(KataResuelta.usuario_id == current_user.id).scalar() or 0
                for clave_logro, ok in (("katas_10", total >= 10), ("kata_dificil", k["dificultad"] == "dificil")):
                    l = dar_logro(profile, clave_logro) if ok else None
                    if l:
                        premios.append(l)
            db.session.commit()
    ok = all(x[0] for x in res)
    return jsonify(ok=ok, nueva=nueva, salida=r["salida"], ejemplos=ejemplos, ocultas=ocultas, desafios_completados=premios)


@bp.post("/api/katas/<clave>/probar")
@login_required
def probar(clave):
    return _probar_o_enviar(clave, False)


@bp.post("/api/katas/<clave>/enviar")
@login_required
def enviar(clave):
    return _probar_o_enviar(clave, True)


# ------------------------------------------------------------------------------------ rutas «quiero ser» ----
RUTAS = [
    {"clave": "web", "titulo": "Desarrollador web", "emoji": "🌐", "descripcion": "Páginas y aplicaciones web de principio a fin.",
     "cursos": ["html", "css", "javascript", "typescript", "react", "node", "git", "github"]},
    {"clave": "backend", "titulo": "Desarrollador backend", "emoji": "🗄️", "descripcion": "Servidores, APIs y bases de datos.",
     "cursos": ["python", "sql", "bd", "node", "nosql", "terminal", "git", "docker"]},
    {"clave": "datos", "titulo": "Analista de datos", "emoji": "📊", "descripcion": "Analizar información y sacar conclusiones con código.",
     "cursos": ["python", "sql", "bd", "r", "nosql", "git"]},
    {"clave": "movil", "titulo": "Desarrollador de apps móviles", "emoji": "📱", "descripcion": "Apps para Android y iPhone.",
     "cursos": ["javascript", "typescript", "react", "reactnative", "kotlin", "swift", "git"]},
    {"clave": "videojuegos", "titulo": "Programador de videojuegos", "emoji": "🎮", "descripcion": "La lógica detrás de los juegos.",
     "cursos": ["python", "csharp", "cpp", "lua", "git"]},
    {"clave": "sistemas", "titulo": "Ingeniero de software (sistemas)", "emoji": "⚙️", "descripcion": "Programas rápidos, herramientas y servidores.",
     "cursos": ["c", "cpp", "rust", "go", "terminal", "git", "docker"]},
    {"clave": "java", "titulo": "Desarrollador Java empresarial", "emoji": "☕", "descripcion": "Aplicaciones de empresa con Java y bases de datos.",
     "cursos": ["java", "sql", "bd", "git", "github", "docker"]},
]
POR_RUTA = {r["clave"]: r for r in RUTAS}


def _avance_cursos(uid):
    totales = dict(db.session.query(Stage.curso_id, func.count(Level.id)).join(Section, Section.etapa_id == Stage.id)
                   .join(Level, Level.seccion_id == Section.id).group_by(Stage.curso_id).all())
    hechos = dict(db.session.query(Stage.curso_id, func.count(CompletedLevel.id)).select_from(CompletedLevel)
                  .join(Level, Level.id == CompletedLevel.nivel_id).join(Section, Section.id == Level.seccion_id)
                  .join(Stage, Stage.id == Section.etapa_id).filter(CompletedLevel.usuario_id == uid).group_by(Stage.curso_id).all())
    return totales, hechos


@bp.get("/api/rutas-carrera/")
@login_required
def rutas_carrera():
    profile = get_profile(current_user)
    totales, hechos = _avance_cursos(current_user.id)
    cursos = {c.slug: c for c in Course.query.filter_by(activo=True).all()}
    salida = []
    for r in RUTAS:
        pasos = []
        for slug in r["cursos"]:
            c = cursos.get(slug)
            if not c:
                continue
            t, h = totales.get(c.id, 0), hechos.get(c.id, 0)
            pasos.append({"slug": slug, "nombre": c.nombre, "color": c.color, "sigla": c.sigla, "total": t, "hechos": h, "pct": round(h * 100 / t) if t else 0})
        actual = next((k for k, p in enumerate(pasos) if p["pct"] < 100), len(pasos) - 1)
        total = sum(p["total"] for p in pasos) or 1
        salida.append({**{k: r[k] for k in ("clave", "titulo", "emoji", "descripcion")}, "pasos": pasos, "actual": actual,
                       "pct": round(sum(p["hechos"] for p in pasos) * 100 / total), "elegida": profile.ruta_carrera == r["clave"]})
    return jsonify(rutas=salida, elegida=profile.ruta_carrera)


@bp.post("/api/rutas-carrera/elegir")
@login_required
def elegir_ruta():
    data = json_body()
    if isinstance(data, tuple):
        return data
    clave = str(data.get("ruta") or "")
    profile = get_profile(current_user)
    if clave == "":
        profile.ruta_carrera = None
        db.session.commit()
        return jsonify(ok=True)
    r = POR_RUTA.get(clave)
    if not r:
        return api_error("Esa ruta no existe.")
    profile.ruta_carrera = clave
    totales, hechos = _avance_cursos(current_user.id)
    for slug in r["cursos"]:                 # tu curso actual pasa a ser el siguiente sin terminar de la ruta
        c = Course.query.filter_by(slug=slug, activo=True).first()
        if c and hechos.get(c.id, 0) < totales.get(c.id, 1):
            profile.curso_actual_id = c.id
            break
    db.session.commit()
    return jsonify(ok=True, curso=profile.curso_actual.slug if profile.curso_actual else None)


# ----------------------------------------------------------------------------------------- certificados ----
def _etapas_completas(uid):
    """[(curso, etapa)] de las etapas con todos sus niveles completados."""
    totales = dict(db.session.query(Section.etapa_id, func.count(Level.id)).join(Level, Level.seccion_id == Section.id).group_by(Section.etapa_id).all())
    hechos = dict(db.session.query(Section.etapa_id, func.count(CompletedLevel.id)).select_from(CompletedLevel)
                  .join(Level, Level.id == CompletedLevel.nivel_id).join(Section, Section.id == Level.seccion_id)
                  .filter(CompletedLevel.usuario_id == uid).group_by(Section.etapa_id).all())
    ids = [e for e, t in totales.items() if t and hechos.get(e, 0) >= t]
    return Stage.query.filter(Stage.id.in_(ids or [0])).all()


def _cert_json(c):
    curso = db.session.get(Course, c.curso_id)
    return {"codigo": c.codigo, "titulo": c.titulo, "nombre": c.nombre, "curso": curso.nombre if curso else "", "color": curso.color if curso else "#58cc02",
            "tipo": "etapa" if c.etapa_id else "curso", "emitido": (c.emitido_en if c.emitido_en.tzinfo else c.emitido_en.replace(tzinfo=timezone.utc)).isoformat(),
            "pdf": f"/api/certificados/{c.codigo}.pdf", "verificar": f"/certificado/{c.codigo}"}


@bp.get("/api/certificados/")
@login_required
def certificados():
    """Los que ya tienes y los que puedes pedir (etapas completas y cursos completos)."""
    tengo = Certificado.query.filter_by(usuario_id=current_user.id).order_by(Certificado.emitido_en.desc()).all()
    ya = {(c.curso_id, c.etapa_id) for c in tengo}
    etapas = _etapas_completas(current_user.id)
    disponibles = []
    for e in etapas:
        if (e.curso_id, e.id) not in ya:
            disponibles.append({"curso": e.course.nombre, "curso_id": e.curso_id, "etapa_id": e.id, "titulo": f"Etapa {e.orden}: {e.titulo}"})
    por_curso = {}
    for e in etapas:
        por_curso.setdefault(e.curso_id, set()).add(e.id)
    for curso_id, hechas in por_curso.items():
        todas = {i for (i,) in db.session.query(Stage.id).filter(Stage.curso_id == curso_id).all()}
        if todas and todas <= hechas and (curso_id, None) not in ya:
            curso = db.session.get(Course, curso_id)
            disponibles.insert(0, {"curso": curso.nombre, "curso_id": curso_id, "etapa_id": None, "titulo": f"Curso completo de {curso.nombre}"})
    return jsonify(certificados=[_cert_json(c) for c in tengo], disponibles=disponibles)


@bp.post("/api/certificados/")
@login_required
def pedir_certificado():
    data = json_body()
    if isinstance(data, tuple):
        return data
    curso_id = data.get("curso_id")
    etapa_id = data.get("etapa_id")
    pedido = next((d for d in certificados().get_json()["disponibles"] if d["curso_id"] == curso_id and d["etapa_id"] == etapa_id), None)
    if not pedido:
        return api_error("Todavía no completaste eso (o ya tienes ese certificado).")
    c = Certificado(codigo=secrets.token_hex(6).upper(), usuario_id=current_user.id, curso_id=curso_id, etapa_id=etapa_id,
                    titulo=pedido["titulo"], nombre=current_user.nombre[:120])
    db.session.add(c)
    profile = get_profile(current_user)
    premios = [l] if (l := dar_logro(profile, "certificado")) else []
    db.session.commit()
    return jsonify(certificado=_cert_json(c), desafios_completados=premios), 201


def _pdf(c):
    from reportlab.lib.colors import HexColor
    from reportlab.lib.pagesizes import A4, landscape
    from reportlab.pdfgen import canvas
    curso = db.session.get(Course, c.curso_id)
    color = HexColor(curso.color if curso and str(curso.color).startswith("#") and len(curso.color) == 7 else "#58cc02")
    buf = io.BytesIO()
    ancho, alto = landscape(A4)
    p = canvas.Canvas(buf, pagesize=(ancho, alto))
    p.setTitle(f"Certificado {c.codigo} · CódigoCamp")
    p.setFillColor(HexColor("#0f172a")); p.rect(0, 0, ancho, alto, fill=1, stroke=0)
    p.setFillColor(HexColor("#fffdf7")); p.roundRect(28, 28, ancho - 56, alto - 56, 18, fill=1, stroke=0)
    p.setStrokeColor(color); p.setLineWidth(5); p.roundRect(44, 44, ancho - 88, alto - 88, 14, fill=0, stroke=1)
    p.setStrokeColor(HexColor("#facc15")); p.setLineWidth(1.5); p.roundRect(54, 54, ancho - 108, alto - 108, 10, fill=0, stroke=1)
    p.setFillColor(color); p.setFont("Helvetica-Bold", 15); p.drawCentredString(ancho / 2, alto - 105, "C Ó D I G O C A M P")
    p.setFillColor(HexColor("#0f172a")); p.setFont("Helvetica-Bold", 40); p.drawCentredString(ancho / 2, alto - 165, "Certificado de logro")
    p.setFont("Helvetica", 15); p.setFillColor(HexColor("#475569")); p.drawCentredString(ancho / 2, alto - 205, "Se otorga a")
    p.setFont("Helvetica-Bold", 34); p.setFillColor(HexColor("#0f172a")); p.drawCentredString(ancho / 2, alto - 252, c.nombre)
    p.setStrokeColor(HexColor("#cbd5e1")); p.setLineWidth(1); p.line(ancho / 2 - 220, alto - 264, ancho / 2 + 220, alto - 264)
    p.setFont("Helvetica", 15); p.setFillColor(HexColor("#475569"))
    p.drawCentredString(ancho / 2, alto - 298, "por completar con éxito" if c.etapa_id else "por completar con éxito todo el curso")
    p.setFont("Helvetica-Bold", 22); p.setFillColor(color); p.drawCentredString(ancho / 2, alto - 332, c.titulo[:70])
    if c.etapa_id:
        p.setFont("Helvetica", 15); p.setFillColor(HexColor("#475569")); p.drawCentredString(ancho / 2, alto - 360, f"del curso de {curso.nombre if curso else ''}")
    fecha = c.emitido_en.strftime("%d/%m/%Y")
    p.setFont("Helvetica", 11); p.setFillColor(HexColor("#64748b"))
    p.drawString(90, 100, f"Fecha: {fecha}")
    p.drawString(90, 84, f"Código de verificación: {c.codigo}")
    url = (request.host_url.rstrip("/") + f"/certificado/{c.codigo}")
    p.drawString(90, 68, f"Verifícalo en: {url}")
    # Firma manuscrita (fuente Great Vibes, licencia OFL, en backend/fuentes)
    from pathlib import Path
    from reportlab.pdfbase import pdfmetrics
    from reportlab.pdfbase.ttfonts import TTFont
    fuente = Path(__file__).resolve().parent.parent / "fuentes" / "GreatVibes-Regular.ttf"
    centro = ancho - 195
    try:
        if "Firma" not in pdfmetrics.getRegisteredFontNames():
            pdfmetrics.registerFont(TTFont("Firma", str(fuente)))
        p.setFillColor(HexColor("#1e3a8a")); p.setFont("Firma", 34)
        p.drawCentredString(centro, 116, "CódigoCamp")
    except Exception:   # sin la fuente: la firma en cursiva normal
        p.setFillColor(HexColor("#1e3a8a")); p.setFont("Helvetica-Oblique", 20); p.drawCentredString(centro, 118, "CódigoCamp")
    p.setStrokeColor(HexColor("#94a3b8")); p.setLineWidth(1); p.line(centro - 115, 108, centro + 115, 108)
    p.setFont("Helvetica-Bold", 12); p.setFillColor(HexColor("#0f172a")); p.drawCentredString(centro, 93, "Equipo de CódigoCamp")
    # Sello: el logo de CódigoCamp (y una estrella dibujada: la fuente del PDF no trae el símbolo ★)
    import math
    from constantes import FRONTEND
    logo = FRONTEND / "img" / "logo-icon.png"
    cx, cy = ancho - 150, alto - 120
    p.setFillColor(color); p.circle(cx, cy, 40, fill=1, stroke=0)
    if logo.is_file():
        p.drawImage(str(logo), cx - 31, cy - 31, 62, 62, mask="auto")
    else:
        puntos = [(cx + (20 if i % 2 == 0 else 8) * math.sin(i * math.pi / 5), cy + (20 if i % 2 == 0 else 8) * math.cos(i * math.pi / 5)) for i in range(10)]
        camino = p.beginPath(); camino.moveTo(*puntos[0])
        for x, y in puntos[1:]:
            camino.lineTo(x, y)
        camino.close(); p.setFillColor(HexColor("#ffffff")); p.drawPath(camino, fill=1, stroke=0)
    # Estrellas pequeñas bajo el sello
    p.setFillColor(HexColor("#facc15"))
    for dx in (-22, 0, 22):
        sx, sy = cx + dx, cy - 56
        puntos = [(sx + (7 if i % 2 == 0 else 3) * math.sin(i * math.pi / 5), sy + (7 if i % 2 == 0 else 3) * math.cos(i * math.pi / 5)) for i in range(10)]
        camino = p.beginPath(); camino.moveTo(*puntos[0])
        for x, y in puntos[1:]:
            camino.lineTo(x, y)
        camino.close(); p.drawPath(camino, fill=1, stroke=0)
    p.showPage(); p.save()
    buf.seek(0)
    return buf


@bp.get("/api/certificados/<codigo>.pdf")
def certificado_pdf(codigo):
    c = Certificado.query.filter_by(codigo=str(codigo).upper()[:16]).first()
    if not c:
        return api_error("Ese certificado no existe.", 404)
    return send_file(_pdf(c), mimetype="application/pdf", as_attachment=request.args.get("descargar") == "1",
                     download_name=f"certificado-codigocamp-{c.codigo}.pdf")


@bp.get("/certificado/<codigo>")
def verificar(codigo):
    """Página pública para comprobar que un certificado es real."""
    import html
    c = Certificado.query.filter_by(codigo=str(codigo).upper()[:16]).first()
    if not c:
        cuerpo = "<h1>❌ Certificado no encontrado</h1><p>Ese código no corresponde a ningún certificado de CódigoCamp.</p>"
    else:
        curso = db.session.get(Course, c.curso_id)
        cuerpo = (f"<h1>✅ Certificado válido</h1><p><b>{html.escape(c.nombre)}</b> completó <b>{html.escape(c.titulo)}</b>"
                  f"{(' del curso de ' + html.escape(curso.nombre)) if c.etapa_id and curso else ''} en CódigoCamp el {c.emitido_en.strftime('%d/%m/%Y')}.</p>"
                  f"<p>Código: <code>{html.escape(c.codigo)}</code></p><p><a href='/api/certificados/{html.escape(c.codigo)}.pdf'>Ver el certificado (PDF)</a></p>")
    pagina = ("<!doctype html><html lang='es'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'>"
              "<title>Verificar certificado · CódigoCamp</title><style>body{font:16px/1.6 system-ui,sans-serif;background:#0f172a;color:#e2e8f0;display:grid;place-items:center;min-height:100vh;margin:0;padding:20px}"
              "main{max-width:560px;background:#1e293b;border-radius:20px;padding:28px 30px;box-shadow:0 20px 50px rgba(0,0,0,.4)}a{color:#58cc02}code{background:#0f172a;padding:2px 6px;border-radius:6px}</style>"
              f"<main><p style='letter-spacing:.3em;color:#58cc02;font-weight:800'>CÓDIGOCAMP</p>{cuerpo}</main></html>")
    return Response(pagina, 200 if c else 404, mimetype="text/html")

