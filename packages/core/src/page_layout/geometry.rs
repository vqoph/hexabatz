//! Page format presets, geometry, and preview scale.
//! Port of `packages/shared/src/page-layout/document-page-layout.ts`,
//! `document-page-typography.ts`, and `document-page-preview-scale.ts`.

use serde::{Deserialize, Serialize};

pub const DOCUMENT_PAGE_FORMAT_PRESETS: &[&str] = &["pocket", "a4", "custom"];

pub const PAGE_LAYOUT_MIN_MM: f64 = 80.0;
pub const PAGE_LAYOUT_MAX_MM: f64 = 400.0;
pub const PAGE_MARGIN_MIN_MM: f64 = 0.0;
pub const PAGE_MARGIN_MAX_MM: f64 = 200.0;
pub const PAGE_BODY_SIZE_PT_MIN: f64 = 6.0;
pub const PAGE_BODY_SIZE_PT_MAX: f64 = 24.0;

pub const CSS_PX_PER_MM: f64 = 96.0 / 25.4;
pub const CSS_PX_PER_PT: f64 = 96.0 / 72.0;
pub const PAGE_PREVIEW_TARGET_BODY_PX: f64 = 18.0;
pub const PAGE_PREVIEW_MAX_BODY_PX: f64 = 22.0;
pub const PAGE_PREVIEW_FIT_RATIO: f64 = 0.92;

pub const POCKET_CONTENT_WIDTH_MM: f64 = 82.0;
pub const A4_CONTENT_WIDTH_MM: f64 = 178.0;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DocumentPageLayout {
    pub preset: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub width_mm: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub height_mm: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub margin_top_mm: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub margin_bottom_mm: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub margin_left_mm: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub margin_right_mm: Option<f64>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub body_size_pt: Option<f64>,
}

