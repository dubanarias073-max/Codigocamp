"""Revisa que el código de cada concepto sea válido EN SU LENGUAJE (que un reto de Python no traiga JavaScript, etc.).

    python herramientas/auditar_retos.py              -> todos los lenguajes con compilador o intérprete instalado
    python herramientas/auditar_retos.py python go    -> solo esos

Compila o revisa la sintaxis de cada ejemplo (sin ejecutarlo). Los fragmentos sueltos de lenguajes compilados se
envuelven en lo mínimo (función main, clase) antes de revisarlos. Además busca código de OTRO lenguaje.
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile
from importlib import import_module

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Señales de que un ejemplo es de otro lenguaje (curso -> expresiones que NO deberían aparecer en su código).
AJENO = {
    "python": [r"console\.log", r"System\.out", r"\bfunction\s+\w+\s*\(", r"\bvar\s+\w+\s*=", r"\bconst\s+\w+\s*=", r"\becho\s+\$", r"#include"],
    "javascript": [r"^\s*def\s+\w+\(", r"System\.out", r"\bprint\(f\"", r"#include", r"^\s*elif\b", r"\bfmt\.Print"],
    "typescript": [r"^\s*def\s+\w+\(", r"System\.out", r"#include", r"^\s*elif\b"],
    "java": [r"console\.log", r"^\s*def\s+\w+\(", r"\bprint\(f\"", r"#include", r"\bfmt\.Print", r"Console\.WriteLine"],
    "csharp": [r"console\.log", r"System\.out\.print", r"^\s*def\s+\w+\(", r"#include"],
    "go": [r"console\.log", r"System\.out", r"^\s*def\s+\w+\(", r"#include", r"\bprintln!\("],
    "rust": [r"console\.log", r"System\.out", r"^\s*def\s+\w+\(", r"#include", r"\bfmt\.Print"],
    "c": [r"\bstd::", r"\bcout\b", r"console\.log", r"System\.out", r"^\s*def\s+\w+\("],
    "cpp": [r"console\.log", r"System\.out", r"^\s*def\s+\w+\("],
    "php": [r"console\.log", r"System\.out", r"^\s*def\s+\w+\(", r"#include"],
    "ruby": [r"console\.log", r"System\.out", r"#include", r"^\s*function\s"],
    "kotlin": [r"console\.log", r"System\.out\.print", r"^\s*def\s+\w+\(", r"#include"],
    "swift": [r"console\.log", r"System\.out", r"^\s*def\s+\w+\(", r"#include"],
    "lua": [r"console\.log", r"System\.out", r"^\s*def\s+\w+\(", r"#include"],
    "r": [r"console\.log", r"System\.out", r"^\s*def\s+\w+\(", r"#include"],
    "node": [r"^\s*def\s+\w+\(", r"System\.out", r"#include"],
}


def conceptos(slug):
    return [c for _t, _d, lista in import_module(f"retos.conceptos.{slug}").ETAPAS_CONCEPTOS for c in lista]


def _correr(cmd, cwd, entrada=None):
    try:
        r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=60, input=entrada)
    except subprocess.TimeoutExpired:
        return "tiempo agotado"
    return None if r.returncode == 0 else (r.stderr or r.stdout).strip()


def revisar_python(cod, _d):
    try:
        compile(cod, "<reto>", "exec")
    except SyntaxError as e:
        return f"línea {e.lineno}: {e.msg}"
    return None


def _js(cod, d, ext=".mjs"):
    p = os.path.join(d, "a" + ext)
    open(p, "w", encoding="utf-8").write(cod)
    return _correr(["node", "--check", p], d)


_NO_ES_JS = re.compile(r"^\s*(\$ |npm |npx |nvm |pnpm |yarn |node |curl |cd |git |docker |mkdir |server\s*\{|location |[{\[]\s*$|[A-Z_]+=)", re.M)


def _partes_js(cod):
    """Un ejemplo puede traer HTML con <script>, comandos de terminal, JSON o varios archivos (// archivo.js)."""
    if cod.lstrip().startswith("<"):
        return re.findall(r"<script[^>]*>(.*?)</script>", cod, re.S)
    if cod.lstrip().startswith(("{", "[")):
        return []      # JSON (package.json…)
    trozos = re.split(r"^\s*//\s*[\w./-]+\.(?:m?js|cjs|ts)\s*$", cod, flags=re.M)
    return [t for t in trozos if t.strip() and not _NO_ES_JS.match(t.strip().splitlines()[0])]


def revisar_js(cod, d):
    for parte in _partes_js(cod):
        if re.search(r":\s*(number|string|boolean|void)\b|\binterface\s+\w+\s*\{", parte):
            parte = re.sub(r":\s*(number|string|boolean|void)\b", "", parte)   # ejemplo en TypeScript dentro de Node
        # Con import/export o await suelto es un módulo; si no, script normal.
        modulo = re.search(r"^\s*(import|export)\b|^\s*(const|let|var)?\s*[\w{},\s]*=?\s*await\b|^await\b", parte, re.M)
        err = _js(parte, d, ".mjs" if modulo else ".cjs")
        if err and "await" in parte:
            err = _js(parte, d, ".mjs")
        if err:
            return err
    return None


def revisar_ts(cod, d):
    p = os.path.join(d, "a.ts")
    open(p, "w", encoding="utf-8").write(cod + "\nexport {};\n")
    err = _correr(["tsc", "--noEmit", "--noResolve", "--skipLibCheck", "--target", "es2022", "--lib", "es2022,dom", "--types", "", p], d)
    if not err:
        return None
    # Solo errores de sintaxis (TS1xxx): los de tipos de librerías externas no cuentan aquí.
    sint = [l for l in err.splitlines() if re.search(r"error TS1\d{3}", l)]
    return "\n".join(sint) or None


def _envolver_c(cod):
    if re.search(r"\bmain\s*\(", cod):
        return cod
    cabecera = "".join(l + "\n" for l in cod.splitlines() if l.strip().startswith("#"))
    cuerpo = "\n".join(l for l in cod.splitlines() if not l.strip().startswith("#"))
    return cabecera + "#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\nint main(void){\n" + cuerpo + "\nreturn 0;}\n"


def revisar_c(cod, d):
    p = os.path.join(d, "a.c")
    open(p, "w", encoding="utf-8").write(cod if re.search(r"\bmain\s*\(", cod) else _envolver_c(cod))
    err = _correr(["gcc", "-fsyntax-only", "-std=c11", p], d)
    if err and not re.search(r"\bmain\s*\(", cod):   # fragmento con funciones: probar sin envolver
        open(p, "w", encoding="utf-8").write("#include <stdio.h>\n#include <stdlib.h>\n#include <string.h>\n" + cod)
        err2 = _correr(["gcc", "-fsyntax-only", "-std=c11", p], d)
        return None if not err2 else err
    return err


def revisar_cpp(cod, d):
    p = os.path.join(d, "a.cpp")
    pre = "#include <bits/stdc++.h>\nusing namespace std;\n"
    tiene_main = re.search(r"\bmain\s*\(", cod)
    open(p, "w", encoding="utf-8").write(cod if tiene_main else pre + "int main(){\n" + cod + "\nreturn 0;}\n")
    err = _correr(["g++", "-fsyntax-only", "-std=c++23", p], d)
    if err and not tiene_main:
        open(p, "w", encoding="utf-8").write(pre + cod)
        if not _correr(["g++", "-fsyntax-only", "-std=c++23", p], d):
            return None
    return err


def revisar_go(cod, d):
    tiene_pkg = re.search(r"^\s*package\s", cod, re.M)
    src = cod if tiene_pkg else "package main\n" + cod
    if not re.search(r"func\s+main\s*\(", src):
        # fragmento: dentro de main (si tiene declaraciones de nivel superior, se dejan fuera)
        if re.search(r"^\s*(func|type)\s", cod, re.M) and not re.search(r"^\s*(fmt|for|if)\b", cod, re.M):
            src = ("" if tiene_pkg else "package main\n") + cod + "\nfunc main() {}\n"
        else:
            imports = "".join(l + "\n" for l in cod.splitlines() if l.strip().startswith("import"))
            cuerpo = "\n".join(l for l in cod.splitlines() if not l.strip().startswith(("import", "package")))
            src = "package main\n" + imports + "func main() {\n" + cuerpo + "\n}\n"
    p = os.path.join(d, "a.go")
    open(p, "w", encoding="utf-8").write(src)
    err = _correr(["gofmt", "-e", p], d)    # solo sintaxis (gofmt no se queja de variables sin usar)
    return err if err and "expected" in err or err and "illegal" in err else None


def revisar_rust(cod, d):
    src = cod if re.search(r"fn\s+main\s*\(", cod) else (cod + "\nfn main() {}\n" if re.search(r"^\s*(fn|struct|enum|impl|trait|use|mod)\s", cod, re.M) and not re.search(r"^\s*(let|println!)", cod, re.M) else "fn main() {\n" + cod + "\n}\n")
    p = os.path.join(d, "a.rs")
    open(p, "w", encoding="utf-8").write(src)
    err = _correr(["rustc", "-Z", "parse-only", p], d)
    if err and ("nightly" in err or "-Z" in err):
        err = _correr(["rustc", "--edition", "2021", "--emit=metadata", "--crate-type", "bin", "-A", "warnings", "-o", os.path.join(d, "x"), p], d)
        if err:
            sint = [l for l in err.splitlines() if l.startswith("error") and not re.search(r"E0(4\d\d|3\d\d|2\d\d|6\d\d|7\d\d)", l)]
            return "\n".join(sint) or None
    return err


def revisar_java(cod, d):
    if re.search(r"\b(class|interface|record|enum)\s+\w+", cod):
        nombre = (re.search(r"public\s+(?:final\s+|abstract\s+)?(?:class|interface|record|enum)\s+(\w+)", cod) or [None, "Main"])[1]
        src = cod
    else:
        nombre = "Main"
        imports = "".join(l + "\n" for l in cod.splitlines() if l.strip().startswith("import"))
        cuerpo = "\n".join(l for l in cod.splitlines() if not l.strip().startswith("import"))
        metodos = re.search(r"^\s*(public|private|static|protected)?\s*\w[\w<>\[\]]*\s+\w+\s*\([^)]*\)\s*\{", cuerpo, re.M)
        src = imports + "public class Main {\n" + (cuerpo if metodos else "public static void main(String[] args) throws Exception {\n" + cuerpo + "\n}") + "\n}\n"
    p = os.path.join(d, nombre + ".java")
    open(p, "w", encoding="utf-8").write(src)
    err = _correr(["javac", "-proc:none", "-Xlint:none", "-d", d, p], d)
    if err and nombre == "Main" or err and "class, interface, enum, or record expected" in err:
        # Fragmento estilo jshell: declaraciones arriba y sentencias sueltas dentro de main
        miembros, sentencias, imports = [], [], []
        for l in cod.splitlines():
            t = l.strip()
            if t.startswith("import "):
                imports.append(l)
            elif re.match(r"(@\w+|(public|private|protected|static|final|abstract|sealed)\b|(class|record|enum|interface)\s)", t) or (miembros and l.startswith((" ", "\t", "}"))):
                miembros.append(l)
            else:
                sentencias.append(l)
        src = "\n".join(imports) + "\npublic class Main {\n" + "\n".join(miembros) + "\npublic static void main(String[] args) throws Exception {\n" + "\n".join(sentencias) + "\n}\n}\n"
        p = os.path.join(d, "Main.java")
        open(p, "w", encoding="utf-8").write(src)
        err = _correr(["javac", "-proc:none", "-Xlint:none", "-d", d, p], d)
    if not err:
        return None
    # Solo errores de sintaxis; «cannot find symbol» suele ser porque el ejemplo usa clases de otro ejemplo.
    malos = [l for l in err.splitlines() if ": error:" in l and not re.search(r"cannot find symbol|does not exist|incompatible types|unreported exception|already defined|should be declared in a file|might not have been|missing return|unreachable|cannot be applied|non-static|is not abstract|cannot be referenced|has private access|not a statement|cannot assign|is abstract|undefined|no suitable|may not have been", l)]
    return "\n".join(malos) or None


def revisar_php(cod, d):
    p = os.path.join(d, "a.php")
    open(p, "w", encoding="utf-8").write(cod if "<?php" in cod else "<?php\n" + cod)
    return _correr(["php", "-l", p], d)


def revisar_ruby(cod, d):
    p = os.path.join(d, "a.rb")
    open(p, "w", encoding="utf-8").write(cod)
    return _correr(["ruby", "-c", p], d)


REVISORES = {"python": ("python3", revisar_python), "javascript": ("node", revisar_js), "node": ("node", revisar_js),
             "typescript": ("tsc", revisar_ts), "c": ("gcc", revisar_c), "cpp": ("g++", revisar_cpp), "go": ("gofmt", revisar_go),
             "rust": ("rustc", revisar_rust), "java": ("javac", revisar_java), "php": ("php", revisar_php), "ruby": ("ruby", revisar_ruby)}


def auditar(slugs):
    problemas = []
    for slug in slugs:
        lista = conceptos(slug)
        patrones = [re.compile(p, re.M) for p in AJENO.get(slug, [])]
        for c in lista:
            for p in patrones:
                # los comentarios y textos entre comillas pueden mencionar otros lenguajes
                limpio = re.sub(r'(#|//).*$|"[^"\n]*"|\'[^\'\n]*\'', "", c["cod"], flags=re.M)
                if p.search(limpio):
                    problemas.append((slug, c["t"], f"parece código de otro lenguaje ({p.pattern})"))
        prog, fn = REVISORES.get(slug, (None, None))
        if not fn or not shutil.which(prog):
            continue
        with tempfile.TemporaryDirectory() as d:
            for c in lista:
                err = fn(c["cod"], d)
                if err:
                    problemas.append((slug, c["t"], err.splitlines()[0][:220] if err else ""))
    return problemas


if __name__ == "__main__":
    slugs = sys.argv[1:] or list(REVISORES) + [s for s in AJENO if s not in REVISORES]
    ps = auditar(slugs)
    for slug, t, e in ps:
        print(f"[{slug}] {t}: {e}")
    print(f"\n{len(ps)} problemas." if ps else "Todo el código de los retos es válido en su lenguaje.")
    raise SystemExit(1 if ps else 0)


def _ejecutar(slug, cod, d):
    """Ejecuta un ejemplo COMPLETO y devuelve su salida (None si no es un programa completo o no se puede)."""
    if slug == "php":
        p = os.path.join(d, "a.php"); open(p, "w", encoding="utf-8").write(cod if "<?php" in cod else "<?php\n" + cod); cmd = ["php", p]
    elif slug == "ruby":
        p = os.path.join(d, "a.rb"); open(p, "w", encoding="utf-8").write(cod); cmd = ["ruby", p]
    elif slug == "go" and re.search(r"func\s+main\s*\(", cod):
        p = os.path.join(d, "main.go"); open(p, "w", encoding="utf-8").write(cod if "package" in cod else "package main\n" + cod); cmd = ["go", "run", p]
    elif slug == "rust" and re.search(r"fn\s+main\s*\(", cod) and not re.search(r"^\s*use\s+(tokio|serde|clap|axum|anyhow|thiserror|rand|reqwest|wasm)", cod, re.M):
        p = os.path.join(d, "a.rs"); open(p, "w", encoding="utf-8").write(cod)
        if _correr(["rustc", "--edition", "2021", "-A", "warnings", "-o", os.path.join(d, "a"), p], d):
            return None
        cmd = [os.path.join(d, "a")]
    elif slug == "java" and re.search(r"static\s+void\s+main\s*\(", cod) and not re.search(r"^\s*import\s+(org|jakarta|javax\.persistence)\.", cod, re.M):
        nombre = (re.search(r"(?:public\s+)?class\s+(\w+)[^{]*\{[^}]*?static\s+void\s+main", cod, re.S) or [None, "Main"])[1]
        p = os.path.join(d, nombre + ".java"); open(p, "w", encoding="utf-8").write(cod)
        if _correr(["javac", "-d", d, p], d):
            return None
        cmd = ["java", "-cp", d, nombre]
    else:
        return None
    try:
        r = subprocess.run(cmd, cwd=d, capture_output=True, text=True, timeout=60, input="")
    except subprocess.TimeoutExpired:
        return None
    return r.stdout if r.returncode == 0 else None


def comprobar_salidas(slugs):
    """Compara la salida escrita en el concepto (`out`, la que ve Aprende) con la de verdad."""
    mal = []
    for slug in slugs:
        with tempfile.TemporaryDirectory() as d:
            for c in conceptos(slug):
                if not c.get("out"):
                    continue
                real = _ejecutar(slug, c["cod"], d)
                if real is None:
                    continue
                norma = lambda t: "\n".join(l.rstrip() for l in str(t).strip().splitlines())
                if norma(real) != norma(c["out"]):
                    mal.append((slug, c["t"], c["out"], real))
    return mal
