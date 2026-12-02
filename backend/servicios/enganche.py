"""Lo que hace volver cada día: repaso inteligente, ligas semanales, logros (muchos secretos), eventos de temporada y
el resumen del año. Todo se alimenta del XP que ya se gana (award_xp llama a `al_ganar_xp`).
"""
import random
from datetime import date, datetime, timedelta

from sqlalchemy import func

from models import (Challenge, CompletedLevel, Course, DailyActivity, EventoProgreso, Level, LigaMiembro, LogroObtenido, Profile,
                    RepasoReto, Section, Stage, User, db)

# =============================================================================================== repaso ====
# Repetición espaciada (cajas de Leitner): fallar -> caja 0 (vuelve hoy); acertar -> sube de caja y vuelve más tarde.
DIAS_CAJA = (1, 3, 7, 14, 30)
POR_SESION = 10
TIPOS_REPASO = {"opcion", "completar", "error", "ordenar", "parejas", "armar"}


def anotar_repaso(profile, reto, correcto, hoy):
    """Se llama al responder un reto del camino o del repaso."""
    if reto.tipo not in TIPOS_REPASO:
        return
    fila = RepasoReto.query.filter_by(usuario_id=profile.usuario_id, reto_id=reto.id).first()
    if not correcto:
        if not fila:
            fila = RepasoReto(usuario_id=profile.usuario_id, reto_id=reto.id, caja=0, proxima=hoy, fallos=0, aciertos=0)
            db.session.add(fila)
        fila.caja, fila.proxima = 0, hoy
        fila.fallos = (fila.fallos or 0) + 1
        fila.actualizado = datetime.utcnow()
        return
    if not fila or fila.proxima > hoy:      # acertó algo que no tocaba repasar: no cambia nada
        return
    fila.aciertos = (fila.aciertos or 0) + 1
    if fila.caja >= len(DIAS_CAJA) - 1:     # dominado: ya no vuelve
        db.session.delete(fila)
        return "dominado"
    fila.caja += 1
    fila.proxima = hoy + timedelta(days=DIAS_CAJA[fila.caja - 1])
    fila.actualizado = datetime.utcnow()


def pendientes_repaso(usuario_id, hoy):
    return RepasoReto.query.filter(RepasoReto.usuario_id == usuario_id, RepasoReto.proxima <= hoy).count()


def sesion_repaso(usuario_id, hoy):
    """Hasta 10 retos que tocan hoy (primero los más fallados y los de cajas bajas)."""
    filas = (RepasoReto.query.filter(RepasoReto.usuario_id == usuario_id, RepasoReto.proxima <= hoy)
             .order_by(RepasoReto.caja, RepasoReto.fallos.desc(), RepasoReto.proxima).limit(POR_SESION).all())
    ids = [f.reto_id for f in filas]
    retos = {r.id: r for r in Challenge.query.filter(Challenge.id.in_(ids)).all()} if ids else {}
    salida = [retos[i] for i in ids if i in retos]
    random.shuffle(salida)
    return salida


def en_repaso(usuario_id, reto_id):
    return RepasoReto.query.filter_by(usuario_id=usuario_id, reto_id=reto_id).first() is not None


# ================================================================================================ ligas ====
DIVISIONES = [("Bronce", "#cd7f32", "🥉"), ("Plata", "#a8b3c1", "🥈"), ("Oro", "#facc15", "🥇"), ("Zafiro", "#3b82f6", "💠"),
              ("Rubí", "#e11d48", "♦️"), ("Esmeralda", "#10b981", "💚"), ("Amatista", "#a855f7", "🔮"), ("Perla", "#f5f5f4", "🦪"),
              ("Obsidiana", "#334155", "🖤"), ("Diamante", "#22d3ee", "💎")]
