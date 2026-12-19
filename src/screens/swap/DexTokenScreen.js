import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, Pressable, Modal, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import ActivityIndicator from '../../components/UB3Loader';
import { Glow } from '../../components/PinParts';
import PriceLine from '../../components/dex/PriceLine';
import TradeSheet from '../../components/dex/TradeSheet';
import Holders from '../../components/dex/Holders';
import EvmHolders from '../../components/dex/EvmHolders';
import PnlShare from '../../components/dex/PnlCard';
import { Coin, INK, GOLD, num, pct, UP, DOWN } from '../../components/dex/kit';
import { FlashPrice, LiveAge, Drift, PageIn, SafetyCard } from '../../components/dex/live';
import { useAuth } from '../../context/AuthContext';
import { useWallet } from '../../context/WalletContext';
import { getToken, getEvmToken, getPnl, getPnlEvm, getTokenChart, getLimits, cancelLimit, formatPrice, formatCompact, isWatched, loadWatchKeys, setWatched } from '../../services/dexService';

const serif = { fontWeight: '800', letterSpacing: -0.3 };

const FRAMES = [['1H', 'past hour'], ['1D', 'past day'], ['1W', 'past week'], ['1M', 'past month']];

export default function DexTokenScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
  const { mint } = route.params;
  const chain = route.params.chain || 'solana';
  const evm = chain !== 'solana';
  const chainName = chain === 'base' ? 'Base' : chain === 'robinhood' ? 'Robinhood Chain' : 'BNB Chain';
  const { user } = useAuth();
  const { refreshPortfolio } = useWallet();
  const [token, setToken] = useState(route.params.token || null);
  const [holding, setHolding] = useState(0);
  const [pay, setPay] = useState({});
  const [extra, setExtra] = useState({});
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tf, setTf] = useState('1D');
  const [points, setPoints] = useState(null);
  const [retry, setRetry] = useState(0);
  const [scrub, setScrub] = useState(null);
  const [side, setSide] = useState('buy');
  const [sheet, setSheet] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pnl, setPnl] = useState(null);
  const [pnlOpen, setPnlOpen] = useState(false);
  const [pnlErr, setPnlErr] = useState(false);
  const [preset, setPreset] = useState(null);
  const [orders, setOrders] = useState([]);
  const [starred, setStarred] = useState(() => !!isWatched(chain, mint));
  useEffect(() => { let alive = true; loadWatchKeys().then(() => { if (alive) setStarred(!!isWatched(chain, mint)); }); return () => { alive = false; }; }, [chain, mint]);
  const toggleStar = () => { const next = !starred; setStarred(next); setWatched(chain, mint, next).then((ok) => { if (!ok) setStarred(!next); }); };

  const load = useCallback(() => {
    setFailed(false);
    // Data sources are sometimes busy for a moment, so try a few times quietly before showing an error.
    let n = 0;
    const go = () => (evm ? getEvmToken(chain, mint) : getToken(mint))
      .then((r) => { setToken(r.token); setHolding(r.holding); setPay(r.pay || {}); setExtra({ payOptions: r.payOptions, gasSymbol: r.gasSymbol, minGas: r.minGas, minUsd: r.minUsd, partial: r.partial }); setLoaded(true); })
      .catch(() => { n += 1; if (n < 4) return new Promise((res) => setTimeout(res, 1500 * n)).then(go); setFailed(true); return null; });
    return go();
  }, [mint, chain]);

  useEffect(() => { load(); }, [load]);

  // The price refreshes quietly every 15s while this page is open, so it flashes with each change.
  const [tokTick, setTokTick] = useState(Date.now());
  useEffect(() => {
    if (!loaded) return undefined;
    const id = setInterval(() => {
      if (sheet || (navigation.isFocused && !navigation.isFocused())) return;
      (evm ? getEvmToken(chain, mint) : getToken(mint)).then((r) => { if (r && r.token) { setToken(r.token); setTokTick(Date.now()); } }).catch(() => {});
    }, 15000);
    return () => clearInterval(id);
  }, [loaded, chain, mint, sheet]);

  const loadOrders = useCallback(() => getLimits(chain, mint).then((r) => setOrders(r.orders || [])).catch(() => {}), [chain, mint]);
  useEffect(() => { loadOrders(); }, [loadOrders]);
  const cancel = (id) => cancelLimit(id).then(loadOrders).catch(loadOrders);

  useEffect(() => {
    if (!loaded) return;
    setPnlErr(false);
    (evm ? getPnlEvm(chain, mint) : getPnl(mint)).then(setPnl).catch(() => { setPnl(null); setPnlErr(true); });
  }, [mint, loaded, holding]);

  useEffect(() => {
    let alive = true;
    setPoints(null);
    setScrub(null);
    let n = 0;
    const go = () => getTokenChart(mint, tf, chain)
      .then((r) => { if (!alive) return null; if ((r.points || []).length > 1 || n >= 2) { setPoints(r.points || []); return null; } n += 1; return new Promise((res) => setTimeout(res, 2000 * n)).then(() => alive && go()); })
      .catch(() => { if (!alive) return null; n += 1; if (n < 3) return new Promise((res) => setTimeout(res, 2000 * n)).then(() => alive && go()); setPoints([]); return null; });
    go();
    return () => { alive = false; };
  }, [mint, tf, retry]);

  const series = points || [];
  const first = series.length > 1 ? series[0].price : null;
  const shown = scrub ? scrub.price : token && token.usdPrice;
  const end = scrub ? scrub.price : series.length > 1 ? series[series.length - 1].price : null;
  const change = first ? ((end - first) / first) * 100 : token && token.change24h;
  const trend = (change || 0) >= 0 ? UP : DOWN;
  const period = scrub
    ? new Date(scrub.time).toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
    : first ? FRAMES.find((f) => f[0] === tf)[1] : 'past day';

  const copy = async () => {
    await Clipboard.setStringAsync(mint);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const trade = (s) => { setPreset(null); setSide(s); setSheet(true); };
  const quickTrade = (s, p) => { setPreset(Object.assign({ side: s, nonce: Date.now() }, p)); setSide(s); setSheet(true); };

  const done = () => {
    load();
    if (refreshPortfolio && user) refreshPortfolio(user.uid);
  };

  const stat = (label, value) => (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, serif]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
    </View>
  );

  return (
    <View style={styles.root}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
        <PageIn>
        <LinearGradient colors={INK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          <Drift style={{ position: 'absolute', top: -140, right: -110 }}><Glow id="tokenHero" size={340} color="#A78BFA" opacity={0.4} /></Drift>
          <Drift from={1} range={14} duration={8000} style={{ position: 'absolute', bottom: -170, left: -120 }}><Glow id="tokenTrend" size={300} color={trend} opacity={0.3} /></Drift>
          <View style={styles.heroTop}>
            <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.back}><Feather name="arrow-left" size={20} color="#fff" /></Pressable>
            {token ? <Coin token={token} size={40} ring={GOLD} /> : null}
            <View style={{ flex: 1 }}>
              <Text style={[styles.symbol, serif]} numberOfLines={1}>{token ? token.symbol : 'Token'}</Text>
              <Text style={styles.name} numberOfLines={1}>{token ? token.name : ''}</Text>
            </View>
            <Pressable onPress={toggleStar} hitSlop={10} style={styles.starBtn}><Ionicons name={starred ? 'star' : 'star-outline'} size={19} color={starred ? '#FBBF24' : '#fff'} /></Pressable>
            <Pressable onPress={copy} style={styles.copy}>
              <Feather name={copied ? 'check' : 'copy'} size={13} color={GOLD} />
              <Text style={styles.copyText}>{copied ? 'Copied' : mint.slice(0, 4) + '...' + mint.slice(-4)}</Text>
            </Pressable>
          </View>
          <FlashPrice value={token && token.usdPrice} style={[styles.price, serif]} textProps={{ numberOfLines: 1, adjustsFontSizeToFit: true }} wrapStyle={{ alignSelf: 'flex-start', maxWidth: '100%', marginTop: 24 }}>{formatPrice(shown)}</FlashPrice>
          <View style={styles.changeRow}>
            {pnl && pnl.hasTrades && pnl.pnlPct != null && holding > 0 ? (
              <>
                <Text style={[styles.change, { color: pnl.pnlPct >= 0 ? '#6EE7B7' : '#FDA4AF' }]}>{pct(pnl.pnlPct)}</Text>
                <Text style={styles.name}>your profit since you bought</Text>
              </>
            ) : (
              <>
                <Text style={[styles.change, { color: (change || 0) >= 0 ? '#6EE7B7' : '#FDA4AF' }]}>{pct(change)}</Text>
                <Text style={styles.name}>{period}</Text>
              </>
            )}
            <View style={{ flex: 1 }} />
            <LiveAge since={tokTick} />
          </View>
        </LinearGradient>

        <View style={styles.chartArea}>
          {points === null ? <View style={styles.chartEmpty}><ActivityIndicator color={colors.violet} /></View>
            : series.length > 1 ? <PriceLine points={series} color={trend} height={210} onScrub={setScrub} />
              : (
                <Pressable style={styles.chartEmpty} onPress={() => setRetry((n) => n + 1)}>
                  <Text style={styles.dim}>No chart right now. Tap to try again.</Text>
                </Pressable>
              )}
          <View style={styles.frames}>
            {FRAMES.map(([f]) => (
              <Pressable key={f} onPress={() => setTf(f)} style={[styles.frame, tf === f && styles.frameOn]}>
                <Text style={[styles.frameText, tf === f && { color: '#fff' }]}>{f}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.credit}>Chart data: GeckoTerminal</Text>
        </View>

        {token && loaded && !token.blocked ? (
          <View style={styles.section}>
            <Text style={[styles.heading, serif]}>Quick trade</Text>
            <View style={styles.quickRow}>
              <Text style={styles.quickLabel}>Buy</Text>
              {[1, 5, 10, 25].filter((u) => u >= (extra.minUsd || (evm ? 1 : 5))).map((u) => (
                <Pressable key={'b' + u} onPress={() => quickTrade('buy', { usd: u })} style={({ pressed }) => [styles.quickChip, { borderColor: UP, backgroundColor: 'rgba(16,185,129,0.1)' }, pressed && { transform: [{ scale: 0.93 }], backgroundColor: 'rgba(16,185,129,0.28)' }]}><Text style={[styles.quickText, { color: UP }]}>{'$' + u}</Text></Pressable>
              ))}
            </View>
            {holding > 0 ? (
              <View style={styles.quickRow}>
                <Text style={styles.quickLabel}>Sell</Text>
                {[[0.25, '25%'], [0.5, '50%'], [0.75, '75%'], [1, 'All']].map(([f, l]) => (
                  <Pressable key={'s' + f} onPress={() => quickTrade('sell', { pct: f })} style={({ pressed }) => [styles.quickChip, { borderColor: DOWN, backgroundColor: 'rgba(244,63,94,0.1)' }, pressed && { transform: [{ scale: 0.93 }], backgroundColor: 'rgba(244,63,94,0.28)' }]}><Text style={[styles.quickText, { color: DOWN }]}>{l}</Text></Pressable>
                ))}
              </View>
            ) : null}
            <Text style={[styles.dim, { marginTop: 8 }]}>One tap prepares the trade with the best price. You confirm with your PIN.</Text>
          </View>
        ) : null}

        {orders.length ? (
          <View style={styles.section}>
            <Text style={[styles.heading, serif]}>Limit orders</Text>
            {orders.slice(0, 8).map((o) => {
              const live = o.status === 'open' || o.status === 'executing';
              const tone = o.status === 'filled' ? UP : live ? colors.violet : colors.textSecondary;
              return (
                <View key={o.id} style={styles.order}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.orderTitle}>{(o.side === 'buy' ? 'Buy at ' : 'Sell at ') + formatPrice(o.target)}</Text>
                    <Text style={styles.dim}>{(o.side === 'buy' ? 'Spend ' + o.amount + ' ' + o.quoteSymbol : 'Sell ' + (o.amount === 'max' ? 'all' : o.amount) + ' ' + o.symbol) + (live ? '  \u00B7  expires ' + new Date(o.expiresAt).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) : '')}</Text>
                  </View>
                  <Text style={[styles.orderStatus, { color: tone }]}>{o.status === 'open' ? 'Waiting' : o.status === 'executing' ? 'Filling' : o.status.charAt(0).toUpperCase() + o.status.slice(1)}</Text>
                  {o.status === 'open' ? <Pressable onPress={() => cancel(o.id)} hitSlop={8} style={styles.cancel}><Feather name="x" size={15} color={colors.textSecondary} /></Pressable> : null}
                </View>
              );
            })}
          </View>
        ) : null}

        {failed ? (
          <Pressable onPress={load} style={styles.section}><Text style={[styles.dim, { color: colors.danger }]}>Could not load your balance. Tap to try again.</Text></Pressable>
        ) : null}

        {extra.partial && !failed ? (
          <Pressable onPress={load} style={styles.section}><Text style={[styles.dim, { color: colors.warning }]}>Some balances could not be read right now. Tap to refresh.</Text></Pressable>
        ) : null}

        {token && holding > 0 ? (
          <View style={styles.holding}>
            <View style={styles.holdingTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.dim}>You hold</Text>
                <Text style={[styles.holdingAmount, serif]} numberOfLines={1}>{num(holding) + ' ' + token.symbol}</Text>
              </View>
              <Text style={[styles.holdingValue, serif]}>{formatPrice(holding * (token.usdPrice || 0))}</Text>
            </View>
            {pnl && pnl.hasTrades ? (
              <Pressable onPress={() => setPnlOpen(true)} style={styles.pnlRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.dim}>Total profit and loss</Text>
                  <Text style={[styles.pnlValue, { color: pnl.totalPnlUsd >= 0 ? UP : DOWN }]}>
                    {(pnl.totalPnlUsd >= 0 ? '+$' : '-$') + Math.abs(pnl.totalPnlUsd).toFixed(Math.abs(pnl.totalPnlUsd) < 0.01 ? 4 : 2) + (pnl.holding.pnlPct != null ? '  (' + (pnl.holding.pnlPct >= 0 ? '+' : '') + pnl.holding.pnlPct.toFixed(2) + '%)' : '')}
                  </Text>
                </View>
                <View style={styles.pnlButton}><Feather name="share-2" size={14} color="#fff" /><Text style={styles.pnlButtonText}>PnL card</Text></View>
              </Pressable>
            ) : pnlErr ? <Text style={[styles.dim, { marginTop: 10 }]}>Could not load profit and loss. Update the server and try again.</Text> : pnl && !pnl.hasTrades ? <Text style={[styles.dim, { marginTop: 10 }]}>Profit and loss shows for tokens you buy here.</Text> : null}
          </View>
        ) : null}

        {token ? (
          <View style={styles.section}>
            <Text style={[styles.heading, serif]}>Market</Text>
            <View style={styles.stats}>
              {stat('Market cap', formatCompact(token.mcap))}
              {stat('Liquidity', formatCompact(token.liquidity))}
              {stat('Volume, 24h', formatCompact(token.volume24h))}
              {stat('Holders', token.holders ? token.holders.toLocaleString('en-US') : '-')}
            </View>
          </View>
        ) : null}

        {!evm && token ? <Holders mint={mint} price={token.usdPrice} symbol={token.symbol} /> : null}

        {evm && token ? <EvmHolders chain={chain} addr={mint} symbol={token.symbol} price={token.usdPrice} /> : null}

        {evm ? <SafetyCard colors={colors} checks={token && token.checks} pendingText={'Checking this token on ' + chainName + '. Treat it as risky until the scan finishes.'} note="Scans catch many scams but not all. Prices can still fall sharply." /> : null}

        {token && token.warnings && !evm ? <SafetyCard colors={colors} checks={token.checks && token.checks.length ? token.checks : token.warnings.map((w) => ({ level: 'warn', text: w }))} note="Checks catch many scams but not all. Prices can still fall sharply." /> : null}
        </PageIn>
      </ScrollView>

      {token && token.blocked ? (
        <View style={styles.bar}>
          <View style={[styles.action, { backgroundColor: colors.bgCard, borderWidth: 1, borderColor: DOWN }]}>
            <Text style={[styles.actionText, { color: DOWN }]}>Trading blocked: failed safety check</Text>
          </View>
        </View>
      ) : (
      <View style={styles.bar}>
        <Pressable disabled={!loaded} onPress={() => trade('buy')} style={({ pressed }) => [styles.action, { backgroundColor: UP, shadowColor: UP, shadowOpacity: 0.55, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 8 }, !loaded && { opacity: 0.45 }, pressed && { transform: [{ scale: 0.97 }] }]}>
          <Text style={styles.actionText}>Buy</Text>
        </Pressable>
        <Pressable disabled={!loaded || !(holding > 0)} onPress={() => trade('sell')} style={({ pressed }) => [styles.action, { backgroundColor: DOWN, shadowColor: DOWN, shadowOpacity: 0.55, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 8 }, (!loaded || !(holding > 0)) && { opacity: 0.35 }, pressed && { transform: [{ scale: 0.97 }] }]}>
          <Text style={styles.actionText}>Sell</Text>
        </Pressable>
      </View>
      )}

      <Modal visible={pnlOpen} transparent animationType="slide" onRequestClose={() => setPnlOpen(false)}>
        <View style={styles.pnlOverlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setPnlOpen(false)} />
          <View style={styles.pnlSheet}>
            {pnl && pnl.holding ? <PnlShare card={pnl.holding} /> : null}
            <Pressable onPress={() => setPnlOpen(false)} style={{ padding: 16, alignItems: 'center' }}><Text style={{ color: colors.violetSoft, fontWeight: '800' }}>Close</Text></Pressable>
          </View>
        </View>
      </Modal>

      {token && loaded ? <TradeSheet visible={sheet} side={side} token={token} holding={holding} pay={pay} chain={chain} payOptions={extra.payOptions} gasSymbol={extra.gasSymbol} minGas={extra.minGas} minUsd={extra.minUsd} preset={preset} onOrder={loadOrders} onClose={() => setSheet(false)} onDone={done} /> : null}
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { paddingHorizontal: 20, paddingBottom: 18, overflow: 'hidden', borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  starBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  symbol: { color: '#fff', fontSize: 21 },
  name: { color: 'rgba(255,255,255,0.68)', fontSize: 12 },
  copy: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  copyText: { color: GOLD, fontSize: 11, fontWeight: '700' },
  price: { color: '#fff', fontSize: 50, marginTop: 24, letterSpacing: -0.5 },
  changeRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 },
  change: { fontSize: 14, fontWeight: '800' },
  chartArea: { paddingHorizontal: 16, paddingTop: 12 },
  chartEmpty: { height: 210, alignItems: 'center', justifyContent: 'center' },
  frames: { flexDirection: 'row', marginTop: 8 },
  frame: { flex: 1, alignItems: 'center', paddingVertical: 9, marginHorizontal: 3, borderRadius: 999, borderWidth: 1, borderColor: 'transparent' },
  frameOn: { backgroundColor: 'rgba(124,58,237,0.22)', borderColor: 'rgba(125,211,252,0.55)' },
  frameText: { color: colors.textSecondary, fontSize: 12, fontWeight: '800' },
  credit: { color: colors.textSecondary, fontSize: 10, textAlign: 'right', marginTop: 6 },
  dim: { color: colors.textSecondary, fontSize: 12 },
  holding: { marginHorizontal: 20, marginTop: 18, padding: 18, borderRadius: 24, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: 'rgba(125,211,252,0.35)', shadowColor: '#7DD3FC', shadowOpacity: 0.18, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  holdingTop: { flexDirection: 'row', alignItems: 'center' },
  pnlRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  pnlValue: { fontSize: 16, fontWeight: '900', marginTop: 3 },
  pnlButton: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.violet, paddingHorizontal: 14, height: 36, borderRadius: 999 },
  pnlButtonText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  pnlOverlay: { flex: 1, backgroundColor: 'rgba(8,4,20,0.7)', justifyContent: 'flex-end' },
  pnlSheet: { backgroundColor: colors.bg, borderTopLeftRadius: 18, borderTopRightRadius: 18, padding: 20, paddingBottom: 30 },
  holdingAmount: { color: colors.textPrimary, fontSize: 19, marginTop: 4 },
  holdingValue: { color: colors.textPrimary, fontSize: 17 },
  section: { paddingHorizontal: 20, marginTop: 24 },
  heading: { color: colors.textPrimary, fontSize: 22, marginBottom: 6 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 6 },
  stat: { width: '48%', flexGrow: 1, padding: 14, borderRadius: 18, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  statLabel: { color: colors.textSecondary, fontSize: 13 },
  leader: { flex: 1, marginHorizontal: 8, height: 1, borderBottomWidth: 1, borderStyle: 'dotted', borderBottomColor: colors.border },
  statValue: { color: colors.textPrimary, fontSize: 19, marginTop: 6 },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 9 },
  checkText: { flex: 1, color: colors.textPrimary, fontSize: 13, lineHeight: 19 },
  quickRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  quickLabel: { width: 36, color: colors.textSecondary, fontSize: 13, fontWeight: '800' },
  quickChip: { flex: 1, height: 40, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  quickText: { fontSize: 14, fontWeight: '900' },
  order: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  orderTitle: { color: colors.textPrimary, fontSize: 14, fontWeight: '800' },
  orderStatus: { fontSize: 12, fontWeight: '800' },
  cancel: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  bar: { flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, backgroundColor: colors.bg },
  action: { flex: 1, height: 56, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  actionText: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.4 },
});
