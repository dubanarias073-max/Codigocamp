"""Repositorios Git de los equipos, alojados en CódigoCamp (como GitHub, pero en tu servidor).

Usa dulwich (Git escrito en Python): el servidor NO necesita tener Git instalado. Cada repositorio es una carpeta
«bare» en  almacen_archivos/_equipos/<equipo>/<repo>.git  y se puede clonar y enviar con cualquier Git:
el de Trabajo (en el navegador), el de tu computador a través del Conector, tu editor, GitHub Desktop…
"""
import difflib
import io
import os
import shutil
import threading
import time
import zipfile
from pathlib import Path

from dulwich.diff_tree import tree_changes
from dulwich.graph import can_fast_forward, find_merge_base
from dulwich.objects import Blob, Commit, Tree
from dulwich.repo import Repo

CERO = b"0" * 40
MAX_TEXTO = 1024 * 1024          # archivos de más de 1 MB no se muestran como texto
MAX_DIFF_LINEAS = 1500           # por archivo
MAX_CAMBIOS = 300                # archivos por comparación
_CANDADOS = {}
_CANDADO_GLOBAL = threading.Lock()


class ErrorRepo(Exception):
    """Error con mensaje para la persona (en español)."""


def candado(ruta):
    """Un candado por repositorio: pushes y fusiones no se pisan entre sí."""
    with _CANDADO_GLOBAL:
        return _CANDADOS.setdefault(str(ruta), threading.Lock())


def carpeta_equipos(app):
    return Path(app.config["ALMACEN_ARCHIVOS"]) / "_equipos"


def ruta_repo(app, equipo_id, repo_id):
    return carpeta_equipos(app) / str(int(equipo_id)) / f"{int(repo_id)}.git"


def abrir(ruta):
    try:
        return Repo(str(ruta))
    except Exception as error:  # noqa: BLE001
        raise ErrorRepo("No se encontró el repositorio en el servidor.") from error


def _firma(nombre, correo):
    nombre = (nombre or "estudiante").replace("<", "").replace(">", "").strip() or "estudiante"
    correo = (correo or "estudiante@codigocamp.local").replace("<", "").replace(">", "").strip()
    return f"{nombre} <{correo}>".encode()


def _commit(repo, arbol_id, padres, mensaje, autor):
    c = Commit()
    c.tree = arbol_id
    c.parents = list(padres)
    c.author = c.committer = autor
    c.commit_time = c.author_time = int(time.time())
    c.commit_timezone = c.author_timezone = time.localtime().tm_gmtoff or 0
    c.encoding = b"UTF-8"
    c.message = mensaje.encode("utf-8") if isinstance(mensaje, str) else mensaje
    repo.object_store.add_object(c)
    return c.id


def crear(ruta, nombre, descripcion="", autor=("estudiante", None), con_readme=True):
    """Crea el repositorio vacío (rama main) y, si se pide, con un README.md inicial."""
    ruta = Path(ruta)
    if ruta.exists():
        raise ErrorRepo("Ya existe un repositorio con ese número.")
    ruta.parent.mkdir(parents=True, exist_ok=True)
    repo = Repo.init_bare(str(ruta), mkdir=True)
    repo.refs.set_symbolic_ref(b"HEAD", b"refs/heads/main")
    with open(ruta / "description", "w", encoding="utf-8") as f:
        f.write(descripcion or nombre)
    if con_readme:
        texto = f"# {nombre}\n\n{descripcion or 'Proyecto de nuestro equipo en CódigoCamp.'}\n"
        blob = Blob.from_string(texto.encode("utf-8"))
        arbol = Tree()
        arbol.add(b"README.md", 0o100644, blob.id)
        repo.object_store.add_object(blob)
        repo.object_store.add_object(arbol)
        sha = _commit(repo, arbol.id, [], "Primer commit: README", _firma(*autor))
        repo.refs[b"refs/heads/main"] = sha
    return repo


def mover_a_borrados(app, ruta):
    """Al borrar un repositorio no se pierde: se guarda en _equipos/_borrados (el administrador puede recuperarlo)."""
    ruta = Path(ruta)
    if not ruta.exists():
        return
    destino = carpeta_equipos(app) / "_borrados" / f"{ruta.parent.name}-{ruta.stem}-{int(time.time())}.git"
    destino.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(str(ruta), str(destino))


