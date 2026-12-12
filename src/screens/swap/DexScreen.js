import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, FlatList, Pressable, RefreshControl, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import ActivityIndicator from '../../components/UB3Loader';
import { Glow } from '../../components/PinParts';
import { Coin, INK, GOLD, serif, pct, UP, DOWN } from '../../components/dex/kit';
import { getMarket, searchTokens, formatPrice, formatCompact } from '../../services/dexService';

const CHAINS = [['solana', 'Solana'], ['base', 'Base'], ['bsc', 'BNB Chain']];
const TABS = [['trending', 'Trending'], ['gainers', 'Top gainers'], ['losers', 'Top losers']];

export default function DexScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
  const [chain, setChain] = useState('solana');
  const [tab, setTab] = useState('trending');
  const [query, setQuery] = useState('');
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const q = query.trim();
  const remote = !!q && chain === 'solana';

  useEffect(() => {
    let alive = true;
    setError('');
    if (!refreshing) setLoading(true);
    const t = setTimeout(() => {
      (remote ? searchTokens(q) : getMarket(chain, tab))
        .then((r) => { if (alive) setTokens(r.tokens || []); })
        .catch(() => { if (alive) { setTokens([]); setError('Could not load tokens. Pull down to try again.'); } })
        .finally(() => { if (alive) { setLoading(false); setRefreshing(false); } });
    }, remote ? 400 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [remote ? q : '', chain, tab, reload]);

  const shown = q && !remote
    ? tokens.filter((t) => (t.symbol + ' ' + t.name + ' ' + t.mint).toLowerCase().indexOf(q.toLowerCase()) >= 0)
    : tokens;

  const open = useCallback((token) => navigation.navigate('DexToken', { mint: token.mint, token, chain: token.chain || chain }), [navigation, chain]);

  const renderItem = ({ item, index }) => {
    const up = (item.change24h || 0) >= 0;
    const ranked = !q && tab === 'trending';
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
          <Text style={styles.sub} numberOfLines={1}>{(item.mcap ? formatCompact(item.mcap) + ' market cap' : formatCompact(item.liquidity) + ' liquidity')}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.price, serif]}>{formatPrice(item.usdPrice)}</Text>
          {item.change24h == null ? <Text style={[styles.change, { color: colors.textSecondary }]}>-</Text> : (
            <View style={[styles.badge, { backgroundColor: up ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)' }]}>
              <Text style={[styles.change, { color: up ? UP : DOWN }]}>{pct(item.change24h)}</Text>
            </View>
          )}
        </View>
      </Pressable>
    );
  };

  const heading = q ? 'Results' : TABS.find((x) => x[0] === tab)[1];
  const empty = error || (q ? 'No token matches that. Check the spelling or paste its address.' : tab === 'trending' ? 'Nothing to show right now.' : 'No tokens with enough liquidity in this list right now.');

  return (
    <View style={styles.root}>
      <LinearGradient colors={INK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 12 }]}>
        <Glow id="dexHero" size={320} color="#A78BFA" opacity={0.45} style={{ position: 'absolute', top: -130, right: -100 }} />
        <View style={styles.heroTop}>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.back}><Feather name="arrow-left" size={20} color="#fff" /></Pressable>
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
            <Pressable key={k} onPress={() => { setChain(k); setQuery(''); }} style={[styles.chain, chain === k && styles.chainOn]}>
              <Text style={[styles.chainText, chain === k && { color: '#1B1033' }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </LinearGradient>

      {q ? null : (
        <View style={styles.tabs}>
          {TABS.map(([k, label]) => (
            <Pressable key={k} onPress={() => setTab(k)} style={styles.tab}>
              <Text style={[styles.tabText, tab === k && { color: colors.textPrimary }]}>{label}</Text>
              <View style={[styles.underline, tab === k && { backgroundColor: colors.violet }]} />
            </Pressable>
          ))}
        </View>
      )}
      <View style={styles.listHead}>
        <Text style={[styles.heading, serif]}>{heading}</Text>
        <Text style={styles.sub}>{chain === 'solana' ? 'Price and 24h change' : 'Browse only. Trading is coming soon'}</Text>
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
  chain: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(232,217,176,0.4)' },
  chainOn: { backgroundColor: GOLD, borderColor: GOLD },
  chainText: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '800' },
  tabs: { flexDirection: 'row', paddingHorizontal: 20, marginTop: 14, gap: 22 },
  tab: { paddingTop: 6 },
  tabText: { color: colors.textSecondary, fontSize: 14, fontWeight: '800', paddingBottom: 7 },
  underline: { height: 3, borderRadius: 2, backgroundColor: 'transparent' },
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
