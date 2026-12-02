"""Entrevistas de trabajo simuladas con Codi. Ver servicios/entrevistas.py (banco de preguntas y evaluación sin IA).

Flujo: elegir cargo, nivel, tipo y duración (opcional: tecnologías y la descripción de la vacante) → Codi pregunta una
por una (con repreguntas como un entrevistador real) → reto de código en vivo con pruebas ocultas → informe con nota,
veredicto, competencias y la respuesta modelo de cada pregunta.
Gratis: 1 entrevista cada 7 días. Premium: sin límite.
"""
import json
import random
import re
from datetime import timedelta, timezone

from flask import Blueprint, current_app, jsonify
from flask_login import current_user, login_required

from models import Entrevista, db, utcnow
from servicios import entrevistas as E
from servicios import katas as kt
from servicios import premium as P
from utilidades import api_error, json_body, too_many

bp = Blueprint("entrevistas", __name__)

GRATIS_POR_SEMANA = 1
MAX_REPREGUNTAS = 2


# ------------------------------------------------------------------------------------------- IA (opcional) ----
def _hay_ia():
    return bool(current_app.config.get("GEMINI_API_KEY"))


def _ia(prompt, sistema, tokens=1200, temperatura=0.4, timeout=40, rapido=False):
    from rutas.tutor import _texto_gemini
    return _texto_gemini(prompt, sistema, tokens=tokens, temperatura=temperatura, timeout=timeout, rapido=rapido)


def _json_de(texto):
    """Saca el JSON de la respuesta de la IA (a veces viene con ``` o texto alrededor)."""
    t = (texto or "").strip()
    t = re.sub(r"^```(?:json)?\s*|\s*```$", "", t)
    pares = sorted((("{", "}"), ("[", "]")), key=lambda ab: t.find(ab[0]) if t.find(ab[0]) != -1 else 10**9)
    for a, b in pares:
        i, j = t.find(a), t.rfind(b)
        if i != -1 and j > i:
            try:
                return json.loads(t[i:j + 1])
            except ValueError:
                continue
    return None


ENTREVISTADOR = """Eres Codi, entrevistador de una empresa de tecnología en Latinoamérica. Haces entrevistas de trabajo REALES para
cargos de programación, ingeniería de sistemas y afines. Hablas en español neutro, profesional y amable, de «tú». Eres exigente
pero justo, como un buen líder técnico. Nunca reveles que eres una IA ni des la respuesta durante la entrevista."""


def _sistema(e):
    """El prompt del entrevistador con SU nombre y cargo (Codi, Chip, Llaves…), no siempre «Codi»."""
    nombre, cargo, _p = E.entrevistador_de(e)
    return ENTREVISTADOR.replace("Eres Codi, entrevistador", f"Eres {nombre}, {cargo.lower()},", 1)


def _personalizar(e, plan):
    """Con IA y una vacante o tecnologías: cambia hasta 3 preguntas técnicas por otras pensadas para esa vacante."""
    if not _hay_ia() or not (e.vacante.strip() or e.tecnologias):
        return plan, False
    tecnicas = [i for i, q in enumerate(plan) if q["tipo"] == "tecnica"]
    if not tecnicas:
        return plan, False
    rol = E.ROLES[e.rol][1]
    prompt = (f"Cargo: {rol}. Nivel: {E.NIVELES[e.nivel][0]}. Tecnologías: {', '.join(e.tecnologias) or 'no indicadas'}.\n"
              f"Descripción de la vacante (puede estar vacía):\n{e.vacante[:3000]}\n\n"
              f"Escribe {len(tecnicas[:3])} preguntas técnicas de entrevista REALES para esta vacante, como las haría un líder "
              "técnico, del nivel indicado (ni muy fáciles ni imposibles). Responde SOLO un JSON: una lista de objetos con "
              '"texto" (la pregunta), "claves" (5 a 8 palabras o raíces cortas que una buena respuesta debería mencionar, en '
              'minúsculas y sin tildes), "modelo" (respuesta modelo de 2 a 4 frases) y "consejo" (1 frase).')
    try:
        datos = _json_de(_ia(prompt, _sistema(e), tokens=1600, temperatura=0.5, timeout=35))
    except Exception as x:   # noqa: BLE001 — sin IA se usa el banco
        current_app.logger.info("Entrevista: no se personalizó (%s)", x)
        return plan, False
    if not isinstance(datos, list):
        return plan, False
    cambiadas = 0
    for i, d in zip(tecnicas[:3], datos):
        if isinstance(d, dict) and isinstance(d.get("texto"), str) and len(d["texto"]) > 15:
            plan[i] = {"id": f"ia_{i}", "tipo": "tecnica", "texto": d["texto"][:600], "nivel": e.nivel, "repregunta": None,
                       "claves": [E._plano(c)[:30] for c in (d.get("claves") or []) if isinstance(c, str)][:8],
                       "modelo": str(d.get("modelo") or "")[:900], "consejo": str(d.get("consejo") or "")[:300]}
            cambiadas += 1
    return plan, cambiadas > 0


