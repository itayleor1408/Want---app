# Retheming the Claude Desktop (Electron) and Mobile Apps Beyond Official Settings (as of Dec 2026)

Target theme used as the running example: background #000000, accent #8b7cff, text #e6e6ea.
Research date: 2026-12-06. Nothing was installed or tested. 16 tool calls, so coverage is broad but not exhaustive. addons.mozilla.org could not be fetched from this session (network block), so the Firefox for Android facts rest on search snippets.

## Desktop: community tools that inject CSS into the Claude desktop app (DevTools, app.asar, launch flags, loaders). Does the app load claude.ai remotely? Windows-specific tools?

### Takeaway
Several small, unofficial GitHub projects can recolor the whole Claude Desktop window, including chat, sidebar and probably Settings, because the window renders the claude.ai web UI. They use one of four routes: (1) pasting a JS/CSS snippet into the app's own DevTools, which must be redone after every reload; (2) a Windows add-on (ClaudeStyle) that connects through the app's built-in "Main Process Debugger"; (3) a local HTTPS proxy that adds a `<style>` block to claude.ai pages; (4) theme files for unofficial Linux repackages. None patch `app.asar` in their current versions. All are tiny projects (single-digit stars where shown). The only official theming covers the Code tab (Claude Code mods, Nov 13, 2026), not chat or Settings.

