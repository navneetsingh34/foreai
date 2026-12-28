@echo off
rem Runs the Pioneer sync once and appends the result to state\sync.log. Used by the daily scheduled task.
cd /d "%~dp0"
echo ===== %date% %time% >> state\sync.log
node src\sync.js >> state\sync.log 2>&1
