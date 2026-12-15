import React, { useCallback, useEffect, useState } from 'react';
import { Modal, View, Text, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, StyleSheet, RefreshControl } from 'react-native';
import { apiGet, apiPost } from '../services/api';

const usd = (n) => '$' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const int = (n) => Number(n || 0).toLocaleString();
const when = (t) => (t ? new Date(t).toLocaleString() : '-');
const LABEL = { signin_failed: 'Failed sign-ins', signin_ok: 'Sign-ins', bruteforce: 'Brute-force attempts', vpn_blocked: 'Blocked (VPN)', vpn_detected: 'VPN detected', rate_limited: 'Rate limited', blocked_ip: 'Blocked IP', blocked_address: 'Blocked addresses', new_country_login: 'New-country logins', admin_denied: 'Admin denied' };

const Tile = ({ label, value, sub }) => (
  <View style={s.tile}><Text style={s.tileLabel}>{label}</Text><Text style={s.tileValue}>{value}</Text>{sub ? <Text style={s.tileSub}>{sub}</Text> : null}</View>
);
const H = ({ t }) => <Text style={s.h}>{t}</Text>;
const Line = ({ a, b, c }) => (
  <View style={s.line}><Text style={[s.lineA]} numberOfLines={2}>{a}</Text>{b != null ? <Text style={s.lineB}>{b}</Text> : null}{c != null ? <Text style={s.lineC}>{c}</Text> : null}</View>
);
const Empty = ({ t }) => <Text style={s.empty}>{t}</Text>;

