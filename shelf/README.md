# Shelf

Your b-roll, listed inside After Effects and Premiere, two taps from being in the project.

Point it at the folders your footage lives in. It reads them, shows every clip with a real
frame as its thumbnail, and imports the ones you pick — into the project, and into the open
comp or sequence at the playhead if you ask for that.

## Install

Right-click Start → Terminal, paste, Enter:

```powershell
irm https://raw.githubusercontent.com/itayleor1408/Want---app/refs/heads/claude/kind-mendel-qdnrkx/shelf/install.ps1 | iex
```

Or, if you would rather not touch a terminal: download **`Install Shelf.bat`** from this folder
and double-click it. It runs the same line.

Then restart After Effects or Premiere and open **Window → Extensions → Shelf**.
Running either one again updates Shelf and keeps your folders.

Nothing runs in the background: it is only a panel. No Python, no agent, no account.

## Using it

| | |
|---|---|
| **Folder button** | what the list is made of: whole folders, single videos, and your groups. Add or remove any of them; all of it is remembered. |
| **Tap a clip** | selects it. Tap more for more. Clear the lot with the green ✕ in the header, by tapping the empty space around the clips, or with `Esc`. |
| **▶ on a clip** | opens it: plays it right there, with ‹ › to walk the list, the groups it is in, and Import for that one clip. |
| **＋ in the bar** | puts everything selected into a group. |
| **Pencil in the folder sheet** | renames a group or a folder. The × next to it removes one; removing never deletes a file. |
| **Speaker in the preview** | sound on or off while you look through clips. It stays how you leave it. |
| **The path in the preview** | opens Explorer with that file picked. Right-clicking any tile does the same without opening it first. |
| **To project / To comp** | where the import lands. "To project" only puts it in the project, inside a bin called `Shelf`. "To comp" (After Effects) or "To timeline" (Premiere) also drops it where the playhead is. |
| **Import** | brings in everything selected, as one undo step. |
| **Search** | matches the file name and the path, word by word: `drone coast` finds `drone_coastline.mp4`. |
| `Ctrl`+`A` | select everything shown. `Esc` clears. `Enter` imports. |

A clip already in the project is reused rather than imported twice.

After an import Shelf says what happened — how many went in, how many were already there, how
many were placed. If any clip did not make it, the message says so and opens a list naming each
one and what the Adobe app said about it. One unreadable clip never stops the others.

## Groups

A group is a list with a name you chose — `Openers`, `City at night`, whatever you work in.
Nothing moves on disk, one clip can sit in several groups, and the groups are chips along the
top: tap one and the list is only that group.

Two ways in. Select a few clips and press **＋** in the import bar, or open a clip with **▶**
and tap the group chips under it. Groups are deleted from the folder sheet; deleting one never
touches the files.

If your b-roll is not in tidy folders, this is the part that replaces them: point Shelf at one
big messy folder, or add single videos one at a time, and sort them into groups afterwards.

### Bringing your organisation over from another panel

If you have already sorted everything somewhere else, do not do it twice. Open the folder sheet
and press **Import organisation from another panel**. You do not have to know where that panel
keeps its data — Shelf looks for it, in the panels installed under
`%APPDATA%\Adobe\CEP\extensions`, in `%APPDATA%\Adobe\Common\CEP`, and in the browser storage
every CEP panel shares at `%LOCALAPPDATA%\Temp\cep_cache`. It shows you what it found and which
file it came from before it adds anything. Only if it finds nothing does it ask you to pick a
file yourself.

If the search comes back with nothing, it does not just say so: it shows you every data file it
opened, with its folder, and you tap one to try it. The file picker is the last resort, not the
first ask.

It assumes nothing about that file's shape, because its shape is whoever wrote it: it walks the
data for anything that pairs a name with paths to media, reads an object keyed by group name the
same as a list of named groups, and when the file is not JSON at all — a database, a log — it
pulls the JSON out of it by counting brackets and reads that. Groups with the same name merge
instead of duplicating. The clips come with it, so they are in your list even when they live
outside any folder Shelf watches. No file moves.

`node shelf/tests/test_import.cjs` runs that parser against the shapes a panel like that
actually uses. `node shelf/tests/test_panel.cjs` stands a fake Adobe app in front of the panel
and presses the real buttons, to check what it sends.

## What it looks at

Whole folders — sub-folders too, four levels deep — and single videos you add one by one. Video: `mp4 mov m4v avi mkv webm mxf mpg mpeg wmv mts m2ts`.
Images: `png jpg jpeg webp gif bmp tif tiff heic avif`. It skips hidden files, Adobe's auto-save
and preview folders, and images under 9 KB, which are almost always sidecar thumbnails.

## Previews, and the bar at the bottom

The first time Shelf sees a clip it decodes one frame about a quarter of the way in, shrinks it
to 320px and writes it to `%APPDATA%\Shelf\thumbs` as a small jpeg. Every time after that it
reads the jpeg, so a folder of 400 clips is instant on the second open.

