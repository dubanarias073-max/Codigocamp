"""Premium de CódigoCamp: un interruptor del administrador decide si existe.

  · APAGADO (por defecto): no hay planes ni pagos y TODOS tienen todo (como siempre).
  · ENCENDIDO: las cuentas gratis tienen límites suaves y Premium los quita (ver BENEFICIOS).

Los pagos por ahora son MANUALES: la persona paga por Daviplata, Nequi, Bre-B, transferencia o PayPal (los datos los pones tú
en backend/.env, nunca en el código), sube el comprobante y tú lo apruebas en el panel. Hay espacio para una pasarela
(Mercado Pago o Wompi) cuando la tengas: PAGO_PASARELA en .env y servicios/pagos.py.
"""
import os
from datetime import timedelta, timezone

from models import AjusteGeneral, Profile, db, utcnow

BENEFICIOS = [
    {"clave": "ia", "icono": "🤖", "titulo": "Codi sin límites", "texto": "Pregúntale a Codi todo lo que quieras, sin esperar a que se renueve tu cupo."},
    {"clave": "vidas", "icono": "❤️", "titulo": "Vidas infinitas", "texto": "Equivócate sin miedo: nunca te quedas sin vidas en las lecciones."},
    {"clave": "equipos", "icono": "👥", "titulo": "Equipos sin límites", "texto": "Todos los equipos, repositorios y compañeros que quieras para tus proyectos."},
    {"clave": "espacio", "icono": "💾", "titulo": "5 GB de espacio", "texto": "5 GB para todo lo tuyo en Trabajo (gratis: 1 GB): proyectos, imágenes, bases de datos e historial."},
    {"clave": "salvarrachas", "icono": "🛡️", "titulo": "Racha más protegida", "texto": "Guarda hasta 5 salvarrachas en vez de 2."},
    {"clave": "diamantes", "icono": "💎", "titulo": "10.000 diamantes de regalo", "texto": "+10.000 diamantes cada vez que activas o renuevas Premium."},
    {"clave": "duelos", "icono": "⚔️", "titulo": "Duelos sin tope", "texto": "Ten abiertos todos los duelos que quieras con tus amigos."},
    {"clave": "insignia", "icono": "👑", "titulo": "Insignia Premium", "texto": "Tu perfil muestra la corona y apoyas que CódigoCamp siga creciendo."},
    {"clave": "cofre", "icono": "🎁", "titulo": "Cofre Premium diario", "texto": "Cada día: +30 diamantes y +25 de polvo de estrella. Cada semana: 2 sobres de cartas gratis."},
    {"clave": "finde", "icono": "⚡", "titulo": "XP doble los fines de semana", "texto": "Sábados y domingos todo lo que haces da el doble de XP."},
    {"clave": "minijuegos", "icono": "🎮", "titulo": "Más minijuegos con premio", "texto": "12 partidas con premio al día en vez de 6."},
    {"clave": "mazo", "icono": "🃏", "titulo": "Una carta más en tu mazo", "texto": "Pon 4 cartas con poderes en vez de 3 (más XP, diamantes, vidas…)."},
]
COFRE_DIAMANTES, COFRE_POLVO, COFRE_SOBRES_SEMANA = 30, 25, 2


def cofre_valores():
    """Lo que trae el cofre Premium (el administrador lo puede cambiar en Minijuegos)."""
    c = ajuste("premium_cofre", None) or {}
    return {"diamantes": int(c.get("diamantes", COFRE_DIAMANTES)), "polvo": int(c.get("polvo", COFRE_POLVO)), "sobres": int(c.get("sobres", COFRE_SOBRES_SEMANA))}
DIAMANTES_REGALO = 10000
TOPE_SALVARRACHAS_PREMIUM = 5

PLANES_DEFECTO = "mensual:15000:30,trimestral:39000:90,anual:129000:365"
NOMBRES_PLAN = {"mensual": "Mensual", "trimestral": "Trimestral", "semestral": "Semestral", "anual": "Anual"}
# (variable de .env, nombre que ve la persona, ícono)
METODOS = [
    ("PAGO_DAVIPLATA", "Daviplata", "📱"),
    ("PAGO_NEQUI", "Nequi", "💜"),
    ("PAGO_LLAVE_BREB", "Llave Bre-B", "🔑"),
    ("PAGO_CUENTA", "Transferencia bancaria", "🏦"),
    ("PAGO_PAYPAL", "PayPal (desde el exterior)", "🌎"),
]