TAM_GRUPO, SUBEN, BAJAN, MIN_BAJAR = 30, 7, 5, 10
PREMIO_PUESTO = {1: 100, 2: 60, 3: 40}
MIN_PREMIO = 5          # se necesitan al menos 5 personas en el grupo para los premios del podio


def lunes(dia):
    return dia - timedelta(days=dia.weekday())


def _cerrar(miembro, profile):
    """Cierra una semana pasada de esta persona (puesto, sube o baja, premio del podio). Devuelve el premio."""
    grupo = (LigaMiembro.query.filter_by(semana=miembro.semana, grupo=miembro.grupo)
             .order_by(LigaMiembro.xp.desc(), LigaMiembro.id).all())
    n = len(grupo)
    puesto = next(k for k, m in enumerate(grupo, 1) if m.id == miembro.id)
    miembro.puesto = puesto
    if miembro.xp > 0 and puesto <= SUBEN and miembro.division < len(DIVISIONES) - 1:
        miembro.resultado = "subio"
    elif miembro.division > 0 and (miembro.xp == 0 or (n >= MIN_BAJAR and puesto > n - BAJAN)):
        miembro.resultado = "bajo"
    else:
        miembro.resultado = "igual"
    premio = PREMIO_PUESTO.get(puesto, 0) if n >= MIN_PREMIO and miembro.xp > 0 else 0
    if premio:
        profile.diamante += premio
    return premio


def _division_siguiente(miembro):
    return max(0, min(len(DIVISIONES) - 1, miembro.division + {"subio": 1, "bajo": -1}.get(miembro.resultado, 0)))


def estado_liga(profile, semana):
    """Cierra las semanas pasadas pendientes y devuelve (división de esta semana, última semana cerrada)."""
    pasadas = (LigaMiembro.query.filter(LigaMiembro.usuario_id == profile.usuario_id, LigaMiembro.semana < semana)
               .order_by(LigaMiembro.semana.desc()).all())
    premios = []
    for m in reversed(pasadas):
        if m.resultado is None:
            gemas = _cerrar(m, profile)
            if gemas:
                premios.append({"clave": f"liga_{m.semana}", "encabezado": "🏆 ¡Podio en tu liga!", "titulo": f"Quedaste #{m.puesto} en la liga {DIVISIONES[m.division][0]}",
                                "premio": f"+{gemas} diamantes", "datos": {"diamante": gemas}, "cofre": "oro" if gemas >= 60 else "plata"})
            siguiente = _division_siguiente(m)
            for clave, ok in (("liga_primero", m.puesto == 1 and m.xp > 0 and gemas), ("liga_oro", siguiente >= 2), ("liga_diamante", siguiente >= len(DIVISIONES) - 1)):
                if ok:
                    l = dar_logro(profile, clave)
                    if l:
                        premios.append(l)
    ultima = pasadas[0] if pasadas else None
    return (_division_siguiente(ultima) if ultima else 0), ultima, premios


def unir_liga(profile, semana):
    m = LigaMiembro.query.filter_by(usuario_id=profile.usuario_id, semana=semana).first()
    if m:
        return m
    division, _u, _p = estado_liga(profile, semana)
    libre = (db.session.query(LigaMiembro.grupo, func.count(LigaMiembro.id))
             .filter(LigaMiembro.semana == semana, LigaMiembro.division == division)
             .group_by(LigaMiembro.grupo).having(func.count(LigaMiembro.id) < TAM_GRUPO).order_by(LigaMiembro.grupo).first())
    if libre:
        grupo = libre[0]
    else:
        grupo = (db.session.query(func.max(LigaMiembro.grupo)).filter(LigaMiembro.semana == semana).scalar() or 0) + 1
    m = LigaMiembro(usuario_id=profile.usuario_id, semana=semana, division=division, grupo=grupo, xp=0)
    db.session.add(m)
    db.session.flush()
    return m


def division_info(k):
    n, color, emoji = DIVISIONES[k]
    return {"indice": k, "nombre": n, "color": color, "emoji": emoji}


