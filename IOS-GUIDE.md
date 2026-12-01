# Parity → native iPhone app (Capacitor)

This project is already converted. The React/Vite app runs inside a native iOS shell (Capacitor 8),
and the browser-only APIs have been swapped for native iOS ones:

| Feature | Web (PWA) | iPhone app |
|---|---|---|
| Price-alert notifications | `Notification` API | Native local notifications (`@capacitor/local-notifications`) |
| Haptics | `navigator.vibrate` (not supported on iOS) | Taptic Engine (`@capacitor/haptics`) |
| Share quote / snapshot | Web Share | Native share sheet (`@capacitor/share`) |
| CSV / JSON export | Browser download | File written + share sheet → "Save to Files" (`@capacitor/filesystem`) |
| Install prompt / service worker | PWA | Disabled in native (it already *is* an app) |
| API calls (XAUS, ExchangeRate-API, Gold-API) | `fetch` | Native HTTP via `CapacitorHttp` (no CORS issues) |
| Refresh on return | — | Refreshes quotes when the app comes back to the foreground |

All native code lives in `src/lib/native.ts`. The same codebase still builds and works as the web/PWA version.

---

## What you need

1. **A Mac** with **Xcode 26+** (free, from the Mac App Store). iOS apps can only be built on macOS.
   No Mac? Use a cloud Mac build service such as Codemagic or GitHub Actions macOS runners (see the end of this guide).
2. **Node.js 22+** on the Mac.
3. **An Apple ID**:
   - Free Apple ID: you can install on *your own* iPhone, but the app expires after 7 days.
   - **Apple Developer Program ($99/year)**: needed for TestFlight and the App Store.

## 1. Run the app on your iPhone

```bash
cd parity
npm install
npm run ios:sync      # builds the web app and copies it into the iOS project
npm run ios:open      # opens ios/App/App.xcodeproj in Xcode
```

In Xcode:
1. Select the **App** target → **Signing & Capabilities** → check *Automatically manage signing* → choose your **Team** (your Apple ID).
2. If Xcode says the bundle ID is taken, change `eg.com.cat.parity` to something unique,
   both there and in `capacitor.config.ts`.
3. Plug in your iPhone (or use Wi-Fi pairing), select it at the top, and press **▶ Run**.
4. First time only: on the iPhone go to **Settings → General → VPN & Device Management** → trust your developer certificate.
   On iOS 16+ also turn on **Settings → Privacy & Security → Developer Mode**.

You can also pick any iPhone **Simulator** to test without a device.

## 2. Day-to-day workflow

- Edit React code in `src/` like before.
- Quick UI work in the browser: `npm run dev`.
- To push changes into the iPhone app: `npm run ios:sync`, then ▶ Run in Xcode.
- Changed the icon? Replace `assets/icon-only.png` (1024×1024, no transparency, square corners) and run `npm run ios:assets`.

## 3. Publish (TestFlight → App Store)

1. Join the Apple Developer Program and create the app in **App Store Connect** (same bundle ID).
2. In Xcode: set **Version** and **Build** on the App target → pick *Any iOS Device (arm64)* → **Product → Archive**.
3. In the Organizer window: **Distribute App → App Store Connect → Upload**.
4. In App Store Connect: add testers in **TestFlight**, or fill in the listing (screenshots, description,
   **privacy policy URL**, age rating) and submit for review.

`ITSAppUsesNonExemptEncryption = NO` is already set in Info.plist, so you skip the export-compliance question.

### Review tips for this app
- Apple rejects apps that are "just a website in a wrapper" (Guideline 4.2). Parity has native notifications,
  haptics, the share sheet and file export, which helps. A **home-screen widget** would make it much stronger (see below).
- It shows financial data, so keep the existing "indicative reference data" disclaimer visible and name your data sources in the listing.
- Privacy "nutrition label": the app collects no user data, since everything stays on the device.

## Important limitation: alerts when the app is closed

iOS suspends apps in the background, so the one-minute refresh and price-alert checks **only run while Parity is open**
(and right when it's reopened). To get alerts while the app is closed you need **server push notifications**:
a small backend (for example a PHP cron job on cPanel) polls the rates every minute, checks users' alert rules,
and sends APNs pushes through `@capacitor/push-notifications`. That's the logical next step if alerts matter.

## Optional next upgrades
- **Home-screen / Lock-screen widget** showing USD/EGP and gold (needs a small SwiftUI WidgetKit extension).
- `@capacitor/preferences` instead of `localStorage` for storage iOS can't purge under low disk space.
- Pull-to-refresh and dark/light `StatusBar` matching.

## No Mac? Cloud build
- **Codemagic** (has a free tier, supports Capacitor): connect the Git repo, choose the Capacitor/Ionic workflow,
  upload your Apple Developer API key, and it builds and uploads to TestFlight. You still need the $99 developer account.
- **GitHub Actions** with a `macos-latest` runner + fastlane works too, but takes more setup.

## Automatic releases (GitHub Actions, Apple Enterprise)

Every push to `main` runs `.github/workflows/ios-release.yml` on a GitHub macOS runner. It builds the web app,
syncs it into the iOS project, archives with the In-House profile **Parity-App** (team `B2BPLRB4N3`,
bundle ID `eg.com.cat.parity`), exports an enterprise `.ipa`, attaches it to a GitHub Release, and (when the
install host is configured) uploads it with an `itms-services` install page. The build number is the run number;
bump `MARKETING_VERSION` in Xcode for a new version.

Set up once in **Settings → Environments → `ios-release`** (deployment branches: `main` only):

| Kind | Name | Value |
|---|---|---|
| Secret | `IOS_DIST_P12_BASE64` | `base64 -i distribution.p12 \| pbcopy` |
| Secret | `IOS_DIST_P12_PASSWORD` | the .p12 export password |
| Secret | `IOS_INHOUSE_PROFILE_BASE64` | `base64 -i Parity-App.mobileprovision \| pbcopy` |
| Secret | `IOS_INSTALL_HOST_SSH_KEY` | private deploy key for the install host |
| Variable or secret | `IOS_INSTALL_HOST` | `user@host` the key logs in to |
| Variable or secret | `IOS_INSTALL_BASE_URL` | e.g. `https://apps.development.cat-sw.com/parity` |
| Variable or secret | `IOS_INSTALL_KNOWN_HOSTS` | the host's `ssh-keyscan` line |

The profile expires every year (current one: 1 Dec 2027). When it is renewed, update `IOS_INHOUSE_PROFILE_BASE64`
(and the .p12 secrets if the certificate changed). Enterprise builds may only be installed by the company's own staff.
