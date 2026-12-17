import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { getUsdPrice } from '../services/rateService';
import { fmtAmount } from '../utils/amountFormat';

const GREEN = '#10b981';
const RED = '#ef4444';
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
const usd = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ngn = (n) => '\u20A6' + fmtAmount(n, 'NGN');

// Money in and money out, for one month or for up to the last 12 months. Swaps are not counted.
export default function HistorySummary({ items }) {
  const { colors } = useTheme();
  const styles = useMemo(() => getStyles(colors), [colors]);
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

  const Col = ({ title, icon, inn, out }) => (
    <View style={styles.col}>
      <View style={styles.colHead}><Feather name={icon} size={14} color={colors.violet} /><Text style={styles.colTitle}>{title}</Text></View>
      <Text style={styles.small}>Received</Text>
      <Text style={[styles.big, { color: GREEN }]} numberOfLines={1} adjustsFontSizeToFit>{inn}</Text>
      <Text style={[styles.small, { marginTop: 10 }]}>Sent</Text>
      <Text style={[styles.big, { color: RED }]} numberOfLines={1} adjustsFontSizeToFit>{out}</Text>
    </View>
  );

  return (
    <View style={styles.card}>
      <View style={styles.seg}>
        {[['month', 'Monthly'], ['all', 'All time']].map(([k, label]) => (
          <Pressable key={k} onPress={() => setMode(k)} style={[styles.segItem, mode === k && { backgroundColor: colors.violet }]}>
            <Text style={[styles.segText, mode === k && { color: '#fff' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.nav}>
        {mode === 'month' ? (
          <Pressable onPress={() => setBack((b) => Math.min(11, b + 1))} disabled={back >= 11} hitSlop={10} style={{ opacity: back >= 11 ? 0.3 : 1 }}>
            <Feather name="chevron-left" size={20} color={colors.textPrimary} />
          </Pressable>
        ) : <View style={{ width: 20 }} />}
        <Text style={styles.navText}>{range.label}</Text>
        {mode === 'month' ? (
          <Pressable onPress={() => setBack((b) => Math.max(0, b - 1))} disabled={back <= 0} hitSlop={10} style={{ opacity: back <= 0 ? 0.3 : 1 }}>
            <Feather name="chevron-right" size={20} color={colors.textPrimary} />
          </Pressable>
        ) : <View style={{ width: 20 }} />}
      </View>
      <View style={styles.cols}>
        <Col title="Naira" icon="credit-card" inn={ngn(t.ngnIn)} out={ngn(t.ngnOut)} />
        <View style={styles.divider} />
        <Col title="Crypto" icon="layers" inn={usd(t.cIn)} out={usd(t.cOut)} />
      </View>
      <Text style={styles.foot}>Crypto is shown in dollars at today's prices. Swaps are not counted.</Text>
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  card: { backgroundColor: colors.bgCard, borderRadius: 24, padding: 16, marginBottom: 14, borderWidth: 1, borderColor: 'rgba(124,58,237,0.16)' },
  seg: { flexDirection: 'row', alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.border, borderRadius: 20, padding: 3 },
  segItem: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 17 },
  segText: { color: colors.textSecondary, fontSize: 13, fontWeight: '800' },
  nav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, marginBottom: 12 },
  navText: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  cols: { flexDirection: 'row', alignItems: 'stretch' },
  col: { flex: 1 },
  colHead: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 10 },
  colTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  small: { color: colors.textSecondary, fontSize: 12 },
  big: { fontSize: 19, fontWeight: '800', marginTop: 2 },
  divider: { width: 1, backgroundColor: colors.border, marginHorizontal: 14 },
  foot: { color: colors.textSecondary, fontSize: 11, marginTop: 14 },
});
