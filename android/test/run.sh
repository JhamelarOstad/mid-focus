#!/bin/bash
# Installs the debug app and runs the checks. New Android images restart themselves once after booting, so wait until they are calm.
A=apks/phone/debug/app-phone-debug.apk
sleep 40
for i in $(seq 1 15); do
  adb wait-for-device
  if [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = 1 ] && adb install -r "$A" && sleep 5 && adb shell am start -W -n io.github.jhamelarostad.midfocus/.MainActivity | grep -q 'Status: ok'; then break; fi
  sleep 10
done
node android/test/cdp.js shots
