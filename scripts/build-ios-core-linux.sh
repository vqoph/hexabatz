#!/usr/bin/env bash
# Linux DIY: build hexabatz-core staticlibs for iOS and hand-assemble an XCFramework.
#
# This is an **unsupported alternative** to the official Mac path:
#   bash scripts/build-ios-core.sh
#
# You must obtain Xcode under Apple's Software License Agreement, extract the
# iPhoneOS SDK yourself, and provide a cctools-port (or equivalent) linker.
# Never commit SDKs, Xcode.xip, or redistributed Apple toolchains into this repo.
#
# Setup guide: docs/platform/ios-core-linux-sdk.md
#
# Required env (or in gitignored .env.ios-sdk.local at repo root):
#   IPHONEOS_SDK or IOS_SDK_ROOT  — path to iPhoneOS*.sdk
#   CCTOOLS_PREFIX or CCTOOLS_BIN — cctools install (bin/ with clang + ar)
#
# Optional:
#   IPHONESIMULATOR_SDK           — path to iPhoneSimulator*.sdk (sim slice)
#   IOS_CLANG / IOS_SIM_CLANG     — explicit clang wrappers
#   IOS_AR / IOS_RANLIB           — archive tools (default: search cctools bin)
#   IOS_MIN_VERSION               — deployment target (default: 17.0)
#   SKIP_SIM=1                    — device-only even if simulator SDK is set
#
# Output:
#   apps/ios/Vendor/HexabatzCore.xcframework
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
source "${CARGO_HOME:-$HOME/.cargo}/env" 2>/dev/null || true

VENDOR="$ROOT/apps/ios/Vendor"
XCFRAMEWORK="$VENDOR/HexabatzCore.xcframework"
TARGET_DIR="${CARGO_TARGET_DIR:-$ROOT/target}"
IOS_MIN_VERSION="${IOS_MIN_VERSION:-17.0}"

die() {
  echo "error: $*" >&2
  exit 2
}

hint_docs() {
  echo "  → See docs/platform/ios-core-linux-sdk.md" >&2
  echo "  → Official Mac build: bash scripts/build-ios-core.sh" >&2
  echo "  → Swift bindings only (no SDK): bash scripts/generate-uniffi-swift.sh" >&2
}

