import { webcrypto } from 'node:crypto';

// Node.js Web Crypto utilities matching Client/src/crypto/index.ts byte-for-byte
// so vault documents and PIN-wrapped passes created by the bot decrypt identically
// on the Organizer's browser verification screen.
const subtle = webcrypto.subtle;
const textEncoder = new TextEncoder();

function bytesToHex(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToBase64(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
}

function toUint8Array(input) {
  if (typeof input === 'string') return textEncoder.encode(input);
  if (Buffer.isBuffer(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  throw new TypeError('Unsupported input type for crypto operation');
}

export async function sha256Hex(input) {
  const bytes = toUint8Array(input);
  const digest = await subtle.digest('SHA-256', bytes);
  return bytesToHex(digest);
}

export async function generatePassKey() {
  return subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function encryptAesGcm(input, key) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const plaintext = toUint8Array(input);
  const encrypted = await subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
  return {
    ciphertext: bytesToBase64(encrypted),
    iv: bytesToBase64(iv)
  };
}

export async function buildMerkle(hashes) {
  if (hashes.length === 0) {
    const emptyRoot = await sha256Hex('trustpass:empty');
    return {
      root: emptyRoot,
      leaves: [],
      layers: [[emptyRoot]],
      getProof: () => []
    };
  }

  const layers = [hashes.slice()];
  let current = hashes.slice();

  while (current.length > 1) {
    const next = [];
    for (let i = 0; i < current.length; i += 2) {
      const left = current[i];
      const right = current[i + 1] ?? current[i];
      next.push(await sha256Hex(`${left}:${right}`));
    }
    layers.push(next);
    current = next;
  }

  const getProof = (index) => {
    const proof = [];
    let idx = index;
    for (let level = 0; level < layers.length - 1; level++) {
      const layer = layers[level];
      const isRightNode = idx % 2 === 1;
      const pairIndex = isRightNode ? idx - 1 : idx + 1;
      const siblingHash = layer[pairIndex] ?? layer[idx];
      proof.push({
        position: isRightNode ? 'left' : 'right',
        hash: siblingHash
      });
      idx = Math.floor(idx / 2);
    }
    return proof;
  };

  return {
    root: current[0],
    leaves: hashes.slice(),
    layers,
    getProof
  };
}

async function derivePinKey(pin, salt) {
  const baseKey = await subtle.importKey(
    'raw',
    textEncoder.encode(pin),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: 60000,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function wrapKey(passKey, pin) {
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const pinKey = await derivePinKey(pin, salt);
  const rawPassKey = await subtle.exportKey('raw', passKey);
  const encryptedKey = await subtle.encrypt({ name: 'AES-GCM', iv }, pinKey, rawPassKey);

  const combined = new Uint8Array(iv.length + encryptedKey.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(encryptedKey), iv.length);

  return {
    wrappedPassKey: bytesToBase64(combined),
    salt: bytesToBase64(salt)
  };
}

export async function signPass(payload) {
  const keyPair = await subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify']
  );

  const canonical = JSON.stringify(payload);
  const sigBuf = await subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    keyPair.privateKey,
    textEncoder.encode(canonical)
  );

  const spki = await subtle.exportKey('spki', keyPair.publicKey);
  return {
    publicKey: bytesToBase64(spki),
    signature: bytesToBase64(sigBuf)
  };
}
