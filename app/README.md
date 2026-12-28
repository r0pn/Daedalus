# Daedalus iPhone app shell

Capacitor 9 around the single-file web build. The game is not edited: `tools/wrap.mjs` copies a build into `www/index.html`
and puts `shim/native.js` in front of the game's script. Everything is inside the app, so it plays with no network.

| What | How |
|---|---|
| Tilt | CoreMotion attitude at 60 Hz (same rate and numbers Safari gives), sent to the page as the `deviceorientation` event the game already reads. No motion question, ever. |
| Haptics | The run's own contact events: wall knock and landing (impact, as hard as the hit), rim tip (light tick), fall in a hole (soft thud), finish (success). At most one tap per 70 ms, like the sound. Optional rolling texture (Core Haptics), off by default. |
| Saves | Every localStorage write is copied to a file in Application Support (in the iCloud backup). If iOS clears web data, the files are put back before the game starts. |
| Screen | Portrait only, iPhone only, no status bar, home bar hidden, edge swipes deferred, screen never dims while open. |
| Sound | Ambient audio session (silent switch mutes it, the player's music keeps playing); audio wakes after returning to the app. |

Player switches (localStorage key `daedalus-app`, JSON): `{"haptics": false}` turns taps off, `{"roll": true}` turns the rolling texture on. No menu for them yet.

## Use
```
cd app && npm ci                      # needs Node 24
node tools/wrap.mjs [build.html]      # newest engine/dist build if no path; sets the iOS build number from the build name
npx cap sync ios                      # copies www into the Xcode project
node tools/check.cjs                  # page checks with a fake iPhone bridge (offline, saves, tilt, haptics)
npx cap open ios                      # on a Mac with Xcode: run on a phone
```
GitHub Actions (`.github/workflows/ios-app.yml`) compiles the app for the simulator on every push, opens it in a simulated
iPhone and keeps a screenshot. Its TestFlight job runs only by hand and only once the `APPLE_*` secrets exist.

## Native files (the only ones changed from Capacitor's template)
`ios/App/App/DaedalusNative.swift` (tilt, haptics, saves), `GameViewController.swift` (the web view screen),
`CapacitorView.swift` + `App.swift` (use it, full screen), `Info.plist` (portrait, iPhone, no encryption question),
app icon and dark launch screen (placeholders).

## Needs robert
1. Apple Developer account (expected Dec 30), then tell us the Team ID.
2. Choose the bundle id, permanent once on the App Store (placeholder `org.daedalus.game`), and the store name.
3. In App Store Connect: create the app record, and an API key (Users and Access, Integrations, App Store Connect API, role App Manager). Put key id, issuer id, the .p8 text and Team ID into the repo's Actions secrets `APPLE_KEY_ID`, `APPLE_ISSUER_ID`, `APPLE_KEY_P8`, `APPLE_TEAM_ID`. Then "Run workflow" with TestFlight ticked uploads a build. No Xcode needed on his Mac.
4. Add himself as an internal tester in TestFlight, install the TestFlight app on the iPhone.
5. Say yes or no to: placeholder icon, silent switch muting the game, haptic strength, rolling texture.
