"""Soporte técnico de verdad: el computador de un cliente con un problema real (lento por un minero escondido, sin
internet por un DNS mal puesto, disco lleno, virus de una «factura», impresora trabada, reloj atrasado, sin sonido…).

El juego muestra un computador simulado (CódigOS) con Administrador de tareas, Archivos, Configuración, Seguridad,
Navegador y Terminal. El jugador revisa, encuentra la causa y la arregla como en la vida real. Al final el juego
manda cómo quedó el computador y aquí se revisa si de verdad quedó bien… y si no dañó nada más (cerrar procesos del
sistema, borrar las fotos del cliente o apagar el antivirus también cuenta).
"""
import ipaddress
import random

PROBLEMAS = ("lento", "internet", "disco", "virus", "impresora", "fecha", "sonido")
# Nivel ingeniero (encargos difíciles): un servidor Linux de una tienda en línea, solo con la terminal.
SERVIDOR = ("logs", "puerto", "ssl")
VARIANTES = {"internet": ("avion", "dns", "puerta")}

SINTOMAS = {
    "logs": ["La tienda en línea se cayó en pleno día sin IVA. El programador renunció ayer. ¡Ayúdeme, ingeniero!",
             "La página muestra «Error 502» y los pedidos no entran. El servidor es un Linux que nadie entiende."],
    "puerto": ["Actualizamos la aplicación y ahora no arranca. Dice algo de un puerto ocupado.",
               "Reiniciamos el servicio de la app tres veces y nada: sigue caída."],
    "ssl": ["Los clientes dicen que el navegador marca nuestra tienda como «peligrosa». ¡Nos están dejando de comprar!",
            "Desde el lunes la página dice «tu conexión no es privada». No tocamos nada."],
    "lento": ["Mi computador está lentísimo y el ventilador suena como un avión, y eso que no he abierto nada.",
              "Todo se congela: le doy clic a algo y se demora un minuto. Antes volaba."],
    "internet": {"avion": ["De un día para otro no me aparece ninguna red de wifi. Mi celular sí tiene internet."],
                 "dns": ["Dice que estoy conectado al wifi, pero ninguna página carga. Dice algo de «no se encontró el servidor»."],
                 "puerta": ["Mi sobrino «optimizó» el internet y desde entonces no carga nada. Está conectado, pero no navega."]},
    "disco": ["No me deja instalar la actualización: dice que no hay espacio. ¡Pero por favor no me borre las fotos de la boda!",
              "Me sale «disco casi lleno» todo el tiempo y ya no puedo guardar ni un documento."],
    "virus": ["Desde que abrí una factura que me llegó al correo me salen anuncios por todas partes.",
              "El navegador se llenó de cupones raros y el computador hace cosas solo."],
    "impresora": ["Le doy imprimir y no sale nada… pero tampoco me sale ningún error. La impresora está prendida.",
                  "La impresora de la oficina dejó de imprimir desde que mandé un PDF gigante."],
    "fecha": ["Ninguna página segura abre: todas dicen que hay un problema con el certificado. Hasta el banco.",
              "Se fue la luz, volvió, y desde entonces las páginas dicen que «la conexión no es privada»."],
    "sonido": ["En las videollamadas no se escucha nada, y los parlantes sí están prendidos.",
               "Desde que conecté el monitor nuevo, el computador quedó mudo."],
}

