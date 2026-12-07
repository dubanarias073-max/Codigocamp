"""Premium: página de planes, pagos manuales con comprobante y el panel del administrador (interruptor y aprobación).

Datos de pago en backend/.env (NUNCA en el código ni en Git):
  PREMIUM_PLANES="mensual:15000:30,trimestral:39000:90,anual:129000:365"   PREMIUM_MONEDA=COP
  PAGO_TITULAR="Tu nombre"  PAGO_DAVIPLATA=3001234567  PAGO_NEQUI=  PAGO_LLAVE_BREB=  PAGO_BANCO=  PAGO_TIPO_CUENTA=  PAGO_CUENTA=
  PAGO_PAYPAL=  PAGO_INSTRUCCIONES=  PAGO_PASARELA=   (mercadopago | wompi, cuando la tengas)
"""
import io
from pathlib import Path

from flask import Blueprint, current_app, jsonify, request, send_file
from flask_login import current_user, login_required
from sqlalchemy import func

from models import PagoPremium, Profile, User, db, utcnow
from servicios import premium as P
from servicios.admin import requiere_admin
from utilidades import api_error, json_body, parse_integer, too_many

bp = Blueprint("premium", __name__)

FIRMAS = {b"\x89PNG\r\n\x1a\n": ("png", "image/png"), b"\xff\xd8\xff": ("jpg", "image/jpeg"), b"%PDF": ("pdf", "application/pdf")}
MAX_COMPROBANTE = 6 * 1024 * 1024


def _carpeta():
    c = Path(current_app.config["ALMACEN_ARCHIVOS"]) / "_pagos"
    c.mkdir(parents=True, exist_ok=True)
    return c


def _tipo(datos):
    for firma, tipo in FIRMAS.items():
        if datos.startswith(firma):
            return tipo
    if datos[:4] == b"RIFF" and datos[8:12] == b"WEBP":
        return ("webp", "image/webp")
    return None


def _iso(d):
    return d.isoformat() if d else None


def _item(p, con_usuario=False):
    d = {"id": p.id, "plan": p.plan, "dias": p.dias, "monto": p.monto, "moneda": p.moneda, "metodo": p.metodo, "referencia": p.referencia,
         "estado": p.estado, "nota": p.nota, "verificado": p.verificado is not False, "creado": _iso(p.creado_en), "revisado": _iso(p.revisado_en), "comprobante": bool(p.comprobante)}
    if con_usuario:
        u = db.session.get(User, p.usuario_id)
        perfil = Profile.query.filter_by(usuario_id=p.usuario_id).first()
        d["usuario"] = {"id": p.usuario_id, "nombre": u.nombre if u else "¿?", "email": u.email if u else "", "alias": perfil.alias if perfil else None,
                        "hasta": _iso(perfil.premium_hasta) if perfil else None}
    return d


# -------------------------------------------------------------------------------------------- persona ----
@bp.get("/api/premium/")
@login_required
def ver():
    on = P.activo()
    pagos = PagoPremium.query.filter_by(usuario_id=current_user.id).order_by(PagoPremium.id.desc()).limit(20).all()
    return jsonify(estado=P.estado(current_user.id), beneficios=P.BENEFICIOS, planes=P.planes() if on else [], moneda=P.moneda(),
                   metodos=P.metodos() if on else [], instrucciones=P.instrucciones() if on else "", pasarela=P.pasarela() if on else "", al_instante=P.pago_al_instante(),
                   pagos=[_item(p) for p in pagos], ia_gratis=P.ia_gratis(), ia_horas=P.ia_horas(), limites=P.LIMITES_EQUIPO,
                   cupo_ia=None if P.es_premium(current_user.id) else P.cupo_ia(Profile.query.filter_by(usuario_id=current_user.id).first()),
                   diamantes_regalo=P.DIAMANTES_REGALO)


