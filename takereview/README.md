# TakeReview

Windows desktop app for reviewing raw recordings: transcribe takes locally on the GPU, compare repeats,
keep the best. Everything runs on the computer; recordings are never uploaded.

## Install
Download **TakeReview-Setup.exe** from
https://github.com/itayleor1408/Want---app/releases/download/takereview-latest/TakeReview-Setup.exe
and run it. It installs for the current user, adds a desktop and Start-menu shortcut, and opens.

On first start it downloads, once, the Hebrew speech model (about 1.6 GB) and NVIDIA's GPU libraries
(about 1.2 GB), with progress on screen. Files can be added while that runs.

## Updates
The app checks for updates at start and every 4 hours, downloads them in the background, and installs
when you restart (or press **Restart now** / **Settings → App & updates → Restart and update**).
Shipping an update = bump `version` in `package.json` **and** `VERSION` in `engine/engine.py`, then push.
The `TakeReview desktop build` workflow builds, tests and publishes it to the `takereview-latest` release.

## How it is built
- `main.js`, `preload.js`: Electron shell. Window with its own title bar, native file pickers, drag-and-drop
  paths, engine lifecycle (start, restart on crash, kill the whole process tree on quit/update), updates.
- `renderer/`: the window (plain HTML/CSS/JS, strict CSP). Talks to the engine over 127.0.0.1 with a per-launch token.
- `engine/`: Python engine, packaged with PyInstaller into `resources/engine`. faster-whisper (CTranslate2)
  for speech, ffmpeg for audio decode, previews and thumbnails, SQLite for the workspace.
  - `core/gpu.py` fetches cuBLAS/cuDNN from NVIDIA's PyPI packages on first use (SHA-256 checked).
- Data: `%APPDATA%\TakeReview` (workspace, settings, previews, models, GPU libraries, logs).

## Develop
```
cd takereview
pip install -r engine/requirements.txt
npm install
npm start                                   # real window, real engine from source
TAKEREVIEW_FAKE=1 npm start                 # fake speech model (no GPU / no download)
python tests/engine_test.py                 # engine end to end with the fake model
python engine/engine.py --browser           # the window in a normal browser (no pickers)
```
