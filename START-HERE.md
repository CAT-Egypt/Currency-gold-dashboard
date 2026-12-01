# Parity iOS app: start here

This folder is your Currency & Gold dashboard plus a fresh, working Xcode project in `ios/`.
Capacitor 8.6.2 is already linked through Swift Package Manager, and signing is preset for the
Simulator ("Sign to Run Locally"), so no Apple team or iPhone is needed.

## A. Run it in the Simulator (about 5 minutes)

1. In Finder, open `/Volumes/Lexar-SSD/MG-Work/C-D/`.
2. Rename your current `Currency-gold-dashboard` folder to `Currency-gold-dashboard-old` (keep it as a backup).
3. Unzip this zip there, so you get a new `Currency-gold-dashboard` folder.
4. Quit Xcode completely (Cmd+Q) so it forgets the old broken project.
5. Open `Currency-gold-dashboard/ios/App/App.xcodeproj` (double-click it).
6. Wait for Xcode to finish "Resolving Package Graph" in the top bar. It downloads Capacitor from GitHub once (1 to 3 minutes).
7. In the top bar, set the run destination to **iPhone 17** (any iPhone Simulator works).
8. Press **Cmd+R** (or the Play button). The Simulator opens and Parity launches.

The web app is already built and copied into the project, so you don't need Terminal for this part.

## B. When you change the web code (src/)

Run these in Terminal, from the project folder. `npm install` is required before opening Xcode, because the
notification and haptics plugins live in `node_modules`:

```bash
cd /Volumes/Lexar-SSD/MG-Work/C-D/Currency-gold-dashboard
npm install          # first time only
npm run ios:sync     # builds the web app and copies it into ios/
```

Then press Cmd+R in Xcode again.

## Notifications (price alerts)

1. Open the **Alerts** tab and tap **Enable**, then **Allow**.
2. Tap **Test**, then press Cmd+Shift+H to go to the Home Screen. A banner appears after 5 seconds.
3. Create an alert close to the current price and wait for the next refresh (every 60 seconds).

Alerts are checked while Parity is open (or just after you leave it). iOS doesn't let an app check prices
every minute in the background. Alerts that arrive when the app is closed need push notifications from a
server, which needs the paid Apple Developer Program.

## C. Later, on a real iPhone

1. Xcode > select the **App** project > **App** target > **Signing & Capabilities**.
2. Tick **Automatically manage signing** and choose your **Personal Team**.
3. Change the Bundle Identifier if Xcode says it's taken (for example `com.yourname.parity`).
4. Plug in the iPhone, pick it as the destination, press Cmd+R.

## What's set up

| Setting | Value |
| --- | --- |
| App name | Parity |
| Bundle ID | com.parity.currencygold |
| iOS minimum | 15.0 |
| Devices | iPhone only, portrait |
| Capacitor | 8.6.2 (Swift Package Manager, no CocoaPods) |
| Signing | Manual, "Sign to Run Locally" (Simulator) |
| Networking | CapacitorHttp on, so all price APIs work without a CORS proxy |
| App icon | Generated from your icon.svg (1024 x 1024) |

## If something goes wrong

- **"Missing package product 'CapApp-SPM'"** or **"Packages are not supported when using legacy build locations"**: Xcode > Settings > Locations > Derived Data > Advanced... > Build Location = **Unique**. Then quit and reopen Xcode.
- **"Unable to resolve module dependency: Capacitor"**: File > Packages > Reset Package Caches, then Cmd+B.
- **Package resolution hangs**: quit Xcode, run `rm -rf ~/Library/Developer/Xcode/DerivedData/App-*`, reopen.
- **"Signing requires a development team"**: you picked a real device. Pick an iPhone Simulator instead.
- **White screen**: run `npm run ios:sync` (section B), then Cmd+R.
