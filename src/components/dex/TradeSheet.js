import React, { useState, useEffect, useRef } from 'react';
import { Modal, View, Text, Pressable, ScrollView, StyleSheet, Vibration, Linking, Animated, Easing } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { usePalette } from '../PinParts';
import ActivityIndicator from '../UB3Loader';
import TokenIcon from '../TokenIcon';
import PinGate from '../PinGate';
import ProcessingOverlay from '../ProcessingOverlay';
import { quoteDex, executeDex } from '../../services/dexService';
import { Coin, serif, num, UP, DOWN } from './kit';
import PnlShare from './PnlCard';

const PAY = ['SOL', 'USDC', 'USDT'];
const KEYS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['.', '0', 'del']];
const PIN_CODES = ['PIN_INVALID', 'PIN_LOCKED', 'PIN_NOT_SET', 'PIN_REQUIRED'];
const GAS = 0.0045; // SOL kept back for network costs when using Max
const MESSAGES = {
  below_minimum: 'This is below the smallest trade allowed.',
  above_maximum: 'This is above the largest trade allowed.',
  insufficient_balance: 'Not enough balance. Keep a little SOL for network costs.',
  insufficient_gas: 'Add a little SOL to your wallet to pay the network cost.',
  no_liquidity: 'No route for this trade right now. Try another amount.',
  price_impact: 'Too much value would be lost because liquidity is low. Try a smaller amount.',
  price_unavailable: 'This token has no price right now.',
  balance_unavailable: 'Could not read your balance. Try again.',
  invalid_amount: 'Enter a valid amount.',
  quote_expired: 'The price moved. Check the new quote and confirm again.',
  unsafe_token: 'This token failed our safety check, so trading it is blocked.',
  swap_pending_support: 'Your trade is being checked. Look at your balance before trying again.',
};
const message = (c, gas, minUsd) => (c === 'below_minimum' && minUsd ? 'The smallest trade here is $' + minUsd + '.' : gas && c === 'insufficient_balance' ? 'Not enough balance for this trade.' : gas && c === 'insufficient_gas' ? 'Add a little ' + gas + ' to your wallet to pay the network cost.' : MESSAGES[c] || 'The trade did not go through. Please try again.');