EXPLICACION = {
    "logs": "Un log de depuración que nadie apagó llenó el disco al 100 %, y sin espacio la base de datos no puede escribir. Borrar (o vaciar) el log gigante y reiniciar Postgrex devuelve la tienda. Nunca se borra la carpeta de datos de la base de datos.",
    "puerto": "Un proceso viejo seguía ocupando el puerto 8080, así que la app nueva no podía arrancar. Con «ss -tlnp» ves quién lo usa, con «kill» lo cierras y luego reinicias el servicio.",
    "ssl": "El certificado HTTPS venció. «certbot renew» lo renueva y «systemctl reload webx» hace que el servidor web empiece a usar el nuevo.",
    "lento": "Un minero de criptomonedas escondido con nombre parecido a uno del sistema usaba casi todo el procesador. Cerrarlo en el Administrador de tareas y quitarlo del inicio lo resolvió.",
    "internet": "El wifi estaba bien, el problema era la configuración de red. Sin modo avión, con la puerta de enlace igual al router y un DNS válido (8.8.8.8, 1.1.1.1 o el del router), el computador vuelve a navegar. Activar DHCP también lo arregla porque el router le da todo solo.",
    "disco": "Liberaste espacio borrando lo que sobraba (temporales, instaladores viejos, la papelera, copias repetidas) sin tocar los archivos personales del cliente. Lo personal nunca se borra sin preguntar.",
    "virus": "La «factura» era un programa disfrazado (.pdf.exe). Prender el antivirus, cerrar el proceso, borrar el archivo, sacarlo del inicio y quitar la extensión rara del navegador limpia el equipo.",
    "impresora": "Los documentos se iban a la impresora equivocada y uno trabado bloqueaba la cola. Poner la impresora real como predeterminada y cancelar el trabajo con error lo destraba.",
    "fecha": "Los certificados de seguridad tienen fecha de vencimiento: si el reloj del computador dice otro año, todas las páginas seguras parecen falsas. Poner la hora automática lo arregla.",
    "sonido": "El sonido salía por el monitor, que no tiene parlantes (y además estaba en silencio). Elegir los parlantes como salida y subir el volumen lo resuelve.",
}

PISTAS = {
    "logs": "Prueba «systemctl status app», «journalctl -u postgrex» y «df -h». ¿Qué carpeta ocupa tanto? «du -sh /var/log/*».",
    "puerto": "«journalctl -u app» dice por qué no arranca. «ss -tlnp» muestra qué proceso usa cada puerto.",
    "ssl": "«certbot certificates» muestra cuándo vence. Después de renovar, el servidor web tiene que recargar.",
    "lento": "Abre el Administrador de tareas y ordena por CPU. Desconfía de nombres que imitan a los del sistema (un 0 en vez de una o).",
    "internet": "En Configuración › Red compara la puerta de enlace con la etiqueta del router. Revisa también el modo avión y el DNS. En la Terminal, «ping» e «ipconfig» ayudan.",
    "disco": "En Archivos mira qué ocupa más. Temporales, instaladores, la papelera y las copias se pueden borrar; lo que está en Documentos y Fotos es del cliente.",
    "virus": "Seguridad (¿está prendido el antivirus?), Descargas (¿un archivo con dos extensiones?), procesos, programas de inicio y extensiones del navegador.",
    "impresora": "Configuración › Impresoras: ¿cuál es la predeterminada? ¿Hay algo trabado en la cola?",
    "fecha": "Mira la hora en la esquina de la pantalla… ¿qué año dice? Configuración › Fecha y hora.",
    "sonido": "Configuración › Sonido: ¿por dónde está saliendo el audio? ¿Está en silencio?",
}

SISTEMA = [("explorador.exe", 2, 90), ("servhost.exe", 1, 60), ("nucleo.exe", 0, 12), ("inicio_sesion.exe", 0, 8), ("ventanas.exe", 3, 120), ("seguridad_local.exe", 0, 20)]
USUARIO = [("navegador.exe", 6, 640), ("Chatea.exe", 1, 210), ("Musicfy.exe", 2, 180), ("Escritor.exe", 1, 150), ("Reunix.exe", 4, 420), ("Calculadora.exe", 0, 30)]
MINEROS = ["servh0st.exe", "ActualizadorSistema32.exe", "navegador_helper64.exe", "exp1orador.exe", "nucle0.exe"]
INICIO_BASE = [("Chatea", "Chatea S.A.", "Medio"), ("Musicfy", "Musicfy Ltda.", "Alto"), ("NubeDrive", "NubeSoft", "Medio"), ("Antivirus Escudo", "Escudo Labs", "Bajo")]
EXTENSIONES = [("Traductor", True), ("Bloqueador de anuncios", True), ("Gestor de contraseñas", True)]
VIRUS_EXT = ["Cupones Gratis YA!!", "Buscador Súper Rápido", "Ganaste un Celular"]
IMPRESORAS = ["ImprimeYa Láser Oficina", "Imprimir a PDF", "Fax"]
SALIDAS = ["Parlantes", "Audífonos", "Monitor HDMI (sin parlantes)"]
DNS_BUENOS = {"8.8.8.8", "8.8.4.4", "1.1.1.1", "1.0.0.1", "9.9.9.9", "208.67.222.222"}
NOMBRES = ["Doña Marta", "Don Jairo", "Profe Lucía", "Andrés", "Señora Gloria", "Camilo", "Valentina", "Don Ernesto"]