def _env(nombre, defecto=""):
    from flask import current_app, has_app_context
    if has_app_context() and current_app.config.get(nombre) is not None:
        return str(current_app.config.get(nombre)).strip()
    return (os.getenv(nombre) or defecto).strip()


# ------------------------------------------------------------------------------------------- interruptor ----
def ajuste(clave, defecto=None):
    fila = db.session.get(AjusteGeneral, clave)
    return defecto if fila is None or fila.valor is None else fila.valor


def poner_ajuste(clave, valor):
    fila = db.session.get(AjusteGeneral, clave)
    if fila is None:
        fila = AjusteGeneral(clave=clave)
        db.session.add(fila)
    fila.valor = valor
    fila.actualizado_en = utcnow()


def activo():
    """¿Está encendido Premium? Apagado = todos tienen todo."""
    try:
        return bool(ajuste("premium_activo", False))
    except Exception:  # noqa: BLE001 - tabla aún no creada: como si estuviera apagado
        db.session.rollback()
        return False


# --------------------------------------------------------------------------------------------- personas ----
def _hasta(profile):
    h = profile.premium_hasta if profile else None
    if h is not None and h.tzinfo is None:
        h = h.replace(tzinfo=timezone.utc)
    return h


def pagado(profile):
    h = _hasta(profile)
    return bool(h and h > utcnow())


def es_premium(usuario_id):
    """¿Tiene los beneficios? Siempre sí con Premium apagado; si está encendido, si pagó o es el administrador."""
    if not activo():
        return True
    from models import User
    from servicios.admin import es_admin
    u = db.session.get(User, usuario_id)
    if u is not None and es_admin(u):
        return True
    return pagado(Profile.query.filter_by(usuario_id=usuario_id).first())


def premium_real(usuario_id):
    """Beneficios que cambian el juego (vidas infinitas, más salvarrachas, diamantes, más espacio): solo con Premium
    encendido y pagado (o el administrador). Con Premium apagado el juego sigue como siempre."""
    if not activo():
        return False
    from models import User
    from servicios.admin import es_admin
    u = db.session.get(User, usuario_id)
    return (u is not None and es_admin(u)) or pagado(Profile.query.filter_by(usuario_id=usuario_id).first())


def vidas_infinitas(usuario_id):
    return premium_real(usuario_id)


def tope_salvarrachas(usuario_id, normal):
    return max(normal, TOPE_SALVARRACHAS_PREMIUM) if premium_real(usuario_id) else normal


def espacio_gratis():
    return int(float(_env("ESPACIO_GRATIS_GB", "1") or 1) * 1024 ** 3)


def espacio_premium():
    return int(float(_env("ESPACIO_PREMIUM_GB", "5") or 5) * 1024 ** 3)


def cuota(usuario_id, normal=None):
    """Espacio total de la cuenta («de todo»: proyecto, archivos e historial): 1 GB gratis, 5 GB con Premium.
    Con Premium apagado, todos tienen 5 GB."""
    return espacio_premium() if es_premium(usuario_id) else espacio_gratis()


def estado(usuario_id):
    """Lo que el navegador necesita saber (menú, insignia, página Premium)."""
    p = Profile.query.filter_by(usuario_id=usuario_id).first()
    h = _hasta(p)
    on = activo()
    return {"activo": on, "tiene": es_premium(usuario_id), "pagado": pagado(p),
            "hasta": h.isoformat() if h and h > utcnow() else None,
            "vencio": h.isoformat() if h and h <= utcnow() else None}


def dar_dias(profile, dias):
    """Suma días de Premium desde hoy o desde que se le acabe (si aún lo tiene)."""
    base = _hasta(profile)
    ahora = utcnow()
    profile.premium_hasta = (base if base and base > ahora else ahora) + timedelta(days=int(dias))
    return profile.premium_hasta


def quitar(profile):
    profile.premium_hasta = None


# ------------------------------------------------------------------------------------------ límites gratis ----
def _num(nombre, defecto):
    try:
        return max(1, int(_env(nombre, str(defecto))))
    except ValueError:
        return defecto


def ia_gratis():
    """Preguntas a Codi por tanda para cuentas gratis (con Premium encendido)."""
    return _num("PREMIUM_IA_GRATIS", 50)


def ia_horas():
    """Cuando se acaban, se renuevan estas horas después de empezar la tanda."""
    return _num("PREMIUM_IA_HORAS", 5)


