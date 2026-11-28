import type { MerkleProofNode } from '../types';

/**
 * Browser-native Web Crypto utilities for TrustPass.
 * Zero plaintext leaves the device: files are hashed, AES-GCM encrypted,
 * committed into a SHA-256 Merkle tree, wrapped with a PIN-derived key,
 * and signed with an ECDSA P-256 keypair.
 */

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function bytesToHex(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToBase64(buffer: ArrayBuffer | Uint8Array): string {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function toArrayBuffer(input: File | Blob | string | ArrayBuffer | Uint8Array): Promise<ArrayBuffer> {
  if (input instanceof ArrayBuffer) return input;
  if (input instanceof Uint8Array) {
    return input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength) as ArrayBuffer;
  }
  if (typeof input === 'string') {
    const encoded = textEncoder.encode(input);
    return encoded.buffer.slice(encoded.byteOffset, encoded.byteOffset + encoded.byteLength) as ArrayBuffer;
  }
  return await input.arrayBuffer();
}

/** SHA-256 digest of a File, Blob, string, or ArrayBuffer -> lowercase hex string. */
export async function hash(input: File | Blob | string | ArrayBuffer | Uint8Array): Promise<string> {
  const buf = await toArrayBuffer(input);
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return bytesToHex(digest);
}

/** Generate an extractable AES-GCM 256-bit key for encrypting pass/vault payloads. */
export async function generatePassKey(): Promise<CryptoKey> {
  return crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

/** Encrypt a File, Blob, string, or buffer using AES-GCM-256. */
export async function encrypt(
  input: File | Blob | string | ArrayBuffer | Uint8Array,
  key: CryptoKey
): Promise<{ ciphertext: string; iv: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plaintext = await toArrayBuffer(input);
  const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return {
    ciphertext: bytesToBase64(encrypted),
    iv: bytesToBase64(iv),
  };
}

/** Decrypt a base64 AES-GCM ciphertext back to an ArrayBuffer. */
export async function decrypt(
  ciphertextB64: string,
  ivB64: string,
  key: CryptoKey
): Promise<ArrayBuffer> {
  const ciphertext = base64ToBytes(ciphertextB64);
  const iv = base64ToBytes(ivB64);
  return crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    ciphertext as BufferSource
  );
}

export async function decryptToText(
  ciphertextB64: string,
  ivB64: string,
  key: CryptoKey
): Promise<string> {
  const buf = await decrypt(ciphertextB64, ivB64, key);
  return textDecoder.decode(buf);
}

/** Build a binary SHA-256 Merkle tree from an array of hex leaf hashes. */
export async function buildMerkle(hashes: string[]): Promise<{
  root: string;
  leaves: string[];
  layers: string[][];
  getProof: (index: number) => MerkleProofNode[];
}> {
  if (hashes.length === 0) {
    const emptyRoot = await hash('trustpass:empty');
    return {
      root: emptyRoot,
      leaves: [],
      layers: [[emptyRoot]],
      getProof: () => [],
    };
  }

  const layers: string[][] = [hashes.slice()];
  let current = hashes.slice();

  while (current.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const left = current[i];
      const right = current[i + 1] ?? current[i];
      next.push(await hash(`${left}:${right}`));
    }
    layers.push(next);
    current = next;
  }

  const getProof = (index: number): MerkleProofNode[] => {
    const proof: MerkleProofNode[] = [];
    let idx = index;
    for (let level = 0; level < layers.length - 1; level++) {
      const layer = layers[level];
      const isRightNode = idx % 2 === 1;
      const pairIndex = isRightNode ? idx - 1 : idx + 1;
      const siblingHash = layer[pairIndex] ?? layer[idx];
      proof.push({
        position: isRightNode ? 'left' : 'right',
        hash: siblingHash,
      });
      idx = Math.floor(idx / 2);
    }
    return proof;
  };

  return {
    root: current[0],
    leaves: hashes.slice(),
    layers,
    getProof,
  };
}

/** Verify a Merkle inclusion proof against a committed root. */
export async function verifyProof(
  leafHash: string,
  proof: MerkleProofNode[],
  expectedRoot: string
): Promise<boolean> {
  let computed = leafHash;
  for (const node of proof) {
    computed =
      node.position === 'left'
        ? await hash(`${node.hash}:${computed}`)
        : await hash(`${computed}:${node.hash}`);
  }
  return computed === expectedRoot;
}

async function derivePinKey(pin: string, salt: Uint8Array): Promise<CryptoKey> {
  const baseKey = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(pin),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 60000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/** Wrap a raw AES passKey using a user-supplied 4-6 digit PIN via PBKDF2 + AES-GCM. */
export async function wrapKey(
  passKey: CryptoKey,
  pin: string
): Promise<{ wrappedPassKey: string; salt: string }> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const pinKey = await derivePinKey(pin, salt);
  const rawPassKey = await crypto.subtle.exportKey('raw', passKey);
  const encryptedKey = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    pinKey,
    rawPassKey
  );

  // Prefix the 12-byte IV onto the wrapped ciphertext for compact transport.
  const combined = new Uint8Array(iv.length + encryptedKey.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(encryptedKey), iv.length);

  return {
    wrappedPassKey: bytesToBase64(combined),
    salt: bytesToBase64(salt),
  };
}

/** Unwrap a passKey with a verifier-entered PIN. Throws if the PIN is invalid. */
export async function unwrapKey(
  wrappedPassKeyB64: string,
  saltB64: string,
  pin: string
): Promise<CryptoKey> {
  const combined = base64ToBytes(wrappedPassKeyB64);
  const salt = base64ToBytes(saltB64);
  const iv = combined.slice(0, 12);
  const encryptedKey = combined.slice(12);
  const pinKey = await derivePinKey(pin, salt);

  try {
    const rawKey = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      pinKey,
      encryptedKey
    );
    return crypto.subtle.importKey(
      'raw',
      rawKey,
      { name: 'AES-GCM', length: 256 },
      true,
      ['encrypt', 'decrypt']
    );
  } catch {
    throw new Error('Incorrect pass PIN. Key unwrap failed.');
  }
}

/** Sign a canonical pass payload using an ephemeral ECDSA P-256 device keypair. */
export async function signPass(payload: Record<string, unknown>): Promise<{
  publicKey: string;
  signature: string;
}> {
  const keyPair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );

  const canonical = JSON.stringify(payload);
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    keyPair.privateKey,
    textEncoder.encode(canonical)
  );

  const spki = await crypto.subtle.exportKey('spki', keyPair.publicKey);
  return {
    publicKey: bytesToBase64(spki),
    signature: bytesToBase64(sigBuf),
  };
}

/** Verify an ECDSA P-256 pass signature against its exported SPKI publicKey. */
export async function verifyPassSignature(
  payload: Record<string, unknown>,
  signatureB64: string,
  publicKeyB64: string
): Promise<boolean> {
  try {
    const spki = base64ToBytes(publicKeyB64);
    const sig = base64ToBytes(signatureB64);
    const pubKey = await crypto.subtle.importKey(
      'spki',
      spki as BufferSource,
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify']
    );
    const canonical = JSON.stringify(payload);
    return await crypto.subtle.verify(
      { name: 'ECDSA', hash: 'SHA-256' },
      pubKey,
      sig as BufferSource,
      textEncoder.encode(canonical)
    );
  } catch {
    return false;
  }
}

export function shortHash(fullHash: string, start = 4, end = 4): string {
  if (!fullHash || fullHash.length <= start + end + 2) return fullHash;
  return `${fullHash.slice(0, start)}…${fullHash.slice(-end)}`;
}
