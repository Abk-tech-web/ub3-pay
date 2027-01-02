import React, { useState, useEffect, useRef } from 'react';
import { Modal, View, Text, Pressable, ScrollView, StyleSheet, Vibration, Linking, Animated, Easing, TextInput, Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { usePalette } from '../PinParts';
import ActivityIndicator from '../UB3Loader';
import TokenIcon from '../TokenIcon';
import PinGate from '../PinGate';
import ProcessingOverlay from '../ProcessingOverlay';
import { quoteDex, executeDex, createLimit, formatPrice } from '../../services/dexService';
import { useImportedWallet } from '../../services/importedWallet';
import { Coin, num, UP, DOWN, GOLD } from './kit';
import PnlShare from './PnlCard';
import { lastSale, waitForSale } from './salePnl';
import NairaPane from './NairaPane';
import NairaSellPane from './NairaSellPane';
import AmountInput from './AmountInput';
import { nairaDexStatus } from '../../services/nairaDexService';
import { FlashPrice, Burst } from './live';
import { Shimmer, SegTabs, SheetGlow, DistanceMeter, Ticket } from './trade';

const serif = { fontWeight: '800', letterSpacing: -0.3 };

const PAY = ['SOL', 'USDC', 'USDT'];
const KEYS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['.', '0', 'del']];
const PIN_CODES = ['PIN_INVALID', 'PIN_LOCKED', 'PIN_NOT_SET', 'PIN_REQUIRED'];
const GAS = 0.0045; // SOL kept back for network costs when using Max
const BUY_DROPS = [[-5, '-5%'], [-10, '-10%'], [-20, '-20%'], [-30, '-30%'], [-50, '-50%']];
const SELL_RISES = [[10, '+10%'], [25, '+25%'], [50, '+50%'], [100, '2\u00D7'], [200, '3\u00D7'], [400, '5\u00D7'], [900, '10\u00D7']];
const DAYS = [[1, '1 day'], [7, '7 days'], [30, '30 days']];
const STABLES = ['USDC', 'USDT'];
const NAIRA_CHAINS = ['solana', 'bsc', 'base'];
const MESSAGES = {
  below_minimum: 'This is below the smallest trade allowed.',
  sign_failed: 'Your wallet could not sign this trade. Try again.',
  wrong_wallet: 'This trade was not made for your wallet. Try again.',
  no_wallet: 'Your own wallet is not on this phone any more. Import it again or switch to the UB3 wallet.',
  above_maximum: 'This is above the largest trade allowed.',
  insufficient_balance: 'Not enough balance. Keep a little SOL for network costs.',
  insufficient_gas: 'Add a little SOL to your wallet to pay the network cost.',
  no_liquidity: 'No route for this token and amount right now. Try a different amount, or pay with USDC.',
  amount_too_small: 'This amount is too small for the exchange route. Try a little more.',
  fee_rejected: 'The exchange route did not accept this trade setup. Try paying with USDC.',
  bad_token: 'This token could not be loaded right now. Try again in a moment.',
  risk_not_accepted: 'Read the token warnings and accept them to continue.',
  data_unavailable: 'Market data is busy. Try again in a moment.',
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
  swap_failed: 'The network was busy and could not take this trade. Nothing was spent. Tap again to retry.',
  swap_in_progress: 'Your last trade is still going through. Wait a moment.',
  no_quote: 'Get a fresh price first, then confirm.',
  quote_not_found: 'That price is gone. Get a fresh one and confirm again.',
  quote_used: 'That price was already used. Get a fresh one.',
};
const message = (c, gas, minUsd) => (c === 'below_minimum' && minUsd ? 'The smallest trade here is $' + minUsd + '.' : gas && c === 'insufficient_balance' ? 'Not enough balance for this trade.' : gas && c === 'insufficient_gas' ? 'Add a little ' + gas + ' to your wallet to pay the network cost.' : MESSAGES[c] || MESSAGES[String(c).split(':')[0]] || 'The trade did not go through. Please try again.');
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

// Card whose border glows gold when it is the field being typed into.
function Card({ p, active, children, style }) {
  const a = useRef(new Animated.Value(active ? 1 : 0)).current;
  useEffect(() => { Animated.timing(a, { toValue: active ? 1 : 0, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [active]);
  const borderColor = a.interpolate({ inputRange: [0, 1], outputRange: [p.keyEdge, '#7DD3FC'] });
  const backgroundColor = a.interpolate({ inputRange: [0, 1], outputRange: [p.keyFill, 'rgba(125,211,252,0.08)'] });
  return <Animated.View style={[{ borderWidth: 1, borderRadius: 24, padding: 16, marginTop: 10 }, { borderColor, backgroundColor, shadowColor: '#7DD3FC', shadowOffset: { width: 0, height: 0 }, shadowRadius: 14, shadowOpacity: a.interpolate({ inputRange: [0, 1], outputRange: [0, 0.35] }) }, style]}>{children}</Animated.View>;
}

// Blinking cursor shown on the field that is being typed into.
function Caret({ color }) {
  const o = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([Animated.timing(o, { toValue: 0, duration: 480, useNativeDriver: true }), Animated.timing(o, { toValue: 1, duration: 480, useNativeDriver: true })]));
    l.start();
    return () => l.stop();
  }, []);
  return <Animated.View style={{ width: 2, height: 30, marginLeft: 3, backgroundColor: color, opacity: o, borderRadius: 1 }} />;
}

