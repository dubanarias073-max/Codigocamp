"""El computador de escritorio de Ciudad. El estado vive en el SERVIDOR: el navegador manda acciones
(«cerrar este proceso», «apagar el antivirus», «escribe ping») y el servidor las aplica y devuelve el estado nuevo.
Las reglas son las mismas que tenía el navegador."""
import re

from servicios.computador import DNS_BUENOS, SISTEMA, VIRUS_EXT

IP = re.compile(r"^(25[0-5]|2[0-4][0-9]|1?[0-9]?[0-9])(\.(25[0-5]|2[0-4][0-9]|1?[0-9]?[0-9])){3}$")
ANIOS = [2003, 2009, 2011, 2024, 2025, 2026, 2027]
SISTEMA_NOMBRES = {a for a, *_r in SISTEMA}
AYUDA_WIN = "ipconfig · ping <sitio> · nslookup <sitio> · tasklist · taskkill /pid <número> · date · cls"


def estado_red(r):
    """«ok», «sinred», «dns», «sininternet». Lo mismo que mostraba el navegador."""
    if r.get("avion") or not r.get("wifi"):
        return "sinred"
    if r.get("dhcp"):
        return "ok"
    if not IP.match(str(r.get("ip", ""))) or not IP.match(str(r.get("puerta", ""))) or not IP.match(str(r.get("dns", ""))):
        return "dns"
    if r.get("puerta") != r.get("router") or not str(r.get("ip", "")).startswith("192.168.1.") or r.get("ip") == r.get("puerta"):
        return "sininternet"
    if r.get("dns") not in DNS_BUENOS and r.get("dns") != r.get("router"):
        return "dns"
    return "ok"


def _anio(s):
    return 2026 if s["fecha"]["auto"] else s["fecha"]["anio"]


def terminal(s, linea):
    """La terminal de Windows del escritorio. Devuelve {salida: [líneas], limpiar: bool}."""
    salida = [f"> {linea}"]
    a = linea.split()
    c, args = (a[0].lower() if a else ""), a[1:]
    r = s["red"]
    red = estado_red(r)
    if c == "help":
        salida.append(AYUDA_WIN)
    elif c == "ipconfig":
        if r.get("avion") or not r.get("wifi"):
            salida.append("Adaptador Wi-Fi: medios desconectados")
        else:
            salida.append(f"Adaptador Wi-Fi:\n   IPv4 . . . . . . : {'192.168.1.37' if r.get('dhcp') else r.get('ip')}\n"
                          f"   Máscara  . . . . : {r.get('mascara')}\n   Puerta de enlace : {r.get('router') if r.get('dhcp') else r.get('puerta')}\n"
                          f"   Servidor DNS . . : {r.get('router') if r.get('dhcp') else r.get('dns')}")
    elif c == "ping":
        h = args[0] if args else ""
        if not h:
            salida.append("Uso: ping <sitio o IP>")
        elif red == "sinred":
            salida.append("PING: error de transmisión. Falla general.")
        elif h == r.get("router"):
            salida.append(f"Respuesta desde {h}: bytes=32 tiempo=2ms TTL=64  (×4)")
        elif red == "sininternet":
            extra = f"(la puerta de enlace {r.get('puerta')} no responde)" if r.get("puerta") != r.get("router") else ""
            salida.append(f"Tiempo de espera agotado para esta solicitud. (×4)\n{extra}")
        elif red == "dns" and not IP.match(h):
            salida.append(f"La solicitud de ping no pudo encontrar el host {h}.")
        else:
            salida.append(f"Respuesta desde {h if IP.match(h) else '142.250.78.14'}: bytes=32 tiempo=18ms TTL=117  (×4)")
    elif c == "nslookup":
        nombre = args[0] if args else "buscadorcito.com"
        if red == "ok":
            salida.append(f"Servidor: {r.get('router') if r.get('dhcp') else r.get('dns')}\nNombre: {nombre}\nAddress: 142.250.78.14")
        elif red == "sinred":
            salida.append("No hay conexión.")
        else:
            salida.append(f"*** {r.get('dns')} no encuentra {nombre}: Tiempo de espera agotado")
    elif c == "tasklist":
        salida.append("\n".join(f"{p['nombre'].ljust(26)} {str(p['pid']).rjust(6)}  {str(p['ram']).rjust(5)} MB  CPU {p['cpu']}%" for p in s["procesos"]))
    elif c == "taskkill":
        j = (args.index("/pid") if "/pid" in [x.lower() for x in args] else -1) + 1
        pid = None
        if 0 <= j < len(args):
            try:
                pid = int(args[j])
            except ValueError:
                pid = None
        p = next((x for x in s["procesos"] if x["pid"] == pid), None) if pid is not None else None
        if p is None:
            salida.append("ERROR: no se encontró el proceso.")
        else:
            s["procesos"] = [x for x in s["procesos"] if x["pid"] != pid]
            extra = "\n⚠ ¡Ese era un proceso del sistema!" if p["nombre"] in SISTEMA_NOMBRES else ""
            salida.append(f"CORRECTO: se terminó el proceso «{p['nombre']}» con PID {pid}.{extra}")
    elif c == "date":
        salida.append(f"La fecha actual es: 09/12/{_anio(s)}")
    elif c == "cls":
        return {"salida": [], "limpiar": True}
    elif c:
        salida.append(f"«{a[0]}» no se reconoce como un comando. Escribe «help».")
    return {"salida": salida, "limpiar": False}


