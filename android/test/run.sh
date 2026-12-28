#!/bin/bash
# Installs the debug app and runs the checks. New Android images restart themselves once after booting, so wait until they are calm.
A=apks/phone/debug/app-phone-debug.apk
sleep 30
# The Android 17 emulator's screen service crashes while it measures the colours behind the gesture bar. Buttons avoid that.
for i in 1 2 3 4 5 6; do adb shell cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton && break; sleep 5; done
sleep 10
for i in $(seq 1 15); do
  adb wait-for-device
  if [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] && adb install -r "$A" && sleep 5 && adb shell am start -W -n io.github.jhamelarostad.midfocus/.MainActivity | grep -q 'Status: ok'; then break; fi
  sleep 10
done
node android/test/cdp.js shots