# ============================================================================================== logros ====
# (clave, nombre, cómo se consigue, emoji, secreto, diamantes)
LOGROS = [
    ("racha_7", "Una semana encendida", "Racha de 7 días", "🔥", False, 30),
    ("racha_30", "Un mes sin parar", "Racha de 30 días", "🌋", False, 150),
    ("racha_100", "Leyenda de la constancia", "Racha de 100 días", "👑", False, 500),
    ("xp_1000", "Mil de experiencia", "Gana 1.000 XP en total", "✨", False, 50),
    ("xp_10000", "Diez mil", "Gana 10.000 XP en total", "🌟", False, 300),
    ("perfectas_10", "Sin un solo error", "10 lecciones perfectas", "🎯", False, 60),
    ("buho", "Búho programador", "Practicaste entre la medianoche y las 5 a. m.", "🦉", True, 40),
    ("madrugador", "Madrugador", "Practicaste antes de las 7 de la mañana", "🌅", True, 40),
    ("maraton", "Maratón", "Ganaste 150 XP o más en un solo día", "🏃", True, 60),
    ("fin_de_semana", "Ni el fin de semana para", "Practicaste sábado y domingo", "🛋️", True, 40),
    ("poliglota", "Políglota del código", "Completaste niveles en 3 lenguajes distintos", "🗣️", True, 80),
    ("regreso", "¡Volviste!", "Regresaste después de 7 días o más sin practicar", "🤗", True, 30),
    ("memoria", "Memoria de elefante", "Dominaste un reto en el repaso inteligente", "🐘", True, 40),
    ("liga_oro", "Brillas como el oro", "Llegaste a la liga Oro", "🥇", False, 80),
    ("liga_diamante", "Diamante en bruto", "Llegaste a la liga Diamante", "💎", False, 400),
    ("liga_primero", "El número uno", "Terminaste primero en tu liga", "🏆", True, 100),
    ("evento", "Espíritu de temporada", "Completaste un evento de temporada", "🎁", False, 60),
    ("ejecutor", "Manos a la obra", "Ejecutaste código 100 veces en Trabajo", "⚙️", True, 50),
    ("katas_10", "Resolutor", "Resolviste 10 retos de código", "🧩", False, 60),
    ("kata_dificil", "Mente brillante", "Resolviste un reto de código difícil", "🧠", True, 50),
    ("primer_proyecto", "Constructor", "Terminaste un proyecto guiado", "🏗️", False, 80),
    ("certificado", "Certificado", "Obtuviste tu primer certificado", "📜", False, 60),
    # secretos nuevos (minijuegos, álbum, regalos, Codi)
    ("cosquillas", "Cosquillas", "Le hiciste cosquillas a Codi (lo tocaste 20 veces)", "🤭", True, 30),
    ("carrera", "Primero en la meta", "Ganaste una carrera de mecanografía", "🏁", True, 50),
    ("dedos_fuego", "Dedos de fuego", "Escribiste a 80 palabras por minuto o más", "⌨️", True, 100),
    ("coleccionista", "Coleccionista", "Completaste una página del álbum", "🃏", True, 80),
    ("holografica", "Brillo de arcoíris", "Conseguiste una carta brillante", "🌈", True, 60),
    ("generoso", "Corazón generoso", "Le regalaste algo a un amigo", "🎁", True, 40),
    ("evolucion", "Forma dorada", "Codi evolucionó a Experto", "🥇", True, 120),
]
POR_CLAVE_LOGRO = {x[0]: x for x in LOGROS}

