# stylometry-wasm

JIKO's writing-style analyzer, in Rust → WebAssembly. Runs in the
browser: the writing sample never leaves the user's device.

Export: `analyze_writing(text) -> String` (JSON style profile) with
`avg_sentence_length`, `avg_word_length`, `punctuation_rate`,
`emoji_count`/`emoji_rate`, `hinglish_ratio`, `vocabulary_richness`
(type-token ratio), `exclamation_rate`, `question_rate`,
`uppercase_ratio`, plus char/word/sentence counts.

Pure logic lives in `src/analyze.rs` (no wasm deps), so native tests
need no downloads:

```sh
cargo test
```

Build for the website (outputs `website/vendor/stylometry/`):

```sh
../../scripts/build-wasm.sh
```

JS usage:

```js
import init, { analyze_writing } from './vendor/stylometry/stylometry_wasm.js';
await init();
const profile = JSON.parse(analyze_writing(writingSample));
```
