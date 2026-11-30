# Research. Save (Chrome extension)

One-click saving for the Meta Ads Library, with a quick notes card. Saved ads wait in an inbox in your browser and appear in Research (your active project) the next time the app is open.

**Install (Chrome, Edge, Brave):** open `chrome://extensions`, turn on Developer mode, choose Load unpacked and pick this folder. The Connections screen in Research also offers this folder as a ZIP.

**Draw on it:** the notes card is just a note box and icons (rate, tags, video moment, draw). Tap an icon and only its panel opens. Draw opens a full-screen picture with three buttons (cancel, draw, done). Draw reveals the tools (pen, highlighter, arrow, box; text is optional), a tool reveals its colours and size, and undo appears after your first mark. On any other page use **Capture and draw** (toolbar button, `Alt+Shift+S`, or right-click): it takes a screenshot of the visible page and opens the same editor. Everything lands in the app: the drawn picture first, the original after.

**Make it yours:** right-click the toolbar icon, Options: choose which tools and notes-card icons exist, your pen colours, default size and quick tags.

**Use:** on `facebook.com/ads/library`, every ad gets a green **＋ Research** button. One click saves the ad (Library ID, link, advertiser, ad copy and the ad's picture). A card opens: write a note, rate 1-5, tap quick tags, and for videos type the moment (0:12). Anywhere else: `Alt+S`, right-click, **Save to Research**, or the toolbar button (saves the page, the selected text and a screenshot).

**What it can access:** the Ads Library pages, Meta's image servers (to fetch the ad's picture), and the tab you save from. Nothing is sent anywhere. Research reads the inbox through `externally_connectable` from `*.github.io`, `*.pages.dev`, `*.workers.dev` and `localhost`; edit `manifest.json` if you host the app elsewhere. The extension ID is fixed by the `key` in the manifest (`jjpejkbjgegicnkfdjfmdmanoninfbkp`) and must match `EXT_ID` in `research/conn.js`.

**Limit:** Meta's page layout is not a public interface. The buttons find ads by the "Library ID" label (English, Hebrew and a few other languages). If Meta changes the page and the buttons disappear, `Alt+S` on an ad's own page (`?id=...`) still saves it.

**Safari (iPhone, iPad, Mac):** see `SAFARI.md`. It needs a Mac and Xcode to build; it has not been tested.

**Phone without the extension:** the Save ad bookmark in Research (Connections) opens a small notes card on the ad you are looking at, with a note, stars and tags, then opens the app with everything.
