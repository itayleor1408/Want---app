# Official theming and appearance options across Claude products (as of 6 Dec 2026)

Scope note: the user wants one "Midnight" theme (background #000000, accent #8b7cff, text #e6e6ea) on everything: claude.ai web, the Claude desktop app (Windows/Mac, Chat + Cowork + Code tabs, sidebar, Settings, menus, permission prompts), the iOS/Android apps, and Claude Code (terminal, desktop Code tab, mobile).

Source labels: **[OFFICIAL]** = Anthropic help center, docs, changelog, or the plugin-authoring skill that ships inside Claude Code. **[USER CLAIM]** = GitHub issue text or third-party writing. Dates are given where the source shows them.

Local official source: the `plugin-authoring` skill bundled with Claude Code v2.1.337 (built-in mod `cc-plugin-plugin-authoring`). On this machine it is at `/tmp/claude-0/bundled-skills/2.1.337/960969131b38ca6dd3a3195007d86d47/plugin-authoring/`. The files used are `look.md` and `types/claude-code.d.ts`. It is cited below as [plugin-authoring look.md] and [claude-code.d.ts]. The public mods overview lists this mod as built in ([Mods overview](https://code.claude.com/docs/en/plugins/mods/overview.md)).

---

## 1. What appearance settings exist in claude.ai, the desktop app, and the mobile apps? Per device or synced?

### Takeaway
On claude.ai, the desktop app's chat surfaces, and the mobile apps, the only official color control is the mode: System, Light, or Dark. Font choices exist. No accent color, custom color, or theme preset is documented anywhere. The help article does not say whether these settings sync to the account or stay on the device.

### Cited Findings
- **[OFFICIAL]** The help article "Customizing your appearance settings" covers web: click your initials or name in the lower left, then **Settings > Appearance** ("Settings > General" in the older layout). Next to "Theme," choose **System, Light, or Dark**. — [support.claude.com 8887527](https://support.claude.com/en/articles/8887527-customizing-your-appearance-settings)
- **[OFFICIAL]** The same article lists the current font options:
  - Interface font: **Default, Anthropic Sans, System, OpenDyslexic, Atkinson Hyperlegible Next**.
  - Response font: **Match interface** or **Anthropic Serif**.
  - On iOS: side menu > gear (or your initials or photo) > "Response font" > Anthropic Sans or Anthropic Serif.
  - The page shows only "Updated this week," with no date. — [support.claude.com 8887527](https://support.claude.com/en/articles/8887527-customizing-your-appearance-settings)
- **[OFFICIAL]** The article has no accent, color, or custom theme option. It gives no Android or desktop-specific steps and says nothing about syncing across devices. It also notes that the sidebar can't be hidden completely, only opened and closed. — [support.claude.com 8887527](https://support.claude.com/en/articles/8887527-customizing-your-appearance-settings)
- **[OFFICIAL, separate product]** The developer Console has its own Appearance setting at platform.claude.com/settings/general with System, Light, or Dark. — [support.claude.com 13346458](https://support.claude.com/en/articles/13346458-customizing-your-console-appearance-settings) (from the search snippet; the page was not fetched)
- **[OFFICIAL]** The iOS design refresh changelog (Nov 20, 2026) describes a new look: a blue question bubble, a sans-serif reply font, a new message box, and an icon tab bar. It rolls out gradually, needs iOS 26 or later, and has "nothing to turn on." It mentions no theme, color, or accent setting. — [claude.com/changelog/claude-for-ios-design-refresh](https://claude.com/changelog/claude-for-ios-design-refresh)
- **[USER CLAIM, May 2026, older]** A user described claude.ai as offering light/dark/system mode, three fonts (Default, Match System, Dyslexic Friendly), no accent customization, no presets, and no use of the OS accent color. The bot closed the issue as `invalid` ("doesn't appear to be about Claude Code"), with no staff reply. The font list it quotes is out of date next to the current help article. — [GitHub #55635](https://github.com/anthropics/claude-code/issues/55635)
- **[USER CLAIM, Jul 2026]** A user said the desktop app offers only light/dark "plus high-contrast." — [GitHub #79305](https://github.com/anthropics/claude-code/issues/79305)
- **[OFFICIAL, indirect]** The mods docs refer to "higher contrast turned on in the app or the operating system" and to accessibility fonts such as OpenDyslexic. This confirms the desktop app has a higher-contrast setting. — [Draw in the interface: Fix a missing message style](https://code.claude.com/docs/en/plugins/mods/interface.md)
- **[USER CLAIM]** A user said the desktop app's "Settings > Appearance > Chat font option only affects the Chat and Cowork tabs, and is completely ignored by the Code tab." This suggests the desktop tabs are styled separately. — claudeissues.com mirror of issue #48237 ("Add font size adjustment for Code tab in Claude Desktop"), seen only as a search snippet; the host was unreachable, so it was not verified.

### Inferences
- Officially, none of these surfaces can show the "Midnight" palette. The closest built-in option is **Dark** mode, which uses Anthropic's own dark palette. That palette was redesigned to near-black/white in 2026, per user complaints in #48706 and #51093, seen as titles only.
- Settings that live under the account's Settings page may follow the account, but no official source says so. Treat sync as unknown.

### Gaps
- No official statement on whether Theme and font settings sync across devices.
- No official Android appearance documentation was found.
- No official desktop-app appearance page for the Chat/Cowork side was found.

---

## 2. Has Anthropic shipped any custom theme or color feature for the main Claude app (not just Claude Code)?

### Takeaway
No. Through Dec 6, 2026, the only official custom coloring is for **Claude Code**. On desktop that means mods that color the **Code tab**; in the terminal it means `/theme`. Every changelog and doc on this is scoped to the Code tab. Requests for whole-app theming (sidebar, chat background, accent, Chat tab) are still open, with no Anthropic roadmap reply found.

### Cited Findings
- **[OFFICIAL]** Changelog, "Theme Claude Code on desktop," Nov 13, 2026, generally available for Individual, Team, and Enterprise: "You can now theme Claude Code in the Claude desktop app with mods, setting the Code tab's colors and a backdrop behind your conversation." Changing colors requires Claude Code 2.1.324 or later. It does not mention the Chat tab, web, or mobile colors. — [claude.com/changelog/claude-code-desktop-themes](https://claude.com/changelog/claude-code-desktop-themes)
- **[OFFICIAL]** Docs: "To change the colors of the Desktop app's **Code tab** with a mod… Claude Code in the terminal keeps its own colors." — [Draw in the interface: Change the colors of the Desktop app](https://code.claude.com/docs/en/plugins/mods/interface.md)
- **[OFFICIAL]** Mods run in "the Claude Code CLI, the Code tab of the Claude Desktop app, and the VS Code extension." They do not run in the Chat or Cowork tabs or on claude.ai chat. — [Mods overview](https://code.claude.com/docs/en/plugins/mods/overview.md)
- **[USER CLAIM / issue tracker]** GitHub #79305, "Desktop app: support custom themes / accent colors (parity with CLI custom theme system)":
  - Opened Jul 20, 2026, and **still open**.
  - Labels: `area:desktop`, `area:ui`, `enhancement`, `platform:macos`, `platform:windows`.
  - It asks to re-color "the app chrome (sidebar, chat background, accent)" or to add an accent picker.
  - No Anthropic staff comment is visible. A commenter wrote "no team reply yet."
  - The only team action was @bcherny closing #85115 as a duplicate of it on Aug 15, 2026.
  - A Nov 25, 2026 comment says "With mods, `$.theme.set` can now color the desktop app" and proposes that plugin theme files carry a desktop palette. — [GitHub #79305](https://github.com/anthropics/claude-code/issues/79305)
- **[USER CLAIM]** GitHub #85115 (Aug 8, 2026, closed as a duplicate of #79305, later locked):
  - It says both the Chat side and the Code tab use "fixed native styling," `/theme` is unavailable in desktop sessions, and Settings has only light/dark.
  - It says the app bundle has asar integrity and `onlyLoadAppFromAsar` fuses, so it can't be modified unofficially.
  - This predates the Nov 13 mod-colors release. — [GitHub #85115](https://github.com/anthropics/claude-code/issues/85115)
- **[USER CLAIM]** Users in #79305 published unofficial reskins:
  - `claude-desktop-themes` repos (one reportedly changes the chat background), `reskin-for-claude` with 16 skins using the Developer menu, and a DevTools-console snippet that needs `allowDevTools: true`.
  - One user reports CSS mods don't work on Windows, because MSIX packaging leaves no reachable `app.asar`.
  - None of these is official. — [GitHub #79305](https://github.com/anthropics/claude-code/issues/79305)
- **[USER CLAIM]** #80554, as relayed in #79305: `/color` is accepted in Desktop ("Session color set to …") but nothing visibly changes. #52157 (per-session color) was closed as a duplicate of #79305. — [GitHub #79305](https://github.com/anthropics/claude-code/issues/79305)
- **[THIRD-PARTY]** The community extension "claude-theme" themes claude.ai in the browser and says claude.ai is "a third-party app we don't control." Firefox has a "Claude Themes" add-on. Both are unofficial. — [claude-theme](https://jakubkrzysztofsikora.github.io/claude-theme/); [Claude Themes (Firefox add-on)](https://addons.mozilla.org/firefox/addon/claude-themes/)
- **[THIRD-PARTY]** A search summary of a third-party guide said a theme shown on desktop did not appear on claude.ai's web interface. — seen only in a search snippet (wmedia.es / claudefolio guides); not verified

### Inferences
- An official path to a black/violet look exists only inside **Claude Code sessions**. The Chat tab, the Cowork tab, claude.ai chat, and the mobile chat UI have no official recoloring.
- "Applied to absolutely everything" cannot be done with official tools today.

### Gaps
- No Anthropic blog post, roadmap statement, or staff reply about app-wide or Chat-tab theming was found. The blog post linked from the changelog, [claude.com/resources/articles/claude-code-mods](https://claude.com/resources/articles/claude-code-mods), was not fetched.
- Whether Anthropic uses the mod `colors` for the desktop sidebar or session list is not stated. The docs say "Code tab" throughout.

---

## 3. Claude Code: built-in `/theme`, plugin themes, and mods that call `$.theme.set`. What does each cover, and does a saved one apply across sessions?

### Takeaway
Claude Code has two separate theming systems:
1. **Terminal `/theme`**: built-in presets plus JSON custom themes in `~/.claude/themes/`, which plugins can also contribute. These color only the terminal UI.
2. **Mods calling `$.theme.set`**: these color only how a *session* draws in the **desktop app (Code tab) and, partly, the mobile app**. They cover colors, backdrop, message style, and sound.

Neither system recolors permission prompts. A mod theme is per session and display only. It re-applies in each new session only because the mod sets it again at `session.start`, on each machine where the mod is installed. Nothing in the docs ties it to the account.

### 3a. Terminal `/theme` (CLI)

#### Cited Findings
- **[OFFICIAL]** Use `/theme` or the theme picker in `/config`. The auto option follows the terminal's light/dark background. "Claude Code does not control the terminal's own color scheme." — [Configure your terminal: Match the color theme](https://code.claude.com/docs/en/terminal-config.md)
- **[OFFICIAL]** The built-in presets usable as `base` are `dark`, `light`, `dark-daltonized`, `light-daltonized`, `dark-ansi`, and `light-ansi`, plus auto. — [terminal-config: Create a custom theme](https://code.claude.com/docs/en/terminal-config.md)
- **[OFFICIAL]** Custom theme files:
  - Each custom theme is `~/.claude/themes/<slug>.json` with optional `name`, `base`, and `overrides`. Selecting one stores `custom:<slug>`.
  - Accepted colors: `#rrggbb`, `#rgb`, `rgb()`, `ansi256(n)`, and `ansi:<name>`. Unknown tokens are ignored.
  - Files hot-reload. "New custom theme…" in `/theme` creates one interactively, and Ctrl+E edits one. — [terminal-config](https://code.claude.com/docs/en/terminal-config.md)
- **[OFFICIAL]** Token groups (the full list is on the page):
  - Text and accent: `claude` (primary accent: spinner and assistant label), `text`, `inverseText`, `inactive`, `subtle`, `suggestion`, `permission` (permission prompt borders), `remember`.
  - Status: `success`, `error`, `warning`, `merged`.
  - Input box and mode indicators: `promptBorder`, `planMode`, `autoAccept`, `bashBorder`, `ide`, `fastMode`, `effortUltra`.
  - Diffs: `diffAdded`/`diffRemoved` and variants.
  - Fullscreen: `userMessageBackground`, `selectionBg`, `composerSidebarBackground`.
  - Usage meter: `rate_limit_fill`/`rate_limit_empty`.
  - Labels: `briefLabelYou`/`briefLabelClaude`.
  - Shimmer pairs, `<color>_FOR_SUBAGENTS_ONLY`, and `rainbow_*`.
  - The docs' own example theme is even named **"Midnight"**: `claude: #a78bfa`, `userMessageBackground: #1e1b4b`, and others. — [terminal-config token reference](https://code.claude.com/docs/en/terminal-config.md)
- **[OFFICIAL]** There is no general "terminal background" token. The terminal emulator sets the background. In the terminal, the `permission` token does recolor permission prompt borders. — [terminal-config](https://code.claude.com/docs/en/terminal-config.md)
- **[OFFICIAL]** Plugins can ship `themes/<slug>.json`, which appear in `/theme` marked with the plugin's name (manifest key `experimental.themes`). Plugin themes are read-only, and an edit saves a copy in the user's themes folder. — [Plugin components: Themes and output styles](https://code.claude.com/docs/en/plugins/components.md)
- **[USER CLAIM]** Users say the desktop Code tab does not honor `~/.claude/themes` or `/theme`. — [GitHub #85115](https://github.com/anthropics/claude-code/issues/85115), [#79305](https://github.com/anthropics/claude-code/issues/79305)

### 3b. Mods: `$.theme.set` ("a look")

#### Cited Findings
- **[OFFICIAL]** "A look changes how a session draws in the desktop and mobile apps. It's data: a mod sends it once with `$.theme.set`, and the app draws it from then on." — [plugin-authoring look.md]
- **[OFFICIAL]** "The terminal and editors draw no look… Permission prompts always keep the app's own look. On the terminal, color goes in what a `ui.render` hook draws, such as a `StatusLine`." — [plugin-authoring look.md]
- **[OFFICIAL]** The call is `$.theme.set({ colors, backdrop, overrideColorScheme, sound, style })`. It sets the *whole* theme, and "a later set replaces it." "One theme stands at a time, the latest set, whichever plugin set it; there is no stack." `$.theme.clear()` clears any mod's theme. — [claude-code.d.ts ~L3550–3594]; [interface.md: "One theme for each session"](https://code.claude.com/docs/en/plugins/mods/interface.md)
- **[OFFICIAL]** "Display only: `--resume` brings none back and a plugin that unloads takes its own with it, so set it at `session.start`." — [claude-code.d.ts ~L3577]; interface.md: "Neither a reload of this mod nor --resume keeps the backdrop, so set it here." — [interface.md](https://code.claude.com/docs/en/plugins/mods/interface.md)
- **[OFFICIAL] `colors`**: "a theme for a surface to paint itself with, where it reads one." Details:
  - About 100 design-system tokens per mode, built with `makeColors()` from anchors and roles, all six-digit hex.
  - Anchors: `surface-0` (the page; required), `surface-1` (cards), `surface-2` (panels), `surface-3` (**menus**), `text-primary` (required), `text-secondary`, `text-muted`.
  - Roles: `accent`, `danger`, `success`, `warning`, `pro`. Optional `git` colors, `codeTheme`, and `contrast: 'more'`.
  - "Desktop won't paint this theme" problems make Desktop ignore the **whole** theme. A surface refuses a whole palette whose text contrast is too low, while `isDrawn` stays true. — [plugin-authoring look.md]; [claude-code.d.ts ~L19845–19897]
- **[OFFICIAL] Design guidance**: "Leave pure black and white to looks that are about them," and keep `text-primary` at 7:1 or better on each surface. For "Midnight" (#e6e6ea on #000000), text contrast is well above that. A role's lightness is set by the design system, which "keeps its hue and sets the lightness," so #8b7cff would be kept as a hue, not used exactly. — [plugin-authoring look.md]
- **[OFFICIAL] Where colors apply**:
  - "Change the colors of the Desktop app's Code tab." Requires Claude Code v2.1.324 or later in the Code tab. "Claude Code in the terminal keeps its own colors."
  - To remove colors that stay, open **Settings** from the Code tab, search "code appearance," and select **Remove colors**. This suggests the app keeps the mod colors as a Code appearance setting.
  - With a third-party provider on Claude Desktop v5.11492.5 or earlier, the Code tab keeps its own colors. — [interface.md: Change / Fix / Remove mod colors](https://code.claude.com/docs/en/plugins/mods/interface.md)
- **[OFFICIAL] `backdrop`**:
  - Drawn "behind the conversation by the desktop and mobile apps alone": full window on desktop under its frosted panels, full screen on mobile under one veil.
  - It can be a scene drawn by a `ui.render` hook on `Backdrop` (SVG, optionally a `Shader`), or a still ground (`{color}`, `{gradient}`, `{vector}`). `{ image }` is refused. "The terminal draws no backdrop."
  - `$.theme.set` requires v2.1.319 or later. `Shader` requires v2.1.326 or later in the Code tab. — [claude-code.d.ts ~L3558–3563, ~L16222]; [interface.md: Put a backdrop behind the conversation](https://code.claude.com/docs/en/plugins/mods/interface.md); [Mods reference: render sites](https://code.claude.com/docs/en/plugins/mods/reference.md)
- **[OFFICIAL] `overrideColorScheme`**: `'light'` or `'dark'`. It forces the session's mode. If a palette gives only one mode, a surface acts as if `overrideColorScheme` named that mode. — [claude-code.d.ts ~L19870–19880]; [plugin-authoring look.md]
- **[OFFICIAL] `style`**:
  - Restyles the conversation's rows in the desktop app: `Text`, `Heading`, `UserMessage`, `AssistantMessage`, `ToolUse`.
  - Settings include fonts (generic families only), sizes 11 to 28, bubbles, radius, borders, shadows, vector fills, and rotate.
  - Requires v2.1.329 or later. "The terminal, the VS Code extension, and the mobile app show messages without the style."
  - "Permission prompts, questions, code blocks and the message box keep the app's look." A new style waits while a prompt shows.
  - Accessibility settings win: higher contrast draws plain rows, and an accessibility font wins over the style.
  - A rule under 3:1 contrast falls back to app colors. — [plugin-authoring look.md]; [interface.md: Style messages](https://code.claude.com/docs/en/plugins/mods/interface.md)
- **[OFFICIAL] `sound`**: ambience and cues (`send`, `tool`, `compact`, `done`, `ask`, `error`, `click`). Only the desktop app plays them, after the person presses the speaker in the session's title bar. Requires v2.1.329 or later. "The terminal, the VS Code extension, and the mobile app play no theme sound." — [plugin-authoring look.md]; [interface.md: Add sound](https://code.claude.com/docs/en/plugins/mods/interface.md)
- **[OFFICIAL] Permission dialog**: "The permission dialog's input and answers are drawn by the engine alone, since its answer authorises an action; a plugin draws above them at `Ask`." — [claude-code.d.ts ~L14466]
- **[OFFICIAL] `isDrawn`**: it is true when "a Desktop or mobile app connected to the session says it draws backdrops." Otherwise it is false, with a `reason`. — [interface.md](https://code.claude.com/docs/en/plugins/mods/interface.md)
- **[OFFICIAL] Guarding the terminal theme**: a mod can block `/config` theme changes with `on("config.set", { key: "theme" }, () => ({ deny: "the theme stays" }))`. — [claude-code.d.ts ~L6375]

#### Where mods run, persistence, and scope
- **[OFFICIAL] Where mods run** (from the overview's table):

  | Where | Mod hooks and drawing |
  | :- | :- |
  | Terminal `claude` | Hooks run and drawing appears |
  | Desktop Code tab, local session | Hooks run and drawing appears |
  | Desktop WSL session | No (plugins unavailable) |
  | Desktop SSH session, mod installed only locally | No |
  | VS Code extension | Hooks run |
  | `claude -p` and the Agent SDK | Hooks run, nothing drawn |
  | Remote Control from claude.ai or the mobile app | Hooks run on your machine; drawing shows "in the terminal on your machine" |
  | Cloud session | Hooks run "for a plugin that reaches the cloud session"; drawing "not in every session" |

  — [Mods overview: Where mods run](https://code.claude.com/docs/en/plugins/mods/overview.md)
- **[OFFICIAL] Install scope is per machine**:
  - User scope: "every project on this machine" (`enabledPlugins` in `~/.claude/settings.json`).
  - Project scope: committed `.claude/settings.json`, and each collaborator still installs.
  - Local scope: also available.
  - "Plugins you install on your computer at user or local scope aren't available in cloud sessions." For cloud sessions, add the plugin to the claude.ai account at claude.ai/customize/plugins. — [Install plugins](https://code.claude.com/docs/en/plugins/install.md)
- **[OFFICIAL]** A mod under `~/.claude/skills/<name>/` "loads when you start a session." A mod that Claude writes lives in `~/.claude/dev-mods/<session-id>/`, "loads only in the session that made it," and is deleted after `cleanupPeriodDays` unless copied out. — [interface.md](https://code.claude.com/docs/en/plugins/mods/interface.md); [Create a mod](https://code.claude.com/docs/en/plugins/mods/create.md)
- **[OFFICIAL] Mods on by default, with version floors**: terminal v2.1.287 or later; Desktop's bundled Claude Code v2.1.286 or later. Ways to turn them off:
  - `disableAllHooks`
  - `--safe-mode`
  - The org's `allowManagedModsOnly` — [Mods overview](https://code.claude.com/docs/en/plugins/mods/overview.md)
- **[OFFICIAL] Sample mods**: Anthropic shares samples in `anthropics/claude-code-playground/claude-code/mods`: token-weather, blast-radius, replay-theater. No theme sample is listed there. — [Mods overview](https://code.claude.com/docs/en/plugins/mods/overview.md)
- **[THIRD-PARTY, unverified]** Guides mention an official `theme-examples` plugin in the `claude-plugins-official` marketplace with a `/custom-theme` command for picking scenes. The marketplace page and GitHub repo could not be fetched from this session. — search result listing "claudemarketplaces.com/plugins/anthropics-claude-plugins-official/theme-examples"; third-party guide snippet
- **[THIRD-PARTY]** Sources disagreed on the minimum version (2.1.319 vs 2.1.324). The official docs settle it: 2.1.319 for `$.theme.set` and backdrop, 2.1.324 for Code-tab colors, 2.1.326 for Shader, 2.1.329 for style and sound. — [interface.md](https://code.claude.com/docs/en/plugins/mods/interface.md)

### Inferences
- A "Midnight" mod built with `makeColors` could make it one of these ways:
  - give only a dark half (`only: 'dark'`) with `surface-0: #000000`, `text-primary: #e6e6ea`, and `accent: #8b7cff`, or
  - add `backdrop: { color: '#000000' }` and `overrideColorScheme: 'dark'`.
- That mod would recolor the **desktop Code tab**, and its backdrop would also show on the **mobile app's** view of the session. It would apply to every new session on each machine where it is installed at user scope (or in `~/.claude/skills/`). It would not apply on other devices, and not in cloud sessions unless added at claude.ai/customize/plugins.
- It would **not** recolor:
  - permission prompts, AskUserQuestion dialogs, code blocks, or the prompt box (these keep the app's look)
  - the terminal (use a matching `~/.claude/themes/midnight.json` plus a black terminal background)
  - the Chat or Cowork tabs, claude.ai chat, or mobile chat
  - Settings, which is not mentioned in any official source as themed
- The `surface-3` (menus) anchor suggests Code-tab menus take the palette. Whether the desktop **sidebar or session list** takes it is not stated; the docs say only "Code tab." Treat that as unconfirmed.
- The exact violet may shift, because the design system sets each role's lightness.

### Gaps
- No official statement on whether mod colors reach the desktop sidebar, session list, title bar, or Settings window, beyond "Code tab."
- How much of `colors` (as opposed to `backdrop`) the mobile app paints is not documented. The docs say only that the mobile app shows the backdrop and does not show `style` or `sound`.
- The `theme-examples` plugin and `/custom-theme` could not be verified first-hand.
- No account-level sync exists for local mods, beyond the claude.ai plugins page for cloud sessions.

---

## 4. Official statements on why app-wide theming is or isn't supported

### Takeaway
No official statement explaining the absence of app-wide or Chat theming was found. The only official reasoning concerns why some UI is *protected* from themes: permission prompts and the permission dialog are drawn by the engine alone because their answer authorizes an action. Accessibility and contrast rules also override themes.

### Cited Findings
- **[OFFICIAL]** "The permission dialog's input and answers are drawn by the engine alone, since its answer authorises an action." — [claude-code.d.ts ~L14466]
- **[OFFICIAL]** "Permission prompts always keep the app's own look." — [plugin-authoring look.md]
- **[OFFICIAL]** "Permission prompts, questions, code blocks and the message box keep the app's look… The person's accessibility settings win." — [plugin-authoring look.md]; [interface.md](https://code.claude.com/docs/en/plugins/mods/interface.md)
- **[OFFICIAL]** A palette with too little text contrast is refused whole: "Desktop won't paint this theme." A style rule under 3:1 contrast draws in app colors. — [plugin-authoring look.md]
- **[OFFICIAL]** Mods are unsandboxed code that runs with the user's permissions. This is a reason for caution when installing third-party theme mods. — [Mods overview: Decide whether to trust a mod](https://code.claude.com/docs/en/plugins/mods/overview.md)
- **[ISSUE TRACKER]** The canonical request #79305 is open with no visible staff reply as of its latest comment (Nov 25, 2026). The claude.ai theming request #55635 was auto-closed as unrelated to Claude Code. — [#79305](https://github.com/anthropics/claude-code/issues/79305); [#55635](https://github.com/anthropics/claude-code/issues/55635)

### Inferences
- The protected areas are a deliberate design choice, made for security and for accessibility and contrast. So even a future app-wide theme would likely leave permission prompts unthemed.

### Gaps
- No Anthropic blog, X post, or staff comment on plans for Chat, sidebar, or claude.ai theming was found. Two hosts were unreachable from this session, so their pages were not fetched: claudeissues.com (third-party mirror of the issues) and claudemarketplaces.com (the `theme-examples` listing). The `anthropics/claude-plugins-official` GitHub repo was not reachable through the API either. Reddit was not searched.