@bp.post("/api/premium/pagos")
@login_required
def nuevo_pago():
    if not P.activo():
        return api_error("Premium no está disponible ahora: ¡todo es gratis para todos! 🎉")
    if too_many(f"pago:{current_user.id}", 8, 3600):
        return api_error("Enviaste varios comprobantes seguidos. Espera un rato.", 429)
    if PagoPremium.query.filter_by(usuario_id=current_user.id, estado="pendiente").count() >= 2:
        return api_error("Ya tienes pagos esperando revisión. Te avisaremos cuando los revisemos.")
    plan = P.plan(request.form.get("plan", ""))
    if not plan:
        return api_error("Elige un plan.")
    metodos = {m["clave"]: m for m in P.metodos()}
    metodo = request.form.get("metodo", "")
    if metodos and metodo not in metodos:
        return api_error("Elige cómo pagaste.")
    referencia = (request.form.get("referencia") or "").strip()[:80]
    archivo = request.files.get("comprobante")
    if not archivo:
        return api_error("Sube el comprobante del pago (captura o PDF).")
    datos, tipo = b"", None
    if archivo:
        datos = archivo.read(MAX_COMPROBANTE + 1)
        if len(datos) > MAX_COMPROBANTE:
            return api_error("El comprobante pesa más de 6 MB.")
        tipo = _tipo(datos)
        if not tipo:
            return api_error("El comprobante debe ser una imagen (PNG, JPG, WEBP) o un PDF.")
    pago = PagoPremium(usuario_id=current_user.id, plan=plan["clave"], dias=plan["dias"], monto=plan["precio"], moneda=P.moneda(),
                       metodo=metodo, referencia=referencia)
    db.session.add(pago)
    db.session.flush()
    if datos:
        nombre = f"{pago.id}.{tipo[0]}"
        (_carpeta() / nombre).write_bytes(datos)
        pago.comprobante = nombre
    monto = f"{plan['precio']:,}".replace(",", ".")
    if not P.pago_al_instante():
        # Por ahora: queda PENDIENTE hasta que el administrador confirme que el dinero llegó (Aprobar en el panel)
        db.session.commit()
        _avisar_admin(pago, f"💳 {current_user.nombre} envió un pago de Premium", f"{plan['nombre']} · {monto} {P.moneda()} · {pago.metodo or ''}. Revisa el comprobante y apruébalo en el panel.")
        return jsonify(pago=_item(pago), pendiente=True), 201
    # PAGO_AL_INSTANTE=1: la persona tiene su Premium ya y el administrador lo revisa después (puede revocarlo)
    perfil = Profile.query.filter_by(usuario_id=current_user.id).first()
    hasta = P.dar_dias(perfil, pago.dias)
    perfil.diamante += P.DIAMANTES_REGALO
    pago.estado, pago.verificado, pago.diamantes, pago.revisado_en = "aprobado", False, P.DIAMANTES_REGALO, utcnow()
    db.session.commit()
    _avisar_admin(pago, f"👑 {current_user.nombre} pagó Premium", f"{plan['nombre']} · {monto} {P.moneda()} · {pago.metodo or ''}. Ya se activó: revísalo en el panel.")
    return jsonify(pago=_item(pago), hasta=hasta.isoformat(), diamantes=P.DIAMANTES_REGALO), 201


def _avisar_admin(pago, titulo, cuerpo):
    """Aviso al administrador: notificación push y correo (si hay SMTP), con quién pagó y el enlace al panel."""
    from servicios.admin import correo_admin
    try:
        from rutas.social import avisar
        u = User.query.filter(func.lower(User.email) == correo_admin().lower()).first()
        if u:
            avisar(u.id, titulo, cuerpo, "/pages/admin.html#premium")
    except Exception:  # noqa: BLE001 - el aviso es opcional
        pass
    try:
        import html as H
        from servicios.correo import _url_sitio, enviar, plantilla, smtp_configurado
        if smtp_configurado():
            quien = H.escape(f"{current_user.nombre} ({current_user.email})")
            html = plantilla(titulo, [f"<b>{quien}</b> compró Premium.", H.escape(cuerpo), f"Referencia: {H.escape(pago.referencia or '—')} · Pago #{pago.id}",
                                      ("Si el comprobante es falso, ábrelo en el panel y pulsa «Revocar»." if P.pago_al_instante() else "Confirma que el dinero llegó y pulsa «Aprobar» (o «Rechazar»).")],
                             boton=("Revisar en el panel", f"{_url_sitio() or ''}/pages/admin.html#premium"))
            enviar(correo_admin(), titulo, html)
    except Exception:  # noqa: BLE001
        pass


