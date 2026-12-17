import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { getUsdPrice } from '../services/rateService';

const GREEN = '#34D399';
const RED = '#FB7185';
const STABLE = ['USDC', 'USDT', 'USD', 'DAI', 'BUSD', 'FDUSD'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = 86400000;

function isSwap(it) {
  return it.kind === 'swap' || String(it.label || '').toLowerCase().indexOf('swap') >= 0;
}
function isDone(it) {
  const s = String(it.status || '').toLowerCase();
  return s === 'success' || s === 'completed' || s === 'confirmed';
}
// 1,234.50 for normal sums, 1.25M for very large ones
function money(n, sign) {
  const v = Number(n) || 0;
  let body;
  if (v >= 1e9) body = (v / 1e9).toFixed(2).replace(/\.?0+$/, '') + 'B';
  else if (v >= 1e7) body = (v / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
  else body = v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return sign + body;
}

function Tile({ title, icon, inn, out, sign }) {
  const total = inn + out;
  const inShare = total > 0 ? Math.max(0.04, Math.min(0.96, inn / total)) : 0.5;
  const net = inn - out;
  return (
    <View style={styles.tile}>
      <View style={styles.tileHead}>
        <View style={styles.tileIcon}><Feather name={icon} size={14} color="#fff" /></View>
        <Text style={styles.tileTitle}>{title}</Text>
      </View>

      <View style={styles.line}>
        <View style={[styles.dot, { backgroundColor: 'rgba(52,211,153,0.2)' }]}><Feather name="arrow-down-left" size={13} color={GREEN} /></View>
        <Text style={styles.lineLabel}>Received</Text>
      </View>
      <Text style={[styles.amount, { color: GREEN }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{money(inn, sign)}</Text>

      <View style={[styles.line, { marginTop: 14 }]}>
        <View style={[styles.dot, { backgroundColor: 'rgba(251,113,133,0.2)' }]}><Feather name="arrow-up-right" size={13} color={RED} /></View>
        <Text style={styles.lineLabel}>Sent</Text>
      </View>
      <Text style={[styles.amount, { color: RED }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{money(out, sign)}</Text>

      <View style={styles.bar}>
        {total > 0 ? (
          <>
            <View style={{ flex: inShare, backgroundColor: GREEN, borderTopLeftRadius: 4, borderBottomLeftRadius: 4 }} />
            <View style={{ flex: 1 - inShare, backgroundColor: RED, borderTopRightRadius: 4, borderBottomRightRadius: 4 }} />
          </>
        ) : <View style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 4 }} />}
      </View>
      <Text style={styles.net}>{total > 0 ? 'Net ' + (net >= 0 ? '+' : '-') + money(Math.abs(net), sign) : 'No activity'}</Text>
    </View>
  );
}

// Money in and money out, for one month or for up to the last 12 months. Swaps are not counted.
export default function HistorySummary({ items }) {
  const [mode, setMode] = useState('month');
  const [back, setBack] = useState(0);
  const [prices, setPrices] = useState({});

  const symbols = useMemo(() => {
    const set = {};
    (items || []).forEach((it) => { if (it.symbol && it.symbol !== 'NGN' && !isSwap(it)) set[String(it.symbol).toUpperCase()] = 1; });
    return Object.keys(set);
  }, [items]);

  useEffect(() => {
    let alive = true;
    symbols.forEach((s) => {
      if (STABLE.indexOf(s) >= 0) return;
      Promise.resolve(getUsdPrice(s)).then((p) => { if (alive && Number(p) > 0) setPrices((o) => Object.assign({}, o, { [s]: Number(p) })); }).catch(() => {});
    });
    return () => { alive = false; };
  }, [symbols.join(',')]);

  const range = useMemo(() => {
    const now = new Date();
    if (mode === 'all') return { from: now.getTime() - 365 * DAY, to: now.getTime() + DAY, label: 'Last 12 months' };
    const start = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const end = new Date(now.getFullYear(), now.getMonth() - back + 1, 1);
    return { from: start.getTime(), to: end.getTime(), label: MONTHS[start.getMonth()] + ' ' + start.getFullYear() };
  }, [mode, back]);

  const t = useMemo(() => {
    const r = { ngnIn: 0, ngnOut: 0, cIn: 0, cOut: 0 };
    (items || []).forEach((it) => {
      if (!isDone(it) || isSwap(it)) return;
      const at = new Date(it.at).getTime();
      if (!(at >= range.from && at < range.to)) return;
      const amt = Math.abs(Number(it.amount));
      if (!(amt > 0)) return;
      const dir = it.direction === 'out' ? 'out' : it.direction === 'in' ? 'in' : null;
      if (!dir) return;
      if (it.symbol === 'NGN') { if (dir === 'in') r.ngnIn += amt; else r.ngnOut += amt; return; }
      const s = String(it.symbol || '').toUpperCase();
      const price = STABLE.indexOf(s) >= 0 ? 1 : prices[s];
      if (!(price > 0)) return;
      if (dir === 'in') r.cIn += amt * price; else r.cOut += amt * price;
    });
    return r;
  }, [items, range, prices]);

  if (!items || !items.length) return null;
  const canBack = mode === 'month' && back < 11;
  const canFwd = mode === 'month' && back > 0;

  return (
    <LinearGradient colors={['#1C0F45', '#331684', '#4C22B5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <View style={styles.top}>
        <Text style={styles.title}>Money in and out</Text>
        <View style={styles.seg}>
          {[['month', 'Monthly'], ['all', 'All time']].map(([k, label]) => (
            <Pressable key={k} onPress={() => setMode(k)} style={[styles.segItem, mode === k && styles.segOn]}>
              <Text style={[styles.segText, mode === k && { color: '#3B1A8C' }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.nav}>
        <Pressable onPress={() => canBack && setBack((b) => Math.min(11, b + 1))} hitSlop={8} style={[styles.navBtn, !canBack && { opacity: mode === 'month' ? 0.3 : 0 }]}>
          <Feather name="chevron-left" size={18} color="#fff" />
        </Pressable>
        <Text style={styles.navText}>{range.label}</Text>
        <Pressable onPress={() => canFwd && setBack((b) => Math.max(0, b - 1))} hitSlop={8} style={[styles.navBtn, !canFwd && { opacity: mode === 'month' ? 0.3 : 0 }]}>
          <Feather name="chevron-right" size={18} color="#fff" />
        </Pressable>
      </View>

      <View style={styles.tiles}>
        <Tile title="Naira" icon="credit-card" inn={t.ngnIn} out={t.ngnOut} sign={'\u20A6'} />
        <Tile title="Crypto" icon="layers" inn={t.cIn} out={t.cOut} sign="$" />
      </View>

      <Text style={styles.foot}>Crypto is valued in dollars at today's prices. Swaps are not counted.</Text>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 16, marginBottom: 16, overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: '#fff', fontSize: 17, fontWeight: '800' },
  seg: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 18, padding: 3 },
  segItem: { paddingHorizontal: 13, paddingVertical: 6, borderRadius: 15 },
  segOn: { backgroundColor: '#fff' },
  segText: { color: 'rgba(255,255,255,0.85)', fontSize: 12.5, fontWeight: '800' },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, marginBottom: 14 },
  navBtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  navText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, backgroundColor: 'rgba(255,255,255,0.09)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', borderRadius: 20, padding: 14 },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  tileIcon: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  tileTitle: { color: '#fff', fontSize: 14, fontWeight: '800' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  lineLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '600' },
  amount: { fontSize: 21, fontWeight: '800', marginTop: 5 },
  bar: { flexDirection: 'row', height: 6, borderRadius: 4, overflow: 'hidden', marginTop: 16, gap: 2 },
  net: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700', marginTop: 8 },
  foot: { color: 'rgba(255,255,255,0.6)', fontSize: 11, marginTop: 14, lineHeight: 15 },
});
