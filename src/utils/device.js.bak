import * as SecureStore from 'expo-secure-store';

let cached = null;
function randomId() {
  let out = '';
  try {
    const g = (typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.getRandomValues) ? globalThis.crypto : null;
    if (g) { const a = new Uint8Array(24); g.getRandomValues(a); for (let i = 0; i < a.length; i++) out += ('0' + a[i].toString(16)).slice(-2); return out; }
  } catch (e) { /* fall back below */ }
  for (let i = 0; i < 48; i++) out += Math.floor(Math.random() * 16).toString(16);
  return out + Date.now().toString(16);
}
// A random ID created once per install. The server trusts it only after the email code is entered.
export async function getDeviceId() {
  if (cached) return cached;
  try {
    let id = await SecureStore.getItemAsync('ub3_device_id');
    if (!id) { id = randomId(); await SecureStore.setItemAsync('ub3_device_id', id); }
    cached = id;
    return id;
  } catch (e) {
    if (!cached) cached = randomId();
    return cached;
  }
}
