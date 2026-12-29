#!/bin/bash
# Installs the debug app and checks only the widgets.
A=$(find apks -name app-phone-debug.apk | head -1); sleep 20
for i in $(seq 1 10); do adb wait-for-device; adb install -r "$A" && break; sleep 10; done
adb logcat -G 16M; mkdir -p shots; node android/test/widgets.js shots 2>&1 | tee shots/widgets.txt; R=${PIPESTATUS[0]}
adb logcat -d -b crash > shots/crash.txt; adb logcat -d -b events | grep -E 'midfocus|boot_progress' > shots/events.txt
adb logcat -d -b main,system | grep -iE 'midfocus|chromium|ActivityManager|lowmemorykiller|Watchdog' | tail -6000 > shots/logcat.txt; adb shell dumpsys activity exit-info io.github.jhamelarostad.midfocus > shots/exits.txt
exit $R
