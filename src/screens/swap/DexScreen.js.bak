import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, FlatList, Pressable, Image, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { spacing } from '../../config/theme';
import ActivityIndicator from '../../components/UB3Loader';
import { getTrending, searchTokens, formatPrice, formatCompact } from '../../services/dexService';

export default function DexScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [query, setQuery] = useState('');
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const q = query.trim();
    setLoading(true);
    setError('');
    const t = setTimeout(() => {
      (q ? searchTokens(q) : getTrending())
        .then((r) => { if (alive) setTokens(r.tokens || []); })
        .catch(() => { if (alive) { setTokens([]); setError('Could not load tokens. Try again.'); } })
        .finally(() => { if (alive) setLoading(false); });
    }, q ? 400 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [query]);

  const renderItem = ({ item }) => {
    const up = (item.change24h || 0) >= 0;
    return (
      <Pressable style={styles.row} onPress={() => navigation.navigate('DexToken', { mint: item.mint, token: item })}>
        {item.icon ? <Image source={{ uri: item.icon }} style={styles.icon} /> : <View style={styles.icon} />}
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={styles.symbol}>{item.symbol}</Text>
            <Feather name={item.verified ? 'check-circle' : 'alert-triangle'} size={13} color={item.verified ? colors.success : colors.warning} style={{ marginLeft: 6 }} />
          </View>
          <Text style={styles.sub} numberOfLines={1}>{item.name + '  ·  Liq ' + formatCompact(item.liquidity)}</Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.price}>{formatPrice(item.usdPrice)}</Text>
          {item.change24h != null ? <Text style={{ color: up ? colors.success : colors.danger, fontSize: 12, fontWeight: '700' }}>{(up ? '+' : '') + item.change24h.toFixed(2) + '%'}</Text> : null}
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12}><Feather name="arrow-left" size={22} color={colors.textPrimary} /></Pressable>
        <Text style={styles.title}>UB3 DEX</Text>
      </View>
      <View style={styles.search}>
        <Feather name="search" size={18} color={colors.textSecondary} />
        <TextInput
          style={styles.input}
          placeholder="Search name, symbol or address"
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          value={query}
          onChangeText={setQuery}
        />
      </View>
      <Text style={styles.section}>{query.trim() ? 'Results' : 'Trending (24h)'}</Text>
      {loading ? <View style={{ marginTop: 40, alignItems: 'center' }}><ActivityIndicator color={colors.violet} /></View> : (
        <FlatList
          data={tokens}
          keyExtractor={(t) => t.mint}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: spacing(5), paddingBottom: 120 }}
          ListEmptyComponent={<Text style={styles.empty}>{error || 'No tokens found.'}</Text>}
        />
      )}
    </SafeAreaView>
  );
}

const getStyles = (colors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', padding: spacing(5) },
  title: { color: colors.textPrimary, fontSize: 24, fontWeight: '800', marginLeft: spacing(4) },
  search: { flexDirection: 'row', alignItems: 'center', marginHorizontal: spacing(5), paddingHorizontal: spacing(4), height: 50, borderRadius: 999, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  input: { flex: 1, marginLeft: spacing(2), color: colors.textPrimary, fontSize: 14 },
  section: { color: colors.textSecondary, fontSize: 12, fontWeight: '700', marginHorizontal: spacing(6), marginTop: spacing(5), marginBottom: spacing(2), textTransform: 'uppercase' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bgCard, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: spacing(3), marginBottom: spacing(2) },
  icon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.border, marginRight: spacing(3) },
  symbol: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2, marginRight: spacing(2) },
  price: { color: colors.textPrimary, fontSize: 14, fontWeight: '700' },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: spacing(10) },
});
