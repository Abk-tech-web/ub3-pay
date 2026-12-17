import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, DeviceEventEmitter, View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { useAuth } from '../context/AuthContext';
import { apiPost } from '../services/api';
import { getDeviceId } from '../utils/device';

// Watches every server reply. When the server refuses with device_not_verified, tell the gate to open.
if (!global.__ub3DevWrap && typeof global.fetch === 'function') {
  global.__ub3DevWrap = true;
  const realFetch = global.fetch;
  global.fetch = function () {
    return realFetch.apply(this, arguments).then((res) => {
      try {
        if (res && res.status === 403) {
          res.clone().json().then((j) => { if (j && j.error === 'device_not_verified') DeviceEventEmitter.emit('ub3:device'); }).catch(() => {});
        }
      } catch (e) { /* ignore */ }
      return res;
    });
  };
}

const okKey = (uid) => 'ub3_dev_ok_' + String(uid || '').replace(/[^a-zA-Z0-9]/g, '');
const MSG = { wrong_code: 'That code is not right.', code_expired: 'That code has expired. Tap Resend code.', too_many_tries: 'Too many wrong tries. Tap Resend code to get a new one.', no_code: 'Tap Resend code to get a new code.', email_failed: 'We could not send the email. Try again in a moment.', too_many_requests: 'Please wait a little, then try again.' };

