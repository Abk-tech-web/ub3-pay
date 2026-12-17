import React, { useState, useEffect, useLayoutEffect } from 'react';
import { View, Text, StyleSheet, Switch, Pressable, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { biometricAvailable, biometricLabel, authenticate, getBioPref, setBioPref, getPayBio, savePayPin, clearPayPin, getLockOff, setLockOff } from '../../services/biometric';
import PinPad from '../../components/PinPad';
import { apiPost } from '../../services/api';

const SHADOW = '#2a1260';

export default function SecuritySettingsScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const { user } = useAuth();
  const uid = user && user.uid;

  const [avail, setAvail] = useState(false);
  const [label, setLabel] = useState('Biometrics');
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [payOn, setPayOn] = useState(false);
  const [lockOff, setLockOffState] = useState(false);
  const [pinFor, setPinFor] = useState(null);
  const [pinErr, setPinErr] = useState('');
  const [pinBusy, setPinBusy] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const a = await biometricAvailable();
      const pref = uid ? await getBioPref(uid) : null;
      const pp = uid ? await getPayBio(uid) : null;
      const lo = uid ? await getLockOff(uid) : null;
      const l = a ? await biometricLabel() : 'Biometrics';
      if (!alive) return;
      setAvail(a);
      setLabel(l);
      setOn(a && pref === '1');
      setPayOn(a && pp === '1');
      setLockOffState(lo === '1');
      setReady(true);
    })();
    return () => { alive = false; };
  }, [uid]);

  const onToggle = async (v) => {
    if (!uid) return;
    if (v) {
      const ok = await authenticate('Confirm to enable ' + label);
      if (!ok) return;
      await setBioPref(uid, '1');
      setOn(true);
    } else {
      await setBioPref(uid, '0');
      setOn(false);
    }
  };

  const bioIcon = label.indexOf('Face') === 0 ? 'smile' : 'unlock';

  const onPayToggle = async (v) => {
    if (!uid) return;
    if (!v) { await clearPayPin(uid); setPayOn(false); return; }
    const ok = await authenticate('Confirm to approve payments with ' + label);
    if (!ok) return;
    setPinErr('');
    setPinFor('pay');
  };
  const onLockToggle = (v) => {
    if (!uid) return;
    if (v) { setLockOff(uid, '0'); setLockOffState(false); return; }
    Alert.alert('Turn off the app lock?', 'Anyone who opens your phone can then open UB3 Pay. Payments will still ask for your PIN.', [
      { text: 'Keep it on', style: 'cancel' },
      { text: 'Turn off', style: 'destructive', onPress: () => { setPinErr(''); setPinFor('lock'); } },
    ]);
  };
  const onPinDone = async (pin) => {
    setPinBusy(true);
    try {
      await apiPost('/pin/verify', { pin: pin });
    } catch (e) {
      setPinBusy(false);
      setPinErr('Wrong PIN. Try again.');
      return;
    }
    if (pinFor === 'pay') { const saved = await savePayPin(uid, pin); setPayOn(!!saved); }
    if (pinFor === 'lock') { await setLockOff(uid, '1'); setLockOffState(true); }
    setPinBusy(false);
    setPinFor(null);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={10} style={styles.backBtn}>
          <Feather name="arrow-left" size={22} color={colors.textPrimary} />
        </Pressable>
        <Text style={styles.topTitle}>Security</Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={[styles.iconTile, { backgroundColor: 'rgba(124,58,237,0.14)' }]}>
              <Feather name={bioIcon} size={20} color={colors.violet} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>{label} unlock</Text>
              <Text style={styles.rowSub}>
                {!ready ? 'Checking this phone...' : avail ? 'Open UB3 Pay without typing your PIN.' : 'Not available. Set up a fingerprint or face unlock in your phone settings first.'}
              </Text>
            </View>
            <Switch
              value={on}
              onValueChange={onToggle}
              disabled={!ready || !avail}
              trackColor={{ true: colors.violet, false: colors.border }}
              thumbColor="#FFFFFF"
            />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={[styles.iconTile, { backgroundColor: 'rgba(52,211,153,0.16)' }]}>
              <Feather name="check-circle" size={20} color={colors.violet} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Approve payments with {label}</Text>
              <Text style={styles.rowSub}>{avail ? 'Skip typing your PIN when you send, swap or trade.' : 'Not available. Set up a fingerprint or face unlock in your phone settings first.'}</Text>
            </View>
            <Switch value={payOn} onValueChange={onPayToggle} disabled={!ready || !avail} trackColor={{ true: colors.violet, false: colors.border }} thumbColor="#FFFFFF" />
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.row}>
            <View style={[styles.iconTile, { backgroundColor: 'rgba(251,146,60,0.16)' }]}>
              <Feather name="lock" size={20} color={colors.violet} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowLabel}>Lock app on open</Text>
              <Text style={styles.rowSub}>{lockOff ? 'Off. UB3 Pay opens without a PIN until you turn this back on.' : 'On. UB3 Pay asks for your PIN or ' + label + ' when you open it.'}</Text>
            </View>
            <Switch value={!lockOff} onValueChange={onLockToggle} disabled={!ready} trackColor={{ true: colors.violet, false: colors.border }} thumbColor="#FFFFFF" />
          </View>
        </View>

        <Pressable
          style={({ pressed }) => [styles.card, styles.row, pressed && { opacity: 0.85 }]}
          onPress={() => navigation.navigate('PinSetup')}
        >
          <View style={[styles.iconTile, { backgroundColor: 'rgba(167,139,250,0.18)' }]}>
            <Feather name="key" size={20} color={colors.violet} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowLabel}>Change transaction PIN</Text>
            <Text style={styles.rowSub}>Your PIN also unlocks the app.</Text>
          </View>
          <Feather name="chevron-right" size={20} color={colors.textSecondary} />
        </Pressable>

        <View style={styles.note}>
          <Feather name="shield" size={16} color={colors.violet} />
          <Text style={styles.noteText}>
            {lockOff ? 'The app lock is off. Payments still need your PIN or ' + label + '.' : 'The app locks when you open it, and again after you leave it for about 30 seconds. Your PIN always works as a backup.'}
          </Text>
        </View>
      </ScrollView>
      <PinPad
        visible={!!pinFor}
        title="Confirm your PIN"
        subtitle={pinFor === 'lock' ? 'Enter your PIN to turn off the app lock' : 'Enter your PIN to turn this on'}
        error={pinErr}
        busy={pinBusy}
        onComplete={onPinDone}
        onCancel={() => { setPinFor(null); setPinErr(''); }}
      />
    </SafeAreaView>
  );
}

const getStyles = (colors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  backBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  topTitle: { color: colors.textPrimary, fontSize: 17, fontWeight: '700' },
  body: { padding: 20, paddingBottom: 60 },
  card: {
    backgroundColor: colors.bgCard, borderRadius: 22, padding: 16, marginBottom: 16,
    shadowColor: SHADOW, shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 9 }, elevation: 7,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconTile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { color: colors.textPrimary, fontSize: 15, fontWeight: '700' },
  rowSub: { color: colors.textSecondary, fontSize: 12, marginTop: 3, lineHeight: 17 },
  note: { flexDirection: 'row', gap: 10, paddingHorizontal: 6, marginTop: 4, alignItems: 'flex-start' },
  noteText: { color: colors.textSecondary, fontSize: 12, flex: 1, lineHeight: 18 },
});
