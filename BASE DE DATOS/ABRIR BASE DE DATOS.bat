@echo off
rem PK-PENTECOSTAL - Base de datos de descargas y sugerencias (solo para Sebastian)
where pyw >nul 2>nul
if errorlevel 1 (
  echo Falta Python. Instalelo desde https://www.python.org/downloads/
  pause
  exit /b 1
)
start "" pyw "%~dp0programa.pyw"