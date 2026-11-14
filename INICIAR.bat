@echo off
setlocal
cd /d "%~dp0"
title SKINSUT VR - Simulador de Sutura

echo.
echo  ============================================
echo   SKINSUT VR - Simulador de Sutura Simples
echo  ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo  [ERRO] Node.js nao encontrado.
  echo.
  echo  Instale o Node.js LTS em https://nodejs.org
  echo  e execute este arquivo novamente.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo  Primeira execucao: instalando dependencias...
  call npm.cmd install
  if errorlevel 1 (
    echo.
    echo  [ERRO] Falha ao instalar as dependencias.
    echo  Verifique a conexao com a internet e tente novamente.
    echo.
    pause
    exit /b 1
  )
)

echo  Abrindo o navegador em http://localhost:5173
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 3; Start-Process 'http://localhost:5173'"

echo  Iniciando o servidor local. Feche esta janela para encerrar.
echo.
call npm.cmd run dev
pause