def _escuchar(e, q, texto, local):
    """Codi ESCUCHA de verdad: lee lo que dijiste (escrito o dictado por voz) y reacciona a eso, como un entrevistador real.
    Devuelve (repregunta o None, reacción corta o None). Con IA en una sola llamada rápida; sin IA, lo de siempre."""
    if not texto.strip():
        return None, None
    if not _hay_ia():
        return _repregunta(e, q, texto, local), None
    hechas = sum(1 for x in e.plan if x.get("tipo") == "repregunta")
    puede = hechas < MAX_REPREGUNTAS and q["tipo"] in ("presentacion", "conductual", "tecnica", "situacional", "repregunta")
    antes = "\n".join(f"- P: {r.get('pregunta', '')[:140]}\n  R: {str(r.get('respuesta') or '')[:300]}" for r in list(e.respuestas)[-4:]
                      if r.get("tipo") != "codigo" and str(r.get("respuesta") or "").strip())
    prompt = (f"Cargo: {E.ROLES.get(e.rol, ('', e.rol))[1]} · nivel {E.NIVELES[e.nivel][0]}."
              f"{' Tecnologías: ' + ', '.join(e.tecnologias) + '.' if e.tecnologias else ''}\n"
              + (f"Lo que el candidato ya contó en esta entrevista (úsalo: no le preguntes algo que ya respondió y conecta con lo que dijo):\n{antes}\n" if antes else "")
              + f"Pregunta que hiciste: {q['texto']}\nLo que respondió el candidato: «{texto[:3000]}»\n\n"
              "Lee TODA la respuesta: si mencionó varias cosas (proyectos, tecnologías, cifras, personas), tenlas en cuenta todas. "
              "Si el candidato te hizo una pregunta a ti, respóndela en una frase dentro de «reaccion».\n"
              "OJO: muchas veces responde HABLANDO y el dictado por voz trae errores (palabras mal escritas, sin puntuación, "
              "«java script», «pitón», «ge it»…). Entiende la INTENCIÓN de lo que quiso decir, no castigues errores del dictado.\n"
              "1) «reaccion»: UNA frase corta (máx. 25 palabras) y natural que muestre que lo escuchaste, mencionando algo CONCRETO "
              "que dijo (sin calificarlo con nota, sin dar la respuesta correcta, sin halagos exagerados). Si no respondió la pregunta "
              "o dijo algo que no tiene que ver, dilo con amabilidad.\n"
              + ("2) «repreguntar»: true SOLO si la respuesta es vaga, muy corta, sin ejemplo concreto o con un error técnico importante; "
                 "entonces «pregunta» es UNA repregunta corta (máx. 30 palabras) sobre lo que dijo, como un entrevistador real.\n" if puede else
                 "2) «repreguntar»: false.\n")
              + 'Responde SOLO JSON: {"reaccion": "...", "repreguntar": true|false, "pregunta": "..."}')
    try:
        d = _json_de(_ia(prompt, _sistema(e), tokens=220, temperatura=0.4, timeout=12, rapido=True))
    except Exception:   # noqa: BLE001  (sin cuota o lenta: sigue sin IA)
        d = None
    if not isinstance(d, dict):
        return _repregunta(e, q, texto, local), None
    reaccion = d.get("reaccion") if isinstance(d.get("reaccion"), str) and 3 < len(d["reaccion"]) < 300 else None
    if puede and d.get("repreguntar") and isinstance(d.get("pregunta"), str) and len(d["pregunta"]) > 8:
        return (f"{reaccion} {d['pregunta'][:300]}" if reaccion else d["pregunta"][:300]), None
    return None, reaccion


def _repregunta(e, q, texto, local):
    """¿Codi vuelve a preguntar (como en una entrevista real)? Con IA la escribe; sin IA usa la repregunta del banco."""
    hechas = sum(1 for x in e.plan if x.get("tipo") == "repregunta")
    if hechas >= MAX_REPREGUNTAS or q["tipo"] not in ("presentacion", "conductual", "tecnica", "situacional") or local["palabras"] == 0:
        return None
    if _hay_ia() and local["puntaje"] < 72:
        prompt = (f"Pregunta de la entrevista: {q['texto']}\nRespuesta del candidato: {texto[:2500]}\n\n"
                  "Si la respuesta es vaga, incompleta, sin ejemplo concreto o tiene un error técnico, escribe UNA repregunta corta "
                  "(máx. 30 palabras) para profundizar, como un entrevistador real. Si la respuesta ya es buena, no repreguntes. "
                  'Responde SOLO JSON: {"repreguntar": true|false, "pregunta": "..."}')
        try:
            d = _json_de(_ia(prompt, _sistema(e), tokens=200, temperatura=0.3, timeout=20))
            if isinstance(d, dict):
                if d.get("repreguntar") and isinstance(d.get("pregunta"), str) and len(d["pregunta"]) > 8:
                    return d["pregunta"][:300]
                return None
        except Exception:   # noqa: BLE001
            pass
    if local["puntaje"] < 45:
        return q.get("repregunta") or (E.REPREGUNTA_GENERICA if q["tipo"] in ("conductual", "presentacion") else None)
    return None


