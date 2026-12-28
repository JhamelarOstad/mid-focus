#!/bin/bash
# Run by .github/workflows/tv.yml with an Android TV emulator attached.
mkdir -p shots; P=io.github.jhamelarostad.midfocus.tv
shot() { adb exec-out screencap -p > "shots/$1.png"; }
key() { for k in "$@"; do adb shell input keyevent "$k"; sleep .6; done; }
adb install -r android/app/build/outputs/apk/tv/debug/app-tv-debug.apk || exit 1
adb shell dumpsys package com.google.android.webview com.android.webview | grep -m2 versionName | tee shots/webview.txt
adb logcat -c
adb shell cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.LEANBACK_LAUNCHER $P | tee shots/launcher.txt
adb shell monkey -p $P -c android.intent.category.LEANBACK_LAUNCHER 1; sleep 12; shot 1-start
key DPAD_CENTER; sleep 2; shot 2-running; sleep 14; shot 3-black
key BACK; sleep 1; shot 4-woke
key MEDIA_PLAY_PAUSE; sleep 1; shot 5-paused
key DPAD_UP; sleep 1; key DPAD_CENTER; sleep 2; shot 6-subject
key BACK DPAD_UP DPAD_UP DPAD_UP DPAD_RIGHT DPAD_RIGHT DPAD_CENTER; sleep 2; shot 7-style
key BACK; sleep 1; key DPAD_UP DPAD_UP DPAD_UP DPAD_UP DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_RIGHT DPAD_CENTER; sleep 2; shot 8-settings
key BACK; sleep 1; key DPAD_LEFT DPAD_CENTER; sleep 3; shot 9-friends; key DPAD_DOWN DPAD_CENTER; sleep 8; shot 10-scan
key BACK BACK BACK; sleep 2; shot 11-left
adb logcat -d > shots/log.txt
grep -E "FATAL EXCEPTION|chromium.*(Uncaught|Error)" shots/log.txt | tee shots/errors.txt
# Only our own crashes count: the emulator's other apps crash by themselves now and then.
if grep -q "Process: $P" shots/log.txt; then exit 1; fi
