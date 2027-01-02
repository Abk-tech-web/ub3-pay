import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, Modal, ScrollView, ActivityIndicator, Keyboard, Vibration } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import { useWallet } from '../context/WalletContext';
import PinGate from './PinGate';
import ProcessingOverlay from './ProcessingOverlay';
import { apiPost } from '../services/api';

const PIN_CODES = ['PIN_INVALID', 'PIN_LOCKED', 'PIN_NOT_SET', 'PIN_REQUIRED'];
const CHIPS = [1500, 5000, 10000, 20000];
const naira = (n) => '\u20A6' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const NETS = [
  { key: 'usdt_solana', asset: 'USDT', name: 'Solana' },
  { key: 'usdt_bsc', asset: 'USDT', name: 'BNB Chain' },
  { key: 'usdc_solana', asset: 'USDC', name: 'Solana' },
  { key: 'usdc_base', asset: 'USDC', name: 'Base' },
  { key: 'sol_solana', asset: 'SOL', name: 'Solana' },
  { key: 'bnb_bsc', asset: 'BNB', name: 'BNB Chain' },
];

export default function BuyUsdt({ initialAmount, symbol = 'USDT' }) {
  const nets = NETS.filter((x) => x.asset === symbol);
  const { colors } = useTheme();
  const { portfolio, adjustNgnBalance } = useWallet();
  const balance = Number(portfolio.ngnBalance || 0);
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState('amount');
  const [amount, setAmount] = useState('');
  const [netKey, setNetKey] = useState(nets[0].key);
  const net = nets.find((x) => x.key === netKey) || nets[0];
  const [price, setPrice] = useState(null);
  const [orderId, setOrderId] = useState('');
  const [state, setState] = useState('waiting');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [gate, setGate] = useState(false);
  const [pinErr, setPinErr] = useState('');
  const [keyboard, setKeyboard] = useState(0);
  const [paying, setPaying] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const navigation = useNavigation();
  const order = useRef(null);
  const shown = useRef(false);
  const session = useRef(0);
  const [received, setReceived] = useState(null);
  const [free, setFree] = useState(null);
  useEffect(() => {
    if (open) apiPost('/buy-usdt/free-left', {}).then(setFree).catch(() => {});
  }, [open, stage, paying]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  useEffect(() => {
    if (stage !== 'progress' || paying || !orderId || state === 'completed') return undefined;
    const t = setInterval(() => { apiPost('/buy-usdt/status', { orderId: orderId }).then((r) => { if (r.status === 'completed' || r.status === 'kept') setReceived(r); setState(r.status); }).catch(() => {}); }, 3000);
    return () => clearInterval(t);
  }, [stage, paying, orderId, state]);

  const total = price ? price.amountNgn + price.sendFee : 0;
  const short = price ? total > balance : false;

  const reset = () => { order.current = null; shown.current = false; setReceived(null); setStage('amount'); setAmount(''); setPrice(null); setOrderId(''); setState('waiting'); setErr(''); };
  // whole naira from the swap page: "2,800.90" -> 2800
  const typedNaira = () => Math.floor(parseFloat(String(initialAmount || '').replace(/,/g, '')) || 0);
  const start = () => {
    setOpen(true);
    const n = typedNaira();
    if (n > 0 && stage !== 'progress') { setStage('amount'); setAmount(String(n)); if (nets.length === 1) review(n); }
  };

  // closing forgets everything, unless money has already been sent and we are waiting for the USDT
  const close = () => {
    setOpen(false);
    if (stage !== 'progress' || state === 'completed') {
      session.current += 1;
      setBusy(false);
      reset();
    }
  };

  // "UB3 fee: NGN 28\nNetwork fee: $0.20" -> one entry per fee
  const feeRows = String((price && price.feeLabel) || '').replace(/NGN /g, '\u20A6').split('\n').map((line) => {
    const i = line.indexOf(': ');
    return i < 0 ? { label: 'Fees', value: line } : { label: line.slice(0, i), value: line.slice(i + 2) };
  });

  // success: the same tick, sound and receipt as the other payments
  const finish = async () => {
    setOpen(false);
    setCelebrate(true);
    Vibration.vibrate([0, 70, 90, 70]);
    await new Promise((r) => setTimeout(r, 1300));
    navigation.navigate('TransactionReceipt', {
      amountPrefix: '+ ',
      amount: (received && received.actual ? '' : 'About ') + (received ? received.usdt : price.usdt) + ' ' + net.asset,
      topRightLabel: 'Buy ' + net.asset,
      topRightIcon: 'swap-horizontal-outline',
      rows: [
        { label: 'Type', value: 'Buy ' + net.asset },
        { label: 'Paid', value: naira(total) },
        { label: 'Receiving', value: (received && received.actual ? '' : 'About ') + (received ? received.usdt : price.usdt) + ' ' + net.asset },
        { label: 'Network', value: net.name },
        ...feeRows,
      ],
      date: new Date().toISOString(),
      status: 'success',
    });
    setTimeout(() => { setCelebrate(false); reset(); }, 700);
  };

  useEffect(() => {
    if (open && stage === 'progress' && state === 'completed' && price && !shown.current) {
      shown.current = true;
      finish();
    }
  }, [open, stage, state]);

  // start preparing the order while the PIN is being typed
  const prepare = () => {
    if (!order.current) {
      order.current = apiPost('/buy-usdt/create', { amountNgn: price.amountNgn, net: netKey });
      order.current.catch(() => {});
    }
    return order.current;
  };

  const review = async (typed) => {
    // the Continue button passes a press event, not a number
    const value = typeof typed === 'number' ? typed : Number(amount);
    Keyboard.dismiss();
    setBusy(true);
    setErr('');
    try {
      const mine = session.current;
      const p = await apiPost('/buy-usdt/quote', { amountNgn: value, net: netKey });
      if (mine !== session.current) return;
      setPrice(p);
      order.current = null;
      setOrderId('');
      setStage('review');
    } catch (e) { setErr((e && (e.message || e.code)) || 'Please try again.'); }
    setBusy(false);
  };

  const pay = async (pin) => {
    setPinErr('');
    setErr('');
    setGate(false);
    setPaying(true);
    setState('waiting');
    setStage('progress');
    try {
      const o = await prepare();
      setOrderId(o.orderId);
      await apiPost('/buy-usdt/pay-from-balance', { orderId: o.orderId, pin: pin });
      if (adjustNgnBalance) adjustNgnBalance(-total);
      setPaying(false);
    } catch (e) {
      const c = (e && (e.code || e.message)) || '';
      setPaying(false);
      setStage('review');
      if (PIN_CODES.indexOf(c) >= 0) {
        setGate(true);
        setTimeout(() => setPinErr(c), 150);
      } else {
        order.current = null;
        setOrderId('');
        setErr(c || 'Payment failed. Please try again.');
      }
    }
  };

  const s = {
    label: { color: colors.textSecondary, fontSize: 13 },
    value: { color: colors.textPrimary, fontSize: 14, fontWeight: '700', flexShrink: 1, textAlign: 'right', marginLeft: 12 },
    card: { borderWidth: 1, borderColor: colors.border, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 6, marginTop: 14 },
    title: { color: colors.textPrimary, fontSize: 19, fontWeight: '800' },
  };
  const row = (label, value, last) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 11, borderBottomWidth: last ? 0 : 1, borderBottomColor: colors.border }}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.value}>{value}</Text>
    </View>
  );
  const button = (label, onPress, disabled) => (
    <Pressable disabled={busy || disabled} onPress={onPress} style={({ pressed }) => [{ marginTop: 18, borderRadius: 18, overflow: 'hidden', opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }]}>
      <LinearGradient colors={['#8b5cf6', '#5b21b6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingVertical: 17, alignItems: 'center' }}>
        {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>{label}</Text>}
      </LinearGradient>
    </Pressable>
  );
  const hero = (top, big, bottom) => (
    <LinearGradient colors={['#2a1260', '#5b21b6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 24, padding: 22, alignItems: 'center', marginTop: 16 }}>
      <Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700', letterSpacing: 1.2 }}>{top}</Text>
      <Text style={{ color: '#fff', fontSize: 34, fontWeight: '900', marginTop: 8 }} numberOfLines={1} adjustsFontSizeToFit>{big}</Text>
      <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 13, marginTop: 6 }}>{bottom}</Text>
    </LinearGradient>
  );
  const step = (done, active, label) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11 }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? '#16a34a' : 'transparent', borderWidth: done ? 0 : 2, borderColor: active ? colors.violet : colors.border }}>
        {done ? <Feather name="check" size={16} color="#fff" /> : active ? <ActivityIndicator size="small" color={colors.violet} /> : null}
      </View>
      <Text style={{ color: done || active ? colors.textPrimary : colors.textSecondary, fontSize: 14, fontWeight: done || active ? '700' : '500', marginLeft: 12, flex: 1 }}>{label}</Text>
    </View>
  );

  const done = state === 'completed';
  return (
    <View>
      {button('Pay from UB3 Pay balance', start)}
      <Modal visible={open && !gate} transparent animationType="slide" onRequestClose={close}>
        <View style={{ flex: 1, backgroundColor: 'rgba(10,4,30,0.6)', justifyContent: 'flex-end', paddingBottom: keyboard }}>
          <ScrollView style={{ maxHeight: '90%', flexGrow: 0, backgroundColor: colors.bgCard, borderTopLeftRadius: 30, borderTopRightRadius: 30 }} contentContainerStyle={{ padding: 22, paddingBottom: 34 }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              {stage === 'review' ? (
                <Pressable onPress={() => { setStage('amount'); setErr(''); }} hitSlop={12}><Feather name="arrow-left" size={22} color={colors.textPrimary} /></Pressable>
              ) : <View style={{ width: 22 }} />}
              <Text style={s.title}>{stage === 'review' ? 'Confirm purchase' : stage === 'progress' ? (done ? 'Purchase complete' : 'Processing') : 'Buy ' + net.asset}</Text>
              <Pressable onPress={close} hitSlop={12}><Feather name="x" size={22} color={colors.textSecondary} /></Pressable>
            </View>

            {net.asset !== 'BNB' && stage !== 'progress' ? (
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', marginTop: 12, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(22,163,74,0.45)', backgroundColor: 'rgba(22,163,74,0.10)' }}>
                    <Feather name="gift" size={18} color="#16a34a" style={{ marginTop: 1, marginRight: 10 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.textPrimary, fontSize: 13, fontWeight: '800' }}>{!free ? '3 free buys every day' : free.left > 0 ? free.left + ' of ' + free.of + ' free buys left today' : 'Free buys used up for today'}</Text>
                      <Text style={{ color: colors.textSecondary, fontSize: 12, lineHeight: 17, marginTop: 3 }}>
                        {(free && free.left <= 0 ? 'The normal $0.20 network fee applies. You get new free buys after midnight.' : 'Zero network fee on buys up to $10, half fee up to $20. After your free buys, the normal $0.20 fee applies.') + (net.asset === 'SOL' ? ' The swap fee still applies to SOL.' : '')}
                      </Text>
                    </View>
                  </View>
                ) : null}
            {stage === 'amount' ? (
              <View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 18 }}>
                  {nets.map((x) => (
                    <Pressable key={x.key} onPress={() => { setNetKey(x.key); setErr(''); }} style={{ width: '48%', marginHorizontal: '1%', marginBottom: 8, paddingVertical: 10, borderRadius: 14, alignItems: 'center', borderWidth: 1, borderColor: netKey === x.key ? colors.violet : colors.border, backgroundColor: netKey === x.key ? colors.violet : 'transparent' }}>
                      <Text style={{ color: netKey === x.key ? '#fff' : colors.textPrimary, fontSize: 13, fontWeight: '800' }}>{x.asset}</Text>
                      <Text style={{ color: netKey === x.key ? 'rgba(255,255,255,0.8)' : colors.textSecondary, fontSize: 11 }}>{x.name}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 26 }}>
                  <Text style={{ color: colors.textSecondary, fontSize: 30, fontWeight: '700', marginRight: 6 }}>{'\u20A6'}</Text>
                  <TextInput value={amount} onChangeText={(v) => { setAmount(v.replace(/[^0-9]/g, '')); setErr(''); }} keyboardType="number-pad" placeholder="1500" placeholderTextColor={colors.textSecondary}
                    style={{ fontSize: 46, fontWeight: '900', color: colors.textPrimary, minWidth: 110, textAlign: 'center', padding: 0 }} />
                </View>
                <Text style={[s.label, { textAlign: 'center', marginTop: 8 }]}>Balance: {naira(balance)}</Text>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 }}>
                  {CHIPS.map((c) => (
                    <Pressable key={c} onPress={() => { setAmount(String(c)); setErr(''); }} style={{ flex: 1, marginHorizontal: 3, paddingVertical: 10, borderRadius: 14, alignItems: 'center', borderWidth: 1, borderColor: amount === String(c) ? colors.violet : colors.border, backgroundColor: amount === String(c) ? colors.violet : 'transparent' }}>
                      <Text style={{ color: amount === String(c) ? '#fff' : colors.textPrimary, fontSize: 12, fontWeight: '700' }}>{naira(c)}</Text>
                    </Pressable>
                  ))}
                </View>
                {button('Continue', review, !amount)}
              </View>
            ) : null}

            {stage === 'review' && price ? (
              <View>
                {hero('YOU GET ABOUT', price.usdt + ' ' + net.asset, 'on ' + net.name)}
                <View style={s.card}>
                  {row('Rate', '$1 = ' + naira(price.ngnPerUsd))}
                  {row('Amount', naira(price.amountNgn))}
                  <View style={{ paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                    <Text style={[s.label, { fontWeight: '700' }]}>Fees (included)</Text>
                    {feeRows.map((x) => (
                      <View key={x.label} style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 10, paddingLeft: 12 }}>
                        <Text style={s.label}>{x.label}</Text>
                        <Text style={[s.value, { fontWeight: '600' }]}>{x.value}</Text>
                      </View>
                    ))}
                  </View>
                  {row('Total from balance', naira(total), true)}
                </View>
                <Text style={[s.label, { textAlign: 'center', marginTop: 12, color: short ? '#ef4444' : colors.textSecondary }]}>{short ? 'Not enough balance. You have ' + naira(balance) : 'Balance: ' + naira(balance)}</Text>
                {button('Pay from UB3 Pay balance', () => { setPinErr(''); setErr(''); prepare(); setGate(true); }, short)}
              </View>
            ) : null}

            {stage === 'progress' && price ? (
              <View>
                {hero(done ? 'ON THE WAY TO YOUR WALLET' : 'YOU ARE BUYING', (received ? received.usdt : price.usdt) + ' ' + net.asset, naira(total) + ' from your balance')}
                <View style={[s.card, { paddingVertical: 8 }]}>
                  {step(!paying, paying, paying ? 'Paying from your UB3 Pay balance' : 'Paid from your UB3 Pay balance')}
                  {step(state === 'processing' || done, !paying && state === 'waiting', 'Confirming payment')}
                  {step(done, state === 'processing', 'Sending ' + net.asset + ' to your ' + net.name + ' wallet')}
                </View>
                {state === 'kept' ? <Text style={[s.label, { marginTop: 12, textAlign: 'center', color: '#f59e0b' }]}>The swap did not go through. Your money is safe in your wallet as a stablecoin. Swap it on the Swap page.</Text> : null}
                {state === 'review' ? <Text style={[s.label, { marginTop: 12, textAlign: 'center', color: '#f59e0b' }]}>This purchase is being reviewed. Support will help you.</Text> : null}
                {!done && state !== 'review' && state !== 'kept' ? <Text style={[s.label, { marginTop: 12, textAlign: 'center' }]}>You can close this. We will notify you.</Text> : null}
                {button('Close', close)}
              </View>
            ) : null}

            {err ? <Text style={{ color: '#ef4444', fontSize: 13, textAlign: 'center', marginTop: 12 }}>{err}</Text> : null}
          </ScrollView>
        </View>
      </Modal>
      <PinGate visible={gate} busy={false} errorCode={pinErr} onSubmit={pay} onCancel={() => setGate(false)} />
      <ProcessingOverlay visible={celebrate} phase="success" title="Purchase successful" />
    </View>
  );
}
