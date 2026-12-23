<#
.SYNOPSIS
  Sobe o site em modo de TESTE LOCAL (banco temporario, e-mail no Mailpit, area do cliente ligada).

.DESCRIPTION
  Sem credenciais reais e sem credenciais fixas neste arquivo: e-mails e senhas de teste vem de
  parametros (ou das variaveis SEED_CUSTOMER_EMAIL, SEED_CUSTOMER_PASSWORD, SEED_ADMIN_EMAIL,
  SEED_ADMIN_PASSWORD). Segredos de sessao sao gerados na hora.

  Iniciar:  powershell -File scripts\dev-local.ps1 -CustomerEmail a@x.test -CustomerPassword ... -AdminEmail b@x.test -AdminPassword ...
  Parar:    powershell -File scripts\dev-local.ps1 -Stop
  Limpar:   powershell -File scripts\dev-local.ps1 -Clean     (para tudo e apaga o banco temporario)

  Site: http://localhost:3000    Caixa de e-mail (Mailpit): http://127.0.0.1:8025
#>
[CmdletBinding()]
param(
  [switch]$Stop,
  [switch]$Clean,
  [switch]$SkipBuild,
  [string]$CustomerEmail = $env:SEED_CUSTOMER_EMAIL,
  [string]$CustomerPassword = $env:SEED_CUSTOMER_PASSWORD,
  [string]$AdminEmail = $env:SEED_ADMIN_EMAIL,
  [string]$AdminPassword = $env:SEED_ADMIN_PASSWORD,
  [int]$Port = 3000
)

$ErrorActionPreference = "Stop"
$NodeDir = "C:\Users\Brian\OpenBot\Tools\node-v22.24.0-win-x64"
$MailpitDir = "C:\Users\Brian\OpenBot\Tools\mailpit"
$MailpitExe = Join-Path $MailpitDir "mailpit.exe"
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$DataDir = Join-Path $env:TEMP "nv-teste"
$MailpitDb = Join-Path $env:TEMP "nv-teste-mailpit.db"
$PidFile = Join-Path $env:TEMP "nv-teste-pids.json"
$LogDir = Join-Path $env:TEMP "nv-teste-logs"

function Test-OwnProcess([int]$ProcessId, [string]$Kind) {
  $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$ProcessId" -ErrorAction SilentlyContinue
  if (-not $proc) { return $false }
  if ($Kind -eq "mailpit") { return $proc.Name -ieq "mailpit.exe" }
  if ($Kind -eq "site") { return $proc.Name -ieq "node.exe" -and $proc.CommandLine -match "node_modules\\next\\dist\\bin\\next" }
  return $false
}

function Stop-Tree([int]$ProcessId) {
  if ($ProcessId -gt 0 -and (Get-Process -Id $ProcessId -ErrorAction SilentlyContinue)) {
    & taskkill /F /T /PID $ProcessId | Out-Null
  }
}

function Stop-All {
  if (Test-Path $PidFile) {
    $saved = Get-Content $PidFile -Raw | ConvertFrom-Json
    foreach ($name in @("site", "mailpit")) {
      $procId = [int]$saved.$name
      if ($procId -gt 0 -and (Test-OwnProcess $procId $name)) { Stop-Tree $procId }
    }
    Remove-Item $PidFile -Force
    Write-Host "Site e Mailpit de teste parados."
  } else {
    Write-Host "Nada registrado para parar."
  }
}

if ($Stop -or $Clean) {
  Stop-All
  if ($Clean) {
    foreach ($path in @($DataDir, $LogDir, $MailpitDb, "$MailpitDb-shm", "$MailpitDb-wal")) {
      if ((Test-Path $path) -and $path.StartsWith($env:TEMP, [System.StringComparison]::OrdinalIgnoreCase)) {
        Remove-Item $path -Recurse -Force -ErrorAction SilentlyContinue
      }
    }
    Write-Host "Banco e logs temporarios apagados."
  }
  return
}

if (-not ($CustomerEmail -and $CustomerPassword -and $AdminEmail -and $AdminPassword)) {
  throw "Informe -CustomerEmail, -CustomerPassword, -AdminEmail e -AdminPassword (ou as variaveis SEED_*). Nada fica gravado neste script."
}
$CustomerEmail = $CustomerEmail.Trim().ToLowerInvariant()
$AdminEmail = $AdminEmail.Trim().ToLowerInvariant()

$NodeExe = Join-Path $NodeDir "node.exe"
if (-not (Test-Path $NodeExe)) { throw "Node 22 nao encontrado em $NodeDir." }
if (-not (Test-Path $MailpitExe)) { throw "Mailpit nao encontrado em $MailpitExe." }

# Node 22 do projeto na frente do PATH.
$env:Path = "$NodeDir;$env:Path"
$nodeVersion = (& node --version)
if (-not $nodeVersion.StartsWith("v22.")) { throw "Node 22 e obrigatorio (encontrado: $nodeVersion)." }
Remove-Item Env:\NODE_ENV -ErrorAction SilentlyContinue
Remove-Item Env:\DB_PATH -ErrorAction SilentlyContinue

# Reinicio limpo: para o que ficou de uma execucao anterior.
Stop-All
if (-not $SkipBuild -and -not (Test-Path (Join-Path $Root "package-lock.json"))) { throw "package-lock.json nao encontrado." }
foreach ($busyPort in @($Port, 1025, 8025)) {
  $busy = Get-NetTCPConnection -LocalPort $busyPort -State Listen -ErrorAction SilentlyContinue
  if ($busy) { throw "A porta $busyPort ja esta em uso (processo $($busy[0].OwningProcess)). Libere-a e tente de novo." }
}
if ($SkipBuild -and -not (Test-Path (Join-Path $Root ".next\BUILD_ID"))) {
  throw "Nao existe build em .next. Rode sem -SkipBuild."
}

