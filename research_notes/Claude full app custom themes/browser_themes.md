# Community browser themes for claude.ai (userstyles and extensions), as of December 2026

Research method note: chromewebstore.google.com, addons.mozilla.org, userstyles.world and the GitHub API/HTML pages were NOT reachable from this research session (network allowlist). Store figures (users, ratings, dates) below therefore come from search-engine snippets of those pages, not from the pages themselves, and should be re-checked. Extension permissions were read directly from each project's `manifest.json` on raw.githubusercontent.com, and userstyle code was read directly from the raw files. Nothing was installed.

## Which userstyles (Stylus / userstyles.world / UserStyles.org / GitHub) exist for claude.ai, and are they maintained and working?

### Takeaway
The best-maintained option is Catppuccin's official Claude userstyle (`@version 2026.11.01`, MIT), which recolors the whole site by overriding claude.ai's own CSS color variables, including the newer "Claude Design System" (`.cds-root`) tokens, the sidebar frame and code blocks. Dracula (`v1.9.0`) uses the same variable-remapping approach. Most other userstyles are one-off GitHub projects or old userstyles.world entries. I found no maintained userstyle that sets true black (#000000) specifically. The only "black" options found are extensions.

### Cited Findings
**Catppuccin for Claude (official catppuccin/userstyles collection)**
- Lives at `styles/claude` in catppuccin/userstyles. Files: `README.md` and `catppuccin.user.less`. Maintainer listed as ruiiiijiiiiang. Install is a Stylus "install" badge pointing at the raw `.user.less` file. — [GitHub catppuccin/userstyles/styles/claude](https://github.com/catppuccin/userstyles/tree/main/styles/claude)
- Header: `@name Claude Catppuccin`, `@version 2026.11.01`, `@license MIT`, `@preprocessor less`, with an `@updateURL` so Stylus auto-updates. Its user options are a Light Flavor and a Dark Flavor (Latte/Frappé/Macchiato/Mocha) and an accent picked from 15 named Catppuccin colors (Rosewater … Lavender, Gray). Default accent is Mauve. There is no free-form hex input. — [raw catppuccin.user.less](https://raw.githubusercontent.com/catppuccin/userstyles/main/styles/claude/catppuccin.user.less)
- Mechanism: `@-moz-document domain("claude.ai")`, keyed on `:root[data-color-version="v2"]` with `[data-mode="dark"]` / `[data-mode="light"]`. It overrides claude.ai's own variables: `--bg-000…500`, `--accent-brand`, `--accent-main-*`, `--accent-pro-*`, `--brand-*`, `--border-*`, `--danger-*`, and so on (256 custom-property declarations in a 513-line file). — [raw catppuccin.user.less](https://raw.githubusercontent.com/catppuccin/userstyles/main/styles/claude/catppuccin.user.less)
- Coverage per the code's own comments:
  - "Claude Design System (dropdowns, tooltips, dialogs, popovers, banners)", via `.cds-root`
  - "Epitaxy (Claude Code: file viewer, diff viewer, buttons, HUD)", via `.epitaxy-root`
  - "dframe (sidebar + page frame)", via `.dframe-root`, `.dframe-sidebar` and the Home/Code segmented control
  - the sidebar `nav`
  - code blocks (`.code-block__code`), with syntax-token colors remapped by matching the inline `style="color: rgb(...)"` values of the highlighter. — [raw catppuccin.user.less](https://raw.githubusercontent.com/catppuccin/userstyles/main/styles/claude/catppuccin.user.less)
- Catppuccin's contributing docs warn that sites with auto-generated classes produce userstyles that "break quickly". — [userstyles.catppuccin.com (search snippet)](https://userstyles.catppuccin.com/contributing/)
- Repo-wide issue tracker filtered by label `claude` is the support channel. The repo had about 87 open issues overall at fetch time, and I could not see how many are Claude-specific. — [GitHub catppuccin/userstyles](https://github.com/catppuccin/userstyles/tree/main/styles/claude)

**Dracula for claude.ai (rdjxyz/dracula-userstyles)**
- Covers "claude.ai in dark mode: chat, Claude Code, and the artifact viewer. Remaps the site's own colour ramps, so every surface, accent and status colour follows the palette, with a purple-to-navy page gradient." Offered as a Stylus `.user.css` and also as a Tampermonkey `.user.js`. Stylus auto-updates when `@version` rises. — [GitHub rdjxyz/dracula-userstyles README](https://github.com/rdjxyz/dracula-userstyles)
- Header: `@name Claude Dracula`, `@version 1.9.0`, MIT. It is "Generated from claude.ai's palette ladder; only applies in dark mode". It targets `:is(html, .cds-root)[data-mode="dark"]` and nested `.cds-root`. — [raw claude-dracula.user.css](https://raw.githubusercontent.com/rdjxyz/dracula-userstyles/main/claude-dracula.user.css)
- The same repo also has a "Claude in Chrome glow" style that recolors the agent-control border, cursor and stop pill. — [GitHub rdjxyz/dracula-userstyles](https://github.com/rdjxyz/dracula-userstyles)

**Other userstyles**
- **ClaudeChat-Gruvbox-Dark** (Css-Stylus-Styles):
  - Gruvbox palette, custom fonts, sidebar and code-block highlighting.
  - UserCSS toggles: `noLogo`, `noSideHeader`, `newfont`, `headfont`, `LoadWebFont`.
  - Its userstyles.world listing still says "coming soon", so you install it by copying the CSS by hand.
  - Hard-coded values such as `--bg-def-dark: #171718` (sidebar).
  - [GitHub README](https://github.com/Css-Stylus-Styles/ClaudeChat-Gruvbox-Dark)
- **Crystal-Glass-CSS-for-Claude-Stylus-** (Shrestha-Dubey):
  - Frosted glass with a custom wallpaper, blurred sidebar/header/input bar, transparent user bubbles and styled code blocks.
  - Says it works in Chromium browsers and Firefox.
  - Advises disabling other Claude styles if text becomes unreadable.
  - [GitHub README](https://github.com/Shrestha-Dubey/Crystal-Glass-CSS-for-Claude-Stylus-)
- **stylus-claude-v1** gist (maksim-volkmann): purple accent, IBM Plex Sans, code-block and scrollbar styling, "version 2.0.0". — [gist](https://gist.github.com/maksim-volkmann/d798f161fb6613fa04895c3e7bd855dc) (search snippet only)
- **"Claude responsive + customizations"** on userstyles.world: a layout/wide-screen tweak, last updated about 913 days ago. Treat it as STALE. — [userstyles.world/style/16656](https://userstyles.world/style/16656/claude-responsive-customizations) (search snippet)
- **"Claude AI better Dark Mode"** on userstyles.world: its own description says "Please switch to lightmode for this to work!" It inverts the whole page with a CSS filter, so it is a hack rather than a palette. — [userstyles.world/style/18892](https://userstyles.world/style/18892/claude-ai-better-dark-mode) (search snippet)
- **"claude.ai chat UI hotfixes"** by myfonj on userstyles.world: "Solid plain backgrounds = no ugly gradients banding". Removes gradients and blur, does not recolor. — [userstyles.world/style/17988](https://userstyles.world/style/17988) (search snippet)
- **ShutUpAboutFable**: a Stylus style that only hides a model-unavailable banner. Not a theme. — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)
- A curated list, "awesome-claude-desktop-themes", gathers these together with extensions and desktop-app tools. It lists 13 entries and warns they are fragile and unsanctioned. — [GitHub thuongtin/awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)
- Search found no userstyles.world style for claude.ai that is specifically AMOLED/true-black. — [search of userstyles.world, Dec 2026](https://userstyles.world/style/18892/claude-ai-better-dark-mode)

### Inferences
- claude.ai exposes theme colors as CSS custom properties: HSL triplets such as `--bg-100: H S% L%`, plus a second layer of real-color `--cds-*` tokens. Styles that remap these variables (Catppuccin, Dracula, Claudy) survive markup changes far better than styles that hard-code Tailwind class selectors such as `nav.\!bg-bg-200`.
- To get #000000 / #8b7cff / #e6e6ea, the simplest robust route is a small custom Stylus style that sets those variables. In the HSL-triplet form these are about `0 0% 0%`, `247 100% 74%` and `240 9% 91%` (my own conversion). A user could also fork Catppuccin and edit its palette. No ready-made userstyle takes arbitrary hex input.
- Because the variable names cover the root, `.cds-root` (menus, dialogs, popovers) and `.dframe-root` (sidebar frame), a variable-remapping userstyle should also recolor Settings pages, which draw on the same tokens. I did not verify this with a screenshot.

### Gaps
- I could not fetch userstyles.world or UserStyles.org listings, so their install counts, ratings and dates are missing. UserStyles.org itself was not searched successfully. It is largely superseded and archived, see the [uso.kkx.one archive](https://uso.kkx.one/).
- I could not get commit histories (the GitHub API was blocked), so "last updated" rests on `@version` strings only: Catppuccin 2026.11.01 and Dracula 1.9.0 (no date).
- I could not confirm independently, with screenshots, that any style currently renders correctly.

## Which Chrome Web Store / Firefox Add-ons extensions theme claude.ai, what permissions do they request, and what are the privacy concerns?

### Takeaway
There are many small, low-install extensions (tens of users to low thousands, where visible). Every one that themes claude.ai needs a content script on `https://claude.ai/*`, which can technically read every chat on the page. The safest ones are pure-CSS extensions (no JS) and ones with only `storage` permission whose source is on GitHub. Extensions that also call Claude's internal APIs or intercept responses (usage meters) carry more risk.

### Cited Findings
**Permissions read from each manifest.json on GitHub (MV3)**
- **clausqr/claude-themes ("Claude Themes" v1.1.0)**
  - Six 1980s palettes: Amber, Green, White, CGA, CRT, Synthwave. You can bind a different theme to each Claude project.
  - Permissions `storage`, `activeTab`. Host `https://claude.ai/*`. Content script `content.js` plus CSS variants.
  - Firefox gecko id with `data_collection_permissions: none`.
  - Also on AMO as "Claude Themes by clausqr".
  - [GitHub](https://github.com/clausqr/claude-themes), [manifest](https://raw.githubusercontent.com/clausqr/claude-themes/HEAD/extension/manifest.json), [AMO](https://addons.mozilla.org/firefox/addon/claude-themes/)
- **tommfr38/claudy ("Claudy!" v1.0.0)**
  - 13 themes, 10 fonts, text sizing, synthesized typing/click sounds. Settings sync through `storage.sync`.
  - Only `storage` permission. Content scripts on `https://claude.ai/*`.
  - Firefox `gecko` min 140 and **`gecko_android` min 142**, so it is declared compatible with Firefox for Android.
  - Data collection "none".
  - Its README documents claude.ai's two token layers: HSL triplets, and `--cds-*` real colors with nested `data-mode`. It warns never to override `font-family` on elements, because icons come from the ligature font `Anthropicons-Variable`.
  - Listed on Chrome Web Store as "Claudy!".
  - [GitHub README](https://github.com/tommfr38/claudy), [manifest](https://raw.githubusercontent.com/tommfr38/claudy/HEAD/manifest.json), [CWS](https://chromewebstore.google.com/detail/claudy/kokbammglgbkcldldekhbknmmmkfemlp)
- **leoui/Claudish (v0.7.2)**
  - 7 themes, dark/light, about 20 fonts. "Privacy-first… stores only your display preferences with chrome.storage.sync". The awesome list describes it as visual-only, with no chat reading and no analytics.
  - `storage` only, plus content script `inject.js` on `claude.ai/*` and `*.claude.ai/*`.
  - On Chrome Web Store.
  - [GitHub](https://github.com/leoui/Claudish), [CWS](https://chromewebstore.google.com/detail/claudish/ilcdbicibcpillgandnooglmhkmknkgj), [awesome list](https://github.com/thuongtin/awesome-claude-desktop-themes)
- **gusaiani/claude-reskin (v1.0.0)**
  - 4 presets plus custom CSS. Chrome/Edge/Brave, installed as an unpacked extension.
  - `storage`, `activeTab`, host `claude.ai/*`.
  - [GitHub](https://github.com/gusaiani/claude-reskin), [awesome list](https://github.com/thuongtin/awesome-claude-desktop-themes)
- **evexrest/claude-themes (v0.21.3)**
  - Click-to-select editor. Main page and sidebar each get their own background, text color, opacity, GIF/picture backgrounds and borders.
  - "Not on the Chrome Web Store yet". Pictures and settings "never sent anywhere".
  - `storage`, `unlimitedStorage`, host `claude.ai/*`.
  - [GitHub README](https://github.com/evexrest/claude-themes)
- **jonjoe/claude-design-dark-mode ("Claude Dark Mode" v1.0.0)**
  - Pure CSS: one `dark.css` content stylesheet, no JS, no permissions. Forces dark mode only.
  - [GitHub](https://github.com/jonjoe/claude-design-dark-mode), [awesome list](https://github.com/thuongtin/awesome-claude-desktop-themes)
- **SpyGuy0215/claude-site-tools (v1.0.0)**
  - Themes plus a usage-limit display.
  - Permissions `storage` and **`webRequest`**. Scripts include `claude-api.js` and a `completion-interceptor-main.js`.
  - This is a higher-privilege design that reads API traffic.
  - [manifest](https://raw.githubusercontent.com/SpyGuy0215/claude-site-tools/HEAD/manifest.json)

**Store-listed extensions known only from search snippets (pages not fetchable)**
- **"Contrast Themes for claude.ai (unofficial)"** (CWS): six ready-made light and dark themes with coloured edges, plus user-defined colours. Browser only, not the desktop app. — [CWS](https://chromewebstore.google.com/detail/contrast-themes-for-claud/bmockkkmfmbmblgogiijebddjonlgeoc)
- **"AI Chat Themes: Custom Themes & Dark Mode for ChatGPT and Claude"** (CWS):
  - Works on chatgpt.com and claude.ai. Has a true-black AMOLED theme, Dracula, Catppuccin Mocha and GitHub Dark.
  - Users can create and edit themes, add images and change fonts, with per-site control.
  - About 41 users and 1 rating.
  - [CWS](https://chromewebstore.google.com/detail/cmmdmmbbbdjkfkcfjnaogoiaghagkdpk)
- **"Claude OLED Dark real black"** (Firefox):
  - "Pure #000000 OLED-black" for claude.ai and claude.com, covering the sidebar, chat area and artifact panel.
  - Says it makes no network requests and collects no data.
  - [AMO mirror listing](https://firefox.marketplace.browsertotal.com/sv-SE/firefox/addon/claude-oled-dark-real-black/)
- **"CoolClaude"** (Firefox): customize the claude.ai background color, works only on claude.ai/claude.com. MIT, no reviews, last updated Feb 2026, "doesn't require data collection". — [AMO](https://addons.mozilla.org/en-US/firefox/addon/coolclaude)
- **"Claude ReFlow" by BlackLink** (Firefox): "change nearly every color on claude.ai". Its author says it does not work well in Claude's Light Mode. — [AMO](https://addons.mozilla.org/firefox/addon/claude-reflow/)
- **"yafce"** (Yet Another Claude Extension, Firefox): adds a light/dark toggle and a usage indicator. It calls `/api/organizations/<id>/usage` with your session cookies. — [AMO](https://addons.mozilla.org/firefox/addon/yafce/)
- **"Claude Dark" by Nes** (Firefox): this is a Firefox *browser theme* (toolbar colors), not a claude.ai restyle. About 11 users, one 5-star review. — [AMO](https://addons.mozilla.org/firefox/addon/claude-dark/)
- **Other CWS listings surfaced:**
  - "Claude Themes" (two different listings with the same name), [CWS 1](https://chromewebstore.google.com/detail/claude-themes/llgihkalpobhmjnjcmfcojhgpcjmhfkk?hl=en) and [CWS 2](https://chromewebstore.google.com/detail/claude-themes/fhchfanincnnfjednblmkgkdglpfloja)
  - "Claude AI — Nexus Theme" (10 themes, glass effects), [CWS](https://chromewebstore.google.com/detail/claude-ai-%E2%80%94-nexus-theme/lebbfokipfjokgpipmklglhjpghcnhnh?hl=en)
  - "ClaudeBuff – enhanced UI", [CWS](https://chromewebstore.google.com/detail/claudebuff-enhanced-ui-fo/mipaikgknopgigmfmfbjlecnnajmpbem)
  - "claude.ai Dark Mode – Dark eye protection theme", [CWS](https://chromewebstore.google.com/detail/ngaaknjchkenekfcfbepbjdbgfjcopob)
  - "Midnight AMOLED", [CWS](https://chromewebstore.google.com/detail/eemalcncmaneoenoeecjkdpjnbohgpen)
  - "Claude Aligned", [CWS](https://chromewebstore.google.com/detail/claude-aligned/pdhffbiflfhdajkigmahlehebnjaoikj)
- **"Chroma AI"** (aichroma.shop): a commercial theme extension. Background presets and image upload. — [aichroma.shop](https://aichroma.shop/claude-themes)
- The awesome list warns that local proxies and DevTools injectors "can see and modify everything the app renders". Install only tools whose authors you trust and whose code you have reviewed. — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)

### Inferences
- **Privacy:** any extension with a JS content script on `claude.ai/*` can read all conversation text in the DOM and could exfiltrate it if updated maliciously. An auto-update can change behavior after install. Pure-CSS extensions (jonjoe) and Stylus userstyles cannot run JS. However, Stylus itself requests access to all sites.
- Name collisions ("Claude Themes" appears at least three times) are a phishing/copycat risk. Check publisher and source link before installing.
- Install bases are tiny (where visible, tens of users), so "maintained" mostly means a single hobbyist.

### Gaps
- User counts, ratings, last-updated dates and declared permissions for the CWS listings were not retrievable (chromewebstore.google.com was blocked). Exceptions are AI Chat Themes (about 41 users, from a snippet) and Claude Dark (about 11 users).
- AMO figures for Claude OLED Dark, ReFlow, CoolClaude and yafce were not retrievable beyond snippets.
- No "Superpower"-style Claude enhancer was confirmed in this pass.

## Do these cover Settings, sidebar, menus/dialogs and code blocks (the whole site)?

### Takeaway
Variable-remapping themes (Catppuccin, Dracula, Claudy) are designed to cover the whole site: page, sidebar, menus/dialogs/popovers, Claude Code views, artifact viewer (Dracula) and code blocks (Catppuccin). Simpler or older styles often miss the newer `--cds-*` controls and leave mismatched patches.

### Cited Findings
- Catppuccin explicitly themes CDS dropdowns, tooltips, dialogs, popovers and banners, the dframe sidebar and page frame, the sidebar nav, Claude Code (Epitaxy) file/diff viewers, and code-block syntax colors. — [raw catppuccin.user.less](https://raw.githubusercontent.com/catppuccin/userstyles/main/styles/claude/catppuccin.user.less)
- Dracula covers chat, Claude Code and the artifact viewer in dark mode only. — [Dracula README](https://github.com/rdjxyz/dracula-userstyles)
- The Claudy README: newer surfaces (composer model/effort pickers, attach/mic/voice buttons) use a second token set (`--cds-text-primary`, `--cds-alpha-0…9`, `--cds-border`). "Theming only the first layer leaves those controls on claude's defaults". A CDS container can carry its own nested `data-mode`, so a theme can produce white icons on a white surface. — [Claudy README](https://github.com/tommfr38/claudy)
- Claude OLED Dark real black claims the sidebar, chat area and artifact panel. — [AMO mirror](https://firefox.marketplace.browsertotal.com/sv-SE/firefox/addon/claude-oled-dark-real-black/)
- Gruvbox: sidebar and code blocks. Crystal Glass: sidebar, header, input bar, code blocks. — [Gruvbox README](https://github.com/Css-Stylus-Styles/ClaudeChat-Gruvbox-Dark), [Crystal Glass README](https://github.com/Shrestha-Dubey/Crystal-Glass-CSS-for-Claude-Stylus-)
- claude.ai's built-in Appearance offers only Color mode (Light / Dark / Match System) and Chat font (Default / Match System / Dyslexic Friendly). There are no custom colors. — [Claude Help Center: Customizing your appearance settings](https://support.claude.com/en/articles/8887527-customizing-your-appearance-settings)

### Inferences
- Settings pages are not named explicitly by any project. They are built from the same root/CDS tokens, so whole-site variable themes should cover them, but this is unverified.
- Embedded artifacts render in a separate frame. Only styles that target it (Dracula does) recolor the artifact shell. Content inside a user's artifact keeps its own colors.

### Gaps
- No project documents Settings-page coverage explicitly, and no screenshots were verified.

## Can this work on phones (Firefox Android, Kiwi/Android, iOS Safari Userscripts/Stay/Orion)? Does it affect the Claude mobile app?

### Takeaway
On Android it works through Firefox for Android with Stylus or a theme add-on (Claudy declares Android support). On iOS it works through Safari with the Userscripts app, which supports CSS "userscripts", or Stay, or Orion. Native Claude apps (iOS/Android/desktop) are not affected by browser extensions.

### Cited Findings
- The Stylus AMO listing indicates recent releases support Firefox for Android. A Stylus release (2.4.3, Jul 4, 2026) included "fix compatibility with Orion browser". — [Stylus versions on AMO (snippet)](https://addons.mozilla.org/en-US/firefox/addon/styl-us/versions/)
- One review site reports a Stylus update left it dead on Firefox for Android for over a week, and says 8 of 9 mobile reviews are negative. This is a single third-party source. — [browsers.to Stylus review (snippet)](https://browsers.to/extensions/stylus)
- The official Stylus README lists only Chrome (v128+) / Chromium browsers (Brave, Opera, Vivaldi) and Firefox/Gecko. Safari is not supported. — [openstyles/stylus README](https://github.com/openstyles/stylus)
- Claudy's manifest declares `gecko_android` `strict_min_version: 142.0`, meaning Firefox for Android support. — [Claudy manifest](https://raw.githubusercontent.com/tommfr38/claudy/HEAD/manifest.json)
- Userscripts (quoid) runs on iOS/iPadOS 15.1+ via the App Store as a Safari extension. Its editor offers "New CSS", a userscript that expects CSS code, so plain userstyles can be applied in iOS Safari. — [quoid/userscripts README](https://github.com/quoid/userscripts)
- Safari on macOS/iOS/iPadOS/visionOS uses Stay or Userscripts. Orion uses Tampermonkey, ScriptCat or OrangeMonkey. — [StylusThemes Browser-Compatibility wiki](https://github.com/StylusThemes/Userscripts/blob/main/wiki/Browser-Compatibility.md)
- Dracula ships a Tampermonkey `.user.js` version of its Claude theme, usable where only userscript managers exist (e.g., Orion, Stay). — [Dracula README](https://github.com/rdjxyz/dracula-userstyles)
- "Contrast Themes" works only on claude.ai in the browser, not in the desktop app. — [CWS listing (snippet)](https://chromewebstore.google.com/detail/contrast-themes-for-claud/bmockkkmfmbmblgogiijebddjonlgeoc)

### Inferences
- The Claude mobile apps are native, not browser pages, so neither extensions nor userstyles can reach them. Theming applies only when claude.ai is opened in a supporting mobile browser. This is reasoning, not a sourced statement.
- **Kiwi Browser:** I found no current source. Kiwi was widely reported discontinued in early 2025, but I did not verify that in this pass. Other Chromium Android browsers with extension support (e.g., Edge Canary, Lemur, Quetta) are unverified.

### Gaps
- No primary source confirms that the Catppuccin or Dracula Claude styles render correctly on mobile-width claude.ai.
- Kiwi status is unconfirmed.

## How often do claude.ai UI updates break these styles?

### Takeaway
Breakage is a recurring risk. Styles that hard-code class names or colors break often. Styles keyed on claude.ai's CSS variables last longer, but claude.ai has introduced new token layers (`data-color-version="v2"`, `.cds-root`, `.epitaxy-root`, `.dframe-root`) that themes had to chase. No measured breakage frequency was found.

### Cited Findings
- Catppuccin's Claude style is gated on `:root[data-color-version="v2"]`, which implies a "v1" color system existed and was replaced. It also carries separate blocks for the newer CDS, Epitaxy and dframe roots, which shadow root variables with hard-coded literals and have to be overridden "at the same level". — [raw catppuccin.user.less](https://raw.githubusercontent.com/catppuccin/userstyles/main/styles/claude/catppuccin.user.less)
- Catppuccin code-block colors match exact inline `rgb(...)` values from the syntax highlighter. Any change to the highlighter theme breaks those rules. — [raw catppuccin.user.less](https://raw.githubusercontent.com/catppuccin/userstyles/main/styles/claude/catppuccin.user.less)
- The awesome list says the tools are fragile, DevTools/proxy methods break on UI updates, and nothing is guaranteed stable across Claude updates. — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)
- Catppuccin's docs say sites with auto-generated classes yield userstyles "that break quickly". — [userstyles.catppuccin.com contributing](https://userstyles.catppuccin.com/contributing/)
- Claude status page: "CSS errors on Claude.ai" incident, Feb 17, 2026, resolved the next day (a site-side incident, not a theme breakage). — [status.claude.com](https://status.claude.com/incidents/d6lxkq6m53yy)
- The GPThemes developer (ChatGPT analog) warns that frequent site updates break styling. This is evidence about the comparable ChatGPT ecosystem. — [GPThemes on AMO (snippet)](https://addons.mozilla.org/firefox/addon/gpthemes/)

### Inferences
- Expect to update or fix a custom style every few months. Prefer auto-updating sources (Stylus `@updateURL`, as Catppuccin and Dracula have) and maintained collections.

### Gaps
- No commit-frequency or issue data for the Claude style could be retrieved (GitHub API blocked). There is no quantitative breakage rate.

## Does Anthropic's terms of service say anything about client-side styling?

### Takeaway
The Consumer Terms (effective Oct 8, 2025, as shown on the page) do not mention browser extensions or client-side styling. The relevant clauses are about reverse engineering, scraping, automated/bot access and interfering with the Services. Pure CSS recoloring does none of these. Extensions that script the site (calling internal APIs, intercepting responses) sit closer to those clauses.

### Cited Findings
- §3 item 3 prohibits trying "To decompile, reverse engineer, disassemble, or otherwise reduce our Services to human-readable form". — [Anthropic Consumer Terms](https://www.anthropic.com/legal/consumer-terms)
- §3 item 4 prohibits trying "To crawl, scrape, or otherwise harvest data or information from our Services". — [Anthropic Consumer Terms](https://www.anthropic.com/legal/consumer-terms)
- §3 item 7 prohibits trying "to access the Services through automated or non-human means, whether through a bot, script, or otherwise", "Except when you are accessing our Services via an Anthropic API Key". — [Anthropic Consumer Terms](https://www.anthropic.com/legal/consumer-terms)
- §3 also says users "must not abuse, harm, interfere with, or disrupt our Services". §7 says third-party content and integrations are used "at your own risk". — [Anthropic Consumer Terms](https://www.anthropic.com/legal/consumer-terms)
- Browser extensions are not addressed in the document. The effective date in the page header is Oct 8, 2025. — [Anthropic Consumer Terms](https://www.anthropic.com/legal/consumer-terms)
- A legal blog reports that Anthropic has banned accounts for automated access through third-party tools (the OpenClaw case). That concerns automation, not styling. — [Daimon Legal](https://www.daimonlegal.com/blog/anthropic-banned-my-account-for-using-openclaw-heres-what-to-do-if-it-happens-to-you)
- None of the community theme tools is sanctioned by Anthropic. — [awesome-claude-desktop-themes](https://github.com/thuongtin/awesome-claude-desktop-themes)

### Inferences
- Local CSS that only changes how the page you already loaded looks does not access the service, scrape it or automate it, so it is very low risk under these terms. This is my reading, not legal advice.
- Extensions that call `/api/...` endpoints with session cookies (yafce's usage meter) or intercept completions (claude-site-tools) are scripts that touch the service. They are arguably closer to §3 item 7 and carry more account and privacy risk than pure styling.
- Desktop-app hacks (DevTools injection, a local HTTPS proxy with a custom certificate) are a different and riskier category from browser userstyles.

### Gaps
- I found no Anthropic statement specifically about userstyles or theme extensions.
- I did not search Reddit r/ClaudeAI successfully: no threads surfaced in results.