# 🔎 Pistas de los logros secretos: se ven en vez de «???» para que sepas por dónde buscar
PISTAS = {
    "buho": "Los búhos estudian cuando todos duermen… 🌙",
    "madrugador": "Al que madruga, el código le ayuda.",
    "maraton": "Hay días en los que la experiencia no para de subir…",
    "fin_de_semana": "Ni el sábado ni el domingo te detienen.",
    "poliglota": "¿Cuántos lenguajes de programación hablas?",
    "regreso": "A veces hay que irse un tiempo para volver con más ganas.",
    "memoria": "El repaso inteligente premia a quien no olvida.",
    "liga_primero": "En la liga solo hay un lugar más alto que todos.",
    "ejecutor": "En Trabajo, el botón ▶ esconde algo si lo usas muchísimo.",
    "kata_dificil": "Los retos de código más difíciles guardan un secreto.",
    "cosquillas": "A Codi le dan cosquillas si lo tocas mucho…",
    "carrera": "En Minijuegos, cruza la meta antes que todos.",
    "dedos_fuego": "Escribe tan rápido que el teclado eche humo.",
    "coleccionista": "Un álbum se disfruta cuando llenas una página entera.",
    "holografica": "Algunas cartas brillan con los colores del arcoíris.",
    "generoso": "Dar también es ganar.",
    "evolucion": "Codi tiene una forma dorada… ¿ya la viste?",
}
SOBRE_POR_SECRETO = 1   # cada logro secreto trae además un sobre del álbum


def dar_logro(profile, clave):
    """Da el logro si no lo tenía. Devuelve el premio (para la ventana de cofres) o None."""
    if clave not in POR_CLAVE_LOGRO or LogroObtenido.query.filter_by(usuario_id=profile.usuario_id, clave=clave).first():
        return None
    _c, nombre, como, emoji, secreto, gemas = POR_CLAVE_LOGRO[clave]
    db.session.add(LogroObtenido(usuario_id=profile.usuario_id, clave=clave))
    profile.diamante += gemas
    if secreto:
        from servicios.album import dar_sobres
        dar_sobres(profile.usuario_id, SOBRE_POR_SECRETO)
    return {"clave": f"logro_{clave}", "encabezado": f"{emoji} ¡Logro{' secreto' if secreto else ''} desbloqueado!", "titulo": f"{nombre} · {como}",
            "premio": f"+{gemas} diamantes" + (" y un sobre del álbum 🃏" if secreto else ""), "datos": {"diamante": gemas}, "cofre": "diamante" if gemas >= 150 else "oro" if gemas >= 60 else "plata"}


def revisar_logros(profile, ahora, dias_fuera=None, extra=()):
    nuevos = []
    hoy = ahora.date()
    act = DailyActivity.query.filter_by(usuario_id=profile.usuario_id, fecha=hoy).first()
    candidatos = list(extra)
    if profile.racha_actual >= 7: candidatos.append("racha_7")
    if profile.racha_actual >= 30: candidatos.append("racha_30")
    if profile.racha_actual >= 100: candidatos.append("racha_100")
    if profile.xp_total >= 1000: candidatos.append("xp_1000")
    if profile.xp_total >= 10000: candidatos.append("xp_10000")
    if 0 <= ahora.hour < 5: candidatos.append("buho")
    elif 5 <= ahora.hour < 7: candidatos.append("madrugador")
    if act and act.xp >= 150: candidatos.append("maraton")
    if dias_fuera is not None and dias_fuera >= 7: candidatos.append("regreso")
    if hoy.weekday() == 6 and DailyActivity.query.filter(DailyActivity.usuario_id == profile.usuario_id, DailyActivity.fecha == hoy - timedelta(days=1), DailyActivity.xp > 0).first():
        candidatos.append("fin_de_semana")
    ya = {l.clave for l in LogroObtenido.query.filter_by(usuario_id=profile.usuario_id).all()}
    pendientes = [c for c in dict.fromkeys(candidatos) if c not in ya]
    # Los que cuestan una consulta, solo si aún no los tiene
    if "perfectas_10" not in ya and (db.session.query(func.coalesce(func.sum(DailyActivity.perfectos), 0)).filter_by(usuario_id=profile.usuario_id).scalar() or 0) >= 10:
        pendientes.append("perfectas_10")
    if "ejecutor" not in ya and (db.session.query(func.coalesce(func.sum(DailyActivity.ejecuciones), 0)).filter_by(usuario_id=profile.usuario_id).scalar() or 0) >= 100:
        pendientes.append("ejecutor")
    if "poliglota" not in ya:
        cursos = (db.session.query(func.count(func.distinct(Stage.curso_id))).select_from(CompletedLevel)
                  .join(Level, Level.id == CompletedLevel.nivel_id).join(Section, Section.id == Level.seccion_id).join(Stage, Stage.id == Section.etapa_id)
                  .filter(CompletedLevel.usuario_id == profile.usuario_id).scalar() or 0)
        if cursos >= 3:
            pendientes.append("poliglota")
    for c in pendientes:
        p = dar_logro(profile, c)
        if p:
            nuevos.append(p)
    return nuevos


