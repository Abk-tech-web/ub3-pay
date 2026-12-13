// Pure Solana helpers for the imported wallet. Crypto primitives are passed in, so this file has no dependencies.
// lib = { hmacSha512(key, data) -> Uint8Array, pub(seed32) -> Uint8Array(32), sign(msg, seed32) -> Uint8Array(64), b58: {encode, decode}, b64: {encode, decode} }

const enc = (s) => Uint8Array.from(Array.from(s).map((c) => c.charCodeAt(0)));
const eq = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// SLIP-0010 ed25519: only hardened children exist.
function slip10(lib, seed, path) {
  let I = lib.hmacSha512(enc('ed25519 seed'), seed);
  let k = I.slice(0, 32), c = I.slice(32);
  for (const idx of path) {
    const data = new Uint8Array(37);
    data.set(k, 1);
    const v = (idx | 0x80000000) >>> 0;
    data[33] = (v >>> 24) & 255; data[34] = (v >>> 16) & 255; data[35] = (v >>> 8) & 255; data[36] = v & 255;
    I = lib.hmacSha512(c, data);
    k = I.slice(0, 32); c = I.slice(32);
  }
  return k;
}

// Phantom, Solflare, Backpack: m/44'/501'/0'/0'. Some older wallets (Sollet, Trust) use m/44'/501'/0'.
const PATHS = { standard: [44, 501, 0, 0], short: [44, 501, 0] };
const seedFromBip39 = (lib, bip39Seed, kind) => slip10(lib, bip39Seed, PATHS[kind || 'standard']);

// A private key can be pasted as base58 (Phantom export, 64 bytes), as base58 of 32 bytes, or as a JSON array (Solana CLI keypair file).
function parseSecret(lib, text) {
  const t = String(text || '').trim();
  let bytes = null;
  if (t[0] === '[') {
    try { const a = JSON.parse(t); if (Array.isArray(a) && a.every((n) => Number.isInteger(n) && n >= 0 && n < 256)) bytes = Uint8Array.from(a); } catch (e) { /* not json */ }
  } else if (/^[1-9A-HJ-NP-Za-km-z]{43,90}$/.test(t)) {
    try { bytes = lib.b58.decode(t); } catch (e) { /* not base58 */ }
  }
  if (!bytes) return null;
  if (bytes.length === 64) {
    const seed = bytes.slice(0, 32);
    if (!eq(lib.pub(seed), bytes.slice(32))) return null; // the two halves must match
    return seed;
  }
  if (bytes.length === 32) return bytes;
  return null;
}

const addressOf = (lib, seed) => lib.b58.encode(lib.pub(seed));

function readCompact(b, o) {
  let n = 0, shift = 0, i = o;
  for (;;) {
    const x = b[i++];
    if (x === undefined) throw new Error('bad_tx');
    n |= (x & 0x7f) << shift;
    if (!(x & 0x80)) break;
    shift += 7;
    if (shift > 14) throw new Error('bad_tx');
  }
  return [n, i - o];
}

// Put the wallet's signature into the transaction Jupiter built. Other required signers (Jupiter's) stay empty; Jupiter adds theirs on submit.
function signTransaction(lib, seed, base64Tx) {
  const raw = lib.b64.decode(base64Tx);
  const [nSig, w] = readCompact(raw, 0);
  const msgStart = w + nSig * 64;
  if (msgStart >= raw.length) throw new Error('bad_tx');
  const msg = raw.slice(msgStart);
  let o = 0;
  if (msg[0] & 0x80) o = 1; // versioned message
  const required = msg[o];
  o += 3;
  const [nKeys, w2] = readCompact(msg, o);
  o += w2;
  if (required > nSig || o + nKeys * 32 > msg.length) throw new Error('bad_tx');
  const me = lib.pub(seed);
  let slot = -1;
  for (let i = 0; i < required; i++) if (eq(msg.slice(o + i * 32, o + i * 32 + 32), me)) { slot = i; break; }
  if (slot < 0) throw new Error('wrong_wallet');
  const out = raw.slice();
  out.set(lib.sign(msg, seed), w + slot * 64);
  return lib.b64.encode(out);
}

module.exports = { slip10, seedFromBip39, parseSecret, addressOf, signTransaction };
