//! Pure stylometry logic — no wasm, no I/O. Runs natively under
//! `cargo test` and inside the browser via the wasm-bindgen wrapper
//! in lib.rs. The writing sample never leaves the user's device.

use std::collections::HashSet;

/// Roman-Hindi / Hinglish marker words (lowercase). Deliberately common,
/// unambiguous ones; overlap with English ("main", "man") is accepted —
/// the ratio is a style signal, not a language classifier.
const HINGLISH_WORDS: &[&str] = &[
    "nahi", "hai", "hain", "main", "mera", "meri", "mere", "tu", "tum", "aap",
    "kya", "bahut", "bohot", "akela", "akeli", "thak", "gaya", "gayi", "gaye",
    "lagta", "lagti", "kyun", "kyu", "bhai", "yaar", "aaj", "kal", "dil",
    "man", "mann", "aur", "bhi", "toh", "to", "hi", "na", "mat", "kar",
    "karo", "karna", "hoga", "hogi", "tha", "thi", "raha", "rahi", "rahe",
    "chahiye", "accha", "acha", "theek", "thik", "samajh", "bol", "bolo",
    "sun", "dekho", "dekh", "zindagi", "mushkil", "dost", "log", "kuch",
    "sab", "koi", "kabhi", "phir", "abhi", "bas", "sirf", "bilkul", "shayad",
    "khud", "apna", "apni", "wala", "wali", "raat", "subah", "din", "paisa",
    "kaam", "ghar", "maa", "papa", "khush", "dukhi", "dard", "ummeed",
];

#[derive(Debug, Clone, PartialEq)]
pub struct StyleProfile {
    pub char_count: usize,
    pub word_count: usize,
    pub sentence_count: usize,
    /// Words per sentence.
    pub avg_sentence_length: f64,
    /// Characters (Unicode scalar values) per word.
    pub avg_word_length: f64,
    /// Punctuation chars / total chars, 0.0–1.0.
    pub punctuation_rate: f64,
    pub emoji_count: usize,
    /// Emoji per word.
    pub emoji_rate: f64,
    /// Hinglish marker words / total words, 0.0–1.0.
    pub hinglish_ratio: f64,
    /// Unique lowercase words / total words (type-token ratio), 0.0–1.0.
    pub vocabulary_richness: f64,
    /// '!' per sentence.
    pub exclamation_rate: f64,
    /// '?' per sentence.
    pub question_rate: f64,
    /// Uppercase letters / all letters, 0.0–1.0 (shouting signal).
    pub uppercase_ratio: f64,
}

fn is_emoji(c: char) -> bool {
    matches!(c as u32,
        0x1F300..=0x1F5FF   // misc symbols & pictographs
        | 0x1F600..=0x1F64F // emoticons
        | 0x1F680..=0x1F6FF // transport & map
        | 0x1F700..=0x1F77F // alchemical
        | 0x1F780..=0x1F7FF // geometric extended
        | 0x1F800..=0x1F8FF // supplemental arrows-C
        | 0x1F900..=0x1F9FF // supplemental symbols & pictographs
        | 0x1FA00..=0x1FA6F // chess / symbols extended-A
        | 0x1FA70..=0x1FAFF // symbols extended-A cont.
        | 0x2600..=0x26FF   // misc symbols (☀ ★ ♥ …)
        | 0x2700..=0x27BF   // dingbats (✂ ✈ …)
        | 0x1F1E6..=0x1F1FF // regional indicators (flags)
    )
}

/// Words = runs of alphanumeric chars, keeping an internal apostrophe
/// ("don't" stays one word). Returned lowercased.
fn words(text: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let chars: Vec<char> = text.chars().collect();
    for (i, &c) in chars.iter().enumerate() {
        if c.is_alphanumeric() {
            cur.extend(c.to_lowercase());
        } else if c == '\'' && !cur.is_empty()
            && chars.get(i + 1).map_or(false, |n| n.is_alphanumeric())
        {
            cur.push(c);
        } else if !cur.is_empty() {
            out.push(std::mem::take(&mut cur));
        }
    }
    if !cur.is_empty() {
        out.push(cur);
    }
    out
}

fn ratio(num: f64, den: f64) -> f64 {
    if den == 0.0 { 0.0 } else { num / den }
}

pub fn analyze(text: &str) -> StyleProfile {
    let char_count = text.chars().count();
    let ws = words(text);
    let word_count = ws.len();

    // Sentences: terminator runs (. ! ? …) count once each ("wait..." = 1),
    // par sirf jab usse pehle asal content aaya ho — shuru ke "..." ya
    // khaali line sentence nahi hai, aur "hello.\nworld" do sentence hain.
    let mut sentence_count = 0usize;
    let mut exclamations = 0usize;
    let mut questions = 0usize;
    let mut has_content = false;
    for c in text.chars() {
        match c {
            '!' => { exclamations += 1; if has_content { sentence_count += 1; has_content = false; } }
            '?' => { questions += 1; if has_content { sentence_count += 1; has_content = false; } }
            '.' | '…' | '\n' => {
                if has_content { sentence_count += 1; has_content = false; }
            }
            c if c.is_whitespace() => {}
            _ => has_content = true,
        }
    }
    if has_content {
        sentence_count += 1; // a fragment with no terminator is one sentence
    }

    let total_word_chars: usize = ws.iter().map(|w| w.chars().count()).sum();
    let punctuation = text.chars().filter(|c| c.is_ascii_punctuation()).count();
    let emoji_count = text.chars().filter(|&c| is_emoji(c)).count();
    let hinglish: HashSet<&str> = HINGLISH_WORDS.iter().copied().collect();
    let hinglish_count = ws.iter().filter(|w| hinglish.contains(w.as_str())).count();
    let unique: HashSet<&str> = ws.iter().map(|w| w.as_str()).collect();
    let letters = text.chars().filter(|c| c.is_alphabetic()).count();
    let uppercase = text.chars().filter(|c| c.is_uppercase()).count();

    StyleProfile {
        char_count,
        word_count,
        sentence_count,
        avg_sentence_length: ratio(word_count as f64, sentence_count as f64),
        avg_word_length: ratio(total_word_chars as f64, word_count as f64),
        punctuation_rate: ratio(punctuation as f64, char_count as f64),
        emoji_count,
        emoji_rate: ratio(emoji_count as f64, word_count as f64),
        hinglish_ratio: ratio(hinglish_count as f64, word_count as f64),
        vocabulary_richness: ratio(unique.len() as f64, word_count as f64),
        exclamation_rate: ratio(exclamations as f64, sentence_count as f64),
        question_rate: ratio(questions as f64, sentence_count as f64),
        uppercase_ratio: ratio(uppercase as f64, letters as f64),
    }
}

