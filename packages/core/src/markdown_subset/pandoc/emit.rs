//! Emitters for the canonical Pandoc-like pack wire.

pub fn emit_strikethrough(text: &str) -> String {
    format!("~~{text}~~")
}

pub fn emit_subscript(text: &str) -> String {
    format!("~{text}~")
}

pub fn emit_superscript(text: &str) -> String {
    format!("^{text}^")
}

pub fn emit_smallcaps(text: &str) -> String {
    format!("[{text}]{{.smallcaps}}")
}

pub fn emit_underline_span(text: &str) -> String {
    format!("[{text}]{{.underline}}")
}

pub fn emit_math_inline(latex: &str) -> String {
    format!("${latex}$")
}

pub fn emit_math_block(latex: &str) -> String {
    let body = latex.trim();
    format!("$$\n{body}\n$$")
}

pub fn emit_citation(key: &str, locator: Option<&str>) -> String {
    match locator.map(str::trim).filter(|s| !s.is_empty()) {
        Some(loc) => format!("[@{key}, {loc}]"),
        None => format!("[@{key}]"),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn emitters_round_trip_fixture_shapes() {
        assert_eq!(emit_superscript("2"), "^2^");
        assert_eq!(emit_subscript("2"), "~2~");
        assert_eq!(emit_strikethrough("brouillon"), "~~brouillon~~");
        assert_eq!(emit_smallcaps("small caps"), "[small caps]{.smallcaps}");
        assert_eq!(emit_underline_span("underline"), "[underline]{.underline}");
        assert_eq!(emit_math_inline("E = mc^2"), "$E = mc^2$");
        assert_eq!(emit_math_block("\\int_0^1 x^2"), "$$\n\\int_0^1 x^2\n$$");
        assert_eq!(emit_citation("smith2020", None), "[@smith2020]");
        assert_eq!(
            emit_citation("smith2020", Some("p. 42")),
            "[@smith2020, p. 42]"
        );
    }
}
