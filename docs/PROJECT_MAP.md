# Project map

```mermaid
flowchart LR
  subgraph Penny
    W[want3.html<br/>UI, inline JS/CSS] --> B
    S[sync_api.js<br/>/api/* endpoints] --> B
    E[extract.js<br/>product-link reader] --> B
    T[tempo_api.js<br/>Tempo backup + push reminders] --> B
    B[build_worker.py] --> WJ[worker.js<br/>generated]
    WJ -->|push to main| CF[(Cloudflare Worker + KV)]
  end
  subgraph Tempo
    TI[tempo/index.html<br/>single-file PWA] --> SW[tempo/sw.js]
    TI -->|push to main| GP[GitHub Pages<br/>tempo-pages.yml]
    TI -->|bus data| OB[Open Bus Stride API]
    TI -->|walk/car routes| OSM[routing.openstreetmap.de]
    TI -->|backup, reminders| T
  end
  W <-->|sync, backup| S
  TS[tests/*.test.js<br/>Playwright] -->|run via serve.mjs| WJ
  TS --> TI
```

```mermaid
flowchart TD
  A[Open Bus Stride: stops + ride times] --> F[findTrips / searchTrips]
  P[Planned task + place + time] --> F
  F --> C[candidates: leave, arrive, walk, live signal]
  C --> R[recommended + earlier + other buses]
  R --> TT[tripTop: big minutes, LEAVE to ARRIVE]
  R --> TR[tripRow: one row per line, later departures listed]
  TR --> M[walkMap: dashed walk, solid bus route]
```

```mermaid
flowchart LR
  subgraph Connect
    CI[connect/index.html<br/>styles + shell] --> CORE
    B1[bank1.js<br/>icons, catalogs, topics] --> B2[bank2.js<br/>question families]
    B2 --> CORE[core.js<br/>IndexedDB, facts, question engine,<br/>profile, lessons, export]
    CH[chal.js<br/>19 challenges + 13 lesson templates] --> CORE
    CORE --> U1[ui1.js<br/>home, question screen, menus, summary]
    CORE --> U2[ui2.js<br/>challenge engines, profile, history,<br/>planner, settings, pictures]
    U1 --> MAIN[main.js<br/>event wiring]
    U2 --> MAIN
    MAIN -->|push to main, /connect/| GP2[GitHub Pages<br/>tempo-pages.yml]
  end
```

How Connect picks the next question (`rank` in `core.js`): every answer is stored as a revision on an activity;
`factsOf` rebuilds "what we know" from the newest answer of each question family; a question is offered only if its
`if` facts hold and it was not answered before; the score favours follow-ups of the last answer, new topics (shallow first),
interests that were chosen, and penalises repeating a topic. Challenges are offered every few questions at the estimated level.
Content (questions, options, challenges, lessons) is data in `bank1.js`, `bank2.js`, `chal.js`: add a row, no engine change.
Pictures of games and programs come from the picture manager (Settings, Pictures); until uploaded the tile shows a marked placeholder.

Sizes: `want3.html` ~1.0k lines, `tempo/index.html` ~2.0k, `connect/*.js` ~3.2k, `sync_api.js` ~240, `extract.js` ~190, `tempo_api.js` ~85.

```mermaid
flowchart LR
  subgraph Research
    RC[research/core.js<br/>language, IndexedDB, settings engine<br/>layers: default, everywhere, profile, device, website, project] --> RF
    RF[fmt.js<br/>document model, HTML, Markdown, DOCX, ZIP,<br/>CSV, EDL markers, open archive] --> RN
    RN[conn.js<br/>destinations, export engine, Google Drive/Docs/Sheets,<br/>WebDAV, Shortcuts, import, presets, automations] --> U1
    U1[ui1.js<br/>home, project, finding, capture, Share menu, file icons] --> U2
    U2[ui2.js<br/>settings, list editors, Connections, presets, automations] --> RM[main.js<br/>events, paste, drop, Shortcut links]
  end
  RM -->|push to main, /research/| GP3[GitHub Pages]
  RN -.->|optional, drive.file scope, token in memory| GG[(Google Drive)]
```

Research is local-first: every integration is optional and the app needs no account. Google Docs and Sheets are made by uploading a DOCX or CSV to Drive with conversion (one narrow permission, no Docs API). Notion, Adobe, Frame.io, Figma and Slack have no browser-safe API, so they get import files (Notion ZIP, EDL, CSV, moodboard). Format: `docs/research-format.md`.

Research also has a Chrome extension (`research/extension/`): a content script adds a Save button to each ad in the Meta Ads Library, the service worker keeps an inbox in `chrome.storage.local`, and the app pulls and clears it through `externally_connectable` (`importInbox` in `research/conn.js`). Details: `research/extension/README.md`.

