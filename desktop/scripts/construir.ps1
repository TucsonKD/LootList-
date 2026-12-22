<#
  Construye el instalador de Windows de LOOTLIST!  ->  desktop\dist\LOOTLIST-Setup-<version>.exe

  Requisitos en la PC donde se construye (no hacen falta en las PCs donde se instala):
    - JDK 21 o superior (con jlink) y Maven
    - Node.js 20.19+ o 22.12+ (con npm)

  Uso, desde la carpeta raíz del proyecto:
    powershell -ExecutionPolicy Bypass -File desktop\scripts\construir.ps1
#>
$ErrorActionPreference = 'Stop'
$raiz = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
$estaticos = Join-Path $raiz 'backend\src\main\resources\static'
$recursos = Join-Path $raiz 'desktop\resources'

function Paso($numero, $texto) { Write-Host "`n[$numero/6] $texto" -ForegroundColor Cyan }
function Ejecutar([scriptblock]$comando) {
    & $comando
    if ($LASTEXITCODE -ne 0) { throw "Falló el comando: $comando" }
}
function Requerir($programa, $ayuda) {
    if (-not (Get-Command $programa -ErrorAction SilentlyContinue)) { throw "No se encontró '$programa'. $ayuda" }
}

Requerir 'node'  'Instalá Node.js (https://nodejs.org).'
Requerir 'npm'   'Instalá Node.js (https://nodejs.org).'
Requerir 'mvn'   'Instalá Maven y agregalo al PATH.'
Requerir 'jlink' 'Instalá un JDK 21 o superior (no alcanza con un JRE) y agregalo al PATH.'

# Módulos de Java que necesitan Spring Boot, Hibernate, H2 y el procesamiento de imágenes.
# Si al ejecutar la app aparece un error "NoClassDefFoundError" o "module not found", agregá acá el módulo que falta.
$modulos = 'java.base,java.compiler,java.desktop,java.instrument,java.logging,java.management,java.naming,' +
           'java.net.http,java.prefs,java.rmi,java.scripting,java.security.jgss,java.security.sasl,java.sql,' +
           'java.transaction.xa,java.xml,jdk.unsupported,jdk.crypto.ec,jdk.management,jdk.zipfs'

Paso 1 'Compilando el frontend (Angular)'
Push-Location (Join-Path $raiz 'frontend')
try { Ejecutar { npm ci }; Ejecutar { npm run build } } finally { Pop-Location }

Paso 2 'Copiando el frontend dentro del backend'
if (Test-Path $estaticos) { Remove-Item $estaticos -Recurse -Force }
Copy-Item (Join-Path $raiz 'frontend\dist\lootlist\browser') $estaticos -Recurse

Paso 3 'Compilando el backend (Spring Boot)'
Ejecutar { mvn -f (Join-Path $raiz 'backend\pom.xml') -B -DskipTests clean package }

Paso 4 'Reuniendo el servidor'
New-Item -ItemType Directory -Force (Join-Path $recursos 'backend') | Out-Null
Copy-Item (Join-Path $raiz 'backend\target\lootlist-backend.jar') (Join-Path $recursos 'backend\lootlist-backend.jar') -Force

Paso 5 'Creando el Java que se incluye en el instalador (jlink)'
$jre = Join-Path $recursos 'jre'
if (Test-Path $jre) { Remove-Item $jre -Recurse -Force }
Ejecutar { jlink --add-modules $modulos --output $jre --strip-debug --no-header-files --no-man-pages --compress=zip-6 }

Paso 6 'Armando el instalador (Electron)'
Push-Location (Join-Path $raiz 'desktop')
try { Ejecutar { npm ci }; Ejecutar { npm run dist } } finally { Pop-Location }

Write-Host "`nListo. Instalador en: $(Join-Path $raiz 'desktop\dist')" -ForegroundColor Green
Get-ChildItem (Join-Path $raiz 'desktop\dist') -Filter '*.exe' | ForEach-Object { Write-Host "  $($_.Name)  ($([math]::Round($_.Length / 1MB)) MB)" }
