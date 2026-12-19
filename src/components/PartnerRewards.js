import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { apiGet, apiPost } from '../services/api';
import PinGate from './PinGate';

const usd = (n) => '$' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const PIN_CODES = ['PIN_INVALID', 'PIN_LOCKED', 'PIN_NOT_SET', 'PIN_REQUIRED'];
const ERR = {
  below_minimum: 'Not enough to claim yet.',
  already_requested: 'You already have a claim waiting to be paid.',
  not_a_partner: 'This account is not a partner.',
  admin_only: 'UB3 sends this reward to you. Nothing to do.',
};

export default function PartnerRewards() {
  const { colors } = useTheme();
  const [d, setD] = useState(null);
  const [kind, setKind] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pinErr, setPinErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = useCallback(() => { apiGet('/referral/partner/me').then(setD).catch(() => {}); }, []);
  useEffect(() => { load(); }, [load]);

  const submit = async (pin) => {
    setPinErr(''); setBusy(true);
    try {
      await apiPost('/referral/partner/claim', { kind, pin });
      setBusy(false); setKind(null);
      setMsg('Claim sent. It is paid in USDC to your Solana wallet once approved.');
      load();
    } catch (e) {
      setBusy(false);
      const c = e.code || e.message;
      if (PIN_CODES.indexOf(c) >= 0) { setPinErr(c); return; }
      setKind(null);
      setMsg(ERR[c] || 'Could not send your claim. Try again.');
    }
  };

  if (!d) return null;
  const st = makeStyles(colors);
  const Box = ({ k, v, c }) => (<View style={st.box}><Text style={st.k}>{k}</Text><Text style={[st.v, c ? { color: c } : null]} numberOfLines={1} adjustsFontSizeToFit>{v}</Text></View>);
  const Claim = ({ sec, which }) => {
    const ok = which !== 'weekly' && sec.availableUsd >= sec.minClaimUsd;
    return (
      <Pressable disabled={!ok} onPress={() => { setMsg(''); setKind(which); }} style={[st.btn, !ok && { opacity: 0.45 }]}>
        <Feather name="download" size={16} color="#fff" />
        <Text style={st.btnText}>{which === 'weekly' ? 'UB3 pays this to your wallet' : ok ? 'Claim ' + usd(sec.availableUsd) : 'Claim (min ' + usd(sec.minClaimUsd) + ')'}</Text>
      </Pressable>
    );
  };
  const w = d.weekly, p = d.partner;
  return (
    <View>
      {msg ? <Text style={st.msg}>{msg}</Text> : null}
      {p ? (
        <View style={st.card}>
          <Text style={st.title}>Partner dashboard</Text>
          <Text style={st.sub}>Your code <Text style={{ fontWeight: '900', color: colors.violet }}>{p.code}</Text> earns you {p.percent}% of the Dex trading fees your community pays.</Text>
          <View style={st.row}><Box k="People" v={String(p.users)} /><Box k="Volume" v={usd(p.volumeUsd)} /></View>
          <View style={st.row}><Box k="Dex fees paid" v={usd(p.feesUsd)} /><Box k={'Your ' + p.percent + '%'} v={usd(p.earnedUsd)} c="#16a34a" /></View>
          <View style={st.row}><Box k="Paid to you" v={usd(p.paidUsd)} /><Box k="Waiting" v={usd(p.pendingUsd)} /></View>
          <Claim sec={p} which="partner" />
          {p.invitees.slice(0, 10).map((x, i) => (
            <View key={i} style={st.line}><Text style={st.lineA} numberOfLines={1}>{x.name}</Text><Text style={st.lineB}>{usd(x.feesUsd)} fees</Text></View>
          ))}
        </View>
      ) : null}
      <View style={st.card}>
        <Text style={st.title}>My fee rewards</Text>
        <Text style={st.sub}>Get {w.percent}% of the Dex trading fees you pay back, paid out by UB3 to your Solana wallet in USDC. You will get a notification when it is sent.</Text>
        <View style={st.row}><Box k="This week" v={usd(w.thisWeekUsd)} /><Box k="Total earned" v={usd(w.earnedUsd)} /></View>
        <View style={st.row}><Box k="Ready to claim" v={usd(w.availableUsd)} c="#16a34a" /><Box k="Paid to you" v={usd(w.paidUsd)} /></View>
        {w.pendingUsd > 0 ? <Text style={st.sub}>{usd(w.pendingUsd)} is waiting to be paid.</Text> : null}
        <Claim sec={w} which="weekly" />
      </View>
      <PinGate visible={!!kind} busy={busy} errorCode={pinErr} onSubmit={submit} onCancel={() => setKind(null)} />
    </View>
  );
}

const makeStyles = (c) => StyleSheet.create({
  card: { backgroundColor: c.bgCard, borderWidth: 1, borderColor: c.border, borderRadius: 22, padding: 16, marginBottom: 16 },
  title: { color: c.textPrimary, fontSize: 17, fontWeight: '800' },
  sub: { color: c.textSecondary, fontSize: 13, lineHeight: 18, marginTop: 4, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  box: { flex: 1, backgroundColor: c.bg, borderRadius: 14, padding: 12 },
  k: { color: c.textSecondary, fontSize: 12, fontWeight: '600' },
  v: { color: c.textPrimary, fontSize: 18, fontWeight: '800', marginTop: 3 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: '#7C3AED', borderRadius: 16, height: 48, marginTop: 2 },
  btnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: 1, borderTopColor: c.border, marginTop: 6 },
  lineA: { color: c.textPrimary, fontSize: 13, flex: 1 },
  lineB: { color: c.textSecondary, fontSize: 13 },
  msg: { color: '#16a34a', fontSize: 13, fontWeight: '700', marginBottom: 10 },
});