## Reach (`remote/`): phone remote for a Windows PC
```mermaid
flowchart LR
  PH[remote/web/index.html<br/>phone app, canvas + gestures] <-->|WebSocket /ws: view, input, JPEG frames| AG[remote/agent/agent.py<br/>aiohttp server on the PC]
  AG --> BW[backend_win.py<br/>mss capture, SendInput, windows, power]
  AG --> BD[backend_demo.py<br/>fake 2-monitor desktop, --demo]
  PH -->|Wake PC| RL[remote/relay/wake_relay.py<br/>always-on device, magic packet]
```
The phone sends the visible rectangle of a monitor (`view`); the agent crops and scales only that part, so zooming in gets sharper. Frames wait for the phone's `ack` (flow control).
`encoder.py` sends only changed strips (merged rectangles) as JPEG patches onto the phone's backing canvas, sends a lighter full picture on big changes, and sharpens only the changed area once the screen is still. In Auto it sets quality from the bandwidth measured between each frame and its `ack`, and reports it to the phone (`net`).

## Hush (`hush/`): Spotify gets out of the way while you edit
```mermaid
flowchart LR
  PA[hush/panel/index.html<br/>CEP panel in Premiere / After Effects<br/>also a plain page at 127.0.0.1:8777] <-->|HTTP /state /settings /media| AG[hush/agent/agent.py<br/>aiohttp on 127.0.0.1 only]
  AG --> DU[ducker.py<br/>attack / hold / fade state machine]
  DU --> AW[audio_win.py<br/>WASAPI: Adobe peak meters,<br/>Spotify's mixer volume]
  DU --> MW[media_win.py<br/>Windows media controls:<br/>now playing, pause/play/next/prev]
  DU -.->|only when Spotify plays on a speaker or phone| SP[spotify.py<br/>Web API, PKCE, Premium]
  AG --> DM[demo.py<br/>fake sound + fake Spotify, --demo]
```
The agent never asks Premiere anything: it watches the Adobe app's **own peak meter** in the Windows
mixer, so it catches any sound (program monitor, RAM preview, scrubbing) with nothing installed inside
Premiere, and the same code covers After Effects and Audition. `ducker.py` is the whole decision and is
pure logic over two injected backends, which is why `tests/test_ducker.py` can drive it on a fake clock.

Two modes: **volume** fades Spotify's mixer slider to `duck_to`% of the user's own level and back;
**pause** pauses the track and resumes it, with a longer attack and hold so scrubbing does not stop the
music. Switching mode undoes the other mode's effect. Hush restores on exit, treats the user moving
Spotify's slider while idle as the new normal, and never resumes music the user paused themselves.