function Bars({ data, field }) {
  const keys = Object.keys(data || {}).sort();
  if (!keys.length) return <Empty t="No data in this period." />;
  const max = Math.max.apply(null, keys.map((k) => data[k][field] || 0)) || 1;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 110 }}>
        {keys.map((k) => (
          <View key={k} style={{ width: 30, alignItems: 'center', marginRight: 6 }}>
            <View style={{ width: 20, height: Math.max(3, Math.round(((data[k][field] || 0) / max) * 80)), backgroundColor: '#7c5cff', borderRadius: 4 }} />
            <Text style={{ color: '#8b94b0', fontSize: 9, marginTop: 4 }}>{k.slice(5)}</Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

function DexTab({ days, setDays, d }) {
  const chains = Object.keys(d.byChain || {}).sort();
  return (
    <View>
      <View style={{ flexDirection: 'row', marginBottom: 10 }}>
        {[1, 7, 30, 90].map((n) => (
          <TouchableOpacity key={n} onPress={() => setDays(n)} style={[s.pill, days === n && s.pillOn]}><Text style={[s.pillText, days === n && { color: '#fff' }]}>{n === 1 ? '24h' : n + 'd'}</Text></TouchableOpacity>
        ))}
      </View>
      <View style={s.tiles}>
        <Tile label="Volume" value={usd(d.volumeUsd)} /><Tile label="Trades" value={int(d.trades)} />
        <Tile label="Active traders" value={int(d.traders)} /><Tile label="Fees earned" value={usd(d.feesUsd)} />
      </View>
      <H t="Volume per day" /><Bars data={d.byDay} field="volumeUsd" />
      <H t="By chain" />{chains.length ? chains.map((c) => <Line key={c} a={c} b={int(d.byChain[c].trades) + ' trades'} c={usd(d.byChain[c].volumeUsd)} />) : <Empty t="No trades in this period." />}
      <H t="Top tokens" />{(d.topTokens || []).length ? d.topTokens.map((t, i) => <Line key={i} a={t.symbol + ' (' + t.chain + ')'} b={int(t.trades) + ' trades'} c={usd(t.volumeUsd)} />) : <Empty t="No trades in this period." />}
      <H t="Top traders" />{(d.topTraders || []).length ? d.topTraders.map((t, i) => <Line key={i} a={String(t.uid).slice(0, 14) + '...'} b={int(t.trades) + ' trades'} c={usd(t.volumeUsd)} />) : <Empty t="No trades in this period." />}
      <H t="Trades that need a check" />{(d.incidents || []).length ? d.incidents.map((i, k) => <Line key={k} a={String(i.error || '')} b={when(i.createdAt)} />) : <Empty t="None. Good." />}
    </View>
  );
}

function UsersTab({ u }) {
  const sg = u.signins7d || { ok: 0, failed: 0 };
  const tot = (sg.ok + sg.failed) || 1;
  return (
    <View>
      <View style={s.tiles}>
        <Tile label="Total users" value={int(u.total)} /><Tile label="Email verified" value={int(u.verified)} sub={int(u.unverified) + ' not verified'} />
        <Tile label="New (7 days)" value={int(u.new7)} sub={int(u.new30) + ' in 30 days'} /><Tile label="Active (7 days)" value={int(u.active7)} sub={int(u.active30) + ' in 30 days'} />
        <Tile label="BVN verified" value={u.bvnVerified == null ? '-' : int(u.bvnVerified)} /><Tile label="Disabled" value={int(u.disabled)} />
      </View>
      <H t="Sign-ins, last 7 days" />
      <View style={s.tiles}>
        <Tile label="Authorised" value={int(sg.ok)} sub={Math.round((sg.ok / tot) * 100) + '%'} />
        <Tile label="Unauthorised (failed)" value={int(sg.failed)} sub={Math.round((sg.failed / tot) * 100) + '%'} />
      </View>
      <H t="Newest users" />{(u.recent || []).map((r, i) => <Line key={i} a={r.email} b={'Joined ' + when(r.created)} c={r.verified ? 'Verified' : 'Not verified'} />)}
    </View>
  );
}

function SecurityTab({ d, reload }) {
  const [val, setVal] = useState('');
  const [why, setWhy] = useState('');
  const [msg, setMsg] = useState('');
  const c = d.counts || {};
  const keys = ['bruteforce', 'signin_failed', 'vpn_blocked', 'blocked_address', 'blocked_ip', 'rate_limited', 'new_country_login', 'admin_denied'];
  const block = async () => { try { await apiPost('/admin-api/block', { value: val, reason: why }); setVal(''); setWhy(''); setMsg(''); reload(); } catch (e) { setMsg('Could not block. Check the value.'); } };
  const unblock = async (v) => { try { await apiPost('/admin-api/unblock', { value: v }); reload(); } catch (e) { setMsg('Could not unblock.'); } };
  return (
    <View>
      <Text style={s.note}>Last 7 days. VPN blocking is {d.vpnBlocking ? 'ON' : 'OFF'}.</Text>
      <View style={s.tiles}>{keys.map((k) => <Tile key={k} label={LABEL[k]} value={int(c[k] || 0)} />)}</View>
      <H t="Block an IP or wallet address" />
      <TextInput style={s.input} value={val} onChangeText={setVal} placeholder="IP or wallet address" placeholderTextColor="#6b7390" autoCapitalize="none" autoCorrect={false} />
      <TextInput style={s.input} value={why} onChangeText={setWhy} placeholder="Reason (optional)" placeholderTextColor="#6b7390" />
      <TouchableOpacity style={s.btn} onPress={block}><Text style={s.btnText}>Block</Text></TouchableOpacity>
      {msg ? <Text style={[s.note, { color: '#f87171' }]}>{msg}</Text> : null}
      <H t="Blocklist" />{(d.blocklist || []).length ? d.blocklist.map((b) => (
        <View key={b.id} style={s.line}><Text style={s.lineA} numberOfLines={1}>{b.id}</Text><Text style={s.lineB}>{b.reason || ''}</Text>
          <TouchableOpacity onPress={() => unblock(b.id)}><Text style={{ color: '#7c5cff', fontWeight: '700' }}>Unblock</Text></TouchableOpacity></View>
      )) : <Empty t="Nothing blocked." />}
      <H t="Recent events" />{(d.events || []).length ? d.events.slice(0, 60).map((e, i) => (
        <Line key={i} a={(LABEL[e.type] || e.type) + (e.severity === 'high' ? '  (high)' : '')} b={[e.ip, e.country, e.emailMasked, e.detail].filter(Boolean).join(' | ')} c={when(e.at)} />
      )) : <Empty t="Nothing blocked yet." />}
    </View>
  );
}

function AdminDashboard({ visible, onClose }) {
  const [tab, setTab] = useState('dex');
  const [days, setDays] = useState(7);
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  const load = useCallback(async () => {
    setLoading(true); setErr('');
    try {
      const path = tab === 'dex' ? '/admin-api/dex?days=' + days : tab === 'users' ? '/admin-api/users' : '/admin-api/security?days=7';
      const r = await apiGet(path);
      setData((p) => ({ ...p, [tab]: r }));
    } catch (e) { setErr(e && e.code === 'not_admin' ? 'This account is not an admin.' : 'Could not load. Pull down to try again.'); }
    setLoading(false);
  }, [tab, days]);

  useEffect(() => { if (visible) load(); }, [visible, load]);

  const d = data[tab];
  return (
    <Modal visible={!!visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.root}>
        <View style={s.top}>
          <Text style={s.title}>Admin dashboard</Text>
          <TouchableOpacity onPress={onClose}><Text style={{ color: '#7c5cff', fontWeight: '700', fontSize: 16 }}>Close</Text></TouchableOpacity>
        </View>
        <View style={{ flexDirection: 'row', paddingHorizontal: 16, marginBottom: 8 }}>
          {[['dex', 'Dex'], ['users', 'Users'], ['security', 'Security']].map(([k, l]) => (
            <TouchableOpacity key={k} onPress={() => setTab(k)} style={[s.pill, tab === k && s.pillOn]}><Text style={[s.pillText, tab === k && { color: '#fff' }]}>{l}</Text></TouchableOpacity>
          ))}
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 60 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={load} tintColor="#7c5cff" />}>
          {err ? <Text style={[s.note, { color: '#f87171' }]}>{err}</Text> : null}
          {!d && loading ? <ActivityIndicator color="#7c5cff" style={{ marginTop: 30 }} /> : null}
          {d && tab === 'dex' ? <DexTab days={days} setDays={setDays} d={d} /> : null}
          {d && tab === 'users' ? <UsersTab u={d} /> : null}
          {d && tab === 'security' ? <SecurityTab d={d} reload={load} /> : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b1020', paddingTop: 44 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, marginBottom: 12 },
  title: { color: '#fff', fontSize: 20, fontWeight: '700' },
  pill: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, borderWidth: 1, borderColor: '#7c5cff', marginRight: 8 },
  pillOn: { backgroundColor: '#7c5cff' }, pillText: { color: '#a99bff', fontSize: 13, fontWeight: '600' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
  tile: { width: '46%', flexGrow: 1, margin: 4, backgroundColor: '#151b33', borderRadius: 12, padding: 14 },
  tileLabel: { color: '#8b94b0', fontSize: 12 }, tileValue: { color: '#fff', fontSize: 21, fontWeight: '700', marginTop: 4 }, tileSub: { color: '#8b94b0', fontSize: 11, marginTop: 2 },
  h: { color: '#fff', fontSize: 15, fontWeight: '700', marginTop: 22, marginBottom: 8 },
  line: { backgroundColor: '#151b33', borderRadius: 10, padding: 12, marginBottom: 6 },
  lineA: { color: '#fff', fontSize: 13.5, fontWeight: '600' }, lineB: { color: '#a8b0c8', fontSize: 12, marginTop: 2 }, lineC: { color: '#8b94b0', fontSize: 11.5, marginTop: 2 },
  empty: { color: '#8b94b0', fontSize: 13 }, note: { color: '#8b94b0', fontSize: 13, marginVertical: 8 },
  input: { backgroundColor: '#151b33', color: '#fff', borderRadius: 10, padding: 12, marginBottom: 8 },
  btn: { backgroundColor: '#7c5cff', borderRadius: 10, padding: 13, alignItems: 'center' }, btnText: { color: '#fff', fontWeight: '700' },
});

// Shown on the Profile page. Appears only for admin accounts.
export default function AdminEntry() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    apiGet('/admin-api/me').then((r) => { if (alive && r && r.isAdmin) setIsAdmin(true); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  if (!isAdmin) return null;
  return (
    <View>
      <TouchableOpacity onPress={() => setOpen(true)} style={{ backgroundColor: '#7c5cff', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginBottom: 12 }}>
        <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>Admin dashboard</Text>
      </TouchableOpacity>
      <AdminDashboard visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}
