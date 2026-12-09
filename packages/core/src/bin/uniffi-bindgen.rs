//! UniFFI bindgen CLI for hexabatz-core.
//! Run via `scripts/generate-uniffi-*.sh` (requires `--features uniffi,uniffi-cli`).

fn main() {
    uniffi::uniffi_bindgen_main()
}
