import React, { useRef, useState, useEffect, useLayoutEffect } from 'react';
import { View, Text, StyleSheet, Image, Pressable, Linking, ScrollView, Animated, Easing } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import PrimaryButton from '../../components/PrimaryButton';
import { usePalette, Glow, Rise, serifFont } from '../../components/PinParts';

const UB3_LOGO = require('../../assets/images/logo.png');

function formatDateTime(date) {
  const d = date instanceof Date ? date : new Date(date);
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' });
  const monthDay = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  return weekday + ', ' + monthDay + '  \u2022  ' + time;
}

function statusInfo(status, dark) {
  const s = String(status || 'success').toLowerCase();
  if (s === 'pending' || s === 'processing') return { color: '#F59E0B', icon: 'time-outline', label: 'Pending' };
  if (s === 'failed' || s === 'error') return { color: dark ? '#FB7185' : '#DC2626', icon: 'close', label: 'Failed' };
  return { color: dark ? '#34D399' : '#16A34A', icon: 'checkmark', label: 'Successful' };
}

// Splits "NGN 1,000.00" or "0.5 SOL" into a small currency part and a big number part.
function cap(s) {
  const t = String(s == null ? '' : s);
  return t.charAt(0).toUpperCase() + t.slice(1);
}

function splitAmount(a) {
  const s = String(a == null ? '' : a).trim();
  let m = s.match(/^(NGN|USD|\u20A6|\$)\s*(.+)$/);
  if (m) return { cur: m[1], num: m[2], curFirst: true };
  m = s.match(/^([\d.,]+)\s*(.*)$/);
  if (m) return { cur: m[2], num: m[1], curFirst: false };
  return { cur: '', num: s, curFirst: false };
}

