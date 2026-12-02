"""Qué lenguajes puede ejecutar ESTE servidor por su cuenta (sin depender del navegador ni de servicios en línea).

Lo usan `flask lenguajes` (tabla en la terminal), el panel de administrador (Sistema → Lenguajes) y los instaladores:
  · Windows: herramientas/instalar_lenguajes.ps1 (winget)
  · Linux (Ubuntu/Debian): herramientas/instalar_lenguajes.sh (apt y los instaladores oficiales)
  · Cualquier sistema con Docker: herramientas/piston.sh (un servicio Piston con todos los lenguajes; luego PISTON_URL en .env)
"""
import os
import shutil

# clave: (nombre, programas que se buscan en el PATH, paquete winget, paquete apt)
LENGUAJES = {
    "python": ("Python", ("python3", "python", "py"), "Python.Python.3.12", "python3"),
    "node": ("JavaScript (Node.js)", ("node",), "OpenJS.NodeJS.LTS", "nodejs"),
    "java": ("Java", ("javac",), "EclipseAdoptium.Temurin.21.JDK", "openjdk-21-jdk-headless"),
    "c": ("C", ("gcc", "cc", "clang"), "BrechtSanders.WinLibs.POSIX.UCRT", "gcc"),
    "cpp": ("C++", ("g++", "clang++"), "BrechtSanders.WinLibs.POSIX.UCRT", "g++"),
    "csharp": ("C#", ("dotnet", "mcs", "csc"), "Microsoft.DotNet.SDK.8", "dotnet-sdk-8.0"),
    "php": ("PHP", ("php",), "PHP.PHP.8.3", "php-cli"),
    "go": ("Go", ("go",), "GoLang.Go", "golang-go"),
    "rust": ("Rust", ("rustc",), "Rustlang.Rustup", "rustc"),
    "ruby": ("Ruby", ("ruby",), "RubyInstallerTeam.Ruby.3.2", "ruby"),
    "kotlin": ("Kotlin", ("kotlinc", "kotlinc-jvm"), "JetBrains.Kotlin.Compiler", ""),
    "swift": ("Swift", ("swiftc", "swift"), "Swift.Toolchain", ""),
    "lua": ("Lua", ("lua", "lua5.4", "lua54", "luajit"), "DEVCOM.Lua", "lua5.4"),
    "perl": ("Perl", ("perl",), "StrawberryPerl.StrawberryPerl", "perl"),
    "r": ("R", ("Rscript",), "RProject.R", "r-base-core"),
    "haskell": ("Haskell", ("runghc", "runhaskell"), "", "ghc"),
    "scala": ("Scala", ("scala-cli",), "VirtusLab.ScalaCLI", ""),
    "elixir": ("Elixir", ("elixir",), "ElixirLang.Elixir", "elixir"),
    "julia": ("Julia", ("julia",), "Julialang.Julia", ""),
    "groovy": ("Groovy", ("groovy",), "", "groovy"),
    "ocaml": ("OCaml", ("ocaml",), "", "ocaml"),
    "d": ("D", ("rdmd", "ldc2"), "", "ldc"),
    "pascal": ("Pascal", ("fpc",), "", "fp-compiler"),
    "zig": ("Zig", ("zig",), "zig.zig", ""),
    "nim": ("Nim", ("nim",), "", "nim"),
    "crystal": ("Crystal", ("crystal",), "", ""),
    "lisp": ("Common Lisp", ("sbcl", "clisp"), "", "sbcl"),
    "bash": ("Bash", ("bash",), "", "bash"),
    "sqlite": ("SQLite", ("sqlite3",), "SQLite.SQLite", "sqlite3"),
    "git": ("Git", ("git",), "Git.Git", "git"),
}


def estado():
    """Lista con lo instalado en este equipo, cómo se ejecutaría cada lenguaje y cómo instalarlo."""
    piston = bool(os.getenv("PISTON_URL", "").strip())
    en_linea = os.getenv("EJECUCION_EN_LINEA", "1").strip().lower() not in ("0", "no", "false", "off")
    out = []
    for clave, (nombre, programas, winget, apt) in LENGUAJES.items():
        ruta = next((shutil.which(p) for p in programas if shutil.which(p)), None)
        if ruta:
            modo = "local"
        elif piston and clave not in ("python", "node", "sqlite", "git"):
            modo = "piston"
        elif clave in ("python", "node", "sqlite"):
            modo = "navegador"
        elif en_linea and clave not in ("git",):
            modo = "en_linea"
        else:
            modo = "no"
        out.append({"clave": clave, "nombre": nombre, "instalado": bool(ruta), "ruta": ruta or "", "modo": modo,
                    "winget": winget, "apt": apt})
    return {"lenguajes": out, "piston": piston, "en_linea": en_linea,
            "instalados": sum(1 for x in out if x["instalado"]), "total": len(out)}


MODOS = {"local": "✅ En este servidor", "piston": "🐳 Piston (Docker)", "navegador": "🌐 En el navegador",
         "en_linea": "☁️ Servicio en línea", "no": "❌ No disponible"}
