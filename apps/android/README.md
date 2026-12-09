# Android (Compose shell)

Parallel track to the Rust document core. **Do not** port document algorithms to Kotlin.

## What this app does

| Layer                                                       | Status                                                   |
| ----------------------------------------------------------- | -------------------------------------------------------- |
| Compose + single Activity + Nav + Hilt ViewModels           | Scaffolded                                               |
| Ktor client (Bearer, refresh on 401, `If-Match`)            | Scaffolded — mirror of iOS `APIClient`                   |
| Editor long-text + **API-first** `POST /documents/paginate` | Scaffolded                                               |
| UniFFI `hexabatz-core`                                      | Not linked yet — see `scripts/generate-uniffi-kotlin.sh` |

## Build

Open `apps/android` in Android Studio, or (when the Android SDK is installed):

```bash
cd apps/android && ./gradlew :app:assembleDebug
```

Emulator API base URL defaults to `http://10.0.2.2:3001/api` (host machine Nest).

## UniFFI Kotlin bindings

`packages/core/bindings/kotlin/` is **gitignored**. Regenerate before linking:

```bash
bash scripts/generate-uniffi-kotlin.sh
```

Do not hand-edit the generated `.kt`. The app still uses `HexabatzCoreBridge`
as a placeholder (`IS_LINKED = false`) until the native `.so` is packaged.

## Hard rule

No Kotlin reimplementation of edit-window, `paginateDocument`, outline, or notes.
Use the Nest API for measure/paginate until UniFFI is linked.
