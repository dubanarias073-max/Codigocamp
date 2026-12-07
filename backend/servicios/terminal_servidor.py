"""Terminal del servidor Linux de Ciudad (nivel ingeniero).

La corre el SERVIDOR. El navegador solo manda lo que escribe el jugador y muestra lo que vuelve. Antes el navegador
llevaba la cuenta del estado y lo mandaba al final, así que cualquiera podía enviar un resultado inventado.
Los mensajes son los mismos que en la terminal que estaba en el navegador.
"""
import math

AYUDA_COMANDOS = ("systemctl status|restart|start|stop|reload <servicio> · journalctl -u <servicio> · df -h · du -sh <ruta> · ls <ruta>\n"
                  "rm <archivo> · truncate -s 0 <archivo> · ps aux · ss -tlnp · kill <pid> · free -h · certbot certificates|renew · curl -I https://localhost · clear")


def _redondear(x):
    """Math.round de JavaScript: la mitad sube."""
    return math.floor(x + 0.5)


def _sin_final(texto, suf):
    """Quita una sola vez el final dado (como .replace(/x$/, "") en JavaScript)."""
    return texto[:-len(suf)] if texto.endswith(suf) else texto


def _entero(x):
    try:
        return int(x)
    except (TypeError, ValueError):
        return None


def _usado(s):
    return sum(float(v) for v in s["archivos"].values())


def _lleno(s):
    return _usado(s) >= s["disco_total"] - 0.3


def _log_postgrex(s):
    if s["servicios"]["postgrex"] == "activo":
        return "LOG:  database system is ready to accept connections"
    if _lleno(s):
        return 'PANIC:  could not write to file "pg_wal/xlogtemp.812": No space left on device\nLOG:  database system is shut down'
    return "LOG:  shutting down"


def _log_app(s):
    if s["servicios"]["app"] == "activo":
        return "Servidor de la tienda escuchando en :8080"
    if any("tienda_vieja" in p["comando"] for p in s["procesos"]):
        return ("Error: listen EADDRINUSE: address already in use :::8080\n"
                "    at Server.setupListenHandle (node:net:1897:16)\n"
                "app.service: Main process exited, code=exited, status=1/FAILURE")
    return ("Error: connect ECONNREFUSED 127.0.0.1:5432 (la base de datos no responde)\n"
            "app.service: Failed with result 'exit-code'.")


def _log_webx(s):
    if s["cert"]["vencido"] and not s["webx_recargado"]:
        return 'webx: [warn] ssl certificate "/etc/letsencrypt/live/tienda-don-pepe.co/fullchain.pem" has expired'
    return "webx: configuration file /etc/webx/webx.conf test is successful"


LOGS = {
    "postgrex": _log_postgrex,
    "app": _log_app,
    "webx": _log_webx,
    "ssh": lambda s: "Accepted publickey for admin from 190.85.x.x",
    "cron": lambda s: "CRON[1201]: (root) CMD (certbot renew --quiet) — falló: certbot no está en el PATH del cron",
}


def _arrancar(s, sv):
    """Arranca o recarga un servicio. Devuelve «» si salió bien, o el mensaje de error."""
    srv = s["servicios"]
    if sv == "postgrex":
        if _lleno(s):
            srv["postgrex"] = "falló"
            return "Job for postgrex.service failed. See «journalctl -u postgrex»."
        srv["postgrex"] = "activo"
        return ""
    if sv == "app":
        # app depende de postgrex: si la base de datos está caída, se levanta antes (si hay espacio en el disco)
        if (srv["postgrex"] != "activo" and _arrancar(s, "postgrex")) or any("tienda_vieja" in p["comando"] for p in s["procesos"]):
            srv["app"] = "falló"
            return "Job for app.service failed. See «journalctl -u app»."
        srv["app"] = "activo"
        if not any(p["comando"] == "node /srv/tienda/server.js" for p in s["procesos"]):
            s["procesos"].append({"pid": max(p["pid"] for p in s["procesos"]) + 1, "usuario": "tienda", "comando": "node /srv/tienda/server.js"})
        s["puertos"]["8080"] = "node /srv/tienda/server.js"
        return ""
    if sv == "webx":
        if s["cert"].get("renovado"):
            s["webx_recargado"] = True
        srv["webx"] = "activo"
        return ""
    srv[sv] = "activo"
    return ""