@bp.get("/api/premium/pagos/<int:pid>/comprobante")
@login_required
def ver_comprobante(pid):
    from servicios.admin import es_admin, modo_activo
    p = db.session.get(PagoPremium, pid)
    if not p or not p.comprobante or (p.usuario_id != current_user.id and not (es_admin(current_user) and modo_activo())):
        return api_error("No encontramos ese comprobante.", 404)
    ruta = _carpeta() / p.comprobante
    if not ruta.exists():
        return api_error("El archivo del comprobante ya no está.", 404)
    datos = ruta.read_bytes()
    tipo = _tipo(datos) or ("bin", "application/octet-stream")
    resp = send_file(io.BytesIO(datos), mimetype=tipo[1], download_name=p.comprobante)
    resp.headers["Content-Security-Policy"] = "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox"
    return resp


def _cofre_estado(uid, p):
    """¿Ya abriste el cofre de hoy? ¿Te tocan los sobres de esta semana?"""
    from servicios import album as A
    from servicios.zona import hoy_de
    hoy = hoy_de(p)
    sem = f"{hoy.isocalendar()[0]}-{hoy.isocalendar()[1]}"
    u = A.leer(uid, "cofre_premium", {}) or {}
    v = P.cofre_valores()
    return {"hoy": u.get("dia") != hoy.isoformat(), "sobres": u.get("semana") != sem and v["sobres"] > 0, "dia": hoy.isoformat(), "semana": sem,
            "diamantes": v["diamantes"], "polvo": v["polvo"], "n_sobres": v["sobres"]}


@bp.get("/api/premium/cofre")
@login_required
def ver_cofre():
    p = Profile.query.filter_by(usuario_id=current_user.id).first()
    return jsonify(es_premium=P.premium_real(current_user.id), **_cofre_estado(current_user.id, p))


@bp.post("/api/premium/cofre")
@login_required
def abrir_cofre():
    """🎁 Cofre Premium: una vez al día (+diamantes y polvo) y, una vez por semana, sobres de cartas."""
    from servicios import album as A
    if not P.premium_real(current_user.id):
        return api_error("El cofre diario es un beneficio Premium.", 403)
    p = Profile.query.filter_by(usuario_id=current_user.id).with_for_update().first()
    e = _cofre_estado(current_user.id, p)
    if not e["hoy"] and not e["sobres"]:
        return api_error("Ya abriste el cofre de hoy. ¡Vuelve mañana!")
    premio = {"diamantes": 0, "polvo": 0, "sobres": 0}
    if e["hoy"]:
        p.diamante += e["diamantes"]
        A.sumar(current_user.id, "polvo", e["polvo"])
        premio.update(diamantes=e["diamantes"], polvo=e["polvo"])
    if e["sobres"]:
        A.dar_sobres(current_user.id, e["n_sobres"])
        premio["sobres"] = e["n_sobres"]
    A.guardar(current_user.id, "cofre_premium", {"dia": e["dia"], "semana": e["semana"]})
    db.session.commit()
    return jsonify(ok=True, premio=premio, diamante=p.diamante)


@bp.get("/api/premium/cupo-ia")
@login_required
def cupo_ia():
    """Cuántas preguntas a Codi te quedan (para mostrarlo en la página de IA)."""
    if P.es_premium(current_user.id):
        return jsonify(ilimitado=True)
    return jsonify(ilimitado=False, **P.cupo_ia(Profile.query.filter_by(usuario_id=current_user.id).first()))


@bp.post("/api/premium/webhook/<pasarela>")
def webhook(pasarela):
    """Espacio para Mercado Pago / Wompi: cuando configures PAGO_PASARELA se completa aquí (verificar la firma y aprobar)."""
    return api_error("La pasarela de pagos aún no está configurada.", 501)


