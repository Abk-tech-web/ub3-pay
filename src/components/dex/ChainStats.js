import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, Modal, ScrollView } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiGet } from '../../services/api';

const CHAINS = [['solana', 'Solana'], ['base', 'Base'], ['bsc', 'BNB Chain'], ['robinhood', 'Robinhood']];
const cache = {};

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

function Tile({ k, v }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#1b1240', borderWidth: 1, borderColor: '#33267a', borderRadius: 16, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center' }}>
      <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 10.5, fontWeight: '700' }}>{k}</Text>
      <Text style={{ color: '#fff', fontSize: 15, fontWeight: '800', marginTop: 4 }} numberOfLines={1} adjustsFontSizeToFit>{v}</Text>
    </View>
  );
}

// A small "Chain stats" button in the Dex header. It opens a full screen with live 24h volume, transactions and block for every chain,
// so the numbers no longer take space above the market list.
export default function ChainStats({ chain }) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState(cache);
  const [pick, setPick] = useState(chain);

  useEffect(() => { if (open) setPick(chain); }, [open, chain]);
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    const load = () => CHAINS.forEach(([k]) => apiGet('/dex/chain-stats?chain=' + k).then((r) => { cache[k] = r; if (alive) setData(Object.assign({}, cache)); }).catch(() => {}));
    load();
    const t = setInterval(load, 60000);
    return () => { alive = false; clearInterval(t); };
  }, [open]);

  const d = data[pick] || {};
  const name = (CHAINS.find((c) => c[0] === pick) || [])[1];
  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={8} style={{ position: 'absolute', right: 16, top: 76, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 8 }}>
        <Feather name="bar-chart-2" size={15} color="#fff" />
        <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>Chain stats</Text>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: '#0e0828', paddingTop: insets.top + 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 14 }}>
            <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>Chain stats</Text>
            <Pressable onPress={() => setOpen(false)} hitSlop={10} style={{ backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 }}>
              <Text style={{ color: '#fff', fontWeight: '800' }}>Close</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 30 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              {CHAINS.map(([k, label]) => (
                <Pressable key={k} onPress={() => setPick(k)} style={{ marginRight: 8, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 18, backgroundColor: pick === k ? '#fff' : 'rgba(255,255,255,0.12)' }}>
                  <Text style={{ color: pick === k ? '#1B1033' : '#fff', fontWeight: '800' }}>{label}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Text style={{ color: 'rgba(255,255,255,0.7)', fontWeight: '700', marginBottom: 8 }}>{name} - last 24 hours</Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Tile k="24H VOLUME" v={compact(d.volume24h, true)} />
              <Tile k="24H TXNS" v={d.txns24h != null ? '\u2248 ' + compact(d.txns24h, false) : '\u2014'} />
            </View>
            <View style={{ marginTop: 8 }}><Tile k="LATEST BLOCK" v={d.block != null ? Number(d.block).toLocaleString('en-US') : '\u2014'} /></View>

            <Text style={{ color: 'rgba(255,255,255,0.7)', fontWeight: '700', marginTop: 22, marginBottom: 8 }}>All chains</Text>
            {CHAINS.map(([k, label]) => {
              const x = data[k] || {};
              return (
                <Pressable key={k} onPress={() => setPick(k)} style={{ backgroundColor: '#1b1240', borderRadius: 16, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: pick === k ? '#7c5cff' : '#33267a' }}>
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>{label}</Text>
                  <Text style={{ color: 'rgba(255,255,255,0.75)', marginTop: 4 }}>Volume {compact(x.volume24h, true)}   Txns {x.txns24h != null ? '\u2248 ' + compact(x.txns24h, false) : '\u2014'}</Text>
                  <Text style={{ color: 'rgba(255,255,255,0.55)', marginTop: 2, fontSize: 12 }}>Block {x.block != null ? Number(x.block).toLocaleString('en-US') : '\u2014'}</Text>
                </Pressable>
              );
            })}
            <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, marginTop: 8 }}>Volume is DEX volume. Transactions are an estimate for the whole chain.</Text>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