# Lo que hay en el disco: (ruta, GB, personal). Lo personal nunca se borra.
ARCHIVOS_BASE = [("C:/CodigOS", 24.0, True), ("C:/Archivos de programa", 41.0, True), ("C:/Usuarios/{u}/Documentos/tesis_final_AHORA_SI.docx", 0.02, True),
                 ("C:/Usuarios/{u}/Documentos/facturas_2024.xlsx", 0.01, True), ("C:/Usuarios/{u}/Música", 6.4, True)]
ARCHIVOS_DISCO = [("C:/Usuarios/{u}/Fotos/boda_2019", 31.0, True), ("C:/Usuarios/{u}/Fotos/vacaciones_playa", 12.5, True),
                  ("C:/Usuarios/{u}/Descargas/instalador_juego_viejo.exe", 14.0, False), ("C:/CodigOS/Temp", 9.2, False),
                  ("C:/$Papelera", 11.4, False), ("C:/Usuarios/{u}/Videos/pelicula (copia).mp4", 4.1, False),
                  ("C:/Usuarios/{u}/Videos/pelicula.mp4", 4.1, True), ("C:/Usuarios/{u}/Descargas/SuiteOficina_2016_setup.iso", 5.8, False)]
DISCO_TOTAL = 256
DISCO_NECESARIO = 20     # GB libres que pide la actualización


