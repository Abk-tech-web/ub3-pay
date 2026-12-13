import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, FlatList, ScrollView, Pressable, RefreshControl, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import ActivityIndicator from '../../components/UB3Loader';
import { Glow } from '../../components/PinParts';
import ChainIcon from '../../components/dex/ChainIcon';
import { getAlerts } from '../../services/trackerService';
import CommunitiesHome from '../../components/dex/CommunitiesHome';
import MyTokens from '../../components/dex/MyTokens';
import { Coin, INK, GOLD, serif, num, pct, UP, DOWN } from '../../components/dex/kit';
import { getMarket, getPortfolio, searchTokens, formatPrice, formatCompact } from '../../services/dexService';

const CHAINS = [['solana', 'Solana'], ['base', 'Base'], ['bsc', 'BNB Chain']];
const TABS = [['trending', 'Trending', 'zap', '#E8D9B0'], ['gainers', 'Top gainers', 'trending-up', '#10B981'], ['losers', 'Top losers', 'trending-down', '#F43F5E']];
const MODES = [['market', 'Market', 'Buy and sell', 'bar-chart-2'], ['mine', 'Token wallet', 'Your tokens', 'wallet'], ['community', 'Communities', 'Follow traders', 'users']];

// last lists seen, so a chain opens instantly while a fresh copy loads
const MEM = {};
const SUBTITLE = { solana: 'Trade Solana tokens from your wallet', base: 'Trade Base tokens from your wallet', bsc: 'Trade BNB Chain tokens from your wallet' };

