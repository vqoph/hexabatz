import type { CodexKeyword } from 'ts-shared';
import { eng, fra } from 'stopword';
import { newStemmer } from 'snowball-stemmers';
// CJS entry — Nest runs as CommonJS
// eslint-disable-next-line @typescript-eslint/no-require-imports
const rakeGenerate = require('node-rake/app.js').generate as (
  content: string,
  opts?: { stopwords?: string[] },
) => string[];

const englishStemmer = newStemmer('english');
const frenchStemmer = newStemmer('french');

const WORD_RE = /\b([0-9a-zàâäéèêëïîôùûüçœæ']+)\b/gi;

const RAKE_STOPWORDS = [...new Set([...eng, ...fra].map((w) => w.toLowerCase()))];

function pickStemmer(token: string) {
  return /[àâäéèêëïîôùûüçœæ]/i.test(token) ? frenchStemmer : englishStemmer;
}

function recordSurface(
  surfaceByStem: Map<string, Map<string, number>>,
  token: string,
  stem: string,
): void {
  const surface = token.toLowerCase();
  let bucket = surfaceByStem.get(stem);
  if (!bucket) {
    bucket = new Map();
    surfaceByStem.set(stem, bucket);
  }
  bucket.set(surface, (bucket.get(surface) ?? 0) + 1);
}

function bestSurfaceForStem(stem: string, surfaceByStem: Map<string, Map<string, number>>): string {
  const bucket = surfaceByStem.get(stem.toLowerCase());
  if (!bucket || bucket.size === 0) return stem;
  let best = stem;
  let bestCount = -1;
  for (const [surface, count] of bucket) {
    if (count > bestCount) {
      bestCount = count;
      best = surface;
    }
  }
  return best;
}

function stemPreservingLayout(
  text: string,
  surfaceByStem: Map<string, Map<string, number>>,
): string {
  return text.replace(WORD_RE, (match) => {
    const stem = pickStemmer(match).stem(match.toLowerCase());
    recordSurface(surfaceByStem, match, stem);
    return stem;
  });
}

function phraseToSurfaceLabel(
  phrase: string,
  surfaceByStem: Map<string, Map<string, number>>,
): string {
  const words = phrase.match(WORD_RE) ?? [];
  if (words.length === 0) return phrase.trim();
  return words.map((w) => bestSurfaceForStem(w.toLowerCase(), surfaceByStem)).join(' ');
}

function cleanForExtraction(text: string): string {
  return text
    .replace(/[#>*_`~\[\](){}|\\]/g, ' ')
    .replace(/-{2,}/g, ' ')
    .replace(/—|–|·|•/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * RAKE keyword extraction with EN+FR stopwords and Snowball stemming (API-only).
 */
export function extractRakeKeywords(text: string, top = 40): CodexKeyword[] {
  const cleaned = cleanForExtraction(text);
  if (!cleaned) return [];

  const surfaceByStem = new Map<string, Map<string, number>>();
  const stemmed = stemPreservingLayout(cleaned, surfaceByStem);
  let phrases: string[];
  try {
    phrases = rakeGenerate(stemmed, { stopwords: RAKE_STOPWORDS });
  } catch {
    // node-rake throws on empty or punctuation-only phrase segments
    return [];
  }
  if (phrases.length === 0) return [];

  const maxRank = phrases.length;
  const out: CodexKeyword[] = [];

  for (let i = 0; i < phrases.length && out.length < top; i++) {
    const raw = phrases[i]!.trim();
    if (!raw) continue;
    const term = phraseToSurfaceLabel(raw, surfaceByStem);
    if (!term) continue;
    const score = (maxRank - i) / maxRank;
    out.push({ term, score });
  }

  return out;
}
