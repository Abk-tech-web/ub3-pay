import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native';
import { apiGet } from '../services/api';

// Full-screen warning shown when a VPN or proxy is detected. If the check cannot run, nobody is blocked.
export default function VpnGate() {
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const last = useRef(0);

  const check = useCallback(async (force) => {
    if (!force && Date.now() - last.current < 20000) return;
    last.current = Date.now();
    setBusy(true);
    try {
      const r = await apiGet('/security/vpn-check');
      setBlocked(!!(r && r.blocked));
    } catch (e) { setBlocked(false); }
    setBusy(false);
  }, []);

  useEffect(() => {
    check(true);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(false); });
    return () => { try { sub.remove(); } catch (e) { /* ignore */ } };
  }, [check]);

  if (!blocked) return null;
  return (
    <View style={s.wrap}>
      <Text style={s.icon}>🛡️</Text>
      <Text style={s.title}>VPN detected</Text>
      <Text style={s.body}>For the safety of your money, UB3 Pay can't be used with a VPN or proxy. Turn it off, then tap Try again.</Text>
      <TouchableOpacity style={s.btn} onPress={() => check(true)} disabled={busy}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Try again</Text>}
      </TouchableOpacity>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, backgroundColor: '#0b1020', alignItems: 'center', justifyContent: 'center', padding: 32, zIndex: 9999, elevation: 9999 },
  icon: { fontSize: 54, marginBottom: 16 },
  title: { color: '#fff', fontSize: 22, fontWeight: '700', marginBottom: 10 },
  body: { color: '#c9d1e6', fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 26 },
  btn: { backgroundColor: '#7c5cff', borderRadius: 12, paddingVertical: 14, paddingHorizontal: 36, minWidth: 160, alignItems: 'center' },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
});
