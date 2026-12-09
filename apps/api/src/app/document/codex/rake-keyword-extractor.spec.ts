import { extractRakeKeywords } from './rake-keyword-extractor';

describe('extractRakeKeywords', () => {
  it('skips dash runs and short noise in prose', () => {
    const terms = extractRakeKeywords(
      'He was there -- the ancient harbor ledger records every ship.',
      20,
    ).map((k) => k.term.toLowerCase());
    expect(terms).not.toContain('--');
    expect(terms).not.toContain('was');
    expect(terms.some((t) => t.includes('harbor') || t.includes('ledger'))).toBe(true);
  });

  it('omits dash-only junk from cleaned input', () => {
    const terms = extractRakeKeywords('The harbor -- ledger records ships and captains.', 20);
    expect(terms.some((t) => /^-+$/.test(t.term))).toBe(false);
  });
});
