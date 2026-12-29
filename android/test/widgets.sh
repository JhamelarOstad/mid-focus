#!/bin/bash
# Installs the debug app and checks only the widgets.
A=$(find apks -name app-phone-debug.apk | head -1); sleep 20
for i in $(seq 1 10); do adb wait-for-device; adb install -r "$A" && break; sleep 10; done
mkdir -p shots; node android/test/widgets.js shots 2>&1 | tee shots/widgets.txt; R=${PIPESTATUS[0]}
adb logcat -d -t 3000 > shots/logcat.txt
exit $R