export default function TransactionReceiptScreen({ navigation, route }) {
  const p = usePalette();
  const colors = p.colors;
  const styles = getStyles(p);
  const insets = useSafeAreaInsets();
  const {
    amountPrefix = '',
    amount,
    topRightLabel,
    topRightIcon = 'business-outline',
    topRightImage,
    rows = [],
    explorerUrl,
    date,
    status,
  } = route.params;

  const [sharing, setSharing] = useState(false);
  const [saveState, setSaveState] = useState('idle');
  const [ready, setReady] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState(-1);
  const [box, setBox] = useState(null);
  const shotRef = useRef();
  const enter = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(0)).current;
  const rip = useRef(new Animated.Value(0)).current;
  const st = statusInfo(status, p.dark);
  const sign = String(amountPrefix || '').trim();
  const amt = splitAmount(amount);
  const OUT_W = 1440;
  const shotOpts = box && box.w > 0
    ? { format: 'png', quality: 1, width: OUT_W, height: Math.round(box.h * OUT_W / box.w) }
    : { format: 'png', quality: 1 };

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 1000, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 90, delay: 120, useNativeDriver: true }).start();
    Animated.timing(rip, { toValue: 1, duration: 950, delay: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const t = setTimeout(() => setReady(true), 1050);
    return () => clearTimeout(t);
  }, []);

  const onDone = () => {
    if (route.params && route.params.dismissTo) {
      navigation.navigate(route.params.dismissTo);
    } else {
      navigation.goBack();
    }
  };

  const onReport = () => {
    const idRow = rows.find((r) => /session id|reference|tx hash/i.test(r.label));
    const typeRow = rows.find((r) => r.label === 'Type');
    const lines = [
      'Issue with a transaction',
      '',
      'Type: ' + (typeRow ? cap(typeRow.value) : (topRightLabel || '')),
      'Amount: ' + amountPrefix + amount,
      'Date: ' + formatDateTime(date ? new Date(date) : new Date()),
    ];
    if (idRow) lines.push(idRow.label + ': ' + (idRow.copyValue || idRow.value));
    lines.push('', 'What went wrong: ');
    navigation.navigate('ProfileTab', { screen: 'Support', params: { report: true, prefill: lines.join('\n') } });
  };

  const openExplorer = () => {
    if (explorerUrl) Linking.openURL(explorerUrl);
  };

  const copy = async (value, i) => {
    await Clipboard.setStringAsync(value);
    setCopiedIdx(i);
    setTimeout(() => setCopiedIdx(-1), 1400);
  };

  const onSave = async () => {
    if (saveState === 'busy') return;
    setSaveState('busy');
    try {
      const uri = await shotRef.current.capture();
      let ML = null;
      try { ML = require('expo-media-library'); } catch (e) { ML = null; }
      let saved = false;
      if (ML) {
        try {
          const perm = await ML.requestPermissionsAsync(true);
          if (perm && perm.granted) { await ML.saveToLibraryAsync(uri); saved = true; }
          else { setSaveState('denied'); setTimeout(() => setSaveState('idle'), 2600); return; }
        } catch (e) { saved = false; }
      }
      if (!saved) {
        if (await Sharing.isAvailableAsync()) { await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Save receipt' }); setSaveState('idle'); return; }
        setSaveState('failed'); setTimeout(() => setSaveState('idle'), 2600); return;
      }
      setSaveState('saved');
      setTimeout(() => setSaveState('idle'), 2200);
    } catch (e) {
      setSaveState('failed');
      setTimeout(() => setSaveState('idle'), 2600);
    }
  };

  const onShare = async () => {
    try {
      setSharing(true);
      const uri = await shotRef.current.capture();
      const available = await Sharing.isAvailableAsync();
      if (available) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share receipt' });
      }
    } catch (e) {
      console.error('Share failed', e);
    } finally {
      setSharing(false);
    }
  };

  const popScale = pop.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] });
  const ripOp = rip.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] });
  const ripSc = rip.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] });

  const numEl = (
    <Text style={[styles.amountNum, serifFont]} numberOfLines={1} adjustsFontSizeToFit>{amt.num}</Text>
  );
  const curEl = amt.cur ? <Text style={styles.amountCur}>{amt.cur}</Text> : null;

  return (
    <View style={styles.root}>
      <Glow id="rcRoot" size={440} color={p.glowA} opacity={p.dark ? 0.4 : 0.22} style={{ position: 'absolute', top: -170, right: -150 }} />

      <ScrollView
        contentContainerStyle={{ paddingTop: insets.top + 16, paddingHorizontal: 20, paddingBottom: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <ViewShot ref={shotRef} options={shotOpts} style={styles.shotWrap}>
          <View style={styles.card} onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
            <LinearGradient colors={[p.sheetTop, p.sheetBottom]} style={StyleSheet.absoluteFill} />
            <Glow id="rcCardA" size={300} color={p.glowA} opacity={p.dark ? 0.42 : 0.2} style={{ position: 'absolute', top: -140, right: -110 }} />
            <Glow id="rcCardB" size={280} color={p.glowB} opacity={p.dark ? 0.3 : 0.14} style={{ position: 'absolute', top: 120, left: -150 }} />

            <View style={styles.hero}>
              <Rise enter={enter} at={0} style={styles.headerRow}>
                <View style={styles.brandRow}>
                  <Image source={UB3_LOGO} style={styles.brandLogo} resizeMode="contain" />
                  <Text style={[styles.brandText, serifFont]}>UB3 Pay</Text>
                </View>
                <View style={styles.topRightPill}>
                  {topRightImage ? (
                    <Image source={{ uri: topRightImage }} style={styles.topRightImg} />
                  ) : (
                    <Ionicons name={topRightIcon} size={14} color={p.accent} />
                  )}
                  <Text style={styles.topRightText} numberOfLines={1}>{cap(topRightLabel)}</Text>
                </View>
              </Rise>

              <View style={styles.sealWrap}>
                <Glow id="rcSeal" size={200} color={st.color} opacity={p.dark ? 0.5 : 0.28} style={{ position: 'absolute' }} />
                <Animated.View
                  pointerEvents="none"
                  style={[styles.sealRipple, { borderColor: st.color, opacity: ripOp, transform: [{ scale: ripSc }] }]}
                />
                <Animated.View
                  style={[styles.seal, { borderColor: st.color, backgroundColor: st.color + '22', opacity: pop, transform: [{ scale: popScale }] }]}
                >
                  <Ionicons name={st.icon} size={40} color={st.color} />
                </Animated.View>
              </View>

              <Rise enter={enter} at={0.18} style={{ alignItems: 'center' }}>
                <Text style={[styles.statusLabel, { color: st.color }]}>{st.label}</Text>
              </Rise>

              <Rise enter={enter} at={0.28} style={styles.amountRow}>
                {sign ? <Text style={[styles.amountSign, { color: sign === '+' ? st.color : p.sub }]}>{sign}</Text> : null}
                {amt.curFirst ? curEl : null}
                {numEl}
                {!amt.curFirst ? curEl : null}
              </Rise>

              <Rise enter={enter} at={0.36} style={{ alignItems: 'center' }}>
                <Text style={styles.dateTime}>{formatDateTime(date ? new Date(date) : new Date())}</Text>
              </Rise>
            </View>

            <View style={styles.perf}>
              <View style={[styles.notch, { left: -12 }]} />
              <View style={[styles.notch, { right: -12 }]} />
              <View style={styles.dashWrap}>
                <View style={styles.dashLine} />
              </View>
            </View>

            <Rise enter={enter} at={0.5} style={styles.body}>
              {rows.map((row, i) => (
                <View key={i} style={[styles.row, i > 0 && styles.rowBorder]}>
                  <Text style={styles.rowLabel}>{row.label}</Text>
                  <View style={styles.rowRight}>
                    {row.label === 'Type'
                      ? <Text style={[styles.rowType, serifFont]}>{cap(row.value)}</Text>
                      : <Text style={styles.rowValue}>{row.value}</Text>}
                    {row.copyValue && !sharing ? (
                      <Pressable hitSlop={8} style={styles.copyBtn} onPress={() => copy(row.copyValue, i)}>
                        <Ionicons
                          name={copiedIdx === i ? 'checkmark' : 'copy-outline'}
                          size={14}
                          color={copiedIdx === i ? st.color : p.accent}
                        />
                      </Pressable>
                    ) : null}
                  </View>
                </View>
              ))}
            </Rise>

            <View style={styles.footMark}>
              <Ionicons name="shield-checkmark-outline" size={14} color={p.accent} />
              <Text style={styles.footMarkText}>UB3 Pay receipt  {'\u2022'}  ub3.org</Text>
            </View>
          </View>
        </ViewShot>
      </ScrollView>

      <View style={styles.footer}>
        <View style={styles.actionRow}>
          {explorerUrl ? (
            <Pressable style={({ pressed }) => [styles.actionBtn, pressed && { opacity: 0.85 }]} onPress={openExplorer}>
              <LinearGradient colors={['#8B5CF6', '#5B21B6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 18 }]} />
              <Ionicons name="open-outline" size={16} color="#fff" />
              <Text style={styles.explorerLabel} numberOfLines={1} adjustsFontSizeToFit>View on Block Explorer</Text>
            </Pressable>
          ) : null}
          <Pressable
            style={({ pressed }) => [styles.actionBtn, styles.shareBtn, pressed && { opacity: 0.85 }, !ready && { opacity: 0.5 }]}
            onPress={onSave}
            disabled={saveState === 'busy' || !ready}
          >
            <Ionicons name={saveState === 'saved' ? 'checkmark-circle' : 'download-outline'} size={17} color={saveState === 'saved' ? '#16a34a' : p.accent} />
            <Text style={styles.shareLabel} numberOfLines={1} adjustsFontSizeToFit>{saveState === 'busy' ? 'Saving...' : saveState === 'saved' ? 'Saved to gallery' : saveState === 'denied' ? 'Allow photo access' : saveState === 'failed' ? 'Could not save' : 'Save'}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.actionBtn, styles.shareBtn, pressed && { opacity: 0.85 }, !ready && { opacity: 0.5 }]}
            onPress={onShare}
            disabled={sharing || !ready}
          >
            <Ionicons name="share-outline" size={17} color={p.accent} />
            <Text style={styles.shareLabel} numberOfLines={1} adjustsFontSizeToFit>{sharing ? 'Preparing...' : 'Share Receipt'}</Text>
          </Pressable>
        </View>
        <Pressable onPress={onReport} hitSlop={8} style={styles.reportBtn}>
          <Ionicons name="flag-outline" size={15} color={p.sub} />
          <Text style={styles.reportText}>Report a problem</Text>
        </Pressable>
        <PrimaryButton title="Done" onPress={onDone} />
        <View style={{ height: Math.max(insets.bottom, 10) }} />
      </View>
    </View>
  );
}

const getStyles = (p) => StyleSheet.create({
  root: { flex: 1, backgroundColor: p.base, overflow: 'hidden' },
  shotWrap: { backgroundColor: p.base },
  card: {
    borderRadius: 30, overflow: 'hidden', borderWidth: 1, borderColor: p.sheetEdge,
    shadowColor: '#000', shadowOpacity: p.dark ? 0.45 : 0.12, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 10,
  },
  hero: { paddingHorizontal: 22, paddingTop: 22, paddingBottom: 26, alignItems: 'center' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', alignSelf: 'stretch' },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandLogo: { width: 34, height: 34, borderRadius: 10 },
  brandText: { color: p.text, fontSize: 18, letterSpacing: 0.3 },
  topRightPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 14, borderWidth: 1, borderColor: p.keyEdge,
    backgroundColor: p.keyFill, paddingHorizontal: 12, paddingVertical: 6, maxWidth: '55%',
  },
  topRightImg: { width: 16, height: 16, borderRadius: 8 },
  topRightText: { color: p.text, fontSize: 12.5, fontWeight: '600', flexShrink: 1, letterSpacing: 0.2 },
  sealWrap: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center', marginTop: 24 },
  sealRipple: { position: 'absolute', width: 88, height: 88, borderRadius: 44, borderWidth: 2 },
  seal: { width: 88, height: 88, borderRadius: 44, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  statusLabel: { fontSize: 14, fontWeight: '700', letterSpacing: 0.6, marginTop: 14 },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', marginTop: 8, maxWidth: '100%', gap: 8 },
  amountSign: { fontSize: 30, fontWeight: '300' },
  amountCur: { color: p.sub, fontSize: 17, fontWeight: '600', letterSpacing: 0.5 },
  amountNum: { color: p.text, fontSize: 44, letterSpacing: 0.3, flexShrink: 1 },
  dateTime: { color: p.sub, fontSize: 13, marginTop: 10, letterSpacing: 0.2 },
  perf: { height: 24, justifyContent: 'center' },
  notch: { position: 'absolute', top: 0, width: 24, height: 24, borderRadius: 12, backgroundColor: p.base },
  dashWrap: { height: 1, overflow: 'hidden', marginHorizontal: 22 },
  dashLine: { height: 2, borderWidth: 1, borderStyle: 'dashed', borderColor: p.keyEdge, borderRadius: 1 },
  body: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 14, gap: 16 },
  rowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.keyEdge },
  rowLabel: { color: p.sub, fontSize: 13.5, flexShrink: 0, maxWidth: '40%', letterSpacing: 0.1 },
  rowRight: { flex: 1, flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', gap: 10 },
  rowValue: { color: p.text, fontSize: 15, fontWeight: '600', textAlign: 'right', flexShrink: 1 },
  rowType: { color: p.accent, fontSize: 18, letterSpacing: 0.3, textAlign: 'right', flexShrink: 1 },
  copyBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: p.keyFill, borderWidth: 1, borderColor: p.keyEdge, alignItems: 'center', justifyContent: 'center' },
  footMark: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingTop: 10, paddingBottom: 20 },
  footMarkText: { color: p.sub, fontSize: 12, letterSpacing: 0.3 },
  footer: { paddingHorizontal: 20, paddingTop: 8 },
  reportBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingVertical: 10, marginBottom: 6 },
  reportText: { color: p.sub, fontSize: 13.5, fontWeight: '600', letterSpacing: 0.2 },
  actionRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 52, borderRadius: 18, paddingHorizontal: 12, overflow: 'hidden' },
  explorerLabel: { color: '#fff', fontWeight: '700', fontSize: 13, flexShrink: 1 },
  shareBtn: { backgroundColor: p.keyFill, borderWidth: 1, borderColor: p.keyEdge },
  shareLabel: { color: p.text, fontWeight: '700', fontSize: 13, flexShrink: 1 },
});
