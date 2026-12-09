import { createHash } from 'node:crypto';

/** RFC 4122 URL namespace — used to derive stable fixture document ids. */
export const FIXTURE_UUID_NAMESPACE = '6ba7b811-9dad-11d1-80b4-00c04fd430c8';

function namespaceBytes(uuid: string): Buffer {
  return Buffer.from(uuid.replace(/-/g, ''), 'hex');
}

/** UUID v5 of `hexabatz:fixture:${stem}` (stable across re-seeds). */
export function stableFixtureId(stem: string): string {
  const hash = createHash('sha1')
    .update(namespaceBytes(FIXTURE_UUID_NAMESPACE))
    .update(`hexabatz:fixture:${stem}`)
    .digest();
  hash[6] = (hash[6]! & 0x0f) | 0x50;
  hash[8] = (hash[8]! & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}
