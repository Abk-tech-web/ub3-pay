import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Linking, View, Text, Pressable, ScrollView, TextInput, Switch, Modal, RefreshControl, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from '../../context/ThemeContext';
import ActivityIndicator from '../../components/UB3Loader';
import { Glow } from '../../components/PinParts';
import { Coin, INK, GOLD, UP, DOWN } from '../../components/dex/kit';
import { RowIn, Drift, PulseDot } from '../../components/dex/live';
import { getFollows, getAlerts, followAddress, unfollowWallet, followSettings, setShare, markRead, checkConnection, getConnection, trackerError } from '../../services/trackerService';
import { ago } from '../../services/communityService';

const serif = { fontWeight: '800', letterSpacing: -0.3 };

const KIND = {
  buy: { icon: 'arrow-down-left', color: UP, label: 'Buy' },
  sell: { icon: 'arrow-up-right', color: DOWN, label: 'Sell' },
  swap: { icon: 'repeat', color: '#A78BFA', label: 'Swap' },
  send: { icon: 'send', color: '#F59E0B', label: 'Send' },
  receive: { icon: 'download', color: '#38BDF8', label: 'Receive' },
};
const EXPLORER = {
  solana: { name: 'Solscan', tx: (h) => 'https://solscan.io/tx/' + h, acct: (a) => 'https://solscan.io/account/' + a },
  base: { name: 'Basescan', tx: (h) => 'https://basescan.org/tx/' + h, acct: (a) => 'https://basescan.org/address/' + a },
  bsc: { name: 'BscScan', tx: (h) => 'https://bscscan.com/tx/' + h, acct: (a) => 'https://bscscan.com/address/' + a },
};
const SOURCE = { leader: 'Leader', member: 'Member', custom: 'Pasted address' };
const TYPES = [['buy', 'Buys'], ['sell', 'Sells'], ['swap', 'Swaps'], ['send', 'Sends'], ['receive', 'Receives']];

