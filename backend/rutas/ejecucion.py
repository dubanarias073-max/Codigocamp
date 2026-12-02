"""Ejecuta el código de la página Aprende (Java, C, C++, C#, PHP, Go, Rust, Swift, Kotlin, Ruby)."""
import threading
import time

from flask import request, Blueprint, current_app, jsonify
from flask_login import current_user, login_required

from utilidades import api_error, json_body

bp = Blueprint("ejecucion", __name__)


ejecuciones = {}                       # usuario_id -> marcas de tiempo de las últimas ejecuciones
cupo = threading.BoundedSemaphore(6)   # máximo 6 programas a la vez (los que van en línea casi no gastan CPU aquí)


@bp.post("/api/run")
@login_required
def ejecutar_codigo():
    from servicios.ejecutor import ejecutar

    data = json_body()
    if isinstance(data, tuple):
        return data
    ahora = time.monotonic()
    marcas = [t for t in ejecuciones.get(current_user.id, []) if ahora - t < 60]
    if len(marcas) >= 15:
        return api_error("Estás ejecutando muy seguido. Espera un momento.", 429)
    ejecuciones[current_user.id] = marcas + [ahora]
    if not cupo.acquire(timeout=15):
        return api_error("El servidor está ocupado ejecutando otros programas. Inténtalo de nuevo.", 503)
    try:
        archivos = data.get("archivos") if isinstance(data.get("archivos"), list) else None
        from servicios.moderacion import frenar_codigo
        alto = frenar_codigo(data.get("codigo"), archivos, origen=f"ejecutar {str(data.get('lenguaje', ''))[:20]} en el servidor")
        if alto:
            return alto
        interactivo = current_user.id if data.get("interactivo") is True else None
        return jsonify(ejecutar(str(data.get("lenguaje", "")), data.get("codigo"), data.get("entrada") or "", archivos, interactivo_uid=interactivo))
    except ValueError as error:
        return api_error(str(error))
    except Exception as error:
        from servicios.sesiones_ejecucion import SinCupo
        if isinstance(error, SinCupo):
            return api_error(str(error), 429)
        raise
    except Exception:
        current_app.logger.exception("Falló el ejecutor de código.")
        return api_error("No se pudo ejecutar el código.", 500)
    finally:
        cupo.release()


# ------------------------------------- programas interactivos (input, Scanner, scanf…) en el servidor ----
@bp.get("/api/run/<sid>")
@login_required
def salida_interactiva(sid):
    from servicios import sesiones_ejecucion as se
    try:
        desde = max(0, int(request.args.get("desde", 0)))
    except ValueError:
        desde = 0
    try:
        return jsonify(se.leer(sid, current_user.id, desde, 0.05 if current_app.testing else 1.5))
    except KeyError as e:
        return api_error(str(e), 404)


@bp.post("/api/run/<sid>/<accion>")
@login_required
def control_interactivo(sid, accion):
    from servicios import sesiones_ejecucion as se
    data = json_body()
    if isinstance(data, tuple):
        return data
    try:
        if accion == "entrada":
            texto = data.get("texto")
            if not isinstance(texto, str) or len(texto) > 20000:
                return api_error("Entrada no válida.")
            return jsonify(ok=se.escribir(sid, current_user.id, texto))
        if accion == "eof":
            se.cerrar_entrada(sid, current_user.id)
            return jsonify(ok=True)
        if accion == "detener":
            se.detener(sid, current_user.id)
            return jsonify(ok=True)
    except KeyError as e:
        return api_error(str(e), 404)
    return api_error("Acción no válida.", 404)


# ----------------------------------------------- Python con pip de verdad en el servidor ----
cupo_pip = threading.BoundedSemaphore(2)


def _datos():
    data = json_body()
    return data


@bp.post("/api/python/pip")
@login_required
def pip_servidor():
    from servicios import python_servidor as ps

    data = _datos()
    if isinstance(data, tuple):
        return data
    if not cupo_pip.acquire(timeout=30):
        return api_error("El servidor está instalando paquetes para otras personas. Inténtalo en un momento.", 503)
    try:
        if data.get("accion") == "desinstalar":
            return jsonify(ps.desinstalar(current_user.id, data.get("paquetes")))
        return jsonify(ps.instalar(current_user.id, data.get("paquetes")))
    except ValueError as error:
        return api_error(str(error))
    except Exception as error:
        current_app.logger.exception("Falló pip en el servidor.")
        return api_error(f"No se pudo instalar en el servidor: {error}", 500)
    finally:
        cupo_pip.release()


@bp.get("/api/python/pip")
@login_required
def pip_lista():
    from servicios import python_servidor as ps
    return jsonify({"paquetes": ps.lista(current_user.id), "activo": ps.activo()})


