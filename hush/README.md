# Hush: Spotify gets out of the way while you edit

You are working in Premiere Pro or After Effects with music on. You hit play on a clip with
dialogue — and Spotify is still going. Hush notices the moment the Adobe app makes a sound,
turns Spotify down (or pauses it), and puts it back **exactly** where it was when the sound stops.

It is a panel inside Premiere / After Effects **and** a small background program. The panel is
the face; the program is what listens and does the work, so it keeps working while the panel is closed.

## Install or update with one line
Right-click **Start** › **Terminal**, paste, press Enter:
```
irm https://raw.githubusercontent.com/itayleor1408/Want---app/refs/heads/claude/kind-mendel-qdnrkx/hush/install.ps1 | iex
```
It installs Python if missing, puts the panel where Adobe looks for extensions, allows unsigned
panels, makes Hush start with Windows, and starts it. Run the same line again to update.

Then in Premiere or After Effects: **Window › Extensions › Hush**. (Restart the app if it was open.)
No Adobe panel? Everything also works in a browser at **http://127.0.0.1:8777**.

## Set it up by hand
1. Download the repo (GitHub › Code › Download ZIP), unzip it.
2. Copy the `hush` folder to `%APPDATA%\Adobe\CEP\extensions\com.itayleor.hush`.
3. In `regedit`, under `HKEY_CURRENT_USER\Software\Adobe\CSXS.11` (and `.12`), add a string
   `PlayerDebugMode` = `1`. Adobe only loads a panel you built yourself when this is on.
4. `py -3 -m pip install -r agent\requirements.txt`
5. Double-click **`Start Hush.bat`**, and **`Run Hush at startup.bat`** if you want it always there.

## Using it
| | |
|---|---|
| **The big number** | Spotify's volume right now. It dives when Premiere speaks and climbs back after. Tap it for what it means. |
| **Turn down / Pause** | Turn down fades the volume; Pause stops the track and plays it again after. |
| **Spotify drops to** | How quiet. Drag to **0** for silent, **20%** is a good default. |
| **⏮ ⏯ ⏭** | Spotify itself, from inside Premiere. |
| **Listen to** | Premiere Pro, After Effects, Audition. Turn off the ones you don't want. |
| **Sound › Music app** | Normally leave on *Auto (Spotify)*. The list is what Windows is mixing right now — pin a different player here and it stays pinned. |
| **Sound › Picks up** | How loud Premiere has to get first. The bar is what Hush hears; it acts once the bar passes the mark. |
| **Timing › Waits** | Ignore short blips. Scrubbing the timeline should not stop your music — Pause mode waits 0.25s by default. |
| **Timing › Comes back after** | How long to stay down after the sound stops, so it does not jump between clips. |

Hush always gives Spotify back to you: if you drag Spotify's own slider while nothing is ducking,
that becomes the new normal, and it restores to there. It never resumes music **you** paused.

## How it does it (and why it needs no Spotify login)
* **Turning down** is the Windows Volume Mixer's own per-app slider (WASAPI). Same thing you'd drag by hand.
* **Noticing Premiere** is that app's peak meter in the same mixer — so it catches *any* sound,
  from the program monitor, a RAM preview, anything, with no plugin inside Premiere.
* **Pause / skip / track name** is Windows' media controls, aimed at Spotify's session — the same
  thing the keyboard's play button talks to.

All three are local and free, and they work on a **free Spotify account**.

## Spotify playing on a speaker or your phone
Then the PC's mixer cannot reach it, and Hush has to ask Spotify over the internet instead.
That path needs **Spotify Premium** (Spotify refuses playback control on free accounts) and a
client ID from your own free app at [developer.spotify.com](https://developer.spotify.com/dashboard):

1. Create an app. Add `http://127.0.0.1:8777/callback` as a Redirect URI.
2. Copy the Client ID into the panel under *Spotify on another device*, press **Connect Spotify**,
   and approve in the browser.

Nothing secret is stored: login is PKCE, so there is no client secret. The token lives only in
`%APPDATA%\Hush\config.json` and is never sent to the panel.

## If something is off
Double-click **`Check Hush.bat`** first. It talks to Windows directly, needs no agent running,
and prints every app Windows is mixing plus which packages are installed — which is the answer
to almost every "it does not see my music" on its own.

| | |
|---|---|
| Panel says Hush isn't running | Double-click `Start Hush.bat`, or press **Start Hush** in the panel. |
| It says "no sound from it yet", but the app **is** open | Windows only gives an app a mixer slider once it has actually played a sound. Play something in it and it appears. The same is true of Spotify: open is not enough, it has to have played. |
| It never finds Spotify | *Sound › Music app* lists every app Windows is mixing. Pick yours there and it stays. (Spotify **in a browser** belongs to the browser, not to `Spotify.exe` — pin the browser, or use the desktop app.) |
| Nothing happens when Premiere plays | *Sound › Picks up › Quiet too*. Watch the bar — if it never moves, Premiere's audio is going to a device Windows doesn't mix (check Premiere › Preferences › Audio Hardware). |
| The music jumps between clips | *Timing › Comes back after › 1.5s*. |
| Scrubbing stops the music | *Timing › Waits › 0.25s*, or use Turn down instead of Pause. |
| No panel in the Extensions menu | The `PlayerDebugMode` key above, then restart the Adobe app. |
| Spotify stayed quiet | Hush now notes the level it took on disk and gives it back when it next starts, even if it was killed mid-duck. To fix it this second: **Win+R**, `sndvol`, pull Spotify's slider back up. |

## Threads, if you ever touch the agent
Every Windows audio call happens on the duck loop's thread, the one that called `CoInitialize`.
The web thread only reads the snapshot the loop leaves in `Hush.snap` and queues media commands
on `Hush.cmds`. Calling the mixer from an aiohttp handler throws, and an earlier version did that
on every `/state` poll — four times a second — which quietly emptied the session list and made
Hush report that nothing was open. Keep it on one thread.

## Safety
Hush listens on `127.0.0.1` only, never on the network, and refuses requests from any web page
(the panel and `localhost` are allowed, everything else gets a 403). It reads **audio levels**,
never audio.

## Try it without Windows
```
python3 agent/agent.py --demo --open
```
A fake Premiere makes a sound every few seconds and a fake Spotify reacts. Nothing is touched.

## Tests
```
python3 tests/test_ducker.py     # the decision logic, on a fake clock
node tests/run.js                # the panel, both languages, against a demo agent
```

## A note on CEP
This is a CEP panel, not UXP, on purpose: UXP is only generally available in Premiere (25.6+) and
is still beta in After Effects, while CEP runs in both today. Adobe disables CEP by default in
December 2028, so this wants a UXP rewrite before then — the agent would not change, only the panel.