export default function DexScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
  const [chain, setChain] = useState('solana');
  const [tab, setTab] = useState('trending');
  const [mode, setMode] = useState('market');
  const [query, setQuery] = useState('');
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [total, setTotal] = useState(null);
  const [address, setAddress] = useState('');
  const [evmAddress, setEvmAddress] = useState('');
  const [unread, setUnread] = useState(0);
  const q = query.trim();
  const mineMode = mode === 'mine';
  const commMode = mode === 'community';
  useEffect(() => {
    const load = () => getAlerts().then((r) => setUnread(r.unread || 0)).catch(() => {});
    load();
    const off = navigation.addListener('focus', load);
    return off;
  }, [navigation]);
  const remote = !!q && chain === 'solana' && !mineMode;

  // warm the other chains in the background so switching is instant
  useEffect(() => {
    const t = setTimeout(() => {
      ['solana', 'base', 'bsc'].forEach((c) => { if (!MEM[c + ':trending']) getMarket(c, 'trending').then((r) => { if ((r.tokens || []).length) MEM[c + ':trending'] = r.tokens; }).catch(() => {}); });
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (commMode) { setLoading(false); return undefined; }
    let alive = true;
    setError('');
    const memKey = chain + ':' + tab;
    const useMem = !remote && !mineMode && !!MEM[memKey];
    if (useMem) { setTokens(MEM[memKey]); setLoading(false); }
    else if (!refreshing) setLoading(true);
    const t = setTimeout(() => {
      (remote ? searchTokens(q) : mineMode ? getPortfolio() : getMarket(chain, tab))
        .then((r) => { if (alive) { setTokens(r.tokens || []); if (!remote && !mineMode && (r.tokens || []).length) MEM[memKey] = r.tokens; setTotal(r.totalUsd == null ? null : r.totalUsd); if (r.address) setAddress(r.address); if (r.evmAddress) setEvmAddress(r.evmAddress); } })
        .catch((e) => { if (alive && useMem) return; if (alive) { setTokens([]); setError('Could not load tokens. Pull down to try again.' + (e && (e.code || e.message) ? '\n(' + String(e.code || e.message).slice(0, 80) + ')' : '')); } })
        .finally(() => { if (alive) { setLoading(false); setRefreshing(false); } });
    }, remote ? 400 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [remote ? q : '', chain, tab, mode, reload]);

  const shown = q && !remote
    ? tokens.filter((t) => (t.symbol + ' ' + t.name + ' ' + t.mint).toLowerCase().indexOf(q.toLowerCase()) >= 0)
    : tokens;

  const open = useCallback((token) => navigation.navigate('DexToken', { mint: token.mint, token, chain: token.chain || chain }), [navigation, chain]);

  const usd = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const renderItem = ({ item, index }) => {
    const mineMode0 = mineMode && item.holding != null;
    const shownPct = mineMode0 ? item.pnlPct : item.change24h;
    const up = (shownPct || 0) >= 0;
    const ranked = !q && !mineMode && tab === 'trending';
    const mine = mineMode && item.holding != null;
    return (
      <Pressable onPress={() => open(item)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.border }]}>
        {ranked ? <Text style={[styles.rank, serif]}>{index + 1}</Text> : null}
        <Coin token={item} />
        <View style={styles.names}>
          <View style={styles.symbolRow}>
            <Text style={styles.symbol} numberOfLines={1}>{item.symbol}</Text>
            {item.verified === true ? <Feather name="check-circle" size={12} color={colors.violet} /> : null}
            {item.verified === false ? <Feather name="alert-triangle" size={12} color={colors.warning} /> : null}
          </View>
          <Text style={styles.sub} numberOfLines={1}>
            {mine ? num(item.holding) + ' ' + item.symbol : (item.mcap ? formatCompact(item.mcap) + ' market cap' : formatCompact(item.liquidity) + ' liquidity')}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.price, serif]}>{mine ? usd(item.valueUsd) : formatPrice(item.usdPrice)}</Text>
          {shownPct == null ? <Text style={[styles.change, { color: colors.textSecondary }]}>{mine ? 'No buy record' : '-'}</Text> : (
            <View style={[styles.badge, { backgroundColor: up ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)' }]}>
              <Text style={[styles.change, { color: up ? UP : DOWN }]}>{pct(shownPct)}</Text>
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  const heading = q ? 'Results' : mineMode ? 'Token wallet' : TABS.find((x) => x[0] === tab)[1];
  const empty = error || (q ? 'No token matches that. Check the spelling or paste its address.' : mineMode ? 'You have not bought any tokens yet. Switch to Market and make your first trade.' : tab === 'trending' ? 'Nothing to show right now.' : 'No tokens with enough liquidity in this list right now.');

  const top = (
    <>
      <View style={styles.modeWrap}>
        {MODES.map(([k, label, caption, icon]) => {
          const on = mode === k;
          return (
            <Pressable key={k} onPress={() => { setMode(k); setQuery(''); if (k === 'mine') setChain('solana'); }} style={[styles.tile, on && styles.tileOn]}>
              {on ? <LinearGradient colors={['#6D3FE0', '#4B1FB0']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
              <View style={[styles.tileIcon, on && styles.tileIconOn]}>
                {icon === 'wallet' ? <Ionicons name="wallet-outline" size={20} color={on ? GOLD : colors.violet} /> : <Feather name={icon} size={19} color={on ? GOLD : colors.violet} />}
              </View>
              <Text style={[styles.tileLabel, on && { color: '#fff' }]} numberOfLines={1}>{label}</Text>
              <Text style={[styles.tileCaption, on && { color: 'rgba(255,255,255,0.75)' }]} numberOfLines={1}>{caption}</Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable onPress={() => navigation.navigate('Tracker')} style={styles.trackCard}>
        <View style={styles.trackIcon}>
          <Feather name="crosshair" size={20} color={GOLD} />
          {unread ? <View style={styles.trackBadge}><Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text></View> : null}
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.trackTitle}>Wallet tracker</Text>
          <Text style={styles.trackSub} numberOfLines={2}>{unread ? unread + ' new alert' + (unread > 1 ? 's' : '') + '. Tap to see what your tracked wallets did.' : 'Follow any wallet on Solana, Base or BNB. Get an alert when it buys, sells or sends.'}</Text>
        </View>
        <Feather name="chevron-right" size={20} color={colors.textSecondary} />
      </Pressable>

      {q || mineMode || commMode ? null : (
        <View style={styles.tabs}>
          {TABS.map(([k, label, icon, tone]) => {
            const on = tab === k;
            return (
              <Pressable key={k} onPress={() => setTab(k)} style={[styles.subTab, on && { borderColor: tone, backgroundColor: tone + '22' }]}>
                <Feather name={icon} size={15} color={on ? tone : colors.textSecondary} />
                <Text style={[styles.subTabText, on && { color: colors.textPrimary }]} numberOfLines={1}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </>
  );

  return (
    <View style={styles.root}>
      <LinearGradient colors={INK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 12 }]}>
        <Glow id="dexHero" size={320} color="#A78BFA" opacity={0.45} style={{ position: 'absolute', top: -130, right: -100 }} />
        <View style={styles.heroTop}>
          {navigation.getState && navigation.getState().index > 0 ? (
            <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.back}><Feather name="arrow-left" size={20} color="#fff" /></Pressable>
          ) : null}
          <View>
            <Text style={[styles.title, serif]}>UB3 Exchange</Text>
            <Text style={styles.subtitle}>{mineMode ? 'Tokens you hold in your wallet' : commMode ? 'Follow traders and copy their ideas' : SUBTITLE[chain]}</Text>
          </View>
        </View>
        <View style={styles.search}>
          <Feather name="search" size={18} color={GOLD} />
          <TextInput
            style={styles.input}
            placeholder={chain === 'solana' ? 'Search name or paste an address' : 'Filter this list by name'}
            placeholderTextColor="rgba(255,255,255,0.55)"
            autoCapitalize="none"
            autoCorrect={false}
            value={query}
            onChangeText={setQuery}
          />
          {query ? <Pressable onPress={() => setQuery('')} hitSlop={10}><Feather name="x" size={18} color="#fff" /></Pressable> : null}
        </View>
        <View style={styles.chains}>
          {CHAINS.map(([k, label]) => (
            <Pressable key={k} onPress={() => { setChain(k); setQuery(''); setMode('market'); }} style={[styles.chain, chain === k && styles.chainOn]}>
              <ChainIcon chain={k} label={label} size={20} />
              <Text style={[styles.chainText, chain === k && { color: '#1B1033' }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </LinearGradient>

      {commMode ? (
        <CommunitiesHome navigation={navigation} header={top} />
      ) : mineMode && !q ? (
        loading ? <ScrollView showsVerticalScrollIndicator={false}>{top}<View style={{ marginTop: 48, alignItems: 'center' }}><ActivityIndicator color={colors.violet} /></View></ScrollView> : (
          <MyTokens
            tokens={tokens}
            total={total}
            address={address}
            evmAddress={evmAddress}
            error={error}
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); setReload((n) => n + 1); }}
            onOpen={open}
            onMarket={() => setMode('market')}
            header={top}
          />
        )
      ) : (
        <>
      {loading ? <ScrollView showsVerticalScrollIndicator={false}>{top}
      <View style={styles.listHead}>
        <Text style={[styles.heading, serif]}>{heading}</Text>
        <Text style={styles.sub}>{mineMode ? 'Value in your wallet' : chain === 'solana' ? 'Price and 24h change' : chain === 'base' ? 'Trade with USDC or ETH' : 'Trade with USDT, USDC or BNB'}</Text>
      </View>

<View style={{ marginTop: 48, alignItems: 'center' }}><ActivityIndicator color={colors.violet} /></View></ScrollView> : (
        <FlatList
          ListHeaderComponent={<>{top}
      <View style={styles.listHead}>
        <Text style={[styles.heading, serif]}>{heading}</Text>
        <Text style={styles.sub}>{mineMode ? 'Value in your wallet' : chain === 'solana' ? 'Price and 24h change' : chain === 'base' ? 'Trade with USDC or ETH' : 'Trade with USDT, USDC or BNB'}</Text>
      </View>

</>}
          data={shown}
          keyExtractor={(t) => t.chain + t.mint}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 24 }}
          ItemSeparatorComponent={() => <View style={styles.rule} />}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.violet} colors={[colors.violet]} onRefresh={() => { setRefreshing(true); setReload((n) => n + 1); }} />}
          ListEmptyComponent={<Text style={styles.empty}>{empty}</Text>}
        />
      )}
        </>
      )}
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { paddingHorizontal: 20, paddingBottom: 18, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' },
  bell: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: 'rgba(232,217,176,0.4)', alignItems: 'center', justifyContent: 'center' },
  trackBadge: { position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#F43F5E', alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  trackCard: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginTop: 12, padding: 14, borderRadius: 22, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  trackIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(139,92,246,0.18)', borderWidth: 1, borderColor: 'rgba(232,217,176,0.45)', alignItems: 'center', justifyContent: 'center' },
  trackTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '900' },
  trackSub: { color: colors.textSecondary, fontSize: 12, marginTop: 2, lineHeight: 17 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(232,217,176,0.4)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontSize: 27 },
  subtitle: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18, height: 50, borderRadius: 25, paddingHorizontal: 18, backgroundColor: 'rgba(255,255,255,0.09)', borderWidth: 1, borderColor: 'rgba(232,217,176,0.28)' },
  input: { flex: 1, color: '#fff', fontSize: 14, padding: 0 },
  chains: { flexDirection: 'row', gap: 8, marginTop: 14 },
  chain: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 10, paddingRight: 16, paddingVertical: 7, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(232,217,176,0.4)' },
  chainOn: { backgroundColor: GOLD, borderColor: GOLD },
  chainText: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '800' },
  modeWrap: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, marginTop: 18 },
  tile: { flex: 1, alignItems: 'center', paddingVertical: 14, paddingHorizontal: 4, borderRadius: 22, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  tileOn: { borderColor: GOLD, shadowColor: colors.violet, shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  tileIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(139,92,246,0.14)' },
  tileIconOn: { backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(232,217,176,0.5)' },
  tileLabel: { color: colors.textPrimary, fontSize: 13, fontWeight: '900', marginTop: 8 },
  tileCaption: { color: colors.textSecondary, fontSize: 10.5, marginTop: 2 },
  tabs: { flexDirection: 'row', paddingHorizontal: 20, marginTop: 14, gap: 8 },
  subTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 42, borderRadius: 21, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.bgCard },
  subTabText: { color: colors.textSecondary, fontSize: 12, fontWeight: '800' },
  total: { marginHorizontal: 20, marginTop: 14, padding: 16, borderRadius: 22, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.violet },
  totalValue: { color: colors.textPrimary, fontSize: 30, marginTop: 4 },
  listHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  heading: { color: colors.textPrimary, fontSize: 19 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 13 },
  rank: { width: 26, color: colors.textSecondary, fontSize: 13 },
  names: { flex: 1, marginLeft: 12, marginRight: 8 },
  symbolRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  symbol: { color: colors.textPrimary, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  price: { color: colors.textPrimary, fontSize: 16 },
  badge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, marginTop: 4 },
  change: { fontSize: 12, fontWeight: '800' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 20, marginRight: 20 },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 48, paddingHorizontal: 40, lineHeight: 20 },
});
