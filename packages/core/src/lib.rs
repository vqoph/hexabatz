//! Agnostic document core for Hexabatz.
//!
//! Pure algorithms on markdown + policy (+ injected metrics). No UI runtime.
//! Consumers: web (WASM), iOS/Android (UniFFI), Nest via thin `packages/shared` facade.
//!
//! Runtime source of truth for migrated document algos. TypeScript/Swift mirrors
//! for those slices are removed. Measure takes injected font-advance metrics JSON
//! (no font files in the binary); apps still wire callers in a follow-up.

pub mod canonical_markdown;
pub mod chapter_marker;
pub mod codex;
pub mod document_diff;
pub mod document_find;
pub mod document_type;
pub mod edit_window;
pub mod markdown_subset;
pub mod notes;
pub mod outline;
pub mod page_layout;
pub mod plain_preview;
pub mod typography;

#[cfg(feature = "uniffi")]
pub mod ffi;

#[cfg(feature = "wasm")]
pub mod wasm;

#[cfg(feature = "uniffi")]
uniffi::setup_scaffolding!();
