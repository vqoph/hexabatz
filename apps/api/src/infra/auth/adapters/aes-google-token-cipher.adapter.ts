import { Injectable } from '@nestjs/common';
import { GoogleTokenCipherPort } from '@/app/auth/ports/google-token-cipher.port';
import { AuthConfigPort } from '@/app/auth/ports/auth-config.port';
import { TokenEncryption } from '../token-encryption';

@Injectable()
export class AesGoogleTokenCipherAdapter extends GoogleTokenCipherPort {
  private readonly encryption: TokenEncryption;

  constructor(config: AuthConfigPort) {
    super();
    this.encryption = new TokenEncryption(config.getGoogleTokenEncryptionKey());
  }

  encrypt(plaintext: string): string {
    return this.encryption.encrypt(plaintext);
  }

  decrypt(ciphertext: string): string {
    return this.encryption.decrypt(ciphertext);
  }
}
