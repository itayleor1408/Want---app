# Research. Save (Chrome extension)

One-click saving for the Meta Ads Library, with a quick notes card. Saved ads wait in an inbox in your browser and appear in Research (your active project) the next time the app is open.

**Install (Chrome, Edge, Brave):** open `chrome://extensions`, turn on Developer mode, choose Load unpacked and pick this folder. The Connections screen in Research also offers this folder as a ZIP.

**Use:** on `facebook.com/ads/library`, every ad gets a green **＋ Research** button. One click saves the ad (Library ID, link, advertiser, ad copy and the ad's picture). A card opens: write a note, rate 1-5, tap quick tags, and for videos type the moment (0:12). Anywhere else: `Alt+S`, right-click, **Save to Research**, or the toolbar button (saves the page, the selected text and a screenshot).

**What it can access:** the Ads Library pages, Meta's image servers (to fetch the ad's picture), and the tab you save from. Nothing is sent anywhere. Research reads the inbox through `externally_connectable` from `*.github.io`, `*.pages.dev`, `*.workers.dev` and `localhost`; edit `manifest.json` if you host the app elsewhere. The extension ID is fixed by the `key` in the manifest (`jjpejkbjgegicnkfdjfmdmanoninfbkp`) and must match `EXT_ID` in `research/conn.js`.

**Limit:** Meta's page layout is not a public interface. The buttons find ads by the "Library ID" label (English, Hebrew and a few other languages). If Meta changes the page and the buttons disappear, `Alt+S` on an ad's own page (`?id=...`) still saves it.
