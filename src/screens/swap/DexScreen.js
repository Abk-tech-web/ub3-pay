import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, FlatList, Pressable, RefreshControl, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import ActivityIndicator from '../../components/UB3Loader';
import { Glow } from '../../components/PinParts';
import ChainIcon from '../../components/dex/ChainIcon';
import CommunitiesHome from '../../components/dex/CommunitiesHome';
import MyTokens from '../../components/dex/MyTokens';
import { Coin, INK, GOLD, serif, num, pct, UP, DOWN } from '../../components/dex/kit';
import { getMarket, getPortfolio, searchTokens, formatPrice, formatCompact } from '../../services/dexService';

const CHAINS = [['solana', 'Solana'], ['base', 'Base'], ['bsc', 'BNB Chain']];
const TABS = [['trending', 'Trending'], ['gainers', 'Top gainers'], ['losers', 'Top losers']];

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
  const q = query.trim();
  const mineMode = mode === 'mine';
  const commMode = mode === 'community';
  const remote = !!q && chain === 'solana' && !mineMode;

  useEffect(() => {
    if (commMode) { setLoading(false); return undefined; }
    let alive = true;
    setError('');
    if (!refreshing) setLoading(true);
    const t = setTimeout(() => {
      (remote ? searchTokens(q) : mineMode ? getPortfolio() : getMarket(chain, tab))
        .then((r) => { if (alive) { setTokens(r.tokens || []); setTotal(r.totalUsd == null ? null : r.totalUsd); } })
        .catch((e) => { if (alive) { setTokens([]); setError('Could not load tokens. Pull down to try again.' + (e && (e.code || e.message) ? '\n(' + String(e.code || e.message).slice(0, 80) + ')' : '')); } })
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

  const heading = q ? 'Results' : mineMode ? 'My tokens' : TABS.find((x) => x[0] === tab)[1];
  const empty = error || (q ? 'No token matches that. Check the spelling or paste its address.' : mineMode ? 'You have not bought any tokens yet. Switch to Market and make your first trade.' : tab === 'trending' ? 'Nothing to show right now.' : 'No tokens with enough liquidity in this list right now.');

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
            <Text style={styles.subtitle}>Trade Solana tokens from your wallet</Text>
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

      <View style={styles.modeWrap}>
        <View style={styles.mode}>
          {[['market', 'Market', 'bar-chart-2'], ['mine', 'My tokens', 'briefcase'], ['community', 'Communities', 'users']].map(([k, label, icon]) => (
            <Pressable key={k} onPress={() => { setMode(k); setQuery(''); if (k === 'mine') setChain('solana'); }} style={[styles.modeItem, mode === k && styles.modeOn]}>
              <Feather name={icon} size={15} color={mode === k ? '#fff' : colors.textSecondary} />
              <Text style={[styles.modeText, mode === k && { color: '#fff' }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {q || mineMode || commMode ? null : (
        <View style={styles.tabs}>
          {TABS.map(([k, label]) => (
            <Pressable key={k} onPress={() => setTab(k)} style={[styles.tab, tab === k && styles.tabOn]}>
              <Feather name={k === 'trending' ? 'zap' : k === 'gainers' ? 'trending-up' : 'trending-down'} size={14} color={tab === k ? colors.violet : colors.textSecondary} />
              <Text style={[styles.tabText, tab === k && { color: colors.textPrimary }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {commMode ? (
        <CommunitiesHome navigation={navigation} />
      ) : mineMode && !q ? (
        loading ? <View style={{ marginTop: 48, alignItems: 'center' }}><ActivityIndicator color={colors.violet} /></View> : (
          <MyTokens
            tokens={tokens}
            total={total}
            error={error}
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); setReload((n) => n + 1); }}
            onOpen={open}
            onMarket={() => setMode('market')}
          />
        )
      ) : (
        <>
      <View style={styles.listHead}>
        <Text style={[styles.heading, serif]}>{heading}</Text>
        <Text style={styles.sub}>{mineMode ? 'Value in your wallet' : chain === 'solana' ? 'Price and 24h change' : 'Browse only. Trading is coming soon'}</Text>
      </View>

      {loading ? <View style={{ marginTop: 48, alignItems: 'center' }}><ActivityIndicator color={colors.violet} /></View> : (
        <FlatList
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
  modeWrap: { paddingHorizontal: 20, marginTop: 18 },
  mode: { flexDirection: 'row', backgroundColor: colors.bgCard, borderRadius: 26, padding: 4, borderWidth: 1, borderColor: colors.border },
  modeItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 46, borderRadius: 22 },
  modeOn: { backgroundColor: colors.violet, shadowColor: colors.violet, shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 7 },
  modeText: { color: colors.textSecondary, fontSize: 13, fontWeight: '900' },
  tabs: { flexDirection: 'row', paddingHorizontal: 20, marginTop: 14, gap: 8 },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, height: 38, borderRadius: 19, borderWidth: 1, borderColor: colors.border },
  tabOn: { borderColor: colors.violet, backgroundColor: colors.bgCard },
  tabText: { color: colors.textSecondary, fontSize: 12, fontWeight: '800' },
  total: { marginHorizontal: 20, marginTop: 14, padding: 16, borderRadius: 22, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.violet },
  totalValue: { color: colors.textPrimary, fontSize: 30, marginTop: 4 },
  tab: { paddingTop: 6, flexShrink: 0 },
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
