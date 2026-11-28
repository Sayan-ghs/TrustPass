import { http, USE_MOCK } from '../lib/api';

export interface IssuerSignPayload {
  sha256: string;
  type: string;
  userId?: string;
}

export interface IssuerSignature {
  issuerId: string;
  issuerSig: string;
}

let mockKeyPairPromise: Promise<CryptoKeyPair> | undefined;

function getMockKeyPair(): Promise<CryptoKeyPair> {
  mockKeyPairPromise ??= crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );
  return mockKeyPairPromise;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export const issuerService = {
  async getPublicKey(): Promise<string> {
    if (!USE_MOCK) {
      const { data } = await http.get<{ publicKey: string }>('issuer/public-key');
      return data.publicKey;
    }
    const keyPair = await getMockKeyPair();
    const spki = await crypto.subtle.exportKey('spki', keyPair.publicKey);
    return toBase64(new Uint8Array(spki));
  },

  async sign(payload: IssuerSignPayload): Promise<IssuerSignature> {
    if (!USE_MOCK) {
      const { data } = await http.post<IssuerSignature>('issuer/sign', payload);
      return data;
    }
    const keyPair = await getMockKeyPair();
    const message = new TextEncoder().encode(
      JSON.stringify({ sha256: payload.sha256.toLowerCase(), type: payload.type })
    );
    const signature = await crypto.subtle.sign(
      { name: 'ECDSA', hash: 'SHA-256' },
      keyPair.privateKey,
      message
    );
    return {
      issuerId: 'mock-university',
      issuerSig: toBase64(new Uint8Array(signature)),
    };
  },
};
