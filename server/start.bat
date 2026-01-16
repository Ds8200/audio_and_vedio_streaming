@echo off
echo ================================================
echo Starting WebRTC Server
echo ================================================
echo.

REM Activate virtual environment if exists
if exist venv\Scripts\activate.bat (
    echo Activating virtual environment...
    call venv\Scripts\activate.bat
)

REM Run the server
python run_server.py

pause
