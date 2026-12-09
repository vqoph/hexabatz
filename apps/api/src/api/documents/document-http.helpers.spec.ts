import {
  ACTOR_CLIENT_ID_MAX_LENGTH,
  parseActorClientIdHeader,
  parseIfMatchRevision,
} from './document-http.helpers';

describe('parseActorClientIdHeader', () => {
  it('accepts UUID-like and opaque short ids', () => {
    expect(parseActorClientIdHeader('550e8400-e29b-41d4-a716-446655440000')).toBe(
      '550e8400-e29b-41d4-a716-446655440000',
    );
    expect(parseActorClientIdHeader('  tab-a  ')).toBe('tab-a');
  });

  it('ignores missing, empty, too long, or non-printable values', () => {
    expect(parseActorClientIdHeader(undefined)).toBeUndefined();
    expect(parseActorClientIdHeader('')).toBeUndefined();
    expect(parseActorClientIdHeader('   ')).toBeUndefined();
    expect(parseActorClientIdHeader('has space')).toBeUndefined();
    expect(parseActorClientIdHeader('a'.repeat(ACTOR_CLIENT_ID_MAX_LENGTH + 1))).toBeUndefined();
  });
});

describe('parseIfMatchRevision', () => {
  it('parses plain and quoted ETags', () => {
    expect(parseIfMatchRevision('3')).toBe(3);
    expect(parseIfMatchRevision('"7"')).toBe(7);
  });
});
