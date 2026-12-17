import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Linking, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { getEvmHolders } from '../../services/dexService';

const serif = { fontWeight: '800', letterSpacing: -0.3 };

const EXPLORER = { base: 'https://basescan.org/address/', bsc: 'https://bscscan.com/address/', robinhood: 'https://robinhoodchain.blockscout.com/address/' };
const short = (a) => a.slice(0, 6) + '...' + a.slice(-4);
function amt(n) {
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

// Top 10 wallets for a Base or BNB Chain token, with how much each holds.
export default function EvmHolders({ chain, addr, symbol, price }) {
  const { colors } = useTheme();
  const [data, setData] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let alive = true;
    setData(null); setErr(false);
    getEvmHolders(chain, addr).then((r) => { if (alive) setData(r); }).catch(() => { if (alive) setErr(true); });
    return () => { alive = false; };
  }, [chain, addr]);

  const s = styles(colors);
  return (
    <View style={s.section}>
      <Text style={[s.heading, serif]}>Top 10 holders</Text>
      {err ? <Text style={s.muted}>Could not load the holders. Pull down and open the token again.</Text> : null}
      {!err && !data ? <Text style={s.muted}>Loading holders...</Text> : null}
      {data && !data.available ? <Text style={s.muted}>No holder data exists for this token yet.</Text> : null}
      {data && data.available ? (
        <View>
          <View style={s.summary}>
            <Text style={s.big}>{data.top10Pct.toFixed(1)}%</Text>
            <Text style={s.muted}>of the supply is held by these {data.top.length} wallets ({amt(data.top10Amount)} {symbol}{price ? ', about $' + amt(data.top10Amount * price) : ''}).</Text>
            {data.poolPct > 0 ? <Text style={s.muted}>Another {data.poolPct.toFixed(1)}% sits in pools and contracts, which are not counted here.</Text> : null}
          </View>
          {data.top.map((r, i) => (
            <Pressable key={r.owner} onPress={() => Linking.openURL(EXPLORER[chain] + r.owner)} style={s.row}>
              <Text style={s.rank}>{i + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.addr}>{short(r.owner)}{r.you ? '  (you)' : ''}{r.tag ? '  ' + r.tag : ''}</Text>
                <Text style={s.muted}>{amt(r.amount)} {symbol}{price ? '  ·  $' + amt(r.amount * price) : ''}</Text>
              </View>
              <Text style={s.pct}>{r.pct.toFixed(2)}%</Text>
              <Feather name="external-link" size={14} color={colors.textSecondary} style={{ marginLeft: 8 }} />
            </Pressable>
          ))}
          {!data.top.length ? <Text style={s.muted}>Every large holder is a pool or contract.</Text> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = (colors) => StyleSheet.create({
  section: { paddingHorizontal: 20, marginTop: 24 },
  heading: { color: colors.textPrimary, fontSize: 22, marginBottom: 8 },
  summary: { marginBottom: 10 },
  big: { color: colors.textPrimary, fontSize: 26, fontWeight: '800' },
  muted: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rank: { width: 24, color: '#7DD3FC', fontWeight: '700' },
  addr: { color: colors.textPrimary, fontWeight: '700', fontSize: 14 },
  pct: { color: colors.textPrimary, fontWeight: '800', fontSize: 14 },
});