def tamano(ruta):
    total = 0
    for raiz, _, archivos in os.walk(ruta):
        for a in archivos:
            try:
                total += os.path.getsize(os.path.join(raiz, a))
            except OSError:
                pass
    return total


# ------------------------------------------------------------------------------------------------- lectura ----
def _txt(b):
    return b.decode("utf-8", "replace") if isinstance(b, bytes) else str(b)


def info_commit(c):
    autor = _txt(c.author)
    nombre, _, correo = autor.partition(" <")
    mensaje = _txt(c.message).strip()
    return {"sha": _txt(c.id), "corto": _txt(c.id)[:7], "titulo": mensaje.split("\n")[0][:200], "mensaje": mensaje[:4000],
            "autor": nombre.strip(), "correo": correo.rstrip(">"), "fecha": c.author_time, "padres": [_txt(p) for p in c.parents]}


def rama_defecto(repo):
    try:
        destino = repo.refs.get_symrefs().get(b"HEAD")
        if destino and destino in repo.refs:
            return _txt(destino).replace("refs/heads/", "", 1)
    except Exception:  # noqa: BLE001
        pass
    ramas = sorted(r for r in repo.refs.keys(b"refs/heads/"))
    if b"main" in ramas:
        return "main"
    return _txt(ramas[0]) if ramas else "main"


def ramas(repo):
    lista = []
    for nombre in repo.refs.keys(b"refs/heads/"):
        try:
            c = repo[repo.refs[b"refs/heads/" + nombre]]
            lista.append({"nombre": _txt(nombre), "sha": _txt(c.id), "titulo": info_commit(c)["titulo"], "autor": info_commit(c)["autor"], "fecha": c.commit_time})
        except KeyError:
            continue
    defecto = rama_defecto(repo)
    lista.sort(key=lambda r: (r["nombre"] != defecto, -r["fecha"]))
    return lista


def vacio(repo):
    return not list(repo.refs.keys(b"refs/heads/"))


def resolver(repo, ref=None):
    """Rama, etiqueta o sha → id del commit. None si el repositorio está vacío."""
    if vacio(repo):
        return None
    ref = (ref or rama_defecto(repo)).strip()
    b = ref.encode()
    for nombre in (b"refs/heads/" + b, b"refs/tags/" + b, b):
        try:
            if nombre in repo.refs:
                obj = repo[repo.refs[nombre]]
                while obj.type_name == b"tag":
                    obj = repo[obj.object[1]]
                return obj.id
        except KeyError:
            pass
    if 4 <= len(ref) <= 40 and all(ch in "0123456789abcdef" for ch in ref.lower()):
        try:
            obj = repo[b] if len(ref) == 40 else None
            if obj is None:
                for sha in repo.object_store:
                    if sha.startswith(b.lower()):
                        obj = repo[sha]
                        break
            if obj is not None and obj.type_name == b"commit":
                return obj.id
        except KeyError:
            pass
    raise ErrorRepo(f"No existe la rama o el commit «{ref}».")


def _limpia(ruta):
    partes = [p for p in str(ruta or "").replace("\\", "/").split("/") if p and p != "."]
    if any(p == ".." for p in partes):
        raise ErrorRepo("Ruta no válida.")
    return "/".join(partes)


def _objeto_en(repo, arbol_id, ruta):
    if not ruta:
        return 0o040000, arbol_id
    try:
        return repo[arbol_id].lookup_path(repo.object_store.__getitem__, ruta.encode("utf-8"))
    except KeyError as error:
        raise ErrorRepo(f"No existe «{ruta}» en esa versión.") from error