def _informe_ia(e, base):
    """Informe detallado escrito por la IA encima del informe local (si falla, queda el local)."""
    if not _hay_ia():
        return base
    lineas = []
    for i, r in enumerate(e.respuestas, 1):
        if r["tipo"] == "codigo":
            lineas.append(f"{i}. [código] {r['pregunta']}\nResultado: pasó {r.get('pasan', 0)} de {r.get('total', 0)} pruebas en "
                          f"{r.get('segundos', 0)} s.\nCódigo ({r.get('lenguaje', '')}):\n{(r.get('respuesta') or '')[:1500]}")
        else:
            lineas.append(f"{i}. [{r['tipo']}] {r['pregunta']}\nRespuesta: {(r.get('respuesta') or '(sin respuesta)')[:1500]}")
    prompt = (f"Cargo: {E.ROLES[e.rol][1]} · Nivel: {E.NIVELES[e.nivel][0]} · Tecnologías: {', '.join(e.tecnologias) or '—'}\n"
              f"Vacante: {e.vacante[:1200] or '—'}\n\nEntrevista:\n" + "\n\n".join(lineas) +
              "\n\nEvalúa como un reclutador técnico real y honesto (no regales notas). Responde SOLO JSON con: "
              '"puntaje" (0-100), "resumen" (2 o 3 frases, de tú), "fortalezas" (lista de 2 a 4 frases), "mejoras" (lista de 2 a 4 '
              'frases concretas y accionables), "competencias" (objeto con comunicacion, tecnica, problemas, codigo, actitud: 0-100 '
              'o null si no aplica) y "preguntas" (lista en el MISMO orden, cada una con "puntaje" 0-100, "comentario" (1 o 2 frases) '
              'y "mejor_respuesta" (cómo la habría respondido un gran candidato, 2 a 4 frases)).')
    try:
        d = _json_de(_ia(prompt, _sistema(e), tokens=3500, temperatura=0.3, timeout=60))
    except Exception as x:   # noqa: BLE001
        current_app.logger.info("Entrevista: informe sin IA (%s)", x)
        return base
    if not isinstance(d, dict):
        return base
    inf = dict(base)
    try:
        if isinstance(d.get("puntaje"), (int, float)):
            inf["puntaje"] = max(0, min(100, int(d["puntaje"])))
        for k in ("resumen",):
            if isinstance(d.get(k), str) and d[k].strip():
                inf[k] = d[k].strip()[:800]
        for k in ("fortalezas", "mejoras"):
            if isinstance(d.get(k), list) and d[k]:
                inf[k] = [str(x)[:300] for x in d[k][:5]]
        if isinstance(d.get("competencias"), dict):
            inf["competencias"] = {k: (max(0, min(100, int(v))) if isinstance(v, (int, float)) else base["competencias"].get(k))
                                   for k, v in d["competencias"].items() if k in E.COMPETENCIAS}
        for p, x in zip(inf["preguntas"], d.get("preguntas") or []):
            if not isinstance(x, dict):
                continue
            if isinstance(x.get("puntaje"), (int, float)) and p["tipo"] != "codigo":
                p["puntaje"] = max(0, min(100, int(x["puntaje"])))
            if isinstance(x.get("comentario"), str) and x["comentario"].strip():
                p["comentario"] = x["comentario"].strip()[:500]
            if isinstance(x.get("mejor_respuesta"), str) and x["mejor_respuesta"].strip():
                p["modelo"] = x["mejor_respuesta"].strip()[:900]
    except (TypeError, ValueError):
        return base
    clave, titulo, _ = E.veredicto(inf["puntaje"])
    inf.update(veredicto=clave, titulo=titulo, ia=True)
    return inf


# -------------------------------------------------------------------------------------------------- apoyo ----
def _aware(dt):
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _cupo(uid):
    if P.es_premium(uid):
        return {"premium": True, "restantes": None, "proxima": None}
    desde = utcnow() - timedelta(days=7)
    hechas = Entrevista.query.filter(Entrevista.usuario_id == uid, Entrevista.creado_en >= desde).order_by(Entrevista.creado_en).all()
    restantes = max(0, GRATIS_POR_SEMANA - len(hechas))
    proxima = _iso(hechas[0].creado_en + timedelta(days=7)) if not restantes and hechas else None
    return {"premium": False, "restantes": restantes, "proxima": proxima}


def _kata_publica(clave, depurar=False):
    from servicios.depurar import DEPURAR
    k = kt.POR_CLAVE[clave]
    malo = DEPURAR.get(clave) if depurar else None
    plantilla = {"python": malo["python"], "javascript": malo["javascript"]} if malo else k["plantilla"]
    return {"clave": k["clave"], "titulo": k["titulo"], "enunciado": k["enunciado"], "funcion": k["funcion"], "plantilla": plantilla, "depurar": bool(malo),
            # en la prueba de software se ve toda la batería de pruebas (como en un pipeline de CI), no hay ocultas
            "ejemplos": [{"args": a, "esperado": r} for a, r in k["ejemplos"] + (k["ocultas"] if malo else [])], "ocultas": 0 if malo else len(k["ocultas"])}


def _iso(dt):
    """Fecha con zona horaria (SQLite la guarda sin zona: es UTC)."""
    from datetime import timezone
    return (dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)).isoformat()


def _resumen(e):
    emoji, rol, _ = E.ROLES.get(e.rol, ("💼", e.rol, ""))
    return {"id": e.id, "rol": e.rol, "rol_nombre": rol, "emoji": emoji, "nivel": E.NIVELES.get(e.nivel, ("", ""))[0], "tipo": E.TIPOS.get(e.tipo, ("", e.tipo))[1],
            "estado": e.estado, "puntaje": e.puntaje, "veredicto": (e.informe or {}).get("titulo"), "fecha": _iso(e.creado_en),
            "preguntas": len([q for q in e.plan if q["tipo"] != "repregunta"]),
            # para «🔁 Repetir» desde el historial (misma configuración)
            "config": {"rol": e.rol, "nivel": e.nivel, "tipo": e.tipo, "duracion": e.duracion, "tecnologias": e.tecnologias or [],
                       "empresa": e.empresa or "", "codigo": bool(e.con_codigo)}}


