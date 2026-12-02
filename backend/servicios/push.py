"""Notificaciones push (Web Push con VAPID): llegan al celular o al computador aunque CódigoCamp esté cerrado.

· Las claves VAPID se crean solas la primera vez y se guardan en almacen_archivos/_push/vapid.json (NO borrar esa carpeta:
  si cambian, las suscripciones viejas dejan de funcionar). También se pueden poner en .env: VAPID_PRIVADA y VAPID_PUBLICA.
· Cada 10 minutos se revisa a quién avisar, a la hora a la que suele practicar (hora_habitual) y en su zona horaria:
    🔥 racha en peligro · 🧠 preguntas para repasar · 🏆 la liga termina hoy. Una de cada tipo por día como máximo.
· PUSH=0 en .env lo apaga.
"""
import base64
import hashlib
import json
import logging
import os
import threading
import time

log = logging.getLogger(__name__)
_claves = None


def _carpeta(app):
    base = app.config.get("ALMACEN_ARCHIVOS") or os.path.join(os.path.dirname(os.path.dirname(__file__)), "almacen_archivos")
    d = os.path.join(base, "_push")
    os.makedirs(d, exist_ok=True)
    return d


def claves(app):
    """(privada_pem, publica_base64url). La pública es la applicationServerKey del navegador."""
    global _claves
    if _claves:
        return _claves
    priv, pub = os.getenv("VAPID_PRIVADA"), os.getenv("VAPID_PUBLICA")
    if priv and pub:
        _claves = (priv.replace("\\n", "\n"), pub)
        return _claves
    ruta = os.path.join(_carpeta(app), "vapid.json")
    if os.path.exists(ruta):
        with open(ruta, encoding="utf-8") as f:
            d = json.load(f)
        _claves = (d["privada"], d["publica"])
        return _claves
    from cryptography.hazmat.primitives import serialization
    from py_vapid import Vapid01
    v = Vapid01()
    v.generate_keys()
    privada = v.private_pem().decode()
    crudo = v.public_key.public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    publica = base64.urlsafe_b64encode(crudo).decode().rstrip("=")
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump({"privada": privada, "publica": publica}, f)
    _claves = (privada, publica)
    return _claves


def huella(endpoint):
    return hashlib.sha256(endpoint.encode()).hexdigest()


def enviar(app, usuario_id, titulo, cuerpo, url="/pages/inicio.html", etiqueta="codigocamp", accion=""):
    """Manda la notificación a todos los dispositivos de la persona. Devuelve cuántos la recibieron."""
    from models import SuscripcionPush, db
    try:
        from pywebpush import WebPushException, webpush
    except ImportError:
        log.warning("Falta pywebpush (pip install -r requirements.txt): no se envían notificaciones.")
        return 0
    privada, _pub = claves(app)
    correo = app.config.get("MAIL_USERNAME") or os.getenv("MAIL_USERNAME") or "admin@codigocamp.app"
    datos = json.dumps({"titulo": titulo, "cuerpo": cuerpo, "url": url, "etiqueta": etiqueta, "accion": accion or ""})
    enviados = 0
    for s in SuscripcionPush.query.filter_by(usuario_id=usuario_id).all():
        try:
            webpush({"endpoint": s.endpoint, "keys": {"p256dh": s.p256dh, "auth": s.auth}}, datos,
                    vapid_private_key=privada, vapid_claims={"sub": f"mailto:{correo}"}, ttl=6 * 3600, timeout=10)
            enviados += 1
        except WebPushException as e:
            codigo = getattr(getattr(e, "response", None), "status_code", None)
            if codigo in (404, 410):          # el navegador ya no existe o quitó el permiso
                db.session.delete(s)
            else:
                log.info("Push falló (%s): %s", codigo, e)
        except Exception as e:  # noqa: BLE001 - un dispositivo caído no detiene a los demás
            log.info("Push falló: %s", e)
    db.session.commit()
    return enviados


def _ya(usuario_id, tipo, hoy):
    from models import AvisoEnviado, db
    if AvisoEnviado.query.filter_by(usuario_id=usuario_id, tipo=tipo, fecha=hoy).first():
        return True
    db.session.add(AvisoEnviado(usuario_id=usuario_id, tipo=tipo, fecha=hoy))
    db.session.commit()
    return False