# Logros que ya no se pueden ganar: solo se muestran a quien ya los tiene
RETIRADOS = set()


def lista_logros(usuario_id):
    tiene = {l.clave: l for l in LogroObtenido.query.filter_by(usuario_id=usuario_id).all()}
    out = []
    for clave, nombre, como, emoji, secreto, gemas in LOGROS:
        t = tiene.get(clave)
        if clave in RETIRADOS and not t:
            continue
        if t or not secreto:
            out.append({"clave": clave, "nombre": nombre, "como": como, "emoji": emoji, "secreto": secreto, "diamantes": gemas,
                        "tiene": bool(t), "fecha": t.creado_en.isoformat() if t else None})
        else:
            out.append({"clave": clave, "nombre": "???", "como": f"Pista: {PISTAS.get(clave, 'sigue practicando para descubrirlo')}", "emoji": "❔",
                        "pista": PISTAS.get(clave, ""), "secreto": True, "diamantes": gemas, "tiene": False, "fecha": None})
    return out


# ===================================================================================== eventos de temporada ====
# (clave, nombre, emoji, desde (mes, día), hasta (mes, día), meta de XP, descripción, colores, diseño del fondo exclusivo)
EVENTOS = [
    ("anio_nuevo", "Año nuevo, código nuevo", "🎆", (1, 7), (1, 31), 500, "Empieza el año programando y gana la ciudad con fuegos artificiales.",
     ["#020617", "#312e81", "#facc15"], {"lluvia_emojis": "🎆 ✨ 🥳 ⭐", "animacion": "ninguna", "capa": "estrellas", "estilo": "lineal", "escena": "anio_nuevo"}),
    ("carnaval", "Carnaval del código", "🎭", (2, 10), (3, 5), 400, "Gana XP durante el carnaval y llévate un escenario lleno de luces y confeti.",
     ["#4c0519", "#f59e0b", "#22c55e"], {"lluvia_emojis": "🎭 🎉 🎊 🥁", "animacion": "ninguna", "capa": "brillo", "estilo": "diagonal", "escena": "carnaval"}),
    ("primavera", "Primavera de bits", "🌸", (3, 20), (4, 30), 500, "Florece programando: gana el jardín con flores, pétalos y mariposas.",
     ["#bae6fd", "#fbcfe8", "#22c55e"], {"lluvia_emojis": "🌸 🌷 🦋 🌼", "animacion": "ninguna", "capa": "brillo", "estilo": "lineal", "escena": "primavera"}),
    ("verano", "Vacaciones programando", "☀️", (6, 15), (7, 15), 500, "Aprovecha las vacaciones: completa la meta y gana el atardecer en la playa.",
     ["#0c4a6e", "#0ea5e9", "#fde047"], {"lluvia_emojis": "☀️ 🌴 🏖️ 🍉", "animacion": "burbujas", "capa": "brillo", "estilo": "lineal", "escena": "verano"}),
    ("cometas", "Mes de las cometas", "🪁", (8, 1), (8, 31), 500, "Agosto de vientos: llega a la meta y gana el cielo lleno de cometas.",
     ["#0ea5e9", "#7dd3fc", "#16a34a"], {"lluvia_emojis": "🪁 ☁️ 🌬️", "animacion": "ninguna", "capa": "brillo", "estilo": "lineal", "escena": "cometas"}),
    ("amor_amistad", "Amor y amistad", "💜", (9, 1), (9, 30), 400, "Septiembre de amor y amistad: un corazón que late solo para quien llegue a la meta.",
     ["#3b0764", "#db2777", "#f9a8d4"], {"lluvia_emojis": "💜 💖 💌 ✨", "animacion": "fugaces", "capa": "estrellas", "estilo": "aurora", "escena": "amor_amistad"}),
    ("halloween", "Noche de bugs", "🎃", (10, 15), (11, 2), 500, "Caza bugs en Halloween y desbloquea la noche embrujada con murciélagos.",
     ["#0c0a09", "#7c2d12", "#f97316"], {"lluvia_emojis": "🎃 👻 🦇 🐛", "animacion": "ninguna", "capa": "vineta", "estilo": "radial", "escena": "halloween"}),
    ("noches", "Noches de estudio", "🦉", (11, 3), (11, 30), 500, "Estudia de noche con el búho: gana el cielo con estrellas fugaces y código flotante.",
     ["#020617", "#1e3a8a", "#93c5fd"], {"lluvia_emojis": "🦉 ⭐ 💻", "animacion": "ninguna", "capa": "estrellas", "estilo": "radial", "escena": "noches"}),
    ("navidad", "Navidad en CódigoCamp", "🎄", (12, 1), (1, 6), 600, "Llega a la meta antes de Reyes y gana la noche nevada con aurora y luces.",
     ["#052e16", "#b91c1c", "#fef2f2"], {"lluvia_emojis": "🎄 🎁 ❄️ ⭐", "animacion": "nieve", "capa": "brillo", "estilo": "diagonal", "escena": "navidad"}),
]


