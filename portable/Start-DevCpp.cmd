@echo off
setlocal
"%~dp0DevCppLocal.exe"
if errorlevel 1 (
  echo.
  echo Dev-C++ could not start. See the message above.
  pause
  exit /b 1
)
