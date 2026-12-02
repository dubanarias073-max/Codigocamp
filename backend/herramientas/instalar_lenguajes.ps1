# Instala en Windows los compiladores e intérpretes para que CódigoCamp ejecute los lenguajes en TU servidor
# (sin depender del navegador ni de servicios en línea). Usa winget (viene con Windows 10/11).
#
# Uso (PowerShell como administrador, en la carpeta backend):
#   powershell -ExecutionPolicy Bypass -File herramientas\instalar_lenguajes.ps1            # los principales
#   powershell -ExecutionPolicy Bypass -File herramientas\instalar_lenguajes.ps1 -Todos     # también los menos usados
#
# Al terminar CIERRA y vuelve a abrir la terminal (para que el PATH se actualice) y revisa con:  flask lenguajes
param([switch]$Todos)

$principales = @(
  @("Python",            "Python.Python.3.12"),
  @("Node.js (JS/TS)",   "OpenJS.NodeJS.LTS"),
  @("Java (JDK 21)",     "EclipseAdoptium.Temurin.21.JDK"),
  @("C y C++ (GCC)",     "BrechtSanders.WinLibs.POSIX.UCRT"),
  @("C# (.NET 8)",       "Microsoft.DotNet.SDK.8"),
  @("PHP",               "PHP.PHP.8.3"),
  @("Go",                "GoLang.Go"),
  @("Rust",              "Rustlang.Rustup"),
  @("Ruby",              "RubyInstallerTeam.Ruby.3.2"),
  @("Git",               "Git.Git"),
  @("SQLite",            "SQLite.SQLite")
)
$extra = @(
  @("Kotlin",  "JetBrains.Kotlin.Compiler"),
  @("Lua",     "DEVCOM.Lua"),
  @("Perl",    "StrawberryPerl.StrawberryPerl"),
  @("R",       "RProject.R"),
  @("Scala",   "VirtusLab.ScalaCLI"),
  @("Julia",   "Julialang.Julia"),
  @("Zig",     "zig.zig"),
  @("Elixir",  "ElixirLang.Elixir"),
  @("Swift",   "Swift.Toolchain")
)
$lista = if ($Todos) { $principales + $extra } else { $principales }

if (-not (Get-Command winget -ErrorAction SilentlyContinue)) {
  Write-Host "No encontré winget. Instala 'Instalador de aplicación' desde Microsoft Store y vuelve a intentarlo." -ForegroundColor Red
  exit 1
}

$ok = @(); $fallaron = @()
foreach ($l in $lista) {
  Write-Host "`n==> $($l[0])  ($($l[1]))" -ForegroundColor Cyan
  winget install --id $l[1] -e --accept-source-agreements --accept-package-agreements --silent
  if ($LASTEXITCODE -eq 0 -or $LASTEXITCODE -eq -1978335189) { $ok += $l[0] } else { $fallaron += "$($l[0]) ($($l[1]))" }
}

# Rust: rustup deja listo el compilador estable
if (Get-Command rustup -ErrorAction SilentlyContinue) { rustup default stable | Out-Null }

Write-Host "`nListo: $($ok -join ', ')" -ForegroundColor Green
if ($fallaron.Count) {
  Write-Host "No se pudieron instalar: $($fallaron -join ', ')" -ForegroundColor Yellow
  Write-Host "Prueba buscarlos con:  winget search <nombre>   y luego  winget install --id <id>" -ForegroundColor Yellow
}
Write-Host "`nCierra y abre de nuevo la terminal, y revisa con:  flask lenguajes" -ForegroundColor Cyan
Write-Host "Para tener TODOS los lenguajes sin instalar uno por uno, también puedes usar Docker: herramientas\piston.sh"