def arbol(repo, ref=None, ruta=""):
    """Contenido de una carpeta del repositorio: carpetas primero, con el README si lo hay."""
    sha = resolver(repo, ref)
    if sha is None:
        return {"vacio": True, "entradas": [], "readme": None, "commit": None}
    ruta = _limpia(ruta)
    commit = repo[sha]
    modo, oid = _objeto_en(repo, commit.tree, ruta)
    if not (modo & 0o040000):
        raise ErrorRepo("Eso es un archivo, no una carpeta.")
    t = repo[oid]
    entradas, readme = [], None
    for e in t.items():
        nombre = _txt(e.path)
        es_carpeta = bool(e.mode & 0o040000) and e.mode != 0o160000
        item = {"nombre": nombre, "ruta": f"{ruta}/{nombre}" if ruta else nombre, "tipo": "carpeta" if es_carpeta else "archivo"}
        if not es_carpeta and e.mode != 0o160000:
            try:
                item["tamano"] = repo[e.sha].raw_length()
            except KeyError:
                item["tamano"] = 0
            if nombre.lower() in ("readme.md", "readme.txt", "readme") and readme is None and item["tamano"] <= MAX_TEXTO:
                readme = {"nombre": nombre, "texto": _txt(repo[e.sha].as_raw_string())}
        entradas.append(item)
    entradas.sort(key=lambda x: (x["tipo"] != "carpeta", x["nombre"].lower()))
    return {"vacio": False, "entradas": entradas, "readme": readme, "commit": info_commit(commit)}


def archivo(repo, ref, ruta):
    sha = resolver(repo, ref)
    if sha is None:
        raise ErrorRepo("El repositorio está vacío.")
    ruta = _limpia(ruta)
    modo, oid = _objeto_en(repo, repo[sha].tree, ruta)
    if modo & 0o040000:
        raise ErrorRepo("Eso es una carpeta.")
    blob = repo[oid]
    datos = blob.as_raw_string()
    info = {"ruta": ruta, "tamano": len(datos)}
    if len(datos) > MAX_TEXTO or b"\x00" in datos[:8000]:
        info["binario"] = True
        return info, datos
    try:
        info["texto"] = datos.decode("utf-8")
    except UnicodeDecodeError:
        info["texto"] = datos.decode("latin-1")
    return info, datos


def commits(repo, ref=None, limite=30, saltar=0, ruta=None):
    sha = resolver(repo, ref)
    if sha is None:
        return []
    caminos = [_limpia(ruta).encode()] if ruta else None
    lista = []
    for i, entrada in enumerate(repo.get_walker(include=[sha], paths=caminos, max_entries=saltar + limite)):
        if i >= saltar:
            lista.append(info_commit(entrada.commit))
    return lista


def _texto_blob(repo, sha):
    if not sha:
        return ""
    datos = repo[sha].as_raw_string()
    if len(datos) > MAX_TEXTO or b"\x00" in datos[:8000]:
        return None
    return datos.decode("utf-8", "replace")


def _diff(repo, viejo_arbol, nuevo_arbol):
    cambios = []
    for ch in tree_changes(repo.object_store, viejo_arbol, nuevo_arbol):
        if len(cambios) >= MAX_CAMBIOS:
            break
        viejo, nuevo = ch.old, ch.new
        ruta = _txt((nuevo.path if nuevo and nuevo.path else viejo.path))
        tipo = {"add": "nuevo", "delete": "eliminado", "modify": "modificado", "rename": "renombrado", "copy": "copiado"}.get(ch.type, "modificado")
        if (viejo and viejo.mode == 0o160000) or (nuevo and nuevo.mode == 0o160000):
            cambios.append({"ruta": ruta, "tipo": tipo, "binario": True, "mas": 0, "menos": 0, "diff": ""})
            continue
        antes = _texto_blob(repo, viejo.sha if viejo else None)
        despues = _texto_blob(repo, nuevo.sha if nuevo else None)
        item = {"ruta": ruta, "tipo": tipo}
        if tipo == "renombrado":
            item["antes"] = _txt(viejo.path)
        if antes is None or despues is None:
            item.update(binario=True, mas=0, menos=0, diff="")
        else:
            lineas = list(difflib.unified_diff(antes.splitlines(), despues.splitlines(), fromfile="a/" + _txt(viejo.path if viejo and viejo.path else nuevo.path),
                                               tofile="b/" + ruta, lineterm="", n=3))
            item["mas"] = sum(1 for linea in lineas if linea.startswith("+") and not linea.startswith("+++"))
            item["menos"] = sum(1 for linea in lineas if linea.startswith("-") and not linea.startswith("---"))
            item["recortado"] = len(lineas) > MAX_DIFF_LINEAS
            item["diff"] = "\n".join(lineas[:MAX_DIFF_LINEAS])
        cambios.append(item)
    return cambios