# ------------------------------------------------------------------------------------------- administrador ----
@bp.get("/api/admin/premium")
@login_required
@requiere_admin
def admin_ver():
    estado = request.args.get("estado", "revisar")
    q = PagoPremium.query
    if estado == "revisar":
        q = q.filter((PagoPremium.estado == "pendiente") | ((PagoPremium.estado == "aprobado") & (PagoPremium.verificado.is_(False))))
    elif estado in ("pendiente", "aprobado", "rechazado"):
        q = q.filter_by(estado=estado)
    pagos = q.order_by(PagoPremium.id.desc()).limit(100).all()
    ahora = utcnow()
    activos = Profile.query.filter(Profile.premium_hasta.isnot(None), Profile.premium_hasta > ahora).order_by(Profile.premium_hasta.desc()).limit(100).all()
    ingresos = dict(db.session.query(PagoPremium.moneda, func.sum(PagoPremium.monto)).filter_by(estado="aprobado").group_by(PagoPremium.moneda).all())
    return jsonify(activo=P.activo(), al_instante=P.pago_al_instante(), planes=P.planes(), moneda=P.moneda(), metodos=[{"nombre": m["nombre"], "icono": m["icono"]} for m in P.metodos()],
                   pasarela=P.pasarela(), pendientes=PagoPremium.query.filter((PagoPremium.estado == "pendiente") | ((PagoPremium.estado == "aprobado") & (PagoPremium.verificado.is_(False)))).count(),
                   pagos=[_item(p, True) for p in pagos], ingresos=ingresos, beneficios=P.BENEFICIOS,
                   premium=[{"id": x.usuario_id, "nombre": (db.session.get(User, x.usuario_id) or User(nombre="¿?")).nombre,
                             "email": (db.session.get(User, x.usuario_id) or User(email="")).email, "alias": x.alias, "hasta": _iso(x.premium_hasta)} for x in activos])


@bp.post("/api/admin/premium/interruptor")
@login_required
@requiere_admin
def admin_interruptor():
    data = json_body()
    if not isinstance(data, dict):
        return data
    P.poner_ajuste("premium_activo", bool(data.get("activo")))
    db.session.commit()
    return jsonify(activo=P.activo())


@bp.post("/api/admin/premium/pagos/<int:pid>/<accion>")
@login_required
@requiere_admin
def admin_revisar(pid, accion):
    p = db.session.get(PagoPremium, pid)
    if not p:
        return api_error("No existe ese pago.", 404)
    data = request.get_json(silent=True) or {}
    if accion not in ("aprobar", "rechazar", "confirmar", "revocar"):
        return api_error("Acción no válida.", 404)
    perfil = Profile.query.filter_by(usuario_id=p.usuario_id).first()
    if accion == "confirmar":          # el pago al instante era real
        p.verificado, p.revisado_por, p.revisado_en = True, current_user.id, utcnow()
        db.session.commit()
        return jsonify(pago=_item(p, True))
    if accion == "revocar":            # comprobante falso: se quitan los días y los diamantes regalados
        if p.estado != "aprobado":
            return api_error("Solo se puede revocar un pago aprobado.")
        from datetime import timedelta
        if perfil.premium_hasta:
            hasta = perfil.premium_hasta - timedelta(days=p.dias)
            perfil.premium_hasta = hasta if hasta.replace(tzinfo=None) > utcnow().replace(tzinfo=None) else None
        perfil.diamante = max(0, perfil.diamante - (p.diamantes or 0))
        p.estado, p.verificado, p.revisado_por, p.revisado_en = "rechazado", True, current_user.id, utcnow()
        p.nota = str(data.get("nota") or "").strip()[:300] or "No pudimos confirmar el pago."
        db.session.commit()
        try:
            from rutas.social import avisar
            avisar(p.usuario_id, "💳 Revisamos tu pago", p.nota, "/pages/premium.html")
        except Exception:  # noqa: BLE001
            pass
        return jsonify(pago=_item(p, True))
    if p.estado != "pendiente":
        return api_error("Ese pago ya fue revisado.")
    if accion == "aprobar":
        hasta = P.dar_dias(perfil, p.dias)
        perfil.diamante += P.DIAMANTES_REGALO
        p.diamantes, p.verificado = P.DIAMANTES_REGALO, True
        p.estado = "aprobado"
        titulo, cuerpo = "👑 ¡Ya eres Premium!", f"Gracias por apoyar CódigoCamp: +{P.DIAMANTES_REGALO} 💎 de regalo. Tu Premium dura hasta el {hasta.strftime('%d/%m/%Y')}."
    else:
        p.estado = "rechazado"
        titulo, cuerpo = "💳 Revisamos tu pago", (str(data.get("nota") or "").strip()[:300] or "No pudimos confirmar el pago. Escríbenos si crees que es un error.")
    p.nota = str(data.get("nota") or "").strip()[:300]
    p.revisado_por, p.revisado_en = current_user.id, utcnow()
    db.session.commit()
    try:
        from rutas.social import avisar
        avisar(p.usuario_id, titulo, cuerpo, "/pages/premium.html")
    except Exception:  # noqa: BLE001
        pass
    return jsonify(pago=_item(p, True))


