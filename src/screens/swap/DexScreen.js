import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from '../../services/firebase';
import { CalendarButton } from '../../components/dex/PnlCalendar';
import { View, Text, TextInput, FlatList, ScrollView, Pressable, RefreshControl, Alert, Animated, Easing, BackHandler, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import ActivityIndicator from '../../components/UB3Loader';
import { Glow } from '../../components/PinParts';
import ChainIcon from '../../components/dex/ChainIcon';
import ChainStats, { useChainVolumes } from '../../components/dex/ChainStats';
import { WordmarkSlim, Ticker, HotRow, ChainChip } from '../../components/dex/home';
import { getAlerts } from '../../services/trackerService';
import CommunitiesHome from '../../components/dex/CommunitiesHome';
import MyTokens from '../../components/dex/MyTokens';
import ImportWallet from '../../components/dex/ImportWallet';
import { useImportedWallet, setActive, removeWallet } from '../../services/importedWallet';
import { Coin, INK, GOLD, num, pct, UP, DOWN } from '../../components/dex/kit';
import { FlashPrice, RowIn, LiveAge, Momentum, Drift } from '../../components/dex/live';
import WalletIcon3D from '../../components/dex/WalletIcon3D';
import { getMarket, getPortfolio, getWatchlist, searchTokens, getEvmToken, formatPrice, formatCompact } from '../../services/dexService';

const serif = { fontWeight: '800', letterSpacing: -0.3 };

// Last portfolio per wallet, so the Wallet opens at once and refreshes behind the scenes.
const PMEM = {};

// UB3 Exchange wordmark: letters rise in once, a live dot keeps pulsing.
function Wordmark({ styles }) {
  const a = useRef(new Animated.Value(0)).current;
  const b = useRef(new Animated.Value(0)).current;
  const live = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.stagger(140, [
      Animated.timing(a, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
      Animated.timing(b, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }),
    ]).start();
    const l = Animated.loop(Animated.timing(live, { toValue: 1, duration: 1500, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, []);
  const rise = (v) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }] });
  return (
    <View>
      <View style={styles.wordmark}>
        <Animated.Text style={[styles.wmUb, rise(a)]}>UB3</Animated.Text>
        <Animated.Text style={[styles.wmEx, rise(b)]}>Exchange</Animated.Text>
      </View>
      <Animated.View style={[styles.livePill, { opacity: b }]}>
        <View style={styles.liveDotWrap}>
          <Animated.View style={[styles.liveRing, { opacity: live.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: live.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }] }]} />
          <View style={styles.liveDot} />
        </View>
        <Text style={styles.liveText}>Markets live</Text>
      </Animated.View>
    </View>
  );
}

const CHAINS = [['solana', 'Solana'], ['base', 'Base'], ['bsc', 'BNB Chain'], ['robinhood', 'Robinhood']];
const TABS = [['trending', 'Trending', 'zap', '#7DD3FC'], ['gainers', 'Gainers', 'trending-up', '#10B981'], ['losers', 'Losers', 'trending-down', '#F43F5E'], ['watch', 'Watchlist', 'star', '#FBBF24']];
const MODES = [['market', 'Market', 'Buy and sell', 'bar-chart-2'], ['mine', 'Wallet', 'Your holdings', 'wallet'], ['community', 'Communities', 'Follow traders', 'users']];

// last lists seen, so a chain opens instantly while a fresh copy loads
const MEM = {};
const SUBTITLE = { solana: 'Trade Solana tokens from your wallet', base: 'Trade Base tokens from your wallet', bsc: 'Trade BNB Chain tokens from your wallet', robinhood: 'Trade Robinhood Chain memecoins from your wallet' };

