#!/usr/bin/env bash
# Uses the app on the cloud build's virtual phone (.github/workflows/android.yml): opens it, swipes every kind of
# screen that scrolls (Google rejected build 4 because none did), opens a match, turns notifications on and off again.
# Fails if the app crashes, stops answering, doesn't scroll, or Firebase refuses it. Screenshots go to smoke/.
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

# The page itself, through the debug build's WebView (app-smoke-page.mjs).
page() {
  adb forward tcp:9222 "localabstract:webview_devtools_remote_$(adb shell pidof "$APP" | tr -d '\r')" >/dev/null
  node scripts/app-smoke-page.mjs "$1"
}
# A finger going up the middle of the screen.
swipe() { adb shell input swipe 540 1750 540 650 500; sleep 3; }
# scrolls <name> <what scrolls, in JavaScript>: a swipe must move it, unless everything fits.
scrolls() {
  for _ in 1 2 3; do
    room=$(page "(() => { const e = $2; return e ? e.scrollHeight - e.clientHeight : -1 })()")
    if [ "$room" -ge 0 ] && [ "$room" -lt 20 ]; then echo "scroll: $1 fits on the screen"; return 0; fi
    if [ "$room" -ge 20 ]; then
      page "($2).scrollTo({ top: 0, behavior: 'instant' })" >/dev/null
      swipe
      at=$(page "Math.round(($2).scrollTop)")
      if [ "$at" -gt 0 ]; then echo "scroll: $1 moved to $at of $room"; return 0; fi
    fi
    sleep 4
  done
  echo "::error::$1 doesn't scroll by touch"; shot "stuck"; return 1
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

scrolls "matches" "document.scrollingElement"; shot 2-scrolled
page "scrollTo({ top: 0, behavior: 'instant' })" >/dev/null

# Surf's strip is there only while an event is on.
if [ "$(page "!!document.querySelector('.surf-strip')")" = true ]; then
  page "document.querySelector('.surf-strip .strip-hit').click()" >/dev/null; sleep 8; shot 2-surf
  scrolls "surf event" "document.querySelector('.surf-modal')"
  adb shell input keyevent BACK; sleep 4
  scrolls "matches after surf" "document.scrollingElement"
else
  echo "::notice::No surf event on: its modal wasn't tried"
fi

# UFC's events, from Settings (the strip is only for fight week).
page "document.querySelectorAll('.shell-tab')[3].click()" >/dev/null; sleep 3
page "document.querySelector('a.item[href=\"/ufc\"]').click()" >/dev/null; sleep 6; shot 2-ufc
if [ "$(page "!!document.querySelector('.ufc-page a.event')")" = true ]; then
  scrolls "ufc events" "document.scrollingElement"
  page "document.querySelector('.ufc-page a.event').click()" >/dev/null; sleep 8; shot 2-ufc-event
  scrolls "ufc event" "document.querySelector('.ufc-arena .arena-scroll')"
  adb shell input keyevent BACK; sleep 4
else
  echo "::notice::No UFC event listed: its modal wasn't tried"
fi
page "document.querySelectorAll('.shell-tab')[2].click()" >/dev/null; sleep 5
scrolls "news" "document.scrollingElement"
page "document.querySelectorAll('.shell-tab')[0].click()" >/dev/null; sleep 4

# /api answers only our pages and the app (server/middleware/api-guard.js): this header is how to try a route.
ID=$(curl -s -H 'Sec-Fetch-Site: same-origin' 'https://brjogando.com.br/api/matches?occurrence=upcoming' | python3 -c 'import json,sys; print(json.load(sys.stdin)["data"][0]["id"])')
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
if grep -F "ANR in $APP" smoke/log.txt; then echo "::error::The app stopped responding"; exit 1; fi
echo "The app works."
