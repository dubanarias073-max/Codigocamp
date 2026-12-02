"""⚡ Eventos de juego (XP doble, diamantes dobles): el activo para cada persona y su configuración en el panel."""
from datetime import datetime

from flask import Blueprint, jsonify
from flask_login import current_user, login_required

from models import db
from servicios import admin as adm
from servicios import eventos_juego as EV
from servicios.perfil import get_profile
from servicios.premium import poner_ajuste
from utilidades import api_error, json_body

bp = Blueprint("eventos_juego", __name__)


@bp.get("/api/eventos/activo/")
@login_required
def activo():
    ev = EV.evento_de(get_profile(current_user))
    db.session.commit()
    return jsonify(evento=ev)


def _panel():
    cfg = EV.configuracion()
    ahora = datetime.now()
    return jsonify(fin_de_semana=cfg["fin_de_semana"], manuales=cfg["manuales"], tipos={k: {"nombre": v["nombre"], "emoji": v["emoji"], "texto": v["texto"]} for k, v in EV.TIPOS.items()},
                   ahora=EV.evento_en(ahora, cfg))


@bp.get("/api/admin/eventos")
@adm.requiere_admin
def panel():
    return _panel()


@bp.post("/api/admin/eventos")
@adm.requiere_admin
def guardar():
    data = json_body()
    if isinstance(data, tuple):
        return data
    finde = data.get("fin_de_semana", "turnar")
    if finde not in ("turnar", "apagado", *EV.TIPOS):
        return api_error("Opción de fin de semana no válida.")
    manuales = []
    for m in (data.get("manuales") or [])[:20]:
        if not isinstance(m, dict) or m.get("tipo") not in EV.TIPOS:
            return api_error("Elige el tipo de cada evento.")
        desde, hasta = EV._fecha(m.get("desde")), EV._fecha(m.get("hasta"))
        if not desde or not hasta or hasta <= desde:
            return api_error("Revisa las fechas: el final debe ser después del inicio.")
        manuales.append({"nombre": str(m.get("nombre") or "").strip()[:60], "tipo": m["tipo"], "desde": desde.isoformat(timespec="minutes"),
                         "hasta": hasta.isoformat(timespec="minutes")})
    poner_ajuste("eventos_juego", {"fin_de_semana": finde, "manuales": manuales})
    db.session.commit()
    return _panel()
