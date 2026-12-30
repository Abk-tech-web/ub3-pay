import React, { useEffect, useState } from 'react';
import { Keyboard, View, Text, TextInput, Pressable, Modal, ScrollView, ActivityIndicator } from 'react-native';
import { apiPost } from '../services/api';

export default function BuyUsdt({ colors, initialAmount }) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [price, setPrice] = useState(null);
  const [order, setOrder] = useState(null);
  const [state, setState] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [pin, setPin] = useState('');
  const [askPin, setAskPin] = useState(false);
  const [paid, setPaid] = useState(false);
  const [keyboard, setKeyboard] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(0));
    return () => { show.remove(); hide.remove(); };
  }, []);

  const call = async (path, body, done) => {
    setBusy(true);
    setErr('');
    try { done(await apiPost(path, body)); } catch (e) { setErr((e && (e.message || e.code)) || 'Please try again.'); }
    setBusy(false);
  };

  useEffect(() => {
    if (!order) return undefined;
    const t = setInterval(() => { apiPost('/buy-usdt/status', { orderId: order.orderId }).then((r) => setState(r.status)).catch(() => {}); }, 8000);
    return () => clearInterval(t);
  }, [order]);

  const text = { color: '#111827', fontSize: 15, marginTop: 8 };
  const dim = { color: '#6b7280', fontSize: 13, marginTop: 14 };
  const button = (label, onPress) => (
    <Pressable disabled={busy} onPress={onPress} style={{ backgroundColor: colors.violet, borderRadius: 16, padding: 15, alignItems: 'center', marginTop: 16, opacity: busy ? 0.6 : 1 }}>
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={{ color: '#fff', fontSize: 15, fontWeight: '700' }}>{label}</Text>}
    </Pressable>
  );
  const note = state === 'completed' ? 'Payment received. Your USDT is on the way to your BNB Chain wallet.'
    : state === 'processing' ? 'Payment received, processing...'
    : state === 'review' ? 'This purchase is being reviewed. Support will help you.'
    : 'Waiting for your transfer. This updates by itself.';

  return (
    <View>
      {button('Buy USDT by bank transfer', () => { setAmount(initialAmount || amount); setOpen(true); })}
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end', paddingBottom: keyboard }}>
          <ScrollView style={{ maxHeight: '85%', flexGrow: 0, backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28 }} contentContainerStyle={{ padding: 22, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
            <Text style={{ color: '#111827', fontSize: 20, fontWeight: '800' }}>Buy USDT (BNB Chain)</Text>
            {!order ? (
              <View>
                <Text style={dim}>Amount in Naira</Text>
                <TextInput value={amount} onChangeText={(v) => { setAmount(v.replace(/[^0-9]/g, '')); setPrice(null); }} keyboardType="number-pad" placeholder="1500" placeholderTextColor="#9ca3af"
                  style={{ borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 14, padding: 14, fontSize: 22, color: '#111827', marginTop: 6 }} />
                {price ? (
                  <View>
                    <Text style={text}>You get about {price.usdt} USDT</Text>
                    <Text style={text}>Rate: NGN {price.ngnPerUsd} per $1</Text>
                    <Text style={text}>Fee: {price.feeLabel}</Text>
                  </View>
                ) : null}
                {price ? button('Get account number', () => call('/buy-usdt/create', { amountNgn: Number(amount) }, (r) => { setState('waiting'); setPaid(false); setAskPin(false); setPin(''); setOrder(r); }))
                  : button('See price', () => call('/buy-usdt/quote', { amountNgn: Number(amount) }, setPrice))}
              </View>
            ) : (
              <View>
                <Text style={dim}>Send exactly, one time only</Text>
                <Text selectable style={{ color: '#111827', fontSize: 28, fontWeight: '800' }}>NGN {order.payNgn}</Text>
                <Text style={dim}>Bank</Text>
                <Text selectable style={text}>{order.bankName}</Text>
                <Text style={dim}>Account number</Text>
                <Text selectable style={{ color: '#111827', fontSize: 26, fontWeight: '800' }}>{order.accountNumber}</Text>
                <Text style={dim}>Account name</Text>
                <Text selectable style={text}>{order.accountName}</Text>
                <Text style={[text, { color: colors.violet, marginTop: 18 }]}>{paid && state === 'waiting' ? 'Paid from your balance. Waiting for confirmation, do not send again.' : note}</Text>
                {!paid && state === 'waiting' && order.balanceFee !== null && order.balanceFee !== undefined ? (
                  <View>
                    {askPin ? (
                      <View>
                        <Text style={dim}>NGN {order.payNgn} + NGN {order.balanceFee} fee. Enter your PIN.</Text>
                        <TextInput value={pin} onChangeText={(v) => setPin(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" secureTextEntry maxLength={6}
                          style={{ borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 14, padding: 14, fontSize: 22, color: '#111827', marginTop: 6 }} />
                        {button('Confirm payment', () => call('/buy-usdt/pay-from-balance', { orderId: order.orderId, pin: pin }, () => { setPaid(true); setAskPin(false); setPin(''); }))}
                      </View>
                    ) : button('Pay from my UB3 Pay balance', () => setAskPin(true))}
                  </View>
                ) : null}
                {state === 'completed' ? button('Buy again', () => { setOrder(null); setPrice(null); setAmount(''); }) : null}
              </View>
            )}
            {err ? <Text style={[text, { color: '#dc2626' }]}>{err}</Text> : null}
            <Pressable onPress={() => setOpen(false)} style={{ alignItems: 'center', marginTop: 16 }}><Text style={{ color: '#6b7280', fontSize: 14 }}>Close</Text></Pressable>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}