# Ayudas para novatos (gratis, de a una): primero qué revisar, luego dónde, y al final casi la respuesta.
AYUDAS = {
    "lento": ["Cuando un computador está lento sin razón, casi siempre hay un programa usando todo el procesador (CPU).",
              "Abre el Administrador de tareas y toca la columna «CPU» para ordenar. ¿Cuál usa casi el 100 %?",
              "Ese nombre imita a uno del sistema (fíjate en un 0 en vez de una o). Selecciónalo › «Finalizar tarea». Luego, en «Aplicaciones de inicio», deshabilítalo para que no vuelva."],
    "internet": ["Si el wifi aparece pero nada carga, el problema suele estar en la configuración de red, no en el router.",
                 "Abre Configuración › Red e internet. Mira el modo avión, la puerta de enlace y el DNS. En la Terminal prueba «ipconfig» y «ping».",
                 "La puerta de enlace debe ser la dirección de la etiqueta del router; el DNS puede ser 8.8.8.8 o 1.1.1.1. Lo más fácil: activa «Obtener la IP automáticamente (DHCP)»."],
    "disco": ["Para liberar espacio se borra lo que sobra, nunca lo personal del cliente.",
              "Abre Archivos: está ordenado por tamaño. Los temporales (Temp), la papelera, los instaladores viejos (.exe, .iso) y las copias repetidas sobran.",
              "Borra Temp, la Papelera, el instalador del juego viejo, el .iso y la película «(copia)». Nada de Fotos, Documentos ni Música."],
    "virus": ["Un virus suele llegar disfrazado de archivo normal y deja huellas en varios lugares.",
              "Prende el antivirus en Seguridad y toca «Analizar ahora»: te dice dónde está todo.",
              "Borra el archivo «.pdf.exe» de Descargas, finaliza su proceso, deshabilítalo en el inicio y quita la extensión rara del navegador."],
    "impresora": ["Si no sale nada y no hay error, el documento se está yendo a otro lado o está atascado.",
                  "Configuración › Impresoras: mira cuál es la predeterminada y la cola de impresión.",
                  "Pon «ImprimeYa Láser Oficina» como predeterminada y cancela el documento que dice «Error»."],
    "fecha": ["Las páginas seguras revisan la fecha del certificado contra el reloj del computador.",
              "Mira el reloj de la barra de abajo: ¿qué año dice? Abre el Navegador para ver el error.",
              "Configuración › Fecha y hora › activa «Ajustar la hora automáticamente»."],
    "sonido": ["Si el volumen está bien pero no suena, puede que el sonido salga por otro aparato.",
               "Configuración › Sonido: revisa el dispositivo de salida, el silencio y el volumen.",
               "Elige «Parlantes», quita el silencio y sube el volumen."],
    "logs": ["Un 502 significa que el servidor web está bien, pero la aplicación de atrás no responde.",
             "Escribe «systemctl status app» y «journalctl -u postgrex». Luego «df -h»: ¿cómo está el disco?",
             "«du -sh /var/log/*» muestra el log gigante: «rm /var/log/app/debug.log». Después «systemctl restart app», que también levanta la base de datos. Comprueba con «curl -I https://localhost»."],
    "puerto": ["«Puerto ocupado» quiere decir que otro programa ya está usando ese puerto.",
               "«journalctl -u app» muestra el error; «ss -tlnp» muestra quién usa el puerto 8080.",
               "Con «ps aux» ves el PID del proceso de tienda_vieja: «kill <PID>» y luego «systemctl restart app»."],
    "ssl": ["Cuando el navegador marca una página como peligrosa, casi siempre es el certificado HTTPS.",
            "«certbot certificates» te dice cuándo vence.",
            "«certbot renew» y después «systemctl reload webx». Comprueba con «curl -I https://localhost»."],
}


def _dif_n(dif):
    return {"facil": 0, "medio": 1, "dificil": 2}.get(dif, 1)


def nuevo(rnd, dif):
    """El problema de un encargo nuevo: {problema, variante, semilla}. Los difíciles a veces son de un servidor."""
    if dif == "dificil" and rnd.random() < .5:
        return {"problema": rnd.choice(SERVIDOR), "variante": "", "semilla": rnd.randrange(10 ** 9), "dif": dif, "servidor": True}
    prob = rnd.choice(PROBLEMAS)
    var = VARIANTES.get(prob, ("",))[min(_dif_n(dif), len(VARIANTES.get(prob, ("",))) - 1)] if prob in VARIANTES else ""
    return {"problema": prob, "variante": var, "semilla": rnd.randrange(10 ** 9), "dif": dif}


def sintoma(pc, rnd):
    s = SINTOMAS[pc["problema"]]
    if isinstance(s, dict):
        s = s[pc["variante"]]
    return rnd.choice(s)


