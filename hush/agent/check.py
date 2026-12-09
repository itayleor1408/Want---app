"""Why can't Hush see my music? Run this and send the output.

    py -3 check.py

It talks to Windows directly and does not need the Hush agent to be running, so it still
answers when the panel or the web page will not.
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

LINE = "-" * 58


def head(t):
    print("\n" + t + "\n" + LINE)


print("Hush check")
print(LINE)
print(f"python   {sys.version.split()[0]}  ({sys.executable})")
print(f"platform {sys.platform}")

head("packages")
need = {"aiohttp": "the panel", "pycaw": "reading the mixer", "comtypes": "pycaw needs it",
        "psutil": "naming the apps", "winsdk": "track name + aimed pause/skip (optional)"}
missing = []
for name, why in need.items():
    try:
        __import__(name)
        print(f"  ok       {name:<10} {why}")
    except Exception as e:
        print(f"  MISSING  {name:<10} {why}   [{type(e).__name__}]")
        if name != "winsdk":
            missing.append(name)

if sys.platform != "win32":
    print("\nThis is not Windows, so there is no mixer to read. Nothing more to check.")
    raise SystemExit(0)

if missing:
    print("\nFix this first, then run me again:")
    print("  py -3 -m pip install " + " ".join(missing))
    raise SystemExit(1)

head("what Windows is mixing right now")
try:
    import comtypes
    comtypes.CoInitialize()
except Exception as e:
    print(f"  COM would not start: {e}")

rows = []
try:
    from pycaw.pycaw import AudioUtilities
    try:
        from pycaw.api.audiometerinformation import IAudioMeterInformation
    except Exception:
        from pycaw.pycaw import IAudioMeterInformation

    for s in AudioUtilities.GetAllSessions():
        try:
            exe = (s.Process.name() if s.Process else "") or "(system)"
        except Exception as e:
            exe = f"(name failed: {type(e).__name__})"
        peak = vol = None
        try:
            peak = float(s._ctl.QueryInterface(IAudioMeterInformation).GetPeakValue())
        except Exception:
            pass
        try:
            vol = float(s.SimpleAudioVolume.GetMasterVolume())
        except Exception:
            pass
        rows.append((exe, peak, vol))
except Exception as e:
    print(f"  Could not read the mixer at all: {type(e).__name__}: {e}")
    print("  That is the problem. Send this whole output over.")
    raise SystemExit(1)

if not rows:
    print("  Windows reported NO audio apps at all.")
    print("  An app only appears here after it has actually played a sound.")
    print("  Play a track in Spotify, play a clip in Premiere, then run me again.")
else:
    print(f"  {'app':<34}{'level now':<12}{'its volume'}")
    for exe, peak, vol in sorted(rows):
        print(f"  {exe:<34}{('-' if peak is None else f'{peak:.3f}'):<12}"
              f"{'-' if vol is None else f'{vol * 100:.0f}%'}")

head("what Hush would do with that")
import settings  # noqa: E402

conf = settings.load()
names = {exe.lower() for exe, _, _ in rows}
music = settings.music_exes(conf)
heard = settings.exes(conf)

hit = [m for m in music if m in names]
print(f"  music app   : {', '.join(music)}")
print("                " + ("FOUND -> Hush can turn it down" if hit else
                            "not in the list above -> Hush cannot touch it"))
listening = [h for h in heard if h in names]
print(f"  listening to: {', '.join(sorted(set(heard)))}")
print("                " + (f"FOUND: {', '.join(listening)}" if listening else
                            "none of them have made a sound yet"))

if not hit:
    print("\n  Fix: open the panel, Sound > Music app, and pick your player from the list.")
    print("  Spotify playing in a BROWSER belongs to the browser, not to spotify.exe.")
print("\nSend everything above over.")
