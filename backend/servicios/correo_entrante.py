"""Respuestas por correo a los avisos del escudo → llegan al panel del administrador.

Los correos de aviso llevan «[Aviso #123]» en el asunto. Cada 2 minutos se revisa (por IMAP) el buzón de la misma
cuenta que envía los correos (MAIL_USER / MAIL_PASSWORD de backend/.env): las respuestas NO LEÍDAS con esa etiqueta,
enviadas desde el correo de la persona dueña del aviso, se guardan como mensaje de la conversación y se marcan leídas.

Servidor IMAP: MAIL_IMAP (o IMAP_SERVER). Si no está, se deduce de los más comunes (Gmail, Outlook, Yahoo).
Para apagarlo: CORREO_ENTRANTE=0. En Gmail, IMAP viene activado y sirve la misma contraseña de aplicación del SMTP.
"""
import email
import email.header
import email.utils
import imaplib
import re
import threading
import time

INTERVALO = 120
ETIQUETA = re.compile(r"\[Aviso #(\d{1,9})\]")
IMAP_COMUNES = {"smtp.gmail.com": "imap.gmail.com", "smtp-mail.outlook.com": "outlook.office365.com", "smtp.office365.com": "outlook.office365.com",
                "smtp.mail.yahoo.com": "imap.mail.yahoo.com"}
_iniciado = False


def _texto_de(msj):
    """El texto que la persona escribió (sin la parte citada del correo original)."""
    cuerpo = ""
    partes = msj.walk() if msj.is_multipart() else [msj]
    for p in partes:
        if p.get_content_type() == "text/plain" and "attachment" not in str(p.get("Content-Disposition", "")):
            try:
                cuerpo = p.get_payload(decode=True).decode(p.get_content_charset() or "utf-8", "replace")
            except (LookupError, AttributeError):
                continue
            break
    if not cuerpo:
        for p in partes:
            if p.get_content_type() == "text/html":
                try:
                    html = p.get_payload(decode=True).decode(p.get_content_charset() or "utf-8", "replace")
                except (LookupError, AttributeError):
                    continue
                cuerpo = re.sub(r"<[^>]+>", " ", re.sub(r"(?is)<(blockquote|style|script).*?</\1>", "", html))
                break
    lineas = []
    for linea in cuerpo.replace("\r\n", "\n").split("\n"):
        l = linea.strip()
        if l.startswith(">"):
            continue
        if re.match(r"^(El|On)\b.{5,200}(escribió|wrote):?$", l) or re.match(r"^-{2,}\s*(Mensaje original|Original Message)", l, re.I) \
                or re.match(r"^(De|From):\s", l):
            break
        lineas.append(linea.rstrip())
    return re.sub(r"\n{3,}", "\n\n", "\n".join(lineas)).strip()[:2000]


def revisar_buzon(app):
    """Una pasada: guarda las respuestas nuevas. Devuelve cuántas guardó."""
    from servicios.correo import _config, _env
    cfg = _config(app)
    if not (cfg["usuario"] and cfg["clave"]):
        return 0
    servidor = _env(app, "MAIL_IMAP", "IMAP_SERVER", "IMAP_HOST") or IMAP_COMUNES.get((cfg["servidor"] or "").lower())
    if not servidor:
        return 0
    guardados = 0
    with imaplib.IMAP4_SSL(servidor, 993, timeout=30) as m:
        m.login(cfg["usuario"], cfg["clave"])
        m.select("INBOX")
        estado, datos = m.search(None, '(UNSEEN SUBJECT "Aviso #")')
        if estado != "OK":
            return 0
        for num in (datos[0] or b"").split()[-50:]:
            estado, crudo = m.fetch(num, "(BODY.PEEK[])")
            if estado != "OK" or not crudo or not isinstance(crudo[0], tuple):
                continue
            msj = email.message_from_bytes(crudo[0][1])
            asunto = str(email.header.make_header(email.header.decode_header(msj.get("Subject", ""))))
            de = email.utils.parseaddr(msj.get("From", ""))[1].lower()
            etiqueta = ETIQUETA.search(asunto)
            if not etiqueta or de == (cfg["usuario"] or "").lower():
                continue
            from contextlib import nullcontext
            from flask import has_app_context
            with nullcontext() if has_app_context() else app.app_context():
                from models import Incidente, MensajeIncidente, User, db
                inc = db.session.get(Incidente, int(etiqueta.group(1)))
                u = db.session.get(User, inc.usuario_id) if inc else None
                texto = _texto_de(msj)
                if u is not None and (u.email or "").lower() == de and texto:
                    db.session.add(MensajeIncidente(incidente_id=inc.id, autor="usuario", via="correo", texto=texto))
                    db.session.commit()
                    guardados += 1
            m.store(num, "+FLAGS", "\\Seen")
    return guardados


def iniciar(app):
    """Arranca el lector en segundo plano (una sola vez, y nunca en las pruebas)."""
    global _iniciado
    from servicios.correo import _env
    if _iniciado or app.testing or _env(app, "CORREO_ENTRANTE", defecto="1").lower() in ("0", "no", "false"):
        return
    _iniciado = True

    def bucle():
        time.sleep(20)
        while True:
            try:
                n = revisar_buzon(app)
                if n:
                    app.logger.info("Respuestas por correo a avisos guardadas: %s", n)
            except Exception as e:  # noqa: BLE001 - sin internet, clave mala, IMAP apagado…: se reintenta luego
                app.logger.debug("No se pudo revisar el buzón de avisos: %s", e)
            time.sleep(INTERVALO)

    threading.Thread(target=bucle, daemon=True, name="correo-entrante").start()