export default function DexScreen({ navigation }) {
  const wallet = useImportedWallet();
  const [importing, setImporting] = useState(false);
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
  const [chain, setChain] = useState('solana');
  const vols = useChainVolumes();
  const topChain = (() => { const s = CHAINS.map(([k]) => [k, vols[k] || 0]).sort((a, b) => b[1] - a[1]); return s[0] && s[0][1] > 0 ? s[0][0] : ''; })();
  const [tab, setTab] = useState('trending');
  const [mode, setMode] = useState('market');
  const [query, setQuery] = useState('');
  const [tokens, setTokens] = useState([]);
  const [loading, setLoading] = useState(true);
  const pKey = wallet.active && wallet.address ? wallet.address : 'ub3';
  // The Wallet has its own data, so opening it never shows market tokens for a moment.
  const [pf, setPf] = useState(() => PMEM.ub3 || null);
  const [pfError, setPfError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const tabRef = useRef('trending');
  tabRef.current = tab;
  useEffect(() => navigation.addListener('focus', () => { if (tabRef.current === 'watch') setReload((n) => n + 1); }), [navigation]);
  const [total, setTotal] = useState(null);
  const [address, setAddress] = useState('');
  const [evmAddress, setEvmAddress] = useState('');
  const [unread, setUnread] = useState(0);
  const q = query.trim();
  // Page changes: the screen slides in from the side you are heading to; the phone's back button steps back to Market.
  const ORDER = { market: 0, mine: 1, community: 2 };
  const dirRef = useRef(0);
  const lastMode = useRef(mode);
  const page = useRef(new Animated.Value(1)).current;
  const slide = useRef(new Animated.Value(0)).current;
  const pillL = useRef(new Animated.Value(5)).current;
  const pillR = useRef(new Animated.Value(5)).current;
  const pillAt = useRef(0);
  const [modeW, setModeW] = useState(0);
  const go = (k) => { if (k === mode) return; dirRef.current = Math.sign(ORDER[k] - ORDER[mode]); setMode(k); };
  const tileW = modeW ? (modeW - 2 - 10 - 8) / 3 : 0;
  const resetPill = () => { pillAt.current = 0; pillL.setValue(5); pillR.setValue(5 + tileW); };
  useEffect(() => { resetPill(); }, [tileW]);
  // The highlight stretches toward the tapped tile, then catches up, like a drop of liquid.
  const pick = (k, i) => {
    setQuery('');
    if (k === mode) return;
    const L = 5 + i * (tileW + 4);
    const R = L + tileW;
    const right = i >= pillAt.current;
    const lead = { duration: 170, easing: Easing.out(Easing.cubic), useNativeDriver: false };
    const tail = { duration: 250, easing: Easing.out(Easing.cubic), useNativeDriver: false };
    Animated.parallel([
      Animated.timing(pillR, Object.assign({ toValue: R }, right ? lead : tail)),
      Animated.timing(pillL, Object.assign({ toValue: L }, right ? tail : lead)),
    ]).start();
    pillAt.current = i;
    if (k === 'mine') setChain('solana');
    setTimeout(() => go(k), 90);
  };
  useEffect(() => { lastMode.current = mode; resetPill(); }, [mode]);
  useFocusEffect(useCallback(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (query) { setQuery(''); return true; }
      if (mode !== 'market') { go('market'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [mode, query]));

  const mineMode = mode === 'mine';
  const commMode = mode === 'community';
  useEffect(() => {
    const load = () => getAlerts().then((r) => setUnread(r.unread || 0)).catch(() => {});
    load();
    const off = navigation.addListener('focus', load);
    return off;
  }, [navigation]);
  const evmPaste = !!q && !mineMode && /^0x[0-9a-fA-F]{40}$/.test(String(q).trim());
  const solPaste = !!q && chain !== 'solana' && !mineMode && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q);
  const remote = (!!q && (chain === 'solana' || solPaste) && !mineMode) || evmPaste;
  useEffect(() => { if (solPaste) setChain('solana'); }, [solPaste]);

  // Wallet data: show what we already have at once, refresh quietly.
  useEffect(() => {
    if (!mineMode) return undefined;
    let alive = true;
    setPfError('');
    setPf(PMEM[pKey] || null);
    const pfStore = 'pf:' + (auth.currentUser ? auth.currentUser.uid : '') + ':' + pKey;
    // show the wallet saved on this phone straight away, then refresh it
    if (!PMEM[pKey]) AsyncStorage.getItem(pfStore).then((s) => { if (s && alive) { const old = JSON.parse(s); setPf((cur) => cur || old); } }).catch(() => {});
    let again; let tries = 0;
    const load = () => getPortfolio()
      .then((r) => {
        if (!alive) return;
        const more = !!(r && r.partial) && tries++ < 4; // Base and BNB still loading on the server
        setPf((cur) => {
          let next = r;
          if (r && r.partial) {
            const old = ((cur && cur.tokens) || []).filter((t) => t.chain !== 'solana');
            if (!old.length && !r.tokens.length && more) return cur;
            if (old.length && !r.tokens.some((t) => t.chain !== 'solana')) next = Object.assign({}, r, { tokens: r.tokens.concat(old), totalUsd: (r.totalUsd || 0) + old.reduce((s, t) => s + (t.valueUsd || 0), 0), evmAddress: r.evmAddress || cur.evmAddress });
          }
          if (next && next.tokens) { PMEM[pKey] = next; AsyncStorage.setItem(pfStore, JSON.stringify(next)).catch(() => {}); }
          return next;
        });
        if (more) again = setTimeout(load, 4000);
      })
      .catch((e) => { if (alive && !PMEM[pKey]) setPfError('Could not load tokens. Pull down to try again.' + (e && (e.code || e.message) ? '\n(' + String(e.code || e.message).slice(0, 80) + ')' : '')); })
      .finally(() => { if (alive) setRefreshing(false); });
    load();
    return () => { alive = false; clearTimeout(again); };
  }, [mineMode, pKey, reload]);

  useEffect(() => {
    const t = setTimeout(() => {
      const k = wallet.active && wallet.address ? wallet.address : 'ub3';
      if (!PMEM[k]) getPortfolio().then((r) => { if (r && r.tokens) PMEM[k] = r; }).catch(() => {});
    }, 250);
    return () => clearTimeout(t);
  }, [wallet.active, wallet.address]);

  // warm the other chains in the background so switching is instant
  useEffect(() => {
    const t = setTimeout(() => {
      ['solana', 'base', 'bsc', 'robinhood'].forEach((c) => { if (!MEM[c + ':trending']) getMarket(c, 'trending').then((r) => { if ((r.tokens || []).length) MEM[c + ':trending'] = r.tokens; }).catch(() => {}); });
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (commMode || mineMode) { setLoading(false); return undefined; }
    let alive = true;
    setError('');
    const memKey = chain + ':' + tab;
    const useMem = !remote && tab !== 'watch' && !!MEM[memKey];
    if (useMem) { setTokens(MEM[memKey]); setLoading(false); }
    else if (!refreshing) setLoading(true);
    const t = setTimeout(() => {
      (evmPaste ? getEvmToken('detect', String(q).trim()).then((r) => { if (r && r.chain && r.chain !== chain && alive) setChain(r.chain); return { tokens: r && r.token ? [Object.assign({ chain: (r && r.chain) || chain }, r.token)] : [] }; }) : remote ? searchTokens(q) : tab === 'watch' ? getWatchlist() : getMarket(chain, tab))
        .then((r) => { if (alive) { setTokens(r.tokens || []); if (!remote && !mineMode && tab !== 'watch' && (r.tokens || []).length) MEM[memKey] = r.tokens; setTotal(r.totalUsd == null ? null : r.totalUsd); if (r.address) setAddress(r.address); if (r.evmAddress) setEvmAddress(r.evmAddress); } })
        .catch((e) => { if (alive && useMem) return; if (alive) { setTokens([]); setError('Could not load tokens. Pull down to try again.' + (e && (e.code || e.message) ? '\n(' + String(e.code || e.message).slice(0, 80) + ')' : '')); } })
        .finally(() => { if (alive) { setLoading(false); setRefreshing(false); } });
    }, remote ? 400 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [remote ? q : '', chain, tab, mode, reload, wallet.active, wallet.address]);

  // Prices refresh quietly every 20s while the market list is on screen, so changes flash live.
  const [updated, setUpdated] = useState(Date.now());
  useEffect(() => {
    if (mode !== 'market' || remote || tab === 'watch' || loading) return undefined;
    setUpdated(Date.now());
    const id = setInterval(() => {
      if (navigation.isFocused && !navigation.isFocused()) return;
      getMarket(chain, tab).then((r) => {
        if (r && (r.tokens || []).length) { MEM[chain + ':' + tab] = r.tokens; setTokens(r.tokens); setUpdated(Date.now()); }
      }).catch(() => {});
    }, 20000);
    return () => clearInterval(id);
  }, [mode, chain, tab, remote, loading]);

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
      <RowIn index={index}><Pressable onPress={() => open(item)} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.border, transform: [{ scale: 0.985 }] }]}>
        {ranked ? <Text style={[styles.rank, serif, index < 3 && { color: ['#FBBF24', '#CBD5E1', '#F59E0B'][index] }]}>{index + 1}</Text> : null}
        <Coin token={item} />
        <View style={styles.names}>
          <View style={styles.symbolRow}>
            <Text style={styles.symbol} numberOfLines={1}>{item.symbol}</Text>
            {item.verified === true ? <Feather name="check-circle" size={12} color={colors.violet} /> : null}
            {item.verified === false ? <Feather name="alert-triangle" size={12} color={colors.warning} /> : null}
            {!mine && Math.abs(item.change24h || 0) >= 25 ? <Feather name="zap" size={12} color={up ? UP : DOWN} /> : null}
          </View>
          <Text style={styles.sub} numberOfLines={1}>
            {mine ? num(item.holding) + ' ' + item.symbol : (item.mcap ? formatCompact(item.mcap) + ' market cap' : formatCompact(item.liquidity) + ' liquidity')}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <FlashPrice value={mine ? item.valueUsd : item.usdPrice} style={[styles.price, serif]}>{mine ? usd(item.valueUsd) : formatPrice(item.usdPrice)}</FlashPrice>
          {shownPct == null ? <Text style={[styles.change, { color: colors.textSecondary }]}>{mine ? 'No buy record' : '-'}</Text> : (
            <Text style={[styles.change, { color: up ? UP : DOWN, marginTop: 4 }]}>{(up ? '\u25B2 ' : '\u25BC ') + pct(Math.abs(shownPct)).replace(/^[+-]/, '')}</Text>
          )}
          <Momentum pct={shownPct} />
        </View>
      </Pressable></RowIn>
    );
  };

  const movers = (!q && !mineMode && !commMode ? tokens : []).filter((t) => t.change24h != null).slice(0, 14);
  const hot = tab === 'trending' && movers.length >= 3 ? movers.slice().sort((a, b) => Math.abs(b.change24h) - Math.abs(a.change24h)).slice(0, 8) : [];
  const heading = q ? 'Results' : mineMode ? 'Wallet' : TABS.find((x) => x[0] === tab)[1];
  const empty = error || (q ? 'No token matches that. Check the spelling or paste its address.' : mineMode ? 'You have not bought any tokens yet. Switch to Market and make your first trade.' : tab === 'watch' ? 'Your watchlist is empty. Open any token and tap the star to keep it here.' : tab === 'trending' ? 'Nothing to show right now.' : 'No tokens with enough liquidity in this list right now.');

  const top = (
    <>
      <Ticker items={movers} />
      <View style={styles.modeWrap} onLayout={(e) => setModeW(e.nativeEvent.layout.width)}>
        {modeW ? <Animated.View pointerEvents="none" style={[styles.pill, { left: pillL, width: Animated.subtract(pillR, pillL) }]} /> : null}
        {MODES.map(([k, label, caption, icon], i) => {
          const on = mode === k;
          return (
            <Pressable key={k} onPress={() => pick(k, i)} style={({ pressed }) => [styles.tile, pressed && { transform: [{ scale: 0.96 }] }]}>
              {icon === 'wallet' ? <WalletIcon3D size={28} style={{ marginTop: -4, marginBottom: -3 }} /> : <Feather name={icon} size={19} color={on ? colors.violet : colors.textSecondary} />}
              <Text style={[styles.tileLabel, serif, on && { color: colors.textPrimary }]} numberOfLines={1}>{label}</Text>

            </Pressable>
          );
        })}
      </View>

      <Pressable onPress={() => navigation.navigate('Tracker')} style={styles.trackCard}>
        <View style={styles.trackIcon}>
          <Feather name="crosshair" size={20} color={colors.violet} />
          {unread ? <View style={styles.trackBadge}><Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text></View> : null}
        </View>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[styles.trackTitle, serif]}>Wallet tracker</Text>
          <Text style={styles.trackSub} numberOfLines={2}>{unread ? unread + ' new alert' + (unread > 1 ? 's' : '') + '. Tap to see what your tracked wallets did.' : 'Get an alert when any wallet buys or sells'}</Text>
        </View>
        <Feather name="chevron-right" size={20} color={colors.textSecondary} />
      </Pressable>

      {hot.length ? <HotRow items={hot} onOpen={open} colors={colors} /> : null}

      {q || mineMode || commMode ? null : (
        <View style={styles.tabs}>
          {TABS.map(([k, label, icon, tone]) => {
            const on = tab === k;
            return (
              <Pressable key={k} onPress={() => setTab(k)} style={[styles.subTab, on && { backgroundColor: tone + '1F', borderColor: tone + '66' }]}>
                <Feather name={icon} size={14} color={on ? tone : colors.textSecondary} />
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
      <Animated.View style={{ flex: 1 }}>
      {mode === 'market' ? (
      <LinearGradient colors={INK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 12 }]}>
        <Drift style={{ position: 'absolute', top: -130, right: -100 }}><Glow id="dexHero" size={320} color="#A78BFA" opacity={0.45} /></Drift>
        <Drift from={1} range={14} duration={8200} style={{ position: 'absolute', bottom: -150, left: -120 }}><Glow id="dexHero2" size={300} color="#38BDF8" opacity={0.22} /></Drift>
        <View style={styles.heroTop}>
          {navigation.getState && navigation.getState().index > 0 ? (
            <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.back}><Feather name="arrow-left" size={20} color="#fff" /></Pressable>
          ) : null}
          <View style={{ flex: 1 }}>
            <WordmarkSlim />
            <Text style={styles.subtitle} numberOfLines={1}>{SUBTITLE[chain]}</Text>
          </View>
          <ChainStats chain={chain} />
        </View>
        <View style={styles.search}>
          <Feather name="search" size={18} color={GOLD} />
          <TextInput
            style={styles.input}
            placeholder={chain === 'solana' ? 'Search name or paste an address' : 'Search name or paste a contract address'}
            placeholderTextColor="rgba(255,255,255,0.55)"
            autoCapitalize="none"
            autoCorrect={false}
            value={query}
            onChangeText={setQuery}
          />
          {query ? <Pressable onPress={() => setQuery('')} hitSlop={10}><Feather name="x" size={18} color="#fff" /></Pressable> : null}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, marginTop: 10 }} contentContainerStyle={styles.chains}>
          {CHAINS.map(([k, label]) => (
            <ChainChip key={k} chain={k} label={label} on={chain === k} volume={vols[k]} top={k === topChain} onPress={() => { setChain(k); setQuery(''); go('market'); }} />
          ))}
        </ScrollView>
      </LinearGradient>
      ) : (
      <LinearGradient colors={INK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 12 }]}>
        <Glow id="dexHeroSlim" size={260} color="#A78BFA" opacity={0.4} style={{ position: 'absolute', top: -120, right: -90 }} />
        <View style={styles.heroTop}>
          <Pressable onPress={() => { go('market'); setQuery(''); }} hitSlop={12} style={styles.back}><Feather name="arrow-left" size={20} color="#fff" /></Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.slimTitle, serif]}>{mineMode ? 'Wallet' : 'Communities'}</Text>
            <Text style={styles.subtitle}>{mineMode ? 'Tokens you hold in your wallets' : 'Follow traders and copy their ideas'}</Text>
          </View>
          {mineMode && !wallet.active ? <CalendarButton stamp={reload} /> : null}
        </View>
                      </LinearGradient>
      )}

      {commMode ? (
        <CommunitiesHome navigation={navigation} />
      ) : mineMode ? (
        !pf && !pfError ? <ScrollView showsVerticalScrollIndicator={false}><View style={{ marginTop: 48, alignItems: 'center' }}><ActivityIndicator color={colors.violet} /></View></ScrollView> : (
          <MyTokens
            tokens={(pf && pf.tokens) || []}
            total={pf && pf.totalUsd != null ? pf.totalUsd : null}
            address={(pf && pf.address) || address}
            evmAddress={(pf && pf.evmAddress) || evmAddress}
            error={pfError}
            refreshing={refreshing}
            onRefresh={() => { setRefreshing(true); setReload((n) => n + 1); }}
            onOpen={open}
            onMarket={() => go('market')}
            wallet={wallet}
            onImport={() => setImporting(true)}
            onUseUb3={() => setActive(false)}
            onUseOwn={() => setActive(true)}
            onRemove={() => Alert.alert('Remove your wallet?', 'It is deleted from this phone only. Your funds stay in the wallet. Keep your phrase or key safe so you can use it again.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => removeWallet() }])}
          />
        )
      ) : (
        <>
      {loading ? <ScrollView showsVerticalScrollIndicator={false}>{top}
      <View style={styles.listHead}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text style={[styles.heading, serif]}>{heading}</Text>{!q && !mineMode && tab !== 'watch' ? <LiveAge since={updated} /> : null}</View>
        <Text style={styles.sub}>{mineMode ? 'Value in your wallet' : chain === 'solana' ? 'Price and 24h change' : chain === 'base' ? 'Trade with USDC or ETH' : chain === 'robinhood' ? 'Trade with USDG or ETH' : 'Trade with USDT, USDC or BNB'}</Text>
      </View>

<View style={{ marginTop: 48, alignItems: 'center' }}><ActivityIndicator color={colors.violet} /></View></ScrollView> : (
        <FlatList
          ListHeaderComponent={<>{top}
      <View style={styles.listHead}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Text style={[styles.heading, serif]}>{heading}</Text>{!q && !mineMode && tab !== 'watch' ? <LiveAge since={updated} /> : null}</View>
        <Text style={styles.sub}>{mineMode ? 'Value in your wallet' : chain === 'solana' ? 'Price and 24h change' : chain === 'base' ? 'Trade with USDC or ETH' : chain === 'robinhood' ? 'Trade with USDG or ETH' : 'Trade with USDT, USDC or BNB'}</Text>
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
      </Animated.View>
      <ImportWallet visible={importing} onClose={() => setImporting(false)} onDone={() => setImporting(false)} />
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { paddingHorizontal: 20, paddingBottom: 18, overflow: 'hidden', borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
  wordmark: { flexDirection: 'row', alignItems: 'flex-end' },
  livePill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 8, marginTop: 8, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.1)' },
  liveDotWrap: { width: 14, height: 14, alignItems: 'center', justifyContent: 'center' },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#34D399' },
  liveRing: { position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: '#34D399' },
  liveText: { color: 'rgba(255,255,255,0.85)', fontSize: 11.5, fontWeight: '700' },
  wmUb: { color: '#fff', fontSize: 40, fontWeight: '900', letterSpacing: -1.5 },
  wmEx: { color: '#7DD3FC', fontSize: 40, fontWeight: '300', letterSpacing: -1, marginLeft: 8 },
  trackBadge: { position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, backgroundColor: '#F43F5E', alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '900' },
  trackCard: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginTop: 10, padding: 10, borderRadius: 18, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  trackIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: 'rgba(124,58,237,0.12)', alignItems: 'center', justifyContent: 'center' },
  trackTitle: { color: colors.textPrimary, fontSize: 14 },
  trackSub: { color: colors.textSecondary, fontSize: 12, marginTop: 2, lineHeight: 17 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  back: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontSize: 32, letterSpacing: 0.3 },
  slimTitle: { color: '#fff', fontSize: 28, letterSpacing: 0.3 },
  subtitle: { color: 'rgba(255,255,255,0.72)', fontSize: 12, marginTop: 3, letterSpacing: 0.3 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14, height: 46, paddingHorizontal: 16, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.1)' },
  input: { flex: 1, color: '#fff', fontSize: 14, padding: 0 },
  chains: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, paddingVertical: 4 },
  chain: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'transparent' },
  chainOn: { backgroundColor: 'rgba(125,211,252,0.2)', borderColor: 'rgba(125,211,252,0.9)', shadowColor: '#7DD3FC', shadowOpacity: 0.6, shadowRadius: 8, shadowOffset: { width: 0, height: 0 }, elevation: 4 },
  chainText: { color: 'rgba(255,255,255,0.6)', fontSize: 13.5, fontWeight: '700' },
  modeWrap: { flexDirection: 'row', marginHorizontal: 20, marginTop: 14, padding: 5, gap: 4, borderRadius: 24, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  tile: { flex: 1, alignItems: 'center', paddingVertical: 9, paddingHorizontal: 4, borderRadius: 19 },
  pill: { position: 'absolute', top: 5, bottom: 5, borderRadius: 19, backgroundColor: 'rgba(124,58,237,0.14)' },
  tileIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(139,92,246,0.14)' },
  tileIconOn: { backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  tileLabel: { color: colors.textSecondary, fontSize: 13, marginTop: 3 },
  tileCaption: { color: colors.textSecondary, fontSize: 10.5, marginTop: 3, opacity: 0.85 },
  tabs: { flexDirection: 'row', paddingHorizontal: 20, marginTop: 14, gap: 8 },
  subTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 40, borderRadius: 999, backgroundColor: 'transparent', borderWidth: 1, borderColor: 'transparent' },
  subTabText: { color: colors.textSecondary, fontSize: 12, fontWeight: '800' },
  total: { marginHorizontal: 20, marginTop: 14, padding: 16, borderRadius: 22, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.violet },
  totalValue: { color: colors.textPrimary, fontSize: 30, marginTop: 4 },
  listHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 8 },
  heading: { color: colors.textPrimary, fontSize: 24 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 15 },
  rank: { width: 28, color: colors.violet, fontSize: 15, fontWeight: '800' },
  names: { flex: 1, marginLeft: 12, marginRight: 8 },
  symbolRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  symbol: { color: colors.textPrimary, fontSize: 16, fontWeight: '800', flexShrink: 1 },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  price: { color: colors.textPrimary, fontSize: 17 },
  badge: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, marginTop: 4 },
  change: { fontSize: 12, fontWeight: '800' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: 20, marginRight: 20, opacity: 0.8 },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 48, paddingHorizontal: 40, lineHeight: 20 },
});
