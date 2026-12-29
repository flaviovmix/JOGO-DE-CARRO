@echo off
rem Abre o jogo numa janela propria do Chrome, na placa de video boa.
rem Em notebook com duas placas o Chrome comum abre tudo na fraca, e a pagina nao consegue mudar isso: quem escolhe
rem e o jeito de abrir. A janela tem um perfil so dela, entao o Chrome de sempre nao muda em nada.
setlocal
set "PORT=8814"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" (
  echo Nao achei o Google Chrome neste computador.
  pause
  exit /b 1
)

netstat -ano | findstr /r /c:":%PORT% .*LISTENING" >nul
if errorlevel 1 (
  start "Servidor do jogo" /min /d "%~dp0" node server.mjs
  ping -n 3 127.0.0.1 >nul
)

start "" "%CHROME%" --force_high_performance_gpu --user-data-dir="%~dp0..\.janela-do-jogo" --no-first-run --no-default-browser-check --start-maximized --app=http://localhost:%PORT%/%~1
