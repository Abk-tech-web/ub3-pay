// Sell for Naira, inside the Sell sheet: token -> NGN balance.
import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, Vibration } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import ActivityIndicator from '../UB3Loader';
import { nairaDexSellQuote, nairaDexSell, nairaDexSellOrder } from '../../services/nairaDexService';
import { Coin, num, DOWN } from './kit';
import { Burst } from './live';
import { Shimmer } from './trade';
import AmountInput from './AmountInput';
import PnlShare from './PnlCard';
import { lastSale, waitForSale } from './salePnl';

const naira = (n) => '\u20A6' + Number(n || 0).toLocaleString('en-NG', { maximumFractionDigits: 2 });

export default function NairaSellPane({ token, chain, holding, slippageBps, ui, onClose, onDone }) {
  const { p, styles, Card } = ui;
  const [part, setPart] = useState(0);
  const [typed, setTyped] = useState('');
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(null);
  const [order, setOrder] = useState(null);
  const [card, setCard] = useState(null);
  const seq = useRef(0);
  const busy = useRef(false);
  const symbol = String(token.symbol || '').replace('*', '');
  const amount = part === 1 ? 'max' : part ? String(Math.floor(holding * part * 1e6) / 1e6) : typed;
  const shown = part ? (part === 1 ? holding : Number(amount)) : Number(typed) || 0;

  useEffect(() => {
    const id = ++seq.current;
    setQuote(null);
    setError('');
    if (sent || !(shown > 0)) { setLoading(false); return undefined; }
    if (!part && shown > holding) { setError('That is more than you hold.'); setLoading(false); return undefined; }
    setLoading(true);
    const t = setTimeout(() => {
      nairaDexSellQuote({ chain, mint: token.mint, amount, slippageBps })
        .then((q) => { if (id === seq.current) { setQuote(q); setLoading(false); } })
        .catch((e) => { if (id === seq.current) { setError(e.message); setLoading(false); } });
    }, part ? 0 : 500);
    return () => clearTimeout(t);
  }, [part, typed, slippageBps, sent]);

  useEffect(() => {
    if (!sent) return undefined;
    let alive = true;
    let t;
    const poll = () => nairaDexSellOrder(sent.orderId)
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

  const submit = async () => {
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    setError('');
    try {
      const soldBefore = lastSale(chain, token.mint);
      const r = await nairaDexSell({ chain, mint: token.mint, amount, slippageBps });
      waitForSale(chain, token.mint, soldBefore).then((c) => { if (c) setCard(c); });
      Vibration.vibrate([0, 70, 90, 70]);
      setSent(r);
    } catch (e) { setError(e.message); }
    busy.current = false;
    setSending(false);
  };

  if (sent) {
    const state = order ? order.state : 'selling';
    const bad = state === 'failed' || state === 'check';
    const why = state === 'check' ? 'We are checking this sale. Look at your wallet and Naira balance before selling again.'
      : order && order.error === 'kept_usdt' ? symbol + ' was sold, but the Naira step did not go through. Your USDT is safe in your wallet. Swap it to Naira from the Swap page.'
        : state === 'failed' ? symbol + ' was not sold.' : '';
    return (
      <View style={{ alignItems: 'center', paddingTop: 14 }}>
        <Burst color={bad ? DOWN : p.accent}>
          <View style={[styles.seal, bad && { borderColor: DOWN }]}><Feather name={bad ? 'alert-triangle' : 'check'} size={30} color={bad ? DOWN : p.accent} /></View>
        </Burst>
        <Text style={styles.received}>{bad ? 'Not completed' : state === 'done' ? naira(order.ngn) : 'Submitted'}</Text>
        <Text style={[styles.dim, { textAlign: 'center', lineHeight: 19, paddingHorizontal: 12 }, bad && { color: DOWN }]}>
          {bad ? why : state === 'done' ? 'Added to your Naira balance.' : 'About ' + naira(sent.ngn) + ' is coming to your Naira balance. It confirms on its own.'}
        </Text>
        {card ? <View style={{ alignSelf: 'stretch', marginTop: 16 }}><PnlShare card={card} /></View> : null}
        <Pressable onPress={onClose} style={[styles.button, { alignSelf: 'stretch', backgroundColor: p.colors.violet, marginTop: 20 }]}>
          <Text style={styles.buttonText}>Done</Text>
        </Pressable>
      </View>
    );
  }

  const ready = !!quote && !loading && !sending;
  return (
    <View>
      <Card p={p} active={false}>
        <View style={styles.cardHead}><Text style={styles.dim}>You sell</Text><Text style={styles.dim}>{'Holding ' + num(holding) + ' ' + symbol}</Text></View>
        <View style={styles.cardMain}>
          <View style={styles.coinChip}><Coin token={token} size={28} /><Text style={styles.coinText}>{symbol}</Text></View>
          <AmountInput show={part ? num(shown) : typed || '0'} raw={part ? '' : typed} reveal={ui.reveal} accent={p.colors.violet}
            style={[styles.amount, !shown && { color: p.sub }]}
            onType={(t) => {
              const bits = String(t).replace(/,/g, '.').replace(/[^0-9.]/g, '').split('.');
              const v = bits.length > 1 ? (bits[0] || '0') + '.' + bits.slice(1).join('').slice(0, 6) : bits[0];
              setPart(0);
              setTyped(v.replace(/^0+(?=\d)/, '').slice(0, 15));
            }} />
        </View>
        <View style={styles.chipRow}>
          {[[0.25, '25%'], [0.5, '50%'], [1, 'All']].map(([k, l]) => (
            <Pressable key={l} onPress={() => { Vibration.vibrate(8); if (holding > 0) { setTyped(''); setPart(k); } else setError('You have no ' + symbol + ' to sell.'); }} style={[styles.qchip, part === k && styles.qchipOn]}>
              <Text style={styles.qchipText}>{l}</Text>
            </Pressable>
          ))}
        </View>
        <View style={[styles.cardHead, { marginTop: 18 }]}><Text style={styles.dim}>You get, about</Text><Text style={styles.dim}>{quote ? '\u2248 $' + quote.usdt.toFixed(2) : ''}</Text></View>
        <View style={{ minHeight: 44, justifyContent: 'center', marginTop: 6 }}>
          {loading ? <View style={{ alignItems: 'flex-end' }}><ActivityIndicator color={p.colors.violet} /></View>
            : <Text style={[styles.amount, { color: quote ? p.accent : p.sub }]} numberOfLines={1} adjustsFontSizeToFit>{naira(quote ? quote.ngn : 0)}</Text>}
        </View>
      </Card>
      <View style={styles.slip}>
        {quote ? (
          <View>
            <View style={styles.line}><Text style={styles.dim}>Rate</Text><Text style={styles.lineValue}>{naira(quote.ngnPerUsd) + ' / $'}</Text></View>
            <View style={styles.line}><Text style={styles.dim}>Naira fee</Text><Text style={styles.lineValue}>{quote.feePct + '% + trade fee'}</Text></View>
            {quote.paidBack ? <View style={styles.line}><Text style={styles.dim}>Naira buy fee</Text><Text style={styles.lineValue}>{'$' + quote.paidBack.toFixed(2)}</Text></View> : null}
          </View>
        ) : <Text style={[styles.dim, { textAlign: 'center', paddingVertical: 6 }, error && { color: DOWN }]}>{error || (loading ? 'Getting the price' : 'Choose how much to sell.')}</Text>}
        {quote && error ? <Text style={[styles.dim, { color: DOWN, textAlign: 'center' }]}>{error}</Text> : null}
      </View>
      <Pressable disabled={!ready} onPress={submit} style={({ pressed }) => [{ marginTop: 12, opacity: ready || sending ? 1 : 0.4, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
        <LinearGradient colors={[DOWN, '#BE123C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.button}>
          {ready ? <Shimmer radius={22} /> : null}
          <Text style={styles.buttonText}>{sending ? 'Selling...' : 'Sell ' + symbol + ' for Naira'}</Text>
        </LinearGradient>
      </Pressable>
    </View>
  );
}
