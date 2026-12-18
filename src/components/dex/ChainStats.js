import React, { useEffect, useState } from 'react';
import { View, Text } from 'react-native';
import { apiGet } from '../../services/api';

function compact(n, money) {
  if (n == null || !isFinite(n)) return '\u2014';
  const a = Math.abs(n);
  let s;
  if (a >= 1e9) s = (n / 1e9).toFixed(2) + 'B';
  else if (a >= 1e6) s = (n / 1e6).toFixed(2) + 'M';
  else if (a >= 1e3) s = (n / 1e3).toFixed(1) + 'K';
  else s = String(Math.round(n));
  return (money ? '$' : '') + s;
}

const cache = {};

// Three small tiles under the chain picker: 24h volume, 24h transactions, latest block.
export default function ChainStats({ chain }) {
  const [d, setD] = useState(cache[chain] || null);
  useEffect(() => {
    let alive = true;
    setD(cache[chain] || null);
    const load = () => apiGet('/dex/chain-stats?chain=' + chain).then((r) => { cache[chain] = r; if (alive) setD(r); }).catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => { alive = false; clearInterval(t); };
  }, [chain]);
  const items = [
    ['24H VOLUME', compact(d && d.volume24h, true)],
    ['24H TXNS', d && d.txns24h != null ? '\u2248 ' + compact(d.txns24h, false) : '\u2014'],
    ['LATEST BLOCK', d && d.block != null ? Number(d.block).toLocaleString('en-US') : '\u2014'],
  ];
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
      {items.map(([k, v]) => (
        <View key={k} style={{ flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', borderRadius: 14, paddingVertical: 9, paddingHorizontal: 6, alignItems: 'center' }}>
          <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 10, fontWeight: '700', letterSpacing: 0.3 }}>{k}</Text>
          <Text style={{ color: '#fff', fontSize: 14, fontWeight: '800', marginTop: 3 }} numberOfLines={1} adjustsFontSizeToFit>{v}</Text>
        </View>
      ))}
    </View>
  );
}