@bp.post("/api/python/run")
@login_required
def python_servidor():
    from servicios import python_servidor as ps

    data = _datos()
    if isinstance(data, tuple):
        return data
    ahora = time.monotonic()
    marcas = [t for t in ejecuciones.get(current_user.id, []) if ahora - t < 60]
    if len(marcas) >= 15:
        return api_error("Estás ejecutando muy seguido. Espera un momento.", 429)
    ejecuciones[current_user.id] = marcas + [ahora]
    if not cupo.acquire(timeout=15):
        return api_error("El servidor está ocupado ejecutando otros programas. Inténtalo de nuevo.", 503)
    try:
        from servicios.moderacion import frenar_codigo
        alto = frenar_codigo(None, data.get("archivos"), origen="ejecutar Python en el servidor")
        if alto:
            return alto
        return jsonify(ps.ejecutar(current_user.id, data.get("ruta"), data.get("archivos"),
                                   str(data.get("entrada") or "")[:20_000], data.get("args"), paquetes=data.get("paquetes"), interactivo=data.get("interactivo") is True))
    except ValueError as error:
        return api_error(str(error))
    except Exception:
        current_app.logger.exception("Falló Python en el servidor.")
        return api_error("No se pudo ejecutar el programa en el servidor.", 500)
    finally:
        cupo.release()


# ------------------------------------------------------------------------ Docker ----
cupo_docker = threading.BoundedSemaphore(3)


@bp.get("/api/docker")
@login_required
def docker_estado():
    from servicios import docker_trabajo as dk
    return jsonify(dk.estado())


@bp.post("/api/docker")
@login_required
def docker_orden():
    from servicios import docker_trabajo as dk

    data = _datos()
    if isinstance(data, tuple):
        return data
    if not cupo_docker.acquire(timeout=30):
        return api_error("Docker está ocupado con otras órdenes. Inténtalo en un momento.", 503)
    try:
        archivos = data.get("archivos") if isinstance(data.get("archivos"), list) else None
        from servicios.moderacion import frenar_codigo
        args = data.get("args") if isinstance(data.get("args"), list) else []
        alto = frenar_codigo(None, archivos, origen="Docker en el servidor", comando="docker " + " ".join(str(a) for a in args)[:4000])
        if alto:
            return alto
        return jsonify(dk.ejecutar(current_user.id, data.get("args"), str(data.get("proyecto") or "proyecto"),
                                   archivos, str(data.get("entrada") or "")[:20_000], str(data.get("cwd") or "")))
    except ValueError as error:
        return api_error(str(error))
    except Exception:
        current_app.logger.exception("Falló docker.")
        return api_error("No se pudo ejecutar la orden de Docker.", 500)
    finally:
        cupo_docker.release()


# ------------------------------------------------------------------ detección de errores (sin ejecutar) ----
@bp.post("/api/trabajo/analizar/")
@login_required
def analizar_codigo():
    """Errores y avisos de un archivo de Trabajo (Python, Java, C/C++, Go, PHP, Ruby, Bash, Lua), como los subrayados de un editor profesional."""
    from servicios.analizador import MAX_CODIGO, analizar, lenguaje_de
    from utilidades import too_many
    data = json_body()
    codigo = data.get("codigo")
    ruta = str(data.get("ruta") or "")[:300]
    if not isinstance(codigo, str):
        return api_error("Falta el código.")
    if len(codigo) > MAX_CODIGO:
        return jsonify(problemas=[], aviso="El archivo es muy grande para revisarlo.")
    if too_many(f"analizar:{current_user.id}", 90, 60):
        return jsonify(problemas=None, aviso="Muchas revisiones seguidas; espera un momento.")
    lang = lenguaje_de(ruta, data.get("lenguaje"))
    if not lang:
        return jsonify(problemas=[], lenguaje=None)
    return jsonify(problemas=analizar(codigo, ruta, lang), lenguaje=lang)


# ------------------------------------------------------- servidor de PHP real (php -S) para Trabajo ----
@bp.post("/api/trabajo/php/<accion>")
@login_required
def php_servidor(accion):
    """php -S en el servidor de CódigoCamp: iniciar / sincronizar / pedir / detener (ver servicios/servidores_dev.py)."""
    import base64

    from servicios import servidores_dev as sd
    from utilidades import too_many
    data = json_body()
    uid = current_user.id
    if isinstance(data, tuple):
        return data
    if accion in ("iniciar", "sincronizar"):
        from servicios.moderacion import frenar_codigo
        alto = frenar_codigo(None, data.get("archivos"), origen="servidor PHP")
        if alto:
            return alto
    try:
        if accion == "iniciar":
            if too_many(f"php-iniciar:{uid}", 20, 60):
                return api_error("Espera un momento antes de volver a encender PHP.", 429)
            version = sd.iniciar(uid, data.get("archivos") or [], str(data.get("docroot") or ""), data.get("router") or None)
            return jsonify(ok=True, version=version)
        if accion == "sincronizar":
            sd.sincronizar(uid, data.get("archivos") or [])
            return jsonify(ok=True)
        if accion == "pedir":
            if too_many(f"php-pedir:{uid}", 600, 60):
                return api_error("Demasiadas peticiones seguidas.", 429)
            cuerpo = base64.b64decode(data.get("cuerpo") or "") if data.get("cuerpo") else b""
            estado, cab, datos, log = sd.pedir(uid, str(data.get("metodo") or "GET")[:10], str(data.get("ruta") or "/")[:4000],
                                               [(str(k), str(v)) for k, v in (data.get("cabeceras") or [])[:80]], cuerpo)
            return jsonify(status=estado, headers=cab, cuerpo=sd.b64(datos), log=log)
        if accion == "detener":
            return jsonify(ok=sd.detener(uid))
    except sd.ErrorServidor as e:
        return api_error(str(e), 409)
    return api_error("Acción desconocida.", 404)
