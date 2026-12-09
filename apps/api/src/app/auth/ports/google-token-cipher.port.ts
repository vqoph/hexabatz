/** Encrypt/decrypt Google OAuth refresh tokens at rest. */
export abstract class GoogleTokenCipherPort {
  abstract encrypt(plaintext: string): string;
  abstract decrypt(ciphertext: string): string;
}