Building them happens in the background, two at a time, so the panel stays usable, and the
folder button at the top has **Make every preview now**: it goes through the whole library in
one pass, so scrolling afterwards never waits. The line under that button is also the answer to
"is it the panel or is it the clips" — `390 of 412 ready · 12 Windows has no frame for either` —
and pressing it tries the failed ones again, which is what you want after installing a codec. While it runs
a bar sits at the bottom with the count and the percentage — `Making previews · 36% · 148/412`.
It disappears on its own when the queue drains, and the clips you are actually looking at jump
the queue, so the top of the list fills in first.

Some clips the panel cannot decode at all. An iPhone records HEVC, and so do ProRes, MXF and
HEIC. The panel still reads the length off the audio track — which is why those tiles showed a
duration and nothing above it — but it has no picture to draw.

Two things can draw them instead. **ffmpeg** carries its own decoders and needs nothing from
Windows, so it is the one Shelf uses when it can find one: on the PATH, installed with winget,
unpacked at `C:\ffmpeg`, or the one **TakeReview** ships, which Shelf finds by itself. Failing
that it asks **Explorer's own thumbnail provider** through `host/thumbs.ps1`, which works for
anything Explorer shows a frame for — mp4 always, HEVC only once the codec is installed. Either
way the frames land in the same cache and look no different.

If even Windows has no frame for a clip, the tile keeps its icon and says what the file is —
`MOV`, `MXF` — with its length beside it, and Shelf does not try it again. When that happens to
a lot of clips at once the line under **Make every preview now** says which of the two it was:
Windows holding no frame for them, which means the codec, or PowerShell never having run, with
the reason it gave. Deleting
`%APPDATA%\Shelf\thumbs` makes it build them all again.

## Sorting by what is in the clips

**Sort into groups by what is in them**, in the folders menu, goes through the library and files
each clip under Body, Workout, Sea, Food, Flight, City, Nature, People, Hands, Screen, Car,
Indoors, Sky, Animals, Night, Text, and AI / render. A clip can land in several — food that also
looks rendered gets both, so the real can be told from the generated inside one group.

It runs entirely on this computer. ffmpeg takes three frames out of each clip, a small vision
model turns each frame into 512 numbers, and those are compared against the categories. Nothing
is uploaded, no account, no key, and no frame ever leaves the machine.

It needs one setup, once: double-click **`Install sorter.bat`**. That installs two Python
packages and downloads the model, about 90 MB. Shelf works exactly as it did without any of it —
this is the only part that needs Python. If it says it cannot sort, it says which of the four
things is missing: Shelf itself older than the sorter, no Python, the packages, or anything else
repeated word for word. `Check Shelf.bat` answers the same question without pressing anything.

Groups it makes are marked as its own: running it again updates them rather than making a second
set, and groups you made yourself are never touched. Rename or delete any of them like any other.

A clip that matches nothing stays out of every group, which is the honest answer for a pan across
a wall. The AI / render category catches obvious 3D, CGI and surreal digital art; it will not
reliably spot a photoreal generated image, and nothing that runs offline would.

## Why clicking and not dragging

After Effects accepts no drag out of a CEP panel — Adobe never built that API, and no panel in
the store does it either. So Shelf imports on a click and places at the playhead, which lands in
the same place a drag would have, with one fewer thing to aim at.

## Is it working?

Open the panel. If clips are listed and a bar at the bottom is counting up, it is working — that
bar is it building previews, and it only has to do that once.

To be sure, or when something looks wrong, download **`Check Shelf.bat`** from this folder and
double-click it. It says whether the panel is installed, whether it is the build that asks Windows
for frames, whether the Adobe app is allowed to load it, how many previews are already saved, and
— drag your b-roll folder onto the window when it asks — whether Windows can produce a frame for
your own clips. It changes nothing, and it ends with a plain verdict.

## If something is off

**Not in the Window → Extensions menu.** Restart the Adobe app after installing. If it is still
missing, the unsigned-panel switch did not take: run the installer again and watch step 3.

**The list is empty but the folder has clips in it.** The panel needs Node to read the disk.
Check that `CSXS/manifest.xml` still carries `--enable-nodejs`; reinstalling restores it.

**Import says the app could not open a clip, but Shelf is showing it.** Both are true: Shelf
reads the disk with Node, the Adobe app opens files by name through ExtendScript, and the two
do not always spell a name the same way. Shelf tries four spellings and then asks the folder to
name its own files, which does not depend on spelling at all. If a clip still will not open,
tap the message: the line under each name is what the app actually tried and whether it could
see the folder — that is the thing worth sending on.

**Import says "The Adobe app is not answering."** The panel re-loads its host script before
every import, so this means the app itself is busy or the panel lost its connection. Close the
panel and open it again from the Window menu.

**Thumbnails stay as grey icons.** The frame is read straight off disk, and some codecs
(ProRes, most MXF) have no decoder in the panel's browser. The clip still imports normally.