def detalle_commit(repo, sha):
    c = repo[resolver(repo, sha)]
    padre = repo[c.parents[0]].tree if c.parents else None
    return {"commit": info_commit(c), "cambios": _diff(repo, padre, c.tree)}


def comparar(repo, destino, origen):
    """Lo que trae `origen` que no está en `destino` (como «Comparar» de GitHub) y si se puede fusionar."""
    d, o = resolver(repo, destino), resolver(repo, origen)
    if d is None or o is None:
        raise ErrorRepo("El repositorio está vacío.")
    bases = find_merge_base(repo, [d, o])
    base = bases[0] if bases else None
    lista = []
    for entrada in repo.get_walker(include=[o], exclude=[d], max_entries=250):
        lista.append(info_commit(entrada.commit))
    cambios = _diff(repo, repo[base].tree if base else None, repo[o].tree)
    if o == d or can_fast_forward(repo, o, d):
        estado = "al_dia"           # destino ya tiene todo
    elif can_fast_forward(repo, d, o):
        estado = "directo"          # fast-forward
    else:
        conflictos = _probar_fusion(repo, base, d, o)[1]
        estado = "conflictos" if conflictos else "fusion"
        if conflictos:
            return {"commits": lista, "cambios": cambios, "estado": estado, "conflictos": conflictos}
    return {"commits": lista, "cambios": cambios, "estado": estado, "conflictos": []}


def _probar_fusion(repo, base, d, o):
    from dulwich.merge import three_way_merge
    try:
        import merge3  # noqa: F401
    except ImportError as error:
        raise ErrorRepo("Falta instalar merge3 en el servidor (pip install -r requirements.txt) para unir ramas que cambiaron las dos.") from error
    arbol_fusion, conflictos = three_way_merge(repo.object_store, repo[base] if base else None, repo[d], repo[o])
    return arbol_fusion, [_txt(c) for c in conflictos]


def fusionar(repo, destino, origen, autor, mensaje):
    """Une `origen` en `destino`: directo (fast-forward) si se puede; si no, un commit de fusión sin conflictos."""
    ref_d = b"refs/heads/" + destino.encode()
    if ref_d not in repo.refs:
        raise ErrorRepo(f"No existe la rama «{destino}».")
    d, o = repo.refs[ref_d], resolver(repo, origen)
    if o == d or can_fast_forward(repo, o, d):
        raise ErrorRepo(f"«{destino}» ya tiene todos los cambios de «{origen}».")
    if can_fast_forward(repo, d, o):
        nuevo = o
    else:
        bases = find_merge_base(repo, [d, o])
        arbol_fusion, conflictos = _probar_fusion(repo, bases[0] if bases else None, d, o)
        if conflictos:
            raise ErrorRepo("Hay conflictos en: " + ", ".join(conflictos[:10]) + ". Resuélvelos en tu rama (git pull origin "
                            f"{destino}, arregla los archivos, commit y push) y vuelve a intentar.")
        repo.object_store.add_object(arbol_fusion)
        nuevo = _commit(repo, arbol_fusion.id, [d, o], mensaje, _firma(*autor))
    if not repo.refs.set_if_equals(ref_d, d, nuevo):
        raise ErrorRepo("Alguien acaba de enviar cambios a esa rama. Vuelve a intentar.")
    return _txt(nuevo)


def _plano(repo, arbol_id, prefijo=b""):
    for e in repo[arbol_id].items():
        ruta = prefijo + e.path
        if e.mode & 0o040000 and e.mode != 0o160000:
            yield from _plano(repo, e.sha, ruta + b"/")
        else:
            yield ruta, (e.mode, e.sha)


