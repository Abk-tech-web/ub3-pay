import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, Animated, Easing, Image, Alert, Vibration, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { apiPost } from '../services/api';
import { biometricAvailable, biometricLabel, authenticate, getBioPref, setBioPref } from '../services/biometric';
import UB3Loader from './UB3Loader';
import ForgotPinModal from './ForgotPinModal';
import SupportSheet, { SupportButton } from './SupportSheet';
import { requestSupportAfterUnlock, openPendingSupport } from '../navigation/navRef';
import { usePalette, Aurora, Glow, PinDots, PinKey, Rise, serifFont, lightFont } from './PinParts';

const MSG = {
  PIN_INVALID: 'Wrong PIN. Try again.',
  PIN_LOCKED: 'Too many wrong attempts. Try again in 15 minutes.',
  PIN_REQUIRED: 'Enter your 4-digit PIN.',
};
const ROWS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['bio', '0', 'del']];

export default function LockScreen({ uid, onUnlocked, onSignOut }) {
  const p = usePalette();
  const colors = p.colors;
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const compact = height < 700;
  const KEY = compact ? 62 : 72;

  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showErr, setShowErr] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [help, setHelp] = useState(false);
  const [note, setNote] = useState('');
  const [bio, setBio] = useState({ available: false, enabled: false, label: 'Biometrics', pref: null });
  const shake = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0.7)).current;
  const enter = useRef(new Animated.Value(0)).current;
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    onUnlocked();
    try { openPendingSupport(); } catch (e) { /* ignore */ }
  };

  const tryBio = async () => {
    const ok = await authenticate('Unlock UB3 Pay');
    if (ok) finish();
  };

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start();
    Animated.timing(enter, { toValue: 1, duration: 1000, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    let alive = true;
    (async () => {
      const available = await biometricAvailable();
      const pref = await getBioPref(uid);
      const label = available ? await biometricLabel() : 'Biometrics';
      if (!alive) return;
      const enabled = available && pref === '1';
      setBio({ available, enabled, label, pref });
      if (enabled) tryBio();
    })();
    return () => { alive = false; };
  }, []);

  const doShake = () => {
    Vibration.vibrate(60);
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 8, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  };

  const afterSuccess = () => {
    if (bio.available && bio.pref === null) {
      Alert.alert(
        'Enable ' + bio.label + '?',
        'Unlock UB3 Pay faster next time. Your PIN will always still work.',
        [
          { text: 'Not now', style: 'cancel', onPress: async () => { await setBioPref(uid, '0'); finish(); } },
          {
            text: 'Enable',
            onPress: async () => {
              const ok = await authenticate('Confirm to enable ' + bio.label);
              await setBioPref(uid, ok ? '1' : '0');
              finish();
            },
          },
        ],
        { cancelable: false }
      );
    } else {
      finish();
    }
  };

  const verify = async (pn) => {
    setBusy(true);
    try {
      await apiPost('/pin/verify', { pin: pn });
      setBusy(false);
      afterSuccess();
    } catch (err) {
      setBusy(false);
      const c = (err && (err.code || err.message)) || '';
      if (c === 'PIN_NOT_SET') { finish(); return; }
      setShowErr(true);
      doShake();
      setError(MSG[c] || 'Could not verify. Check your connection and try again.');
      setTimeout(() => { setPin(''); setShowErr(false); }, 480);
    }
  };

  const press = (d) => {
    if (busy || done.current || showErr) return;
    setError('');
    const next = (pin + d).slice(0, 4);
    setPin(next);
    if (next.length === 4) verify(next);
  };

  const back = () => { if (!busy && !showErr) setPin((x) => x.slice(0, -1)); };

  const renderKey = (k) => {
    if (k === 'bio') {
      if (!bio.enabled) return <View key={k} style={{ width: KEY, height: KEY }} />;
      const icon = bio.label.indexOf('Face') === 0 ? 'face-recognition' : 'fingerprint';
      return (
        <PinKey key={k} p={p} size={KEY} onPress={tryBio}>
          <MaterialCommunityIcons name={icon} size={30} color={p.accent} />
        </PinKey>
      );
    }
    if (k === 'del') {
      return (
        <PinKey key={k} p={p} size={KEY} plain onPress={back}>
          <Feather name="delete" size={24} color={p.sub} />
        </PinKey>
      );
    }
    return (
      <PinKey key={k} p={p} size={KEY} onPress={() => press(k)}>
        <Text style={[styles.keyText, lightFont, { color: p.text }]}>{k}</Text>
      </PinKey>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: p.base }]}>
      <Aurora p={p} />
      <View style={{ position: 'absolute', top: insets.top + (compact ? 10 : 16), right: 18, zIndex: 5 }}>
        <SupportButton onPress={() => setHelp(true)} color={p.accent} bg={p.dark ? 'rgba(255,255,255,0.08)' : 'rgba(124,58,237,0.12)'} />
      </View>
      <View style={{ flex: 1, paddingTop: insets.top + (compact ? 22 : 54), paddingBottom: insets.bottom + 18 }}>
        <Rise enter={enter} at={0} style={{ alignItems: 'center' }}>
          <Animated.View style={{ alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop }] }}>
            <Glow id="logoHalo" size={170} color={p.halo} opacity={p.dark ? 0.5 : 0.3} style={{ position: 'absolute' }} />
            <Image source={require('../../assets/icon.png')} style={[styles.logo, { borderColor: p.keyEdge }]} resizeMode="cover" />
          </Animated.View>
          <Text style={[styles.title, serifFont, { color: p.text }]}>Welcome back</Text>
          <Text style={[styles.sub, { color: p.sub }]}>Enter your PIN to unlock</Text>
        </Rise>

        <Rise enter={enter} at={0.2} style={{ marginTop: compact ? 22 : 36 }}>
          <PinDots p={p} count={pin.length} bad={showErr} shake={shake} />
        </Rise>

        <View style={styles.msgBox}>
          {busy ? <UB3Loader size={34} color={p.accent} /> : error ? <Text style={[styles.error, { color: p.danger }]}>{error}</Text> : note ? <Text style={[styles.error, { color: p.accent }]}>{note}</Text> : null}
        </View>

        <Rise enter={enter} at={0.4} style={styles.pad}>
          {ROWS.map((row, i) => (
            <View key={i} style={styles.padRow}>{row.map(renderKey)}</View>
          ))}
        </Rise>

        <Rise enter={enter} at={0.6} style={styles.links}>
          <Pressable onPress={() => setForgot(true)} hitSlop={12}>
            <Text style={[styles.link, { color: p.accent }]}>Forgot PIN?</Text>
          </Pressable>
          <Pressable onPress={onSignOut} hitSlop={12}>
            <Text style={[styles.link, { color: p.sub }]}>Sign out</Text>
          </Pressable>
        </Rise>
      </View>

      <SupportSheet visible={help} onClose={() => setHelp(false)} mode="locked" palette={{ card: p.dark ? '#171329' : '#ffffff', text: p.text, sub: p.sub, accent: p.accent, line: p.keyEdge }} onLiveChat={() => { requestSupportAfterUnlock(); setNote('Enter your PIN and live chat will open.'); }} />

      {forgot ? (
        <ForgotPinModal
          visible
          onClose={() => setForgot(false)}
          onDone={() => { setForgot(false); setError(''); setPin(''); }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, overflow: 'hidden' },
  logo: { width: 66, height: 66, borderRadius: 20, borderWidth: 1 },
  title: { fontSize: 30, letterSpacing: 0.3, marginTop: 22 },
  sub: { fontSize: 14.5, marginTop: 6, letterSpacing: 0.2 },
  msgBox: { height: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  error: { fontSize: 13.5, textAlign: 'center', fontWeight: '500' },
  pad: { alignItems: 'center', gap: 16 },
  padRow: { flexDirection: 'row', gap: 26 },
  keyText: { fontSize: 31 },
  links: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 44, marginTop: 'auto', paddingTop: 22 },
  link: { fontSize: 14.5, fontWeight: '600', letterSpacing: 0.3 },
});
