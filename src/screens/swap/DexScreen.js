import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, FlatList, Pressable, RefreshControl, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import ActivityIndicator from '../../components/UB3Loader';
import { Glow } from '../../components/PinParts';
import { Coin, INK, GOLD, serif, pct, UP, DOWN } from '../../components/dex/kit';
import { getTrending, searchTokens, formatPrice, formatCompact } from '../../services/dexService';

export default function DexScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const q = query.trim();

  useEffect(() => {
    let alive = true;
    setError('');
    if (!refreshing) setLoading(true);
    const t = setTimeout(() => {
      (q ? searchTokens(q) : getTrending())
        .then((r) => { if (alive) setTokens(r.tokens || []); })
        .catch(() => { if (alive) { setTokens([]); setError('Could not load tokens. Pull down to try again.'); } })
        .finally(() => { if (alive) { setLoading(false); setRefreshing(false); } });
    }, q ? 400 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [q, reload]);

  const open = useCallback((token) => navigation.navigate('DexToken', { mint: token.mint, token }), [navigation]);

  const renderItem = ({ item, index }) => {
    const up = (item.change24h || 0) >= 0;
    return (
      <Pressable onPress={() => open(item)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.border }]}>
        {q ? null : <Text style={[styles.rank, serif]}>{index + 1}</Text>}
        <Coin token={item} />
        <View style={styles.names}>
          <View style={styles.symbolRow}>
            <Text style={styles.symbol} numberOfLines={1}>{item.symbol}</Text>
            <Feather name={item.verified ? 'check-circle' : 'alert-triangle'} size={12} color={item.verified ? colors.violet : colors.warning} />
          </View>
          <Text style={styles.sub} numberOfLines={1}>{formatCompact(item.mcap) + ' market cap'}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={[styles.price, serif]}>{formatPrice(item.usdPrice)}</Text>
          <Text style={[styles.change, { color: item.change24h == null ? colors.textSecondary : up ? UP : DOWN }]}>{pct(item.change24h)}</Text>
        </View>
      </Pressable>
    );
  };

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
            placeholder="Search name or paste an address"
            placeholderTextColor="rgba(255,255,255,0.55)"
            autoCapitalize="none"
            autoCorrect={false}
            value={query}
            onChangeText={setQuery}
          />
          {query ? <Pressable onPress={() => setQuery('')} hitSlop={10}><Feather name="x" size={18} color="#fff" /></Pressable> : null}
        </View>
      </LinearGradient>

      <View style={styles.listHead}>
        <Text style={[styles.heading, serif]}>{q ? 'Results' : 'Trending today'}</Text>
        <Text style={styles.sub}>Price and 24h change</Text>
      </View>

      {loading ? <View style={{ marginTop: 48, alignItems: 'center' }}><ActivityIndicator color={colors.violet} /></View> : (
        <FlatList
          data={tokens}
          keyExtractor={(t) => t.mint}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 24 }}
          ItemSeparatorComponent={() => <View style={styles.rule} />}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.violet} colors={[colors.violet]} onRefresh={() => { setRefreshing(true); setReload((n) => n + 1); }} />}
          ListEmptyComponent={<Text style={styles.empty}>{error || 'No token matches that. Check the spelling or paste its address.'}</Text>}
        />
      )}
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { paddingHorizontal: 20, paddingBottom: 22, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(232,217,176,0.4)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontSize: 27 },
  subtitle: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20, height: 52, borderRadius: 26, paddingHorizontal: 18, backgroundColor: 'rgba(255,255,255,0.09)', borderWidth: 1, borderColor: 'rgba(232,217,176,0.28)' },
  input: { flex: 1, color: '#fff', fontSize: 14, padding: 0 },
  listHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
  heading: { color: colors.textPrimary, fontSize: 19 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 13 },
  rank: { width: 26, color: colors.textSecondary, fontSize: 13 },
  names: { flex: 1, marginLeft: 12, marginRight: 8 },
  symbolRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  symbol: { color: colors.textPrimary, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  price: { color: colors.textPrimary, fontSize: 16 },
  change: { fontSize: 12, fontWeight: '800', marginTop: 3 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 20, marginRight: 20 },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 48, paddingHorizontal: 40, lineHeight: 20 },
});
