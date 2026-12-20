//! JIKO stylometry — browser entry point.
//! Writing is analyzed on the user's device; nothing is sent anywhere.
//!
//! JS usage (after scripts/build-wasm.sh):
//!   import init, { analyze_writing } from './vendor/stylometry/stylometry_wasm.js';
//!   await init();
//!   const profile = JSON.parse(analyze_writing(userWritingSample));

pub mod analyze;

pub use analyze::{analyze, StyleProfile};

/// Analyze a writing sample, returning the style profile as a JSON string.
/// Native (non-wasm) builds expose the same function so tests/tools can
/// call it without a browser.
#[cfg(target_arch = "wasm32")]
#[wasm_bindgen::prelude::wasm_bindgen]
pub fn analyze_writing(text: &str) -> String {
    analyze::analyze(text).to_json()
}

#[cfg(not(target_arch = "wasm32"))]
pub fn analyze_writing(text: &str) -> String {
    analyze::analyze(text).to_json()
}
