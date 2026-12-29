#!/bin/bash
# Runs the checks on the test build, then starts the real, shrunk build once to see that shrinking broke nothing.
P=io.github.jhamelarostad.mehfocus; mkdir -p shots; V=$(adb shell getprop ro.build.version.sdk | tr -d '\r')
sleep 20; adb install -r apks/debug/meh-debug.apk; node android/meh/test/e2e.js shots 2>&1 | tee "shots/$V-log.txt"; R=${PIPESTATUS[0]}
adb logcat -b crash -c; adb uninstall $P; keytool -genkeypair -keystore t.jks -storepass android -alias t -keyalg RSA -dname CN=t -validity 99 2>/dev/null
$(ls -d $ANDROID_HOME/build-tools/* | tail -1)/apksigner sign --ks t.jks --ks-pass pass:android --min-sdk-version 23 --out r.apk apks/release/meh-release-unsigned.apk && adb install r.apk
adb shell am start -W -n $P/.MainActivity; sleep 4; adb exec-out screencap -p > "shots/$V-99-release.png"
for i in 1 2 3; do adb shell input keyevent TAB; done; adb logcat -d -b crash | grep -A20 $P && { echo "release build crashed" | tee -a "shots/$V-log.txt"; R=1; }
exit $R
