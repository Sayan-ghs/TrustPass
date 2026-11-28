import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign as cryptoSign,
  verify as cryptoVerify
} from 'node:crypto';
import { env } from '../config/env.js';

function normalizePem(value) {
  return value.replace(/\\n/g, '\n');
}

function createIssuerKeyPair() {
  const privatePem = env.ISSUER_PRIVATE_KEY_PEM.trim();
  const publicPem = env.ISSUER_PUBLIC_KEY_PEM.trim();

  if (!privatePem && !publicPem) {
    console.warn(
      'Issuer PEM keys are not configured; generated an in-memory demo key pair. '
      + 'Signatures from this process will not verify after a restart.'
    );
    return generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  }

  if (!privatePem || !publicPem) {
    throw new Error('ISSUER_PRIVATE_KEY_PEM and ISSUER_PUBLIC_KEY_PEM must both be configured');
  }

  const privateKey = createPrivateKey(normalizePem(privatePem));
  const publicKey = createPublicKey(normalizePem(publicPem));
  if (
    privateKey.asymmetricKeyType !== 'ec'
    || publicKey.asymmetricKeyType !== 'ec'
    || privateKey.asymmetricKeyDetails?.namedCurve !== 'prime256v1'
    || publicKey.asymmetricKeyDetails?.namedCurve !== 'prime256v1'
  ) {
    throw new Error('Issuer keys must be an ECDSA P-256 key pair');
  }

  const challenge = Buffer.from('TrustPass issuer key pair validation');
  const signature = cryptoSign('sha256', challenge, privateKey);
  if (!cryptoVerify('sha256', challenge, publicKey, signature)) {
    throw new Error('ISSUER_PRIVATE_KEY_PEM does not match ISSUER_PUBLIC_KEY_PEM');
  }

  return { privateKey, publicKey };
}

const issuerKeyPair = createIssuerKeyPair();

export function getIssuerPublicKeyPem() {
  return issuerKeyPair.publicKey.export({ type: 'spki', format: 'pem' });
}

export function signDocumentHash(sha256) {
  const signature = cryptoSign(
    'sha256',
    Buffer.from(sha256, 'hex'),
    issuerKeyPair.privateKey
  );
  return signature.toString('base64');
}
