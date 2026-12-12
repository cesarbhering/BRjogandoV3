# The phone app (Android and iPhone)

One Capacitor 8 app for both stores, ID `br.com.brjogando.app`. Lives on the `mobile-app` branch for now.

## How it works

- It's this same project built another way. `BRJ_APP=1` makes `nuxt.config.ts` (`mobileConfig`) use the
  screens in `app/mobile/`, render only in the browser, and leave the server out. Without it, the site's
  build is unchanged.
- The screens are files inside the app; the data comes from `https://brjogando.com.br/api/…`
  (`plugins/00.app-api.client.js`). The site allows the app's two origins, for reading only
  (`server/middleware/app-cors.js`). **That file has to be deployed before the app works on a phone.**
- `isApp` (`utils/platform.js`) is for what differs inside shared components. Use `__BRJ_APP__` itself around
  imports of `@capacitor/…`, so the site's build drops them.
- Site changes reach the app only in a new app version. Data changes are immediate. Don't change the
  shape of an API answer in a way that breaks the versions already on people's phones.

## Decisions (owner, 2026-12-12)

- Notifications are the main goal: 10 minutes before, live, final result, each with its own switch.
- No accounts: what someone saves or follows stays on the device.
- First version without chat and without adding X posts: the stores require moderation tools for
  visitors' content. Neither is in the app's build. No Google Analytics either.
- Capacitor rather than React Native or NativeScript-Vue: one set of screens to maintain.

## Commands

| | |
|---|---|
| `npm run app:dev` | The app in a browser, http://localhost:3200, with the live site's data (`BRJ_APP_API=http://localhost:3000` for a local server) |
| `npm run app:build` | Builds the screens into `.output-app/public` |
| `npm run app:sync` | Builds and copies them into `android/` and `ios/` |
| `npx cap open android` / `ios` | Opens Android Studio / Xcode |

Capacitor 9 needs Node 24; stay on 8 while the project uses Node 22.

## Notifications

Everything goes through Firebase Cloud Messaging, for Android and iPhone; our server decides who gets what
(`server/push/`, rules in `CLAUDE.md`). The app sends its state with `PUT /api/push/device` whenever
something changes and when it opens, and `DELETE` when notifications are turned off.

In the app, `app/mobile/push.js` does it all; screens use `usePush()`. Firebase gives the phone an address only
after the person turns something on (automatic creation is off in `AndroidManifest.xml` and `Info.plist`).
In a browser with `npm run app:dev` a stand-in replaces the plugin, so the screens and the server can be tried: run
the server of this branch on another port and point `BRJ_APP_API` at it.

The plugin is `@capacitor-firebase/messaging` 8.x (works with Capacitor 8; 9.x isn't on npm yet).
Only its native part is used (`app/mobile/messaging.js`), so Firebase's web library isn't needed.
The Android notification channel has to be called `matches`.

### Firebase, step by step

Steps 1 to 3 are done (project `brjogando-def70`); step 5 waits for Apple. The plist is already in the Xcode project.

1. https://console.firebase.google.com → create a project, "BRjogando", without Google Analytics.
2. Android icon → package `br.com.brjogando.app` → Register app → download `google-services.json` into
   `android/app/`. Skip the rest of its steps.
3. Add app → iOS → bundle ID `br.com.brjogando.app` → download `GoogleService-Info.plist` into `ios/App/App/`.
   Skip the rest.
4. Settings → Service accounts → Generate New Private Key. Keep the file in the password manager; in
   Coolify it's `NUXT_FIREBASE_SERVICE_ACCOUNT`, in base64. Never in git or in a chat.
5. After Apple approves: Certificates, Identifiers & Profiles → Identifiers → App ID (explicit, with Push
   Notifications); Keys → a key with Apple Push Notifications service; its `.p8` downloads only once. Then
   Firebase → Settings → Cloud Messaging → APNs authentication key → Upload, with the Key ID.

No Firebase database, and no other Firebase product.

## To do

1. Deploy the server part (only on this branch): merge, and `NUXT_FIREBASE_SERVICE_ACCOUNT` in Coolify.
2. App icon and splash screen (both are still Capacitor's).
3. Match links opening the app: `assetlinks.json` and `apple-app-site-association` on the site.
4. First run on real phones (Android Studio, Xcode): notifications, back button, notch, share sheet.
5. iPhone, after Apple approves: in Xcode, Signing & Capabilities → add Push Notifications (not added yet, because an
   unapproved account can't sign an app with it), and the `.p8` key in Firebase.
6. Before the stores: replace the EA Sports FC art and the StarCraft II logo; screenshots and forms.
