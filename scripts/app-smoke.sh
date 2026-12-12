#!/usr/bin/env bash
# Uses the app on the cloud build's virtual phone (.github/workflows/android.yml): opens it, opens a match, turns
# notifications on and off again. Fails if the app crashes or Firebase refuses it. Screenshots go to smoke/.
set -euo pipefail
APP=br.com.brjogando.app
mkdir -p smoke
shot() { adb exec-out screencap -p > "smoke/$1.png"; }

# Taps what has this text on the screen (the web page's elements are there too).
tap() {
  for _ in 1 2 3 4 5 6; do
    adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 && adb pull /sdcard/ui.xml smoke/ui.xml >/dev/null 2>&1 || true
    if at=$(python3 scripts/app-smoke-find.py smoke/ui.xml "$1"); then adb shell input tap $at; return 0; fi
    sleep 3
  done
  echo "::error::\"$1\" isn't on the screen"; shot "missing"; return 1
}

# Android itself closes apps when a fresh phone updates its Google services. That isn't a crash: open again.
start() {
  for _ in 1 2 3; do
    adb shell am start -W -n "$APP/.MainActivity" "$@"
    sleep 12
    [ -n "$(adb shell pidof "$APP" || true)" ] && return 0
  done
  echo "::error::The app doesn't stay open"; return 1
}
finish() { adb logcat -d > smoke/log.txt || true; }
trap finish EXIT

# The virtual phone is slow: "Pixel Launcher isn't responding" would cover the app and take the taps.
adb shell settings put global hide_error_dialogs 1
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null || true
adb install -r app-debug.apk
adb shell pm grant "$APP" android.permission.POST_NOTIFICATIONS || true
sleep 60 # the phone's own updates
adb logcat -G 16M; adb logcat -c

adb shell am start -n "$APP/.MainActivity"; sleep 1; shot 1-opening
start; sleep 10; shot 2-matches

ID=$(curl -s 'https://brjogando.com.br/api/matches?occurrence=upcoming' | python3 -c 'import json,sys; print(json.load(sys.stdin)["data"][0]["id"])')
start -a android.intent.action.VIEW -d "https://brjogando.com.br/partida/$ID"; shot 3-match
adb shell input keyevent BACK; sleep 4; shot 4-back
# Back closes the match, not the app.
adb shell dumpsys activity activities | grep -E "(topResumed|mResumed)Activity" | grep -q "$APP" || { echo "::error::Back left the app instead of closing the match"; exit 1; }

if [ "${WITH_FIREBASE:-}" = true ]; then
  tap "Settings"; sleep 3
  tap "When it starts"; sleep 15; shot 5-notifications-on
  adb logcat -d > smoke/log.txt
  if grep "Capacitor/Console" smoke/log.txt | grep -F "[push]"; then echo "::error::Notifications couldn't be turned on"; exit 1; fi
  grep -q "methodName: getToken" smoke/log.txt || { echo "::error::The app never asked Firebase for its address"; exit 1; }
  tap "When it starts"; sleep 8; shot 6-notifications-off # deletes this phone from the server
fi

adb logcat -d > smoke/log.txt
if grep -A30 "FATAL EXCEPTION" smoke/log.txt | grep -q "$APP"; then grep -A30 "FATAL EXCEPTION" smoke/log.txt | head -60; echo "::error::The app crashed"; exit 1; fi
echo "The app works."
