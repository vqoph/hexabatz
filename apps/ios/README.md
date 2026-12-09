# Hexabatz iOS

iOS client for Hexabatz (SwiftPM + [xtool](https://github.com/xtool-org/xtool), iOS 17+).

Talks to the NestJS API (`/api`). On a simulator, `http://localhost:3001` works. On a **physical iPhone**, use your machine’s LAN IP.

## Prerequisites

- Linux or macOS host running the Hexabatz API (this monorepo)
- [xtool](https://xtool.sh) installed (`xtool setup`) for device builds from Linux, or Xcode on macOS
- **Swift ≥ 6.3** on `PATH` when using xtool’s Darwin / iPhoneOS 26 SDK (system Swift 6.1 cannot compile that SDK — `unknown attribute 'safe'`). `npm run dev:ios` prefers `~/.local/swift/swift-6.3-RELEASE-ubuntu24.04/usr/bin` when present
- iPhone and host on the **same Wi‑Fi**
- Docker (Postgres) + NestJS API listening on port `3001` on all interfaces (`HOST=0.0.0.0`)

## LAN setup (device testing)

From the monorepo root, with the API stack ready:

```bash
# Detect LAN IP, write gitignored SecretsLocal.swift, ping the API
npm run setup:ios-lan

# Optional overrides
LAN_IP=192.168.1.42 PORT=3001 npm run setup:ios-lan
```

This writes `Sources/Hexabatz/Config/SecretsLocal.swift` with e.g. `http://192.168.1.236:3001`.

### Host checklist

1. **API bound on LAN** — default `HOST=0.0.0.0` in `.env.example` / Nest bootstrap. Confirm:

   ```bash
   ss -tlnp | grep 3001
   # expect *:3001 or 0.0.0.0:3001 (not 127.0.0.1:3001 only)
   curl -s -o /dev/null -w "%{http_code}\n" http://<lan-ip>:3001/api/docs-json
   # expect 200
   ```

2. **Firewall** (if inbound is blocked):

   ```bash
   sudo ufw allow 3001/tcp
   sudo ufw reload
   ```

3. **Start services** (ask if you want them started for you):

   ```bash
   docker compose up -d
   npm run migration:up
   npm run dev:api
   ```

4. **Phone** — same Wi‑Fi as the host (not guest/VPN isolation).

### App URL resolution order

1. `SecretsLocal.apiBaseURL` (build-time, from `setup:ios-lan`)
2. Settings → API base URL (UserDefaults)
3. `http://localhost:3001`

You can change the URL anytime in **Settings** without rebuilding; SecretsLocal wins again on the next build if set.

## Run the iOS app

```bash
# From monorepo root (recommended: selects secrets + Swift 6.3 PATH shim)
npm run dev:ios

# Or manually:
cd apps/ios
xtool setup   # first time
# ensure `swift --version` reports 6.3+, then:
xtool dev
```

Bundle ID: `com.vincent.hexabatz` (see `xtool.yml`).

On first launch, iOS may ask for **Local Network** permission — allow it so the app can reach the LAN API over HTTP.

## Architecture (short)

| Layer         | Role                                                                  |
| ------------- | --------------------------------------------------------------------- |
| `HexabatzApp` | `@main`, injects stores, restores session                             |
| `RootView`    | Unauth → Login/Register; auth → Documents; open doc → slide-out shell |
| Stores        | `AuthStore`, `DocumentStore`, `EditorStore`, `SettingsStore`          |
| `APIClient`   | Bearer + refresh-once on 401; If-Match; logout signal → `AuthStore`   |
| Edit window   | Facade → UniFFI `packages/core` (XCFramework required)                |

Navigation when a document is open: `SlideoutContainer` with scroll-only `DocumentOutlineSidebar` + `DocumentEditorView` (markdown body, insert chapter/note, If-Match autosave).

## Shared Rust core (edit-window + destination folio)

Document **algorithms** live in `packages/core` (Cargo: `hexabatz-core`). The iOS
`UITextView` chrome stays native; edit-window policy and **destination page breaks**
go through UniFFI.

**The XCFramework is now required.** The app will not build without it. You must run
`npm run build:ios` (or the scripts below) before building the iOS app.

UniFFI Swift bindings (`packages/core/bindings/swift/` and the
`HexabatzCore.swift` copy under `Packages/HexabatzCore`) are **gitignored** —
regenerate them; do not commit or hand-edit them. Fonts, licenses, font advance
metrics, and Codex colors under `Sources/Hexabatz/Resources/{Fonts,Metrics,Codex}/`
are also gitignored copies from `packages/shared-assets`
(`npm run copy:fonts:ios`). Font and metrics docs live in
`packages/shared-assets/README.md` and `packages/shared-assets/metrics/README.md`
(not under iOS Resources; SPM rejects duplicate `README.md` basenames).

**Codex UniFFI:** document order ids, views (`{ all, fabulaLayer, fabulaUnset, sjuzhetLayer, sjuzhetUnset }`), filter
card ids, and file→diff text. Tags, colors, Fabula `nextOrder` / `reorder`, and
card normalize stay local in Swift. After core `ffi_codex_*` export changes,
regenerate bindings before building.

Preferred one-shot (bindings → XCFramework → fonts/metrics/Codex colors →
fixture corpora for tests):

```bash
npm run build:ios
cd apps/ios && xtool dev   # or Xcode
```

Manual steps (order matters — bindings before XCFramework, because
`build-ios-core.sh` copies `HexabatzCoreFFI.h`):

```bash
# 1) Generate Swift bindings (any host, no iOS SDK)
bash scripts/generate-uniffi-swift.sh

# 2) Build XCFramework — pick one:
# Official (macOS + Xcode):
bash scripts/build-ios-core.sh
# Linux DIY (unsupported; user SDK + cctools — see docs/platform/ios-core-linux-sdk.md):
# bash scripts/build-ios-core-linux.sh

# 3) Fonts + metrics + Codex colors into app Resources
npm run copy:fonts:ios

# 4) Build the app
cd apps/ios && xtool dev   # or Xcode
```

Destination folio uses `DestinationCorePagination` (metrics → measure → paginate),
not `POST /documents/paginate`.

## Release checklist

The XCFramework is required for all builds.

1. **One-shot from the monorepo root** (bindings + XCFramework + resource copies):

   ```bash
   npm run build:ios
   ```

2. If you rebuilt the XCFramework alone, still regenerate bindings (if needed)
   and copy metrics / fonts / Codex colors:

   ```bash
   bash scripts/generate-uniffi-swift.sh
   npm run copy:fonts:ios
   ```

3. Rebuild the app (`cd apps/ios && xtool dev` or Xcode). Confirm
   `Vendor/HexabatzCore.xcframework` exists and that
   `Resources/{Metrics,Codex}/` were populated by the copy step.

No macOS GitHub Actions job builds the XCFramework yet — run the steps above on a machine with the iOS toolchain before release.

## Layout

```
Sources/Hexabatz/
  HexabatzApp.swift
  API/          Auth, Documents, Admin
  Config/       APIConfig, SecretsLocal (example + local)
  Models/       Document, DocumentOutline (+ parser)
  Store/
  Theme/
  Views/        Auth, Documents, Editor, Sidebar, Settings, Components
Resources/      Info.plist, AppIcon.png
Package.swift
xtool.yml
```

## Notes

- ATS: `NSAllowsLocalNetworking` + `NSLocalNetworkUsageDescription` for HTTP to LAN during development.
- Google OAuth is out of scope for V1 (email/password only).
- Do not commit `SecretsLocal.swift` (gitignored).
- CORS is browser-only; the native client ignores it.
- Online-only for Wave 4; offline file-first sync is Wave 5.
