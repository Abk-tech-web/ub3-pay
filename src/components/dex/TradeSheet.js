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
import { quoteDex, executeDex, createLimit, formatPrice } from '../../services/dexService';
import { Coin, serif, num, UP, DOWN, GOLD } from './kit';
import PnlShare from './PnlCard';

const PAY = ['SOL', 'USDC', 'USDT'];
const KEYS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['.', '0', 'del']];
const PIN_CODES = ['PIN_INVALID', 'PIN_LOCKED', 'PIN_NOT_SET', 'PIN_REQUIRED'];
const GAS = 0.0045; // SOL kept back for network costs when using Max
const BUY_DROPS = [[-5, '-5%'], [-10, '-10%'], [-20, '-20%'], [-30, '-30%']];
const SELL_RISES = [[10, '+10%'], [25, '+25%'], [50, '+50%'], [100, '+100%']];
const DAYS = [[1, '1 day'], [7, '7 days'], [30, '30 days']];
const STABLES = ['USDC', 'USDT'];
const MESSAGES = {
  below_minimum: 'This is below the smallest trade allowed.',
  above_maximum: 'This is above the largest trade allowed.',
  insufficient_balance: 'Not enough balance. Keep a little SOL for network costs.',
  insufficient_gas: 'Add a little SOL to your wallet to pay the network cost.',
  no_liquidity: 'No route for this token and amount right now. Try a different amount, or pay with USDC.',
  amount_too_small: 'This amount is too small for the exchange route. Try a little more.',
  fee_rejected: 'The exchange route did not accept this trade setup. Try paying with USDC.',
  route_error: 'Could not get a price from the exchange. Try again in a moment.',
  price_impact: 'Too much value would be lost because liquidity is low. Try a smaller amount.',
  price_unavailable: 'This token has no price right now.',
  balance_unavailable: 'Could not read your balance. Try again.',
  invalid_amount: 'Enter a valid amount.',
  quote_expired: 'The price moved. Check the new quote and confirm again.',
  unsafe_token: 'This token failed our safety check, so trading it is blocked.',
  swap_pending_support: 'Your trade is being checked. Look at your balance before trying again.',
  limit_invalid: 'Check the price and the amount, then try again.',
  too_many_orders: 'You already have 10 open orders. Cancel one first.',
  price_too_close: 'Pick a price that is different from the current price.',
  order_busy: 'This order is being filled right now.',
};
const message = (c, gas, minUsd) => (c === 'below_minimum' && minUsd ? 'The smallest trade here is $' + minUsd + '.' : gas && c === 'insufficient_balance' ? 'Not enough balance for this trade.' : gas && c === 'insufficient_gas' ? 'Add a little ' + gas + ' to your wallet to pay the network cost.' : MESSAGES[c] || 'The trade did not go through. Please try again.');
const trim = (n, dp = 6) => String(Number(n.toFixed(dp)));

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
    <View style={{ height: 2, backgroundColor: track, overflow: 'hidden', marginTop: 10 }}>
      <Animated.View style={{ height: 2, backgroundColor: color, width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
    </View>
  );
}