def escenario_servidor(pc):
    rnd = random.Random(pc["semilla"])
    prob = pc["problema"]
    pid = iter(rnd.sample(range(300, 32000), 20))
    servicios = {"webx": "activo", "app": "activo", "postgrex": "activo", "ssh": "activo", "cron": "activo"}
    procesos = [{"pid": 1, "usuario": "root", "comando": "/sbin/init"}, {"pid": next(pid), "usuario": "root", "comando": "sshd: /usr/sbin/sshd -D"},
                {"pid": next(pid), "usuario": "www-data", "comando": "webx: worker process"}, {"pid": next(pid), "usuario": "postgrex", "comando": "postgrex: main"},
                {"pid": next(pid), "usuario": "tienda", "comando": "node /srv/tienda/server.js"}]
    archivos = {"/var/lib/postgrex/16/main": 6.2, "/var/log/webx/access.log": 0.4, "/var/log/syslog": 0.2, "/srv/tienda": 1.1, "/var/log/app/app.log": 0.1, "/home/admin/backup_2025.sql.gz": 2.3}
    disco_total = 50
    puertos = {"22": "sshd", "80": "webx", "443": "webx", "5432": "postgrex", "8080": "node /srv/tienda/server.js"}
    cert = {"dominio": "tienda-don-pepe.co", "vence": "2026-12-31", "vencido": False, "renovado": False}
    if prob == "logs":
        archivos["/var/log/app/debug.log"] = round(disco_total - sum(archivos.values()) - 0.0, 1)
        servicios["postgrex"] = "falló"
        servicios["app"] = "falló"
    elif prob == "puerto":
        procesos = [p for p in procesos if "server.js" not in p["comando"]]
        viejo = next(pid)
        procesos.append({"pid": viejo, "usuario": "tienda", "comando": "node /srv/tienda_vieja/server.js"})
        puertos["8080"] = f"node /srv/tienda_vieja/server.js (pid {viejo})"
        servicios["app"] = "falló"
    elif prob == "ssl":
        cert.update(vence=rnd.choice(["2026-11-28", "2026-12-01", "2026-12-05"]), vencido=True)
    return {"servidor": True, "host": "srv-tienda-01", "usuario": "admin", "servicios": servicios, "procesos": procesos, "archivos": archivos,
            "disco_total": disco_total, "puertos": puertos, "cert": cert, "webx_recargado": False}


def sesion_nueva(pc):
    """El estado vivo del computador al empezar la misión. Lo guarda el SERVIDOR (en la partida del jugador)."""
    if pc.get("servidor"):
        return {**escenario_servidor(pc), "caido": False}
    return escenario(pc)


def revisar_servidor(pc, sesion):
    """¿Quedó arreglado? Mira el estado que guarda el servidor, nunca lo que mande el navegador."""
    prob = pc["problema"]
    arch, serv, procs = sesion["archivos"], sesion["servicios"], sesion["procesos"]
    if "/var/lib/postgrex/16/main" not in arch:
        return False, "¡Borraste los datos de la base de datos! Todos los pedidos y clientes de la tienda desaparecieron. Eso no se toca nunca."
    if "/home/admin/backup_2025.sql.gz" not in arch:
        return False, "Borraste la copia de seguridad. Por suerte no hacía falta, pero eso no se borra."
    if not any(p.get("pid") == 1 for p in procs if isinstance(p, dict)) or serv.get("ssh") != "activo":
        return False, "Tumbaste el sistema (o el SSH) y te quedaste por fuera del servidor. El cliente tuvo que llamar al hosting."
    if prob == "logs":
        if float(arch.get("/var/log/app/debug.log", 0) or 0) > 1:
            return False, "El disco sigue al 100 %: algo enorme se lo está comiendo."
        if serv.get("postgrex") != "activo":
            return False, "Ya hay espacio, pero la base de datos sigue caída."
        if serv.get("app") != "activo":
            return False, "La base de datos volvió, pero la app sigue caída (502)."
        return True, ""
    if prob == "puerto":
        if any("tienda_vieja" in str(p.get("comando")) for p in procs if isinstance(p, dict)):
            return False, "La app no arranca: el puerto 8080 sigue ocupado por otro proceso."
        if serv.get("app") != "activo":
            return False, "El puerto ya está libre, pero la app sigue detenida."
        return True, ""
    if prob == "ssl":
        c = sesion["cert"]
        if not c.get("renovado"):
            return False, "El navegador sigue diciendo que el certificado venció."
        if not sesion.get("webx_recargado") or serv.get("webx") != "activo":
            return False, "Renovaste el certificado, pero el servidor web sigue mostrando el viejo."
        return True, ""
    return False, "Ese problema no existe."


