import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, Pressable, ScrollView, Modal, TextInput, Switch, RefreshControl, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import ActivityIndicator from '../../components/UB3Loader';
import { Glow } from '../../components/PinParts';
import PriceLine from '../../components/dex/PriceLine';
import Verified, { Avatar } from '../../components/dex/Verified';
import { Coin, INK, GOLD, UP, DOWN, pct } from '../../components/dex/kit';
import { followMember, trackerError } from '../../services/trackerService';
import { RowIn, CountUp, PulseDot, Drift } from '../../components/dex/live';
import { getCommunity, joinCommunity, leaveCommunity, saveCommunity, getCommunityMembers, ago, errorText, created } from '../../services/communityService';

const serif = { fontWeight: '800', letterSpacing: -0.3 };

const PERIODS = [['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['all', 'All time']];
const DELAYS = [[0, 'Live'], [5, '5 min'], [15, '15 min'], [60, '1 hour']];
const money = (n) => (n < 0 ? '-' : '+') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function CommunityScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
  const handle = route.params.handle;
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [period, setPeriod] = useState('week');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [scrub, setScrub] = useState(null);
  const [edit, setEdit] = useState(false);
  const [members, setMembers] = useState(null);
  const [note, setNote] = useState('');

  const load = useCallback(() => {
    setError('');
    return getCommunity(handle).then(setData).catch((e) => setError(errorText(e))).finally(() => setRefreshing(false));
  }, [handle]);
  useEffect(() => { load(); }, [load]);

  const toggleJoin = async () => {
    setBusy(true);
    try { await (data.joined ? leaveCommunity(handle) : joinCommunity(handle)); await load(); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(false); }
  };
  const track = async (ref, reload) => {
    setError('');
    try { await followMember(handle, ref); await load(); if (reload) reload(); setNote('Tracking started. Alerts appear in the wallet tracker.'); }
    catch (e) { setError(trackerError(e)); }
  };
  const showMembers = () => {
    setMembers([]);
    getCommunityMembers(handle).then((r) => setMembers(r.members || [])).catch(() => setMembers([]));
  };

  const back = (
    <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.back}><Feather name="arrow-left" size={20} color="#fff" /></Pressable>
  );
  if (!data) {
    return (
      <View style={[styles.root, { paddingTop: insets.top + 12, paddingHorizontal: 20 }]}>
        {back}
        {error ? <Text style={styles.empty}>{error}</Text> : <View style={{ marginTop: 80, alignItems: 'center' }}><ActivityIndicator color={colors.violet} /></View>}
      </View>
    );
  }

  const { community: c, leader, stats, curve, best, trades, owner, joined } = data;
  const s = stats[period];
  const up = (s.pct || 0) >= 0;
  const tone = up ? UP : DOWN;
  const series = curve.map((p) => ({ price: 100 + p.pct, time: p.at }));
  const winRate = s.sells ? Math.round((s.wins / s.sells) * 100) : null;

  return (
    <View style={styles.root}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.violet} colors={[colors.violet]} onRefresh={() => { setRefreshing(true); load(); }} />}
      >
        <LinearGradient colors={INK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          <Drift style={{ position: 'absolute', top: -130, right: -100 }}><Glow id="comGlow" size={320} color="#A78BFA" opacity={0.4} /></Drift>
          <View style={styles.heroTop}>
            {back}
            <View style={{ flex: 1 }} />
            {owner ? <Pressable onPress={() => setEdit(true)} hitSlop={10} style={styles.back}><Feather name="settings" size={18} color="#fff" /></Pressable> : null}
          </View>
          <View style={styles.who}>
            <Avatar name={leader.name} photoUrl={leader.photoUrl} size={64} ring={GOLD} />
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={[styles.title, serif]} numberOfLines={2}>{c.name}</Text>
              <Text style={styles.heroSub}>@{c.handle} · led by {leader.name}</Text>
              {c.createdAt ? <Text style={styles.heroSub}>Created {created(c.createdAt)}</Text> : null}
            </View>
          </View>
          <View style={styles.badges}>
            <Verified verified={leader.verified} />
            <Pressable onPress={showMembers} style={styles.members}><Feather name="users" size={13} color={GOLD} /><Text style={styles.membersText}>{c.memberCount} {c.memberCount === 1 ? 'member' : 'members'}</Text></Pressable>
          </View>
          {c.bio ? <Text style={styles.bio}>{c.bio}</Text> : null}
          {!owner ? (
            <Pressable onPress={toggleJoin} disabled={busy} style={[styles.joinBtn, joined && styles.joinedBtn, busy && { opacity: 0.6 }]}>
              <Feather name={joined ? 'check' : 'user-plus'} size={16} color={joined ? GOLD : '#fff'} />
              <Text style={[styles.joinText, joined && { color: GOLD }]}>{busy ? 'Wait' : joined ? 'Joined. Tap to leave' : 'Join community'}</Text>
            </Pressable>
          ) : null}
          {!owner && leader.trackable ? (
            <Pressable onPress={() => (leader.tracked ? navigation.navigate('Tracker') : track(leader.ref))} style={styles.trackBtn}>
              <Feather name="eye" size={15} color={GOLD} />
              <Text style={styles.trackText}>{leader.tracked ? 'Tracking this wallet' : 'Track leader wallet'}</Text>
            </Pressable>
          ) : null}
          {owner && !leader.sharing ? (
            <Pressable onPress={() => navigation.navigate('Tracker')} style={styles.trackBtn}>
              <Feather name="eye" size={15} color={GOLD} />
              <Text style={styles.trackText}>Let followers track your wallet</Text>
            </Pressable>
          ) : null}
        </LinearGradient>
        {note ? <Text style={[styles.empty, { marginTop: 14, color: '#34D399' }]}>{note}</Text> : null}

        {error ? <Text style={[styles.empty, { marginTop: 14 }]}>{error}</Text> : null}

        <View style={styles.seg}>
          {PERIODS.map(([k, label]) => (
            <Pressable key={k} onPress={() => setPeriod(k)} style={[styles.segItem, period === k && styles.segOn]}>
              <Text style={[styles.segText, period === k && { color: '#fff' }]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        <View style={[styles.resultCard, s.pct != null && { borderColor: tone + '66', shadowColor: tone, shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 4 }]}>
          <Text style={styles.sub}>Return on closed trades</Text>
          {s.pct == null ? <Text style={[styles.big, serif, { color: colors.textSecondary }]}>No closed trades</Text> : <CountUp value={s.pct} format={pct} style={[styles.big, serif, { color: tone }]} />}
          {s.usd != null ? <Text style={[styles.usd, { color: tone }]}>{money(s.usd)}</Text> : null}
          <View style={styles.statRow}>
            <View style={styles.stat}><Text style={[styles.statValue, serif]}>{winRate == null ? '-' : winRate + '%'}</Text><Text style={styles.sub}>Win rate</Text></View>
            <View style={styles.stat}><Text style={[styles.statValue, serif]}>{s.wins}<Text style={{ color: colors.textSecondary }}> / </Text>{s.losses}</Text><Text style={styles.sub}>Wins / losses</Text></View>
            <View style={styles.stat}><Text style={[styles.statValue, serif]}>{s.trades}</Text><Text style={styles.sub}>Trades</Text></View>
          </View>
        </View>

        {owner && (!c.showTrades || !c.showAmounts) ? (
          <View style={styles.privNote}>
            <Feather name="lock" size={16} color={colors.violet} />
            <Text style={styles.privText}>Private. Members cannot see {[!c.showTrades ? 'which tokens you trade' : null, !c.showAmounts ? 'your profit in dollars' : null].filter(Boolean).join(' or ')}. Only you see it here. You can change this in settings.</Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.rowBetween}>
            <Text style={[styles.heading, serif]}>Performance</Text>
            <Text style={styles.sub}>{scrub ? new Date(scrub.time).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) + '  ' + pct(scrub.price - 100) : 'Total return, closed trades'}</Text>
          </View>
          {series.length > 1 ? <PriceLine points={series} color={(series[series.length - 1].price - 100) >= 0 ? UP : DOWN} height={170} onScrub={setScrub} /> : <Text style={styles.empty}>The chart appears after the leader closes two trades.</Text>}
          {best ? (
            <View style={styles.best}><Feather name="award" size={15} color={GOLD} /><Text style={styles.bestText}>Best trade: {best.symbol} {pct(best.pct)}</Text></View>
          ) : null}
        </View>

        <View style={styles.section}>
          <View style={styles.rowBetween}>
            <Text style={[styles.heading, serif]}>Recent trades</Text>
            {c.tradeDelayMin ? <Text style={styles.sub}>Shown {c.tradeDelayMin} min late</Text> : <View style={{ flexDirection: 'row', alignItems: 'center' }}><PulseDot color="#34D399" size={5} /><Text style={styles.sub}>Live</Text></View>}
          </View>
          {!trades.length ? <Text style={styles.empty}>{c.showTrades || owner ? 'No trades to show yet.' : 'This leader keeps traded tokens private.'}</Text> : trades.map((t, i) => {
            const sell = t.side === 'sell';
            return (
              <RowIn key={i} index={i}><Pressable onPress={() => navigation.navigate('DexToken', { mint: t.mint, token: { mint: t.mint, symbol: t.symbol, icon: t.icon, chain: t.chain || 'solana' }, chain: t.chain || 'solana' })} style={styles.trade}>
                <Coin token={{ symbol: t.symbol, icon: t.icon }} size={40} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.tradeName}>{sell ? 'Sold' : 'Bought'} {t.symbol}{t.chain && t.chain !== 'solana' ? (t.chain === 'base' ? ' on Base' : t.chain === 'robinhood' ? ' on Robinhood' : ' on BNB') : ''}</Text>
                  <Text style={styles.sub}>{ago(t.at)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  {t.pct != null ? <Text style={[styles.tradePct, { color: t.pct >= 0 ? UP : DOWN }]}>{pct(t.pct)}</Text> : <View style={[styles.tag, { backgroundColor: sell ? 'rgba(244,63,94,0.14)' : 'rgba(16,185,129,0.14)' }]}><Text style={[styles.tagText, { color: sell ? DOWN : UP }]}>{sell ? 'SELL' : 'BUY'}</Text></View>}
                  {t.usd != null ? <Text style={styles.sub}>${t.usd.toFixed(2)}</Text> : null}
                </View>
              </Pressable></RowIn>
            );
          })}
        </View>
        <Text style={styles.note}>Results show only trades made inside UB3 Dex. This is not financial advice, and past results do not predict future results.</Text>
      </ScrollView>

      <Settings visible={edit} onClose={() => setEdit(false)} community={c} onSaved={() => { setEdit(false); load(); }} colors={colors} styles={styles} handle={handle} />
      <Modal visible={members != null} transparent animationType="slide" onRequestClose={() => setMembers(null)}>
        <Pressable style={styles.backdrop} onPress={() => setMembers(null)} />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 20, maxHeight: '70%' }]}>
          <Text style={[styles.heading, serif]}>Members</Text>
          <ScrollView style={{ marginTop: 10 }}>
            {(members || []).map((m, i) => (
              <View key={i} style={styles.member}>
                <Avatar name={m.name} photoUrl={m.photoUrl} size={38} />
                <Text style={[styles.tradeName, { flex: 1, marginLeft: 12 }]} numberOfLines={1}>{m.name}{m.leader ? '  (leader)' : ''}</Text>
                <Verified verified={m.verified} small />
                {m.trackable && !m.tracked ? (
                  <Pressable onPress={() => track(m.ref, showMembers)} hitSlop={8} style={styles.trackSmall}><Feather name="eye" size={13} color={colors.violet} /><Text style={styles.trackSmallText}>Track</Text></Pressable>
                ) : m.tracked ? <Feather name="check" size={16} color="#34D399" style={{ marginLeft: 10 }} /> : null}
              </View>
            ))}
            {members && !members.length ? <ActivityIndicator color={colors.violet} /> : null}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function Settings({ visible, onClose, community, onSaved, colors, styles, handle }) {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(community.name);
  const [bio, setBio] = useState(community.bio);
  const [amounts, setAmounts] = useState(community.showAmounts);
  const [tokens, setTokens] = useState(community.showTrades === true);
  const [delay, setDelay] = useState(community.tradeDelayMin);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => { if (visible) { setName(community.name); setBio(community.bio); setAmounts(community.showAmounts); setTokens(community.showTrades === true); setDelay(community.tradeDelayMin); setErr(''); } }, [visible]);
  const save = async () => {
    setBusy(true); setErr('');
    try { await saveCommunity(handle, { name, bio, showAmounts: amounts, showTrades: tokens, tradeDelayMin: delay }); onSaved(); }
    catch (e) { setErr(errorText(e)); }
    finally { setBusy(false); }
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
        <Text style={[styles.heading, serif]}>Community settings</Text>
        <Text style={styles.label}>Name</Text>
        <TextInput value={name} onChangeText={setName} maxLength={30} style={styles.input} placeholderTextColor={colors.textSecondary} />
        <Text style={styles.label}>About</Text>
        <TextInput value={bio} onChangeText={setBio} maxLength={160} multiline style={[styles.input, { height: 72, textAlignVertical: 'top' }]} placeholderTextColor={colors.textSecondary} />
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.tradeName}>Show my net profit</Text>
            <Text style={styles.sub}>Off: members see percentages only.</Text>
          </View>
          <Switch value={amounts} onValueChange={setAmounts} trackColor={{ true: colors.violet }} />
        </View>
        <View style={styles.switchRow}>
          <View style={{ flex: 1, paddingRight: 12 }}>
            <Text style={styles.tradeName}>Show my traded tokens</Text>
            <Text style={styles.sub}>Off: members cannot see which tokens you trade.</Text>
          </View>
          <Switch value={tokens} onValueChange={setTokens} trackColor={{ true: colors.violet }} />
        </View>
        <Text style={styles.label}>Show my trades to members</Text>
        <View style={styles.chips}>
          {DELAYS.map(([m, label]) => (
            <Pressable key={m} onPress={() => setDelay(m)} style={[styles.chip, delay === m && styles.chipOn]}>
              <Text style={[styles.chipText, delay === m && { color: colors.textPrimary }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.sub}>A delay stops members from copying your exit before you finish selling.</Text>
        {err ? <Text style={[styles.empty, { marginTop: 10 }]}>{err}</Text> : null}
        <Pressable onPress={save} disabled={busy} style={[styles.save, busy && { opacity: 0.6 }]}><Text style={styles.joinText}>{busy ? 'Saving' : 'Save changes'}</Text></Pressable>
      </View>
    </Modal>
  );
}

const getStyles = (colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { paddingHorizontal: 20, paddingBottom: 22, borderBottomLeftRadius: 34, borderBottomRightRadius: 34, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', alignItems: 'center' },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  who: { flexDirection: 'row', alignItems: 'center', marginTop: 18 },
  title: { color: '#fff', fontSize: 25 },
  heroSub: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 4 },
  badges: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  members: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.1)' },
  membersText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  bio: { color: 'rgba(255,255,255,0.85)', fontSize: 14, lineHeight: 20, marginTop: 14 },
  joinBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 48, borderRadius: 24, backgroundColor: colors.violet, marginTop: 18 },
  joinedBtn: { backgroundColor: 'transparent', borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  trackBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', marginTop: 10 },
  privNote: { flexDirection: 'row', alignItems: 'center', gap: 10, marginHorizontal: 20, marginTop: 18, padding: 14, borderRadius: 18, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  privText: { flex: 1, color: colors.textSecondary, fontSize: 12.5, lineHeight: 18 },
  trackText: { color: GOLD, fontSize: 14, fontWeight: '800' },
  trackSmall: { flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: 10, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1, borderColor: colors.violet },
  trackSmallText: { color: colors.violet, fontSize: 12, fontWeight: '800' },
  joinText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  seg: { flexDirection: 'row', marginHorizontal: 20, marginTop: 20, backgroundColor: colors.bgCard, borderRadius: 22, padding: 4, borderWidth: 1, borderColor: colors.border },
  segItem: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 40, borderRadius: 18 },
  segOn: { backgroundColor: colors.violet },
  segText: { color: colors.textSecondary, fontSize: 13, fontWeight: '800' },
  resultCard: { marginHorizontal: 20, marginTop: 14, padding: 20, borderRadius: 26, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  big: { fontSize: 40, marginTop: 6 },
  usd: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  statRow: { flexDirection: 'row', marginTop: 20, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 16 },
  stat: { flex: 1 },
  statValue: { color: colors.textPrimary, fontSize: 21 },
  section: { marginHorizontal: 20, marginTop: 26 },
  rowBetween: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 10 },
  heading: { color: colors.textPrimary, fontSize: 20 },
  best: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  bestText: { color: colors.textPrimary, fontSize: 13, fontWeight: '800' },
  trade: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  tradeName: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  tradePct: { fontSize: 15, fontWeight: '900' },
  tag: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8 },
  tagText: { fontSize: 11, fontWeight: '900' },
  note: { color: colors.textSecondary, fontSize: 11, lineHeight: 16, textAlign: 'center', marginHorizontal: 30, marginTop: 28 },
  empty: { color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginTop: 6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 22, borderWidth: 1, borderColor: colors.border },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '800', marginTop: 16, marginBottom: 6 },
  input: { backgroundColor: colors.bgCard, borderRadius: 16, borderWidth: 1, borderColor: colors.border, color: colors.textPrimary, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15 },
  switchRow: { flexDirection: 'row', alignItems: 'center', marginTop: 18 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 8 },
  chip: { paddingHorizontal: 14, height: 34, borderRadius: 17, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  chipOn: { borderColor: colors.violet, backgroundColor: colors.bgCard },
  chipText: { color: colors.textSecondary, fontSize: 12, fontWeight: '800' },
  save: { height: 50, borderRadius: 25, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  member: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
});
