import React, { useRef, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Image } from 'react-native';
import ViewShot from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';
import Svg, { Circle } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { Glow, usePalette } from '../PinParts';
import { useAuth } from '../../context/AuthContext';
import { Coin, GOLD, serif } from './kit';
import { formatCompact } from '../../services/dexService';
import useUb3Id from '../../hooks/useUb3Id';
import useNgnRate from '../../hooks/useNgnRate';
import { apiGet } from '../../services/api';

const GAIN = '#34D399';
const LOSS = '#FB7185';

function usd(n) {
  const v = Math.abs(n);
  return (n < 0 ? '-' : '+') + '$' + (v < 0.01 && v > 0 ? v.toFixed(4) : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
}
const ngn = (v) => '\u20A6' + Math.abs(v).toLocaleString('en-NG', { maximumFractionDigits: Math.abs(v) < 100 ? 2 : 0 });
const signedNgn = (n, r) => (n < 0 ? '-' : '+') + ngn(n * r);
const percent = (n) => (n == null ? '-' : (n < 0 ? '-' : '+') + Math.abs(n).toFixed(2) + '%');
const money = (n) => (n == null ? '-' : '$' + (n < 0.01 && n > 0 ? n.toFixed(4) : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })));

// How long the position was held: from the first buy to now, or to the sale.
function heldText(card) {
  const start = Number(card.firstBuyAt);
  if (!start) return '';
  const end = card.kind === 'sold' ? Number(card.at) || Date.now() : Date.now();
  const ms = end - start;
  if (!(ms >= 0)) return '';
  const m = Math.floor(ms / 60000);
  if (m < 1) return 'under a minute';
  if (m < 60) return m + 'm';
  const h = Math.floor(m / 60);
  if (h < 24) return h + 'h ' + (m % 60) + 'm';
  const d = Math.floor(h / 24);
  return d >= 30 ? d + ' days' : d + 'd ' + (h % 24) + 'h';
}

// The card people share. It is drawn on its own so it looks the same on every phone.
export function PnlCardView({ card, showUsd, viewer, hideAmt, rate, refCode }) {
  const held = heldText(card);
  const win = (card.pnlUsd || 0) >= 0;
  const tone = win ? GAIN : LOSS;
  // rate set = the card is shown in naira
  const amountText = rate ? signedNgn(card.pnlUsd || 0, rate) : usd(card.pnlUsd || 0);
  const big = showUsd && !hideAmt ? amountText : percent(card.pnlPct);
  const small = showUsd ? percent(card.pnlPct) : amountText;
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
      {hideAmt ? null : <Text style={[styles.small, { color: tone }]}>{small}</Text>}
      {held ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 }}>
          <Feather name="clock" size={13} color="rgba(255,255,255,0.7)" />
          <Text style={styles.heldText}>Held for {held}</Text>
        </View>
      ) : null}

      <View style={styles.stats}>
        {hideAmt ? null : <View style={styles.stat}><Text style={styles.dim}>Bought</Text><Text style={styles.value}>{rate && card.boughtUsd != null ? ngn(card.boughtUsd * rate) : money(card.boughtUsd)}</Text></View>}
        <View style={styles.stat}><Text style={styles.dim}>Entry MC</Text><Text style={styles.value}>{card.entryMcap ? formatCompact(card.entryMcap) : '-'}</Text></View>
        <View style={styles.stat}><Text style={styles.dim}>{card.exitLabel || 'Exit MC'}</Text><Text style={styles.value}>{card.exitMcap ? formatCompact(card.exitMcap) : '-'}</Text></View>
      </View>

      <View style={styles.foot}>
        {viewer ? (
          <View style={styles.who}>
            <View style={styles.avatar}>
              {viewer.photoUrl ? <Image source={{ uri: viewer.photoUrl }} style={styles.avatarImg} /> : <Text style={styles.avatarLetter}>{viewer.name.replace(/^@/, '').charAt(0).toUpperCase()}</Text>}
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={1}>{viewer.name}</Text>
                {viewer.verified ? <Feather name="check-circle" size={13} color={GAIN} /> : null}
              </View>
              <Text style={styles.dim}>{viewer.verified ? 'Verified on UB3 Pay' : 'Trading on UB3 Pay'}</Text>
            </View>
          </View>
        ) : <Text style={[styles.dim, { flex: 1 }]}>Trade Solana tokens on UB3 Pay</Text>}
        <View style={styles.brand}>
          <View style={styles.logoPlate}><Image source={require('../../../assets/icon.png')} style={styles.logo} resizeMode="cover" /></View>
          <Text style={styles.brandText}>UB3 Pay</Text>
        </View>
      </View>
      {refCode ? (
        <View style={styles.refRow}>
          <Text style={styles.dim}>Join UB3 Pay with my code</Text>
          <Text style={styles.refCode}>{refCode}</Text>
        </View>
      ) : null}
    </LinearGradient>
  );
}