def ejecutar(s, linea):
    """Ejecuta una línea en la sesión `s`, que cambia en el sitio. Devuelve {salida: [líneas], limpiar: bool}."""
    salida = [f"{s['usuario']}@{s['host']}:~$ {linea}"]
    if s.get("caido"):
        salida.append(f"Connection to {s['host']} closed.")
        return {"salida": salida, "limpiar": False}
    a = linea.split()
    if a and a[0] == "sudo":
        a = a[1:]
    if not a:
        return {"salida": salida, "limpiar": False}
    c, r = a[0], a[1:]
    out = salida.append
    srv = s["servicios"]
    no_opciones = [x for x in r if not x.startswith("-")]

    if c == "help":
        out(AYUDA_COMANDOS)
    elif c == "clear":
        return {"salida": [], "limpiar": True}
    elif c == "whoami":
        out(s["usuario"])
    elif c == "uptime":
        out(" 10:47:12 up 213 days,  4:01,  1 user,  load average: 0.42, 0.51, 0.48")
    elif c == "free":
        out("               total        used        free\nMem:           3.8Gi       1.9Gi       1.2Gi\nSwap:          2.0Gi       0.1Gi       1.9Gi")
    elif c == "systemctl":
        acc = r[0] if r else None
        sv0 = r[1] if len(r) > 1 else None
        sv = (sv0 or "").replace(".service", "", 1)
        if sv not in srv:
            out(f"Unit {sv0 or '?'}.service could not be found.")
        elif acc == "status":
            st = srv[sv]
            estado = "active (running)" if st == "activo" else "inactive (dead)" if st == "detenido" else "failed (Result: exit-code)"
            ult = LOGS[sv](s).split("\n")[-2:]
            out(f"● {sv}.service\n     Active: {estado}\n" + "\n".join("     " + x for x in ult))
        elif acc == "stop":
            srv[sv] = "detenido"
            if sv == "ssh":
                s["caido"] = True
                out(f"Connection to {s['host']} closed by remote host. (¡Apagaste el SSH y quedaste por fuera!)")
        elif acc in ("restart", "start", "reload"):
            er = _arrancar(s, sv)
            if er:
                out(er)
        else:
            out("Uso: systemctl status|restart|start|stop|reload <servicio>")
    elif c == "journalctl":
        j = (r.index("-u") if "-u" in r else -1) + 1
        sv = (r[j] if 0 <= j < len(r) else "").replace(".service", "", 1)
        out(LOGS[sv](s) if sv in LOGS else "-- No entries --")
    elif c == "df":
        u, d = _usado(s), s["disco_total"]
        out(f"Filesystem      Size  Used Avail Use% Mounted on\n/dev/vda1        {d}G   {u:.0f}G  {max(0, d - u):.1f}G  {min(100, _redondear(u / d * 100))}% /")
    elif c == "du":
        ruta = no_opciones[0] if no_opciones else "/"
        pre = _sin_final(_sin_final(ruta, "*"), "/")
        m = [(k, float(v)) for k, v in s["archivos"].items() if k.startswith(pre)]
        if m:
            m.sort(key=lambda kv: -kv[1])
            out("\n".join(f"{v:.1f}G\t{k}" for k, v in m))
        else:
            out(f"du: no se puede acceder a '{ruta}': No such file or directory")
    elif c == "ls":
        pre = _sin_final(no_opciones[0] if no_opciones else "/", "/")
        m = [k for k in s["archivos"] if k.startswith(pre + "/") or k == pre]
        out("\n".join(m) if m else f"ls: no se puede acceder a '{pre}': No such file or directory")
    elif c == "rm":
        if not no_opciones:
            out("rm: falta un operando")
        for ru in no_opciones:
            pre = _sin_final(_sin_final(ru, "/"), "*")
            m = [k for k in s["archivos"] if k == pre or k.startswith(pre + "/") or (ru.endswith("*") and k.startswith(pre))]
            if not m:
                out(f"rm: no se puede borrar '{ru}': No such file or directory")
            elif pre in ("", "/"):
                out("rm: es peligroso operar recursivamente sobre '/'")
            else:
                for k in m:
                    del s["archivos"][k]
    elif c == "truncate":
        ru = r[-1] if r else "undefined"
        if ru in s["archivos"]:
            s["archivos"][ru] = 0
        else:
            out(f"truncate: no existe '{ru}'")
    elif c == "ps":
        out("USER       PID  COMMAND\n" + "\n".join(f"{p['usuario'].ljust(9)} {str(p['pid']).rjust(5)}  {p['comando']}" for p in s["procesos"]))
    elif c in ("ss", "netstat"):
        out("State   Local Address:Port   Process\n" + "\n".join(f"LISTEN  0.0.0.0:{k.ljust(14)} {v}" for k, v in s["puertos"].items()))
    elif c == "kill":
        pid = _entero(no_opciones[0]) if no_opciones else None
        p = next((x for x in s["procesos"] if x["pid"] == pid), None) if pid is not None else None
        if p is None:
            out(f"kill: ({pid or '?'}) - No such process")
        elif pid == 1:
            s["procesos"] = [x for x in s["procesos"] if x["pid"] != pid]
            s["caido"] = True
            out("El sistema se apagó. Connection closed. (Mataste el proceso 1: init)")
        else:
            s["procesos"] = [x for x in s["procesos"] if x["pid"] != pid]
            if "server.js" in p["comando"]:
                s["puertos"]["8080"] = "(libre)"
                if "tienda_vieja" not in p["comando"]:
                    srv["app"] = "falló"
                else:
                    s["puertos"].pop("8080", None)
            if "sshd" in p["comando"]:
                srv["ssh"] = "detenido"
                s["caido"] = True
                out("Connection closed. (Mataste el SSH)")
    elif c == "certbot":
        sub = r[0] if r else None
        cert = s["cert"]
        if sub == "certificates":
            out(f"Certificate Name: {cert['dominio']}\n    Expiry Date: {cert['vence']} {'(INVALID: EXPIRED)' if cert['vencido'] else '(VALID)'}")
        elif sub == "renew":
            if cert["vencido"]:
                s["cert"] = {**cert, "vencido": False, "renovado": True, "vence": "2027-03-09"}
                out(f"Renewing an existing certificate for {cert['dominio']}\nCongratulations, all renewals succeeded.\n(recuerda recargar el servidor web)")
            else:
                out("No renewals were attempted. Certificates are not due for renewal yet.")
        else:
            out("Uso: certbot certificates | certbot renew")
    elif c == "curl":
        cert = s["cert"]
        if cert["vencido"] or (cert.get("renovado") and not s["webx_recargado"]):
            out("curl: (60) SSL certificate problem: certificate has expired")
        elif srv["webx"] != "activo":
            out("curl: (7) Failed to connect to localhost port 443")
        elif srv["app"] != "activo":
            out("HTTP/2 502\nserver: webx\n(Bad Gateway: webx no encuentra la app en :8080)")
        else:
            out("HTTP/2 200\nserver: webx\ncontent-type: text/html\n(la tienda responde bien ✔)")
    elif c in ("exit", "logout"):
        out("Para terminar toca «Listo» o «Salir» arriba.")
    else:
        out(f"{c}: command not found")
    return {"salida": salida, "limpiar": False}