@bp.post("/api/admin/premium/dar")
@login_required
@requiere_admin
def admin_dar():
    """Regalar o quitar Premium a mano (por ejemplo a quien pagó en efectivo)."""
    data = json_body()
    if not isinstance(data, dict):
        return data
    correo = str(data.get("correo") or "").strip().lower()
    u = User.query.filter(func.lower(User.email) == correo).first()
    if not u:
        return api_error("No hay ninguna cuenta con ese correo.")
    perfil = Profile.query.filter_by(usuario_id=u.id).first()
    dias = parse_integer(data.get("dias"), 0)
    if dias <= 0:
        P.quitar(perfil)
    else:
        P.dar_dias(perfil, min(dias, 3650))
        if data.get("diamantes", True):
            perfil.diamante += P.DIAMANTES_REGALO
    db.session.commit()
    return jsonify(usuario={"nombre": u.nombre, "email": u.email, "hasta": _iso(perfil.premium_hasta)})


# ------------------------------------------------------------------- fondo de pantalla propio (Premium) ----
MAX_FONDO = 12 * 1024 * 1024


def _carpeta_fondos(uid):
    c = Path(current_app.config["ALMACEN_ARCHIVOS"]) / "_fondos" / str(int(uid))
    c.mkdir(parents=True, exist_ok=True)
    return c


def leer_fondo(profile):
    """Profile.fondo = «archivo|oscurecer|activo» → dict (o None)."""
    if not profile or not profile.fondo:
        return None
    partes = (profile.fondo.split("|") + ["", "35", "1"])[:3]
    archivo = partes[0]
    if not archivo or "/" in archivo or ".." in archivo:
        return None
    try:
        oscurecer = max(0, min(80, int(partes[1] or 35)))
    except ValueError:
        oscurecer = 35
    return {"archivo": archivo, "oscurecer": oscurecer, "activo": partes[2] != "0",
            "url": f"/fondo-propio/{profile.usuario_id}/{archivo}"}


def _guardar_fondo(profile, archivo, oscurecer, activo):
    profile.fondo = f"{archivo}|{int(oscurecer)}|{1 if activo else 0}"


def fondo_para_cosmeticos(usuario_id):
    """Clave de fondo para el navegador si la persona tiene su fondo propio puesto (y Premium)."""
    p = Profile.query.filter_by(usuario_id=usuario_id).first()
    f = leer_fondo(p)
    if not f or not f["activo"] or not P.es_premium(usuario_id):
        return None
    return f"propio:{f['url']}|{f['oscurecer']}"


@bp.get("/api/premium/fondo")
@login_required
def ver_fondo():
    p = Profile.query.filter_by(usuario_id=current_user.id).first()
    return jsonify(fondo=leer_fondo(p), puede=P.es_premium(current_user.id))


MAX_CUADROS = 300   # un GIF muy largo se recorta (para que no pese ni trabe el celular)


def _procesar_fondo(datos):
    """Imagen → WebP limpio. Fotos: máx. 2560 px, calidad alta. Animadas: máx. 1280 px y todos sus cuadros con su tiempo."""
    from PIL import Image, ImageOps, ImageSequence
    Image.MAX_IMAGE_PIXELS = 60_000_000
    img = Image.open(io.BytesIO(datos))
    img.verify()
    img = Image.open(io.BytesIO(datos))
    salida = io.BytesIO()
    if getattr(img, "is_animated", False) and getattr(img, "n_frames", 1) > 1:
        cuadros, tiempos = [], []
        for k, cuadro in enumerate(ImageSequence.Iterator(img)):
            if k >= MAX_CUADROS:
                break
            c = cuadro.convert("RGBA")
            c.thumbnail((1280, 1280), Image.LANCZOS)
            cuadros.append(c)
            tiempos.append(max(20, int(cuadro.info.get("duration", img.info.get("duration", 80)) or 80)))
        cuadros[0].save(salida, "WEBP", save_all=True, append_images=cuadros[1:], duration=tiempos, loop=0, quality=86, method=4)
        return salida
    img = ImageOps.exif_transpose(img).convert("RGB")
    img.thumbnail((2560, 2560), Image.LANCZOS)
    img.save(salida, "WEBP", quality=92, method=6)
    return salida