// Thin bar that drains while the quote is valid.
function QuoteTimer({ expiresAt, color, track }) {
  const w = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const left = Math.max(0, expiresAt - Date.now());
    w.setValue(Math.min(1, left / 30000));
    const a = Animated.timing(w, { toValue: 0, duration: left, easing: Easing.linear, useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [expiresAt]);
  return (
    <View style={{ height: 3, borderRadius: 2, backgroundColor: track, overflow: 'hidden', marginTop: 12 }}>
      <Animated.View style={{ height: 3, backgroundColor: color, width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

export default function TradeSheet({ visible, side, token, holding, pay, chain = 'solana', payOptions, gasSymbol, minGas, minUsd, onClose, onDone }) {
  const p = usePalette();
  const c = p.colors;
  const styles = getStyles(p);
  const insets = useSafeAreaInsets();
  const PAYS = chain === 'solana' ? PAY : (payOptions && payOptions.length ? payOptions : ['USDC']);
  const gasName = chain === 'solana' ? null : gasSymbol || (chain === 'base' ? 'ETH' : 'BNB');
  const [paySym, setPaySym] = useState(PAYS[0]);
  const [amount, setAmount] = useState('');
  const [sellAll, setSellAll] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [round, setRound] = useState(0);
  const [receipt, setReceipt] = useState(null);
  const [gate, setGate] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinErr, setPinErr] = useState('');
  const [phase, setPhase] = useState('idle');
  const seq = useRef(0);
  const refreshes = useRef(0);

  const buying = side === 'buy';
  const unit = buying ? paySym : token.symbol;
  const balance = buying ? pay[paySym] || 0 : holding;
  const risky = !!(token.warnings && token.warnings.length);
  const value = parseFloat(amount) || 0;
  const over = value > balance * (1 + 1e-9);
  const needsAccept = risky && !accepted;
  const busyElsewhere = gate || phase !== 'idle';

  const clear = () => { seq.current += 1; refreshes.current = 0; setQuote(null); setError(''); setLoading(false); };

  useEffect(() => {
    if (!visible) return;
    clear();
    setAmount('');
    setSellAll(false);
    setReceipt(null);
    setPaySym((s) => (PAYS.indexOf(s) >= 0 ? s : PAYS[0]));
  }, [visible, side]);

  // Quote as the person types.
  useEffect(() => {
    if (!visible || receipt || needsAccept || !(value > 0) || over || busyElsewhere) { setLoading(false); return undefined; }
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(() => {
      quoteDex({ chain, mint: token.mint, side, quoteSymbol: paySym, amount: sellAll ? 'max' : amount, acceptRisk: accepted })
        .then((q) => { if (id === seq.current) { setQuote(q); setError(''); setLoading(false); } })
        .catch((e) => { if (id === seq.current) { setQuote(null); setError(message(e.code, gasName, minUsd)); setLoading(false); } });
    }, round ? 0 : 600);
    return () => clearTimeout(t);
  }, [visible, amount, paySym, side, accepted, round, busyElsewhere]);

  // Quotes live 30 seconds: fetch a new one while there is still time to confirm.
  useEffect(() => {
    if (!quote || !visible || busyElsewhere) return undefined;
    const t = setTimeout(() => {
      if (refreshes.current >= 6) { setQuote(null); setError('Price paused. Tap the amount to refresh.'); return; }
      refreshes.current += 1;
      setRound((r) => r + 1);
    }, Math.max(0, quote.expiresAt - Date.now() - 12000));
    return () => clearTimeout(t);
  }, [quote, visible, busyElsewhere]);

  const edit = (next, all) => { clear(); setRound(0); setSellAll(!!all); setAmount(next); };

  const press = (k) => {
    Vibration.vibrate(8);
    const cur = sellAll ? '' : amount;
    if (k === 'del') return edit(cur.slice(0, -1));
    if (k === '.') return cur.indexOf('.') >= 0 ? undefined : edit((cur || '0') + '.');
    if (cur.replace('.', '').length >= 14) return undefined;
    return edit(cur === '0' ? k : cur + k);
  };

  const part = (f) => {
    Vibration.vibrate(8);
    if (!(balance > 0)) { clear(); setAmount(''); setError('You have no ' + unit + ' to use here.'); return; }
    if (!buying && f === 1) return edit(String(holding), true);
    const nativeSym = chain === 'solana' ? 'SOL' : gasName;
    const reserve = chain === 'solana' ? GAS : (minGas || 0.0008) * 2;
    const usable = buying && paySym === nativeSym ? Math.max(0, balance - reserve) : balance;
    const v = Math.floor(usable * f * 1e6) / 1e6;
    if (!(v > 0)) { clear(); setAmount(''); setError('Keep about ' + reserve + ' ' + nativeSym + ' for network costs. Add more ' + nativeSym + ' to trade.'); return; }
    return edit(v.toFixed(6).replace(/\.?0+$/, ''));
  };

  const onPin = async (pin) => {
    setPinErr('');
    setPinBusy(true);
    setPhase('processing');
    try {
      const r = await executeDex(quote.quoteId, pin);
      setPhase('success');
      Vibration.vibrate([0, 70, 90, 70]);
      await new Promise((res) => setTimeout(res, 1200));
      setReceipt(r);
      setQuote(null);
      setAmount('');
      setPinBusy(false);
      setGate(false);
      setPhase('idle');
      onDone();
    } catch (e) {
      setPhase('idle');
      setPinBusy(false);
      const code = e.code || e.message;
      if (PIN_CODES.indexOf(code) >= 0) { setPinErr(code); return; }
      setGate(false);
      clear();
      if (code === 'quote_expired') setRound((r) => r + 1);
      else setAmount('');
      setError(message(code, gasName, minUsd));
    }
  };

  const heading = (buying ? 'Buy ' : 'Sell ') + token.symbol;
  const ready = !!quote && !loading && !over;
  const buttonText = over ? 'Not enough ' + unit : !(value > 0) ? 'Enter an amount' : loading ? 'Getting price' : heading;

  const line = (label, v, tone) => (
    <View style={styles.line}>
      <Text style={styles.dim}>{label}</Text>
      <Text style={[styles.lineValue, tone && { color: tone }]}>{v}</Text>
    </View>
  );

  let body;
  if (receipt && receipt.pnl) {
    body = (
      <View style={{ paddingTop: 4 }}>
        <Text style={[styles.warnTitle, serif, { textAlign: 'center' }]}>{'Sold ' + num(receipt.fromAmount) + ' ' + receipt.fromSymbol.replace('*', '')}</Text>
        <PnlShare card={receipt.pnl} />
        <Pressable onPress={onClose} style={[styles.button, { backgroundColor: c.violet, marginTop: 14 }]}>
          <Text style={styles.buttonText}>Done</Text>
        </Pressable>
      </View>
    );
  } else if (receipt) {
    body = (
      <View style={{ alignItems: 'center', paddingTop: 8 }}>
        <View style={styles.seal}><Feather name="check" size={30} color={p.accent} /></View>
        <Text style={styles.dim}>You received</Text>
        <Text style={[styles.received, serif]} numberOfLines={1} adjustsFontSizeToFit>{num(receipt.toAmount) + ' ' + receipt.toSymbol}</Text>
        <View style={[styles.slip, { alignSelf: 'stretch', minHeight: 0 }]}>{line('Paid', num(receipt.fromAmount) + ' ' + receipt.fromSymbol)}</View>
        {receipt.txHash ? (
          <Pressable onPress={() => Linking.openURL(receipt.explorer || 'https://solscan.io/tx/' + receipt.txHash)} style={{ padding: 14 }}>
            <Text style={styles.link}>{chain === 'solana' ? 'View on Solscan' : chain === 'base' ? 'View on Basescan' : 'View on BscScan'}</Text>
          </Pressable>
        ) : null}
        <Pressable onPress={onClose} style={[styles.button, { alignSelf: 'stretch', backgroundColor: c.violet }]}>
          <Text style={styles.buttonText}>Done</Text>
        </Pressable>
      </View>
    );
  } else if (needsAccept) {
    body = (
      <View>
        <Text style={[styles.warnTitle, serif]}>Before you trade {token.symbol}</Text>
        {token.warnings.map((w) => (
          <View key={w} style={styles.warnRow}>
            <Feather name="alert-triangle" size={15} color={c.warning} />
            <Text style={styles.warnText}>{w}</Text>
          </View>
        ))}
        <Pressable onPress={() => setAccepted(true)} style={[styles.button, { backgroundColor: c.violet, marginTop: 20 }]}>
          <Text style={styles.buttonText}>I could lose this money. Continue</Text>
        </Pressable>
        <Pressable onPress={onClose} style={{ padding: 14, alignItems: 'center' }}><Text style={styles.link}>Go back</Text></Pressable>
      </View>
    );
  } else {
    const payCoin = <TokenIcon symbol={paySym} size={30} />;
    const tokenCoin = <Coin token={token} size={30} />;
    const youPay = buying ? payCoin : tokenCoin;
    const youGet = buying ? tokenCoin : payCoin;
    const getSym = buying ? token.symbol : paySym;
    const usdIn = quote ? '\u2248 $' + quote.usdValue.toFixed(2) : '';
    const usdOut = quote ? '\u2248 $' + (quote.usdValue * (1 - quote.impactPct / 100)).toFixed(2) : '';
    body = (
      <View>
        <View style={styles.titleRow}>
          <Text style={[styles.title, serif]} numberOfLines={1}>{heading}</Text>
          <Pressable onPress={onClose} hitSlop={12}><Feather name="x" size={22} color={p.sub} /></Pressable>
        </View>

        <View style={styles.payRow}>
          <Text style={styles.dim}>{buying ? 'Pay with' : 'Receive in'}</Text>
          <View style={styles.segment}>
            {PAYS.map((s) => (
              <Pressable key={s} onPress={() => { clear(); setPaySym(s); if (buying) { setAmount(''); setSellAll(false); } }} style={[styles.segItem, paySym === s && { backgroundColor: c.violet }]}>
                <Text style={[styles.segText, paySym === s && { color: '#fff' }]}>{s}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.dim}>You pay</Text>
            <Text style={styles.dim}>{'Balance ' + num(balance) + ' ' + unit}</Text>
          </View>
          <View style={styles.cardMain}>
            <View style={styles.coinChip}>{youPay}<Text style={styles.coinText}>{unit}</Text></View>
            <Pressable onPress={() => { clear(); setRound((r) => r + 1); }} style={{ flex: 1 }}>
              <Text style={[styles.amount, serif, over && { color: DOWN }, !amount && { color: p.sub }]} numberOfLines={1} adjustsFontSizeToFit>{amount || '0'}</Text>
            </Pressable>
          </View>
          <View style={styles.cardBottom}>
            <View style={styles.row}>
              {[['25%', 0.25], ['50%', 0.5], ['Max', 1]].map(([l, f]) => (
                <Pressable key={l} onPress={() => part(f)} hitSlop={6} style={({ pressed }) => [styles.chip, pressed && { backgroundColor: p.keyEdge }]}>
                  <Text style={styles.chipText}>{l}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.dim}>{usdIn}</Text>
          </View>
        </View>

        <View style={styles.arrowWrap}>
          <LinearGradient colors={['#9B6CF7', c.violet, c.violetDeep]} style={[styles.arrow, { borderColor: p.sheetBottom }]}>
            <Feather name="arrow-down" size={18} color="#fff" />
          </LinearGradient>
        </View>

        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.dim}>You get, about</Text>
            <Text style={styles.dim}>{usdOut}</Text>
          </View>
          <View style={styles.cardMain}>
            <View style={styles.coinChip}>{youGet}<Text style={styles.coinText}>{getSym}</Text></View>
            <View style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
              {loading ? <View style={{ alignItems: 'flex-end' }}><ActivityIndicator color={c.violet} /></View>
                : <Text style={[styles.amount, serif, { color: quote ? p.accent : p.sub }]} numberOfLines={1} adjustsFontSizeToFit>{quote ? num(quote.toAmount) : '0'}</Text>}
            </View>
          </View>
        </View>

        <View style={styles.slip}>
          {quote ? (
            <>
              {line('Rate', '1 ' + quote.fromSymbol + ' \u2248 ' + num(quote.toAmount / quote.fromAmount, 8) + ' ' + quote.toSymbol)}
              {line('Fee, already included', quote.feeLabel)}
              {line('Lost to price and fees', quote.impactPct + '%', quote.impactPct > 3 ? DOWN : null)}
              <QuoteTimer expiresAt={quote.expiresAt} color={c.violet} track={p.keyEdge} />
            </>
          ) : (
            <Text style={[styles.dim, { textAlign: 'center', paddingVertical: 10 }, error && { color: DOWN }]}>
              {error || (loading ? 'Getting the best price' : 'Enter an amount to see your price.')}
            </Text>
          )}
        </View>

        {KEYS.map((r) => (
          <View key={r.join('')} style={styles.keyRow}>
            {r.map((k) => (
              <Pressable key={k} onPress={() => press(k)} style={({ pressed }) => [styles.key, pressed && { backgroundColor: p.keyEdge }]}>
                {k === 'del' ? <Feather name="delete" size={22} color={p.text} /> : <Text style={[styles.keyText, serif]}>{k}</Text>}
              </Pressable>
            ))}
          </View>
        ))}

        <Pressable disabled={!ready} onPress={() => { setPinErr(''); setGate(true); }} style={{ marginTop: 8, opacity: ready ? 1 : 0.4 }}>
          <LinearGradient colors={buying ? [UP, '#047857'] : [DOWN, '#BE123C']} style={styles.button}>
            <Text style={styles.buttonText}>{buttonText}</Text>
          </LinearGradient>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      <Modal visible={visible && !busyElsewhere} transparent animationType="slide" onRequestClose={onClose}>
        <View style={styles.overlay}>
          <Pressable style={{ flex: 1 }} onPress={onClose} />
          <View style={styles.sheet}>
            <View style={styles.grabber} />
            <ScrollView bounces={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 12) + 8 }}>
              {body}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <PinGate visible={gate} busy={pinBusy} errorCode={pinErr} onSubmit={onPin} onCancel={() => setGate(false)} />
      <ProcessingOverlay visible={phase !== 'idle'} phase={phase} title={phase === 'success' ? 'Trade complete' : heading} />
    </>
  );
}

const getStyles = (p) => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(8,4,20,0.65)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '94%', backgroundColor: p.sheetBottom, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderTopWidth: 2, borderWidth: 1, borderColor: p.sheetEdge, borderTopColor: '#E8D9B0' },
  grabber: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: p.keyEdge, marginTop: 10, marginBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  title: { flex: 1, color: p.text, fontSize: 20 },
  amountBox: { alignItems: 'center', paddingVertical: 14 },
  amount: { color: p.text, fontSize: 34, textAlign: 'right' },
  dim: { color: p.sub, fontSize: 12 },
  row: { flexDirection: 'row', gap: 8, flex: 1 },
  chip: { paddingHorizontal: 14, height: 32, borderRadius: 4, borderWidth: 1, borderColor: p.keyEdge, alignItems: 'center', justifyContent: 'center' },
  chipText: { color: p.text, fontSize: 13, fontWeight: '700' },
  payRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  segment: { flexDirection: 'row', backgroundColor: p.keyFill, borderWidth: 1, borderColor: p.keyEdge, borderRadius: 6, padding: 3 },
  segItem: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 4 },
  segText: { color: p.sub, fontSize: 12, fontWeight: '800' },
  slip: { marginTop: 12, borderTopWidth: 1, borderBottomWidth: 1, borderColor: p.keyEdge, paddingVertical: 8, minHeight: 96, justifyContent: 'center' },
  card: { backgroundColor: p.keyFill, borderWidth: 1, borderColor: p.keyEdge, borderRadius: 6, padding: 14, marginTop: 10 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between' },
  cardMain: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, gap: 10 },
  coinChip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6, paddingLeft: 6, paddingRight: 12, borderRadius: 26, borderWidth: 1, borderColor: p.keyEdge },
  coinText: { color: p.text, fontSize: 15, fontWeight: '800' },
  arrowWrap: { alignItems: 'center', height: 0, zIndex: 2, marginTop: 4 },
  arrow: { width: 38, height: 38, borderRadius: 19, borderWidth: 3, alignItems: 'center', justifyContent: 'center', marginTop: -6 },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6, gap: 10 },
  lineValue: { color: p.text, fontSize: 14, fontWeight: '800', flexShrink: 1, textAlign: 'right' },
  centre: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 88 },
  keyRow: { flexDirection: 'row' },
  key: { flex: 1, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 14 },
  keyText: { color: p.text, fontSize: 24 },
  button: { height: 56, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.4 },
  seal: { width: 68, height: 68, borderRadius: 34, borderWidth: 1.5, borderColor: p.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  received: { color: p.text, fontSize: 32, marginTop: 4, marginBottom: 8 },
  link: { color: p.colors.violetSoft, fontSize: 13, fontWeight: '800' },
  warnTitle: { color: p.text, fontSize: 21, marginBottom: 10 },
  warnRow: { flexDirection: 'row', gap: 10, paddingVertical: 8, alignItems: 'flex-start' },
  warnText: { flex: 1, color: p.text, fontSize: 13, lineHeight: 19 },
});
