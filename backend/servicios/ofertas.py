"""🔥 Ofertas del día de la tienda: cada día 4 artículos con descuento (iguales para todos ese día, cambian a medianoche).
Se eligen con una semilla por fecha, así no hace falta guardar nada: 3 cosméticos (uno de rareza alta si hay) y 1 potenciador."""
import random
from datetime import date

from cosmeticos import POR_CLAVE as COSMETICOS
from constantes import PERMANENTES

DESCUENTOS = (20, 30, 40, 50)
NO_OFERTA = {"vida"}   # lo más barato no se rebaja


def ofertas_del_dia(dia, items):
    """{clave: descuento %} para ese día. `items` son los StoreItem activos."""
    azar = random.Random(f"cc-ofertas-{dia.isoformat()}")
    candidatos = sorted((i for i in items if i.precio >= 20 and i.clave not in NO_OFERTA), key=lambda i: i.clave)
    cos = [i for i in candidatos if i.clave in COSMETICOS]
    otros = [i for i in candidatos if i.clave not in COSMETICOS and i.clave not in PERMANENTES]
    elegidos = []
    caros = [i for i in cos if i.precio >= 300]
    if caros:
        elegidos.append(azar.choice(caros))
    resto = [i for i in cos if i not in elegidos]
    elegidos += azar.sample(resto, min(3 - len(elegidos), len(resto)))
    if otros:
        elegidos.append(azar.choice(otros))
    descuentos = list(DESCUENTOS)
    azar.shuffle(descuentos)
    return {i.clave: descuentos[n % len(descuentos)] for n, i in enumerate(elegidos)}


def configuracion():
    """Lo que el administrador puso en el panel: {"automaticas": bool, "manuales": [{"clave", "descuento", "desde", "hasta"}]}."""
    from servicios.premium import ajuste
    c = ajuste("ofertas_tienda", None) or {}
    return {"automaticas": c.get("automaticas", True) is not False, "manuales": [m for m in (c.get("manuales") or []) if isinstance(m, dict)]}


def manuales_del_dia(dia, cfg=None):
    cfg = cfg or configuracion()
    out = {}
    for m in cfg["manuales"]:
        try:
            desde = date.fromisoformat(m["desde"]) if m.get("desde") else None
            hasta = date.fromisoformat(m["hasta"]) if m.get("hasta") else None
            d = int(m.get("descuento") or 0)
        except (ValueError, TypeError):
            continue
        if 1 <= d <= 95 and (not desde or desde <= dia) and (not hasta or dia <= hasta):
            out[str(m.get("clave"))] = d
    return out


def ofertas_vigentes(dia, items):
    """Las ofertas de hoy: las automáticas (si el administrador no las apagó) más las que puso a mano (mandan las suyas)."""
    cfg = configuracion()
    activos = {i.clave for i in items}
    auto = ofertas_del_dia(dia, items) if cfg["automaticas"] else {}
    return {k: v for k, v in (auto | manuales_del_dia(dia, cfg)).items() if k in activos}


def precio_con_oferta(item, ofertas):
    d = ofertas.get(item.clave)
    return max(1, round(item.precio * (100 - d) / 100)) if d else item.precio
