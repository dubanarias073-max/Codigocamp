#!/usr/bin/env bash
# Todos los lenguajes con un solo servicio: Piston en Docker (https://github.com/engineer-man/piston).
# CódigoCamp lo usa si pones en backend/.env:   PISTON_URL=http://127.0.0.1:2000/api/v2
#
# Uso:  bash herramientas/piston.sh            (instala los lenguajes principales)
#       bash herramientas/piston.sh --todos    (también los menos usados; tarda y ocupa varios GB)
set -e
TODOS=0; [ "${1:-}" = "--todos" ] && TODOS=1
command -v docker >/dev/null 2>&1 || { echo "Necesitas Docker: https://docs.docker.com/get-docker/"; exit 1; }
if ! docker ps --format '{{.Names}}' | grep -q '^piston$'; then
  docker run -d --name piston --restart unless-stopped --privileged -p 2000:2000 -v piston_paquetes:/piston/packages ghcr.io/engineer-man/piston
  sleep 5
fi
instalar() { for l in "$@"; do echo "==> $l"; curl -s -X POST http://127.0.0.1:2000/api/v2/packages -H 'Content-Type: application/json' -d "{\"language\":\"$l\",\"version\":\"*\"}" >/dev/null || echo "   ⚠️ $l"; done; }
instalar java gcc mono dotnet php go rust ruby kotlin swift python node typescript bash sqlite3
[ $TODOS -eq 1 ] && instalar lua perl rscript scala haskell elixir julia groovy crystal nim ocaml dlang pascal zig sbcl
echo
echo "Listo. Agrega a backend/.env:  PISTON_URL=http://127.0.0.1:2000/api/v2"
echo "y reinicia CódigoCamp. Revisa con:  flask lenguajes"