// Card, a dollar or percent switch, and a share button.
export default function PnlShare({ card }) {
  const p = usePalette();
  const [unit, setUnit] = useState('ngn');
  const liveRate = useNgnRate();
  const showUsd = unit !== 'pct';
  const rate = unit === 'ngn' ? liveRate : 0;
  const [refCode, setRefCode] = useState('');
  React.useEffect(() => { apiGet('/referral/me').then((d) => setRefCode((d && d.code) || '')).catch(() => {}); }, []);
  const [hideAmt, setHideAmt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [good, setGood] = useState(false);
  const shot = useRef(null);
  const { user } = useAuth();
  const fullName = user ? [user.firstName, user.lastName].filter(Boolean).join(' ') : '';
  const ub3Id = useUb3Id();
  const verified = !!(user && user.bvnVerified === true && fullName);
  const handle = ub3Id ? '@' + String(ub3Id).replace(/^@/, '') : '';
  const shownName = verified ? fullName : (handle || (user && user.firstName) || '');
  const canShowName = !!(user && shownName);
  const [showName, setShowName] = useState(true);
  const viewer = canShowName && showName ? { name: shownName, photoUrl: user.photoUrl || null, verified } : null;

  const save = async () => {
    setBusy(true);
    setNote('');
    setGood(false);
    try {
      const uri = await shot.current.capture();
      let ML = null;
      try { ML = require('expo-media-library'); } catch (e) { ML = null; }
      let saved = false;
      if (ML) {
        try {
          const perm = await ML.requestPermissionsAsync(true);
          if (perm && perm.granted) { await ML.saveToLibraryAsync(uri); saved = true; }
          else { setNote('Allow photo access in your phone settings to save the card.'); return; }
        } catch (e) { saved = false; }
      }
      if (saved) { setGood(true); setNote('Saved to your gallery.'); }
      else if (await Sharing.isAvailableAsync()) { await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Save your PnL card' }); setGood(true); setNote('Pick Save to device from the list.'); }
      else setNote('Could not save on this phone.');
    } catch (e) {
      setNote('Could not make the image. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    setBusy(true);
    setNote('');
    setGood(false);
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
        <PnlCardView card={card} showUsd={showUsd} viewer={viewer} hideAmt={hideAmt} rate={rate} refCode={refCode} />
      </ViewShot>
      <View style={styles.controls}>
        <View style={[styles.switch, { borderColor: p.keyEdge, backgroundColor: p.keyFill }]}>
          {[['Naira', 'ngn'], ['Dollars', 'usd'], ['Percent', 'pct']].map(([label, k]) => (
            <Pressable key={k} onPress={() => setUnit(k)} style={[styles.switchItem, unit === k && { backgroundColor: p.colors.violet }]}>
              <Text style={[styles.switchText, { color: unit === k ? '#fff' : p.sub }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Pressable onPress={save} disabled={busy} style={[styles.share, styles.saveBtn, { flex: 1, justifyContent: 'center' }, { borderColor: p.colors.violet, opacity: busy ? 0.6 : 1 }]}>
            <Feather name="download" size={16} color={p.colors.violet} />
            <Text style={[styles.shareText, { color: p.colors.violet }]}>Save</Text>
          </Pressable>
          <Pressable onPress={share} disabled={busy} style={[styles.share, { flex: 1, justifyContent: 'center', backgroundColor: p.colors.violet, opacity: busy ? 0.6 : 1 }]}>
            <Feather name="share-2" size={16} color="#fff" />
            <Text style={styles.shareText}>{busy ? 'Wait' : 'Share'}</Text>
          </Pressable>
        </View>
      </View>
      <Pressable onPress={() => setHideAmt((v) => !v)} style={styles.nameToggle}>
        <Feather name={hideAmt ? 'check-square' : 'square'} size={16} color={p.colors.violet} />
        <Text style={{ color: p.sub, fontSize: 13 }}>Hide my amounts (show percent only)</Text>
      </Pressable>
      {canShowName ? (
        <Pressable onPress={() => setShowName((v) => !v)} style={styles.nameToggle}>
          <Feather name={showName ? 'check-square' : 'square'} size={16} color={p.colors.violet} />
          <Text style={{ color: p.sub, fontSize: 13 }}>Show my name and photo on the card</Text>
        </Pressable>
      ) : null}
      {note ? <Text style={[styles.note, { color: good ? '#34D399' : p.danger }]}>{note}</Text> : null}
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
  heldText: { color: 'rgba(255,255,255,0.78)', fontSize: 13, fontWeight: '700' },
  stats: { flexDirection: 'row', marginTop: 34 },
  stat: { flex: 1 },
  value: { color: '#fff', fontSize: 16, fontWeight: '800', marginTop: 4 },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 30, paddingTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(125,211,252,0.22)' },
  controls: { marginTop: 14, gap: 12 },
  switch: { flexDirection: 'row', alignSelf: 'flex-start', borderWidth: 1, borderRadius: 20, padding: 3 },
  switchItem: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 17 },
  switchText: { fontSize: 13, fontWeight: '800' },
  share: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, height: 42, borderRadius: 21 },
  shareText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  saveBtn: { borderWidth: 1.5, backgroundColor: 'transparent' },
  nameToggle: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 8 },
  avatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#5B3FD0', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: GOLD },
  avatarImg: { position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' },
  avatarLetter: { color: '#fff', fontWeight: '800', fontSize: 15 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { color: '#fff', fontSize: 14, fontWeight: '800', flexShrink: 1 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  logoPlate: { width: 28, height: 28, borderRadius: 9, backgroundColor: '#fff', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  logo: { width: 28, height: 28 },
  brandText: { color: '#fff', fontSize: 14, fontWeight: '800', letterSpacing: 0.3 },
  refRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(125,211,252,0.3)', backgroundColor: 'rgba(125,211,252,0.08)' },
  refCode: { color: GOLD, fontSize: 15, fontWeight: '900', letterSpacing: 1.5 },
  plate: { backgroundColor: '#000', borderRadius: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', paddingHorizontal: 6, paddingVertical: 2 },
  plateImg: { width: 78, height: 36 },
  note: { fontSize: 12, marginTop: 8, textAlign: 'center' },
});