@bp.post("/api/premium/fondo")
@login_required
def subir_fondo():
    """Sube tu propia imagen de fondo. Se vuelve a guardar como WebP (sin datos ocultos ni metadatos, máx. 2560 px).
    Los GIF y WebP animados SIGUEN MOVIÉNDOSE (antes se quedaba solo el primer cuadro)."""
    if not P.es_premium(current_user.id):
        return api_error("Poner tu propio fondo es parte de Premium 👑.", 402)
    if too_many(f"fondo:{current_user.id}", 20, 3600):
        return api_error("Cambiaste el fondo muchas veces seguidas. Espera un rato.", 429)
    f = request.files.get("imagen")
    if not f:
        return api_error("Elige una imagen.")
    datos = f.read(MAX_FONDO + 1)
    if len(datos) > MAX_FONDO:
        return api_error("La imagen pesa más de 12 MB.")
    try:
        salida = _procesar_fondo(datos)
    except Exception:
        return api_error("Ese archivo no es una imagen válida (usa JPG, PNG, WebP o GIF).")
    import secrets
    p = Profile.query.filter_by(usuario_id=current_user.id).first()
    carpeta = _carpeta_fondos(current_user.id)
    nombre = f"{secrets.token_hex(6)}.webp"
    (carpeta / nombre).write_bytes(salida.getvalue())
    for viejo in carpeta.glob("*.webp"):
        if viejo.name != nombre:
            viejo.unlink(missing_ok=True)
    oscurecer = parse_integer(request.form.get("oscurecer"), 10)
    _guardar_fondo(p, nombre, max(0, min(80, oscurecer if oscurecer is not None else 10)), True)
    db.session.commit()
    return jsonify(fondo=leer_fondo(p), cosmetico=fondo_para_cosmeticos(current_user.id))


@bp.post("/api/premium/fondo/ajustes")
@login_required
def ajustes_fondo():
    p = Profile.query.filter_by(usuario_id=current_user.id).first()
    f = leer_fondo(p)
    if not f:
        return api_error("Primero sube una imagen.")
    data = json_body()
    if not isinstance(data, dict):
        return data
    oscurecer = parse_integer(data.get("oscurecer"), f["oscurecer"])
    activo = bool(data.get("activo", f["activo"]))
    if activo and not P.es_premium(current_user.id):
        return api_error("Poner tu propio fondo es parte de Premium 👑.", 402)
    _guardar_fondo(p, f["archivo"], max(0, min(80, oscurecer)), activo)
    db.session.commit()
    return jsonify(fondo=leer_fondo(p), cosmetico=fondo_para_cosmeticos(current_user.id))


@bp.delete("/api/premium/fondo")
@login_required
def quitar_fondo():
    p = Profile.query.filter_by(usuario_id=current_user.id).first()
    if p and p.fondo:
        for viejo in _carpeta_fondos(current_user.id).glob("*.webp"):
            viejo.unlink(missing_ok=True)
        p.fondo = None
        db.session.commit()
    return jsonify(ok=True)


@bp.get("/fondo-propio/<int:uid>/<archivo>")
@login_required
def archivo_fondo(uid, archivo):
    """Solo tú ves tu fondo."""
    if uid != current_user.id or "/" in archivo or ".." in archivo or not archivo.endswith(".webp"):
        return api_error("No encontrado.", 404)
    ruta = _carpeta_fondos(uid) / archivo
    if not ruta.is_file():
        return api_error("No encontrado.", 404)
    r = send_file(ruta, mimetype="image/webp", max_age=31536000)
    r.headers["Cache-Control"] = "private, max-age=31536000, immutable"
    return r
