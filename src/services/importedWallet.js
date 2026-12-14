// Your own Solana wallet, kept on this phone only. The secret never goes to UB3 servers: trades are signed here.
import { useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';
import { ed25519 } from '@noble/curves/ed25519';
import { hmac } from '@noble/hashes/hmac';
import { sha512 } from '@noble/hashes/sha512';
import { base58, base64 } from '@scure/base';
import { mnemonicToSeed, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import { seedFromBip39, parseSecret, addressOf, signTransaction } from './solTx';

const K_SEED = 'ub3_dex_seed';
const K_ADDR = 'ub3_dex_addr';
const K_ON = 'ub3_dex_on';
const OPTS = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

const lib = {
  hmacSha512: (k, d) => hmac(sha512, k, d),
  pub: (s) => ed25519.getPublicKey(s),
  sign: (m, s) => ed25519.sign(m, s),
  b58: base58,
  b64: base64,
};

const hex = (u) => Array.from(u).map((b) => b.toString(16).padStart(2, '0')).join('');
const unhex = (h) => Uint8Array.from((h.match(/../g) || []).map((x) => parseInt(x, 16)));

let state = { loaded: false, address: null, active: false };
let loading = null;
const subs = new Set();
const set = (patch) => { state = Object.assign({}, state, patch); subs.forEach((f) => f(state)); };

export function loadWallet() {
  if (state.loaded) return Promise.resolve(state);
  if (!loading) {
    loading = (async () => {
      try {
        const address = await SecureStore.getItemAsync(K_ADDR);
        const on = await SecureStore.getItemAsync(K_ON);
        set({ loaded: true, address: address || null, active: !!address && on !== '0' });
      } catch (e) { set({ loaded: true }); }
      return state;
    })();
  }
  return loading;
}

// The address to trade from, or null when the UB3 wallet is in use.
export const activeAddress = () => (state.active ? state.address : null);

export function useImportedWallet() {
  const [s, setS] = useState(state);
  useEffect(() => { subs.add(setS); loadWallet(); setS(state); return () => { subs.delete(setS); }; }, []);
  return s;
}

// Reads what the person typed (12 to 24 words, or a private key) and returns what the wallet would be, without saving anything.
export async function inspect(text, path) {
  const t = String(text || '').trim();
  if (!t) throw new Error('empty');
  const words = t.toLowerCase().split(/\s+/).filter(Boolean).join(' ');
  if (/^[a-z]+(\s+[a-z]+){11,23}$/.test(words)) {
    if (!validateMnemonic(words, wordlist)) throw new Error('bad_phrase');
    const seed = seedFromBip39(lib, await mnemonicToSeed(words), path || 'standard');
    return { seed, address: addressOf(lib, seed), kind: 'phrase' };
  }
  const seed = parseSecret(lib, t);
  if (!seed) throw new Error('bad_key');
  return { seed, address: addressOf(lib, seed), kind: 'key' };
}

export async function saveWallet(found) {
  await SecureStore.setItemAsync(K_SEED, hex(found.seed), OPTS);
  await SecureStore.setItemAsync(K_ADDR, found.address, OPTS);
  await SecureStore.setItemAsync(K_ON, '1', OPTS);
  set({ loaded: true, address: found.address, active: true });
}

export async function setActive(on) {
  await SecureStore.setItemAsync(K_ON, on ? '1' : '0', OPTS);
  set({ active: !!on && !!state.address });
}

export async function removeWallet() {
  for (const k of [K_SEED, K_ADDR, K_ON]) { try { await SecureStore.deleteItemAsync(k); } catch (e) { /* ignore */ } }
  set({ address: null, active: false });
}

export async function signBase64(tx) {
  const h = await SecureStore.getItemAsync(K_SEED);
  if (!h) throw Object.assign(new Error('no_wallet'), { code: 'no_wallet' });
  try { return signTransaction(lib, unhex(h), tx); } catch (e) {
    throw Object.assign(new Error(e.message), { code: e.message === 'wrong_wallet' ? 'wrong_wallet' : 'sign_failed' });
  }
}
