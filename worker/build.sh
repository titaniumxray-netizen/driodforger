#!/usr/bin/env bash
set -euo pipefail

# Expected env vars injected securely at runtime (never logged):
# OUTPUT_FORMAT=apk|aab
# BUILD_TYPE=debug|release
# KEYSTORE_PATH (optional, mounted read-only in tmpfs)
# KEYSTORE_PASSWORD (optional)
# KEY_ALIAS (optional)
# KEY_PASSWORD (optional)

OUTPUT_FORMAT="${OUTPUT_FORMAT:-apk}"
BUILD_TYPE="${BUILD_TYPE:-debug}"
TASK=""

if [[ "$OUTPUT_FORMAT" == "aab" ]]; then
  if [[ "$BUILD_TYPE" == "release" ]]; then
    TASK=":app:bundleRelease"
  else
    TASK=":app:bundleDebug"
  fi
else
  if [[ "$BUILD_TYPE" == "release" ]]; then
    TASK=":app:assembleRelease"
  else
    TASK=":app:assembleDebug"
  fi
fi

echo "[DROIDFORGE] Running isolated Gradle task: ${TASK}"

if [[ -x "./gradlew" ]]; then
  ./gradlew --no-daemon "${TASK}"
else
  gradle --no-daemon "${TASK}"
fi

echo "[DROIDFORGE] Build task completed."