def _progreso(historial):
    """Cómo vas: notas de las entrevistas terminadas (de la más vieja a la más nueva) y promedio por competencia."""
    terminadas = [h for h in historial if h.estado == "terminada" and h.puntaje is not None]
    notas = [{"id": h.id, "puntaje": h.puntaje, "fecha": _iso(h.creado_en), "rol": E.ROLES.get(h.rol, ("💼", h.rol, ""))[1]}
             for h in reversed(terminadas[:12])]
    acc = {}
    for h in terminadas:
        comp = (h.informe or {}).get("competencias")
        if isinstance(comp, dict):
            for k, v in comp.items():
                if isinstance(v, (int, float)) and k in E.COMPETENCIAS:
                    acc.setdefault(k, []).append(v)
    competencias = [{"clave": k, "nombre": E.COMPETENCIAS[k], "nota": round(sum(v) / len(v))} for k, v in acc.items()]
    competencias.sort(key=lambda c: -c["nota"])
    tendencia = None
    if len(notas) >= 2:
        ult = [n["puntaje"] for n in notas[-3:]]
        ant = [n["puntaje"] for n in notas[:-3]] or [notas[0]["puntaje"]]
        tendencia = round(sum(ult) / len(ult) - sum(ant) / len(ant))
    return {"notas": notas, "competencias": competencias, "tendencia": tendencia, "terminadas": len(terminadas),
            "aprobadas": sum(1 for h in terminadas if h.puntaje >= 80)}


def _publico(e, transicion=None):
    d = _resumen(e)
    principales = [q for q in e.plan if q["tipo"] != "repregunta"]
    d.update(total=len(principales), respondidas=len([r for r in e.respuestas if r["tipo"] != "repregunta"]), con_ia=e.con_ia,
             entrevistador=dict(zip(("nombre", "cargo", "personaje"), E.entrevistador_de(e))),
             transicion=transicion, inicio=_iso(e.creado_en), tecnologias=e.tecnologias, empresa=e.empresa, con_codigo=e.con_codigo)
    if e.estado == "en_curso" and e.actual < len(e.plan):
        q = e.plan[e.actual]
        num = len([x for x in e.plan[: e.actual + 1] if x["tipo"] != "repregunta"])
        d["pregunta"] = {"n": num, "tipo": q["tipo"], "texto": q["texto"], "consejo": None,
                         "cierre": q["tipo"] == "cierre" or str(q.get("id", "")).startswith("cierre_mas"),
                         "kata": _kata_publica(q["kata"], q.get("depurar")) if q["tipo"] == "codigo" else None}
    if e.estado == "terminada":
        d["informe"] = e.informe
    return d


def _mia(eid):
    e = db.session.get(Entrevista, eid)
    if not e or e.usuario_id != current_user.id or e.borrada:
        return None
    return e


# --------------------------------------------------------------------------------------------------- rutas ----
@bp.get("/api/entrevistas/opciones")
@login_required
def opciones():
    historial = Entrevista.query.filter_by(usuario_id=current_user.id, borrada=False).order_by(Entrevista.creado_en.desc()).limit(30).all()
    terminadas = [h.puntaje for h in historial if h.estado == "terminada" and h.puntaje is not None]
    return jsonify(roles=[{"clave": k, "emoji": v[0], "nombre": v[1], "texto": v[2]} for k, v in E.ROLES.items()],
                   niveles=[{"clave": k, "nombre": v[0], "texto": v[1]} for k, v in E.NIVELES.items()],
                   tipos=[{"clave": k, "emoji": v[0], "nombre": v[1], "texto": v[2]} for k, v in E.TIPOS.items()],
                   duraciones=[{"clave": k, "nombre": v[0], "preguntas": v[1]} for k, v in E.DURACIONES.items()],
                   cupo=_cupo(current_user.id), ia=_hay_ia(), historial=[_resumen(h) for h in historial],
                   mejor=max(terminadas) if terminadas else None, promedio=round(sum(terminadas) / len(terminadas)) if terminadas else None,
                   progreso=_progreso(historial))


@bp.get("/api/hoja-de-vida/")
@login_required
def hoja_de_vida():
    from models import HojaDeVida
    h = db.session.get(HojaDeVida, current_user.id)
    return jsonify(tiene=bool(h and h.texto.strip()), texto=h.texto if h else "", archivo=h.archivo if h else "",
                   analisis=h.analisis if h else None, actualizado=h.actualizado.isoformat() if h and h.actualizado else None, ia=_hay_ia())