### Cited Findings
**Official baseline**
- Nov 13, 2026 (GA): Anthropic added theming for the **Code tab** of the desktop app through Claude Code "mods". You can set colors, light or dark mode, and a backdrop, which can be animated. You ask Claude in a local Code-tab session to make the mod. Color changes need Claude Code 2.1.324 or later. The changelog mentions no theming for chat, Settings or the sidebar. — [Claude changelog: Theme Claude Code on desktop](https://claude.com/changelog/claude-code-desktop-themes)
- The awesome list stresses that these official mods are for Claude Code on desktop ([docs](https://code.claude.com/docs/en/plugins/mods/interface)), "not Claude Desktop chat". — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)
- Official feature requests: #85115 "Custom themes / appearance customization for the Desktop app" (open); #63020 "customize the background color of the Claude desktop app" (closed, "not planned"); #60862 custom dark-mode palette; #50519 no theme toggle on desktop; #53154 soften the pure-black macOS dark background. — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes), [claudeissues #85115](https://claudeissues.com/issue/85115-feature-request-custom-themes-appearance-customization-for-the-desktop-app-code), [claudeissues #63020](https://claudeissues.com/issue/63020-feature-allow-users-to-customize-the-background-color-of-the-claude-desktop-app)
- Also on GitHub: anthropics/claude-code issue #79305, "Desktop app: support custom themes / accent colors (parity with CLI custom theme system)". — [GitHub issue #79305](https://github.com/anthropics/claude-code/issues/79305)

**Does the desktop app load claude.ai remotely?**
- shadownrx/claude-desktop-themes says "Claude Desktop's interface is the claude.ai web page". Its proxy decrypts only claude.ai traffic and adds a `<style>` block to the HTML pages. — [shadownrx/claude-desktop-themes](https://github.com/shadownrx/claude-desktop-themes)
- The awesome list says the desktop app and claude.ai "render the same web UI" and that the proxy "rewrites the page claude.ai serves". — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)
- The same list notes that browser extensions and userstyles work on the website but "do[] not reach the standalone Electron desktop app". In other words, a Stylus theme in Chrome does not carry over into the desktop window, even though the content is the same. — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)

**Projects and methods**
1. **ClaudeStyle (0xDonza)**: Windows 10/11 only, MIT licence. It adds a theme panel with 8 one-click themes, an accent colour, glass panels, dark popups, wallpapers (image, GIF, MP4, WebM), 10 fonts, scrollbar and corner styling, and "Quick CSS" (or a `%LOCALAPPDATA%\ClaudeStyle\theme.css` file). Install steps: run `Install.bat`; in Claude, choose Help → Troubleshooting → Enable Developer Mode, then Developer → Enable Main Process Debugger. The README calls the debugger the "door" ClaudeStyle uses, and says it "doesn't change Claude's files". The debugger has to be re-enabled after Claude fully closes or the PC restarts. Claude updates "usually" don't break it, but layout changes can bring back a grey patch or misplace its button. Windows may show "protected your PC" during install. 5 stars, 0 forks, 30 commits; no release date shown. The README doesn't say whether Settings screens are styled. — [ClaudeStyle](https://github.com/0xDonza/ClaudeStyle)
2. **pcastro93/claude-desktop-themes**: CSS-variable overrides applied from DevTools. Steps: Help → Troubleshooting → Enable Developer Mode, then Developer → Show Dev Tools. In Sources → Snippets, paste `apply-theme.js` and press Ctrl/Cmd+Enter. Reapply later with Ctrl+Alt+I (Cmd+Option+I), then Ctrl+P and `!themename`. DevTools keeps the snippet, but "there's no startup hook", so the theme is lost on every window reload. Updates can rename CSS variables; you then re-dump the variables (`css-dump/vars.colors.css`) and rebuild. It includes a palette generator, so you can make your own palette. Undo with `document.getElementById('custom-theme').remove()`. — [pcastro93/claude-desktop-themes](https://github.com/pcastro93/claude-desktop-themes)
3. **rinn7e/claude-desktop-theme-tuner**: a web generator that outputs CSS/JS for you to paste, with light and dark themes. — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)
4. **mohannad789/claude-desktop-skin**: a layout skin for the Code tab (two-column sidebar, project colours and tags, wider chat). It is plain CSS/JS run in the app's developer console. Nothing is modified on disk, and a restart restores the original look. — [claude-desktop-skin](https://github.com/mohannad789/claude-desktop-skin) (via search summary)
5. **shadownrx/claude-desktop-themes** (macOS primary; Windows beta "not tested on real Windows"): a local proxy on 127.0.0.1:8737 runs as a launchd agent. A local CA, name-constrained to claude.ai, is trusted in the keychain. A "Claude con tema" launcher starts Claude with `--proxy-pac-url` so only claude.ai goes through the proxy. Presets: Full Black, Dracula, Nord, Solarized Dark, Tokyo Night, or custom JSON. v1.0 modified Claude.app (ad-hoc re-signing, removed entitlements); v2 leaves it untouched. Claude keeps auto-updating. The theme breaks if claude.ai changes its color variables or adds a `style-src` CSP directive. Opening Claude from the Dock runs it unthemed. Tested against Claude 5.1231.0. 4 commits. — [shadownrx/claude-desktop-themes](https://github.com/shadownrx/claude-desktop-themes)
6. **RemyMachado/claude-desktop-theme**: a Claude Code skill that maps, applies and *reapplies after updates* a palette for the desktop app. The search snippet described it that way, but the repo returned **HTTP 404** on fetch (Dec 6, 2026). It may be deleted, renamed or private. — [search listing](https://github.com/RemyMachado/claude-desktop-theme)
7. **Admiralkheir/my-themes**: "Backdrop themes for the Claude desktop app, picked with /my-theme". This looks like an official-mod-style (Code tab) theme pack. — [Admiralkheir/my-themes](https://github.com/Admiralkheir/my-themes)
8. **Linux only**: patrickjaja/claude-desktop-bin and claude-desktop-extra ship `themes/` that override CSS variables and support custom CSS rules for the unofficial Linux build. nautilor/claude-desktop is "a desktop client for claude that works in linux and supports custom theming", with a live-reloaded `~/.config/claude-desktop/custom.css`. — [claude-desktop-bin themes](https://github.com/patrickjaja/claude-desktop-bin/tree/master/themes), [claude-desktop-extra themes](https://github.com/patrickjaja/claude-desktop-extra/tree/master/themes), [nautilor/claude-desktop](https://github.com/nautilor/claude-desktop)
- **app.asar**: users have unpacked the app for inspection with `npx @electron/asar extract /Applications/Claude.app/Contents/Resources/app.asar <out>`, per a search summary of a bug report. I found no maintained project that patches `app.asar` for theming. The awesome list names no asar-patch or general mod-loader route for Claude. — [search summary citing claudeissues](https://claudeissues.com/issue/84963-desktop-app-ignores-prefers-contrast-macos-increase-contrast-dark-theme-body-tex), [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)
- The same approach is well established for other Electron apps: electron-inject (used for a Slack dark theme) and editing a bundled main.js to call `insertCSS`. — [electron-inject-dark-slack (PyPI)](https://pypi.org/project/electron-inject-dark-slack)

### Inferences
- **Easiest for a non-technical Windows user:** ClaudeStyle. Its Quick CSS could take `--bg/#000`-style overrides, but it requires turning on Developer Mode and re-enabling the debugger after every full restart. Next easiest: the pcastro93 DevTools snippet, which is moderately hard and lost on every reload. The proxy approach is the hardest and riskiest, and is effectively macOS-only.
- Because the window is the claude.ai web UI, CSS that overrides the app's CSS custom properties should recolor chat, sidebar, menus and Settings alike. Native OS elements (title bar on Windows, native menus, tray) won't change. This is inferred, not confirmed by any source.
- No project uses an `app.asar` patch, probably because the Electron app is code-signed (shadownrx v1 had to re-sign and strip entitlements on macOS) and the auto-updater would overwrite it. Methods that don't touch files survive updates, but CSS-variable renames still break them.
- "Enable Main Process Debugger" opens a Node inspector for the main process. Any local process able to connect could run code with Claude's privileges while it is on. This is my inference about the mechanism; ClaudeStyle doesn't document its exact transport.

### Gaps
- No release dates or activity data for most projects. ClaudeStyle shows no release date; shadownrx shows "© 2026" and 4 commits. Treat all as small, possibly short-lived hobby projects.
- No source confirms whether Settings modals and dropdown menus are fully covered by any given tool.
- No Reddit r/ClaudeAI threads were reviewed (tool budget).
- Whether a launch flag such as `--remote-debugging-port` works on the current Claude build was not verified.

## Alternative: claude.ai as an installed PWA / "app" window (Chrome/Edge "Install as app") with Stylus

### Takeaway
This is the lowest-risk way to get a desktop-like Claude window with full custom colours on claude.ai, but I found no authoritative source saying whether Stylus content scripts apply inside a Chrome/Edge installed-app window. It needs a 1-minute hands-on test. Existing claude.ai userstyles and themes for Chrome extensions are plentiful.

### Cited Findings
- claude.ai browser extensions are "Easiest to install, auto-updates, works on the website". Examples: tommfr38/claudy (Chrome+Firefox, 13 themes), leoui/Claudish (Chrome, "visual-only (no chat reading, no analytics)", 7 themes), gusaiani/claude-reskin (Chrome/Edge/Brave, Midnight, Solarized, Paper, Rosé Pine, plus custom CSS), clausqr/claude-themes (a theme per Claude project), jonjoe/claude-design-dark-mode (pure-CSS MV3). — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)
- Stylus userstyles for claude.ai: Shrestha-Dubey/Crystal-Glass-CSS-for-Claude-Stylus- (glassmorphism plus wallpaper). — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)
- A "Gloam — Dark Theme for Claude Design" extension exists on the Chrome Web Store. — [Chrome Web Store](https://chromewebstore.google.com/detail/gfobdfaogndbbaklhjpmblbpoonkojib)
- Chrome-installed apps open from shortcuts and are managed at chrome://apps. Chrome's documentation does not address extension content-script injection in standalone windows; its PWA/extension docs only cover message passing. — [Google Chrome Help](https://support.google.com/chrome/answer/9658361), [Chrome: Connect PWAs and IWAs with Extensions](https://developer.chrome.com/docs/iwa/connect-to-extensions)
- Stylus reliability reports are mixed: one Chrome Web Store review says it no longer works on Chrome/Windows 10, while a forum user reports it works in current Firefox, Chrome and Opera. — [Stylus on Chrome Web Store](https://chrome.google.com/webstore/detail/stylus/clngdbkpkpeebahjckkjfobafhncgmne?hl=en-GB), [Opera forums](https://forums.opera.com/post/260834)

### Inferences
- In practice (from general knowledge, not a cited source), Chromium extensions with host permissions for a site do inject into that site's installed-app window, so Stylus or a claude.ai theme extension should apply. The extension's toolbar button is just hidden; you reach it from the app window's "⋮" menu. **Verify before recommending.**
- Coverage: everything claude.ai renders (chat, sidebar, Settings pages, menus), because it is all DOM. You lose desktop-only features such as the Code tab, global hotkey, MCP/desktop extensions and computer use. This is inferred from the desktop app's extra features, not confirmed here.
- Difficulty: low (install Stylus, paste CSS, then ⋮ → Cast, save and share → Install page as app, or Edge → Apps → Install this site as an app). Risk: low, but extensions with access to claude.ai can read chats, so prefer Stylus or a "visual-only" extension.

### Gaps
- No primary source (Stylus wiki or issue) on PWA-window behaviour was found. Firefox has no native PWA install on desktop; third-party "PWAsForFirefox" exists, and its extension support was not verified.

## Third-party Claude desktop clients with custom themes (API billing)

### Takeaway
Open-source multi-provider clients such as Cherry Studio, which supports custom CSS and has a theme gallery, and LobeChat give full theming. They use an Anthropic API key, billed per token, not a Claude Pro or Max subscription, and they lack claude.ai features such as Projects, memory and connectors.

### Cited Findings
- Cherry Studio: Windows, macOS, Linux. It connects to "OpenAI, Anthropic, Gemini, and other cloud providers". You can "Customize your workspace with light and dark themes, layouts, and custom CSS". Community theme gallery at cherrycss.com; v1 themes need adapting for v2. AGPL-3.0. — [Cherry Studio README](https://raw.githubusercontent.com/kangfenmao/cherry-studio/main/README.md), [repo](https://github.com/cherryhq/cherry-studio)
- LobeChat supports Claude among its providers and has documented light/dark/system theme modes, but it is mainly a self-hosted web app. — [LobeChat theme docs](https://chat-docs.lobehub.com/en/usage/features/theme), [Elest.io overview](https://blog.elest.io/lobechat-free-open-source-llm-platform)
- Chatbox and Jan are described as desktop clients that can use Anthropic models; I did not verify theme options. — [AI Clients list](https://frameworks.readthedocs.io/en/latest/ai/aiClients.html)
- Anthropic's Consumer Terms allow automated access only "through an Anthropic API Key or where Anthropic explicitly permits it". Third-party clients must therefore use an API key, not a claude.ai login. — [Anthropic Consumer Terms](https://www.anthropic.com/legal/consumer-terms)

### Inferences
- For the black/violet theme, Cherry Studio's custom CSS box is the most direct fit. The catch is paying API costs on top of, or instead of, a subscription.
- Clients that wrap claude.ai with a subscription login (e.g. nautilor/claude-desktop on Linux) may fall under the automated-access clause if they script the site. Unverified how nautilor's client works.

### Gaps
- No verified per-client theming details for Chatbox, Msty, Jan or Open WebUI.

## Mobile: theming the official iOS/Android apps, and browser alternatives

### Takeaway
I found no tool, patch or module that themes the official Claude iOS or Android app. ReVanced/Morphe/LSPosed theme patches exist only for apps like YouTube and Reddit. Rooted Android overlays or iOS jailbreak tweaks would mean writing a custom mod: not feasible for a non-technical user, and fragile. The realistic mobile route is claude.ai in a browser that supports userstyles, saved to the home screen: Firefox for Android with Stylus, or iOS Safari with Userscripts or Stay.

### Cited Findings
- Android patching tools found have no Claude target. The ReVanced Extended "Theme" patch with custom HEX colors is for YouTube. Morphe patches YouTube, YouTube Music and Reddit, offering "App theme colors". Listed LSPosed modules are app-specific, with none for Claude. — [inotia00 revanced patch docs](https://github.com/inotia00/revanced-documentation/blob/main/docs/information-about-patches.md), [Morphe patches](https://awesome.ecosyste.ms/projects/github.com%2Fmorpheapp%2Fmorphe-patches), [awesome-android-root](https://github.com/awesome-android-root/awesome-android-root)
- Firefox for Android: Mozilla's Android add-ons directory lists "Stylus" among recommended extensions (undated snapshot). Older Mozilla posts (2020) said only a limited Recommended set was supported. — [AMO Android](https://addons.mozilla.org/EN-GB/android), [Mozilla Add-ons blog FAQ 2020](https://blog.mozilla.org/addons/2020/02/11/faq-for-extension-support-in-new-firefox-for-android/)
- iOS **Userscripts** (Justin Wasack, open source) is a Safari extension that injects custom CSS and JS, works on iOS, syncs via iCloud Drive. Latest listed version 1.8.4, Dec 27, 2025. — [App Store: Userscripts](https://apps.apple.com/app/userscripts/id1463298887)
- iOS **Stay for Safari**: userscripts free, Pro adds sync; "Optimized for iOS 26", needs iOS 15+. — [App Store: Stay](https://apps.apple.com/us/app/stay-userscripts-extension/id1591620171)
- iOS home-screen web apps have had CSS dark/light switching bugs that need an app restart to apply (iOS 17 report). — [Apple Developer Forums](https://developer.apple.com/forums/thread/739154)

### Inferences
- Android: Firefox + Stylus + a claude.ai userstyle, then "Add to Home screen", gives a themed Claude "app". Difficulty: low to moderate. You lose native features (voice mode, widgets, share sheet, notifications) of the official app.
- iOS: Safari + Userscripts with an `@match https://claude.ai/*` CSS file. Safari extensions are generally not active inside standalone home-screen web apps, so the theme likely applies only in Safari tabs, not the home-screen icon. **This is from general knowledge and unverified; flag for testing.** Orion browser (Kagi) claims support for Chrome and Firefox extensions on iOS, but this was not verified here.
- Other Chromium-on-Android browsers with extensions (Kiwi, Lemur, Edge Canary, Quetta) exist. My training knowledge says Kiwi was discontinued in early 2025; not verified this session.
- Root or jailbreak theming of native apps: realistically infeasible for this user. You would need a custom Xposed/LSPosed hook or a decompiled-APK resource patch (re-signing, which breaks Play updates and possibly Play Integrity checks), or an iOS jailbreak tweak on a jailbreakable iOS version. These would also fall under the ToS reverse-engineering clause.

### Gaps
- Could not fetch AMO (blocked network host `addons.mozilla.org`) to confirm Stylus's current Android version and date.
- No source on whether the Claude Android app uses Material You / dynamic color hooks that system theming could influence. Not found.
- No verification of Orion, Edge Android or Lemur extension support.

## Risks: ToS, account safety, security of patchers, update breakage

### Takeaway
Purely cosmetic, client-side CSS (Stylus on claude.ai, a DevTools snippet) is not clearly prohibited and is low risk. App-binary modification and decompilation touch the explicit reverse-engineering ban. Proxies and debugger-based injectors are real security exposures. Every unofficial method can break on any update.

### Cited Findings
- Anthropic Consumer Terms (effective Oct 8, 2025), §3, prohibit: "To decompile, reverse engineer, disassemble, or otherwise reduce our Services to human-readable form" (unless law prohibits the restriction); automated access "through a bot, script, or otherwise" except via API key or explicit permission; scraping; and "bypassing any of our systems or protective measures". No clause expressly bars "modifying" the client. §12: Anthropic "may suspend or terminate your access to the Services (including any Subscriptions) at any time without notice… if we believe that you have breached these Terms". — [Anthropic Consumer Terms](https://www.anthropic.com/legal/consumer-terms)
- The awesome list warns that injected CSS/JS is "none of it is sanctioned or guaranteed stable across Claude updates". It says the DevTools/proxy route is "the most fragile (breaks on UI updates)", and that "A local proxy or DevTools injector sees/can modify everything the app renders. Only install one if you trust the author and have read the code." — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)
- shadownrx's own risk notes: the claude.ai CA's private key stays on disk while installed, readable by your user account, so malware running as you could impersonate claude.ai, and the proxy decrypts claude.ai traffic. — [shadownrx/claude-desktop-themes](https://github.com/shadownrx/claude-desktop-themes)
- ClaudeStyle needs Developer Mode plus the Main Process Debugger, triggers a SmartScreen warning, and is unaffiliated with Anthropic. — [ClaudeStyle](https://github.com/0xDonza/ClaudeStyle)
- pcastro93 themes stop applying when updates rename CSS variables. — [pcastro93/claude-desktop-themes](https://github.com/pcastro93/claude-desktop-themes)
- Feature request #63020 for custom background colour was closed "not planned". This means official full-app theming is not imminent, though the Code-tab mods shipped. — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)

### Inferences
- **Risk ranking, low to high:**
  1. Stylus or a visual-only extension on claude.ai or its PWA: low; standard browser customization.
  2. Official Code-tab mods: none, but Code tab only.
  3. DevTools snippet: low ToS risk, cosmetic and local, but tedious.
  4. ClaudeStyle via main-process debugger: moderate security exposure.
  5. Local MITM proxy with a trusted CA: high security exposure.
  6. asar/APK patching, jailbreak or root tweaks: ToS reverse-engineering clause, signature and update breakage, highest risk.
- No reports of account bans for cosmetic CSS were found. Absence of evidence, not proof.

### Gaps
- No Anthropic statement on client-side cosmetic modification specifically.
- No incident reports of malicious "Claude theme" tools were found, though the attack surface (debugger, trusted CA) is clear.
