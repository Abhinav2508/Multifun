@echo off
cd /d "%~dp0"
title SquadClash - Close this window to stop the game
echo Keep this window open while playing. Open http://127.0.0.1:4176/
node scripts/launch.js
if errorlevel 1 (
  pause
)
