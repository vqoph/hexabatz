import {
  deserializeGoogleDriveDocumentMeta,
  mergeStoredMetaIntoExchangeMeta,
  serializeGoogleDriveDocumentMeta,
  stripGoogleDriveDocumentMetaKeys,
} from './google-drive-exchange-meta';

describe('google-drive-exchange-meta', () => {
  it('round-trips editorAddons under compact key e', () => {
    const props = serializeGoogleDriveDocumentMeta({
      editorAddons: { math: true },
    });
    expect(deserializeGoogleDriveDocumentMeta(props)).toEqual({
      editorAddons: { math: true },
    });
  });

  it('round-trips typography and pageLayout in a single chunk', () => {
    const props = serializeGoogleDriveDocumentMeta({
      typography: 'source-serif-4',
      pageLayout: { preset: 'a4', bodySizePt: 11 },
      documentType: 'poem',
    });
    expect(Object.keys(props)).toEqual(['mtMeta0']);
    const restored = deserializeGoogleDriveDocumentMeta(props);
    expect(restored).toEqual({
      typography: 'source-serif-4',
      pageLayout: { preset: 'a4', bodySizePt: 11 },
      documentType: 'poem',
    });
  });

  it('chunks large custom page layouts across appProperties', () => {
    const props = serializeGoogleDriveDocumentMeta({
      pageLayout: {
        preset: 'custom',
        widthMm: 148,
        heightMm: 210,
        marginTopMm: 20,
        marginBottomMm: 20,
        marginLeftMm: 18,
        marginRightMm: 18,
        bodySizePt: 10,
      },
    });
    expect(Object.keys(props).length).toBeGreaterThan(1);
    const joined = Object.keys(props)
      .sort((a, b) => Number(a.slice(6)) - Number(b.slice(6)))
      .map((k) => props[k])
      .join('');
    expect(joined.length).toBeGreaterThan(124);
    expect(deserializeGoogleDriveDocumentMeta(props)?.pageLayout).toEqual({
      preset: 'custom',
      widthMm: 148,
      heightMm: 210,
      marginTopMm: 20,
      marginBottomMm: 20,
      marginLeftMm: 18,
      marginRightMm: 18,
      bodySizePt: 10,
    });
  });

  it('mergeStoredMetaIntoExchangeMeta fills missing IR meta from Drive', () => {
    const merged = mergeStoredMetaIntoExchangeMeta(
      { title: 'Doc' },
      { pageLayout: { preset: 'pocket' }, typography: 'literata' },
    );
    expect(merged).toEqual({
      title: 'Doc',
      pageLayout: { preset: 'pocket' },
      typography: 'literata',
    });
  });

  it('stripGoogleDriveDocumentMetaKeys preserves unrelated app properties', () => {
    expect(
      stripGoogleDriveDocumentMetaKeys({
        mtMeta0: 'x',
        other: 'keep',
      }),
    ).toEqual({ other: 'keep' });
  });
});