def _construir(repo, plano):
    """{b"a/b.txt": (modo, sha)} → id del árbol raíz (crea los árboles intermedios)."""
    raiz = {}
    for ruta, valor in plano.items():
        nodo = raiz
        partes = ruta.split(b"/")
        for p in partes[:-1]:
            nodo = nodo.setdefault(p, {})
            if not isinstance(nodo, dict):
                raise ErrorRepo(f"«{_txt(ruta)}» choca con un archivo del mismo nombre.")
        if isinstance(nodo.get(partes[-1]), dict):
            raise ErrorRepo(f"«{_txt(ruta)}» choca con una carpeta del mismo nombre.")
        nodo[partes[-1]] = valor

    def guardar(nodo):
        t = Tree()
        for nombre, valor in nodo.items():
            if isinstance(valor, dict):
                t.add(nombre, 0o040000, guardar(valor))
            else:
                t.add(nombre, valor[0], valor[1])
        repo.object_store.add_object(t)
        return t.id
    return guardar(raiz)


def subir(repo, rama, archivos, mensaje, autor, reemplazar=False, desde=None, borrar=()):
    """Un commit con estos archivos ({ruta: bytes}) en `rama` (como «Subir archivos» de GitHub).
    reemplazar=True: la rama queda EXACTAMENTE con estos archivos (lo que no venga se borra)."""
    ref = b"refs/heads/" + rama.encode()
    padre = repo.refs[ref] if ref in repo.refs else (resolver(repo, desde) if not vacio(repo) else None)
    plano = {} if reemplazar or padre is None else dict(_plano(repo, repo[padre].tree))
    for ruta, datos in archivos.items():
        ruta = _limpia(ruta)
        if not ruta or ruta.split("/")[0] == ".git":
            continue
        blob = Blob.from_string(datos)
        repo.object_store.add_object(blob)
        plano[ruta.encode("utf-8")] = (0o100755 if ruta.endswith(".sh") else 0o100644, blob.id)
    for ruta in borrar or ():
        ruta = _limpia(ruta)
        if ruta:
            plano.pop(ruta.encode("utf-8"), None)
    if not plano:
        raise ErrorRepo("No hay archivos para subir.")
    arbol_id = _construir(repo, plano)
    if padre is not None and repo[padre].tree == arbol_id:
        raise ErrorRepo("No hay cambios: el repositorio ya tiene esos archivos tal cual.")
    nuevo = _commit(repo, arbol_id, [padre] if padre else [], mensaje, _firma(*autor))
    if padre is None and ref not in repo.refs:
        repo.refs[ref] = nuevo
    elif not repo.refs.set_if_equals(ref, repo.refs[ref] if ref in repo.refs else None, nuevo):
        raise ErrorRepo("Alguien acaba de enviar cambios a esa rama. Vuelve a intentar.")
    return _txt(nuevo)


def borrar_rama(repo, nombre):
    ref = b"refs/heads/" + nombre.encode()
    if ref in repo.refs:
        repo.refs.remove_if_equals(ref, None)


def zip_de(repo, ref, nombre):
    sha = resolver(repo, ref)
    if sha is None:
        raise ErrorRepo("El repositorio está vacío.")
    salida = io.BytesIO()
    with zipfile.ZipFile(salida, "w", zipfile.ZIP_DEFLATED) as z:
        def recorrer(arbol_id, prefijo):
            for e in repo[arbol_id].items():
                ruta = f"{prefijo}/{_txt(e.path)}"
                if e.mode == 0o160000:
                    continue
                if e.mode & 0o040000:
                    recorrer(e.sha, ruta)
                else:
                    z.writestr(ruta, repo[e.sha].as_raw_string())
        recorrer(repo[sha].tree, nombre)
    return salida.getvalue()


# ------------------------------------------------------------------------------------------- push (HTTP) ----
def refs_actuales(repo):
    return {_txt(k): _txt(v) for k, v in repo.get_refs().items() if k.startswith(b"refs/heads/")}


