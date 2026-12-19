import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, Pressable, ScrollView, RefreshControl, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import ActivityIndicator from '../UB3Loader';
import Verified, { Avatar } from './Verified';
import { INK, GOLD, UP, DOWN, pct } from './kit';
import { RowIn } from './live';
import { exploreCommunities, myCommunities, joinCommunity, errorText, created } from '../../services/communityService';

const serif = { fontWeight: '800', letterSpacing: -0.3 };

const SORTS = [['top', 'Top returns', 'award'], ['popular', 'Popular', 'users'], ['new', 'New', 'star']];
const PERIODS = [['week', 'Weekly'], ['month', 'Monthly'], ['all', 'All time']];

export default function CommunitiesHome({ navigation, header }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const [view, setView] = useState('discover');
  const [sort, setSort] = useState('top');
  const [period, setPeriod] = useState('week');
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState('');
  const [leads, setLeads] = useState(null);

  useEffect(() => {
    const unsub = navigation.addListener('focus', () => setReload((n) => n + 1));
    return unsub;
  }, [navigation]);

  useEffect(() => {
    let alive = true;
    setError('');
    if (!refreshing) setLoading(true);
    (view === 'discover' ? exploreCommunities(sort, period) : myCommunities())
      .then((r) => { if (alive) setList(r.communities || []); })
      .catch((e) => { if (alive) { setList([]); setError(errorText(e)); } })
      .finally(() => { if (alive) { setLoading(false); setRefreshing(false); } });
    return () => { alive = false; };
  }, [view, sort, period, reload]);

  useEffect(() => {
    let alive = true;
    myCommunities().then((r) => { if (alive) setLeads(((r.communities || []).find((c) => c.owner) || false)); }).catch(() => {});
    return () => { alive = false; };
  }, [reload]);

  const join = async (c) => {
    setBusy(c.handle);
    try { await joinCommunity(c.handle); setList((l) => l.map((x) => (x.handle === c.handle ? Object.assign({}, x, { joined: true, memberCount: x.memberCount + 1 }) : x))); }
    catch (e) { setError(errorText(e)); }
    finally { setBusy(''); }
  };

  const open = (c) => navigation.navigate('Community', { handle: c.handle });
  const key = view === 'discover' ? (period === 'all' ? 'all' : period) : 'week';

  return (
    <ScrollView
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.violet} colors={[colors.violet]} onRefresh={() => { setRefreshing(true); setReload((n) => n + 1); }} />}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      {header}
      {leads === false ? (
        <Pressable onPress={() => navigation.navigate('CommunityCreate')}>
          <LinearGradient colors={INK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.banner}>
            <View style={styles.bannerIcon}><Feather name="users" size={22} color={colors.violet} /></View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.bannerTitle, serif]}>Lead your own community</Text>
              <Text style={styles.bannerText}>Let people follow your trades and your results.</Text>
            </View>
            <Feather name="chevron-right" size={22} color={colors.violet} />
          </LinearGradient>
        </Pressable>
      ) : leads ? (
        <Pressable onPress={() => navigation.navigate('Community', { handle: leads.handle })} style={styles.mineBar}>
          <Avatar name={leads.leader.name} photoUrl={leads.leader.photoUrl} size={34} ring={GOLD} />
          <View style={{ flex: 1 }}>
            <Text style={styles.mineTitle} numberOfLines={1}>{leads.name}</Text>
            <Text style={styles.sub}>Your community · {leads.memberCount} {leads.memberCount === 1 ? 'member' : 'members'}{leads.createdAt ? ' · Created ' + created(leads.createdAt) : ''}</Text>
          </View>
          <Feather name="settings" size={18} color={colors.violet} />
        </Pressable>
      ) : null}

      <View style={styles.seg}>
        {[['discover', 'Discover', 'compass'], ['joined', 'Joined', 'heart']].map(([k, label, icon]) => (
          <Pressable key={k} onPress={() => setView(k)} style={[styles.segItem, view === k && styles.segOn]}>
            <Feather name={icon} size={15} color={view === k ? '#fff' : colors.textSecondary} />
            <Text style={[styles.segText, view === k && { color: '#fff' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>

      {view === 'discover' ? (
        <>
          <View style={styles.chips}>
            {SORTS.map(([k, label, icon]) => (
              <Pressable key={k} onPress={() => setSort(k)} style={[styles.chip, sort === k && styles.chipOn]}>
                <Feather name={icon} size={13} color={sort === k ? colors.violet : colors.textSecondary} />
                <Text style={[styles.chipText, sort === k && { color: colors.textPrimary }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
          {sort === 'top' ? (
            <View style={styles.chips}>
              {PERIODS.map(([k, label]) => (
                <Pressable key={k} onPress={() => setPeriod(k)} style={[styles.chip, period === k && styles.chipOn]}>
                  <Text style={[styles.chipText, period === k && { color: colors.textPrimary }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      ) : null}

      {loading ? <View style={{ marginTop: 40, alignItems: 'center' }}><ActivityIndicator color={colors.violet} /></View> : null}
      {!loading && error ? <Text style={styles.empty}>{error}</Text> : null}
      {!loading && !error && !list.length ? (
        <Text style={styles.empty}>{view === 'joined' ? 'You have not joined a community yet. Open Discover and follow a trader.' : 'No communities yet. Be the first to start one.'}</Text>
      ) : null}

      {!loading && list.map((c, idx) => {
        const r = c[key] || {};
        const up = (r.pct || 0) >= 0;
        return (
          <RowIn key={c.handle} index={idx}><Pressable onPress={() => open(c)} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}>
            <View style={styles.cardTop}>
              {view === 'discover' && sort === 'top' && idx < 3 ? <View style={{ width: 24, height: 24, borderRadius: 12, marginRight: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: ['#FBBF24', '#CBD5E1', '#D97706'][idx] }}><Text style={{ color: '#1E1B4B', fontSize: 12, fontWeight: '900' }}>{idx + 1}</Text></View> : null}
              <Avatar name={c.leader.name} photoUrl={c.leader.photoUrl} size={48} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.name} numberOfLines={1}>{c.name}</Text>
                <Text style={styles.sub} numberOfLines={1}>by {c.leader.name} · {c.memberCount} {c.memberCount === 1 ? 'member' : 'members'}</Text>
                {c.createdAt ? <Text style={styles.sub} numberOfLines={1}>Created {created(c.createdAt)}</Text> : null}
              </View>
              {r.pct != null ? (
                <View style={[styles.pill, { backgroundColor: up ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)' }]}>
                  <Text style={[styles.pillText, { color: up ? UP : DOWN }]}>{pct(r.pct)}</Text>
                </View>
              ) : <Text style={styles.sub}>No closed trades</Text>}
            </View>
            {c.bio ? <Text style={styles.bio} numberOfLines={2}>{c.bio}</Text> : null}
            <View style={styles.cardBottom}>
              <Verified verified={c.leader.verified} small />
              {c.owner ? <Text style={styles.own}>Your community</Text> : c.joined ? (
                <View style={styles.joined}><Feather name="check" size={13} color={colors.violet} /><Text style={styles.joinedText}>Joined</Text></View>
              ) : (
                <Pressable onPress={() => join(c)} disabled={busy === c.handle} hitSlop={8} style={[styles.join, busy === c.handle && { opacity: 0.6 }]}>
                  <Text style={styles.joinText}>{busy === c.handle ? 'Joining' : 'Join'}</Text>
                </Pressable>
              )}
            </View>
          </Pressable></RowIn>
        );
      })}
    </ScrollView>
  );
}

const getStyles = (colors) => StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 14, marginHorizontal: 20, marginTop: 16, padding: 18, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)' },
  bannerIcon: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  bannerTitle: { color: '#fff', fontSize: 19 },
  bannerText: { color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 3 },
  mineBar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 20, marginTop: 16, padding: 12, borderRadius: 20, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.violet },
  mineTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  seg: { flexDirection: 'row', marginHorizontal: 20, marginTop: 16, backgroundColor: colors.bgCard, borderRadius: 22, padding: 4, borderWidth: 1, borderColor: colors.border },
  segItem: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, height: 40, borderRadius: 18 },
  segOn: { backgroundColor: colors.violet, shadowColor: colors.violet, shadowOpacity: 0.5, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 5 },
  segText: { color: colors.textSecondary, fontSize: 14, fontWeight: '800' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, marginTop: 12 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 34, borderRadius: 17, borderWidth: 1, borderColor: colors.border },
  chipOn: { borderColor: colors.violet, backgroundColor: 'rgba(124,58,237,0.14)' },
  chipText: { color: colors.textSecondary, fontSize: 12, fontWeight: '800' },
  card: { marginHorizontal: 20, marginTop: 12, padding: 16, borderRadius: 24, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  cardTop: { flexDirection: 'row', alignItems: 'center' },
  name: { color: colors.textPrimary, fontSize: 16, fontWeight: '900' },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  bio: { color: colors.textSecondary, fontSize: 13, lineHeight: 18, marginTop: 12 },
  pill: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
  pillText: { fontSize: 13, fontWeight: '900' },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  join: { backgroundColor: colors.violet, paddingHorizontal: 22, paddingVertical: 9, borderRadius: 999, shadowColor: colors.violet, shadowOpacity: 0.5, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  joinText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  joined: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  joinedText: { color: colors.violet, fontSize: 13, fontWeight: '800' },
  own: { color: colors.violet, fontSize: 12, fontWeight: '800' },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 40, paddingHorizontal: 40, lineHeight: 20 },
});