impl StyleProfile {
    /// Hand-rolled JSON (no serde dependency — smaller wasm, zero deps
    /// for native tests). Numbers are plain f64 Display output.
    pub fn to_json(&self) -> String {
        format!(
            concat!(
                "{{\"char_count\":{},\"word_count\":{},\"sentence_count\":{},",
                "\"avg_sentence_length\":{},\"avg_word_length\":{},",
                "\"punctuation_rate\":{},\"emoji_count\":{},\"emoji_rate\":{},",
                "\"hinglish_ratio\":{},\"vocabulary_richness\":{},",
                "\"exclamation_rate\":{},\"question_rate\":{},",
                "\"uppercase_ratio\":{}}}"
            ),
            self.char_count, self.word_count, self.sentence_count,
            self.avg_sentence_length, self.avg_word_length,
            self.punctuation_rate, self.emoji_count, self.emoji_rate,
            self.hinglish_ratio, self.vocabulary_richness,
            self.exclamation_rate, self.question_rate,
            self.uppercase_ratio,
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn close(a: f64, b: f64) -> bool { (a - b).abs() < 1e-9 }

    #[test]
    fn empty_text_is_all_zero() {
        let p = analyze("");
        assert_eq!(p.word_count, 0);
        assert_eq!(p.sentence_count, 0);
        assert!(close(p.avg_sentence_length, 0.0));
        assert!(close(p.hinglish_ratio, 0.0));
    }

    #[test]
    fn basic_english_sentences() {
        let p = analyze("Hello world. How are you? Great!");
        assert_eq!(p.word_count, 6);
        assert_eq!(p.sentence_count, 3);
        assert!(close(p.avg_sentence_length, 2.0));
        assert!(close(p.exclamation_rate, 1.0 / 3.0));
        assert!(close(p.question_rate, 1.0 / 3.0));
        assert!(close(p.hinglish_ratio, 0.0));
    }

    #[test]
    fn hinglish_ratio_counts_marker_words() {
        // 8 words: main, bahut, thak, gaya, hoon(not in list), yaar, aaj, nahi
        let p = analyze("main bahut thak gaya hoon yaar aaj nahi");
        assert_eq!(p.word_count, 8);
        assert_eq!(p.sentence_count, 1); // no terminator -> one sentence
        assert!(close(p.hinglish_ratio, 7.0 / 8.0));
    }

    #[test]
    fn emoji_and_punctuation() {
        let p = analyze("Wow!! 😀😀 really?");
        assert_eq!(p.emoji_count, 2);
        assert_eq!(p.word_count, 2);
        assert!(close(p.emoji_rate, 1.0));
        assert_eq!(p.sentence_count, 2); // "!!" run = one sentence end
        assert!(p.punctuation_rate > 0.0);
    }

    #[test]
    fn vocabulary_richness_is_type_token_ratio() {
        let p = analyze("the the the cat");
        assert!(close(p.vocabulary_richness, 0.5));
        let q = analyze("every word here differs");
        assert!(close(q.vocabulary_richness, 1.0));
    }

    #[test]
    fn apostrophe_stays_inside_word() {
        let p = analyze("don't give up");
        assert_eq!(p.word_count, 3);
    }

    #[test]
    fn uppercase_ratio() {
        let p = analyze("STOP shouting Please");
        // 5 uppercase (STOP + P) of 18 letters
        assert!(close(p.uppercase_ratio, 5.0 / 18.0));
    }

    #[test]
    fn sentence_count_needs_content() {
        assert_eq!(analyze("hello.\nworld").sentence_count, 2);
        assert_eq!(analyze("...hello world").sentence_count, 1);
        assert_eq!(analyze("\n\nhello\n\nworld").sentence_count, 2);
        assert_eq!(analyze("wait... really?!").sentence_count, 2);
    }

    #[test]
    fn json_shape() {
        let j = analyze("main theek hoon.").to_json();
        for key in ["\"word_count\":3", "\"avg_sentence_length\"",
                    "\"hinglish_ratio\"", "\"vocabulary_richness\"",
                    "\"emoji_rate\"", "\"exclamation_rate\"",
                    "\"question_rate\"", "\"punctuation_rate\"",
                    "\"avg_word_length\""] {
            assert!(j.contains(key), "missing {key} in {j}");
        }
        assert!(j.starts_with('{') && j.ends_with('}'));
    }
}
