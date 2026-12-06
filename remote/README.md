# Reach: use your PC from your phone

Your phone becomes a remote for your Windows PC: see both monitors, move the mouse like a laptop trackpad,
type, open apps, switch windows, send files and text, lock / sleep / restart, and wake the PC when it is off.

## Install or update with one line
Right-click **Start** > **Terminal (Admin)**, paste, press Enter:
```
irm https://raw.githubusercontent.com/itayleor1408/Want---app/refs/heads/claude/lucid-turing-5svmqn/remote/install.ps1 | iex
```
It installs Python and Tailscale if missing, downloads Reach, opens the firewall port, makes Reach start with
Windows, starts it, and prints the addresses and pairing code. Run the same line again to update.

## Set up by hand (if you prefer)
1. Download the repo to the PC (GitHub › Code › Download ZIP) and unzip it. Python installs itself if missing.
2. Double-click **`Start Reach.bat`**. Windows asks about the firewall: allow **Private networks**.
3. The window shows an address like `http://192.168.1.10:8765` and a **6-digit code**.
4. On your phone (same Wi-Fi) open that address, type the code. Then *Share › Add to Home Screen* to get an app icon.
5. Optional: double-click **`Run Reach at startup.bat`** so Reach is always there after you sign in.

## Using it
| Do this | Trackpad mode (default) | Touch mode |
|---|---|---|
| Move pointer | slide a finger | touch and slide |
| Click | tap | tap the spot |
| Right-click | 2-finger tap, or hold | hold |
| Drag | tap, then tap and slide (or hold **Left**) | touch and slide |
| Scroll | 2 fingers | 2 fingers |
| Zoom | pinch, or the zoom button | same |
| Hide the bars | 3-finger tap | same |

- **Two monitors:** `1 | 2 | Both` at the top. When the mouse moves onto the other monitor, the view follows it.
- **Zoomed in**, the view pans by itself to keep the pointer on screen.
- **Apps:** search, star favorites, recents; typing a website or command (`notepad`, `youtube.com`) opens it.
- **Windows:** every open window per monitor: focus, minimize, maximize, move to the other screen, close.
- **Keys:** media and volume, Esc/Tab/arrows/F-keys, and one-tap shortcuts (switch app, snap, screenshot, copy/paste, browser).
- **More:** keep PC awake, lock, screens off, restart / shut down (5 seconds to undo), clipboard both ways,
  send files (to *Downloads › From phone*), save a screenshot, quality, pointer speed, Hebrew/English, light/dark.

## Weak Wi-Fi
Reach sends only the parts of the screen that change (typing a letter is about 1 KB), sends lighter pictures
while things move and sharpens them once the screen is still. In *Auto* it measures your connection and adjusts
by itself. The dot next to the PC name turns amber (slow) or red (weak); *More › Connection* shows the speed.
On very weak Wi-Fi choose *Quality › Fast*.

## Turning the PC on from your phone
A PC that is **off can't answer anything**, so the phone needs help from something at home that is always on.
Pick one:

1. **Never let it sleep (simplest).** Reach's *Keep PC awake* (on by default) stops sleep while Reach runs;
   the screens still turn off. Leave the PC on and use *Screen off* / *Lock* instead of shutting down.
2. **Wake-on-LAN + wake relay.** In the PC's BIOS enable *Wake on LAN* (often "Power on by PCI-E"), and in
   Device Manager › network adapter › Power Management allow "wake the computer" + "magic packet only".
   Use a wired (Ethernet) connection: Wi-Fi wake rarely works. Then on an always-on device at home
   (Raspberry Pi, NAS, old laptop, old Android phone with Termux) run:
   ```
   python3 relay/wake_relay.py --mac <PC address shown in Reach> --pc http://<pc-ip>:8765
   ```
   Put `http://<relay-ip>:8766` in Reach › More › Wake-on-LAN. Now **Wake PC** shows whenever the PC is offline.
   Many routers (FRITZ!Box, ASUS, OpenWrt) also have a built-in "Wake on LAN" button in their app.
3. **Smart plug.** In the BIOS set *Restore on AC power loss: Power On*. Turning a smart plug off and on boots the PC.
   Only for a PC that was shut down properly.

## Away from home
Install **Tailscale** (free) on the PC and the phone, sign in to both, and open `http://<pc-name>:8765`.
Nothing is opened to the internet.
**Pair once:** the phone remembers the code per address. Use the Tailscale address (`http://<pc-name>:8765`) at home
too (keep Tailscale on in the phone), and it is one address everywhere, so the code is asked only once.
On iPhone, pair inside the home-screen icon itself; it does not share memory with Safari. `tailscale serve 8765` adds HTTPS so the app also opens instantly offline.
Do **not** port-forward 8765 on your router.

## Safety
- Only phones that typed the code can connect. New code and forget every phone: `Start Reach.bat --new-pin`.
- 8 wrong codes lock pairing for 5 minutes.
- Settings live in `%APPDATA%\ReachPC\config.json`.

## Try it without Windows
`python agent/agent.py --demo` draws a fake two-monitor desktop and controls nothing.
