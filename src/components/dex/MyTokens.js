import React, { useState } from 'react';
import { View, Text, Pressable, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';
import { Feather, Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from '../../context/ThemeContext';
import { Glow } from '../PinParts';
import { Coin, INK, GOLD, num, UP, DOWN } from './kit';
import WalletIcon3D from './WalletIcon3D';
import { CountUp, Drift, RowIn } from './live';
import useNgnRate from '../../hooks/useNgnRate';

const serif = { fontWeight: '800', letterSpacing: -0.3 };

const SLICES = ['#A78BFA', '#7DD3FC', '#34D399', '#FB7185', '#60A5FA', '#94A3B8'];
const SORTS = [['value', 'Value', 'layers'], ['profit', 'Best', 'trending-up'], ['loss', 'Worst', 'trending-down']];

const money = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const signed = (n) => {
  const v = Math.abs(n || 0);
  return (n < 0 ? '-' : '+') + '$' + (v > 0 && v < 0.01 ? v.toFixed(4) : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
};
const naira = (v) => '\u20A6' + Number(v || 0).toLocaleString('en-NG', { maximumFractionDigits: Math.abs(v || 0) < 100 ? 2 : 0 });
const pctText = (n) => (n < 0 ? '-' : '+') + Math.abs(n).toFixed(2) + '%';

function AddressChip({ address, label = 'Solana wallet', styles, colors }) {
  const [done, setDone] = useState(false);
  if (!address) return null;
  const short = address.slice(0, 5) + '...' + address.slice(-5);
  const copy = async () => {
    try { await Clipboard.setStringAsync(address); setDone(true); setTimeout(() => setDone(false), 1600); } catch (e) { /* ignore */ }
  };
  return (
    <Pressable onPress={copy} style={styles.addr}>
      <Text style={styles.addrText}>{label}  {short}</Text>
      <Feather name={done ? 'check' : 'copy'} size={13} color={done ? '#34D399' : GOLD} />
    </Pressable>
  );
}

export default function MyTokens({ tokens, total, address, evmAddress, error, refreshing, onRefresh, onOpen, onMarket, header, wallet, onImport, onUseUb3, onUseOwn, onRemove }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [sort, setSort] = useState('value');
  // naira is the main figure; until the rate loads, dollars are shown
  const rate = useNgnRate();
  const main = (v) => (rate ? naira((v || 0) * rate) : money(v));
  const gain = (n) => (rate ? (n < 0 ? '-' : '+') + naira(Math.abs(n || 0) * rate) : signed(n));

  const sum = tokens.reduce((s, t) => s + (t.valueUsd || 0), 0) || 0;
  const tracked = tokens.filter((t) => t.pnlUsd != null);
  const pnlUsd = tracked.reduce((s, t) => s + t.pnlUsd, 0);
  const bought = tracked.reduce((s, t) => s + (t.boughtUsd || 0), 0);
  const pnlPct = bought > 0 ? (pnlUsd / bought) * 100 : null;
  const win = pnlUsd >= 0;

  const list = tokens.slice().sort((a, b) => {
    if (sort === 'profit') return (b.pnlPct == null ? -1e9 : b.pnlPct) - (a.pnlPct == null ? -1e9 : a.pnlPct);
    if (sort === 'loss') return (a.pnlPct == null ? 1e9 : a.pnlPct) - (b.pnlPct == null ? 1e9 : b.pnlPct);
    return (b.valueUsd || 0) - (a.valueUsd || 0);
  });
  const byValue = tokens.slice().sort((a, b) => (b.valueUsd || 0) - (a.valueUsd || 0));
  const slices = byValue.slice(0, 5).map((t, i) => ({ t, color: SLICES[i], share: sum > 0 ? (t.valueUsd / sum) * 100 : 0 }));
  const rest = sum > 0 ? 100 - slices.reduce((s, x) => s + x.share, 0) : 0;
  if (byValue.length > 5 && rest > 0.5) slices.push({ t: { symbol: 'Others' }, color: SLICES[5], share: rest });

  const refresh = <RefreshControl refreshing={refreshing} tintColor={colors.violet} colors={[colors.violet]} onRefresh={onRefresh} />;

  if (error) {
    return <ScrollView refreshControl={refresh} contentContainerStyle={{ padding: 20 }}>{header}<Text style={styles.empty}>{error}</Text></ScrollView>;
  }
  return (
    <ScrollView refreshControl={refresh} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
      {header}
      <LinearGradient colors={INK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
        <Svg width={260} height={260} style={styles.rings} pointerEvents="none">
          {[50, 90, 130].map((r) => <Circle key={r} cx={260} cy={0} r={r} stroke={GOLD} strokeOpacity={0.16} strokeWidth={1} fill="none" />)}
        </Svg>
        <Drift style={{ position: 'absolute', top: -110, left: -90 }}><Glow id="pfGlow" size={280} color="#A78BFA" opacity={0.32} /></Drift>
        <Drift from={1} range={14} duration={8200} style={{ position: 'absolute', bottom: -140, right: -100 }}><Glow id="pfGlow2" size={260} color={win ? '#10B981' : '#F43F5E'} opacity={0.2} /></Drift>
        <View style={styles.heroHead}>
          <WalletIcon3D size={64} style={{ marginLeft: -6, marginRight: -4 }} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.heroTitle, serif]}>Wallet</Text>
            <Text style={styles.heroSmall}>Everything you hold on UB3 Exchange</Text>
          </View>
        </View>
        <Text style={styles.heroLabel}>Total value</Text>
        <CountUp key={rate} value={total != null ? total : sum} format={main} style={[styles.heroValue, serif]} textProps={{ numberOfLines: 1, adjustsFontSizeToFit: true }} />
        {rate ? <Text style={styles.heroNote}>{'\u2248 ' + money(total != null ? total : sum)}</Text> : null}
        {tracked.length ? (
          <View style={styles.pnlLine}>
            <View style={[styles.pnlPill, { backgroundColor: win ? 'rgba(52,211,153,0.16)' : 'rgba(251,113,133,0.16)' }]}>
              <Feather name={win ? 'trending-up' : 'trending-down'} size={14} color={win ? '#34D399' : '#FB7185'} />
              <Text style={[styles.pnlText, { color: win ? '#34D399' : '#FB7185' }]}>{gain(pnlUsd)}{pnlPct != null ? '  (' + pctText(pnlPct) + ')' : ''}</Text>
            </View>
            <Text style={styles.heroNote}>your profit since you bought</Text>
          </View>
        ) : <Text style={styles.heroNote}>{tokens.length ? 'Buy a token here to see your profit and loss' : 'Nothing held yet. Your profit and loss will show here.'}</Text>}

        <View style={{ marginTop: 14, alignSelf: 'flex-start', gap: 8 }}>
          <AddressChip address={address} label={wallet && wallet.active ? 'Your wallet' : 'Solana wallet'} styles={styles} colors={colors} />
          {wallet && wallet.active ? <View style={styles.addr}><Text style={styles.addrText}>Base and BNB use your UB3 wallet</Text></View> : evmAddress ? <AddressChip address={evmAddress} label="Base and BNB wallet" styles={styles} colors={colors} /> : (
            <View style={styles.addr}><Text style={styles.addrText}>Base and BNB wallet  pull down to load</Text></View>
          )}
        </View>
        <View style={styles.walletRow}>
          {wallet && wallet.address ? (
            <>
              {wallet.active
                ? <Pressable onPress={onUseUb3} style={styles.walletBtn}><Text style={styles.walletBtnText}>Use UB3 wallet</Text></Pressable>
                : <Pressable onPress={onUseOwn} style={styles.walletBtn}><Text style={styles.walletBtnText}>Use my own wallet</Text></Pressable>}
              <Pressable onPress={onRemove} style={styles.walletBtn}><Text style={[styles.walletBtnText, { color: '#FB7185' }]}>Remove my wallet</Text></Pressable>
            </>
          ) : (
            <Pressable onPress={onImport} style={styles.walletBtn}><Feather name="key" size={13} color={GOLD} /><Text style={styles.walletBtnText}>Use your own Solana wallet</Text></Pressable>
          )}
        </View>
        {sum > 0 ? (
          <View style={{ marginTop: 20 }}>
            <View style={styles.bar}>
              {slices.map((x, i) => <View key={i} style={{ flex: Math.max(x.share, 1), backgroundColor: x.color, marginLeft: i ? 2 : 0 }} />)}
            </View>
            <View style={styles.legend}>
              {slices.map((x, i) => (
                <View key={i} style={styles.legendItem}>
                  <View style={[styles.dot, { backgroundColor: x.color }]} />
                  <Text style={styles.legendText} numberOfLines={1}>{x.t.symbol} {x.share.toFixed(x.share < 10 ? 1 : 0)}%</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </LinearGradient>

      {tokens.length ? (
        <>
      <View style={styles.head}>
        <Text style={[styles.heading, serif]}>Tokens in your wallet</Text>
        <Text style={styles.count}>{tokens.length} {tokens.length === 1 ? 'token' : 'tokens'}</Text>
      </View>
      {tokens.length > 1 ? (
        <View style={styles.sorts}>
          {SORTS.map(([k, label, icon]) => (
            <Pressable key={k} onPress={() => setSort(k)} style={[styles.sort, sort === k && styles.sortOn]}>
              <Feather name={icon} size={13} color={sort === k ? '#fff' : colors.textSecondary} />
              <Text style={[styles.sortText, sort === k && { color: '#fff' }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      {list.map((t, idx) => {
        const share = sum > 0 ? ((t.valueUsd || 0) / sum) * 100 : 0;
        const has = t.pnlPct != null;
        const up = (t.pnlPct || 0) >= 0;
        const tone = up ? UP : DOWN;
        return (
          <RowIn key={t.mint} index={idx}><Pressable onPress={() => { if (!t.quote) onOpen(t); }} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}>
            <View style={styles.cardTop}>
              <Coin token={t} size={46} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <View style={styles.symbolRow}>
                  <Text style={styles.symbol} numberOfLines={1}>{t.symbol}</Text>
                  {t.chain && t.chain !== 'solana' ? <Text style={styles.sub}>{t.chain === 'base' ? 'Base' : t.chain === 'robinhood' ? 'Robinhood' : 'BNB'}</Text> : null}
                  {t.verified === true ? <Feather name="check-circle" size={13} color={colors.violet} /> : null}
                  {t.verified === false ? <Feather name="alert-triangle" size={13} color={colors.warning} /> : null}
                </View>
                <Text style={styles.sub} numberOfLines={1}>{num(t.holding)} {t.symbol}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={[styles.value, serif]}>{main(t.valueUsd)}</Text>
                {rate ? <Text style={styles.sub}>{'\u2248 ' + money(t.valueUsd)}</Text> : null}
                <Text style={styles.sub}>{share.toFixed(share < 10 ? 1 : 0)}% of portfolio</Text>
              </View>
            </View>
            <View style={styles.track}><View style={[styles.fill, { width: Math.max(2, Math.min(100, share)) + '%', backgroundColor: has ? tone : colors.violet, shadowColor: has ? tone : colors.violet, shadowOpacity: 0.8, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } }]} /></View>
            <View style={styles.cardBottom}>
              {has ? (
                <View style={[styles.badge, { backgroundColor: up ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)' }]}>
                  <Feather name={up ? 'arrow-up-right' : 'arrow-down-right'} size={13} color={tone} />
                  <Text style={[styles.badgeText, { color: tone }]}>{pctText(t.pnlPct)}</Text>
                  {t.pnlUsd != null ? <Text style={[styles.badgeText, { color: tone, opacity: 0.85 }]}>{gain(t.pnlUsd)}</Text> : null}
                </View>
              ) : <Text style={styles.sub}>{t.quote ? 'In your wallet' : 'No buy record'}</Text>}
              {t.quote ? null : <View style={styles.more}><Text style={styles.moreText}>PnL card</Text><Feather name="chevron-right" size={15} color={colors.violet} /></View>}
            </View>
          </Pressable></RowIn>
        );
      })}
        </>
      ) : (
      <View style={styles.emptyWrap}>
        <WalletIcon3D size={104} />
        <Text style={[styles.emptyTitle, serif]}>Your wallet is empty</Text>
        <Text style={styles.empty}>Every token you buy in Dex is kept here, in your own wallets, with your profit or loss on each one.</Text>
        <Pressable onPress={onMarket} style={styles.cta}><Feather name="bar-chart-2" size={16} color="#fff" /><Text style={styles.ctaText}>Explore the market</Text></Pressable>
      </View>
      )}
    </ScrollView>
  );
}

const getStyles = (colors) => StyleSheet.create({
  hero: { marginHorizontal: 20, marginTop: 16, borderRadius: 28, padding: 22, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  rings: { position: 'absolute', top: 0, right: 0 },
  heroHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  walletBadge: { width: 42, height: 42, borderRadius: 16, backgroundColor: 'rgba(125,211,252,0.16)', alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: '#fff', fontSize: 19, fontWeight: '800' },
  heroSmall: { color: 'rgba(255,255,255,0.65)', fontSize: 12, marginTop: 2 },
  walletRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  walletBtn: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  walletBtnText: { color: GOLD, fontSize: 12, fontWeight: '800' },
  addr: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  addrText: { color: 'rgba(255,255,255,0.85)', fontSize: 12, fontWeight: '700' },
  heroLabel: { color: GOLD, fontSize: 13 },
  heroValue: { color: '#fff', fontSize: 52, marginTop: 6, letterSpacing: -0.5 },
  pnlLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 10 },
  pnlPill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  pnlText: { fontSize: 14, fontWeight: '900' },
  heroNote: { color: 'rgba(255,255,255,0.62)', fontSize: 12, marginTop: 8 },
  bar: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '700' },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 22, paddingBottom: 10 },
  heading: { color: colors.textPrimary, fontSize: 21 },
  count: { color: colors.textSecondary, fontSize: 13, fontWeight: '700' },
  sorts: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, marginBottom: 12 },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: 999, borderWidth: 1, borderColor: colors.border },
  sortOn: { backgroundColor: colors.violet, borderColor: colors.violet, shadowColor: colors.violet, shadowOpacity: 0.5, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 5 },
  sortText: { color: colors.textSecondary, fontSize: 12, fontWeight: '800' },
  card: { marginHorizontal: 20, marginBottom: 12, padding: 16, borderRadius: 24, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  symbolRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  symbol: { color: colors.textPrimary, fontSize: 17, fontWeight: '900', flexShrink: 1 },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  value: { color: colors.textPrimary, fontSize: 19 },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.border, marginTop: 14, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.violet },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  badgeText: { fontSize: 13, fontWeight: '900' },
  more: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  moreText: { color: colors.violet, fontSize: 12, fontWeight: '800' },
  emptyWrap: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 36, paddingBottom: 40 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: colors.textPrimary, fontSize: 26, marginTop: 18, textAlign: 'center' },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 10, lineHeight: 20 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 22, height: 52, paddingHorizontal: 26, borderRadius: 26, backgroundColor: colors.violet },
  ctaText: { color: '#fff', fontSize: 14, fontWeight: '800' },
});
