#!/bin/sh
# Apple requires CFBundleShortVersionString as Major.Minor.Patch (e.g. 1.0.0).
# Prebuilt pods like ExpoModulesJSI ship "1.0" and App Store processing can Fail.
set -e

FRAMEWORKS_DIR="${TARGET_BUILD_DIR}/${FRAMEWORKS_FOLDER_PATH}"
if [ ! -d "$FRAMEWORKS_DIR" ]; then
  echo "note: no Frameworks folder at $FRAMEWORKS_DIR — skip"
  exit 0
fi

normalize_short() {
  ver="$1"
  case "$ver" in
    ''|*[!0-9.]*) echo "1.0.0"; return ;;
  esac
  # Reject empty segments like 1..0
  case "$ver" in
    .*|*..*|*.) echo "1.0.0"; return ;;
  esac
  parts=$(printf '%s' "$ver" | awk -F. '{print NF}')
  if [ "$parts" -eq 1 ]; then
    printf '%s.0.0\n' "$ver"
  elif [ "$parts" -eq 2 ]; then
    printf '%s.0\n' "$ver"
  else
    printf '%s\n' "$ver"
  fi
}

find "$FRAMEWORKS_DIR" -name Info.plist -print | while IFS= read -r plist; do
  ver=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$plist" 2>/dev/null || true)
  [ -n "$ver" ] || continue
  fixed=$(normalize_short "$ver")
  if [ "$fixed" != "$ver" ]; then
    echo "note: CFBundleShortVersionString $ver → $fixed ($plist)"
    /usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString $fixed" "$plist"
  fi
done