// Covers the app until a new device is confirmed with the 6-digit code sent to the account email.
export default function DeviceGate() {
  const { user, signOut } = useAuth();
  const [ping, setPing] = useState(0);
  useEffect(() => { const sub = DeviceEventEmitter.addListener('ub3:device', () => setPing((n) => n + 1)); return () => sub.remove(); }, []);
  const uid = user && (user.emailVerified || ping > 0) ? user.uid : null;
  const [phase, setPhase] = useState('idle'); // idle | checking | code
  const [masked, setMasked] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [wait, setWait] = useState(0);
  const lastCheck = useRef(0);

  const check = useCallback(async (force) => {
    if (!uid) { setPhase('idle'); return; }
    if (!force && Date.now() - lastCheck.current < 20000) return;
    lastCheck.current = Date.now();
    let knownOk = false;
    try { knownOk = (await SecureStore.getItemAsync(okKey(uid))) === '1'; } catch (e) { /* ignore */ }
    if (!knownOk) setPhase((p) => (p === 'code' ? p : 'checking'));
    try {
      const did = await getDeviceId();
      const r = await apiPost('/device/check', { deviceId: did });
      if (r && r.trusted) {
        try { await SecureStore.setItemAsync(okKey(uid), '1'); } catch (e) { /* ignore */ }
        setPhase('idle');
      } else {
        try { await SecureStore.deleteItemAsync(okKey(uid)); } catch (e) { /* ignore */ }
        setMasked((r && r.emailMasked) || 'your email');
        if (r && r.retryIn) setWait(r.retryIn);
        setPhase('code');
      }
    } catch (e) {
      // Cannot reach the server: let a known device continue, keep an unknown one covered.
      setPhase(knownOk ? 'idle' : 'checking');
      if (!knownOk) setMsg('Cannot reach the server. Check your connection and try again.');
    }
  }, [uid]);

  useEffect(() => { setCode(''); setMsg(''); check(true); }, [uid, check, ping]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(false); });
    return () => { try { sub.remove(); } catch (e) { /* ignore */ } };
  }, [check]);
  useEffect(() => { if (wait <= 0) return undefined; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);

  const verify = async (value) => {
    if (busy) return;
    setBusy(true); setMsg('');
    try {
      const did = await getDeviceId();
      await apiPost('/device/verify', { deviceId: did, code: value, label: Platform.OS + ' ' + (Platform.Version || '') });
      try { await SecureStore.setItemAsync(okKey(uid), '1'); } catch (e) { /* ignore */ }
      setCode(''); setPhase('idle');
    } catch (e) { setMsg(MSG[e && e.code] || 'Could not verify. Try again.'); setCode(''); }
    setBusy(false);
  };
  const resend = async () => {
    if (busy || wait > 0) return;
    setBusy(true); setMsg('');
    try {
      const did = await getDeviceId();
      const r = await apiPost('/device/resend', { deviceId: did });
      if (r && r.trusted) { setPhase('idle'); } else { setWait((r && r.retryIn) || 45); setMsg('A new code is on its way.'); }
    } catch (e) { setMsg(MSG[e && e.code] || 'Could not send the code. Try again.'); }
    setBusy(false);
  };

  if (phase === 'idle' || !uid) return null;
  if (phase === 'checking') {
    return (
      <View style={s.wrap}>
        <ActivityIndicator color="#a99bff" />
        {msg ? (<View style={{ alignItems: 'center', marginTop: 18 }}><Text style={s.body}>{msg}</Text><TouchableOpacity style={s.btn} onPress={() => check(true)}><Text style={s.btnText}>Try again</Text></TouchableOpacity><TouchableOpacity onPress={() => signOut()}><Text style={s.link}>Sign out</Text></TouchableOpacity></View>) : null}
      </View>
    );
  }
  return (
    <View style={s.wrap}>
      <Text style={s.icon}>🔐</Text>
      <Text style={s.title}>Confirm this device</Text>
      <Text style={s.body}>You are signing in on a new device. We sent a 6-digit code to {masked}. Enter it to continue.</Text>
      <TextInput
        style={s.input}
        value={code}
        onChangeText={(t) => { const v = t.replace(/\D/g, '').slice(0, 6); setCode(v); if (v.length === 6) verify(v); }}
        keyboardType="number-pad"
        maxLength={6}
        placeholder="000000"
        placeholderTextColor="#55608a"
        autoFocus
        editable={!busy}
      />
      {busy ? <ActivityIndicator color="#a99bff" style={{ marginTop: 14 }} /> : null}
      {msg ? <Text style={s.msg}>{msg}</Text> : null}
      <TouchableOpacity style={s.btn} onPress={() => code.length === 6 && verify(code)} disabled={busy || code.length !== 6}><Text style={s.btnText}>Verify</Text></TouchableOpacity>
      <TouchableOpacity onPress={resend} disabled={busy || wait > 0}><Text style={[s.link, (busy || wait > 0) && { opacity: 0.5 }]}>{wait > 0 ? 'Resend code in ' + wait + 's' : 'Resend code'}</Text></TouchableOpacity>
      <TouchableOpacity onPress={() => signOut()}><Text style={[s.link, { color: '#8791b8' }]}>Sign out</Text></TouchableOpacity>
      <Text style={s.warn}>Never share this code. UB3 Pay will never ask you for it. If you did not try to sign in, change your password.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, backgroundColor: '#070b18', alignItems: 'center', justifyContent: 'center', padding: 28, zIndex: 9998, elevation: 9998 },
  icon: { fontSize: 50, marginBottom: 14 },
  title: { color: '#fff', fontSize: 24, fontWeight: '800', marginBottom: 10 },
  body: { color: '#c9d1e6', fontSize: 15, lineHeight: 22, textAlign: 'center', marginBottom: 22 },
  input: { width: 230, textAlign: 'center', color: '#fff', fontSize: 32, fontWeight: '800', letterSpacing: 10, backgroundColor: '#0f1530', borderRadius: 16, paddingVertical: 14, borderWidth: 1, borderColor: '#1e2750' },
  msg: { color: '#ffc35a', fontSize: 13.5, marginTop: 14, textAlign: 'center' },
  btn: { backgroundColor: '#7c5cff', borderRadius: 14, paddingVertical: 14, paddingHorizontal: 44, marginTop: 20, alignItems: 'center' },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  link: { color: '#a99bff', fontSize: 14.5, fontWeight: '700', marginTop: 18 },
  warn: { color: '#8791b8', fontSize: 12, textAlign: 'center', marginTop: 28, lineHeight: 18 },
});