def _rango(ev, hoy):
    """(inicio, fin) del evento que contiene o sigue a `hoy` (los que cruzan el año, como Navidad, también)."""
    _c, _n, _e, (m1, d1), (m2, d2), *_ = ev
    for anio in (hoy.year - 1, hoy.year, hoy.year + 1):
        ini = date(anio, m1, d1)
        fin = date(anio + (1 if (m2, d2) < (m1, d1) else 0), m2, d2)
        if fin >= hoy:
            return ini, fin
    return None, None


def clave_evento(ev, hoy):
    ini, _fin = _rango(ev, hoy)
    return f"{ev[0]}_{ini.year}"


def cosmetico_evento(ev):
    return f"ev_{ev[0]}"


def eventos_activos(hoy):
    return [ev for ev in EVENTOS if (lambda r: r[0] <= hoy <= r[1])(_rango(ev, hoy))]


def asegurar_cosmeticos_evento():
    """Crea (una vez) los fondos exclusivos de los eventos: no se venden en la tienda, solo se ganan."""
    from models import CosmeticoAdmin
    cambio = False
    for ev in EVENTOS:
        clave = cosmetico_evento(ev)
        colores, extra = ev[7], ev[8]
        ya = CosmeticoAdmin.query.filter_by(clave=clave).first()
        if ya:   # fondos creados antes: se pasan a la escena animada legendaria (y su descripción nueva)
            if extra.get("escena") and (ya.diseno or {}).get("escena") != extra["escena"]:
                ya.diseno = {**(ya.diseno or {}), "escena": extra["escena"]}
                ya.descripcion = f"Escena animada legendaria, exclusiva del evento «{ev[1]}»."
                cambio = True
            continue
        diseno = {"estilo": extra.get("estilo", "aurora"), "colores": colores, "imagen": "", "animacion": extra.get("animacion", "ninguna"),
                  "capa": extra.get("capa", "ninguna"), "oscurecer": 0, "oscuro": True, "modo": "cubrir", "movil": "completa", "mosaico": 160,
                  "movimiento": "ninguno", "desenfoque": 0, "stickers": [], "lluvia": "cae", "lluvia_emojis": extra["lluvia_emojis"], "lluvia_cantidad": 16,
                  **({"escena": extra["escena"]} if extra.get("escena") else {}),
                  "vitrina": {"efecto": "inclinar", "aura": colores[-1], "brillo": True, "destellos": True}}
        db.session.add(CosmeticoAdmin(clave=clave, tipo="fondo", nombre=f"{ev[2]} {ev[1]}", descripcion=f"Escena animada legendaria, exclusiva del evento «{ev[1]}».",
                                      precio=0, rareza="legendario", diseno=diseno, activo=False))
        cambio = True
    if cambio:
        db.session.flush()
        from servicios.catalogo_admin import refrescar
        refrescar(forzar=True)


