#!/bin/bash
# Membuat APK tanpa Gradle. Ubuntu: apt install aapt apksigner zipalign libandroid-23-java dalvik-exchange default-jdk
# Kunci tanda tangan TIDAK ada di repo (repo ini publik). Versi baru harus memakai kunci yang sama, kalau tidak HP menolak pembaruannya.
set -euo pipefail
cd "$(dirname "$0")"
KEY="${KEY:-/mnt/project-files/kunci-apk/lentera.keystore}"; PASS_FILE="${PASS_FILE:-$(dirname "$KEY")/sandi.txt}"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
node ../build.js
mkdir -p "$T/assets" "$T/obj" "$T/gen"; cp ../dist/jejak-lentera.html "$T/assets/index.html"
aapt package -f -m -J "$T/gen" -M AndroidManifest.xml -S res -I "$JAR"
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -d "$T/obj" "$T"/gen/id/jejak/lentera/R.java src/id/jejak/lentera/MainActivity.java 2>&1 | grep -v -i -E 'warning|picked up' || true
dalvik-exchange --dex --min-sdk-version=24 --output="$T/classes.dex" "$T/obj"
aapt package -f -M AndroidManifest.xml -S res -A "$T/assets" -I "$JAR" -0 arsc -F "$T/a.apk"
(cd "$T" && aapt add a.apk classes.dex > /dev/null)
zipalign -f -p 4 "$T/a.apk" "$T/b.apk"
apksigner sign --ks "$KEY" --ks-pass "file:$PASS_FILE" --min-sdk-version 24 --out ../dist/jejak-lentera.apk "$T/b.apk"
apksigner verify --verbose --min-sdk-version 24 ../dist/jejak-lentera.apk | grep -E 'Verifies|v2'
aapt dump badging ../dist/jejak-lentera.apk | grep -E '^(package|sdkVersion|targetSdk|launchable|uses-permission)' ; ls -l ../dist