@bp.post("/api/hoja-de-vida/")
@login_required
def guardar_hoja_de_vida():
    """Guarda la hoja de vida (texto pegado o archivo PDF / Word / TXT) y la revisa con Codi."""
    from flask import request

    from models import HojaDeVida
    from servicios import hoja_vida as HV
    if too_many(f"hoja-vida:{current_user.id}", 12, 3600):
        return api_error("Revisaste tu hoja de vida muchas veces seguidas. Espera un rato.", 429)
    archivo = request.files.get("archivo")
    nombre = ""
    if archivo:
        datos = archivo.read(5 * 1024 * 1024 + 1)
        if len(datos) > 5 * 1024 * 1024:
            return api_error("El archivo es muy grande (máximo 5 MB).")
        nombre = (archivo.filename or "hoja-de-vida")[:160]
        try:
            texto = HV.extraer_texto(datos, nombre)
        except Exception:  # noqa: BLE001
            return api_error("No pude leer ese archivo. Súbelo en PDF, Word (.docx) o pega el texto.")
        rol = request.form.get("rol", "")
    else:
        data = json_body()
        if isinstance(data, tuple):
            return data
        texto, rol = str(data.get("texto") or ""), str(data.get("rol") or "")
    texto = re.sub(r"[ \t]+", " ", texto).strip()[:20000]
    if len(re.findall(r"\w+", texto)) < 30:
        return api_error("La hoja de vida tiene muy poco texto. Si es un PDF escaneado (una foto), pega el texto.")
    analisis = None
    if _hay_ia():
        try:
            analisis = HV.revisar_ia(texto, rol)
        except Exception as x:  # noqa: BLE001
            current_app.logger.info("Hoja de vida: sin IA (%s)", x)
    analisis = analisis or HV.revision_local(texto)
    h = db.session.get(HojaDeVida, current_user.id) or HojaDeVida(usuario_id=current_user.id)
    h.texto, h.analisis, h.actualizado = texto, analisis, utcnow()
    if nombre:
        h.archivo = nombre
    db.session.add(h)
    db.session.commit()
    return jsonify(tiene=True, texto=texto, archivo=h.archivo, analisis=analisis, actualizado=h.actualizado.isoformat(), ia=_hay_ia())


@bp.delete("/api/hoja-de-vida/")
@login_required
def borrar_hoja_de_vida():
    from models import HojaDeVida
    h = db.session.get(HojaDeVida, current_user.id)
    if h:
        db.session.delete(h)
        db.session.commit()
    return jsonify(ok=True)


@bp.post("/api/entrevistas/")
@login_required
def crear():
    data = json_body()
    if not isinstance(data, dict):
        return data
    rol, tipo, duracion = str(data.get("rol") or ""), str(data.get("tipo") or "completa"), str(data.get("duracion") or "normal")
    try:
        nivel = int(data.get("nivel", 1))
    except (TypeError, ValueError):
        nivel = 1
    if rol not in E.ROLES or tipo not in E.TIPOS or duracion not in E.DURACIONES or nivel not in E.NIVELES:
        return api_error("Elige el cargo, el nivel, el tipo y la duración.")
    if tipo == "codigo" and rol not in E.ROLES_CON_CODIGO:
        tipo = "tecnica"
    if too_many(f"entrevista:{current_user.id}", 10, 3600):
        return api_error("Empezaste muchas entrevistas seguidas. Espera un rato.", 429)
    cupo = _cupo(current_user.id)
    if not cupo["premium"] and cupo["restantes"] <= 0:
        return api_error("Ya usaste tu entrevista gratis de esta semana. Con Premium 👑 practicas todas las que quieras.", 402)
    # Si dejó otra a medias, se marca como abandonada
    for vieja in Entrevista.query.filter_by(usuario_id=current_user.id, estado="en_curso", borrada=False).all():
        vieja.estado = "abandonada"
    tecnologias = [str(t).strip()[:30] for t in (data.get("tecnologias") or []) if str(t).strip()][:10]
    vacante = str(data.get("vacante") or "").strip()[:4000]
    con_codigo = data.get("codigo")
    con_codigo = None if con_codigo is None else bool(con_codigo)
    nombre_emp, desc_emp = E.EMPRESAS.get(rol, ("CódigoCamp Labs", "un equipo de tecnología"))
    empresa = str(data.get("empresa") or "").strip()[:80]
    e = Entrevista(usuario_id=current_user.id, rol=rol, nivel=nivel, tipo=tipo, duracion=duracion, tecnologias=tecnologias,
                   vacante=vacante, empresa=empresa or ("la empresa de la oferta" if vacante else nombre_emp))
    # Lo que ya preguntó en sus últimas entrevistas va al final de la fila: cada entrevista sale distinta
    recientes = (Entrevista.query.filter_by(usuario_id=current_user.id).order_by(Entrevista.id.desc()).limit(6).all())
    evitar = E.vistas_de([v.plan for v in recientes])
    plan = E.armar_plan(rol, nivel, tipo, duracion, semilla=f"{current_user.id}:{utcnow().timestamp()}", codigo=con_codigo, evitar=evitar)
    e.con_codigo = any(q["tipo"] == "codigo" for q in plan)
    if data.get("usar_cv"):   # preguntas sobre SU hoja de vida, justo después de hablar de su proyecto
        from models import HojaDeVida
        from servicios.hoja_vida import preguntas_para_entrevista
        extra = preguntas_para_entrevista(db.session.get(HojaDeVida, current_user.id), nivel)
        if extra:
            pos = next((i + 1 for i, q in enumerate(plan) if q["id"] == "proyecto"), min(2, len(plan)))
            plan = plan[:pos] + extra + plan[pos:]
    plan, con_ia = _personalizar(e, plan)
    e.plan, e.con_ia = plan, con_ia or _hay_ia()
    db.session.add(e)
    db.session.commit()
    quien_soy, cargo, _p = E.entrevistador_de(e)
    quien = empresa or (None if vacante else nombre_emp)
    presenta = (f"Te cuento rápido: en {quien} buscamos un {E.ROLES[rol][1].lower()} de nivel {E.NIVELES[nivel][0].lower()}." if empresa else
                f"Te cuento rápido: esta es una entrevista de práctica en {quien}, una empresa de tecnología inventada por CódigoCamp para que entrenes. "
                f"Buscamos un {E.ROLES[rol][1].lower()} de nivel {E.NIVELES[nivel][0].lower()} para {desc_emp}." if quien else f"Revisé la oferta y buscamos un {E.ROLES[rol][1].lower()} de nivel {E.NIVELES[nivel][0].lower()}.")
    fases = "primero hablamos de ti y de tu experiencia, luego de lo técnico" + (", hacemos una prueba técnica práctica" if e.con_codigo else "") + \
            (" y al final de condiciones" if any(q["tipo"] == "condiciones" for q in e.plan) else "") + ". También tendrás tiempo para hacerme preguntas."
    saludo = f"¡Hola, {current_user.nombre.split()[0]}! Mucho gusto, soy {quien_soy}, {cargo.lower()}. {presenta} La entrevista dura unos {E.DURACIONES[duracion][0]}: {fases}"
    return jsonify(entrevista=_publico(e, saludo)), 201


