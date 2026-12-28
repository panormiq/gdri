@echo off
title GDRI Serveur de modules - Port 3002
echo.
echo  Backend licences et telechargement des modules
echo  URL locale: http://127.0.0.1:3002
echo.
cd /d "%~dp0..\module-server"
if not exist node_modules (
  echo Installation des dependances...
  call npm install --omit=dev
)
node server.js
pause
