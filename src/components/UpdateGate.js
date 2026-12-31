import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Modal, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Updates from 'expo-updates';
import Constants from 'expo-constants';

// Asks the user to install a new APK. Controlled by app-version.json on ub3.org.
const CONFIG_URL = 'https://ub3.org/app-version.json';
const DOWNLOAD_URL = 'https://ub3.org/download';
const LATER_KEY = 'ub3_update_later';
const DAY = 24 * 60 * 60 * 1000;

// true when version a is older than version b ("1.0.0" < "1.1.0")
function older(a, b) {
  const x = String(a || '').split('.').map(Number);
  const y = String(b || '').split('.').map(Number);
  if (!a || !b || x.some(Number.isNaN) || y.some(Number.isNaN)) return false;
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0);
  }
  return false;
}

export default function UpdateGate() {
  const [info, setInfo] = useState(null);
  const last = useRef(0);

  const check = useCallback(async () => {
    if (Platform.OS !== 'android' || Date.now() - last.current < 60000) return;
    last.current = Date.now();
    try {
      const res = await fetch(CONFIG_URL + '?t=' + Date.now());
      if (!res.ok) return;
      const cfg = (await res.json()).android || {};
      // runtimeVersion is the version of the installed APK, even after an OTA update
      const mine = Updates.runtimeVersion || (Constants.expoConfig && Constants.expoConfig.version);
      const forced = older(mine, cfg.minimum);
      if (!forced && !older(mine, cfg.latest)) { setInfo(null); return; }
      if (!forced) {
        const saved = JSON.parse((await AsyncStorage.getItem(LATER_KEY)) || 'null');
        if (saved && saved.version === cfg.latest && Date.now() - saved.at < DAY) return;
      }
      setInfo({ forced, latest: cfg.latest, message: cfg.message, url: cfg.url || DOWNLOAD_URL });
    } catch (e) { /* no network or bad file: never block the user */ }
  }, []);

  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') check(); });
    return () => { try { sub.remove(); } catch (e) { /* ignore */ } };
  }, [check]);

  if (!info) return null;
  const later = () => {
    if (info.forced) return;
    AsyncStorage.setItem(LATER_KEY, JSON.stringify({ version: info.latest, at: Date.now() })).catch(() => {});
    setInfo(null);
  };
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={later}>
      <View style={s.back}>
        <View style={s.card}>
          <Text style={s.icon}>🚀</Text>
          <Text style={s.title}>{info.forced ? 'Update required' : 'New version available'}</Text>
          <Text style={s.body}>{info.message || (info.forced
            ? 'This version of UB3 Pay is out of date. Please update to keep using the app.'
            : 'A newer version of UB3 Pay is ready. Update now to get the latest features and fixes.')}</Text>
          <TouchableOpacity style={s.btn} onPress={() => Linking.openURL(info.url).catch(() => {})}>
            <Text style={s.btnText}>Update now</Text>
          </TouchableOpacity>
          {info.forced ? null : (
            <TouchableOpacity style={s.later} onPress={later}>
              <Text style={s.laterText}>Later</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(5,4,15,0.82)', alignItems: 'center', justifyContent: 'center', padding: 28 },
  card: { width: '100%', maxWidth: 360, backgroundColor: '#171030', borderRadius: 24, padding: 24, alignItems: 'center' },
  icon: { fontSize: 46, marginBottom: 12 },
  title: { color: '#fff', fontSize: 21, fontWeight: '700', marginBottom: 10, textAlign: 'center' },
  body: { color: '#c9c2e6', fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 22 },
  btn: { alignSelf: 'stretch', backgroundColor: '#7C3AED', borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  later: { paddingVertical: 14, alignSelf: 'stretch', alignItems: 'center' },
  laterText: { color: '#a99bff', fontSize: 15, fontWeight: '600' },
});