impl Default for DocumentPageLayout {
    fn default() -> Self {
        Self {
            preset: "pocket".into(),
            width_mm: None,
            height_mm: None,
            margin_top_mm: None,
            margin_bottom_mm: None,
            margin_left_mm: None,
            margin_right_mm: None,
            body_size_pt: None,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedPageGeometry {
    pub width_mm: f64,
    pub height_mm: f64,
    pub margin_top_mm: f64,
    pub margin_bottom_mm: f64,
    pub margin_left_mm: f64,
    pub margin_right_mm: f64,
    pub content_width_mm: f64,
    pub content_height_mm: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedPageTypography {
    pub body_size_pt: f64,
    pub line_height: f64,
    pub h1_scale: f64,
    pub h2_scale: f64,
    pub h3_scale: f64,
}

const POCKET: ResolvedPageGeometry = ResolvedPageGeometry {
    width_mm: 110.0,
    height_mm: 180.0,
    margin_left_mm: 14.0,
    margin_right_mm: 14.0,
    margin_top_mm: 16.0,
    margin_bottom_mm: 18.0,
    content_width_mm: 82.0,
    content_height_mm: 146.0,
};

const A4: ResolvedPageGeometry = ResolvedPageGeometry {
    width_mm: 210.0,
    height_mm: 297.0,
    margin_left_mm: 16.0,
    margin_right_mm: 16.0,
    margin_top_mm: 18.0,
    margin_bottom_mm: 20.0,
    content_width_mm: 178.0,
    content_height_mm: 259.0,
};

fn clamp(value: f64, min: f64, max: f64) -> f64 {
    value.max(min).min(max)
}

fn optional_dimension_mm(value: Option<f64>) -> Option<f64> {
    value
        .filter(|v| v.is_finite())
        .map(|v| clamp(v.round(), PAGE_LAYOUT_MIN_MM, PAGE_LAYOUT_MAX_MM))
}

fn optional_margin_mm(value: Option<f64>) -> Option<f64> {
    value
        .filter(|v| v.is_finite())
        .map(|v| clamp(v.round(), PAGE_MARGIN_MIN_MM, PAGE_MARGIN_MAX_MM))
}

fn optional_body_size_pt(value: Option<f64>) -> Option<f64> {
    value.filter(|v| v.is_finite()).map(|v| {
        let rounded = (v * 10.0).round() / 10.0;
        clamp(rounded, PAGE_BODY_SIZE_PT_MIN, PAGE_BODY_SIZE_PT_MAX)
    })
}

fn is_preset(value: &str) -> bool {
    DOCUMENT_PAGE_FORMAT_PRESETS.contains(&value)
}

/// Resolve raw JSON / object into a validated layout (defaults to pocket).
pub fn resolve_document_page_layout(raw: &serde_json::Value) -> DocumentPageLayout {
    let Some(obj) = raw.as_object() else {
        return DocumentPageLayout::default();
    };
    let Some(preset) = obj.get("preset").and_then(|v| v.as_str()) else {
        return DocumentPageLayout::default();
    };
    if !is_preset(preset) {
        return DocumentPageLayout::default();
    }

    let mut layout = DocumentPageLayout {
        preset: preset.to_string(),
        ..DocumentPageLayout::default()
    };

    if preset == "custom" {
        layout.width_mm = optional_dimension_mm(obj.get("widthMm").and_then(|v| v.as_f64()));
        layout.height_mm = optional_dimension_mm(obj.get("heightMm").and_then(|v| v.as_f64()));
        layout.margin_top_mm = optional_margin_mm(obj.get("marginTopMm").and_then(|v| v.as_f64()));
        layout.margin_bottom_mm =
            optional_margin_mm(obj.get("marginBottomMm").and_then(|v| v.as_f64()));
        layout.margin_left_mm =
            optional_margin_mm(obj.get("marginLeftMm").and_then(|v| v.as_f64()));
        layout.margin_right_mm =
            optional_margin_mm(obj.get("marginRightMm").and_then(|v| v.as_f64()));
    }

    layout.body_size_pt = optional_body_size_pt(obj.get("bodySizePt").and_then(|v| v.as_f64()));
    layout
}

pub fn resolve_document_page_layout_json(input_json: &str) -> String {
    let raw: serde_json::Value =
        serde_json::from_str(input_json).unwrap_or(serde_json::Value::Null);
    serde_json::to_string(&resolve_document_page_layout(&raw))
        .unwrap_or_else(|_| r#"{"preset":"pocket"}"#.into())
}

pub fn resolve_page_geometry(layout: &DocumentPageLayout) -> ResolvedPageGeometry {
    let resolved = resolve_document_page_layout(
        &serde_json::to_value(layout).unwrap_or(serde_json::Value::Null),
    );

    let mut geo = match resolved.preset.as_str() {
        "a4" => A4,
        "custom" => ResolvedPageGeometry {
            width_mm: resolved.width_mm.unwrap_or(POCKET.width_mm),
            height_mm: resolved.height_mm.unwrap_or(POCKET.height_mm),
            margin_top_mm: resolved.margin_top_mm.unwrap_or(POCKET.margin_top_mm),
            margin_bottom_mm: resolved
                .margin_bottom_mm
                .unwrap_or(POCKET.margin_bottom_mm),
            margin_left_mm: resolved.margin_left_mm.unwrap_or(POCKET.margin_left_mm),
            margin_right_mm: resolved
                .margin_right_mm
                .unwrap_or(POCKET.margin_right_mm),
            content_width_mm: 0.0,
            content_height_mm: 0.0,
        },
        _ => POCKET,
    };

    geo.content_width_mm = geo.width_mm - geo.margin_left_mm - geo.margin_right_mm;
    geo.content_height_mm = geo.height_mm - geo.margin_top_mm - geo.margin_bottom_mm;
    geo
}

pub fn resolve_page_geometry_json(layout_json: &str) -> String {
    let layout: DocumentPageLayout =
        serde_json::from_str(layout_json).unwrap_or_default();
    serde_json::to_string(&resolve_page_geometry(&layout))
        .unwrap_or_else(|_| "{}".into())
}

fn interpolate_body_size_pt(content_width_mm: f64) -> f64 {
    let span = A4_CONTENT_WIDTH_MM - POCKET_CONTENT_WIDTH_MM;
    let t = ((content_width_mm - POCKET_CONTENT_WIDTH_MM) / span).clamp(0.0, 1.0);
    let pt = 9.0 + t * (11.0 - 9.0);
    (pt * 10.0).round() / 10.0
}

fn clamp_body_size_pt(value: f64) -> f64 {
    clamp((value * 10.0).round() / 10.0, PAGE_BODY_SIZE_PT_MIN, PAGE_BODY_SIZE_PT_MAX)
}

fn default_body_size_pt(layout: &DocumentPageLayout) -> f64 {
    match layout.preset.as_str() {
        "pocket" => 9.0,
        "a4" => 11.0,
        _ => interpolate_body_size_pt(resolve_page_geometry(layout).content_width_mm),
    }
}

pub fn resolve_page_typography(layout: &DocumentPageLayout) -> ResolvedPageTypography {
    let resolved = resolve_document_page_layout(
        &serde_json::to_value(layout).unwrap_or(serde_json::Value::Null),
    );
    let body_size_pt = resolved
        .body_size_pt
        .map(clamp_body_size_pt)
        .unwrap_or_else(|| default_body_size_pt(&resolved));
    ResolvedPageTypography {
        body_size_pt,
        line_height: 1.4,
        h1_scale: 1.5,
        h2_scale: 1.25,
        h3_scale: 1.1,
    }
}

pub fn resolve_page_typography_json(layout_json: &str) -> String {
    let layout: DocumentPageLayout =
        serde_json::from_str(layout_json).unwrap_or_default();
    serde_json::to_string(&resolve_page_typography(&layout))
        .unwrap_or_else(|_| "{}".into())
}

pub fn resolve_page_preview_scale(layout: &DocumentPageLayout, available_width_px: Option<f64>) -> f64 {
    let geometry = resolve_page_geometry(layout);
    let typography = resolve_page_typography(layout);
    let natural_body_px = typography.body_size_pt * CSS_PX_PER_PT;
    let natural_width_px = geometry.width_mm * CSS_PX_PER_MM;

    if natural_body_px <= 0.0 || natural_width_px <= 0.0 {
        return 1.0;
    }

    let readable_scale = PAGE_PREVIEW_TARGET_BODY_PX / natural_body_px;
    let max_scale = PAGE_PREVIEW_MAX_BODY_PX / natural_body_px;

    let mut scale = readable_scale;
    if let Some(available) = available_width_px.filter(|v| v.is_finite() && *v > 0.0) {
        let fit_scale = (available * PAGE_PREVIEW_FIT_RATIO) / natural_width_px;
        scale = fit_scale.max(readable_scale).min(max_scale);
    }

    (scale * 1000.0).round() / 1000.0
}

pub fn resolve_page_preview_scale_json(
    layout_json: &str,
    available_width_px: Option<f64>,
) -> f64 {
    let layout: DocumentPageLayout =
        serde_json::from_str(layout_json).unwrap_or_default();
    resolve_page_preview_scale(&layout, available_width_px)
}

fn round2(value: f64) -> f64 {
    (value * 100.0).round() / 100.0
}

pub(crate) fn mm_to_preview_px(mm: f64, scale: f64) -> f64 {
    round2(mm * CSS_PX_PER_MM * scale)
}

pub(crate) fn pt_to_preview_px(pt: f64, scale: f64) -> f64 {
    round2(pt * CSS_PX_PER_PT * scale)
}

/// Destination page geometry in screen/preview px (web CSS vars / iOS folio chrome).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ResolvedPagePreviewGeometry {
    pub scale: f64,
    pub page_width_px: f64,
    pub page_height_px: f64,
    pub margin_top_px: f64,
    pub margin_bottom_px: f64,
    pub margin_left_px: f64,
    pub margin_right_px: f64,
    pub content_width_px: f64,
    pub content_height_px: f64,
    pub body_size_px: f64,
}

pub fn resolve_page_preview_geometry(
    layout: &DocumentPageLayout,
    available_width_px: Option<f64>,
) -> ResolvedPagePreviewGeometry {
    let geometry = resolve_page_geometry(layout);
    let typography = resolve_page_typography(layout);
    let scale = resolve_page_preview_scale(layout, available_width_px);
    let page_width_px = mm_to_preview_px(geometry.width_mm, scale);
    let page_height_px = mm_to_preview_px(geometry.height_mm, scale);
    let margin_top_px = mm_to_preview_px(geometry.margin_top_mm, scale);
    let margin_bottom_px = mm_to_preview_px(geometry.margin_bottom_mm, scale);
    let margin_left_px = mm_to_preview_px(geometry.margin_left_mm, scale);
    let margin_right_px = mm_to_preview_px(geometry.margin_right_mm, scale);
    ResolvedPagePreviewGeometry {
        scale,
        page_width_px,
        page_height_px,
        margin_top_px,
        margin_bottom_px,
        margin_left_px,
        margin_right_px,
        content_width_px: round2(page_width_px - margin_left_px - margin_right_px),
        content_height_px: round2(page_height_px - margin_top_px - margin_bottom_px),
        body_size_px: pt_to_preview_px(typography.body_size_pt, scale),
    }
}

pub fn resolve_page_preview_geometry_json(
    layout_json: &str,
    available_width_px: Option<f64>,
) -> String {
    let layout: DocumentPageLayout =
        serde_json::from_str(layout_json).unwrap_or_default();
    serde_json::to_string(&resolve_page_preview_geometry(
        &layout,
        available_width_px,
    ))
    .unwrap_or_else(|_| "{}".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pocket_preview_geometry_targets_18px_body() {
        let layout = DocumentPageLayout::default();
        let preview = resolve_page_preview_geometry(&layout, None);
        assert!((preview.body_size_px - 18.0).abs() < 0.05);
        assert!(preview.content_width_px > 0.0);
        assert!(preview.content_height_px > 0.0);
    }
}
