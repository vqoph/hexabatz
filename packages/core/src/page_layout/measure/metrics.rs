//! Injected font advances and width measurers.

use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Per-font advance dictionary (serde camelCase). No kerning in V1.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FontAdvanceMetrics {
    pub id: String,
    pub units_per_em: f64,
    /// Glyph advances in font units, keyed by single-character strings.
    pub advances: HashMap<String, f64>,
    pub fallback_advance: f64,
    /// JetBrains Mono advances for code layout (required once all consumers wire code metrics).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub code_metrics: Option<FontAdvanceMetricsTable>,
}

/// Same shape as body metrics — nested under `codeMetrics` in the injected JSON.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct FontAdvanceMetricsTable {
    pub id: String,
    pub units_per_em: f64,
    pub advances: HashMap<String, f64>,
    pub fallback_advance: f64,
}

impl FontAdvanceMetricsTable {
    pub fn to_advance_metrics(&self) -> FontAdvanceMetrics {
        FontAdvanceMetrics {
            id: self.id.clone(),
            units_per_em: self.units_per_em,
            advances: self.advances.clone(),
            fallback_advance: self.fallback_advance,
            code_metrics: None,
        }
    }
}

impl FontAdvanceMetrics {
    pub fn from_json(json: &str) -> Result<Self, String> {
        serde_json::from_str(json).map_err(|e| e.to_string())
    }

    pub fn require_code_metrics(&self) -> Result<FontAdvanceMetrics, String> {
        self.code_metrics
            .as_ref()
            .map(FontAdvanceMetricsTable::to_advance_metrics)
            .ok_or_else(|| {
                format!(
                    "missing codeMetrics in font advance payload for typography {:?}",
                    self.id
                )
            })
    }

    pub fn resolve_code_metrics(&self) -> FontAdvanceMetrics {
        self.code_metrics
            .as_ref()
            .map(FontAdvanceMetricsTable::to_advance_metrics)
            .unwrap_or_else(|| FontAdvanceMetrics {
                id: self.id.clone(),
                units_per_em: self.units_per_em,
                advances: self.advances.clone(),
                fallback_advance: self.fallback_advance,
                code_metrics: None,
            })
    }
}

/// Width measurer: sum of advances / unitsPerEm × sizePx.
pub trait TextMeasurer {
    fn width_of(&self, text: &str, size_px: f64) -> f64;
}

/// Table-backed measurer from injected [`FontAdvanceMetrics`].
#[derive(Debug, Clone)]
pub struct TableMeasurer {
    metrics: FontAdvanceMetrics,
}

impl TableMeasurer {
    pub fn new(metrics: FontAdvanceMetrics) -> Self {
        Self { metrics }
    }

    pub fn from_json(json: &str) -> Result<Self, String> {
        Ok(Self::new(FontAdvanceMetrics::from_json(json)?))
    }

    pub fn typography_id(&self) -> &str {
        &self.metrics.id
    }
}

impl TextMeasurer for TableMeasurer {
    fn width_of(&self, text: &str, size_px: f64) -> f64 {
        if !(size_px > 0.0) || text.is_empty() {
            return 0.0;
        }
        let units = self.metrics.units_per_em;
        if !(units > 0.0) {
            return 0.0;
        }
        let mut sum = 0.0_f64;
        let mut buf = [0u8; 4];
        for ch in text.chars() {
            let key = ch.encode_utf8(&mut buf);
            sum += self
                .metrics
                .advances
                .get(key)
                .copied()
                .unwrap_or(self.metrics.fallback_advance);
        }
        (sum / units) * size_px
    }
}

/// Monospace-style average advance (tests / offline without a metrics dict).
#[derive(Debug, Clone)]
pub struct SimpleGreedyMeasurer {
    /// Average advance width as a fraction of `size_px` (≈0.5 for proportional).
    pub avg_advance: f64,
}

impl Default for SimpleGreedyMeasurer {
    fn default() -> Self {
        Self { avg_advance: 0.5 }
    }
}

impl TextMeasurer for SimpleGreedyMeasurer {
    fn width_of(&self, text: &str, size_px: f64) -> f64 {
        text.chars().count() as f64 * size_px * self.avg_advance
    }
}
