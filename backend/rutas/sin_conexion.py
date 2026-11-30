"""Modo sin conexión: descargar las próximas lecciones del curso y sincronizar lo que hiciste sin internet.

  GET  /api/sin-conexion/paquete?cantidad=15   las próximas lecciones con lo necesario para corregir en el dispositivo
  POST /api/sin-conexion/sincronizar           las lecciones hechas sin conexión: se vuelven a corregir aquí y se dan
                                                XP, diamantes, racha y desafíos como si las hubieras hecho conectado.
Es un beneficio Premium (con Premium apagado, todos lo tienen). Sin conexión no se gastan vidas.
Los retos que necesitan ejecutar código (Python, Java…) no se descargan: necesitan el servidor.
"""
import base64
import json
from datetime import datetime

from flask import Blueprint, jsonify
from flask_login import current_user, login_required

from models import Challenge, CompletedLevel, Level, Section, Stage, db
from servicios import premium as P
from servicios.perfil import get_profile
from servicios.retos import allowed_level, challenge_item, evaluar_respuesta, level_challenges
from utilidades import api_error, json_body, parse_integer, too_many

bp = Blueprint("sin_conexion", __name__)

_HECHAS = {}          # (usuario, id de la lección en el dispositivo) -> cuándo: una lección no se guarda dos veces
_HECHAS_LOCK = __import__("threading").Lock()
TIPOS_OFFLINE = ("opcion", "completar", "error", "ordenar", "parejas", "armar")
MAX_LECCIONES = 100


def _clave(ch):
    """Lo que el dispositivo necesita para decir «bien/mal» sin internet (va en base64, no a la vista)."""
    d = ch.datos or {}
    if ch.tipo == "opcion":
        r = ch.respuesta
    elif ch.tipo == "completar":
        r = ch.respuesta.split("|")
    elif ch.tipo == "error":
        r = str(ch.respuesta).strip()
    elif ch.tipo == "ordenar":
        r = d.get("piezas", [])
    elif ch.tipo == "armar":
        r = [str(x) for x in d.get("solucion", [])]
    else:
        r = None
    _, correcta = evaluar_respuesta(ch, {})
    texto = json.dumps({"r": r, "c": correcta, "e": ch.explicacion or ""}, ensure_ascii=False)
    return base64.b64encode(texto.encode("utf-8")).decode()


def _niveles_del_curso(curso_id):
    return (Level.query.join(Section, Section.id == Level.seccion_id).join(Stage, Stage.id == Section.etapa_id)
            .filter(Stage.curso_id == curso_id, Level.tipo.in_(("leccion", "practica")))
            .order_by(Stage.orden, Section.orden, Level.orden).all())


@bp.get("/api/sin-conexion/paquete")
@login_required
def paquete():
    if not P.es_premium(current_user.id):
        return api_error("Las lecciones sin conexión son parte de Premium 👑.", 402)
    from flask import request
    cantidad = min(max(parse_integer(request.args.get("cantidad"), 15), 1), MAX_LECCIONES)
    if too_many(f"offline:{current_user.id}", 10, 600):
        return api_error("Descargaste varias veces seguidas. Espera unos minutos.", 429)
    perfil = get_profile(current_user)
    curso = perfil.curso_actual
    if not curso:
        return api_error("Primero elige un curso en Configuración.")
    hechos = {c.nivel_id for c in CompletedLevel.query.filter_by(usuario_id=current_user.id)}
    niveles = _niveles_del_curso(curso.id)
    inicio = next((i for i, lv in enumerate(niveles) if lv.id not in hechos and allowed_level(current_user, lv)), None)
    if inicio is None:
        inicio = next((i for i, lv in enumerate(niveles) if lv.id not in hechos), 0)
    lecciones = []
    for lv in niveles[inicio:]:
        if len(lecciones) >= cantidad:
            break
        retos = [c for c in level_challenges(lv) if c.tipo in TIPOS_OFFLINE]
        if len(retos) < 3:
            continue
        lecciones.append({"nivel": {"id": lv.id, "titulo": lv.titulo, "xp": lv.xp, "tipo": lv.tipo, "seccion": lv.seccion.titulo, "etapa": lv.seccion.etapa.titulo},
                          "retos": [{**challenge_item(c), "clave": _clave(c)} for c in retos]})
    db.session.commit()
    return jsonify(curso={"slug": curso.slug, "nombre": curso.nombre, "color": curso.color}, lecciones=lecciones,
                   descargado=datetime.utcnow().isoformat() + "Z", usuario=current_user.id)


CARPETAS_APP = ("pages", "js", "css", "img", "vendor", "widgets", "sonidos", "audio", "fonts")
SALTAR = (".map", ".md", ".py", ".txt")


