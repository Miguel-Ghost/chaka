@echo off
setlocal
cd /d "%~dp0"
where java >nul 2>nul
if errorlevel 1 (
  echo Instala Java 17 o superior y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not exist "backend\build\chaka-server.jar" (
  echo Falta compilar. Consulta README.md.
  pause
  exit /b 1
)
echo Abre http://127.0.0.1:8080 en tu navegador.
echo Para detener Chaka presiona Ctrl+C.
java -jar "backend\build\chaka-server.jar"
pause
