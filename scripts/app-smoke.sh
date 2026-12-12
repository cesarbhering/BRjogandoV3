#!/usr/bin/env bash
# Opens the app on the cloud build's virtual phone (.github/workflows/android.yml) and fails if it closes by itself.
set -euo pipefail
APP=br.com.brjogando.app
mkdir -p smoke
adb install -r app-debug.apk
adb shell pm grant "$APP" android.permission.POST_NOTIFICATIONS || true
adb logcat -c
adb shell am start -W -n "$APP/.MainActivity"
sleep 5 && adb exec-out screencap -p > smoke/1-opening.png
sleep 30 && adb exec-out screencap -p > smoke/2-open.png
# A link to a match, as a tap on one would send it.
adb shell am start -W -a android.intent.action.VIEW -d "https://brjogando.com.br/" -n "$APP/.MainActivity"
sleep 8 && adb exec-out screencap -p > smoke/3-again.png
adb logcat -d > smoke/log.txt
if grep -A30 "FATAL EXCEPTION" smoke/log.txt; then echo "::error::The app crashed"; exit 1; fi
if [ -z "$(adb shell pidof "$APP")" ]; then echo "::error::The app isn't running"; exit 1; fi
grep -E "Capacitor/Console.*(Error|error)" smoke/log.txt | head -20 || true
echo "The app is open."
