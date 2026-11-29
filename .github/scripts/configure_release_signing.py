#!/usr/bin/env python3
"""Inject a release signing config + versioning into the generated Capacitor Android project.

Run from the repo root AFTER `npx cap add android`.
Reads (all required except the version ones) from the environment:
  MR_KEYSTORE_PATH, MR_KEYSTORE_PASSWORD, MR_KEY_ALIAS, MR_KEY_PASSWORD
  MR_VERSION_CODE (integer, must increase on every Play upload), MR_VERSION_NAME
Nothing secret is written to disk: the Gradle file only references System.getenv(...).
Fails loudly if the generated build.gradle doesn't look the way we expect."""
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
GRADLE = ROOT / "android" / "app" / "build.gradle"
if not GRADLE.is_file():
    sys.exit(f"ERROR: {GRADLE} not found. Run `npx cap add android` first.")

for var in ("MR_KEYSTORE_PATH", "MR_KEYSTORE_PASSWORD", "MR_KEY_ALIAS", "MR_KEY_PASSWORD"):
    if not os.environ.get(var):
        sys.exit(f"ERROR: environment variable {var} is not set")

text = GRADLE.read_text(encoding="utf-8")
if "signingConfigs.release" in text:
    print("release signing already configured")
    sys.exit(0)

signing = '''
    signingConfigs {
        release {
            storeFile file(System.getenv("MR_KEYSTORE_PATH"))
            storePassword System.getenv("MR_KEYSTORE_PASSWORD")
            keyAlias System.getenv("MR_KEY_ALIAS")
            keyPassword System.getenv("MR_KEY_PASSWORD")
        }
    }
'''
m = re.search(r"^android\s*\{\s*$", text, re.M)
if not m:
    sys.exit("ERROR: `android {` block not found in app/build.gradle")
text = text[: m.end()] + signing + text[m.end():]

m = re.search(r"buildTypes\s*\{.*?release\s*\{", text, re.S)
if not m:
    sys.exit("ERROR: buildTypes.release block not found in app/build.gradle")
text = text[: m.end()] + "\n            signingConfig signingConfigs.release" + text[m.end():]

code = os.environ.get("MR_VERSION_CODE")
name = os.environ.get("MR_VERSION_NAME")
if code:
    if not code.isdigit():
        sys.exit("ERROR: MR_VERSION_CODE must be an integer")
    text, n = re.subn(r"versionCode\s+\d+", f"versionCode {code}", text, count=1)
    if n != 1:
        sys.exit("ERROR: versionCode not found")
if name:
    text, n = re.subn(r'versionName\s+"[^"]*"', f'versionName "{name}"', text, count=1)
    if n != 1:
        sys.exit("ERROR: versionName not found")

GRADLE.write_text(text, encoding="utf-8")
print("release signing configured (versionCode=%s, versionName=%s)" % (code, name))
