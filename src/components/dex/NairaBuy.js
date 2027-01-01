import React, { useState, useEffect, useRef } from 'react';
import { Modal, View, Text, TextInput, Pressable, StyleSheet, Vibration, KeyboardAvoidingView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import ActivityIndicator from '../UB3Loader';
import PinGate from '../PinGate';
import { nairaDexStatus, nairaDexQuote, nairaDexBuy, nairaDexOrder } from '../../services/nairaDexService';

const CHAINS = ['solana', 'bsc', 'base'];
const QUICK = [5000, 10000, 20000, 50000];
const PIN_CODES = ['PIN_INVALID', 'PIN_LOCKED', 'PIN_NOT_SET', 'PIN_REQUIRED'];
const naira = (n) => '\u20A6' + Number(n || 0).toLocaleString('en-NG');

export default function NairaBuy({ token, chain = 'solana', onDone }) {
  const { colors } = useTheme();
  const s = getStyles(colors);
  const insets = useSafeAreaInsets();
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [gate, setGate] = useState(false);
  const [pinErr, setPinErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [orderId, setOrderId] = useState(null);
  const [order, setOrder] = useState(null);
  const seq = useRef(0);
  const value = parseInt(amount, 10) || 0;
  // Android: re-opening a popup the instant the PIN box closes can leave it blank, so wait a moment
  const [settling, setSettling] = useState(false);
  const wasGate = useRef(false);
  useEffect(() => {
    if (gate) { wasGate.current = true; return undefined; }
    if (!wasGate.current) return undefined;
    wasGate.current = false;
    setSettling(true);
    const t = setTimeout(() => setSettling(false), 500);
    return () => clearTimeout(t);
  }, [gate]);

  useEffect(() => { nairaDexStatus().then((r) => setEnabled(!!r.enabled)).catch(() => {}); }, []);

  useEffect(() => {
    const id = ++seq.current;
    setQuote(null);
    if (!open || orderId || value < 100) return undefined;
    const t = setTimeout(() => {
      nairaDexQuote(chain, value)
        .then((q) => { if (id === seq.current) { setQuote(q); setError(''); } })
        .catch((e) => { if (id === seq.current) setError(e.message); });
    }, 500);
    return () => clearTimeout(t);
  }, [amount, open, orderId]);

  // follow the order until it ends
  useEffect(() => {
    if (!orderId) return undefined;
    let alive = true;
    let t;
    const poll = () => nairaDexOrder(orderId)
      .then((o) => {
        if (!alive) return;
        setOrder(o);
        if (o.state === 'done' || o.state === 'failed' || o.state === 'check') {
          if (o.state === 'done') Vibration.vibrate([0, 70, 90, 70]);
          if (onDone) onDone();
        } else t = setTimeout(poll, 3000);
      })
      .catch(() => { if (alive) t = setTimeout(poll, 5000); });
    poll();
    return () => { alive = false; clearTimeout(t); };
  }, [orderId]);

  if (!enabled || !token || token.blocked || CHAINS.indexOf(chain) < 0) return null;

  const symbol = String(token.symbol || '').replace('*', '');
  const finished = order && (order.state === 'done' || order.state === 'failed' || order.state === 'check');
  const start = () => {
    // a finished order is cleared; one still running is shown again
    if (finished) { setOrderId(null); setOrder(null); setAmount(''); }
    setError('');
    setOpen(true);
  };

  const onPin = async (pin) => {
    setPinErr('');
    setBusy(true);
    try {
      const r = await nairaDexBuy({ chain, mint: token.mint, amountNgn: value }, pin);
      setGate(false);
      setOrder(null);
      setOrderId(r.orderId);
    } catch (e) {
      if (PIN_CODES.indexOf(e.code) >= 0) { setPinErr(e.code); setBusy(false); return; }
      setGate(false);
      setError(e.message);
    }
    setBusy(false);
  };

  const step = (ok, now, text) => (
    <View style={s.step}>
      {ok ? <Feather name="check-circle" size={20} color="#10B981" /> : now ? <ActivityIndicator size="small" color={colors.violetSoft} /> : <Feather name="circle" size={20} color={colors.border} />}
      <Text style={[s.stepText, !ok && !now && { opacity: 0.45 }]}>{text}</Text>
    </View>
  );

  let body;
  if (orderId) {
    const state = order ? order.state : 'waiting';
    const paid = !!(order && (order.paid || state === 'done'));
    body = (
      <View>
        {step(true, false, 'Naira taken from your balance')}
        {step(paid, !paid && state === 'waiting', 'Dollars arrive in your wallet')}
        {step(state === 'done', paid && (state === 'waiting' || state === 'swapping'), 'Buying ' + symbol)}
        {state === 'done' ? <Text style={s.big}>{(order.got ? Number(order.got).toLocaleString('en-US', { maximumFractionDigits: 6 }) + ' ' : '') + symbol + ' bought'}</Text> : null}
        {state === 'failed' ? <Text style={s.error}>{order.error === 'refunded' || order.error === 'not_paid' ? 'The payment did not go through. Your Naira is back in your balance.' : 'The token was not bought. Your ' + order.asset + ' is safe in your wallet. (' + order.error + ')'}</Text> : null}
        {state === 'check' ? <Text style={s.error}>We are checking this purchase. Look at your wallet before buying again.</Text> : null}
        {!finished ? <Text style={[s.dim, { marginTop: 10 }]}>You can close this. It carries on and you will get a notification.</Text> : null}
        <Pressable onPress={() => setOpen(false)} style={s.plain}><Text style={s.plainText}>{finished ? 'Done' : 'Close'}</Text></Pressable>
      </View>
    );
  } else {
    body = (
      <View>
        <Text style={s.dim}>Amount from your Naira balance</Text>
        <TextInput value={amount} onChangeText={(t) => { setError(''); setAmount(t.replace(/[^0-9]/g, '').slice(0, 8)); }} keyboardType="number-pad" placeholder="0" placeholderTextColor={colors.textSecondary} style={s.input} />
        <View style={s.chips}>
          {QUICK.map((q) => (
            <Pressable key={q} onPress={() => { setError(''); setAmount(String(q)); }} style={s.chip}><Text style={s.chipText}>{naira(q)}</Text></Pressable>
          ))}
        </View>
        {quote ? <Text style={[s.dim, { marginTop: 12, lineHeight: 20 }]}>{'About $' + quote.usd.toFixed(2) + ' of ' + symbol + ' will be bought\nRate ' + naira(quote.ngnPerUsd) + '/$  \u00B7  Network fee $' + quote.feeUsd.toFixed(2) + ' + trade fee'}</Text> : null}
        {error ? <Text style={s.error}>{error}</Text> : null}
        <Pressable disabled={!quote} onPress={() => { setPinErr(''); setGate(true); }} style={{ marginTop: 14, opacity: quote ? 1 : 0.4 }}>
          <LinearGradient colors={['#10B981', '#047857']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.button}>
            <Text style={s.buttonText}>{'Buy ' + symbol}</Text>
          </LinearGradient>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ paddingHorizontal: 16, paddingTop: 8, backgroundColor: colors.bg }}>
      <Pressable onPress={start} style={s.entry}>
        <Text style={s.entryText}>{'\u20A6  Buy with Naira'}</Text>
      </Pressable>
      <Modal visible={open && !gate && !settling} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <KeyboardAvoidingView behavior="padding" style={s.overlay}>
          <Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} />
          <View style={[s.sheet, { paddingBottom: insets.bottom + 18 }]}>
            <View style={s.titleRow}>
              <Text style={s.title}>{'Buy ' + symbol + ' with Naira'}</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={12}><Feather name="x" size={20} color={colors.violetSoft} /></Pressable>
            </View>
            {body}
          </View>
        </KeyboardAvoidingView>
      </Modal>
      <PinGate visible={gate} busy={busy} errorCode={pinErr} onSubmit={onPin} onCancel={() => { setGate(false); setBusy(false); }} />
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  entry: { borderWidth: 1, borderColor: '#10B981', borderRadius: 18, paddingVertical: 12, alignItems: 'center' },
  entryText: { color: '#10B981', fontWeight: '800', fontSize: 15 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { backgroundColor: colors.bgCard, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 18 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  dim: { color: colors.textSecondary, fontSize: 13 },
  input: { fontSize: 34, fontWeight: '800', color: colors.textPrimary, paddingVertical: 6 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingVertical: 8, alignItems: 'center' },
  chipText: { color: colors.textSecondary, fontWeight: '800', fontSize: 12 },
  error: { color: '#F43F5E', marginTop: 10, lineHeight: 19 },
  button: { borderRadius: 20, paddingVertical: 15, alignItems: 'center' },
  buttonText: { color: '#fff', fontWeight: '800', fontSize: 16 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  stepText: { color: colors.textSecondary, fontSize: 15, fontWeight: '700' },
  big: { color: '#10B981', fontSize: 20, fontWeight: '800', marginTop: 12 },
  plain: { marginTop: 16, alignItems: 'center', padding: 10 },
  plainText: { color: colors.violetSoft, fontWeight: '800' },
});