@bp.get("/api/sin-conexion/app")
@login_required
def archivos_app():
    """Todo CódigoCamp sin conexión (Premium con la app instalada): la lista de archivos de la interfaz para guardarlos
    en el dispositivo. Cambia la «version» cuando cambia algún archivo, así la app sabe cuándo actualizarse."""
    if not P.es_premium(current_user.id):
        return api_error("Usar todo CódigoCamp sin conexión es parte de Premium 👑.", 402)
    import hashlib
    from constantes import FRONTEND
    lista, total, firma = [["/", ""], ["/offline.html", ""], ["/manifest.webmanifest", ""]], 0, hashlib.sha1()
    for carpeta in CARPETAS_APP:
        base = FRONTEND / carpeta
        if not base.is_dir():
            continue
        for f in sorted(base.rglob("*")):
            if not f.is_file() or f.name.startswith(".") or f.suffix.lower() in SALTAR or "tests" in f.parts:
                continue
            tam = f.stat().st_size
            if tam > 40 * 1024 * 1024:
                continue
            ruta = "/" + f.relative_to(FRONTEND).as_posix()
            huella = f"{tam:x}{int(f.stat().st_mtime):x}"
            lista.append([ruta, huella])
            total += tam
            firma.update(f"{ruta}:{huella}".encode())
    return jsonify(archivos=lista, bytes=total, version=firma.hexdigest()[:12],
                   datos=["/api/auth/me/", "/api/progreso/", "/api/desafios/", "/api/widget/", "/api/enganche/inicio/", "/api/liga/", "/api/logros/",
                          "/api/premium/", "/api/trabajo/", "/api/cursos/"])


@bp.post("/api/sin-conexion/sincronizar")
@login_required
def sincronizar():
    """Se corrigen otra vez aquí (lo que dijo el dispositivo no cuenta) y se completan en orden."""
    from rutas.retos import completar_nivel
    from servicios.enganche import anotar_repaso
    from servicios.zona import hoy_de
    data = json_body()
    if not isinstance(data, dict):
        return data
    lista = data.get("lecciones")
    if not isinstance(lista, list) or not lista:
        return api_error("No llegaron lecciones.")
    if too_many(f"offline-sync:{current_user.id}", 30, 600):
        return api_error("Espera un momento antes de sincronizar otra vez.", 429)
    perfil = get_profile(current_user)
    hoy = hoy_de(perfil)
    resultados, xp_total, diamantes = [], 0, 0
    for item in lista[:MAX_LECCIONES]:
        if not isinstance(item, dict):
            continue
        nid = parse_integer(item.get("nivel_id"), 0)
        clave_local = str(item.get("id") or nid)[:40]
        import time
        with _HECHAS_LOCK:
            ahora = time.time()
            for k in [k for k, t in _HECHAS.items() if ahora - t > 172800]:
                _HECHAS.pop(k, None)
            repetida = (current_user.id, clave_local) in _HECHAS
        if repetida:
            resultados.append({"id": clave_local, "estado": "repetida", "motivo": "Ya estaba guardada."})
            continue
        level = db.session.get(Level, nid)
        if not level or level.tipo not in ("leccion", "practica"):
            resultados.append({"id": clave_local, "estado": "error", "motivo": "Ese nivel ya no existe."})
            continue
        if not allowed_level(current_user, level):
            resultados.append({"id": clave_local, "estado": "bloqueado", "motivo": "Aún no desbloqueas ese nivel: completa los anteriores."})
            continue
        respuestas = item.get("respuestas") if isinstance(item.get("respuestas"), list) else []
        fallos, bien = 0, set()
        vistos = set()
        for r in respuestas[:200]:
            if not isinstance(r, dict):
                continue
            ch = db.session.get(Challenge, parse_integer(r.get("reto_id"), 0))
            if not ch or ch.tipo not in TIPOS_OFFLINE:
                continue
            if ch.nivel.seccion.etapa_id != level.seccion.etapa_id:
                continue
            ok, _ = evaluar_respuesta(ch, r)
            vistos.add(ch.id)
            if ok:
                bien.add(ch.id)
            else:
                fallos += 1
            anotar_repaso(perfil, ch, ok, hoy)
        if len(vistos) < 3 or vistos - bien:
            resultados.append({"id": clave_local, "estado": "incompleta", "motivo": "La lección no quedó completa."})
            continue
        with _HECHAS_LOCK:
            if (current_user.id, clave_local) in _HECHAS:
                resultados.append({"id": clave_local, "estado": "repetida", "motivo": "Ya estaba guardada."})
                continue
            _HECHAS[(current_user.id, clave_local)] = time.time()
        r = completar_nivel(current_user, level, fallos, commit=False)
        xp_total += r["xp_ganado"]
        diamantes += r["minerales_ganados"].get("diamante", 0)
        resultados.append({"id": clave_local, "estado": "ok", "xp": r["xp_ganado"], "estrellas": r["estrellas"], "titulo": level.titulo})
    db.session.commit()
    from servicios.perfil import progress
    return jsonify(resultados=resultados, xp=xp_total, diamantes=diamantes, **progress(current_user))
