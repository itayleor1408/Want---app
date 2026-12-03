# TakeReview

Windows desktop app for reviewing raw recordings: transcribe takes locally on the GPU, compare repeats,
keep the best. Everything runs on the computer; recordings are never uploaded.

## Install
Download **TakeReview-Setup.exe** from
https://github.com/itayleor1408/Want---app/releases/download/takereview-latest/TakeReview-Setup.exe
and run it. It installs for the current user, adds a desktop and Start-menu shortcut, and opens.

On first start it downloads, once, the Hebrew speech model (about 1.6 GB) and NVIDIA's GPU libraries
(about 1.2 GB), with progress on screen. Files can be added while that runs.

## How it works
- **Videos** live in the sidebar, like chats. A video is one piece of copy. **Groups** hold several videos.
- Drop recordings on a video (or on its row in the sidebar). Every recording is transcribed and cut into
  sentences. Repeats of the same sentence, in one clip or across clips, become **takes** of one **line**.
  Sentences only a later recording has are slotted in where they belong; the run-through that covers the
  most lines sets the order. Close-but-unsure matches ask: *is this the same line?*
- Review: the copy on one side, the takes of the selected line on the other (clipped player, differences
  highlighted, hints such as fillers, pauses, false starts). Keep one take, reject others, or mark the line
  for re-shoot, with a note. Keys: ↑/↓ lines, ←/→ takes, Space play, A keep, R reject, S re-shoot,
  E note, Y same line, F recordings, < > speed, Ctrl+Z undo, Ctrl+B sidebar, Ctrl+\ copy column,
  F11 video full screen (Keep / Reject work there too).
- Sentence breaks are lined up across takes: pieces that together are one known line are joined, a piece
  that is really two known lines is split, and a stray word ("אז") joins the sentence it belongs to.
- Takes of one line correct each other: a single mis-heard word that sounds like what the other takes
  agree on is fixed (underlined; hover shows what was heard). Settings → Review & speech turns it off.
- Panels resize by dragging their edge (double-click resets); sidebar and copy column slide away.

## Premiere Pro
The installer carries a Premiere Pro panel (`premiere-panel/`, a UXP plugin packed into `TakeReview-Premiere.ccx`).
Settings → Premiere Pro → **Install the panel** opens it in Creative Cloud; then in Premiere: Window → UXP Plugins → TakeReview.
- **Send selected clips** (Project panel, clips or a bin) creates a TakeReview video named after the bin.
- **Send to Premiere** on a video: the panel imports a sequence "TakeReview – name" into a TakeReview bin, with the kept
  takes in copy order (small handles), a marker per line, red re-shoot markers with notes, and moves recordings you
  rejected into TakeReview › Rejected. Nothing is deleted. Without the panel, the same sequence can be saved as an
  FCP XML file and imported with File → Import.
- The panel and the app talk over a local bridge on 127.0.0.1:47821 (to 47825); requests from web pages are refused.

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