export default function TrackerScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('alerts');
  const [detail, setDetail] = useState(null);
  const iconOf = (a) => a.icon || (a.symbol === 'SOL' ? 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/solana/info/logo.png' : null);
  const [alerts, setAlerts] = useState(null);
  const [follows, setFollows] = useState(null);
  const [limit, setLimit] = useState(10);
  const [share, setShareState] = useState(false);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [address, setAddress] = useState('');
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(null);
  const marked = useRef(false);
  const [conn, setConn] = useState(null);
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    try {
      const [a, f] = await Promise.all([getAlerts(), getFollows()]);
      setAlerts(a.alerts || []);
      setFollows(f.follows || []);
      setLimit(f.limit || 10);
      setShareState(!!f.share);
      setError('');
      getConnection().then(setConn).catch(() => {});
    } catch (e) { setError(trackerError(e)); setAlerts((x) => x || []); setFollows((x) => x || []); }
    finally { setRefreshing(false); }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => { if (!(typeof document !== 'undefined' && document.hidden)) load(); }, 45000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    if (tab === 'alerts' && alerts && alerts.some((a) => !a.read) && !marked.current) {
      marked.current = true;
      markRead().catch(() => {}).finally(() => { setTimeout(() => { marked.current = false; }, 4000); });
    }
  }, [tab, alerts]);

  const add = async () => {
    setBusy(true); setError('');
    try { await followAddress(address.trim(), label.trim()); setAddress(''); setLabel(''); await load(); setTab('wallets'); }
    catch (e) { setError(trackerError(e)); }
    finally { setBusy(false); }
  };
  const toggleShare = async (v) => {
    setShareState(v);
    try { await setShare(v); } catch (e) { setShareState(!v); setError(trackerError(e)); }
  };
  const patch = async (f, body) => {
    try { await followSettings(Object.assign({ address: f.address }, body)); await load(); setEdit((cur) => (cur ? Object.assign({}, cur, body, body.types ? { types: Object.assign({}, cur.types, body.types) } : {}) : cur)); }
    catch (e) { setError(trackerError(e)); }
  };
  const check = async () => {
    setChecking(true);
    try { setConn(await checkConnection()); } catch (e) { setConn({ live: false, error: trackerError(e) }); }
    finally { setChecking(false); }
  };
  const remove = async (f) => {
    try { await unfollowWallet(f.address); setEdit(null); await load(); } catch (e) { setError(trackerError(e)); }
  };

  const loading = alerts == null || follows == null;
  const unread = (alerts || []).filter((a) => !a.read).length;

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.violet} colors={[colors.violet]} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        <LinearGradient colors={INK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          <Drift style={{ position: 'absolute', top: -120, right: -90 }}><Glow id="trkGlow" size={300} color="#A78BFA" opacity={0.4} /></Drift>
          <Drift from={1} range={14} duration={8000} style={{ position: 'absolute', bottom: -150, left: -110 }}><Glow id="trkGlow2" size={260} color="#38BDF8" opacity={0.22} /></Drift>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.back}><Feather name="arrow-left" size={20} color="#fff" /></Pressable>
          <Text style={[styles.title, serif]}>Wallet tracker</Text>
          <Text style={styles.heroSub}>Follow any Solana, Base or BNB Chain wallet and get an alert the moment it buys, sells, swaps, sends or receives.</Text>
        </LinearGradient>

        <View style={styles.seg}>
          {[['alerts', 'Alerts', 'bell'], ['wallets', 'Wallets', 'eye']].map(([k, l, icon]) => (
            <Pressable key={k} onPress={() => setTab(k)} style={[styles.segItem, tab === k && styles.segOn]}>
              <Feather name={icon} size={15} color={tab === k ? '#fff' : colors.textSecondary} />
              <Text style={[styles.segText, tab === k && { color: '#fff' }]}>{l}{k === 'alerts' && unread ? '  ' + unread : ''}</Text>
            </Pressable>
          ))}
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {loading ? <View style={{ marginTop: 40, alignItems: 'center' }}><ActivityIndicator color={colors.violet} /></View> : null}

        {!loading && tab === 'alerts' ? (
          !alerts.length ? (
            <View style={styles.emptyWrap}>
              <View style={styles.emptyIcon}><Feather name="bell" size={30} color={colors.violet} /></View>
              <Text style={[styles.emptyTitle, serif]}>No alerts yet</Text>
              <Text style={styles.empty}>{follows.length ? 'When a wallet you follow makes a move, it shows up here and on your phone.' : 'Follow a wallet first. Paste an address, or open a community and tap Track on a member.'}</Text>
              {!follows.length ? <Pressable onPress={() => setTab('wallets')} style={styles.cta}><Text style={styles.ctaText}>Follow a wallet</Text></Pressable> : null}
            </View>
          ) : alerts.map((a, i) => {
            const k = KIND[a.type] || KIND.swap;
            return (
              <RowIn key={a.sig + i} index={i}><Pressable onPress={() => setDetail(a)} style={[styles.alert, !a.read && { backgroundColor: 'rgba(124,58,237,0.09)', borderRadius: 16, paddingHorizontal: 8 }]}>
                <View style={{ width: 46 }}>
                  {iconOf(a) ? <Coin token={{ symbol: a.symbol, icon: iconOf(a) }} size={44} /> : (
                    <View style={[styles.glyph, { backgroundColor: k.color + '26' }]}><Feather name={k.icon} size={20} color={k.color} /></View>
                  )}
                  <View style={[styles.kind, { backgroundColor: k.color }]}><Feather name={k.icon} size={11} color="#fff" /></View>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.alertText}>{a.text}</Text>
                  <Text style={styles.sub}>{k.label} · {ago(a.at)}</Text>
                </View>
                {!a.read ? <PulseDot color={colors.violet} size={8} /> : null}
                <Feather name="chevron-right" size={18} color={colors.textSecondary} style={{ marginLeft: 6 }} />
              </Pressable></RowIn>
            );
          })
        ) : null}

        {!loading && tab === 'wallets' ? (
          <>
            <View style={styles.card}>
              <Text style={[styles.heading, serif]}>Follow a wallet</Text>
              <Text style={styles.label}>Wallet address</Text>
              <TextInput value={address} onChangeText={setAddress} autoCapitalize="none" autoCorrect={false} placeholder="Paste a Solana, Base or BNB address" placeholderTextColor={colors.textSecondary} style={styles.input} />
              <Text style={styles.label}>Name (optional)</Text>
              <TextInput value={label} onChangeText={setLabel} maxLength={24} placeholder="Whale 1" placeholderTextColor={colors.textSecondary} style={styles.input} />
              <Pressable onPress={add} disabled={busy || address.trim().length < 32} style={[styles.cta, { alignSelf: 'stretch', marginTop: 16 }, (busy || address.trim().length < 32) && { opacity: 0.45 }]}>
                <Feather name="eye" size={16} color="#fff" /><Text style={styles.ctaText}>{busy ? 'Adding' : 'Start tracking'}</Text>
              </Pressable>
              <Text style={styles.sub}>{follows.length} of {limit} wallets</Text>
            </View>

            {follows.map((f) => (
              <Pressable key={f.address} onPress={() => setEdit(f)} style={styles.wallet}>
                <View style={styles.walletIcon}><Feather name="eye" size={18} color={colors.violet} /></View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.walletName} numberOfLines={1}>{f.label}</Text>
                  <Text style={styles.sub}>{f.address.slice(0, 5)}...{f.address.slice(-5)} · {f.chain === 'evm' ? 'Base and BNB · ' : ''}{SOURCE[f.source] || 'Wallet'}</Text>
                </View>
                {f.muted ? <Feather name="bell-off" size={16} color={colors.textSecondary} /> : <Feather name="chevron-right" size={18} color={colors.textSecondary} />}
              </Pressable>
            ))}
            {!follows.length ? <Text style={styles.empty}>You are not following any wallet yet.</Text> : null}

            <View style={styles.card}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {conn && conn.live ? <PulseDot color="#34D399" size={10} /> : <View style={[styles.statusDot, { backgroundColor: conn ? '#F43F5E' : colors.textSecondary }]} />}
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.walletName}>{conn ? (conn.live ? 'Live. Alerts are on' : 'Not connected') : 'Connection'}</Text>
                  <Text style={styles.sub}>{conn ? (conn.live ? conn.watching + (conn.watching === 1 ? ' wallet is' : ' wallets are') + ' being watched.' : (conn.error || 'Could not connect.')) : 'Tap Check to make sure alerts can reach you.'}</Text>
                  {conn && conn.evm && conn.evm.watching ? <Text style={[styles.sub, conn.evm.error ? { color: DOWN } : null]}>{conn.evm.error ? 'Base and BNB: ' + conn.evm.error : 'Base and BNB: ' + conn.evm.watching + (conn.evm.watching === 1 ? ' wallet' : ' wallets') + ' watched' + (conn.evm.lastHookAt ? ', last data ' + ago(conn.evm.lastHookAt) : ', no data yet')}</Text> : null}
                  {conn ? <Text style={styles.sub}>{conn.lastHookAt ? 'Last data received ' + ago(conn.lastHookAt) + ' (' + conn.hookCount + ' total)' : 'No data received from the network yet.'}</Text> : null}
                  {conn && conn.rejected ? <Text style={[styles.sub, { color: DOWN }]}>{conn.rejected} deliveries were rejected. Tap Check, then ask support.</Text> : null}
                  {conn && conn.lastSkip ? <Text style={styles.sub}>Last ignored {ago(conn.lastSkip.at)}: {conn.lastSkip.why}</Text> : null}
                </View>
                <Pressable onPress={check} disabled={checking} style={[styles.checkBtn, checking && { opacity: 0.5 }]}><Text style={styles.checkText}>{checking ? 'Checking' : 'Check'}</Text></Pressable>
              </View>
            </View>

            <View style={styles.card}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <Text style={styles.walletName}>Let others track my wallet</Text>
                  <Text style={styles.sub}>Off by default. When on, people in your communities can follow your buys, sells and transfers. You can turn it off any time.</Text>
                </View>
                <Switch value={share} onValueChange={toggleShare} trackColor={{ true: colors.violet }} />
              </View>
            </View>
          </>
        ) : null}
      </ScrollView>

      <Modal visible={!!detail} transparent animationType="slide" onRequestClose={() => setDetail(null)}>
        <Pressable style={styles.backdrop} onPress={() => setDetail(null)} />
        {detail ? (() => {
          const d = detail; const k = KIND[d.type] || KIND.swap;
          const ex = EXPLORER[d.chain || 'solana'] || EXPLORER.solana;
          const row = (label, value, link) => value ? (
            <View style={styles.dRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.sub}>{label}</Text>
                <Text style={styles.dValue} numberOfLines={1} ellipsizeMode="middle">{value}</Text>
              </View>
              <Pressable onPress={() => Clipboard.setStringAsync(value)} hitSlop={8} style={styles.dBtn}><Feather name="copy" size={16} color={colors.violet} /></Pressable>
              {link ? <Pressable onPress={() => Linking.openURL(link)} hitSlop={8} style={styles.dBtn}><Feather name="external-link" size={16} color={colors.violet} /></Pressable> : null}
            </View>
          ) : null;
          return (
            <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                {iconOf(d) ? <Coin token={{ symbol: d.symbol, icon: iconOf(d) }} size={44} /> : <View style={[styles.glyph, { backgroundColor: k.color + '26' }]}><Feather name={k.icon} size={20} color={k.color} /></View>}
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.alertText}>{d.text}</Text>
                  <Text style={styles.sub}>{k.label} · {ago(d.at)}</Text>
                </View>
              </View>
              {row('Tracked wallet' + (d.label ? ' (' + d.label + ')' : ''), d.address, ex.acct(d.address))}
              {row(d.type === 'send' ? 'Sent to' : 'Received from', d.other, d.other ? ex.acct(d.other) : null)}
              {row('Transaction', d.sig, ex.tx(d.sig))}
              <Pressable onPress={() => Linking.openURL(ex.tx(d.sig))} style={styles.cta}>
                <Feather name="external-link" size={17} color="#fff" /><Text style={styles.ctaText}>{'View on ' + ex.name}</Text>
              </Pressable>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                {(d.chain || 'solana') === 'solana' ? <Pressable onPress={() => Linking.openURL('https://explorer.solana.com/tx/' + d.sig)} style={[styles.checkBtn, { flex: 1, alignItems: 'center' }]}><Text style={styles.checkText}>Solana Explorer</Text></Pressable> : null}
                {d.mint && d.type !== 'send' && d.type !== 'receive' ? (
                  <Pressable onPress={() => { setDetail(null); navigation.navigate('DexToken', { mint: d.mint, token: { mint: d.mint, symbol: d.symbol, icon: d.icon, chain: d.chain || 'solana' }, chain: d.chain || 'solana' }); }} style={[styles.checkBtn, { flex: 1, alignItems: 'center' }]}><Text style={styles.checkText}>Open token</Text></Pressable>
                ) : null}
              </View>
            </View>
          );
        })() : null}
      </Modal>

      <Modal visible={!!edit} transparent animationType="slide" onRequestClose={() => setEdit(null)}>
        <Pressable style={styles.backdrop} onPress={() => setEdit(null)} />
        {edit ? (
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
            <Text style={[styles.heading, serif]}>{edit.label}</Text>
            <Pressable onPress={() => Clipboard.setStringAsync(edit.address)} style={styles.copy}>
              <Text style={styles.sub} numberOfLines={1}>{edit.address}</Text><Feather name="copy" size={14} color={GOLD} />
            </Pressable>
            <View style={styles.switchRow}>
              <Text style={[styles.walletName, { flex: 1 }]}>Pause alerts</Text>
              <Switch value={!!edit.muted} onValueChange={(v) => patch(edit, { muted: v })} trackColor={{ true: colors.violet }} />
            </View>
            <Text style={[styles.label, { marginTop: 16 }]}>Tell me about</Text>
            {TYPES.map(([k, l]) => (
              <View key={k} style={styles.switchRow}>
                <Feather name={KIND[k].icon} size={16} color={KIND[k].color} />
                <Text style={[styles.walletName, { flex: 1, marginLeft: 10 }]}>{l}</Text>
                <Switch value={!edit.types || edit.types[k] !== false} onValueChange={(v) => patch(edit, { types: { [k]: v } })} trackColor={{ true: colors.violet }} />
              </View>
            ))}
            <Pressable onPress={() => remove(edit)} style={styles.remove}><Feather name="trash-2" size={16} color={DOWN} /><Text style={styles.removeText}>Stop tracking</Text></Pressable>
          </View>
        ) : null}
      </Modal>
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { paddingHorizontal: 20, paddingBottom: 26, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontSize: 30, marginTop: 18 },
  heroSub: { color: 'rgba(255,255,255,0.75)', fontSize: 14, lineHeight: 20, marginTop: 8 },
  seg: { flexDirection: 'row', marginHorizontal: 20, marginTop: 20, backgroundColor: colors.bgCard, borderRadius: 22, padding: 4, borderWidth: 1, borderColor: colors.border },
  segItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, height: 42, borderRadius: 18 },
  segOn: { backgroundColor: colors.violet, shadowColor: colors.violet, shadowOpacity: 0.5, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 5 },
  segText: { color: colors.textSecondary, fontSize: 14, fontWeight: '800' },
  error: { color: DOWN, textAlign: 'center', marginTop: 14, paddingHorizontal: 30, lineHeight: 19 },
  alert: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  kind: { position: 'absolute', right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.bg },
  alertText: { color: colors.textPrimary, fontSize: 14, fontWeight: '700', lineHeight: 19 },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 3, lineHeight: 17 },
  glyph: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  dRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14, paddingBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  dValue: { color: colors.textPrimary, fontSize: 14, fontWeight: '700', marginTop: 2 },
  dBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.violet, marginLeft: 8 },
  emptyWrap: { alignItems: 'center', paddingTop: 50, paddingHorizontal: 36 },
  emptyIcon: { width: 76, height: 76, borderRadius: 38, borderWidth: 1, borderColor: colors.violet, backgroundColor: colors.bgCard, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: colors.textPrimary, fontSize: 22, marginTop: 16 },
  empty: { color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginTop: 10, paddingHorizontal: 30 },
  cta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, paddingHorizontal: 26, borderRadius: 24, backgroundColor: colors.violet, marginTop: 20, shadowColor: colors.violet, shadowOpacity: 0.5, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  ctaText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  card: { marginHorizontal: 20, marginTop: 16, padding: 18, borderRadius: 24, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  heading: { color: colors.textPrimary, fontSize: 20 },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '800', marginTop: 14, marginBottom: 6 },
  input: { backgroundColor: colors.bg, borderRadius: 14, borderWidth: 1, borderColor: colors.border, color: colors.textPrimary, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
  wallet: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 20, marginTop: 10, padding: 14, borderRadius: 20, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  walletIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(139,92,246,0.14)', alignItems: 'center', justifyContent: 'center' },
  walletName: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  statusDot: { width: 12, height: 12, borderRadius: 6 },
  checkBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: colors.violet },
  checkText: { color: colors.violet, fontSize: 13, fontWeight: '800' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, borderWidth: 1, borderColor: colors.border },
  copy: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 6 },
  switchRow: { flexDirection: 'row', alignItems: 'center', marginTop: 12 },
  remove: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 24, borderWidth: 1, borderColor: DOWN, marginTop: 22 },
  removeText: { color: DOWN, fontSize: 15, fontWeight: '800' },
});
