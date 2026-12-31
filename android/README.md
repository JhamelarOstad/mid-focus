# Mid Focus for Android and Android TV

The web app from the folder above, bundled into a small native shell. The phone app has one library, Google's push service, and works without it too.

- `app/src/main` is shared, `app/src/phone` (Android 12+) and `app/src/tv` (Android 8+) hold what differs.
- `app/src/main/web/native.js` joins the web app to Android. The build copies the web files, adds this script, and stops if the web app changed in a way that breaks it.
- `./gradlew assembleRelease` makes unsigned APKs. GitHub Actions does it too, runs the phone app on emulators (`test/cdp.js`), and puts the results on the branch `android-build`.
- APKs are signed by hand with a private key that is not in this repository.

## Releasing
Raise `versionName` in `app/build.gradle`, sign the APKs, and attach them to a GitHub release as `mid-focus-1.2.3.apk` and `mid-focus-tv-1.2.3.apk`. The release text is shown in the app as "what's new". Drafts and prereleases are ignored by the apps.

Zimi is an original character by Zannatun Nayeem Zeem and can't be used without Zeem's permission.

## Widgets
One for each card on the Clock tab, phone app only, also for the locked screen where a phone has room there. `Widgets.java` draws them from a copy of the cards that `native.js` (tellWidgets) hands over, so they work while the app is closed; ticks wait until the page is there (settle). `test/widgets.js` checks them in a stand-in home screen that only the debug build has.

## MarvelTubes clock
Optional, phone app only. `TubeSync.java` keeps a MarvelTubes clock on the home Wi-Fi in step with the timer, `Tube.java` reaches it. The clock's commands come from its own control page, not from documentation. `test/tube.sh` checks the logic, `test/cdp.js` the whole way against `test/tube-clock.js`.

## Discord status
Optional, phone app only, off by default. `Discord.java` shows “Watching Zimi study” through the Discord app on the phone. It needs Discord's Social SDK, which may not be published, so it lives in a private repository: build with `-Pdiscord=/path/to/mid-focus-discord`. Without that, `src/nodiscord` stands in and the switch doesn't appear.

## Do Not Disturb
Optional, phone app only, off until the person allows it. `Dnd.java` turns a Do Not Disturb rule of its own on while a focus round or the stopwatch runs. It never touches the phone's own switch, so a Do Not Disturb the person turned on stays. Calls, alarms and media come through. The end ring is an alarm, and the app's own notifications may pass.
