import React, { useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../context/ThemeContext';
import { apiGet } from '../../services/api';
import { INK } from '../../components/dex/kit';
import { PulseDot } from '../../components/dex/live';

const SHADOW = '#2a1260';
const COIN_COLOR = { SOL: '#9945FF', ETH: '#627EEA', BNB: '#F3BA2F', USDT: '#26A17B', USDC: '#2775CA', BTC: '#F7931A' };
const CHAIN_LABEL = { solana: 'Solana', bsc: 'BNB Chain', base: 'Base', arbitrum: 'Arbitrum', optimism: 'Optimism', robinhood: 'Robinhood', ethereum: 'Ethereum' };

function money(n, dp) {
  const v = Number(n);
  if (!isFinite(v)) return '-';
  return v.toFixed(dp === undefined ? 2 : dp).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}
function ago(ms) {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 10) return 'just now';
  if (s < 60) return s + 's ago';
  return Math.round(s / 60) + 'm ago';
}

export default function RatesScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [, setTick] = useState(0);
  const alive = useRef(true);

  const load = useCallback(async () => {
    try {
      const r = await apiGet('/swap-crypto/rates');
      if (!alive.current) return;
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

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.violet} />}
      >
        <LinearGradient colors={INK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 14 }]}>
          <View style={styles.glowA} />
          <View style={styles.glowB} />
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.back}>
            <Feather name="arrow-left" size={20} color="#fff" />
          </Pressable>
          <Text style={styles.title}>Rates</Text>
          <Text style={styles.subtitle}>What each coin is worth in Naira</Text>
          <View style={styles.pill}>
            <PulseDot color={paused ? '#FBBF24' : '#34D399'} size={5} />
            <Text style={styles.pillText} numberOfLines={1}>
              {paused ? 'Naira rate not available right now' : data && data.usdNgn ? '$1 = ₦' + money(data.usdNgn) + ' · updated ' + ago(data.updatedAt || Date.now()) : 'Loading rates...'}
            </Text>
          </View>
        </LinearGradient>

        <View style={styles.body}>
          {data && data.live === false ? (
            <View style={styles.notice}>
              <Feather name="clock" size={16} color={colors.violet} />
              <Text style={styles.noticeText}>Swapping to Naira is coming soon. These are the rates you will get when it opens.</Text>
            </View>
          ) : null}
          {err ? <Text style={styles.err}>{err}</Text> : null}

          <View style={styles.card}>
            {!data && !err ? <Text style={styles.empty}>Loading...</Text> : null}
            {coins.map((c, i) => (
              <View key={c.symbol} style={[styles.row, i > 0 && styles.rowLine]}>
                <View style={[styles.coin, { backgroundColor: COIN_COLOR[c.symbol] || colors.violet }]}>
                  <Text style={styles.coinText}>{c.symbol.slice(0, 1)}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sym}>{c.symbol}</Text>
                  <Text style={styles.sub} numberOfLines={1}>{c.name}{c.networks && c.networks.length ? ' · ' + c.networks.map((n) => CHAIN_LABEL[n] || n).join(', ') : ''}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  {c.youGetNgn ? (
                    <>
                      <Text style={styles.price}>₦{money(c.youGetNgn, c.youGetNgn >= 1000 ? 0 : 2)}</Text>
                      <Text style={styles.sub}>${money(c.usd, c.usd >= 100 ? 2 : 4)} · {c.feePct}% fee in</Text>
                    </>
                  ) : (
                    <>
                      <Text style={styles.price}>${money(c.usd, c.usd >= 100 ? 2 : 4)}</Text>
                      <Text style={styles.sub}>Naira rate unavailable</Text>
                    </>
                  )}
                </View>
              </View>
            ))}
          </View>
          <Text style={styles.foot}>Amounts are for 1 coin and include our fee. Rates move with the market. The final amount is shown before you confirm any swap.</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { backgroundColor: '#4C1D95', paddingBottom: 46, paddingHorizontal: 20, borderBottomLeftRadius: 38, borderBottomRightRadius: 38, overflow: 'hidden' },
  glowA: { position: 'absolute', top: -60, right: -50, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.09)' },
  glowB: { position: 'absolute', bottom: -80, left: -60, width: 240, height: 240, borderRadius: 120, backgroundColor: 'rgba(139,92,246,0.35)' },
  back: { width: 40, height: 40, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', marginBottom: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  title: { color: '#FFFFFF', fontSize: 28, fontWeight: '800' },
  subtitle: { color: 'rgba(255,255,255,0.78)', fontSize: 13, marginTop: 3 },
  pill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, marginTop: 16, backgroundColor: 'rgba(255,255,255,0.16)', borderRadius: 14, paddingHorizontal: 12, paddingVertical: 6, maxWidth: '100%' },
  pillText: { color: '#fff', fontSize: 12, fontWeight: '700', flexShrink: 1 },
  body: { paddingHorizontal: 20, marginTop: -22 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bgCard, borderRadius: 18, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: colors.border },
  noticeText: { flex: 1, color: colors.textSecondary, fontSize: 13, lineHeight: 19 },
  err: { color: colors.danger, fontSize: 13, textAlign: 'center', marginBottom: 12 },
  card: { backgroundColor: colors.bgCard, borderRadius: 26, paddingHorizontal: 18, paddingVertical: 6, shadowColor: SHADOW, shadowOpacity: 0.22, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 },
  rowLine: { borderTopWidth: 1, borderTopColor: colors.border },
  coin: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  coinText: { color: '#fff', fontSize: 18, fontWeight: '800' },
  sym: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  price: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  empty: { color: colors.textSecondary, textAlign: 'center', paddingVertical: 28 },
  foot: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 16, paddingHorizontal: 10 },
});