@bp.get("/api/entrevistas/<int:eid>")
@login_required
def ver(eid):
    e = _mia(eid)
    if not e:
        return api_error("Esa entrevista no existe.", 404)
    return jsonify(entrevista=_publico(e))


def _borrar(e):
    """Borra de verdad lo que la persona respondió. Si es de esta semana, queda una marca vacía solo para que el
    límite gratis (1 por semana) no se pueda saltar borrando y volviendo a empezar."""
    if utcnow() - _aware(e.creado_en) < timedelta(days=7):
        e.borrada = True
        e.respuestas, e.informe, e.plan, e.vacante, e.tecnologias = [], {}, [], "", []
        e.estado = "abandonada" if e.estado == "en_curso" else e.estado
    else:
        db.session.delete(e)


@bp.delete("/api/entrevistas/<int:eid>")
@login_required
def borrar(eid):
    e = _mia(eid)
    if not e:
        return api_error("Esa entrevista no existe.", 404)
    _borrar(e)
    db.session.commit()
    return jsonify(ok=True)


@bp.delete("/api/entrevistas/")
@login_required
def borrar_todas():
    n = 0
    for e in Entrevista.query.filter_by(usuario_id=current_user.id, borrada=False).all():
        _borrar(e)
        n += 1
    db.session.commit()
    return jsonify(ok=True, borradas=n)


def _correr_kata(clave, lenguaje, codigo, solo_ejemplos, todas_visibles=False):
    from rutas.practica import _ejecutar
    k = kt.POR_CLAVE[clave]
    casos = k["ejemplos"] + ([] if solo_ejemplos and not todas_visibles else k["ocultas"])
    visibles = casos if todas_visibles else k["ejemplos"]
    res, err = _ejecutar(lenguaje, codigo, k["funcion"][lenguaje], casos)
    if err:
        return None, err
    r = res["resultados"]
    if r is None:
        return {"pasan": 0, "total": len(casos), "ejemplos": [], "salida": res["salida"]}, None
    nombre = k["funcion"][lenguaje]
    ejemplos = [{"llamada": f"{nombre}({', '.join(json.dumps(a, ensure_ascii=False) for a in args)})", "esperado": esp,
                 "obtenido": r[i][1], "ok": bool(r[i][0])} for i, (args, esp) in enumerate(visibles)]
    return {"pasan": sum(1 for x in r if x[0]), "total": len(casos), "ejemplos": ejemplos, "salida": res["salida"]}, None


@bp.post("/api/entrevistas/<int:eid>/probar")
@login_required
def probar(eid):
    """Durante el reto de código: correr solo los ejemplos (como en una prueba técnica real)."""
    e = _mia(eid)
    if not e or e.estado != "en_curso" or e.actual >= len(e.plan) or e.plan[e.actual]["tipo"] != "codigo":
        return api_error("Ahora no hay un reto de código.", 400)
    data = json_body()
    if not isinstance(data, dict):
        return data
    if too_many(f"entrevista-probar:{current_user.id}", 30, 60):
        return api_error("Vas muy rápido. Espera unos segundos.", 429)
    lenguaje = data.get("lenguaje") if data.get("lenguaje") in ("python", "javascript") else "python"
    q = e.plan[e.actual]
    q["intentos"] = int(q.get("intentos", 0)) + 1
    e.plan = list(e.plan)
    db.session.commit()
    r, err = _correr_kata(q["kata"], lenguaje, str(data.get("codigo") or ""), True, todas_visibles=bool(q.get("depurar")))
    if err:
        return err
    return jsonify(**r)


