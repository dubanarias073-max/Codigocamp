"""Panel de administrador: ofertas de la tienda. El administrador elige qué artículos rebajar, el porcentaje y las fechas;
también puede apagar las ofertas automáticas del día."""
from datetime import date

from flask import Blueprint, jsonify

from models import StoreItem, db
from servicios import admin as adm
from servicios import ofertas as OF
from servicios.premium import poner_ajuste
from utilidades import api_error, json_body

bp = Blueprint("admin_ofertas", __name__)


def _respuesta():
    hoy = date.today()
    items = StoreItem.query.filter_by(activo=True).order_by(StoreItem.nombre).all()
    cfg = OF.configuracion()
    por_clave = {i.clave: i for i in items}
    hoy_vig = OF.ofertas_vigentes(hoy, items)
    manuales_hoy = OF.manuales_del_dia(hoy, cfg)
    return jsonify(
        automaticas=cfg["automaticas"], manuales=cfg["manuales"],
        hoy=[{"clave": k, "nombre": por_clave[k].nombre, "precio": por_clave[k].precio, "descuento": d,
              "precio_oferta": OF.precio_con_oferta(por_clave[k], hoy_vig), "origen": "panel" if k in manuales_hoy else "automatica"}
             for k, d in hoy_vig.items() if k in por_clave],
        articulos=[{"clave": i.clave, "nombre": i.nombre, "precio": i.precio} for i in items])


@bp.get("/api/admin/ofertas")
@adm.requiere_admin
def ver():
    return _respuesta()


@bp.post("/api/admin/ofertas")
@adm.requiere_admin
def guardar():
    """{automaticas: bool, manuales: [{clave, descuento, desde?, hasta?}]} reemplaza la configuración."""
    data = json_body()
    if isinstance(data, tuple):
        return data
    validas = {i.clave for i in StoreItem.query.all()}
    manuales = []
    for m in (data.get("manuales") or [])[:40]:
        if not isinstance(m, dict) or m.get("clave") not in validas:
            return api_error("Hay un artículo que no existe.")
        try:
            d = int(m.get("descuento"))
            desde = date.fromisoformat(m["desde"]).isoformat() if m.get("desde") else None
            hasta = date.fromisoformat(m["hasta"]).isoformat() if m.get("hasta") else None
        except (TypeError, ValueError):
            return api_error("Revisa el porcentaje y las fechas.")
        if not 1 <= d <= 95:
            return api_error("El descuento debe estar entre 1 % y 95 %.")
        if desde and hasta and hasta < desde:
            return api_error("La fecha final es antes de la inicial.")
        manuales.append({"clave": m["clave"], "descuento": d, "desde": desde, "hasta": hasta})
    poner_ajuste("ofertas_tienda", {"automaticas": bool(data.get("automaticas", True)), "manuales": manuales})
    db.session.commit()
    return _respuesta()