export default function TradeSheet({ visible, side, token, holding, pay, chain = 'solana', payOptions, gasSymbol, minGas, minUsd, preset, onClose, onDone, onOrder }) {
  const p = usePalette();
  const c = p.colors;
  const styles = getStyles(p);
  const insets = useSafeAreaInsets();
  const PAYS = chain === 'solana' ? PAY : (payOptions && payOptions.length ? payOptions : ['USDC']);
  const gasName = chain === 'solana' ? null : gasSymbol || (chain === 'base' ? 'ETH' : 'BNB');
  const nativeSym = chain === 'solana' ? 'SOL' : gasName;
  const [mode, setMode] = useState('market');
  const [paySym, setPaySym] = useState(PAYS[0]);
  const [amount, setAmount] = useState('');
  const [usdAmt, setUsdAmt] = useState(0);
  const [sellAll, setSellAll] = useState(false);
  const [lTarget, setLTarget] = useState('');
  const [lAmount, setLAmount] = useState('');
  const [lAll, setLAll] = useState(false);
  const [days, setDays] = useState(7);
  const [field, setField] = useState('target');
  const [accepted, setAccepted] = useState(false);
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [round, setRound] = useState(0);
  const [receipt, setReceipt] = useState(null);
  const [placed, setPlaced] = useState(null);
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
  const limitMode = mode === 'limit';
  const value = parseFloat(amount) || 0;
  const over = !usdAmt && value > balance * (1 + 1e-9);
  const needsAccept = risky && !accepted;
  const busyElsewhere = gate || phase !== 'idle';
  const hasAmount = usdAmt > 0 || value > 0;
  const price = token.usdPrice || 0;
  const target = parseFloat(lTarget) || 0;
  const lValue = lAll ? holding : parseFloat(lAmount) || 0;
  const reserve = chain === 'solana' ? GAS : (minGas || 0.0008) * 2;

  const clear = () => { seq.current += 1; refreshes.current = 0; setQuote(null); setError(''); setLoading(false); };

  // Pick what to pay with for a dollar amount: a stablecoin you hold enough of, else the chain coin.
  const payFor = (usd) => {
    const stable = PAYS.filter((s) => STABLES.indexOf(s) >= 0).find((s) => (pay[s] || 0) >= usd * 1.002);
    return stable || (PAYS.indexOf(nativeSym) >= 0 ? nativeSym : PAYS[0]);
  };

  useEffect(() => {
    if (!visible) return;
    clear();
    setAmount(''); setUsdAmt(0); setSellAll(false); setReceipt(null); setPlaced(null); setMode('market');
    setLTarget(''); setLAmount(''); setLAll(false); setField('target'); setError('');
    setPaySym((s) => (PAYS.indexOf(s) >= 0 ? s : PAYS[0]));
    if (preset && preset.side === side) {
      if (preset.usd) { setPaySym(payFor(preset.usd)); setUsdAmt(preset.usd); setRound(1); }
      else if (preset.pct) {
        if (preset.pct >= 1) { setSellAll(true); setAmount(String(holding)); setRound(1); }
        else { setAmount(trim(holding * preset.pct, 8)); setRound(1); }
      }
    } else setRound(0);
  }, [visible, side, preset && preset.nonce]);

  // Quote as the person types (market tab).
  useEffect(() => {
    if (!visible || limitMode || receipt || needsAccept || !hasAmount || over || busyElsewhere) { setLoading(false); return undefined; }
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(() => {
      const body = { chain, mint: token.mint, side, quoteSymbol: paySym, acceptRisk: accepted };
      if (usdAmt > 0) body.usdAmount = usdAmt; else body.amount = sellAll ? 'max' : amount;
      quoteDex(body)
        .then((q) => { if (id === seq.current) { setQuote(q); setError(''); setLoading(false); } })
        .catch((e) => { if (id === seq.current) { setQuote(null); setError(message(e.code, gasName, minUsd)); setLoading(false); } });
    }, round ? 0 : 350);
    return () => clearTimeout(t);
  }, [visible, mode, amount, usdAmt, paySym, side, accepted, round, busyElsewhere]);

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

  const edit = (next, all) => { clear(); setRound(0); setUsdAmt(0); setSellAll(!!all); setAmount(next); };

  const press = (k) => {
    Vibration.vibrate(8);
    const isTarget = limitMode && field === 'target';
    const cur = limitMode ? (isTarget ? lTarget : lAll ? '' : lAmount) : (sellAll || usdAmt ? '' : amount);
    let next;
    if (k === 'del') next = cur.slice(0, -1);
    else if (k === '.') { if (cur.indexOf('.') >= 0) return; next = (cur || '0') + '.'; }
    else { if (cur.replace('.', '').length >= 14) return; next = cur === '0' ? k : cur + k; }
    if (!limitMode) return edit(next);
    if (isTarget) setLTarget(next); else { setLAll(false); setLAmount(next); }
    setError('');
  };

  const part = (f) => {
    Vibration.vibrate(8);
    if (!(balance > 0)) { clear(); setAmount(''); setError('You have no ' + unit + ' to use here.'); return; }
    if (!buying && f === 1) { if (limitMode) { setLAll(true); setLAmount(''); return; } return edit(String(holding), true); }
    const usable = buying && paySym === nativeSym ? Math.max(0, balance - reserve) : balance;
    const v = Math.floor(usable * f * 1e6) / 1e6;
    if (!(v > 0)) { clear(); setAmount(''); setError('Keep about ' + reserve + ' ' + nativeSym + ' for network costs. Add more ' + nativeSym + ' to trade.'); return; }
    const s = v.toFixed(6).replace(/\.?0+$/, '');
    if (limitMode) { setLAll(false); setLAmount(s); return; }
    return edit(s);
  };

  const quick = (usd) => { Vibration.vibrate(8); clear(); setSellAll(false); setAmount(''); setPaySym(payFor(usd)); setUsdAmt(usd); setRound(1); };
  const aim = (pctMove) => { Vibration.vibrate(8); if (price > 0) setLTarget(String(Number((price * (1 + pctMove / 100)).toPrecision(5)))); setField('target'); setError(''); };

  const finish = async (fn) => {
    setPinErr('');
    setPinBusy(true);
    setPhase('processing');
    try { await fn(); } catch (e) {
      setPhase('idle');
      setPinBusy(false);
      const code = e.code || e.message;
      if (PIN_CODES.indexOf(code) >= 0) { setPinErr(code); return; }
      setGate(false);
      clear();
      if (code === 'quote_expired') setRound((r) => r + 1);
      else if (!limitMode) { setAmount(''); setUsdAmt(0); }
      setError(message(code, gasName, minUsd));
    }
  };

  const onPin = (pin) => finish(async () => {
    if (limitMode) {
      const o = await createLimit({ chain, mint: token.mint, side, quoteSymbol: paySym, amount: lAll ? 'max' : lAmount, target, days, acceptRisk: accepted }, pin);
      setPhase('success');
      Vibration.vibrate([0, 70, 90, 70]);
      await new Promise((res) => setTimeout(res, 500));
      setPlaced(o);
      setPinBusy(false); setGate(false); setPhase('idle');
      if (onOrder) onOrder();
      return;
    }
    const r = await executeDex(quote.quoteId, pin);
    setPhase('success');
    Vibration.vibrate([0, 70, 90, 70]);
    await new Promise((res) => setTimeout(res, 500));
    setReceipt(r); setQuote(null); setAmount(''); setUsdAmt(0);
    setPinBusy(false); setGate(false); setPhase('idle');
    onDone();
  });

  const heading = (buying ? 'Buy ' : 'Sell ') + token.symbol;
  const ready = !!quote && !loading && !over;
  const buttonText = over ? 'Not enough ' + unit : !hasAmount ? 'Enter an amount' : loading ? 'Getting price' : heading;
  const dropPct = price > 0 && target > 0 ? ((target / price - 1) * 100) : null;
  const limitOk = target > 0 && lValue > 0 && dropPct != null && Math.abs(dropPct) >= 0.2;
  const limitText = !(target > 0) ? 'Enter a price' : !(lValue > 0) ? 'Enter an amount' : dropPct != null && Math.abs(dropPct) < 0.2 ? 'Pick a different price' : 'Place limit ' + side;
  const estimate = limitMode && target > 0 && lValue > 0
    ? (buying ? (STABLES.indexOf(paySym) >= 0 ? '≈ ' + num(lValue / target) + ' ' + token.symbol : null) : '≈ $' + (lValue * target).toFixed(2))
    : null;

  const line = (label, v, tone) => (
    <View style={styles.line}>
      <Text style={styles.dim}>{label}</Text>
      <Text style={[styles.lineValue, tone && { color: tone }]}>{v}</Text>
    </View>
  );

  const chips = (items, onPress, active) => (
    <View style={styles.chipRow}>
      {items.map(([k, l]) => (
        <Pressable key={String(k)} onPress={() => onPress(k)} style={({ pressed }) => [styles.qchip, active === k && styles.qchipOn, pressed && { backgroundColor: p.keyEdge }]}>
          <Text style={[styles.qchipText, active === k && { color: GOLD }]}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );

  const keypad = (
    <View style={{ marginTop: 6 }}>
      {KEYS.map((r) => (
        <View key={r.join('')} style={styles.keyRow}>
          {r.map((k) => (
            <Pressable key={k} onPress={() => press(k)} style={({ pressed }) => [styles.key, pressed && { backgroundColor: p.keyEdge }]}>
              {k === 'del' ? <Feather name="delete" size={21} color={p.text} /> : <Text style={[styles.keyText, serif]}>{k}</Text>}
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );

  const head = (
    <View>
      <View style={styles.titleRow}>
        <Coin token={token} size={34} ring={GOLD} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[styles.title, serif]} numberOfLines={1}>{heading}</Text>
          <Text style={styles.dim} numberOfLines={1}>{(chain === 'solana' ? 'Solana' : chain === 'base' ? 'Base' : 'BNB Chain') + '  ·  ' + formatPrice(token.usdPrice)}</Text>
        </View>
        <Pressable onPress={onClose} hitSlop={12}><Feather name="x" size={22} color={p.sub} /></Pressable>
      </View>
      <View style={styles.tabs}>
        {[['market', 'Market'], ['limit', 'Limit order']].map(([k, l]) => (
          <Pressable key={k} onPress={() => { setMode(k); setError(''); }} style={[styles.tab, mode === k && styles.tabOn]}>
            <Text style={[styles.tabText, mode === k && { color: p.text }]}>{l}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  const paySwitch = (
    <View style={styles.payRow}>
      <Text style={styles.dim}>{buying ? 'Pay with' : 'Receive in'}</Text>
      <View style={styles.segment}>
        {PAYS.map((s) => (
          <Pressable key={s} onPress={() => { clear(); setPaySym(s); if (buying) { setAmount(''); setUsdAmt(0); setSellAll(false); setLAmount(''); setLAll(false); } }} style={[styles.segItem, paySym === s && { backgroundColor: c.violet }]}>
            <Text style={[styles.segText, paySym === s && { color: '#fff' }]}>{s}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  const payCoin = <TokenIcon symbol={paySym} size={28} />;
  const tokenCoin = <Coin token={token} size={28} />;

  let body;
  if (placed) {
    body = (
      <View style={{ alignItems: 'center', paddingTop: 8 }}>
        <View style={styles.seal}><Feather name="clock" size={28} color={p.accent} /></View>
        <Text style={[styles.received, serif]}>Order placed</Text>
        <Text style={[styles.dim, { textAlign: 'center', lineHeight: 19, paddingHorizontal: 12 }]}>
          {(buying ? 'We will buy ' + token.symbol + ' with ' + (placed.amount) + ' ' + paySym + ' when the price falls to ' : 'We will sell ' + (placed.amount === 'max' ? 'all your ' : placed.amount + ' ') + token.symbol + ' when the price reaches ') + formatPrice(placed.target) + '.'}
        </Text>
        <View style={[styles.slip, { alignSelf: 'stretch', minHeight: 0, marginTop: 18 }]}>
          {line('Trigger price', formatPrice(placed.target))}
          {line('Current price', formatPrice(placed.refPrice))}
          {line('Valid for', days + (days === 1 ? ' day' : ' days'))}
        </View>
        <Text style={[styles.dim, { textAlign: 'center', marginTop: 10 }]}>You can cancel it any time from the token page.</Text>
        <Pressable onPress={onClose} style={[styles.button, { alignSelf: 'stretch', backgroundColor: c.violet, marginTop: 16 }]}><Text style={styles.buttonText}>Done</Text></Pressable>
      </View>
    );
  } else if (receipt && receipt.pnl) {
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
  } else if (limitMode) {
    const targetOn = field === 'target';
    body = (
      <View>
        {head}
        {paySwitch}
        <View style={styles.ledger}>
          <Pressable onPress={() => setField('target')} style={[styles.field, targetOn && styles.fieldOn]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.dim}>{buying ? 'Buy when the price falls to' : 'Sell when the price reaches'}</Text>
              <Text style={[styles.fieldValue, serif, !lTarget && { color: p.sub }]} numberOfLines={1} adjustsFontSizeToFit>{lTarget ? '$' + lTarget : '$0.00'}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.dim}>Now {formatPrice(token.usdPrice)}</Text>
              {dropPct != null ? <Text style={[styles.dim, { color: dropPct >= 0 ? UP : DOWN, fontWeight: '800' }]}>{(dropPct >= 0 ? '+' : '') + dropPct.toFixed(1) + '%'}</Text> : null}
            </View>
          </Pressable>
          {chips(buying ? BUY_DROPS : SELL_RISES, aim, null)}
          <View style={styles.hair} />
          <Pressable onPress={() => setField('amount')} style={[styles.field, !targetOn && styles.fieldOn]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.dim}>{buying ? 'You spend' : 'You sell'}</Text>
              <Text style={[styles.fieldValue, serif, !(lAll || lAmount) && { color: p.sub }]} numberOfLines={1} adjustsFontSizeToFit>{lAll ? 'All ' + num(holding) : (lAmount || '0') + ' ' + unit}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.dim}>{'Balance ' + num(balance) + ' ' + unit}</Text>
              {estimate ? <Text style={styles.dim}>{estimate}</Text> : null}
            </View>
          </Pressable>
          {chips([[0.25, '25%'], [0.5, '50%'], [1, 'Max']], part, null)}
        </View>
        <View style={styles.chipRow}>
          <Text style={[styles.dim, { alignSelf: 'center', marginRight: 6 }]}>Valid for</Text>
          {DAYS.map(([d, l]) => (
            <Pressable key={d} onPress={() => setDays(d)} style={[styles.qchip, days === d && styles.qchipOn]}><Text style={[styles.qchipText, days === d && { color: GOLD }]}>{l}</Text></Pressable>
          ))}
        </View>
        <Text style={[styles.dim, { textAlign: 'center', minHeight: 36, paddingTop: 8, lineHeight: 17 }, error && { color: DOWN }]}>
          {error || (limitOk ? 'Nothing is spent now. If the price is reached, we trade once at the best price then, and send you a notification.' : 'Your PIN approves one trade if the price is reached.')}
        </Text>
        {keypad}
        <Pressable disabled={!limitOk} onPress={() => { setPinErr(''); setGate(true); }} style={{ marginTop: 8, opacity: limitOk ? 1 : 0.4 }}>
          <LinearGradient colors={buying ? [UP, '#047857'] : [DOWN, '#BE123C']} style={styles.button}>
            <Text style={styles.buttonText}>{limitText}</Text>
          </LinearGradient>
        </Pressable>
      </View>
    );
  } else {
    const getSym = buying ? token.symbol : paySym;
    const usdIn = quote ? '≈ $' + quote.usdValue.toFixed(2) : usdAmt ? '≈ $' + usdAmt : '';
    const usdOut = quote ? '≈ $' + (quote.usdValue * (1 - quote.impactPct / 100)).toFixed(2) : '';
    const shownAmount = usdAmt ? (quote ? num(quote.fromAmount) : '...') : amount || '0';
    body = (
      <View>
        {head}
        {paySwitch}
        {buying ? (
          <View style={{ marginTop: 10 }}>
            <Text style={styles.dim}>Quick buy</Text>
            {chips([[1, '$1'], [5, '$5'], [10, '$10'], [25, '$25'], [50, '$50']].filter(([u]) => u >= (minUsd || (chain === 'solana' ? 5 : 1))), quick, usdAmt || null)}
          </View>
        ) : null}
        <View style={styles.ledger}>
          <View style={styles.field}>
            <View style={styles.sideTop}><Text style={styles.dim}>You pay</Text><Text style={styles.dim}>{'Balance ' + num(balance) + ' ' + unit}</Text></View>
            <View style={styles.cardMain}>
              <View style={styles.coinChip}>{buying ? payCoin : tokenCoin}<Text style={styles.coinText}>{unit}</Text></View>
              <Pressable onPress={() => { clear(); setRound((r) => r + 1); }} style={{ flex: 1 }}>
                <Text style={[styles.amount, serif, over && { color: DOWN }, !hasAmount && { color: p.sub }]} numberOfLines={1} adjustsFontSizeToFit>{shownAmount}</Text>
              </Pressable>
            </View>
            <View style={styles.cardBottom}>
              {chips([[0.25, '25%'], [0.5, '50%'], [1, 'Max']], part, null)}
              <Text style={styles.dim}>{usdIn}</Text>
            </View>
          </View>
          <View style={styles.midRow}>
            <View style={styles.hairFlex} />
            <View style={[styles.arrow, { borderColor: GOLD }]}><Feather name="arrow-down" size={15} color={GOLD} /></View>
            <View style={styles.hairFlex} />
          </View>
          <View style={styles.field}>
            <View style={styles.sideTop}><Text style={styles.dim}>You get, about</Text><Text style={styles.dim}>{usdOut}</Text></View>
            <View style={styles.cardMain}>
              <View style={styles.coinChip}>{buying ? tokenCoin : payCoin}<Text style={styles.coinText}>{getSym}</Text></View>
              <View style={{ flex: 1, minHeight: 40, justifyContent: 'center' }}>
                {loading ? <View style={{ alignItems: 'flex-end' }}><ActivityIndicator color={c.violet} /></View>
                  : <Text style={[styles.amount, serif, { color: quote ? p.accent : p.sub }]} numberOfLines={1} adjustsFontSizeToFit>{quote ? num(quote.toAmount) : '0'}</Text>}
              </View>
            </View>
          </View>
        </View>

        <View style={styles.slip}>
          {quote ? (
            <>
              {line('Rate', '1 ' + quote.fromSymbol + ' ≈ ' + num(quote.toAmount / quote.fromAmount, 8) + ' ' + quote.toSymbol)}
              {line('Fee, already included', quote.feeLabel)}
              {line('Lost to price and fees', quote.impactPct + '%', quote.impactPct > 3 ? DOWN : null)}
              <QuoteTimer expiresAt={quote.expiresAt} color={GOLD} track={p.keyEdge} />
            </>
          ) : (
            <Text style={[styles.dim, { textAlign: 'center', paddingVertical: 10 }, error && { color: DOWN }]}>
              {error || (loading ? 'Getting the best price' : 'Tap a quick amount or type one to see your price.')}
            </Text>
          )}
        </View>

        {keypad}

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
            <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 12) + 8 }}>
              {body}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <PinGate visible={gate} busy={pinBusy} errorCode={pinErr} onSubmit={onPin} onCancel={() => setGate(false)} />
      <ProcessingOverlay visible={phase !== 'idle'} phase={phase} title={phase === 'success' ? (limitMode ? 'Order placed' : 'Trade complete') : limitMode ? 'Placing order' : heading} />
    </>
  );
}

const getStyles = (p) => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(8,4,20,0.65)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '95%', backgroundColor: p.sheetBottom, borderTopLeftRadius: 18, borderTopRightRadius: 18, borderTopWidth: 2, borderWidth: 1, borderColor: p.sheetEdge, borderTopColor: '#E8D9B0' },
  grabber: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: p.keyEdge, marginTop: 10, marginBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  title: { color: p.text, fontSize: 21 },
  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.keyEdge, marginTop: 8 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 11, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: '#E8D9B0' },
  tabText: { color: p.sub, fontSize: 14, fontWeight: '800' },
  amount: { color: p.text, fontSize: 32, textAlign: 'right' },
  dim: { color: p.sub, fontSize: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  qchip: { paddingHorizontal: 13, height: 30, borderRadius: 4, borderWidth: 1, borderColor: p.keyEdge, alignItems: 'center', justifyContent: 'center' },
  qchipOn: { borderColor: '#E8D9B0' },
  qchipText: { color: p.text, fontSize: 12.5, fontWeight: '800' },
  payRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  segment: { flexDirection: 'row', backgroundColor: p.keyFill, borderWidth: 1, borderColor: p.keyEdge, borderRadius: 6, padding: 3 },
  segItem: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 4 },
  segText: { color: p.sub, fontSize: 12, fontWeight: '800' },
  ledger: { marginTop: 12, borderWidth: 1, borderColor: p.keyEdge, borderRadius: 6, backgroundColor: p.keyFill, overflow: 'hidden' },
  field: { padding: 14, flexDirection: 'column' },
  fieldOn: { backgroundColor: 'rgba(232,217,176,0.07)', borderLeftWidth: 2, borderLeftColor: '#E8D9B0' },
  fieldValue: { color: p.text, fontSize: 26, marginTop: 4 },
  sideTop: { flexDirection: 'row', justifyContent: 'space-between' },
  cardMain: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  cardBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  hair: { height: StyleSheet.hairlineWidth, backgroundColor: p.keyEdge, marginHorizontal: 14 },
  midRow: { flexDirection: 'row', alignItems: 'center', height: 26 },
  hairFlex: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: p.keyEdge },
  arrow: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: p.sheetBottom },
  coinChip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, paddingLeft: 5, paddingRight: 12, borderRadius: 24, borderWidth: 1, borderColor: p.keyEdge },
  coinText: { color: p.text, fontSize: 15, fontWeight: '800' },
  slip: { marginTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: p.keyEdge, paddingVertical: 6, minHeight: 88, justifyContent: 'center' },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5, gap: 10 },
  lineValue: { color: p.text, fontSize: 14, fontWeight: '800', flexShrink: 1, textAlign: 'right' },
  keyRow: { flexDirection: 'row' },
  key: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  keyText: { color: p.text, fontSize: 23 },
  button: { height: 56, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.4 },
  seal: { width: 68, height: 68, borderRadius: 34, borderWidth: 1.5, borderColor: p.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  received: { color: p.text, fontSize: 30, marginTop: 4, marginBottom: 8 },
  link: { color: p.colors.violetSoft, fontSize: 13, fontWeight: '800' },
  warnTitle: { color: p.text, fontSize: 21, marginBottom: 10 },
  warnRow: { flexDirection: 'row', gap: 10, paddingVertical: 8, alignItems: 'flex-start' },
  warnText: { flex: 1, color: p.text, fontSize: 13, lineHeight: 19 },
});
