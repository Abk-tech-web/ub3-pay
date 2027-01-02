// Buy with Naira, inside the Buy sheet: NGN -> token. No PIN; shows "Submitted" as soon as the Naira is paid.
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, Vibration } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import ActivityIndicator from '../UB3Loader';
import { nairaDexQuote, nairaDexBuy, nairaDexOrder } from '../../services/nairaDexService';
import { Coin, num, UP, DOWN, GOLD } from './kit';
import { Burst } from './live';
import { Shimmer } from './trade';
import AmountInput from './AmountInput';

const QUICK = [[5000, '\u20A65k'], [10000, '\u20A610k'], [15000, '\u20A615k'], [50000, '\u20A650k']];
const KEYS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['00', '0', 'del']];
const naira = (n) => '\u20A6' + Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 });

export default function NairaPane({ token, chain, slippageBps, balance, ui, onClose, onDone }) {
  const { p, styles, Card, Key } = ui;
  const [amount, setAmount] = useState('');
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(null);
  const [order, setOrder] = useState(null);
  const seq = useRef(0);
  const tooSmall = value > 0 && value < 5000;
  const otherPair = chain === 'bsc' ? 'USDT, USDC or BNB pair (minimum $2)' : chain === 'base' ? 'USDC or ETH pair (minimum $1)' : 'SOL, USDC or USDT pair (minimum $0.50)';
  const busy = useRef(false);
  const value = parseInt(amount, 10) || 0;
  const symbol = String(token.symbol || '').replace('*', '');
  const over = balance != null && value > balance;
  const tokens = quote && token.usdPrice > 0 ? quote.usd / token.usdPrice : 0;
  const pairPrice = quote && token.usdPrice > 0 ? token.usdPrice * quote.ngnPerUsd : 0;

  useEffect(() => {
    const id = ++seq.current;
    setQuote(null);
    if (sent || value < 5000 || over) { setLoading(false); return undefined; }
    setLoading(true);
    const t = setTimeout(() => {
      nairaDexQuote(chain, value)
        .then((q) => { if (id === seq.current) { setQuote(q); setError(''); setLoading(false); } })
        .catch((e) => { if (id === seq.current) { setError(e.message); setLoading(false); } });
    }, 300);
    return () => clearTimeout(t);
  }, [amount, over, sent]);

  // while this stays open, say when the token has arrived
  useEffect(() => {
    if (!sent) return undefined;
    let alive = true;
    let t;
    const poll = () => nairaDexOrder(sent.orderId)
      .then((o) => {
        if (!alive) return;
        setOrder(o);
        if (o.state === 'done' || o.state === 'failed' || o.state === 'check') {
          if (o.state === 'done') Vibration.vibrate([0, 70, 90, 70]);
          if (onDone) onDone();
        } else t = setTimeout(poll, 2500);
      })
      .catch(() => { if (alive) t = setTimeout(poll, 5000); });
    poll();
    return () => { alive = false; clearTimeout(t); };
  }, [sent]);

  const type = (next) => { setError(''); setAmount(next.replace(/^0+/, '').slice(0, 8)); };
  const press = (k) => {
    Vibration.vibrate(8);
    if (k === 'clear') return type('');
    if (k === 'del') return type(amount.slice(0, -1));
    return type(amount + k);
  };
  const part = (f) => { Vibration.vibrate(8); if (balance > 0) type(String(Math.floor(balance * f))); else setError('Your Naira balance is empty.'); };

  const submit = async () => {
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    setError('');
    try {
      const r = await nairaDexBuy({ chain, mint: token.mint, amountNgn: value, slippageBps });
      Vibration.vibrate([0, 70, 90, 70]);
      setSent({ orderId: r.orderId, paid: value, tokens });
    } catch (e) { setError(e.message); }
    busy.current = false;
    setSending(false);
  };

  if (sent) {
    const state = order ? order.state : 'waiting';
    const bad = state === 'failed' || state === 'check';
    const got = state === 'done' && order.got ? num(Number(order.got)) : sent.tokens ? num(sent.tokens) : '';
    const why = state === 'check' ? 'We are checking this purchase. Look at your wallet before buying again.'
      : order && (order.error === 'refunded' || order.error === 'not_paid') ? 'The payment did not go through. Your Naira is back in your balance.'
        : state === 'failed' ? symbol + ' was not bought. Your ' + order.asset + ' is safe in your wallet. (' + order.error + ')' : '';
    return (
      <View style={{ alignItems: 'center', paddingTop: 14 }}>
        <Burst color={bad ? DOWN : p.accent}>
          <View style={[styles.seal, bad && { borderColor: DOWN }]}><Feather name={bad ? 'alert-triangle' : 'check'} size={30} color={bad ? DOWN : p.accent} /></View>
        </Burst>
        <Text style={styles.received}>{bad ? 'Not completed' : state === 'done' ? symbol + ' bought' : 'Submitted'}</Text>
        {bad ? <Text style={[styles.dim, { textAlign: 'center', color: DOWN, lineHeight: 19, paddingHorizontal: 12 }]}>{why}</Text> : (
          <Text style={[styles.dim, { textAlign: 'center', lineHeight: 19, paddingHorizontal: 12 }]}>
            {naira(sent.paid) + ' paid. ' + (got ? (state === 'done' ? 'You received ' : 'About ') + got + ' ' + symbol + '. ' : '') + (state === 'done' ? '' : 'It confirms on its own and you get a notification.')}
          </Text>
        )}
        <Pressable onPress={onClose} style={[styles.button, { alignSelf: 'stretch', backgroundColor: p.colors.violet, marginTop: 20 }]}>
          <Text style={styles.buttonText}>Done</Text>
        </Pressable>
      </View>
    );
  }

  const ready = !!quote && !loading && !over && !sending;
  const chips = (items, on) => (
    <View style={styles.chipRow}>
      {items.map(([k, l]) => (
        <Pressable key={l} onPress={() => on(k)} style={({ pressed }) => [styles.qchip, pressed && { transform: [{ scale: 0.95 }] }]}>
          <Text style={styles.qchipText}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );

  return (
    <View>
      <View style={[styles.payRow, { marginTop: 12 }]}>
        <Text style={styles.lineValue}>{symbol + ' / NGN'}</Text>
        <Text style={[styles.lineValue, { color: p.accent }]}>{pairPrice ? naira(pairPrice < 1 ? Number(pairPrice.toPrecision(4)) : pairPrice) : 'Naira pair'}</Text>
      </View>
      <Text style={[styles.dim, { marginTop: 12, lineHeight: 18 }]}>{'Naira buys take about 30 seconds to execute. For a quick buy, we recommend the other pairs.'}</Text>
      <Text style={[styles.dim, { marginTop: 10 }]}>Quick buy</Text>
      {chips(QUICK, (q) => { Vibration.vibrate(8); type(String(q)); })}
      <Card p={p} active={false}>
        <View style={styles.cardHead}><Text style={styles.dim}>You pay</Text><Text style={styles.dim}>{balance != null ? 'Balance ' + naira(balance) : ''}</Text></View>
        <View style={styles.cardMain}>
          <View style={styles.coinChip}>
            <LinearGradient colors={['#10B981', '#047857']} style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontWeight: '900', fontSize: 15 }}>{'\u20A6'}</Text></LinearGradient>
            <Text style={styles.coinText}>NGN</Text>
          </View>
          <AmountInput show={value ? value.toLocaleString('en-NG') : '0'} raw={amount} decimal={false} auto reveal={ui.reveal} accent={p.colors.violet}
            style={[styles.amount, over && { color: DOWN }, !amount && { color: p.sub }]} onType={(t) => type(String(t).replace(/[^0-9]/g, ''))} />
        </View>
        {chips([[0.25, '25%'], [0.5, '50%'], [1, 'Max']], part)}
        <View style={styles.midRow}>
          <View style={styles.hairFlex} />
          <View style={[styles.arrow, { borderColor: 'rgba(255,255,255,0.16)' }]}><Feather name="arrow-down" size={15} color={GOLD} /></View>
          <View style={styles.hairFlex} />
        </View>
        <View style={styles.cardHead}><Text style={styles.dim}>You get, about</Text><Text style={styles.dim}>{quote ? '\u2248 $' + quote.usd.toFixed(2) : ''}</Text></View>
        <View style={styles.cardMain}>
          <View style={styles.coinChip}><Coin token={token} size={28} /><Text style={styles.coinText}>{symbol}</Text></View>
          <View style={{ flex: 1, minHeight: 40, justifyContent: 'center' }}>
            {loading ? <View style={{ alignItems: 'flex-end' }}><ActivityIndicator color={p.colors.violet} /></View>
              : <Text style={[styles.amount, { color: tokens ? p.accent : p.sub }]} numberOfLines={1} adjustsFontSizeToFit>{tokens ? num(tokens) : '0'}</Text>}
          </View>
        </View>
      </Card>
      <View style={styles.slip}>
        {quote ? (
          <View>
            <View style={styles.line}><Text style={styles.dim}>Rate</Text><Text style={styles.lineValue}>{naira(quote.ngnPerUsd) + ' / $'}</Text></View>
            <View style={styles.line}><Text style={styles.dim}>Network fee</Text><Text style={styles.lineValue}>{quote.sub ? 'Trade fee only' : '$' + quote.feeUsd.toFixed(2) + ' + trade fee'}</Text></View>
            <View style={styles.line}><Text style={styles.dim}>Slippage</Text><Text style={styles.lineValue}>{(slippageBps / 100) + '%'}</Text></View>
            {quote.sub ? <Text style={[styles.dim, { textAlign: 'center', paddingTop: 6 }]}>{'When you sell this token, you pay $' + quote.sellFee.toFixed(2) + ' (or the trade fee if higher).'}</Text> : null}
          </View>
        ) : null}
        <Text style={[styles.dim, { textAlign: 'center', paddingVertical: 6 }, (error || over) && { color: DOWN }, quote && !error && { display: 'none' }]}>
          {tooSmall ? 'The Naira minimum is \u20A65,000. For less, use the ' + otherPair + '.' : over ? 'Not enough Naira' : error || (loading ? 'Getting the price' : 'Tap a quick amount or type one. Minimum \u20A65,000.')}
        </Text>
      </View>
      <View style={[{ marginTop: 8 }, !!ui.typing && { display: 'none' }]}>
        {KEYS.map((row) => (
          <View key={row.join('')} style={styles.keyRow}>
            {row.map((k) => <Key key={k} k={k} p={p} onPress={press} onLong={() => press('clear')} />)}
          </View>
        ))}
      </View>
      <Pressable disabled={!ready} onPress={submit} style={({ pressed }) => [{ marginTop: 10, opacity: ready || sending ? 1 : 0.4, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <LinearGradient colors={[UP, '#047857']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.button}>
          {ready ? <Shimmer radius={22} /> : null}
          <Text style={styles.buttonText}>{sending ? 'Paying...' : 'Buy ' + symbol + ' with Naira'}</Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}