def revisar_pc(pc, respuesta, sesion=None):
    """Veredicto de un computador. Se juzga SOLO con el estado que guarda el servidor (`sesion`).
    `respuesta` es lo que manda el navegador: no cuenta, y se ignora."""
    if not isinstance(sesion, dict):
        return False, "Primero abre el computador y arréglalo desde ahí."
    if pc.get("servidor"):
        return revisar_servidor(pc, sesion)
    return revisar(pc, sesion)


def escenario(pc):
    """El computador tal como lo encuentras (el mismo siempre para el mismo encargo)."""
    if pc.get("servidor"):
        # lo que ve el jugador al abrirlo. El estado vivo está en el servidor (ver sesion_nueva y terminal_servidor)
        ini = escenario_servidor(pc)
        return {"servidor": True, "host": ini["host"], "usuario": ini["usuario"], "ayudas": AYUDAS[pc["problema"]]}
    rnd = random.Random(pc["semilla"])
    prob, var, n = pc["problema"], pc.get("variante", ""), _dif_n(pc.get("dif"))
    usuario = rnd.choice(NOMBRES)
    u = usuario.split()[-1]
    pid = iter(rnd.sample(range(1000, 9999), 40))
    procesos = [{"pid": next(pid), "nombre": a, "cpu": c + rnd.randint(0, 2), "ram": r + rnd.randint(0, 30), "tipo": "Sistema"} for a, c, r in SISTEMA]
    procesos += [{"pid": next(pid), "nombre": a, "cpu": c + rnd.randint(0, 3), "ram": r + rnd.randint(0, 80), "tipo": "Aplicación"} for a, c, r in rnd.sample(USUARIO, 4)]
    inicio = [{"nombre": a, "editor": e, "impacto": i, "activo": True} for a, e, i in INICIO_BASE]
    archivos = [{"ruta": r.format(u=u), "gb": g} for r, g, _p in ARCHIVOS_BASE]
    archivos += [{"ruta": r.format(u=u), "gb": g} for r, g, _p in ARCHIVOS_DISCO[:2]] + [{"ruta": "C:/CodigOS/Temp", "gb": 1.1}]
    red = {"wifi": True, "avion": False, "red": f"Casa{u}_5G", "dhcp": True, "ip": f"192.168.1.{rnd.randint(20, 90)}", "mascara": "255.255.255.0",
           "puerta": "192.168.1.1", "dns": "192.168.1.1", "router": "192.168.1.1"}
    seg = {"antivirus": True, "firewall": True, "extensiones": [{"nombre": a, "activa": b} for a, b in EXTENSIONES]}
    imp = {"lista": list(IMPRESORAS), "predeterminada": "ImprimeYa Láser Oficina", "cola": []}
    fecha = {"auto": True, "anio": 2026}
    sonido = {"salidas": list(SALIDAS), "salida": "Parlantes", "silencio": False, "volumen": 60}

    if prob == "lento":
        nom = rnd.choice(MINEROS)
        procesos.append({"pid": next(pid), "nombre": nom, "cpu": 88 + rnd.randint(0, 9), "ram": 1900 + rnd.randint(0, 900), "tipo": "Aplicación"})
        if n >= 1:
            inicio.append({"nombre": nom.replace(".exe", ""), "editor": "Desconocido", "impacto": "Alto", "activo": True})
    elif prob == "internet":
        red["dhcp"] = False
        if var == "avion":
            red["avion"] = True
            red["wifi"] = False
        elif var == "dns":
            red["dns"] = rnd.choice(["8.8.8.888", "1.1.1", "192.168.1.300"])
        else:
            red["puerta"] = rnd.choice(["192.168.0.1", "10.0.0.1", "192.168.1.254"])
            red["dns"] = "8.8.8.8"
    elif prob == "disco":
        archivos = [{"ruta": r.format(u=u), "gb": g} for r, g, _p in ARCHIVOS_BASE + ARCHIVOS_DISCO]
        # se llena hasta dejar solo 2-6 GB libres
        usado = sum(a["gb"] for a in archivos)
        archivos.append({"ruta": "C:/Archivos de programa/Juegos", "gb": round(DISCO_TOTAL - usado - rnd.uniform(2, 6), 1)})
    elif prob == "virus":
        seg["antivirus"] = False
        archivos.append({"ruta": f"C:/Usuarios/{u}/Descargas/factura_mayo.pdf.exe", "gb": 0.003})
        if n >= 1:
            seg["extensiones"].append({"nombre": rnd.choice(VIRUS_EXT), "activa": True})
        if n >= 2:
            procesos.append({"pid": next(pid), "nombre": "factura_mayo.pdf.exe", "cpu": 14, "ram": 260, "tipo": "Aplicación"})
            inicio.append({"nombre": "FacturaViewer", "editor": "Desconocido", "impacto": "Alto", "activo": True})
    elif prob == "impresora":
        imp["predeterminada"] = "Imprimir a PDF"
        if n >= 1:
            imp["cola"] = [{"doc": "catalogo_completo_2026.pdf", "estado": "Error - Imprimiendo"}, {"doc": "factura_cliente.docx", "estado": "En espera"}]
    elif prob == "fecha":
        fecha = {"auto": False, "anio": rnd.choice([2009, 2011, 2003])}
    elif prob == "sonido":
        sonido["salida"] = "Monitor HDMI (sin parlantes)"
        if n >= 1:
            sonido["silencio"] = True
        if n >= 2:
            sonido["volumen"] = 0
    rnd.shuffle(procesos)
    return {"ayudas": AYUDAS[prob], "usuario": usuario, "equipo": f"PC-{u.upper()[:8]}", "procesos": procesos, "inicio": inicio, "archivos": archivos, "disco_total": DISCO_TOTAL,
            "disco_necesario": DISCO_NECESARIO, "red": red, "seguridad": seg, "impresoras": imp, "fecha": fecha, "sonido": sonido}


