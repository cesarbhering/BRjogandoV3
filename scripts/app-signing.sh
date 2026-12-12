#!/usr/bin/env bash
# Once, on the owner's Mac: creates the key that signs the Android app and gives it, with Firebase's file, to the cloud
# build as GitHub secrets. Nothing secret is printed. Needs: gh auth login.
set -euo pipefail
cd "$(dirname "$0")/.."
DIR="$HOME/BRjogando-android-key"
KEY="$DIR/upload.jks"
PASS="$DIR/password.txt"
SERVICES=android/app/google-services.json

gh auth status >/dev/null 2>&1 || { echo "First run: gh auth login"; exit 1; }
[ -f "$SERVICES" ] || { echo "Missing $SERVICES (Firebase console → project settings)"; exit 1; }

if [ ! -f "$KEY" ]; then
  mkdir -p "$DIR" && chmod 700 "$DIR"
  (umask 077; openssl rand -hex 24 | tr -d '\n' > "$PASS")
  keytool -genkeypair -keystore "$KEY" -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10950 \
    -dname "CN=BRjogando, O=BRjogando, C=BR" -storepass:file "$PASS" -keypass:file "$PASS" 2>/dev/null
  chmod 600 "$KEY"
fi
base64 -i "$KEY" | gh secret set ANDROID_KEYSTORE
gh secret set ANDROID_KEYSTORE_PASSWORD < "$PASS"
base64 -i "$SERVICES" | gh secret set GOOGLE_SERVICES_JSON
echo "Done. Keep the folder $DIR in your password manager: it signs every version of the app."