def _fila(lista, k):
    if not isinstance(k, int) or not 0 <= k < len(lista):
        raise ValueError("Esa fila ya no existe.")
    return lista[k]


def accion(s, datos):
    """Aplica una acción del escritorio a la sesión `s` (en el sitio). Devuelve (ok, mensaje). Lanza ValueError si no vale."""
    a = datos.get("accion")
    r, so, im, seg = s["red"], s["sonido"], s["impresoras"], s["seguridad"]
    if a == "matar":
        pid = datos.get("pid")
        if not isinstance(pid, int):
            raise ValueError("Ese proceso no existe.")
        p = next((x for x in s["procesos"] if x["pid"] == pid), None)
        if p is None:
            raise ValueError("Ese proceso ya no está.")
        if p["nombre"] in SISTEMA_NOMBRES and not datos.get("confirmado"):
            raise ValueError("Es un proceso del sistema: confírmalo antes de cerrarlo.")
        s["procesos"] = [x for x in s["procesos"] if x["pid"] != pid]
    elif a == "inicio":
        i = _fila(s["inicio"], datos.get("k"))
        i["activo"] = not i["activo"]
    elif a == "borrar":
        ruta = datos.get("ruta")
        if not any(x["ruta"] == ruta for x in s["archivos"]):
            raise ValueError("Ese archivo ya no está.")
        if not datos.get("confirmado"):
            raise ValueError("Confirma antes de eliminarlo.")
        s["archivos"] = [x for x in s["archivos"] if x["ruta"] != ruta]
    elif a == "pred":
        nombre = datos.get("nombre")
        if nombre not in im["lista"]:
            raise ValueError("Esa impresora no existe.")
        im["predeterminada"] = nombre
    elif a == "cancelar":
        _fila(im["cola"], datos.get("k"))
        im["cola"].pop(datos["k"])
    elif a == "ext":
        x = _fila(seg["extensiones"], datos.get("k"))
        x["activa"] = not x["activa"]
    elif a == "quitar_ext":
        _fila(seg["extensiones"], datos.get("k"))
        seg["extensiones"].pop(datos["k"])
    elif a == "red":
        campo, valor = datos.get("campo"), bool(datos.get("valor"))
        if campo not in ("avion", "wifi", "dhcp"):
            raise ValueError("Eso no se configura así.")
        r[campo] = valor
        if campo == "avion":
            r["wifi"] = not valor
    elif a == "campo":
        campo = datos.get("campo")
        if campo not in ("ip", "mascara", "puerta", "dns"):
            raise ValueError("Eso no se configura así.")
        if r.get("dhcp"):
            raise ValueError("Con la IP automática no se escribe a mano.")
        r[campo] = str(datos.get("valor") or "").strip()
    elif a == "salida":
        valor = datos.get("valor")
        if valor not in so["salidas"]:
            raise ValueError("Ese dispositivo no existe.")
        so["salida"] = valor
    elif a == "silencio":
        so["silencio"] = bool(datos.get("valor"))
    elif a == "volumen":
        v = datos.get("valor")
        if not isinstance(v, int) or not 0 <= v <= 100:
            raise ValueError("El volumen va de 0 a 100.")
        so["volumen"] = v
    elif a == "fauto":
        s["fecha"]["auto"] = bool(datos.get("valor"))
    elif a == "anio":
        if s["fecha"]["auto"]:
            raise ValueError("La hora se ajusta sola.")
        if datos.get("valor") not in ANIOS:
            raise ValueError("Ese año no está en la lista.")
        s["fecha"]["anio"] = datos["valor"]
    elif a == "seg":
        campo = datos.get("campo")
        if campo not in ("antivirus", "firewall"):
            raise ValueError("Eso no se configura así.")
        seg[campo] = bool(datos.get("valor"))
    elif a == "analizar":
        if not seg["antivirus"]:
            raise ValueError("El antivirus está apagado.")
    else:
        raise ValueError("Esa acción no existe.")
    return True, ""
