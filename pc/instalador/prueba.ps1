# Instala, abre, actualiza y desinstala Hidrantes en un Windows de prueba.
$ErrorActionPreference = 'Stop'
$dir = "$env:LOCALAPPDATA\Programs\Hidrantes"; $exe = "$dir\Hidrantes.exe"; $datos = "$env:APPDATA\Hidrantes\datos.json"
$lnk = "$([Environment]::GetFolderPath('Desktop'))\Hidrantes.lnk"; $menu = "$([Environment]::GetFolderPath('Programs'))\Hidrantes.lnk"
$reg = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Hidrantes'; $url = 'http://127.0.0.1:47321'
function Exigir($c, $t) { if (-not $c) { throw "FALLA: $t" }; Write-Host "bien: $t" }
function Instalar { $p = Start-Process .\salida\Instalar-Hidrantes.exe '/S' -Wait -PassThru; Exigir ($p.ExitCode -eq 0) 'el instalador termina bien' }
function Esperar { foreach ($i in 1..40) { try { if ((Invoke-WebRequest "$url/api/ping" -TimeoutSec 2).Content -eq 'hidrantes-ok') { return $true } } catch {}; Start-Sleep -Milliseconds 500 }; $false }

Instalar
Exigir (Test-Path $exe) 'programa copiado'
Exigir ((Test-Path $lnk) -and (Test-Path $menu)) 'íconos en el escritorio y en el menú Inicio'
Exigir ((New-Object -ComObject WScript.Shell).CreateShortcut($lnk).TargetPath -eq $exe) 'el ícono apunta al programa'
Exigir ((Get-ItemProperty $reg).DisplayName -eq 'Hidrantes') 'aparece en Aplicaciones instaladas'

Start-Process $lnk
Exigir (Esperar) 'abre desde el ícono'
Exigir ((Invoke-WebRequest "$url/").Content -match '<title>Hidrantes</title>') 'muestra la aplicación'
Start-Sleep 12
$v = Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -match '--app=http://127.0.0.1:47321' }
Exigir ($v) "abre su ventana en $(@($v)[0].Name)"
Invoke-RestMethod "$url/api/data" -Method Put -ContentType 'application/json' -Body '{"prueba":1}' | Out-Null
Exigir ((Get-Content $datos -Raw) -eq '{"prueba":1}') 'guarda datos en el equipo'
try {
  Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $b = [Windows.Forms.Screen]::PrimaryScreen.Bounds; $m = New-Object Drawing.Bitmap $b.Width, $b.Height
  [Drawing.Graphics]::FromImage($m).CopyFromScreen(0, 0, 0, 0, $m.Size); $m.Save("$PWD\pantalla.png")
} catch { Write-Host "sin captura: $_" }
Start-Process $exe; Start-Sleep 3
Exigir (@(Get-Process Hidrantes).Count -eq 1) 'abrirlo dos veces no crea dos programas'

Instalar
Exigir ((Get-Content $datos -Raw) -eq '{"prueba":1}') 'actualizar con el programa abierto conserva los datos'
Start-Process $exe
Exigir (Esperar) 'abre después de actualizar'

Start-Process "$dir\Desinstalar.exe" '/S' -Wait
foreach ($i in 1..20) { if (-not (Test-Path $exe)) { break }; Start-Sleep -Milliseconds 500 }
Exigir (-not (Test-Path $exe) -and -not (Test-Path $lnk) -and -not (Test-Path $menu) -and -not (Test-Path $reg)) 'desinstala sin dejar íconos'
Exigir (Test-Path $datos) 'desinstalar conserva los datos'