Nothing needs a Spotify account: volume is WASAPI, transport and the track name are Windows' media
session aimed at Spotify. `spotify.py` is only the fallback for music playing on another device
(Premium-only, Spotify's rule). The server binds to `127.0.0.1`, refuses any web-page `Origin`, and
never sends the stored refresh token to the panel.

Turning Spotify down is the one thing Hush does that outlives it. `release()` gives the level
back on the way out, but a killed process never gets there, and the slider it moved is a per-app
one in the Windows mixer that nobody thinks to look at — the symptom is simply that Spotify has
no sound any more. So `settings.hold()` writes the level to `held.json` before the first step
down and `unhold()` deletes it the moment it is given back; on startup `_volume()` finds the note,
reads the current level as ours rather than the user's, and puts theirs back before doing anything
else.

## Shelf (`shelf/`): your b-roll, listed inside the Adobe app

```mermaid
flowchart LR
  P["index.html<br/>panel: list, search, select"] -->|node fs| D[("b-roll folders<br/>remembered in localStorage")]
  P -->|evalScript| J["host/shelf.jsx"]
  J -->|AE| AE["project + comp at the playhead"]
  J -->|PPRO| PR["project bin + sequence"]
```

One file, no agent, nothing in the background: the panel reads the folders itself with Node's `fs`
and calls `Shelf.importFiles` over CEP's `evalScript`. Tiles load through an
`IntersectionObserver`, so a folder of a thousand clips costs three screens of decoding.

Thumbnails are the real frame, and they are built once. `draw()` seeks a `<video>` to a quarter of
the way in, `shrink()` paints it to a 320px canvas — the panel runs with
`--allow-file-access-from-files`, so a `file://` source does not taint it — and `saveThumb()` writes
the jpeg to `%APPDATA%\Shelf\thumbs` under a hash of path, time and size, with the duration beside
it in localStorage because the saved frame no longer carries one. Afterwards `thumb()` reads the
jpeg and nothing is decoded at all. The queue runs two at a time; visible tiles are pushed to the
front, `sweep()` fills the rest in the background, and `paintProgress()` shows the count and
percentage in a bar at the bottom that lifts itself above the import bar (`--barh`, measured, not
guessed) and takes itself away when the queue drains.

What the panel's Chromium cannot decode — HEVC off an iPhone, ProRes, MXF, HEIC — is where that
would end. The duration still comes back, off the AAC track Chromium *can* read, while
`videoWidth` is 0 — so the clip looks present and draws as nothing, which is exactly how the
tiles came out.

`ffFind()` looks for an ffmpeg first, because ffmpeg carries its own decoders and needs nothing
installed in Windows: the PATH, winget's links, `C:\ffmpeg`, and the one TakeReview ships under
`%LOCALAPPDATA%/Programs/TakeReview/resources/engine/_internal/imageio_ffmpeg/binaries`. Found,
it is remembered in `shelfFF`, and `ffDraw()` takes one frame a quarter in — `-ss` before `-i`,
so it seeks rather than decodes up to it — straight into the cache, retrying without the seek
for a clip shorter than it. Only with no ffmpeg anywhere does the Windows route below run. `draw()` stops the moment it sees that rather than sitting out its
timeout, and the clip goes to `SHELLQ`. `shellRun()` writes `<key>\t<path>` lines and starts one
PowerShell on `host/thumbs.ps1`, which asks `IShellItemImageFactory` for the frame Explorer shows
and saves it into the same cache, printing `ok <key>` / `no <key>` as it goes so the progress bar
keeps moving. One process for the whole batch: starting it costs about a second. Only what Windows
could not draw either goes into `shelfNoThumb2` — a 2, because the first list was written before
Windows was ever asked and holds clips that do work.

`prepAll()`, behind **Make every preview now** in the sources sheet, is the same sweep with the
written-off list emptied first, so a codec installed since gets its chance. `tally()` feeds the
line under it — ready, total, and the ones nothing could draw — which is what tells the user
whether the blank tiles are the panel's doing or the files'. A frame that arrives while its tile
is already on screen finds it through `BOXES`, a path-to-tile map rebuilt with the grid; without
it a clip drawn by the background sweep stayed blank until the grid was built again. `FLIGHT`
holds the paths being drawn, so scrolling past a clip mid-draw no longer queues it a second
time — with a sweep running, that had been doubling the work on a big library.

`reveal()` opens Explorer with the file selected, over Node's `child_process` first, CEP's own
`createProcess` second, and the default file handler last: explorer.exe exits 1 even when it
worked, so what matters is having another way through, not reading its result.

Disk folders are only one way in. Single files can be added one at a time, and **groups** are
named lists the user keeps themselves (`shelfColls` in localStorage): a clip can sit in several,
nothing moves on disk, and a group survives the folder it came from. Clicking ▶ on a tile opens
the clip full-panel with a real `<video>`, walks the list with ‹ ›, and toggles its groups there.

The panel finds files with Node and the host opens them with ExtendScript, and the two do not
agree on how a name is spelled: `File()` reads its argument as URI notation, so `%`, `#` and any
non-ASCII letter mean one thing on each side. `openFile()` tries the encoded path, the raw one,
a backslash one and a percent-escaped one, and then stops spelling it altogether — it asks the
`Folder` for its files and matches one, so the name is the host's own and never made a round
trip. What it could not open is reported with the `fsName` it tried and whether the folder was
there, because "not on disk" is a guess, and a wrong one when the panel listed the file a
second ago.

CEP's `getSystemPath` answers with a percent-encoded `file://` URI, not a path. CSInterface.js
strips that before anyone sees it, and this panel does not carry CSInterface.js, so `sysPath()`
does the same: decode, drop the scheme, and drop the slash in front of a Windows drive letter
while leaving a Mac path its own. Everything the panel owns hangs off that one value — the host
script, thumbs.ps1, cats.json, sort.py — and handed on as a URI each is a file that plainly
exists and cannot be found. The symptom is never "bad path"; it is the panel saying the sorter
is not installed.

`sorter/sort.py` is the only part of Shelf that is not the panel, and the only part that needs
Python. It answers one question — what is in this clip — and it answers it here: ffmpeg takes
three frames, a quantized CLIP vision model (ONNX, ~90 MB, fetched once into
`%APPDATA%/Shelf/model`) turns each into 512 numbers, the frames are averaged, and the result is
compared against the vectors in `sorter/cats.json`. Those were baked from English prompts by
`gen_cats.py`, five or so per category and their mean, so the text half of CLIP is never needed
on his machine. No frame leaves the computer, and there is no account or key anywhere in it.

CLIP's similarities only mean something next to each other, so `decide()` never thresholds one:
it softmaxes every category together with a set of deliberately plain distractors — "a photo",
"a blurry photo", "a dark frame". A clip that is only a pan across a wall loses to those and
comes back with no category at all, which is the honest answer and the thing a bare threshold
gets wrong. Above the floor, the top category and anything else over 14% are all kept, so food
that also reads as rendered lands in both.

The panel talks to it over one pipe: a job file in, a line of JSON per clip out, which drives the
same progress bar the thumbnails use. Groups it writes carry `auto:true` and the category id, so
a second run updates them in place and leaves anything the user made alone.

`host/shelf.jsx` is one script for both hosts. After Effects imports, reuses a clip already in the
project instead of importing it twice, and adds the layer at `comp.time` inside one undo group;
Premiere imports into a bin and overwrites onto the top video track at the playhead. After Effects
accepts no drag out of a panel at all — Adobe never built that API — so clicking is the way in.