Set-Location $Root
if (-not (Test-Path (Join-Path $Root "node_modules"))) {
  Write-Host "Instalando dependencias..."
  & npm.cmd ci
  if ($LASTEXITCODE -ne 0) { throw "npm ci falhou." }
}

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

# Segredos de teste gerados agora (nao sao guardados em lugar nenhum do projeto).
function New-Secret { $b = New-Object byte[] 32; [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b) }
$env:DATA_DIR = $DataDir
$env:ADMIN_USERNAME = $AdminEmail
$env:ADMIN_NAME = "Admin Teste"
$env:ADMIN_PASSWORD = New-Secret
$env:ADMIN_SECRET = New-Secret
$env:CUSTOMER_SECRET = New-Secret
$env:CUSTOMER_AREA_ENABLED = "1"
$env:SITE_URL = "http://localhost:$Port"
$env:COOKIE_SECURE = "0"
$env:EMAIL_TRANSPORT = "smtp"
$env:EMAIL_FROM = "Loja Teste <loja@nardoevera.test>"
$env:SMTP_HOST = "127.0.0.1"
$env:SMTP_PORT = "1025"
$env:SEED_CUSTOMER_EMAIL = $CustomerEmail
$env:SEED_CUSTOMER_PASSWORD = $CustomerPassword
$env:SEED_ADMIN_EMAIL = $AdminEmail
$env:SEED_ADMIN_PASSWORD = $AdminPassword
Remove-Item Env:\RESEND_API_KEY -ErrorAction SilentlyContinue

# Mailpit local (nada sai da maquina). Banco proprio em TEMP para o -Clean apagar.
$env:MP_DATABASE = $MailpitDb
$env:MP_DISABLE_VERSION_CHECK = "true"
$env:MP_SMTP_BIND_ADDR = "127.0.0.1:1025"
$env:MP_UI_BIND_ADDR = "127.0.0.1:8025"
$mail = Start-Process -FilePath $MailpitExe -WindowStyle Hidden -PassThru `
  -RedirectStandardOutput (Join-Path $LogDir "mailpit.out.log") -RedirectStandardError (Join-Path $LogDir "mailpit.err.log")
$mailOk = $false
for ($i = 0; $i -lt 40 -and -not $mailOk; $i++) {
  Start-Sleep -Milliseconds 250
  if ($mail.HasExited) { break }
  try { $mailOk = (Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:8025/api/v1/info" -TimeoutSec 2).StatusCode -eq 200 } catch { }
}
if (-not $mailOk) {
  if ($mail.Id -gt 0) { Stop-Tree $mail.Id }
  throw "O Mailpit nao respondeu em http://127.0.0.1:8025. Veja os logs em $LogDir."
}
# Registra o Mailpit desde ja: se o build for interrompido, -Stop ainda o encerra.
@{ site = 0; mailpit = $mail.Id } | ConvertTo-Json | Set-Content -Path $PidFile -Encoding ASCII

# Semente (apaga so o banco temporario e recria).
& node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON (Join-Path $Root "scripts\dev-seed.mjs") --reset
if ($LASTEXITCODE -ne 0) { Stop-All; throw "dev-seed falhou." }

if (-not $SkipBuild) {
  Write-Host "Compilando o site (pode levar um ou dois minutos)..."
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) { Stop-All; throw "build falhou." }
}

$env:NODE_ENV = "production"
$nextBin = Join-Path $Root "node_modules\next\dist\bin\next"
$siteArgs = "`"$nextBin`" start -p $Port"
$site = Start-Process -FilePath $NodeExe -WorkingDirectory $Root -WindowStyle Hidden -PassThru `
  -ArgumentList $siteArgs `
  -RedirectStandardOutput (Join-Path $LogDir "site.out.log") -RedirectStandardError (Join-Path $LogDir "site.err.log")

@{ site = $site.Id; mailpit = $mail.Id } | ConvertTo-Json | Set-Content -Path $PidFile -Encoding ASCII

$ready = $false
for ($i = 0; $i -lt 60 -and -not $ready; $i++) {
  Start-Sleep -Milliseconds 500
  if ($site.HasExited) { break }
  try { $ready = (Invoke-WebRequest -UseBasicParsing -Uri "http://localhost:$Port/api/cliente/sessao" -TimeoutSec 3).StatusCode -eq 200 } catch { }
}
if (-not $ready) {
  $tail = ""
  $errLog = Join-Path $LogDir "site.err.log"
  if (Test-Path $errLog) { $tail = (Get-Content $errLog -Tail 12 -ErrorAction SilentlyContinue) -join [Environment]::NewLine }
  Stop-All
  throw "O site nao respondeu. Veja os logs em $LogDir. $tail"
}

Write-Host ""
Write-Host "Pronto."
Write-Host "  Site:      http://localhost:$Port"
Write-Host "  Painel:    http://localhost:$Port/admin   (usuario = $AdminEmail)"
Write-Host "  Cliente:   $CustomerEmail"
Write-Host "  E-mails:   http://127.0.0.1:8025"
Write-Host "  Parar:     powershell -File scripts\dev-local.ps1 -Stop"
Write-Host "  Limpar:    powershell -File scripts\dev-local.ps1 -Clean"
