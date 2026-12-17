# The phone app (Android and iPhone)

One Capacitor 8 app for both stores, ID `br.com.brjogando.app`. Its code is in `master` too; `mobile-app` is the branch
whose pushes build it.

## How it works

- It's this same project built another way. `BRJ_APP=1` makes `nuxt.config.ts` (`mobileConfig`) use the
  screens in `app/mobile/`, render only in the browser, and leave the server out. Without it, the site's
  build is unchanged.
- The screens are files inside the app; the data comes from `https://brjogando.com.br/api/…`
  (`plugins/00.app-api.client.js`). The site allows the app's two origins, for reading only
  (`server/middleware/app-cors.js`).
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

Everything starts off. The first time someone saves a match or follows a team, the app asks once "Avisar quando suas
partidas começarem?" (`components/AskOnSave.vue`; owner, 2026-12-15): "Sim" turns on "when it starts", "Agora não"
leaves it off, and it's never asked again. Not on by default: the privacy policy's legal basis is consent, which takes
an action (LGPD); a switch already on would need another basis and a lawyer.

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

## Building and publishing (no Android Studio)

`.github/workflows/android.yml` builds the app on GitHub at every push to `mobile-app` (or by hand, "Run workflow"):
it opens the app on a virtual phone, with screenshots in the run's `virtual-phone` artifact, and leaves the signed
`google-play` artifact (`.aab`) to upload in the Play Console. The version number is the run's number.

- Keys: `scripts/app-signing.sh`, run once by the owner, after `gh auth login`. It creates the upload key in
  `~/BRjogando-android-key` and sets the GitHub secrets. The repository is **public**: keys only as secrets.
- Icons, opening screens and store images: `node scripts/app-icons.mjs`. Texts and form answers: `store/google-play.md`.

## On the website, not in the app yet

New features go to the website first (owner, 2026-12-13). For a later version, after the first one is public:

- **Team pages** (`/times`, `/times/<game>/<team>`): needs screens in `app/mobile/pages/`, then `TeamLink` can link there (it shows plain text when
  `isApp`). The data is ready: `/api/teams` and `/api/teams/<game>/<team>`.
- **Surf** (WSL Championship Tour, 2026-12-15): the home page's strip and event cards, and `/surfe/<key>`. The home page hides them
  when `isApp`. The data is ready: `/api/surf` and `/api/surf/<key>`. Where to watch comes from `shared/utils/surfWatch.js`.
- **UFC** (2026-12-16): the home page's strip, `/ufc`, `/ufc/<key>` and the event modal with its chat. Hidden when
  `isApp`. The data is ready: `/api/ufc` and `/api/ufc/<key>`.
- **"Source: PandaScore"** is in the site's footer; the app has no footer, so put it in its Settings.
- **The API sends only the fields screens read** (`publicMatch` and `publicRoster`, `server/live/slim.js`): a field a
  new screen needs is added there. Before removing one, check every build still installed (4, 5, 6).
- **Icons as SVG** (2026-12-16) reach the app with the next merge of `master`: a new `mdi-` name must also be in
  `app/utils/mdiIcons.js` (`npm test` says so). In that merge keep `mobile-app`'s `body::after` block of
  `app/mobile/style.scss` (the navy status bar): `master` doesn't have it.
- **Predictions** (`/palpites`, `MatchPrediction`): needs a screen, PUT and DELETE for `/api/predictions` and its `x-prediction-key` header
  in `server/middleware/app-cors.js`, and the result as a notification. Update Google's data safety form with that version.
- Dota 2 and LoL game by game come with the match modal in the next version built from this code; nothing to do.
- Fighting games and the admin's streams reach the app by themselves, in the match lists; the fighting games' artwork and their page's list of
  tournaments come with the next version.
- Counter-Strike squads from Valve already reach the app: they come in `/api/rosters`.

## To do

1. Google Play: build 4 is awaiting Google's review for production (sent 2026-12-13) and goes live by itself once
   approved. Details in `HANDOFF.md`, "Start here". The owner: a working contato@brjogando.com.br
   (`NUXT_FIREBASE_SERVICE_ACCOUNT` is already in Coolify).
2. Match links opening the app: `assetlinks.json` (needs the signing certificate from the Play Console) and
   `apple-app-site-association` on the site.
3. On a real device (the owner's Android tablet): notifications (2026-12-15) and build 6 (2026-12-16) work. Not yet: an iPhone.
4. iPhone, after Apple approves: in Xcode, Signing & Capabilities → add Push Notifications (not added yet, because an
   unapproved account can't sign an app with it), and the `.p8` key in Firebase.