# Load local config if present (gitignored via .env*.local).
if [[ -f "$ROOT/.env.ios-sdk.local" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT/.env.ios-sdk.local"
  set +a
fi

IPHONEOS_SDK="${IPHONEOS_SDK:-${IOS_SDK_ROOT:-}}"
IPHONESIMULATOR_SDK="${IPHONESIMULATOR_SDK:-}"
CCTOOLS_BIN="${CCTOOLS_BIN:-}"
if [[ -z "$CCTOOLS_BIN" && -n "${CCTOOLS_PREFIX:-}" ]]; then
  CCTOOLS_BIN="${CCTOOLS_PREFIX%/}/bin"
fi

if [[ -z "$IPHONEOS_SDK" ]]; then
  echo "error: IPHONEOS_SDK (or IOS_SDK_ROOT) is not set." >&2
  echo "  Point it at a user-extracted iPhoneOS.sdk from Xcode (Apple SLA)." >&2
  hint_docs
  exit 2
fi
if [[ ! -d "$IPHONEOS_SDK" ]]; then
  die "IPHONEOS_SDK is not a directory: $IPHONEOS_SDK"
fi
if [[ ! -e "$IPHONEOS_SDK/usr/lib/libSystem.tbd" && ! -e "$IPHONEOS_SDK/usr/lib/libSystem.dylib" ]]; then
  die "IPHONEOS_SDK does not look like an iPhoneOS SDK (missing usr/lib/libSystem): $IPHONEOS_SDK"
fi

if [[ -z "$CCTOOLS_BIN" ]]; then
  echo "error: CCTOOLS_BIN (or CCTOOLS_PREFIX) is not set." >&2
  echo "  Install cctools-port ios_toolchain and point at its bin/ directory." >&2
  hint_docs
  exit 2
fi
if [[ ! -d "$CCTOOLS_BIN" ]]; then
  die "CCTOOLS_BIN is not a directory: $CCTOOLS_BIN"
fi

find_in_cctools() {
  local pattern="$1"
  local match
  # Prefer aarch64-* names, then arm-apple-darwin*, then any match.
  match="$(find "$CCTOOLS_BIN" -maxdepth 1 -type f -name "$pattern" 2>/dev/null | sort | head -n1 || true)"
  if [[ -z "$match" ]]; then
    match="$(find "$CCTOOLS_BIN" -maxdepth 1 -type l -name "$pattern" 2>/dev/null | sort | head -n1 || true)"
  fi
  echo "$match"
}

resolve_clang() {
  local explicit="$1"
  if [[ -n "$explicit" ]]; then
    if [[ ! -x "$explicit" ]]; then
      die "clang not executable: $explicit"
    fi
    echo "$explicit"
    return
  fi
  local c
  for c in \
    "$(find_in_cctools 'aarch64-apple-darwin*-clang')" \
    "$(find_in_cctools 'arm-apple-darwin*-clang')" \
    "$(find_in_cctools '*-clang')"; do
    if [[ -n "$c" && -x "$c" ]]; then
      echo "$c"
      return
    fi
  done
  die "no clang wrapper found under $CCTOOLS_BIN (set IOS_CLANG). Build cctools-port usage_examples/ios_toolchain first."
}

resolve_ar() {
  if [[ -n "${IOS_AR:-}" ]]; then
    [[ -x "$IOS_AR" ]] || die "IOS_AR not executable: $IOS_AR"
    echo "$IOS_AR"
    return
  fi
  local a
  for a in \
    "$(find_in_cctools 'aarch64-apple-darwin*-ar')" \
    "$(find_in_cctools 'arm-apple-darwin*-ar')" \
    "$(find_in_cctools '*-ar')"; do
    if [[ -n "$a" && -x "$a" ]]; then
      echo "$a"
      return
    fi
  done
  die "no ar found under $CCTOOLS_BIN (set IOS_AR)"
}

resolve_ranlib() {
  if [[ -n "${IOS_RANLIB:-}" ]]; then
    [[ -x "$IOS_RANLIB" ]] || die "IOS_RANLIB not executable: $IOS_RANLIB"
    echo "$IOS_RANLIB"
    return
  fi
  local r
  for r in \
    "$(find_in_cctools 'aarch64-apple-darwin*-ranlib')" \
    "$(find_in_cctools 'arm-apple-darwin*-ranlib')" \
    "$(find_in_cctools '*-ranlib')"; do
    if [[ -n "$r" && -x "$r" ]]; then
      echo "$r"
      return
    fi
  done
  # Optional: some toolchains use llvm-ranlib; ar alone is often enough for staticlib.
  echo ""
}

DEVICE_CLANG="$(resolve_clang "${IOS_CLANG:-}")"
DEVICE_AR="$(resolve_ar)"
DEVICE_RANLIB="$(resolve_ranlib)"

echo "Using iPhoneOS SDK: $IPHONEOS_SDK"
echo "Using clang:        $DEVICE_CLANG"
echo "Using ar:           $DEVICE_AR"
[[ -n "$DEVICE_RANLIB" ]] && echo "Using ranlib:       $DEVICE_RANLIB"

has_target() {
  rustup target list --installed 2>/dev/null | grep -qx "$1"
}

need_target() {
  local t="$1"
  if ! has_target "$t"; then
    echo "Installing Rust target $t ..."
    rustup target add "$t" || die "failed to install Rust target $t"
  fi
}

need_target aarch64-apple-ios

BUILD_SIM=0
if [[ "${SKIP_SIM:-0}" != "1" && -n "$IPHONESIMULATOR_SDK" ]]; then
  if [[ ! -d "$IPHONESIMULATOR_SDK" ]]; then
    die "IPHONESIMULATOR_SDK is not a directory: $IPHONESIMULATOR_SDK"
  fi
  need_target aarch64-apple-ios-sim
  BUILD_SIM=1
  SIM_CLANG="$(resolve_clang "${IOS_SIM_CLANG:-${IOS_CLANG:-}}")"
  echo "Using Simulator SDK: $IPHONESIMULATOR_SDK"
  echo "Using sim clang:     $SIM_CLANG"
elif [[ -z "$IPHONESIMULATOR_SDK" ]]; then
  echo "note: IPHONESIMULATOR_SDK unset — building device slice only (aarch64-apple-ios)."
fi

# Headers must exist (from generate-uniffi-swift.sh).
if [[ ! -f "$ROOT/packages/core/bindings/swift/HexabatzCoreFFI.h" ]]; then
  echo "Generating Swift/FFI headers first..."
  bash "$ROOT/scripts/generate-uniffi-swift.sh"
fi

HEADERS_STAGE="$TARGET_DIR/ios-core-headers"
rm -rf "$HEADERS_STAGE"
mkdir -p "$HEADERS_STAGE"
cp "$ROOT/packages/core/bindings/swift/HexabatzCoreFFI.h" "$HEADERS_STAGE/"
cp "$ROOT/packages/core/bindings/swift/HexabatzCoreFFI.modulemap" "$HEADERS_STAGE/module.modulemap"

build_staticlib() {
  local rust_target="$1"
  local sdk="$2"
  local clang="$3"
  # aarch64-apple-ios → aarch64_apple_ios / AARCH64_APPLE_IOS
  local triple_lower triple_upper
  triple_lower="$(echo "$rust_target" | tr '-' '_')"
  triple_upper="$(echo "$triple_lower" | tr '[:lower:]' '[:upper:]')"

  echo "Building staticlib hexabatz-core for $rust_target ..."

  # Host clang (via cctools wrapper) looks up `ld` on PATH; without a shim it
  # picks Linux ld.bfd and fails. Prefer apple ld from CCTOOLS_BIN.
  local ld_bin path_shim
  ld_bin="$(find_in_cctools 'arm-apple-darwin*-ld')"
  if [[ -z "$ld_bin" ]]; then
    ld_bin="$(find_in_cctools '*-ld')"
  fi
  path_shim="$(mktemp -d "${TMPDIR:-/tmp}/cctools-ld-shim.XXXXXX")"
  if [[ -n "$ld_bin" && -x "$ld_bin" ]]; then
    ln -sfn "$ld_bin" "$path_shim/ld"
  fi

  # cctools ios_toolchain clang defaults to its bundled iPhoneOS SDK; for the
  # simulator slice override via IOS_SDK_SYSROOT (wrapper-supported env).
  local -a env_args=(
    "SDKROOT=$sdk"
    "IOS_SDK_SYSROOT=$sdk"
    "PATH=${path_shim}:${CCTOOLS_BIN}:${PATH}"
    "CC_${triple_lower}=$clang"
    "CXX_${triple_lower}=$clang"
    "AR_${triple_lower}=$DEVICE_AR"
    "CARGO_TARGET_${triple_upper}_LINKER=$clang"
  )
  if [[ -n "$DEVICE_RANLIB" ]]; then
    env_args+=("RANLIB_${triple_lower}=$DEVICE_RANLIB")
  fi

  local min_flag="-miphoneos-version-min=${IOS_MIN_VERSION}"
  if [[ "$rust_target" == *"-sim" ]]; then
    min_flag="-mios-simulator-version-min=${IOS_MIN_VERSION}"
  fi
  local rustflags="-C link-arg=${min_flag} -C link-arg=-isysroot -C link-arg=${sdk}"
  if [[ -n "$ld_bin" && -x "$ld_bin" ]]; then
    rustflags+=" -C link-arg=-fuse-ld=${ld_bin}"
  fi
  env_args+=("CARGO_TARGET_${triple_upper}_RUSTFLAGS=${rustflags}")

  # Force staticlib only — Cargo.toml also lists cdylib; that would invoke a
  # full shared link which is unused for the XCFramework and fails on Linux.
  env "${env_args[@]}" \
    cargo rustc -p hexabatz-core --release --features uniffi --target "$rust_target" \
    --config 'lib.crate-type=["staticlib"]' -- \
    --crate-type=staticlib

  rm -rf "$path_shim"

  local lib="$TARGET_DIR/$rust_target/release/libhexabatz_core.a"
  if [[ ! -f "$lib" ]]; then
    die "missing $lib"
  fi
}

build_staticlib aarch64-apple-ios "$IPHONEOS_SDK" "$DEVICE_CLANG"
if [[ "$BUILD_SIM" -eq 1 ]]; then
  build_staticlib aarch64-apple-ios-sim "$IPHONESIMULATOR_SDK" "$SIM_CLANG"
fi

# Hand-assemble XCFramework (Mozilla / library-style layout; no xcodebuild required).
stage_slice() {
  local identifier="$1"
  local lib_src="$2"
  local slice_dir="$XCFRAMEWORK/$identifier"
  mkdir -p "$slice_dir/Headers"
  cp "$lib_src" "$slice_dir/libhexabatz_core.a"
  cp "$HEADERS_STAGE/HexabatzCoreFFI.h" "$slice_dir/Headers/"
  cp "$HEADERS_STAGE/module.modulemap" "$slice_dir/Headers/"
}

write_info_plist() {
  local out="$1"
  shift
  # Remaining args: triples of identifier|arch|variant (variant empty for device)
  {
    cat <<'PLIST_HEAD'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>AvailableLibraries</key>
	<array>
PLIST_HEAD
    local entry identifier arch variant
    for entry in "$@"; do
      IFS='|' read -r identifier arch variant <<<"$entry"
      cat <<PLIST_LIB
		<dict>
			<key>HeadersPath</key>
			<string>Headers</string>
			<key>LibraryIdentifier</key>
			<string>${identifier}</string>
			<key>LibraryPath</key>
			<string>libhexabatz_core.a</string>
			<key>SupportedArchitectures</key>
			<array>
				<string>${arch}</string>
			</array>
			<key>SupportedPlatform</key>
			<string>ios</string>
PLIST_LIB
      if [[ -n "$variant" ]]; then
        cat <<PLIST_VAR
			<key>SupportedPlatformVariant</key>
			<string>${variant}</string>
PLIST_VAR
      fi
      cat <<'PLIST_LIB_END'
		</dict>
PLIST_LIB_END
    done
    cat <<'PLIST_TAIL'
	</array>
	<key>CFBundlePackageType</key>
	<string>XFWK</string>
	<key>XCFrameworkFormatVersion</key>
	<string>1.0</string>
</dict>
</plist>
PLIST_TAIL
  } >"$out"
}

mkdir -p "$VENDOR"
rm -rf "$XCFRAMEWORK"
mkdir -p "$XCFRAMEWORK"

PLIST_ENTRIES=("ios-arm64|arm64|")
stage_slice "ios-arm64" "$TARGET_DIR/aarch64-apple-ios/release/libhexabatz_core.a"

if [[ "$BUILD_SIM" -eq 1 ]]; then
  PLIST_ENTRIES+=("ios-arm64-simulator|arm64|simulator")
  stage_slice "ios-arm64-simulator" \
    "$TARGET_DIR/aarch64-apple-ios-sim/release/libhexabatz_core.a"
fi

write_info_plist "$XCFRAMEWORK/Info.plist" "${PLIST_ENTRIES[@]}"

# SwiftPM binaryTarget path must live under Packages/HexabatzCore (not ../../Vendor).
PKG_XCFRAMEWORK="$ROOT/apps/ios/Packages/HexabatzCore/HexabatzCore.xcframework"
ln -sfn ../../Vendor/HexabatzCore.xcframework "$PKG_XCFRAMEWORK"

echo "Done (Linux DIY). XCFramework → $XCFRAMEWORK"
echo "Package link → $PKG_XCFRAMEWORK"
echo "Rebuild apps/ios — Package.swift always depends on HexabatzCore (XCFramework required)."
echo "Reminder: official builds use macOS + scripts/build-ios-core.sh; this path is fragile and unsupported."
