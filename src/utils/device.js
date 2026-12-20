import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

let cached = null;
const KEY = 'ub3_device_id';
function randomId() {
  let out = '';
  try {
    const g = (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.getRandomValues) ? globalThis.crypto : null;
    if (g) { const a = new Uint8Array(24); g.getRandomValues(a); for (let i = 0; i < a.length; i++) out += ('0' + a[i].toString(16)).slice(-2); return out; }
  } catch (e) { /* fall back below */ }
  for (let i = 0; i < 48; i++) out += Math.floor(Math.random() * 16).toString(16);
  return out + Date.now().toString(16);
}
// Web has no SecureStore, so the browser keeps the ID in localStorage (plus a cookie as a backup).
function webGet() {
  try { const v = window.localStorage.getItem(KEY); if (v) return v; } catch (e) { /* blocked */ }
  try { const m = document.cookie.match(new RegExp('(?:^|; )' + KEY + '=([^;]*)')); if (m) return decodeURIComponent(m[1]); } catch (e) { /* blocked */ }
  return null;
}
function webSet(v) {
  try { window.localStorage.setItem(KEY, v); } catch (e) { /* blocked */ }
  try { document.cookie = KEY + '=' + encodeURIComponent(v) + '; max-age=31536000; path=/; SameSite=Lax; Secure'; } catch (e) { /* blocked */ }
}
// A random ID created once per install. The server trusts it only after the email code is entered.
export async function getDeviceId() {
  if (cached) return cached;
  if (Platform.OS === 'web') {
    let id = webGet();
    if (!id) id = randomId();
    webSet(id);
    cached = id;
    return id;
  }
  try {
    let id = await SecureStore.getItemAsync(KEY);
    if (!id) { id = randomId(); await SecureStore.setItemAsync(KEY, id); }
    cached = id;
    return id;
  } catch (e) {
    if (!cached) cached = randomId();
    return cached;
  }
}