@bp.post("/api/entrevistas/<int:eid>/responder")
@login_required
def responder(eid):
    e = _mia(eid)
    if not e:
        return api_error("Esa entrevista no existe.", 404)
    if e.estado != "en_curso" or e.actual >= len(e.plan):
        return api_error("Esta entrevista ya terminó.", 400)
    data = json_body()
    if not isinstance(data, dict):
        return data
    if too_many(f"entrevista-resp:{current_user.id}", 40, 60):
        return api_error("Vas muy rápido. Espera unos segundos.", 429)
    q = e.plan[e.actual]
    segundos = max(0, min(7200, int(data.get("segundos") or 0))) if str(data.get("segundos") or "0").isdigit() else 0
    saltar = bool(data.get("saltar"))
    reg = {"pregunta": q["texto"], "tipo": q["tipo"], "segundos": segundos, "modelo": q.get("modelo", ""), "consejo": q.get("consejo", "")}
    transicion = random.choice(E.TRANSICIONES)
    extra = None
    if q["tipo"] == "codigo":
        lenguaje = data.get("lenguaje") if data.get("lenguaje") in ("python", "javascript") else "python"
        codigo = str(data.get("codigo") or "")[:50_000]
        if saltar or not codigo.strip():
            reg.update(respuesta="", puntaje=0, pasan=0, total=len(kt.POR_CLAVE[q["kata"]]["ejemplos"]) + len(kt.POR_CLAVE[q["kata"]]["ocultas"]),
                       lenguaje=lenguaje, notas=["No entregaste el reto de código."])
        else:
            r, err = _correr_kata(q["kata"], lenguaje, codigo, False)
            if err:
                return err
            puntaje = E.evaluar_codigo(r["pasan"], r["total"], segundos, int(q.get("intentos", 0)))
            reg.update(respuesta=codigo, lenguaje=lenguaje, pasan=r["pasan"], total=r["total"], puntaje=puntaje,
                       notas=[f"Pasó {r['pasan']} de {r['total']} pruebas (incluidas las ocultas)."], faltan=[])
            if q.get("depurar"):
                from servicios.depurar import DEPURAR
                if codigo.strip() == DEPURAR[q["kata"]][lenguaje].strip():
                    puntaje = 0
                    reg.update(puntaje=0, notas=["Entregaste el código sin cambios: el error sigue ahí."])
                reg["depurar"] = True
            transicion = "¡Funciona con todas las pruebas! Bien hecho." if r["pasan"] == r["total"] else \
                f"Tu código pasó {r['pasan']} de {r['total']} pruebas. Lo revisaremos al final."
        reg["kata"] = q["kata"]
        if q.get("depurar"):
            reg["depurar"] = True
    else:
        texto = "" if saltar else str(data.get("texto") or "").strip()[:6000]
        if not saltar and E.pide_repetir(texto):
            # «¿Me repites la pregunta?»: no cuenta como respuesta; Codi la repite con otras palabras si puede
            otra = q["texto"]
            variantes = E.VARIANTES.get(q.get("id"), [])
            if len(variantes) > 1:
                otra = random.choice([v for v in variantes if v != q["texto"]] or variantes)
            db.session.commit()
            return jsonify(entrevista=_publico(e, f"Claro, te la repito: {otra}"))
        es_cierre = q["tipo"] == "cierre" or str(q.get("id", "")).startswith("cierre_mas")
        if es_cierre and not saltar:
            return _cierre(e, q, reg, texto)
        local = E.evaluar_respuesta(q, texto)
        reg.update(respuesta=texto, puntaje=local["puntaje"], notas=local["notas"], faltan=local["faltan"])
        if saltar:
            reg["notas"] = ["Saltaste esta pregunta."]
            transicion = "Está bien, pasemos a la siguiente."
        else:
            extra, reaccion = _escuchar(e, q, texto, local)
            if reaccion:
                transicion = reaccion
    e.respuestas = list(e.respuestas) + [reg]
    plan = list(e.plan)
    if extra:
        plan.insert(e.actual + 1, {"id": f"re_{e.actual}", "tipo": "repregunta", "texto": extra, "claves": q.get("claves", []), "nivel": e.nivel,
                                   "modelo": q.get("modelo", ""), "consejo": q.get("consejo", ""), "repregunta": None})
        transicion = None
    e.plan = plan
    e.actual += 1
    if e.actual >= len(e.plan):
        return _terminar(e)
    db.session.commit()
    return jsonify(entrevista=_publico(e, transicion))


@bp.post("/api/entrevistas/<int:eid>/terminar")
@login_required
def terminar(eid):
    e = _mia(eid)
    if not e:
        return api_error("Esa entrevista no existe.", 404)
    if e.estado == "terminada":
        return jsonify(entrevista=_publico(e))
    if not e.respuestas:
        e.estado = "abandonada"
        db.session.commit()
        return jsonify(entrevista=_publico(e))
    return _terminar(e)


OTRA_PREGUNTA = ["¿Tienes alguna otra pregunta?", "¿Hay algo más que quieras saber?", "¿Alguna otra duda sobre el cargo o el equipo?"]