def sumar_evento(profile, cantidad, hoy):
    premios = []
    for ev in eventos_activos(hoy):
        clave = clave_evento(ev, hoy)
        fila = EventoProgreso.query.filter_by(usuario_id=profile.usuario_id, evento=clave).first()
        if not fila:
            fila = EventoProgreso(usuario_id=profile.usuario_id, evento=clave, xp=0, premio=False)
            db.session.add(fila)
        fila.xp += cantidad
        if fila.xp >= ev[5] and not fila.premio:
            fila.premio = True
            asegurar_cosmeticos_evento()
            from rutas.cosmeticos import dar_cosmetico
            dar_cosmetico(profile.usuario_id, cosmetico_evento(ev), "evento")
            profile.diamante += 100
            premios.append({"clave": f"evento_{ev[0]}", "encabezado": f"{ev[2]} ¡Evento completado!", "titulo": ev[1],
                            "premio": "Fondo exclusivo + 100 diamantes", "datos": {"diamante": 100}, "cofre": "diamante"})
            l = dar_logro(profile, "evento")
            if l:
                premios.append(l)
    return premios


def info_eventos(usuario_id, hoy):
    out = []
    for ev in EVENTOS:
        ini, fin = _rango(ev, hoy)
        activo = ini <= hoy <= fin
        if not activo and (ini - hoy).days > 45:
            continue
        fila = EventoProgreso.query.filter_by(usuario_id=usuario_id, evento=clave_evento(ev, hoy)).first() if activo else None
        out.append({"clave": ev[0], "nombre": ev[1], "emoji": ev[2], "descripcion": ev[6], "colores": ev[7], "meta": ev[5],
                    "desde": ini.isoformat(), "hasta": fin.isoformat(), "activo": activo, "dias": (fin - hoy).days if activo else (ini - hoy).days,
                    "xp": fila.xp if fila else 0, "premio": bool(fila and fila.premio), "cosmetico": cosmetico_evento(ev)})
    return sorted(out, key=lambda e: (not e["activo"], e["dias"]))


# ============================================================================================ gancho de XP ====
def al_ganar_xp(profile, cantidad, ahora, dias_fuera=None):
    """Lo llama award_xp: liga, eventos, hora habitual y logros. Devuelve premios nuevos (logros, eventos)."""
    hoy = ahora.date()
    premios = []
    # hora a la que suele practicar (media móvil sencilla) para avisarle a tiempo
    h = ahora.hour
    profile.hora_habitual = h if profile.hora_habitual is None else round((profile.hora_habitual * 3 + h) / 4)
    if cantidad > 0:
        m = unir_liga(profile, lunes(hoy))
        m.xp += cantidad
        premios += sumar_evento(profile, cantidad, hoy)
    premios += revisar_logros(profile, ahora, dias_fuera)
    return premios