ia_gratis_por_dia = ia_gratis   # nombre anterior


def cupo_ia(profile, gastar=False):
    """Cupo de Codi de una cuenta gratis. gastar=True intenta usar una pregunta.
    {usados, total, restantes, permitido, renueva (iso de cuándo vuelve completo) | None}"""
    ahora = utcnow()
    total, horas = ia_gratis(), ia_horas()
    inicio = profile.ia_ventana
    if inicio is not None and inicio.tzinfo is None:
        inicio = inicio.replace(tzinfo=timezone.utc)
    if inicio is None or ahora - inicio >= timedelta(hours=horas):
        inicio, usados = None, 0
    else:
        usados = profile.ia_usados or 0
    permitido = usados < total
    if gastar and permitido:
        inicio = inicio or ahora
        usados += 1
        profile.ia_ventana, profile.ia_usados = inicio, usados
    renueva = inicio + timedelta(hours=horas) if inicio is not None else None
    return {"usados": usados, "total": total, "restantes": max(0, total - usados), "horas": horas, "permitido": permitido,
            "renueva": renueva.isoformat() if renueva else None}


LIMITES_EQUIPO = {"gratis": {"propios": 1, "repos": 3, "miembros": 6, "repo_mb": 500},
                  "premium": {"propios": 100, "repos": 100, "miembros": 100, "repo_mb": 3072}}


def limites_equipo(usuario_id):
    return LIMITES_EQUIPO["premium" if es_premium(usuario_id) else "gratis"]


# ------------------------------------------------------------------------------------ planes y métodos ----
def moneda():
    return (_env("PREMIUM_MONEDA", "COP") or "COP").upper()[:3]


def planes():
    """PREMIUM_PLANES="mensual:15000:30,anual:129000:365" (clave:precio:días)."""
    lista = []
    for parte in (_env("PREMIUM_PLANES", PLANES_DEFECTO) or PLANES_DEFECTO).split(","):
        trozos = [t.strip() for t in parte.split(":")]
        if len(trozos) != 3:
            continue
        try:
            clave, precio, dias = trozos[0].lower(), int(trozos[1]), int(trozos[2])
        except ValueError:
            continue
        if clave and precio > 0 and dias > 0:
            lista.append({"clave": clave, "nombre": NOMBRES_PLAN.get(clave, clave.capitalize()), "precio": precio, "dias": dias,
                          "por_mes": round(precio / max(1, dias / 30))})
    if lista:
        base = lista[0]["por_mes"]
        for p in lista:
            p["ahorro"] = max(0, round(100 - p["por_mes"] * 100 / base)) if base else 0
    return lista


def plan(clave):
    return next((p for p in planes() if p["clave"] == clave), None)


def metodos():
    """Solo los que configuraste en .env. Con la transferencia van banco, tipo de cuenta y titular."""
    lista = []
    titular = _env("PAGO_TITULAR")
    for var, nombre, icono in METODOS:
        valor = _env(var)
        if not valor:
            continue
        m = {"clave": var.replace("PAGO_", "").lower(), "nombre": nombre, "icono": icono, "dato": valor, "titular": titular}
        if var == "PAGO_CUENTA":
            m["detalle"] = " · ".join(x for x in (_env("PAGO_BANCO"), _env("PAGO_TIPO_CUENTA", "Ahorros")) if x)
        lista.append(m)
    return lista


def pago_al_instante():
    """PAGO_AL_INSTANTE=1: el Premium se activa apenas suben el comprobante (y tú lo revisas después).
    Por defecto (0): queda PENDIENTE hasta que lo apruebes en el panel."""
    return _env("PAGO_AL_INSTANTE", "0").lower() in ("1", "si", "sí", "true")


def instrucciones():
    if pago_al_instante():
        return _env("PAGO_INSTRUCCIONES", "Paga el valor exacto del plan y sube el comprobante: tu Premium se activa al instante. Si el pago no llega, se revoca.")
    return _env("PAGO_INSTRUCCIONES", "Paga el valor exacto del plan y sube el comprobante. Revisamos que el pago haya llegado y activamos tu Premium (te avisamos con una notificación).")


def pasarela():
    """Mercado Pago o Wompi (cuando las tengas). Vacío = solo pagos manuales."""
    p = _env("PAGO_PASARELA").lower()
    return p if p in ("mercadopago", "wompi") else ""