def _responder_candidato(e, texto):
    """El entrevistador responde lo que el candidato preguntó sobre el cargo o la empresa (con IA si hay; si no, respuestas típicas)."""
    nombre, cargo, _p = E.entrevistador_de(e)
    empresa = e.empresa or "la empresa"
    if _hay_ia():
        prompt = (f"Eres {nombre}, {cargo.lower()} de {empresa} (empresa de tecnología en Latinoamérica). Estás al final de una entrevista para "
                  f"{E.ROLES.get(e.rol, ('', e.rol))[1]} de nivel {E.NIVELES[e.nivel][0]}."
                  f"{' Tecnologías del cargo: ' + ', '.join(e.tecnologias) + '.' if e.tecnologias else ''}\n"
                  f"El candidato te preguntó: «{texto[:1200]}»\n\n"
                  "Respóndele TODAS sus preguntas como lo haría un entrevistador real y amable: natural, hablado, en español de «tú», "
                  "de 2 a 3 frases por pregunta (máx. 110 palabras en total). Si pregunta por salario, di que recursos humanos comparte la "
                  "propuesta si avanza (sin inventar cifras). Si es una empresa de práctica, responde como si fuera real. No hagas preguntas "
                  "de vuelta. Responde SOLO un JSON: {\"respuesta\": \"...\"}")
        try:
            d = _json_de(_ia(prompt, _sistema(e), tokens=400, temperatura=0.6, timeout=15, rapido=True))
            r = str((d or {}).get("respuesta") or "").strip()
            if len(r) > 20:
                return r[:900]
        except Exception as x:  # noqa: BLE001
            current_app.logger.info("Entrevista: respuesta al candidato sin IA (%s)", x)
    return E.responder_candidato_local(texto, e.rol, e.tecnologias, e.empresa)


def _cierre(e, q, reg, texto):
    """«¿Tienes preguntas para nosotros?»: si preguntas algo, el entrevistador te responde y te deja preguntar otra cosa (hasta 2
    veces más); si ya no tienes preguntas, se despide."""
    pregunta = bool(texto.strip()) and E.es_pregunta_candidato(texto) and not E.no_mas_preguntas(texto)
    if q["tipo"] == "cierre":
        local = E.evaluar_respuesta(q, texto)
        reg.update(respuesta=texto, puntaje=local["puntaje"], notas=local["notas"], faltan=local["faltan"])
    respuesta = _responder_candidato(e, texto) if pregunta else None
    respuestas = list(e.respuestas)
    previa = next((i for i in range(len(respuestas) - 1, -1, -1) if respuestas[i].get("tipo") == "cierre"), None)
    if q["tipo"] != "cierre" and previa is not None:
        # «¿Alguna otra pregunta?» se suma a tu respuesta del cierre (en el informe es una sola conversación)
        r = dict(respuestas[previa])
        r["respuesta"] = f"{r.get('respuesta', '')}\n{texto}".strip()
        if respuesta:
            r["respuesta_empresa"] = f"{r.get('respuesta_empresa') or ''}\n\n{respuesta}".strip()
        if pregunta:
            r["puntaje"] = min(100, (r.get("puntaje") or 0) + 5)
        respuestas[previa] = r
    else:
        if q["tipo"] != "cierre":
            reg.update(respuesta=texto, puntaje=80, notas=[], faltan=[])
        if respuesta:
            reg["respuesta_empresa"] = respuesta
        respuestas.append(reg)
    e.respuestas = respuestas
    plan = list(e.plan)
    rondas = sum(1 for x in plan if str(x.get("id", "")).startswith("cierre_mas"))
    if respuesta and rondas < 2 and e.actual + 1 >= len(plan):
        plan.insert(e.actual + 1, {"id": f"cierre_mas_{rondas + 1}", "tipo": "repregunta", "texto": OTRA_PREGUNTA[rondas % len(OTRA_PREGUNTA)],
                                   "claves": [], "nivel": e.nivel,
                                   "modelo": "«Sí: ¿cómo miden el éxito en los primeros meses?» o «No, me quedó todo claro. ¡Muchas gracias por la oportunidad!»", "consejo": "Si ya no tienes más preguntas, agradece y despídete con energía.",
                                   "repregunta": None})
    e.plan = plan
    e.actual += 1
    if e.actual >= len(e.plan):
        return _terminar(e, antes=respuesta)
    db.session.commit()
    return jsonify(entrevista=_publico(e, respuesta or "¡Perfecto, gracias!"))


def _terminar(e, antes=None):
    # Lo que quedó sin responder cuenta como no respondido
    resp = list(e.respuestas)
    for q in e.plan[e.actual:]:
        if q["tipo"] != "repregunta":
            resp.append({"pregunta": q["texto"], "tipo": q["tipo"], "respuesta": "", "puntaje": 0, "notas": ["No llegaste a esta pregunta."],
                         "faltan": [], "modelo": q.get("modelo", ""), "consejo": q.get("consejo", ""), "segundos": 0})
    e.respuestas = resp
    base = E.informe_local({"respuestas": resp})
    e.informe = _informe_ia(e, base)
    e.puntaje = e.informe["puntaje"]
    e.estado, e.terminado_en, e.actual = "terminada", utcnow(), len(e.plan)
    db.session.commit()
    from models import User
    nombre = ((db.session.get(User, e.usuario_id).nombre or "").split() or [""])[0]
    quien, _cargo, _p = E.entrevistador_de(e)
    mejor = E.lo_mejor_de(resp)
    partes = [antes] if antes else []
    partes.append(f"Bueno, {nombre}, eso es todo por hoy. Muchas gracias por tu tiempo y por la conversación."
                  + (f" {mejor}" if mejor else "")
                  + f" En {e.empresa or 'la empresa'} revisaremos todas las entrevistas esta semana y te escribiremos con los siguientes pasos."
                  + f" Fue un gusto conocerte. ¡Que tengas un excelente día! Te saluda {quien}.")
    partes.append("Como esto es una práctica, tu informe ya está listo: la nota, lo que hiciste bien y qué mejorar.")
    despedida = " ".join(partes)
    return jsonify(entrevista=_publico(e, despedida))
