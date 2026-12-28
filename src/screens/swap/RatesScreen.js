// RATES_UI_V2
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, RefreshControl, Animated, TextInput } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../context/ThemeContext';
import { apiGet } from '../../services/api';
import { INK } from '../../components/dex/kit';
import { PulseDot } from '../../components/dex/live';
import TokenIcon from '../../components/TokenIcon';

const SHADOW = '#2a1260';
const CHAIN_LABEL = { solana: 'Solana', bsc: 'BNB Chain', base: 'Base', arbitrum: 'Arbitrum', optimism: 'Optimism', robinhood: 'Robinhood', ethereum: 'Ethereum' };

function money(n, dp) {
  const v = Number(n);
  if (!isFinite(v)) return '-';
  const parts = v.toFixed(dp === undefined ? 2 : dp).split('.');
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return parts.join('.');
}
const usdText = (n) => '$' + money(n, n >= 1 ? 2 : 4);
const ngnText = (n) => '\u20A6' + money(n, n >= 1000 ? 0 : 2);
function ago(ms) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 10) return 'just now';
  if (s < 60) return s + 's ago';
  return Math.round(s / 60) + 'm ago';
}

function Rise({ index, children }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 420, delay: Math.min(index, 8) * 70, useNativeDriver: true }).start(); }, [v, index]);
  return (
    <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

let RATES_LAST = null;

export default function RatesScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
  const [data, setData] = useState(RATES_LAST);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [dirs, setDirs] = useState({});
  const [sel, setSel] = useState('');
  const [amt, setAmt] = useState('1');
  const [, setTick] = useState(0);
  const alive = useRef(true);
  const prev = useRef({});

  const load = useCallback(async () => {
    try {
      const r = await apiGet('/swap-crypto/rates');
      if (!alive.current) return;
      const d = {};
      ((r && r.coins) || []).forEach((c) => {
        const p = prev.current[c.symbol];
        if (p != null && c.youGetNgn != null && c.youGetNgn !== p) d[c.symbol] = c.youGetNgn > p ? 'up' : 'down';
        if (c.youGetNgn != null) prev.current[c.symbol] = c.youGetNgn;
      });
      if (Object.keys(d).length) setDirs((o) => Object.assign({}, o, d));
      RATES_LAST = r;
      setData(r);
      setErr('');
    } catch (e) {
      if (alive.current) setErr('Could not load rates. Pull down to try again.');
    }
  }, []);

  useFocusEffect(useCallback(() => {
    alive.current = true;
    load();
    const t1 = setInterval(load, 30000);
    const t2 = setInterval(() => setTick((x) => x + 1), 15000);
    return () => { alive.current = false; clearInterval(t1); clearInterval(t2); };
  }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };
  const coins = (data && data.coins) || [];
  const paused = !!(data && data.paused);
  const pick = coins.find((c) => c.symbol === sel) || coins[0];
  const amtNum = Number(String(amt).replace(/,/g, '')) || 0;
  const result = pick && pick.youGetNgn ? Math.floor(amtNum * pick.youGetNgn * 100) / 100 : null;

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.violet} />}
      >
        <LinearGradient colors={INK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 14 }]}>
          <View style={styles.glowA} />
          <View style={styles.glowB} />
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.back}>
            <Feather name="arrow-left" size={20} color="#fff" />
          </Pressable>
          <Text style={styles.title}>Rates</Text>
          <Text style={styles.subtitle}>What your coins are worth in Naira</Text>
          <View style={styles.dollarBox}>
            <Text style={styles.dollarLabel}>US DOLLAR</Text>
            <Text style={styles.dollarValue}>{paused || !(data && data.usdNgn) ? (data ? 'Unavailable' : '...') : '$1 = \u20A6' + money(data.usdNgn, 2)}</Text>
          </View>
          <View style={styles.pill}>
            <PulseDot color={paused ? '#FBBF24' : '#34D399'} size={5} />
            <Text style={styles.pillText} numberOfLines={1}>
              {paused ? 'Naira rate paused for now' : data ? 'Live \u00B7 updated ' + ago(data.updatedAt || Date.now()) : 'Loading rates...'}
            </Text>
          </View>
        </LinearGradient>

        <View style={styles.body}>
          {data && data.live === false ? (
            <View style={styles.notice}>
              <View style={styles.noticeIcon}><Feather name="clock" size={15} color={colors.violet} /></View>
              <Text style={styles.noticeText}>Swapping to Naira is coming soon. These are the rates you will get when it opens.</Text>
            </View>
          ) : null}
          {err ? <Text style={styles.err}>{err}</Text> : null}

          {!data && !err ? [0, 1, 2, 3].map((i) => (
            <View key={i} style={[styles.card, { opacity: 0.55 }]}>
              <View style={[styles.skel, { width: 48, height: 48, borderRadius: 24 }]} />
              <View style={{ flex: 1, gap: 8 }}>
                <View style={[styles.skel, { width: 70, height: 14 }]} />
                <View style={[styles.skel, { width: 130, height: 10 }]} />
              </View>
              <View style={{ gap: 8, alignItems: 'flex-end' }}>
                <View style={[styles.skel, { width: 90, height: 16 }]} />
                <View style={[styles.skel, { width: 60, height: 10 }]} />
              </View>
            </View>
          )) : null}

          {coins.map((c, i) => {
            const nets = c.networks || [];
            const dir = dirs[c.symbol];
            return (
              <Rise key={c.symbol} index={i}>
                <View style={styles.card}>
                  <TokenIcon symbol={c.symbol} size={48} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.sym}>{c.symbol}</Text>
                    <Text style={styles.sub} numberOfLines={1}>{c.name}</Text>
                    <View style={styles.chips}>
                      {nets.slice(0, 3).map((n) => (<View key={n} style={styles.chip}><Text style={styles.chipText}>{CHAIN_LABEL[n] || n}</Text></View>))}
                      {nets.length > 3 ? <View style={styles.chip}><Text style={styles.chipText}>+{nets.length - 3}</Text></View> : null}
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    {c.youGetNgn ? (
                      <>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          {dir ? <Feather name={dir === 'up' ? 'arrow-up-right' : 'arrow-down-right'} size={15} color={dir === 'up' ? '#10B981' : colors.danger} /> : null}
                          <Text style={styles.price}>{ngnText(c.youGetNgn)}</Text>
                        </View>
                        <Text style={styles.sub}>{usdText(c.usd)} each</Text>
                        <View style={styles.fee}><Text style={styles.feeText}>{c.feePct}% fee</Text></View>
                      </>
                    ) : (
                      <>
                        <Text style={styles.price}>{c.usd > 0 ? usdText(c.usd) : '-'}</Text>
                        <Text style={styles.sub}>Naira rate unavailable</Text>
                      </>
                    )}
                  </View>
                </View>
              </Rise>
            );
          })}

          {pick && coins.some((c) => c.youGetNgn) ? (
            <Rise index={coins.length}>
              <View style={styles.calc}>
                <Text style={styles.calcTitle}>Quick convert</Text>
                <View style={styles.pickRow}>
                  {coins.filter((c) => c.youGetNgn).map((c) => {
                    const on = pick.symbol === c.symbol;
                    return (
                      <Pressable key={c.symbol} onPress={() => setSel(c.symbol)} style={[styles.pick, on && styles.pickOn]}>
                        <Text style={[styles.pickText, on && { color: '#fff' }]}>{c.symbol}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={styles.inputWrap}>
                  <TextInput value={amt} onChangeText={(v) => setAmt(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={colors.textSecondary} style={styles.input} />
                  <Text style={styles.inputSym}>{pick.symbol}</Text>
                </View>
                <View style={styles.resultBox}>
                  <Text style={styles.resultLabel}>You get about</Text>
                  <Text style={styles.resultValue}>{result != null ? '\u20A6' + money(result, 2) : '-'}</Text>
                </View>
              </View>
            </Rise>
          ) : null}

          <Text style={styles.foot}>Amounts include our fee. Rates move with the market. The final amount is shown before you confirm any swap.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { backgroundColor: '#4C1D95', paddingBottom: 50, paddingHorizontal: 20, borderBottomLeftRadius: 38, borderBottomRightRadius: 38, overflow: 'hidden' },
  glowA: { position: 'absolute', top: -60, right: -50, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.09)' },
  glowB: { position: 'absolute', bottom: -80, left: -60, width: 240, height: 240, borderRadius: 120, backgroundColor: 'rgba(139,92,246,0.35)' },
  back: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', marginBottom: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  title: { color: '#FFFFFF', fontSize: 30, fontWeight: '800' },
  subtitle: { color: 'rgba(255,255,255,0.78)', fontSize: 13, marginTop: 3 },
  dollarBox: { marginTop: 18 },
  dollarLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  dollarValue: { color: '#fff', fontSize: 30, fontWeight: '800', marginTop: 2 },
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, marginTop: 14, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, maxWidth: '100%' },
  pillText: { color: '#fff', fontSize: 12, fontWeight: '700', flexShrink: 1 },
  body: { paddingHorizontal: 18, marginTop: -26 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bgCard, borderRadius: 18, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  noticeIcon: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(139,92,246,0.14)', alignItems: 'center', justifyContent: 'center' },
  noticeText: { flex: 1, color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  err: { color: colors.danger, fontSize: 13, textAlign: 'center', marginBottom: 12 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: colors.bgCard, borderRadius: 24, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: colors.border, shadowColor: SHADOW, shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  skel: { backgroundColor: colors.border, borderRadius: 8 },
  sym: { color: colors.textPrimary, fontSize: 17, fontWeight: '800' },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 7 },
  chip: { backgroundColor: 'rgba(139,92,246,0.12)', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3 },
  chipText: { color: colors.violet, fontSize: 10, fontWeight: '700' },
  price: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  fee: { marginTop: 6, backgroundColor: 'rgba(16,185,129,0.12)', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  feeText: { color: '#10B981', fontSize: 10, fontWeight: '800' },
  calc: { backgroundColor: colors.bgCard, borderRadius: 26, padding: 18, marginTop: 6, borderWidth: 1, borderColor: colors.border, shadowColor: SHADOW, shadowOpacity: 0.16, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  calcTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800', marginBottom: 12 },
  pickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  pick: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, borderWidth: 1, borderColor: colors.border },
  pickOn: { backgroundColor: colors.violet, borderColor: colors.violet },
  pickText: { color: colors.textSecondary, fontSize: 13, fontWeight: '800' },
  inputWrap: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 14 },
  input: { flex: 1, color: colors.textPrimary, fontSize: 22, fontWeight: '800', paddingVertical: 12 },
  inputSym: { color: colors.textSecondary, fontSize: 14, fontWeight: '800' },
  resultBox: { marginTop: 12, backgroundColor: 'rgba(139,92,246,0.10)', borderRadius: 16, padding: 14 },
  resultLabel: { color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  resultValue: { color: colors.violet, fontSize: 26, fontWeight: '800', marginTop: 4 },
  foot: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 18, paddingHorizontal: 10 },
});
