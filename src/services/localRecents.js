import AsyncStorage from '@react-native-async-storage/async-storage';
const get = (k) => AsyncStorage.getItem(k);
const set = (k, v) => AsyncStorage.setItem(k, v);

export async function loadList(key) {
  try {
    const raw = await get(key);
    const l = raw ? JSON.parse(raw) : [];
    return Array.isArray(l) ? l : [];
  } catch (e) { return []; }
}

export async function saveList(key, list) {
  try { await set(key, JSON.stringify(list)); } catch (e) {}
}
