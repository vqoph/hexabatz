import { TokenEncryption } from './token-encryption';

describe('TokenEncryption', () => {
  it('round-trips plaintext with GCM auth tag', () => {
    const encryption = new TokenEncryption('test-encryption-secret');
    const plaintext = 'refresh-token-value';
    const ciphertext = encryption.encrypt(plaintext);
    expect(encryption.decrypt(ciphertext)).toBe(plaintext);
  });

  it('rejects truncated ciphertext', () => {
    const encryption = new TokenEncryption('test-encryption-secret');
    expect(() => encryption.decrypt(Buffer.from('short').toString('base64'))).toThrow(
      'Invalid encrypted token payload',
    );
  });
});