def revisar(app, ahora_fn=None):
    """Una pasada: decide a quién avisar ahora (servicios/notificaciones.py). Devuelve [(usuario_id, tipo)] de lo enviado."""
    from models import Profile, SuscripcionPush, db
    from servicios.notificaciones import pendientes
    from servicios.zona import ahora_de
    enviados = []
    ids = [u for (u,) in db.session.query(SuscripcionPush.usuario_id).distinct().all()]
    for uid in ids:
        p = Profile.query.filter_by(usuario_id=uid).first()
        if not p:
            continue
        ahora = (ahora_fn or ahora_de)(p)
        avisos = pendientes(p, ahora, canal="push")
        db.session.commit()
        for x in avisos:
            if enviar(app, uid, x["titulo"], x["cuerpo"], x["url"], x["tipo"], x.get("accion", "")):
                enviados.append((uid, x["tipo"]))
    return enviados


def avisar_premium(app, ahora=None):
    """Premium por vencer (3 días antes) y vencido (una vez): notificación y correo. Lo que pasa al vencer se explica
    en el aviso: nada se borra; vuelven los límites gratis."""
    from datetime import timedelta
    from models import Profile, User, utcnow
    from servicios import premium
    if not premium.activo():
        return []
    ahora = ahora or utcnow()
    hechos = []
    filas = Profile.query.filter(Profile.premium_hasta.isnot(None), Profile.premium_hasta > ahora - timedelta(days=2),
                                 Profile.premium_hasta < ahora + timedelta(days=3)).all()
    for p in filas:
        hasta = p.premium_hasta if p.premium_hasta.tzinfo else p.premium_hasta.replace(tzinfo=ahora.tzinfo)
        if hasta > ahora:
            tipo, titulo = "premium-pronto", "👑 Tu Premium termina pronto"
            dias = max(1, (hasta - ahora).days)
            cuerpo = f"Te quedan {dias} día{'s' if dias != 1 else ''}. Renuévalo para no perder Codi sin límites, vidas infinitas y tus 5 GB."
        else:
            tipo, titulo = "premium-fin", "👑 Tu Premium terminó"
            cuerpo = "No se borró nada: tus proyectos, diamantes y equipos siguen ahí. Vuelven los límites gratis (1 GB, Codi 50 cada 5 h). Renuévalo cuando quieras."
        try:
            from servicios.notificaciones import ajustes_de
            if not ajustes_de(p.usuario_id).premium:
                continue
        except Exception:  # noqa: BLE001
            pass
        if _ya(p.usuario_id, tipo, hasta.date()):
            continue
        enviar(app, p.usuario_id, titulo, cuerpo, "/pages/premium.html", tipo)
        try:
            from servicios.correo import _url_sitio, enviar as correo, plantilla, smtp_configurado
            u = User.query.get(p.usuario_id)
            if u and smtp_configurado(app):
                correo(u.email, titulo, plantilla(titulo, [cuerpo], boton=("Ver Premium", f"{_url_sitio() or ''}/pages/premium.html")))
        except Exception:  # noqa: BLE001
            pass
        hechos.append((p.usuario_id, tipo))
    return hechos


def salvarrachas_al_dia():
    """Gasta los salvarrachas de quien dejó pasar un día sin practicar (aunque no abra la página ni tenga avisos)."""
    from datetime import date
    from models import Profile, db
    from servicios.racha import aplicar_salvarrachas
    from servicios.zona import hoy_de
    n = 0
    limite = date.today()   # cualquiera que no haya practicado hoy (la zona de cada persona decide)
    for p in Profile.query.filter(Profile.salvarrachas > 0, Profile.racha_actual > 0, Profile.ultima_actividad.isnot(None),
                                  Profile.ultima_actividad < limite).all():
        n += len(aplicar_salvarrachas(p, hoy_de(p)))
    db.session.commit()
    return n


def iniciar(app):
    if os.getenv("PUSH", "1") == "0" or app.config.get("TESTING"):
        return

    def bucle():
        time.sleep(60)
        while True:
            try:
                with app.app_context():
                    salvarrachas_al_dia()
                    revisar(app)
                    avisar_premium(app)
            except Exception:  # noqa: BLE001
                log.exception("Revisión de notificaciones falló")
            time.sleep(600)

    threading.Thread(target=bucle, daemon=True, name="notificaciones").start()
