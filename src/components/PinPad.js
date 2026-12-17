import React, { useState, useEffect, useRef } from 'react';
import { Modal, View, Text, Pressable, StyleSheet, Animated, Easing, Vibration } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ActivityIndicator from './UB3Loader';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { biometricAvailable, authenticate, getPayBio, readPayPin, clearPayPin } from '../services/biometric';
import { usePalette, Glow, PinDots, PinKey, serifFont, lightFont } from './PinParts';

const ROWS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', 'del']];

export default function PinPad({ visible, title, subtitle, error, busy, onComplete, onCancel, onForgot }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [digits, setDigits] = useState('');
  const [flash, setFlash] = useState(false);
  const shake = useRef(new Animated.Value(0)).current;
  const { user } = useAuth();
  const uid = user && user.uid;
  // biometric approval only on the "approve this payment" PIN screens
  const payMode = !!visible && title === 'Enter PIN' && /approve this payment/.test(subtitle || '');
  const [payBio, setPayBio] = useState(false);
  const usedStored = useRef(false);
  const triedAuto = useRef(false);
  const tryBio = async () => {
    if (!uid) return;
    const ok = await authenticate('Approve this payment');
    if (!ok) return;
    const stored = await readPayPin(uid);
    if (stored && /^\d{4}$/.test(stored)) { usedStored.current = true; if (onComplete) onComplete(stored); }
  };
  useEffect(() => {
    if (!payMode || !uid) { setPayBio(false); triedAuto.current = false; return undefined; }
    let alive = true;
    (async () => {
      const on = await getPayBio(uid);
      const av = await biometricAvailable();
      const has = await readPayPin(uid);
      if (!alive) return;
      const ok = on === '1' && av && !!has;
      setPayBio(ok);
      if (ok && !triedAuto.current) { triedAuto.current = true; tryBio(); }
    })();
    return () => { alive = false; };
  }, [payMode, uid]);

  useEffect(() => {
    setDigits('');
  }, [visible, title]);

  useEffect(() => {
    if (error && usedStored.current && uid) {
      usedStored.current = false;
      if (/PIN|Wrong|attempts/i.test(String(error))) { clearPayPin(uid); setPayBio(false); }
    }
    if (!error) return;
    Vibration.vibrate(120);
    setFlash(true);
    const t = setTimeout(() => setFlash(false), 480);
    Animated.sequence([
      Animated.timing(shake, { toValue: 10, duration: 55, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -10, duration: 55, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 7, duration: 55, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -7, duration: 55, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 55, easing: Easing.linear, useNativeDriver: true }),
    ]).start();
    return () => clearTimeout(t);
  }, [error]);

  const press = (k) => {
    if (busy || flash) return;
    if (k === 'del') {
      setDigits((d) => d.slice(0, -1));
      return;
    }
    if (digits.length >= 4) return;
    Vibration.vibrate(8);
    const next = digits + k;
    setDigits(next);
    if (next.length === 4) {
      setTimeout(() => {
        setDigits('');
        if (onComplete) onComplete(next);
      }, 160);
    }
  };

  const KEY = 64;

  return (
    <Modal visible={!!visible} transparent animationType="slide" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { borderColor: p.sheetEdge, paddingBottom: Math.max(insets.bottom, 12) + 14 }]}>
          <LinearGradient colors={[p.sheetTop, p.sheetBottom]} style={StyleSheet.absoluteFill} />
          <Glow id="sheetGlow" size={340} color={p.glowA} opacity={p.dark ? 0.45 : 0.3} style={{ position: 'absolute', top: -150, right: -110 }} />

          <View style={[styles.grabber, { backgroundColor: p.keyEdge }]} />
          <View style={[styles.badge, { borderColor: p.accent }]}>
            <Feather name="lock" size={19} color={p.accent} />
          </View>
          <Text style={[styles.title, serifFont, { color: p.text }]}>{title}</Text>
          {subtitle ? <Text style={[styles.subtitle, { color: p.sub }]}>{subtitle}</Text> : null}

          <View style={{ marginTop: 24 }}>
            <PinDots p={p} count={flash ? 4 : digits.length} bad={flash} shake={shake} />
          </View>

          <View style={styles.statusRow}>
            {busy ? <ActivityIndicator color={p.accent} /> : error ? <Text style={[styles.error, { color: p.danger }]}>{error}</Text> : null}
          </View>

          <View style={styles.pad}>
            {ROWS.map((row, i) => (
              <View key={i} style={styles.padRow}>
                {row.map((k, j) => {
                  if (k === '') {
                    if (payBio && j === 0) {
                      return (
                        <PinKey key={j} p={p} size={KEY} onPress={tryBio}>
                          <MaterialCommunityIcons name="fingerprint" size={30} color={p.accent} />
                        </PinKey>
                      );
                    }
                    return <View key={j} style={{ width: KEY, height: KEY }} />;
                  }
                  if (k === 'del') {
                    return (
                      <PinKey key={j} p={p} size={KEY} plain onPress={() => press('del')}>
                        <Feather name="delete" size={23} color={p.sub} />
                      </PinKey>
                    );
                  }
                  return (
                    <PinKey key={j} p={p} size={KEY} onPress={() => press(k)}>
                      <Text style={[styles.keyText, lightFont, { color: p.text }]}>{k}</Text>
                    </PinKey>
                  );
                })}
              </View>
            ))}
          </View>

          {onForgot ? (
            <Pressable onPress={onForgot} style={styles.forgotBtn} hitSlop={8}>
              <Text style={[styles.link, { color: p.accent }]}>Forgot PIN?</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={onCancel} disabled={busy} style={styles.cancelBtn} hitSlop={8}>
            <Text style={[styles.cancel, { color: p.sub }]}>Cancel</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(6,3,16,0.72)' },
  sheet: {
    borderTopLeftRadius: 34, borderTopRightRadius: 34, borderWidth: 1, borderBottomWidth: 0,
    paddingHorizontal: 24, paddingTop: 12, alignItems: 'center', overflow: 'hidden',
  },
  grabber: { width: 42, height: 4, borderRadius: 2, marginBottom: 20 },
  badge: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginBottom: 14, opacity: 0.9 },
  title: { fontSize: 23, textAlign: 'center', letterSpacing: 0.2 },
  subtitle: { fontSize: 14, textAlign: 'center', marginTop: 6, letterSpacing: 0.2 },
  statusRow: { minHeight: 34, alignItems: 'center', justifyContent: 'center', marginTop: 6, marginBottom: 8 },
  error: { fontSize: 13.5, textAlign: 'center', fontWeight: '500' },
  pad: { alignItems: 'center', gap: 14 },
  padRow: { flexDirection: 'row', gap: 26 },
  keyText: { fontSize: 30 },
  forgotBtn: { marginTop: 18, paddingVertical: 6, paddingHorizontal: 12 },
  link: { fontSize: 14.5, fontWeight: '600', letterSpacing: 0.3 },
  cancelBtn: { marginTop: 6, paddingVertical: 8, paddingHorizontal: 24 },
  cancel: { fontSize: 14.5, fontWeight: '500' },
});
