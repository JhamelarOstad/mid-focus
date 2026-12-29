#!/bin/bash
# Installs the debug app and runs the checks. New Android images restart themselves once after booting, so wait until they are calm.
A=apks/phone/debug/app-phone-debug.apk
sleep 30
# The Android 17 emulator's screen service crashes while it measures the colours behind the gesture bar. Buttons avoid that.
for i in 1 2 3 4 5 6; do adb shell cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton && break; sleep 5; done
# The Android 16 emulator hangs now and then while it draws this many pixels without a graphics card. Half as many each way, same layout.
[ "$(adb shell getprop ro.build.version.sdk | tr -d '\r')" -ge 36 ] && adb shell wm size 540x1200 && adb shell wm density 210
sleep 10
for i in $(seq 1 15); do
  adb wait-for-device
  if [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] && adb install -r "$A" && sleep 5 && adb shell am start -W -n io.github.jhamelarostad.midfocus/.MainActivity | grep -q 'Status: ok'; then break; fi
  sleep 10
done
R=0; node android/test/cdp.js shots || R=1
[ -n "$ONLY" ] || node android/test/widgets.js shots || R=1
exit $R