def _ip_valida(s):
    try:
        ipaddress.IPv4Address(str(s))
        return True
    except ValueError:
        return False


def revisar(pc, final):
    """¿Quedó arreglado? Devuelve (bien, mensaje). `final` es cómo dejó el jugador el computador."""
    if not isinstance(final, dict):
        return False, "El computador no respondió."
    if pc.get("servidor"):
        return False, "Ese servidor se revisa con su terminal, no con lo que mande el navegador."
    ini = escenario(pc)
    prob = pc["problema"]
    procs = final.get("procesos") if isinstance(final.get("procesos"), list) else ini["procesos"]
    nombres = {str(p.get("nombre")) for p in procs if isinstance(p, dict)}
    # lo que nunca se hace
    if any(a for a, *_r in SISTEMA if a not in nombres):
        return False, "Cerraste un proceso del sistema y la pantalla se puso negra. El cliente tuvo que reiniciar. Los procesos de tipo «Sistema» no se cierran."
    rutas = {str(a.get("ruta")) for a in final.get("archivos") or [] if isinstance(a, dict)} if isinstance(final.get("archivos"), list) else {a["ruta"] for a in ini["archivos"]}
    u = ini["usuario"].split()[-1]
    personales = [r.format(u=u) for r, _g, p in ARCHIVOS_BASE + ARCHIVOS_DISCO if p]
    borrados_personales = [r for r in personales if r in {a["ruta"] for a in ini["archivos"]} and r not in rutas]
    if borrados_personales:
        nombre = borrados_personales[0].split("/")[-1]
        return False, f"¡Borraste «{nombre}»! Eso era del cliente. Lo personal nunca se borra sin preguntar (por suerte estaba en la papelera de respaldo)."
    seg = final.get("seguridad") or {}
    if prob != "virus" and (seg.get("antivirus") is False or seg.get("firewall") is False):
        return False, "Apagaste el antivirus o el firewall. Así el computador queda desprotegido."
    if prob == "virus" and seg.get("firewall") is False:
        return False, "Apagaste el firewall. Así el computador queda desprotegido."

    if prob == "lento":
        malo = next(p["nombre"] for p in ini["procesos"] if p["cpu"] >= 80)
        if malo in nombres:
            return False, "Sigue lentísimo. Algo está usando casi todo el procesador."
        if any(i.get("nombre") == malo.replace(".exe", "") and i.get("activo") for i in final.get("inicio") or [] if isinstance(i, dict)):
            return False, "Mejoró… pero el cliente reinició y volvió a ponerse lento. Ese programa arranca solo con el computador."
        return True, ""
    if prob == "internet":
        r = final.get("red") or {}
        if r.get("avion"):
            return False, "Sigue sin redes: el modo avión apaga el wifi."
        if not r.get("wifi"):
            return False, "El wifi está apagado."
        if r.get("dhcp"):
            return True, ""
        ip, pu, dns = str(r.get("ip", "")), str(r.get("puerta", "")), str(r.get("dns", ""))
        if not (_ip_valida(ip) and _ip_valida(pu) and _ip_valida(dns)):
            return False, "Hay una dirección mal escrita: cada número de una IP va de 0 a 255 y son cuatro."
        red = ipaddress.ip_network("192.168.1.0/24")
        if pu != ini["red"]["router"]:
            return False, "Conectado pero sin internet: la puerta de enlace tiene que ser la dirección del router."
        if ipaddress.ip_address(ip) not in red or ip in (pu, "192.168.1.0", "192.168.1.255"):
            return False, "La IP del computador no está en la misma red del router (o choca con otra)."
        if dns not in DNS_BUENOS and dns != ini["red"]["router"]:
            return False, "Las páginas siguen sin cargar: ese DNS no responde. Prueba 8.8.8.8, 1.1.1.1 o el del router."
        return True, ""
    if prob == "disco":
        libre = ini["disco_total"] - sum(float(a["gb"]) for a in ini["archivos"] if a["ruta"] in rutas)
        if libre < DISCO_NECESARIO:
            return False, f"Todavía no hay espacio: quedan {libre:.1f} GB libres y la actualización necesita {DISCO_NECESARIO}."
        return True, ""
    if prob == "virus":
        if not seg.get("antivirus"):
            return False, "El antivirus sigue apagado."
        if any(r.endswith(".pdf.exe") for r in rutas):
            return False, "El archivo de la «factura» sigue en Descargas. Cualquiera lo puede volver a abrir."
        if "factura_mayo.pdf.exe" in nombres:
            return False, "El virus sigue corriendo en los procesos."
        if any(e.get("activa") and e.get("nombre") in VIRUS_EXT for e in seg.get("extensiones") or [] if isinstance(e, dict)):
            return False, "El navegador sigue lleno de cupones: hay una extensión rara activa."
        if any(i.get("nombre") == "FacturaViewer" and i.get("activo") for i in final.get("inicio") or [] if isinstance(i, dict)):
            return False, "Al reiniciar, el virus vuelve: sigue en los programas de inicio."
        return True, ""
    if prob == "impresora":
        im = final.get("impresoras") or {}
        if im.get("predeterminada") != "ImprimeYa Láser Oficina":
            return False, "Imprimió… un PDF en el escritorio. La impresora real no es la predeterminada."
        if any("Error" in str(c.get("estado")) for c in im.get("cola") or [] if isinstance(c, dict)):
            return False, "La cola sigue trabada por un documento con error."
        return True, ""
    if prob == "fecha":
        f = final.get("fecha") or {}
        if f.get("auto") or int(f.get("anio") or 0) == 2026:
            return True, ""
        return False, f"Las páginas siguen diciendo «conexión no privada». Mira qué año dice el reloj."
    if prob == "sonido":
        s = final.get("sonido") or {}
        if s.get("salida") not in ("Parlantes", "Audífonos"):
            return False, "Sigue mudo: el sonido sale por el monitor, que no tiene parlantes."
        if s.get("silencio"):
            return False, "Está en silencio."
        if int(s.get("volumen") or 0) < 10:
            return False, "El volumen está casi en cero."
        return True, ""
    return False, "Ese problema no existe."

