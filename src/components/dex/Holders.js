import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from '../../context/ThemeContext';
import ActivityIndicator from '../UB3Loader';
import { getHolders } from '../../services/dexService';
import { serif, UP, DOWN } from './kit';

const short = (a) => a.slice(0, 4) + '...' + a.slice(-4);
function amount(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(2) + 'K';
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export default function Holders({ mint, price, symbol }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [copied, setCopied] = useState('');

  const load = useCallback(() => {
    setFailed(false);
    setData(null);
    getHolders(mint).then(setData).catch(() => setFailed(true));
  }, [mint]);
  useEffect(() => { load(); }, [load]);

  const copy = async (a) => {
    await Clipboard.setStringAsync(a);
    setCopied(a);
    setTimeout(() => setCopied(''), 1400);
  };

  let body;
  if (failed) {
    body = <Pressable onPress={load}><Text style={styles.dim}>Could not load holders. Tap to try again.</Text></Pressable>;
  } else if (!data) {
    body = <View style={{ paddingVertical: 24, alignItems: 'center' }}><ActivityIndicator color={colors.violet} /></View>;
  } else if (!data.top.length) {
    body = <Text style={styles.dim}>No holder data for this token.</Text>;
  } else {
    const p = data.top10Pct;
    const tone = p > 50 ? DOWN : p > 30 ? colors.warning : UP;
    const verdict = p > 50 ? 'Concentrated. A few wallets can move the price.' : p > 30 ? 'Fairly concentrated. Be careful.' : 'Spread out across many holders.';
    const max = data.top[0].pct || 1;
    body = (
      <View>
        <Text style={[styles.big, serif, { color: tone }]}>{p.toFixed(1) + '%'}</Text>
        <Text style={styles.text}>{'of the supply is held by the top ' + data.top.length + ' wallets'}</Text>
        <Text style={styles.dim}>{amount(data.top10Amount) + ' ' + symbol + (price ? '  ≈ $' + amount(data.top10Amount * price) : '')}</Text>
        <View style={styles.track}><View style={[styles.fill, { width: Math.min(100, p) + '%', backgroundColor: tone }]} /></View>
        <Text style={[styles.text, { color: tone, fontWeight: '800' }]}>{verdict}</Text>

        <View style={{ marginTop: 14 }}>
          {data.top.map((r, i) => (
            <Pressable key={r.owner} onPress={() => copy(r.owner)} style={styles.row}>
              <Text style={[styles.rank, serif]}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                <View style={styles.line}>
                  <Text style={styles.owner}>{copied === r.owner ? 'Address copied' : short(r.owner)}</Text>
                  {r.you ? <Text style={styles.tag}>You</Text> : null}
                  <View style={{ flex: 1 }} />
                  <Text style={styles.pct}>{r.pct.toFixed(2) + '%'}</Text>
                </View>
                <Text style={styles.dim}>{amount(r.amount) + ' ' + symbol + (price ? '  ≈ $' + amount(r.amount * price) : '')}</Text>
                <View style={styles.mini}><View style={[styles.miniFill, { width: (r.pct / max) * 100 + '%' }]} /></View>
              </View>
            </Pressable>
          ))}
        </View>
        {data.poolPct > 0.01 ? (
          <View style={styles.note}>
            <Feather name="info" size={14} color={colors.textSecondary} />
            <Text style={styles.noteText}>{'Liquidity pools and program accounts hold another ' + data.poolPct.toFixed(1) + '%. They are not counted above.'}</Text>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <Text style={[styles.heading, serif]}>Top holders</Text>
      {body}
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  section: { paddingHorizontal: 20, marginTop: 24 },
  heading: { color: colors.textPrimary, fontSize: 19, marginBottom: 8 },
  big: { fontSize: 42 },
  text: { color: colors.textPrimary, fontSize: 13, marginTop: 2 },
  dim: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  track: { height: 6, borderRadius: 3, backgroundColor: colors.border, overflow: 'hidden', marginVertical: 12 },
  fill: { height: 6, borderRadius: 3 },
  row: { flexDirection: 'row', paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rank: { width: 26, color: colors.textSecondary, fontSize: 13, marginTop: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  owner: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  tag: { color: colors.violet, fontSize: 11, fontWeight: '800', borderWidth: 1, borderColor: colors.violet, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  pct: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  mini: { height: 3, borderRadius: 2, backgroundColor: colors.border, marginTop: 6, overflow: 'hidden' },
  miniFill: { height: 3, borderRadius: 2, backgroundColor: colors.violet },
  note: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 12 },
  noteText: { flex: 1, color: colors.textSecondary, fontSize: 12, lineHeight: 17 },
});
