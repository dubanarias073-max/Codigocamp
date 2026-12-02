#!/usr/bin/env bash
# Instala en Linux (Ubuntu/Debian) los compiladores e intérpretes para que CódigoCamp ejecute los lenguajes en TU
# servidor (sin depender del navegador ni de servicios en línea).
#
# Uso (en la carpeta backend):
#   sudo bash herramientas/instalar_lenguajes.sh           # los principales
#   sudo bash herramientas/instalar_lenguajes.sh --todos   # también los menos usados
# Luego revisa con:  flask lenguajes
set -u
TODOS=0; [ "${1:-}" = "--todos" ] && TODOS=1
if [ "$(id -u)" -ne 0 ]; then echo "Ejecútalo con sudo."; exit 1; fi
export DEBIAN_FRONTEND=noninteractive

PRINCIPALES="python3 python3-venv nodejs npm openjdk-21-jdk-headless gcc g++ php-cli golang-go rustc cargo ruby git sqlite3"
EXTRA="lua5.4 perl r-base-core ghc elixir groovy ocaml ldc fp-compiler nim sbcl"

apt-get update
fallaron=""
instalar() { for p in "$@"; do apt-get install -y --no-install-recommends "$p" >/dev/null 2>&1 && echo "  ✅ $p" || { echo "  ⚠️  $p"; fallaron="$fallaron $p"; }; done; }
echo "==> Lenguajes principales"; instalar $PRINCIPALES
if [ $TODOS -eq 1 ]; then echo "==> Lenguajes extra"; instalar $EXTRA; fi

# C# (.NET 8): paquete de Microsoft si no está en el sistema
if ! command -v dotnet >/dev/null 2>&1; then
  echo "==> .NET 8 (C#)"
  apt-get install -y dotnet-sdk-8.0 >/dev/null 2>&1 && echo "  ✅ dotnet-sdk-8.0" || {
    curl -fsSL https://dot.net/v1/dotnet-install.sh -o /tmp/dotnet-install.sh && bash /tmp/dotnet-install.sh --channel 8.0 --install-dir /usr/share/dotnet >/dev/null \
      && ln -sf /usr/share/dotnet/dotnet /usr/local/bin/dotnet && echo "  ✅ dotnet (instalador oficial)" || { echo "  ⚠️  dotnet"; fallaron="$fallaron dotnet"; }; }
fi
# TypeScript para Node
command -v tsc >/dev/null 2>&1 || npm install -g typescript tsx >/dev/null 2>&1 && echo "  ✅ typescript / tsx"
if [ $TODOS -eq 1 ]; then
  # Kotlin y Zig no están (o están viejos) en apt: instaladores oficiales
  command -v kotlinc >/dev/null 2>&1 || { command -v snap >/dev/null 2>&1 && snap install kotlin --classic >/dev/null 2>&1 && echo "  ✅ kotlin"; }
  command -v zig >/dev/null 2>&1 || { command -v snap >/dev/null 2>&1 && snap install zig --classic --beta >/dev/null 2>&1 && echo "  ✅ zig"; }
fi
echo
[ -n "$fallaron" ] && echo "No se pudieron instalar:$fallaron (revisa el nombre del paquete en tu versión de Linux)."
echo "Listo. Revisa con:  flask lenguajes"