# ========================================================================================= resumen del año ====
MESES_ES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"]


def resumen_anual(usuario_id, anio):
    ini, fin = date(anio, 1, 1), date(anio, 12, 31)
    dias = DailyActivity.query.filter(DailyActivity.usuario_id == usuario_id, DailyActivity.fecha >= ini, DailyActivity.fecha <= fin).all()
    activos = [d for d in dias if (d.xp or 0) > 0 or (d.lecciones or 0) > 0 or (d.ejecuciones or 0) > 0]
    xp = sum(d.xp or 0 for d in dias)
    por_mes = [0] * 12
    for d in dias:
        por_mes[d.fecha.month - 1] += d.xp or 0
    mes_top = max(range(12), key=lambda k: por_mes[k]) if xp else None
    # racha más larga dentro del año
    fechas = sorted({d.fecha for d in activos})
    mejor = actual = 0
    previa = None
    for f in fechas:
        actual = actual + 1 if previa and (f - previa).days == 1 else 1
        mejor = max(mejor, actual)
        previa = f
    semana = [0] * 7
    for d in activos:
        semana[d.fecha.weekday()] += 1
    dia_top = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"][max(range(7), key=lambda k: semana[k])] if activos else None
    desde, hasta = datetime(anio, 1, 1), datetime(anio + 1, 1, 1)
    niveles = (db.session.query(Course.nombre, Course.color, func.count(CompletedLevel.id)).select_from(CompletedLevel)
               .join(Level, Level.id == CompletedLevel.nivel_id).join(Section, Section.id == Level.seccion_id).join(Stage, Stage.id == Section.etapa_id)
               .join(Course, Course.id == Stage.curso_id)
               .filter(CompletedLevel.usuario_id == usuario_id, CompletedLevel.completado_en >= desde, CompletedLevel.completado_en < hasta)
               .group_by(Course.nombre, Course.color).order_by(func.count(CompletedLevel.id).desc()).all())
    logros = LogroObtenido.query.filter(LogroObtenido.usuario_id == usuario_id, LogroObtenido.creado_en >= desde, LogroObtenido.creado_en < hasta).count()
    perfil = Profile.query.filter_by(usuario_id=usuario_id).first()
    usuario = db.session.get(User, usuario_id)
    total_niveles = sum(n for _a, _b, n in niveles)
    # Qué tan arriba está comparado con los demás (por XP del año)
    todos = (db.session.query(DailyActivity.usuario_id, func.sum(DailyActivity.xp)).filter(DailyActivity.fecha >= ini, DailyActivity.fecha <= fin)
             .group_by(DailyActivity.usuario_id).all())
    debajo = sum(1 for _u, x in todos if (x or 0) < xp)
    top = max(1, round(100 - debajo * 100 / max(1, len(todos)))) if xp else None
    return {
        "anio": anio, "nombre": (usuario.nombre or "").split(" ")[0] if usuario else "", "xp": xp, "dias_activos": len(activos),
        "racha_mas_larga": mejor, "racha_maxima_total": perfil.racha_maxima if perfil else 0,
        "mes_top": MESES_ES[mes_top] if mes_top is not None and por_mes[mes_top] else None, "xp_por_mes": por_mes, "dia_favorito": dia_top,
        "niveles": total_niveles, "lenguajes": [{"nombre": a, "color": b, "niveles": n} for a, b, n in niveles[:5]],
        "lenguaje_top": niveles[0][0] if niveles else None, "perfectas": sum(d.perfectos or 0 for d in dias),
        "ejecuciones": sum(d.ejecuciones or 0 for d in dias), "mensajes": sum(d.mensajes or 0 for d in dias), "preguntas_ia": sum(d.ia or 0 for d in dias),
        "lecciones_aprende": sum(d.lecciones or 0 for d in dias), "logros": logros, "top": top,
    }