// One key of the trading keypad: springs down when pressed, flashes the accent colour, long-press on delete clears the field.
function Key({ k, onPress, onLong, p }) {
  const sc = useRef(new Animated.Value(1)).current;
  const fl = useRef(new Animated.Value(0)).current;
  const down = () => {
    Animated.spring(sc, { toValue: 0.9, speed: 60, bounciness: 0, useNativeDriver: true }).start();
    Animated.timing(fl, { toValue: 1, duration: 60, useNativeDriver: false }).start();
  };
  const up = () => {
    Animated.spring(sc, { toValue: 1, speed: 30, bounciness: 9, useNativeDriver: true }).start();
    Animated.timing(fl, { toValue: 0, duration: 260, useNativeDriver: false }).start();
  };
  const bg = fl.interpolate({ inputRange: [0, 1], outputRange: [k === 'del' ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.07)', 'rgba(125,211,252,0.32)'] });
  return (
    <Pressable onPress={() => onPress(k)} onLongPress={k === 'del' ? onLong : undefined} onPressIn={down} onPressOut={up} style={{ flex: 1, margin: 4 }}>
      <Animated.View style={{ transform: [{ scale: sc }] }}>
        <Animated.View style={{ height: 54, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
          {k === 'del' ? <Feather name="delete" size={22} color={p.sub} /> : <Text style={{ color: p.text, fontSize: 26, fontWeight: '700' }}>{k}</Text>}
        </Animated.View>
      </Animated.View>
    </Pressable>
  );
}

// Content slides up and fades in when the key changes (tab switch, new screen).
function Rise({ k, children }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { v.setValue(0); Animated.timing(v, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [k]);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>{children}</Animated.View>;
}

// Seal that pops in with a little spring.
function Pop({ children }) {
  const v = useRef(new Animated.Value(0.4)).current;
  useEffect(() => { Animated.spring(v, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }).start(); }, []);
  return <Animated.View style={{ transform: [{ scale: v }], opacity: v.interpolate({ inputRange: [0.4, 1], outputRange: [0, 1] }) }}>{children}</Animated.View>;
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
  const [lPct, setLPct] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [round, setRound] = useState(0);
  const [receipt, setReceipt] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [placed, setPlaced] = useState(null);
  const [gate, setGate] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinErr, setPinErr] = useState('');
  const [phase, setPhase] = useState('idle');
  const seq = useRef(0);
  const refreshes = useRef(0);
  const [slip, setSlip] = useState(500);
  const [customOn, setCustomOn] = useState(false);
  const [customTxt, setCustomTxt] = useState('');
  // while the phone keyboard is up our keypad steps aside, and the amount is scrolled into view
  const [typing, setTyping] = useState(0); // the keyboard's height, 0 when it is down
  const sheetRef = React.useRef(null);
  const scrollRef = React.useRef(null);
  const scrollY = React.useRef(0);
  useEffect(() => {
    const up = Keyboard.addListener('keyboardDidShow', (e) => setTyping((e && e.endCoordinates && e.endCoordinates.height) || 300));
    const down = Keyboard.addListener('keyboardDidHide', () => setTyping(0));
    return () => { up.remove(); down.remove(); };
  }, []);
  useEffect(() => { if (!visible) setTyping(0); }, [visible]);
  const reveal = (node) => {
    setTimeout(() => {
      if (!node || !sheetRef.current || !scrollRef.current) return;
      node.measureInWindow((x, y) => {
        if (!sheetRef.current) return;
        sheetRef.current.measureInWindow((sx, sy) => {
          if (scrollRef.current) scrollRef.current.scrollTo({ y: Math.max(0, scrollY.current + (y - sy) - 130), animated: true });
        });
      });
    }, 150);
  };

  const buying = side === 'buy';
  const unit = buying ? paySym : token.symbol;
  const balance = buying ? pay[paySym] || 0 : holding;
  const risky = !!(token.warnings && token.warnings.length);
  const wallet = useImportedWallet();
  const ownWallet = chain === 'solana' && wallet.active;
  const limitMode = mode === 'limit' && !ownWallet;
  const value = parseFloat(amount) || 0;
  const over = !usdAmt && value > balance * (1 + 1e-9);
  const needsAccept = false; // warnings are shown in the token's Safety check, not as a pop-up before trading
  const busyElsewhere = gate || phase !== 'idle';
  // Android: re-opening this sheet in the same instant the PIN or processing popup closes can leave a blank,
  // stuck popup. So after those close we wait a moment before showing the sheet again.
  const [settling, setSettling] = useState(false);
  const wasBusy = useRef(false);
  useEffect(() => {
    if (busyElsewhere) { wasBusy.current = true; return undefined; }
    if (!wasBusy.current) return undefined;
    wasBusy.current = false;
    setSettling(true);
    const t = setTimeout(() => setSettling(false), 500);
    return () => clearTimeout(t);
  }, [busyElsewhere]);
  const hasAmount = usdAmt > 0 || value > 0;
  // Naira as a way to pay: shown only when the server allows it for this account
  const [ngn, setNgn] = useState(null);
  useEffect(() => {
    if (!visible || NAIRA_CHAINS.indexOf(chain) < 0) return;
    nairaDexStatus().then(setNgn).catch(() => {});
  }, [visible, side, chain]);
  const nairaOn = !ownWallet && NAIRA_CHAINS.indexOf(chain) >= 0 && !!(ngn && ngn.enabled) && (buying || (!!ngn.sell && chain !== 'base'));
  const inNaira = nairaOn && !limitMode && paySym === 'NGN';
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
    setSlip(500); setCustomOn(false); setCustomTxt('');
    setLTarget(''); setLPct(''); setLAmount(''); setLAll(false); setField('target'); setError('');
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
    if (!visible || limitMode || paySym === 'NGN' || receipt || needsAccept || !hasAmount || over || busyElsewhere) { setLoading(false); return undefined; }
    const id = ++seq.current;
    setLoading(true);
    const t = setTimeout(() => {
      const body = { chain, mint: token.mint, side, quoteSymbol: paySym, acceptRisk: true, slippageBps: slip };
      if (usdAmt > 0) body.usdAmount = usdAmt; else body.amount = sellAll ? 'max' : amount;
      quoteDex(body)
        .then((q) => { if (id === seq.current) { setQuote(q); setError(''); setLoading(false); } })
        .catch((e) => { if (id === seq.current) { setQuote(null); const full = String(e.code || e.message || ''); const cut = full.indexOf(':'); const c0 = cut > 0 ? full.slice(0, cut) : full; const lowHint = c0 === 'below_minimum' && buying && paySym === nativeSym ? ' If you used Max, ' + reserve + ' ' + nativeSym + ' is kept for network costs. Add more ' + nativeSym + ' to trade.' : ''; setError(message(c0, gasName, minUsd) + lowHint + (cut > 0 ? '\n(' + full.slice(cut + 1) + ')' : '')); setLoading(false); } });
    }, round ? 0 : 350);
    return () => clearTimeout(t);
  }, [visible, mode, amount, usdAmt, paySym, side, accepted, round, busyElsewhere, slip]);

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
    const isPct = limitMode && field === 'pct';
    const cur = limitMode ? (isPct ? lPct : isTarget ? lTarget : lAll ? '' : lAmount) : (sellAll || usdAmt ? '' : amount);
    let next;
    if (k === 'clear') next = '';
    else if (k === 'del') next = cur.slice(0, -1);
    else if (k === '.') { if (cur.indexOf('.') >= 0) return; next = (cur || '0') + '.'; }
    else { if (cur.replace('.', '').length >= 14) return; next = cur === '0' ? k : cur + k; }
    if (!limitMode) return edit(next);
    if (isPct) { setLPct(next); applyPct(next); } else if (isTarget) setLTarget(next); else { setLAll(false); setLAmount(next); }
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
  const aim = (pctMove) => { Vibration.vibrate(8); setLPct(''); if (price > 0) setLTarget(String(Number((price * (1 + pctMove / 100)).toPrecision(5)))); setField('target'); setError(''); };
  // Custom change typed by the person: how far the price must fall (buy) or rise (sell).
  const applyPct = (str) => {
    const n = parseFloat(str) || 0;
    if (!(price > 0) || !(n > 0)) { setLTarget(''); return; }
    const v = buying ? price * (1 - Math.min(n, 99.9) / 100) : price * (1 + n / 100);
    setLTarget(String(Number(v.toPrecision(5))));
  };
  const custom = () => { Vibration.vibrate(8); setField('pct'); setLPct(''); setLTarget(''); setError(''); };

  // Dex trades go straight through. If the server is set to ask for a PIN, the PIN box opens as a fallback.
  const finish = async (fn) => {
    setPinErr('');
    setPinBusy(true);
    setPhase('processing');
    try { await fn(); } catch (e) {
      setPhase('idle');
      setPinBusy(false);
      const full = String(e.code || e.message || '');
      const cut = full.indexOf(':');
      const code = cut > 0 ? full.slice(0, cut) : full;
      const detail = cut > 0 ? full.slice(cut + 1) : '';
      if (PIN_CODES.indexOf(code) >= 0) { setPinErr(code === 'PIN_REQUIRED' ? '' : code); setGate(true); return; }
      setGate(false);
      clear();
      if (code === 'quote_expired') setRound((r) => r + 1);
      else if (!limitMode) { setAmount(''); setUsdAmt(0); }
      setError(message(code, gasName, minUsd) + (detail ? '\n(' + detail + ')' : ''));
    }
  };

  const onPin = (pin) => finish(async () => {
    if (limitMode) {
      const o = await createLimit({ chain, mint: token.mint, side, quoteSymbol: paySym, amount: lAll ? 'max' : lAmount, target, days, acceptRisk: true, slippageBps: slip }, pin);
      setPhase('success');
      Vibration.vibrate([0, 70, 90, 70]);
      await new Promise((res) => setTimeout(res, 450));
      setPlaced(o);
      setPinBusy(false); setGate(false); setPhase('idle');
      if (onOrder) onOrder();
      return;
    }
    const soldBefore = !buying && !ownWallet ? lastSale(chain, token.mint) : null;
    const r = await executeDex(quote.quoteId, pin);
    setSubmitted(!!r.pending);
    setPhase('success');
    Vibration.vibrate([0, 70, 90, 70]);
    await new Promise((res) => setTimeout(res, 450));
    setReceipt(r); setQuote(null); setAmount(''); setUsdAmt(0);
    setPinBusy(false); setGate(false); setPhase('idle');
    onDone();
    if (soldBefore && r.pending && !r.pnl) waitForSale(chain, token.mint, soldBefore).then((card) => { if (card) setReceipt((x) => (x && x.txHash === r.txHash ? Object.assign({}, x, { pnl: card }) : x)); });
    if (r.pending) setTimeout(() => { try { onDone(); } catch (e) { /* screen closed */ } }, 7000);
  });
  const submit = () => onPin(undefined);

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
        <Pressable key={String(k)} onPress={() => onPress(k)} style={({ pressed }) => [styles.qchip, active === k && styles.qchipOn, pressed && { transform: [{ scale: 0.95 }], backgroundColor: p.keyEdge }]}>
          <Text style={[styles.qchipText, active === k && { color: GOLD }]}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );

  const moves = (items, onPress) => (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.moveRow}>
      {items.map(([k, l]) => (
        <Pressable key={String(k)} onPress={() => onPress(k)} style={({ pressed }) => [styles.pchip, pressed && { transform: [{ scale: 0.94 }] }]}>
          <Text style={styles.qchipText}>{l}</Text>
        </Pressable>
      ))}
      <Pressable onPress={custom} style={({ pressed }) => [styles.pchip, field === 'pct' && styles.qchipOn, pressed && { transform: [{ scale: 0.94 }] }]}>
        <Feather name="edit-3" size={13} color={field === 'pct' ? '#7DD3FC' : p.text} />
        <Text style={[styles.qchipText, field === 'pct' && { color: '#7DD3FC' }]}>Custom</Text>
      </Pressable>
    </ScrollView>
  );

  const keypad = (
    <View style={{ marginTop: 8 }}>
      {KEYS.map((row) => (
        <View key={row.join('')} style={styles.keyRow}>
          {row.map((k) => <Key key={k} k={k} p={p} onPress={press} onLong={() => press('clear')} />)}
        </View>
      ))}
    </View>
  );

  const cta = (enabled, onPress, text) => (
    <Pressable disabled={!enabled} onPress={onPress} style={({ pressed }) => [{ marginTop: 10, opacity: enabled ? 1 : 0.4, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
      <LinearGradient colors={buying ? [UP, '#047857'] : [DOWN, '#BE123C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.button, enabled && { shadowColor: buying ? UP : DOWN, shadowOpacity: 0.55, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 8 }]}>
        {enabled ? <Shimmer radius={22} /> : null}
        <Text style={styles.buttonText}>{text}</Text>
      </LinearGradient>
    </Pressable>
  );

  const head = (
    <View>
      <View style={styles.titleRow}>
        <Coin token={token} size={38} ring={GOLD} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[styles.title, serif]} numberOfLines={1}>{heading}</Text>
          <Text style={styles.dim} numberOfLines={1}>{(chain === 'solana' ? 'Solana' : chain === 'base' ? 'Base' : chain === 'robinhood' ? 'Robinhood Chain' : 'BNB Chain') + '  ·  ' + formatPrice(token.usdPrice)}</Text>
        </View>
        <Pressable onPress={onClose} hitSlop={12} style={styles.close}><Feather name="x" size={18} color={p.sub} /></Pressable>
      </View>
      <SegTabs items={[['market', 'Market'], ['limit', 'Limit order']].filter(([k]) => k === 'market' || !ownWallet)} value={mode} onChange={(k) => { setMode(k); setError(''); if (k === 'limit' && paySym === 'NGN') setPaySym(PAYS[0]); }} p={p} accent={buying ? UP : DOWN} />
    </View>
  );

  const paySwitch = (
    <View style={styles.payRow}>
      <Text style={styles.dim}>{buying ? 'Pay with' : 'Receive in'}</Text>
      <View style={styles.segment}>
        {(nairaOn && !limitMode ? ['NGN'].concat(PAYS) : PAYS).map((s) => (
          <Pressable key={s} onPress={() => { clear(); setPaySym(s); if (buying) { setAmount(''); setUsdAmt(0); setSellAll(false); setLAmount(''); setLAll(false); } }} style={[styles.segItem, paySym === s && { backgroundColor: c.violet }]}>
            <Text style={[styles.segText, paySym === s && { color: '#fff' }]}>{s}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );

  const payCoin = <TokenIcon symbol={paySym} size={28} />;
  const tokenCoin = <Coin token={token} size={28} />;
  const chainName = chain === 'solana' ? 'Solana' : chain === 'base' ? 'Base' : chain === 'robinhood' ? 'Robinhood Chain' : 'BNB Chain';


  // Slippage: 5% is set on every trade unless the person picks another one.
  const SLIPS = [[500, '5%'], [1000, '10%'], [1500, '15%']];
  const pickSlip = (v) => { Vibration.vibrate(8); setCustomOn(false); setCustomTxt(''); if (v !== slip) { clear(); setSlip(v); } };
  const onCustom = (t) => {
    const s = String(t).replace(',', '.').replace(/[^0-9.]/g, '').slice(0, 5);
    setCustomTxt(s);
    const n = parseFloat(s);
    if (n > 0) { const bps = Math.round(Math.min(50, Math.max(0.1, n)) * 100); if (bps !== slip) { clear(); setSlip(bps); } }
  };
  const slipText = (slip / 100) + '%';
  const slipBlock = (
    <View style={{ marginTop: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={styles.dim}>Slippage</Text>
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', gap: 6 }}>
          {SLIPS.map(([v, l]) => (
            <Pressable key={v} onPress={() => pickSlip(v)} style={[styles.sChip, !customOn && slip === v && styles.qchipOn]}>
              <Text style={[styles.qchipText, !customOn && slip === v && { color: GOLD }]}>{l}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => { Vibration.vibrate(8); setCustomOn(true); }} style={[styles.sChip, customOn && styles.qchipOn]}>
            <Text style={[styles.qchipText, customOn && { color: GOLD }]}>{customOn && customTxt ? customTxt + '%' : 'Custom'}</Text>
          </Pressable>
        </View>
      </View>
      {customOn ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 8, gap: 8 }}>
          <Text style={styles.dim}>Custom slippage</Text>
          <TextInput value={customTxt} onChangeText={onCustom} keyboardType="decimal-pad" placeholder="7" placeholderTextColor={p.sub} maxLength={5} style={{ flex: 1, height: 38, borderRadius: 12, borderWidth: 1, borderColor: p.keyEdge, color: p.text, paddingHorizontal: 12, fontSize: 15, fontWeight: '800' }} />
          <Text style={{ color: p.text, fontSize: 15, fontWeight: '800' }}>%</Text>
        </View>
      ) : null}
      <Text style={[styles.dim, { marginTop: 6, lineHeight: 17 }, slip >= 1500 && { color: GOLD }]}>
        {slipText + ' slippage is set for this trade. ' + (slip >= 1500 ? 'High slippage can mean a worse price. ' : '') + 'Tiny tokens move fast, so a trade can fill a little away from the price you see. Change it above if you want.'}
      </Text>
    </View>
  );

  const maxNote = buying && paySym === nativeSym ? <Text style={[styles.dim, { marginTop: 8 }]}>{'Max keeps ' + reserve + ' ' + nativeSym + ' for network costs.'}</Text> : null;

  let body;
  if (placed) {
    const sd = buying ? UP : DOWN;
    body = (
      <View style={{ alignItems: 'center', paddingTop: 8 }}>
        <Pop><Burst color={sd}><View style={[styles.seal, { borderColor: sd, shadowColor: sd, shadowOpacity: 0.7, shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 8 }]}><Feather name="clock" size={28} color={sd} /></View></Burst></Pop>
        <Text style={[styles.received, serif]}>Order placed</Text>
        <Text style={[styles.dim, { textAlign: 'center', lineHeight: 19, paddingHorizontal: 12 }]}>We are watching the price for you. Nothing is spent until it is reached.</Text>
        <Ticket buying={buying} token={token} paySym={paySym} placed={placed} days={days} p={p} fmt={formatPrice} />
        <Text style={[styles.dim, { textAlign: 'center', marginTop: 12 }]}>You can cancel it any time from the token page.</Text>
        <Pressable onPress={onClose} style={{ alignSelf: 'stretch', marginTop: 14 }}>
          <LinearGradient colors={[c.violet, '#5B21B6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.button}>
            <Shimmer radius={22} />
            <Text style={styles.buttonText}>Done</Text>
          </LinearGradient>
        </Pressable>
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
        <Pop><Burst color={p.accent}><View style={styles.seal}><Feather name="check" size={30} color={p.accent} /></View></Burst></Pop>
        <Text style={styles.dim}>{receipt.pending ? 'Submitted. You should receive about' : 'You received'}</Text>
        <Text style={[styles.received, serif]} numberOfLines={1} adjustsFontSizeToFit>{num(receipt.toAmount) + ' ' + receipt.toSymbol}</Text>
        {receipt.pending ? <Text style={[styles.dim, { textAlign: 'center', marginTop: 6, paddingHorizontal: 16 }]}>Confirming on the network. It shows in your Wallet in a few seconds, and you get a notification when it is done.</Text> : null}
        <View style={[styles.slip, { alignSelf: 'stretch', minHeight: 0 }]}>{line('Paid', num(receipt.fromAmount) + ' ' + receipt.fromSymbol)}</View>
        {receipt.txHash ? (
          <Pressable onPress={() => Linking.openURL(receipt.explorer || 'https://solscan.io/tx/' + receipt.txHash)} style={{ padding: 14 }}>
            <Text style={styles.link}>{chain === 'solana' ? 'View on Solscan' : chain === 'base' ? 'View on Basescan' : chain === 'robinhood' ? 'View on explorer' : 'View on BscScan'}</Text>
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
    const targetOn = field !== 'amount';
    body = (
      <View>
        {head}
        <Rise k="limit">
          {paySwitch}
          {slipBlock}
          <Card p={p} active={targetOn}>
            <Pressable onPress={() => setField('target')}>
              <View style={styles.cardHead}>
                <Text style={styles.dim}>{buying ? 'Buy when the price falls to' : 'Sell when the price reaches'}</Text>
                <Text style={styles.dim}>{'Now ' + formatPrice(token.usdPrice)}</Text>
              </View>
              <View style={styles.valueRow}>
                <Text style={[styles.fieldValue, serif, !String(lTarget || '') && { color: p.sub }]} numberOfLines={1} adjustsFontSizeToFit>{lTarget ? '$' + lTarget : '$0.00'}</Text>
                {field === 'target' ? <Caret color={GOLD} /> : null}
                <View style={{ flex: 1 }} />
                {dropPct != null ? (
                  <View style={[styles.pill, { backgroundColor: dropPct >= 0 ? 'rgba(16,185,129,0.14)' : 'rgba(244,63,94,0.14)' }]}>
                    <Text style={{ color: dropPct >= 0 ? UP : DOWN, fontSize: 12.5, fontWeight: '900' }}>{(dropPct >= 0 ? '+' : '') + dropPct.toFixed(1) + '%'}</Text>
                  </View>
                ) : null}
              </View>
            </Pressable>
            {moves(buying ? BUY_DROPS : SELL_RISES, aim)}
            <DistanceMeter pct={dropPct} buying={buying} p={p} />
            {field === 'pct' ? (
              <View style={styles.customRow}>
                <Text style={styles.dim}>{buying ? 'Price falls by' : 'Price rises by'}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={[styles.customValue, !lPct && { color: p.sub }]}>{lPct || '0'}</Text>
                  <Caret color={GOLD} />
                  <Text style={styles.customValue}>%</Text>
                </View>
              </View>
            ) : null}
          </Card>
          <Card p={p} active={!targetOn}>
            <Pressable onPress={() => setField('amount')}>
              <View style={styles.cardHead}>
                <Text style={styles.dim}>{buying ? 'You spend' : 'You sell'}</Text>
                <Text style={styles.dim}>{'Balance ' + num(balance) + ' ' + unit}</Text>
              </View>
              <View style={styles.valueRow}>
                <Text style={[styles.fieldValue, serif, !(lAll || lAmount) && { color: p.sub }]} numberOfLines={1} adjustsFontSizeToFit>{lAll ? 'All ' + num(holding) : lAmount || '0'}</Text>
                {!targetOn ? <Caret color={GOLD} /> : null}
                <View style={{ flex: 1 }} />
                <View style={styles.unitTag}>{buying ? payCoin : tokenCoin}<Text style={styles.coinText}>{unit}</Text></View>
              </View>
              {estimate ? <Text style={[styles.dim, { marginTop: 6 }]}>{estimate}</Text> : null}
            </Pressable>
            {chips([[0.25, '25%'], [0.5, '50%'], [1, 'Max']], part, null)}
            {maxNote}
          </Card>
          <View style={[styles.chipRow, { alignItems: 'center' }]}>
            <Text style={[styles.dim, { marginRight: 4 }]}>Valid for</Text>
            {DAYS.map(([d, l]) => (
              <Pressable key={d} onPress={() => setDays(d)} style={[styles.qchip, days === d && styles.qchipOn]}><Text style={[styles.qchipText, days === d && { color: GOLD }]}>{l}</Text></Pressable>
            ))}
          </View>
          <Text style={[styles.dim, { textAlign: 'center', minHeight: 34, paddingTop: 10, lineHeight: 17 }, error && { color: DOWN }]}>
            {error || (limitOk ? 'Nothing is spent now. If the price is reached, we trade once at the best price then and notify you.' : 'Set a price and an amount. You can cancel the order any time.')}
          </Text>
          {keypad}
          {cta(limitOk, submit, limitText)}
        </Rise>
      </View>
    );
  } else if (inNaira && !buying) {
    body = (
      <View>
        {head}
        <Rise k="nairaSell">
          {paySwitch}
          <Text style={[styles.dim, { marginTop: 6, marginBottom: 8, lineHeight: 18 }]}>⚡ For a quicker sell, we recommend receiving {chain === 'solana' ? 'SOL or USDC' : PAYS.join(' or ')}. Naira takes a little longer because it swaps first.</Text>
          {slipBlock}
          <NairaSellPane token={token} chain={chain} holding={holding} slippageBps={slip} ui={{ p, styles, Card, reveal, typing }} onClose={onClose} onDone={onDone} />
        </Rise>
      </View>
    );
  } else if (inNaira) {
    body = (
      <View>
        {head}
        <Rise k="naira">
          {paySwitch}
          <NairaPane token={token} chain={chain} slippageBps={slip} balance={ngn.balance} ui={{ p, styles, Card, Key, reveal, typing }} onClose={onClose} onDone={onDone} />
        </Rise>
      </View>
    );
  } else {
    const getSym = buying ? token.symbol : paySym;
    const usdIn = quote ? '≈ $' + quote.usdValue.toFixed(2) : usdAmt ? '≈ $' + usdAmt : '';
    const usdOut = quote ? '≈ $' + (quote.usdOut != null ? Number(quote.usdOut) : quote.usdValue * (1 - quote.impactPct / 100)).toFixed(2) : '';
    const shownAmount = usdAmt ? (quote ? num(quote.fromAmount) : '...') : amount || '0';
    body = (
      <View>
        {head}
        <Rise k="market">
          {paySwitch}
          {slipBlock}
          {buying ? (
            <View style={{ marginTop: 14 }}>
              <Text style={styles.dim}>Quick buy</Text>
              {chips([[1, '$1'], [5, '$5'], [10, '$10'], [25, '$25'], [50, '$50']].filter(([u]) => u >= (minUsd || (chain === 'solana' ? 5 : 1))).slice(0, 4), quick, usdAmt || null)}
            </View>
          ) : null}
          <Card p={p} active={false}>
            <View style={styles.cardHead}><Text style={styles.dim}>You pay</Text><Text style={styles.dim}>{'Balance ' + num(balance) + ' ' + unit}</Text></View>
            <View style={styles.cardMain}>
              <View style={styles.coinChip}>{buying ? payCoin : tokenCoin}<Text style={styles.coinText}>{unit}</Text></View>
              <AmountInput
                show={shownAmount}
                raw={usdAmt ? '' : amount}
                auto={buying && !preset}
                reveal={reveal}
                accent={c.violet}
                style={[styles.amount, serif, over && { color: DOWN }, !amount && !usdAmt && { color: p.sub }]}
                onStart={() => { if (usdAmt) edit(''); }}
                onType={(t) => {
                  const bits = String(t).replace(/,/g, '.').replace(/[^0-9.]/g, '').split('.');
                  let v = bits.length > 1 ? (bits[0] || '0') + '.' + bits.slice(1).join('') : bits[0];
                  v = v.replace(/^0+(?=\d)/, '').slice(0, 15);
                  edit(v);
                  setError('');
                }}
              />
            </View>
            <Text style={[styles.dim, { textAlign: 'right', marginTop: 4, minHeight: 16 }]}>{usdIn}</Text>
            {chips([[0.25, '25%'], [0.5, '50%'], [1, 'Max']], part, null)}
            {maxNote}
            <View style={styles.midRow}>
              <View style={styles.hairFlex} />
              <View style={[styles.arrow, { borderColor: 'rgba(255,255,255,0.16)' }]}><Feather name="arrow-down" size={15} color={GOLD} /></View>
              <View style={styles.hairFlex} />
            </View>
            <View style={styles.cardHead}><Text style={styles.dim}>You get, about</Text><Text style={styles.dim}>{usdOut}</Text></View>
            <View style={styles.cardMain}>
              <View style={styles.coinChip}>{buying ? tokenCoin : payCoin}<Text style={styles.coinText}>{getSym}</Text></View>
              <View style={{ flex: 1, minHeight: 40, justifyContent: 'center' }}>
                {loading ? <View style={{ alignItems: 'flex-end' }}><ActivityIndicator color={c.violet} /></View>
                  : <FlashPrice value={quote ? quote.toAmount : null} style={[styles.amount, serif, { color: quote ? p.accent : p.sub }]} textProps={{ numberOfLines: 1, adjustsFontSizeToFit: true }}>{quote ? num(quote.toAmount) : '0'}</FlashPrice>}
              </View>
            </View>
          </Card>

          <View style={styles.slip}>
            {quote ? (
              <Rise k={quote.quoteId}>
                {line('Rate', '1 ' + quote.fromSymbol + ' ≈ ' + num(quote.toAmount / quote.fromAmount, 8) + ' ' + quote.toSymbol)}
                {quote.feeLabel ? line('UB3 fee', quote.feeLabel) : null}
                {quote.routeFeeBps > 0 ? line('Route fee', (quote.routeFeeBps / 100).toFixed(2) + '%') : null}
                {quote.impactPct != null ? line('Price impact', quote.impactPct.toFixed(2) + '%') : null}
                {quote.minReceived != null ? line('You get at least', num(quote.minReceived) + ' ' + quote.toSymbol) : null}
                <QuoteTimer expiresAt={quote.expiresAt} color={GOLD} track={p.keyEdge} />
              </Rise>
            ) : (
              <Text style={[styles.dim, { textAlign: 'center', paddingVertical: 10 }, error && { color: DOWN }]}>
                {error || (loading ? 'Getting the best price' : 'Tap a quick amount or type one to see your price.')}
              </Text>
            )}
          </View>

          {typing ? null : keypad}
          {cta(ready, submit, buttonText)}
        </Rise>
      </View>
    );
  }

  return (
    <>
      <Modal visible={visible && !busyElsewhere && !settling} transparent animationType="slide" onRequestClose={onClose}>
        <View style={styles.overlay}>
          <Pressable style={{ flex: 1 }} onPress={onClose} />
          <View ref={sheetRef} collapsable={false} style={[styles.sheet, { borderColor: buying ? 'rgba(16,185,129,0.5)' : 'rgba(244,63,94,0.5)' }]}>
            <View style={styles.grabber} />
            <SheetGlow color={buying ? UP : DOWN} />
            <ScrollView ref={scrollRef} onScroll={(e) => { scrollY.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={16} bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, 12) + 8 }}>
              {body}
              {typing ? <View style={{ height: typing }} /> : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <PinGate visible={gate} busy={pinBusy} errorCode={pinErr} onSubmit={onPin} onCancel={() => setGate(false)} />
      <ProcessingOverlay visible={phase !== 'idle'} phase={phase} title={phase === 'success' ? (limitMode ? 'Order placed' : submitted ? 'Trade submitted' : 'Trade complete') : limitMode ? 'Placing order' : heading} />
    </>
  );
}

const getStyles = (p) => StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(8,4,20,0.7)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '95%', backgroundColor: p.sheetBottom, borderTopLeftRadius: 32, borderTopRightRadius: 32, borderWidth: 1, borderColor: p.sheetEdge, borderBottomWidth: 0 },
  grabber: { alignSelf: 'center', width: 42, height: 4, borderRadius: 2, backgroundColor: p.keyEdge, marginTop: 10, marginBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  title: { color: p.text, fontSize: 22 },
  close: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: p.keyEdge, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.keyEdge, marginTop: 10 },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabOn: { borderBottomColor: '#7DD3FC' },
  tabText: { color: p.sub, fontSize: 14, fontWeight: '800' },
  amount: { color: p.colors.textPrimary, fontSize: 32, textAlign: 'right' },
  dim: { color: p.sub, fontSize: 12 },
  chipRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  qchip: { flex: 1, height: 38, borderRadius: 999, borderWidth: 1, borderColor: p.keyEdge, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.04)' },
  qchipOn: { borderColor: '#7DD3FC', backgroundColor: 'rgba(125,211,252,0.14)' },
  pchip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1, borderColor: p.keyEdge, backgroundColor: 'rgba(255,255,255,0.04)' },
  moveRow: { gap: 8, paddingTop: 12, paddingRight: 6 },
  customRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: p.keyEdge },
  customValue: { color: p.colors.textPrimary, fontSize: 22, fontWeight: '800' },
  qchipText: { color: p.text, fontSize: 13, fontWeight: '800' },
  sChip: { minWidth: 56, height: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: p.keyEdge, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.04)' },
  payRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 14 },
  segment: { flexDirection: 'row', backgroundColor: p.keyFill, borderWidth: 1, borderColor: p.keyEdge, borderRadius: 18, padding: 3 },
  segItem: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 15 },
  segText: { color: p.sub, fontSize: 12, fontWeight: '800' },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardMain: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  valueRow: { flexDirection: 'row', alignItems: 'center', marginTop: 8, minHeight: 44 },
  fieldValue: { color: p.colors.textPrimary, fontSize: 30, flexShrink: 1 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  unitTag: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4, paddingLeft: 4, paddingRight: 12, borderRadius: 22, borderWidth: 1, borderColor: p.keyEdge },
  midRow: { flexDirection: 'row', alignItems: 'center', height: 40, marginTop: 6 },
  hairFlex: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: p.keyEdge },
  arrow: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center', marginHorizontal: 10 },
  coinChip: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, paddingLeft: 5, paddingRight: 12, borderRadius: 24, borderWidth: 1, borderColor: p.keyEdge },
  coinText: { color: p.text, fontSize: 15, fontWeight: '800' },
  slip: { marginTop: 12, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: p.keyEdge, paddingVertical: 6, minHeight: 88, justifyContent: 'center' },
  line: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5, gap: 10 },
  lineValue: { color: p.text, fontSize: 14, fontWeight: '800', flexShrink: 1, textAlign: 'right' },
  keyRow: { flexDirection: 'row' },
  keyText: { color: p.text, fontSize: 24 },
  button: { height: 58, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.4 },
  seal: { width: 68, height: 68, borderRadius: 34, borderWidth: 1.5, borderColor: p.accent, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  received: { color: p.text, fontSize: 30, marginTop: 4, marginBottom: 8 },
  link: { color: p.colors.violetSoft, fontSize: 13, fontWeight: '800' },
  warnTitle: { color: p.text, fontSize: 21, marginBottom: 10 },
  warnRow: { flexDirection: 'row', gap: 10, paddingVertical: 8, alignItems: 'flex-start' },
  warnText: { flex: 1, color: p.text, fontSize: 13, lineHeight: 19 },
});
