@echo off
setlocal
cd /d "%~dp0"
set "ELECTRON_EXE=%~dp0node_modules\electron\dist\electron.exe"
if not exist "%ELECTRON_EXE%" (
  echo [CharacterCenter] Electron not found. Please run "npm install" first.
  pause
  exit /b 1
)
if not exist "%~dp0dist\index.html" goto build
if not exist "%~dp0dist\assets\*.js" goto build
goto run

:build
echo [CharacterCenter] Building frontend...
call npm run build
if errorlevel 1 (
  echo [CharacterCenter] Build failed.
  pause
  exit /b 1
)

:run
set "ELECTRON_RUN_AS_NODE="
set "NODE_OPTIONS="
start "" "%ELECTRON_EXE%" "%CD%"
endlocal
