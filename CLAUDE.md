# Working in this repo

Eight apps live here: **TakeReview** (`takereview/`, a Windows desktop app: Electron shell + Python engine, built and auto-updated by `.github/workflows/takereview.yml`; see its README), **Penny** (`want3.html`, finance), **Tempo** (`tempo/`, schedule and time) and **Connect** (`connect/`, adaptive conversations that help a mentor get to know a student: questions, challenges, profile, lesson planning) **Research** (`research/`, a creative research hub with optional integrations: Drive, Docs, Sheets, Apple share and Shortcuts, WebDAV, universal export/import, a layered settings engine) **Reach** (`remote/`, control a Windows PC from the phone: Python agent + phone web app + wake relay; see its README) **Hush** (`hush/`, a Premiere Pro / After Effects panel that turns Spotify down or pauses it while the Adobe app plays sound: CEP panel + Python agent using the Windows mixer and media controls; see its README) and **Shelf** (`shelf/`, a b-roll browser inside After Effects and Premiere: one CEP panel — it lists every clip in the folders you point it at and imports the ones you pick, plus an optional local Python sorter that groups them by what is in them; see its README).
The design language for both is in `.claude/skills/penny-design/SKILL.md`. Read it before touching any screen.

## The owner's standing rule: review every screen before you ship it

After **every** change to the interface, however small, render the changed screens with realistic data
(Playwright, phone size 390x844, English **and** Hebrew), look at the screenshots, and go through the
**UI review questions** in `.claude/skills/penny-design/SKILL.md` one by one. Fix what fails, re-render,
and only then commit. Do not guess how a screen looks; look at it.

Then scan the rest of the app for the same problem. A note from the owner about one screen is a rule
for every screen.

In your reply, say briefly which questions caught something and what you changed.

## Find code fast (read before searching)
- `docs/PROJECT_MAP.md`: how the pieces connect. `docs/CODE_INDEX.md`: every function with its line number per file.
- Look the symbol up in the index, then read only that part of the file. Don't scan the big single files end to end.
- After large edits run `python3 tools/code_index.py` to refresh the index.
