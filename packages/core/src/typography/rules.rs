//! Display-only editorial typography for visual editors.
//! Port of `packages/shared/src/typography/document-typography-rules.ts`.

use regex::Regex;
use std::sync::OnceLock;

const NNBSP: char = '\u{202F}';
const NBSP: char = '\u{00A0}';
const THIN_SPACE: char = '\u{2009}';
const HAIR_SPACE: char = '\u{200A}';

const LEFT_DOUBLE: char = '\u{201C}';
const RIGHT_DOUBLE: char = '\u{201D}';
const LEFT_SINGLE: char = '\u{2018}';
const RIGHT_SINGLE: char = '\u{2019}';

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TypographyLocale {
    Fr,
    En,
}

pub fn resolve_typography_locale(language: Option<&str>) -> TypographyLocale {
    let Some(raw) = language else {
        return TypographyLocale::En;
    };
    let normalized = raw.trim().to_lowercase().replace('_', "-");
    if normalized == "fr" || normalized.starts_with("fr-") {
        TypographyLocale::Fr
    } else {
        TypographyLocale::En
    }
}

fn typographic_space_re() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(&format!(
            "[{}{}{}{}]",
            NBSP, NNBSP, THIN_SPACE, HAIR_SPACE
        ))
        .unwrap()
    })
}

fn optional_space_re_src() -> String {
    format!("[ {}{}{}{}]*", NBSP, NNBSP, THIN_SPACE, HAIR_SPACE)
}

pub fn apply_document_typography(text: &str, locale: TypographyLocale) -> String {
    if text.is_empty() {
        return text.to_string();
    }
    let wire = strip_typography_to_wire(text);
    match locale {
        TypographyLocale::Fr => apply_french(&wire),
        TypographyLocale::En => apply_english(&wire),
    }
}

pub fn strip_typography_to_wire(text: &str) -> String {
    if text.is_empty() {
        return text.to_string();
    }
    let opt = optional_space_re_src();
    let mut result = text.to_string();
    let re_open = Regex::new(&format!("«{opt}")).unwrap();
    result = re_open.replace_all(&result, "\"").into_owned();
    let re_close = Regex::new(&format!("{opt}»")).unwrap();
    result = re_close.replace_all(&result, "\"").into_owned();
    let re_double = Regex::new(&format!("[{LEFT_DOUBLE}{RIGHT_DOUBLE}]")).unwrap();
    result = re_double.replace_all(&result, "\"").into_owned();
    let re_single = Regex::new(&format!(
        "[{LEFT_SINGLE}{RIGHT_SINGLE}\u{2039}\u{203A}]"
    ))
    .unwrap();
    result = re_single.replace_all(&result, "'").into_owned();
    result = typographic_space_re()
        .replace_all(&result, " ")
        .into_owned();
    result
}

fn is_french_punct_boundary(next: Option<char>) -> bool {
    match next {
        None => true,
        Some(c) if c.is_whitespace() => true,
        Some(c) => "?!.,;:»\"'”’)]}".contains(c),
    }
}

fn replace_french_punct(text: &str, pattern: &str, space: char) -> String {
    let re = Regex::new(pattern).unwrap();
    let mut out = String::new();
    let mut last = 0usize;
    for caps in re.captures_iter(text) {
        let full = caps.get(0).unwrap();
        let punct = caps.get(1).map(|m| m.as_str()).unwrap_or("");
        let next = text[full.end()..].chars().next();
        out.push_str(&text[last..full.start()]);
        if is_french_punct_boundary(next) {
            out.push(space);
            out.push_str(punct);
        } else {
            out.push_str(full.as_str());
        }
        last = full.end();
    }
    out.push_str(&text[last..]);
    out
}

fn apply_french(text: &str) -> String {
    let space_chars = format!("[ {}{}{}{}]", NBSP, NNBSP, THIN_SPACE, HAIR_SPACE);
    let mut result = convert_french_quotes(text);
    result = replace_french_punct(
        &result,
        &format!("{space_chars}*([?!]+)"),
        NNBSP,
    );
    result = replace_french_punct(&result, &format!("{space_chars}*(;)"), NNBSP);
    result = replace_french_punct(&result, &format!("{space_chars}*(:)"), NBSP);
    result = replace_french_punct(&result, &format!("{space_chars}*(%)"), NNBSP);
    let re_open = Regex::new(&format!("«{space_chars}*")).unwrap();
    result = re_open
        .replace_all(&result, format!("«{NNBSP}"))
        .into_owned();
    let re_close = Regex::new(&format!("{space_chars}*»")).unwrap();
    result = re_close
        .replace_all(&result, format!("{NNBSP}»"))
        .into_owned();
    result
}

fn convert_french_quotes(text: &str) -> String {
    let mut output = String::new();
    let mut in_quote = false;
    for ch in text.chars() {
        if ch == '«' || ch == LEFT_DOUBLE {
            output.push('«');
            in_quote = true;
            continue;
        }
        if ch == '»' || ch == RIGHT_DOUBLE {
            output.push('»');
            in_quote = false;
            continue;
        }
        if ch == '"' {
            output.push(if in_quote { '»' } else { '«' });
            in_quote = !in_quote;
            continue;
        }
        output.push(ch);
    }
    output
}

fn apply_english(text: &str) -> String {
    convert_english_quotes(text)
}

fn is_word_char(c: char) -> bool {
    c.is_alphanumeric()
}

fn is_apostrophe_context(prev: Option<char>, next: Option<char>) -> bool {
    match prev {
        Some(p) if is_word_char(p) => match next {
            None => true,
            Some(n) if is_word_char(n) => true,
            _ => false,
        },
        _ => false,
    }
}

fn convert_english_quotes(text: &str) -> String {
    let chars: Vec<char> = text.chars().collect();
    let mut output = String::new();
    let mut in_double = false;
    let mut in_single = false;
    for (index, &ch) in chars.iter().enumerate() {
        let prev = output.chars().last();
        let next = chars.get(index + 1).copied();

        if ch == LEFT_DOUBLE || ch == RIGHT_DOUBLE {
            output.push(if ch == RIGHT_DOUBLE {
                RIGHT_DOUBLE
            } else {
                LEFT_DOUBLE
            });
            in_double = ch == LEFT_DOUBLE;
            continue;
        }
        if ch == '"' {
            output.push(if in_double {
                RIGHT_DOUBLE
            } else {
                LEFT_DOUBLE
            });
            in_double = !in_double;
            continue;
        }
        if ch == LEFT_SINGLE || ch == RIGHT_SINGLE {
            if is_apostrophe_context(prev, next) || ch == RIGHT_SINGLE {
                output.push(RIGHT_SINGLE);
            } else {
                output.push(LEFT_SINGLE);
                in_single = true;
            }
            continue;
        }
        if ch == '\'' {
            if is_apostrophe_context(prev, next) {
                output.push(RIGHT_SINGLE);
                continue;
            }
            output.push(if in_single {
                RIGHT_SINGLE
            } else {
                LEFT_SINGLE
            });
            in_single = !in_single;
            continue;
        }
        output.push(ch);
    }
    output
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn french_quotes_and_punct() {
        let out = apply_document_typography(r#"Bonjour "ami" !"#, TypographyLocale::Fr);
        assert!(out.contains('«'));
        assert!(out.contains('»'));
        assert!(out.contains(NNBSP));
    }

    #[test]
    fn strip_round_trip() {
        let applied = apply_document_typography(r#""Hello""#, TypographyLocale::En);
        let wire = strip_typography_to_wire(&applied);
        assert_eq!(wire, r#""Hello""#);
    }
}
