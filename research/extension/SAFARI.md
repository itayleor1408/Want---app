# Research. Save on Safari (iPhone, iPad, Mac)

Safari only runs extensions that are wrapped in an app and built in Xcode, so this step needs a Mac. Nothing in this folder had to change for Safari except `bridge.js` (Safari has no `externally_connectable`, so the Research page reaches the extension through that content script instead). I could not build or run it on Safari from the Linux machine this was written on, so treat the steps below as untested.

1. On a Mac with Xcode, open Terminal in the folder that contains `research-extension`.
2. Run: `xcrun safari-web-extension-converter research-extension --app-name "Research Save" --bundle-identifier com.yourname.researchsave`
3. Xcode opens the new project. Pick your Apple ID under Signing & Capabilities for both targets (a free Apple ID works for 7-day test installs on your own devices; a paid developer account ($99/year) allows TestFlight or the App Store).
4. Press Run on your iPhone or iPad (connect it, trust the Mac). Then on the device: Settings, Apps, Safari, Extensions, turn on Research Save, and allow it on facebook.com and on your Research app address.
5. Open the Meta Ads Library in Safari. Ads get the green Research button; the toolbar (aA menu) has Save this page and Capture and draw.

Known Safari differences: keyboard shortcuts and the right-click menu do not exist on iPhone and iPad; the toolbar button and the green ad buttons do the same jobs. Safari may ask you to allow each website the first time.
