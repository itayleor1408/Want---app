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
