import React, { useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import Svg, { Circle } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { Glow, usePalette } from '../PinParts';
import Logo from '../Logo';
import { Coin, GOLD, serif } from './kit';
import { formatCompact } from '../../services/dexService';

const GAIN = '#34D399';
const LOSS = '#FB7185';

function usd(n) {
  const v = Math.abs(n);
  return (n < 0 ? '-' : '+') + '$' + (v < 0.01 && v > 0 ? v.toFixed(4) : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
}
const percent = (n) => (n == null ? '-' : (n < 0 ? '-' : '+') + Math.abs(n).toFixed(2) + '%');
const money = (n) => (n == null ? '-' : '$' + (n < 0.01 && n > 0 ? n.toFixed(4) : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })));

// The card people share. It is drawn on its own so it looks the same on every phone.
export function PnlCardView({ card, showUsd }) {
  const win = (card.pnlUsd || 0) >= 0;
  const tone = win ? GAIN : LOSS;
  const big = showUsd ? usd(card.pnlUsd || 0) : percent(card.pnlPct);
  const small = showUsd ? percent(card.pnlPct) : usd(card.pnlUsd || 0);
  const date = new Date(card.at || Date.now()).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <LinearGradient colors={['#140A30', '#2A1268', '#3B1A8C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.card}>
      <Svg width={300} height={300} style={styles.rings} pointerEvents="none">
        {[60, 100, 140].map((r) => <Circle key={r} cx={300} cy={0} r={r} stroke={GOLD} strokeOpacity={0.16} strokeWidth={1} fill="none" />)}
      </Svg>
      <Glow id={'pnlGlow' + (card.kind || '')} size={300} color="#A78BFA" opacity={0.35} style={{ position: 'absolute', top: -120, left: -90 }} />

      <View style={styles.head}>
        <Coin token={card} size={42} ring={GOLD} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.symbol, serif]} numberOfLines={1}>{card.symbol}</Text>
          <Text style={styles.dim}>{card.mint ? card.mint.slice(0, 4) + '...' + card.mint.slice(-4) : ''}</Text>
        </View>
        <Text style={styles.dim}>{date}</Text>
      </View>

      <Text style={styles.kind}>{card.kind === 'sold' ? 'Realized profit and loss' : 'Position profit and loss'}</Text>
      <Text style={[styles.big, serif, { color: tone }]} numberOfLines={1} adjustsFontSizeToFit>{big}</Text>
      <Text style={[styles.small, { color: tone }]}>{small}</Text>

      <View style={styles.stats}>
        <View style={styles.stat}><Text style={styles.dim}>Bought</Text><Text style={styles.value}>{money(card.boughtUsd)}</Text></View>
        <View style={styles.stat}><Text style={styles.dim}>Entry MC</Text><Text style={styles.value}>{card.entryMcap ? formatCompact(card.entryMcap) : '-'}</Text></View>
        <View style={styles.stat}><Text style={styles.dim}>{card.exitLabel || 'Exit MC'}</Text><Text style={styles.value}>{card.exitMcap ? formatCompact(card.exitMcap) : '-'}</Text></View>
      </View>

      <View style={styles.foot}>
        <Logo size={20} />
        <Text style={styles.dim}>Trade Solana tokens on UB3 Pay</Text>
      </View>
    </LinearGradient>
  );
}

// Card, a dollar or percent switch, and a share button.
export default function PnlShare({ card }) {
  const p = usePalette();
  const [showUsd, setShowUsd] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const shot = useRef(null);

  const share = async () => {
    setBusy(true);
    setNote('');
    try {
      const uri = await shot.current.capture();
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Share your PnL' });
      else setNote('Sharing is not available on this phone.');
    } catch (e) {
      setNote('Could not make the image. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <ViewShot ref={shot} options={{ format: 'png', quality: 1, result: 'tmpfile' }} style={{ borderRadius: 26, overflow: 'hidden' }}>
        <PnlCardView card={card} showUsd={showUsd} />
      </ViewShot>
      <View style={styles.controls}>
        <View style={[styles.switch, { borderColor: p.keyEdge, backgroundColor: p.keyFill }]}>
          {[['Dollars', true], ['Percent', false]].map(([label, on]) => (
            <Pressable key={label} onPress={() => setShowUsd(on)} style={[styles.switchItem, showUsd === on && { backgroundColor: p.colors.violet }]}>
              <Text style={[styles.switchText, { color: showUsd === on ? '#fff' : p.sub }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={share} disabled={busy} style={[styles.share, { backgroundColor: p.colors.violet, opacity: busy ? 0.6 : 1 }]}>
          <Feather name="share-2" size={16} color="#fff" />
          <Text style={styles.shareText}>{busy ? 'Preparing' : 'Share'}</Text>
        </Pressable>
      </View>
      {note ? <Text style={[styles.note, { color: p.danger }]}>{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 22, minHeight: 380, overflow: 'hidden' },
  rings: { position: 'absolute', top: 0, right: 0 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  symbol: { color: '#fff', fontSize: 22 },
  dim: { color: 'rgba(255,255,255,0.62)', fontSize: 12 },
  kind: { color: GOLD, fontSize: 13, marginTop: 38 },
  big: { fontSize: 52, marginTop: 6 },
  small: { fontSize: 18, fontWeight: '800', marginTop: 2 },
  stats: { flexDirection: 'row', marginTop: 34 },
  stat: { flex: 1 },
  value: { color: '#fff', fontSize: 16, fontWeight: '800', marginTop: 4 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 30, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(232,217,176,0.22)' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, gap: 12 },
  switch: { flexDirection: 'row', borderWidth: 1, borderRadius: 20, padding: 3 },
  switchItem: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 17 },
  switchText: { fontSize: 13, fontWeight: '800' },
  share: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 22, height: 42, borderRadius: 21 },
  shareText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  note: { fontSize: 12, marginTop: 8, textAlign: 'center' },
});