def resumen_push(repo, antes, despues):
    """Qué cambió con un push: ramas nuevas, borradas y commits nuevos (para la actividad del equipo)."""
    eventos = []
    for ref in sorted(set(antes) | set(despues)):
        viejo, nuevo = antes.get(ref), despues.get(ref)
        if viejo == nuevo:
            continue
        rama = ref.replace("refs/heads/", "", 1)
        if not nuevo:
            eventos.append({"rama": rama, "tipo": "borrada", "commits": []})
            continue
        excluir = [viejo.encode()] if viejo else [s.encode() for r, s in antes.items() if r != ref]
        lista = [info_commit(e.commit) for e in repo.get_walker(include=[nuevo.encode()], exclude=excluir, max_entries=50)]
        eventos.append({"rama": rama, "tipo": "nueva" if not viejo else "commits", "forzado": bool(viejo and not can_fast_forward(repo, viejo.encode(), nuevo.encode())),
                        "commits": [{"sha": c["corto"], "titulo": c["titulo"], "autor": c["autor"]} for c in lista]})
    return eventos


def leer_comandos(datos):
    """Comandos de un git-receive-pack («viejo nuevo ref») y las capacidades que pidió el cliente."""
    i, comandos, caps = 0, [], b""
    while i + 4 <= len(datos):
        try:
            n = int(datos[i:i + 4], 16)
        except ValueError:
            break
        if n == 0:
            break
        linea = datos[i + 4:i + n]
        i += n
        if b"\x00" in linea:
            linea, caps = linea.split(b"\x00", 1)
        partes = linea.strip().split(b" ", 2)
        if len(partes) == 3 and len(partes[0]) == 40:
            comandos.append((partes[0], partes[1], partes[2]))
    return comandos, caps.split()


def _pkt(datos):
    return b"%04x" % (len(datos) + 4) + datos


def respuesta_rechazo(comandos, caps, motivos, aviso):
    """Respuesta de git-receive-pack que rechaza el push con un mensaje claro: Git lo muestra como
    «! [remote rejected] main -> main (motivo)» y las líneas «remote: …»."""
    estado = _pkt(b"unpack ok\n")
    for _, _, ref in comandos:
        motivo = motivos.get(ref, "rechazado junto con otra rama de este envío")
        estado += _pkt(b"ng " + ref + b" " + motivo.encode("utf-8") + b"\n")
    estado += b"0000"
    if b"side-band-64k" in caps or b"side-band" in caps:
        cuerpo = b""
        for linea in aviso.splitlines():
            cuerpo += _pkt(b"\x02" + ("CódigoCamp: " + linea + "\n").encode("utf-8"))
        cuerpo += _pkt(b"\x01" + estado) + b"0000"
        return cuerpo
    return estado if b"report-status" in caps else b""


MAX_TEXTO_ESPACIO = 2 * 1024 * 1024      # un archivo de texto (más grande: se lista como binario)
MAX_TOTAL_ESPACIO = 40 * 1024 * 1024


def archivos_espacio(repo, ref=None):
    """Todo el repositorio para abrirlo en Trabajo: {sha, archivos {ruta: texto}, binarios [ruta], truncado}."""
    sha = resolver(repo, ref)
    if sha is None:
        return {"sha": None, "archivos": {}, "binarios": [], "truncado": False}
    archivos, binarios, total, truncado = {}, [], 0, False
    for ruta, (modo, blob_id) in sorted(_plano(repo, repo[sha].tree)):
        if modo == 0o160000:
            continue
        nombre = _txt(ruta)
        datos = repo[blob_id].data
        if len(datos) > MAX_TEXTO_ESPACIO or b"\x00" in datos[:8000]:
            binarios.append(nombre)
            continue
        try:
            texto = datos.decode("utf-8")
        except UnicodeDecodeError:
            binarios.append(nombre)
            continue
        total += len(datos)
        if total > MAX_TOTAL_ESPACIO or len(archivos) >= 5000:
            truncado = True
            break
        archivos[nombre] = texto
    return {"sha": _txt(sha), "archivos": archivos, "binarios": binarios, "truncado": truncado}


def cambiados_desde(repo, base, rama):
    """Rutas que cambiaron en `rama` desde el commit `base` (para avisar de choques al enviar)."""
    actual = resolver(repo, rama)
    if actual is None or not base:
        return set()
    try:
        base_id = resolver(repo, base)
    except ErrorRepo:
        return None
    if base_id == actual:
        return set()
    a, b = dict(_plano(repo, repo[base_id].tree)), dict(_plano(repo, repo[actual].tree))
    return {_txt(r) for r in set(a) | set(b) if a.get(r) != b.get(r)}
