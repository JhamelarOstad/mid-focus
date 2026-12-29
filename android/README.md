# Mid Focus for Android and Android TV

The web app from the folder above, bundled into a small native shell. No libraries and no Google services needed.

- `app/src/main` is shared, `app/src/phone` (Android 12+) and `app/src/tv` (Android 8+) hold what differs.
- `app/src/main/web/native.js` joins the web app to Android. The build copies the web files, adds this script, and stops if the web app changed in a way that breaks it.
- `./gradlew assembleRelease` makes unsigned APKs. GitHub Actions does it too, runs the phone app on emulators (`test/cdp.js`), and puts the results on the branch `android-build`.
- APKs are signed by hand with a private key that is not in this repository.

## Meh Focus (`meh/`)
The light app for Android 6 to 11, for phones that are too slow for the main one. It has no web page inside: plain Java, Android's own Holo widgets, no libraries, no animations of its own.

- Friends uses the same server and the same three totals as the main app.
- `Core.java` repeats the rules of `core.js`, because both apps share backups and one Drive file. After changing either, run `test/parity.js`, which asks both the same random questions.
- `Tube.java` and `TubeSync.java` are the MarvelTubes clock from the main app, adapted for Android 6. Change both.
- `meh.yml` builds it and runs `test/e2e.js` on emulators, with a pretend Google and Friends server. The results go to the branch `meh-build`.
- Release it as `meh-focus-1.2.3.apk`. Android 6 needs the old signature kind too, so sign it with `--v1-signing-enabled true --min-sdk-version 23`.

## Releasing
Raise `versionName` in `app/build.gradle`, sign the APKs, and attach them to a GitHub release as `mid-focus-1.2.3.apk` and `mid-focus-tv-1.2.3.apk`. The release text is shown in the app as "what's new". Drafts and prereleases are ignored by the apps.

Zimi is an original character by Zannatun Nayeem Zeem and can't be used without Zeem's permission.
