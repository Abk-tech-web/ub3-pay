import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, StyleSheet, Alert, Dimensions, Vibration, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { LineChart } from 'react-native-chart-kit';
import { useTheme } from '../../context/ThemeContext';
import { spacing } from '../../config/theme';
import ActivityIndicator from '../../components/UB3Loader';
import PinGate from '../../components/PinGate';
import ProcessingOverlay from '../../components/ProcessingOverlay';
import { useAuth } from '../../context/AuthContext';
import { useWallet } from '../../context/WalletContext';
import { getToken, getTokenChart, quoteDex, executeDex, formatPrice, formatCompact } from '../../services/dexService';

const FRAMES = ['1H', '1D', '1W', '1M'];
const PIN_CODES = ['PIN_INVALID', 'PIN_LOCKED', 'PIN_NOT_SET', 'PIN_REQUIRED'];
const MESSAGES = {
  below_minimum: 'This amount is below the minimum trade.',
  above_maximum: 'This amount is above the maximum trade.',
  insufficient_balance: 'Not enough balance. Keep a little SOL for network fees.',
  insufficient_gas: 'You need a little SOL in your wallet to pay the network fee.',
  no_liquidity: 'No route for this trade right now. Try another amount.',
  price_impact: 'This trade would lose too much value because liquidity is low. Try a smaller amount.',
  price_unavailable: 'No price for this token right now.',
  balance_unavailable: 'Could not read your balance. Try again.',
  invalid_amount: 'Enter a valid amount.',
  quote_expired: 'The price changed. Get a new quote.',
  swap_pending_support: 'Your trade is being checked. Check your balance before trying again, or contact customer service.',
};
const message = (c) => MESSAGES[c] || 'The trade could not be completed. Please try again.';
const num = (n) => (n ? n.toFixed(6).replace(/\.?0+$/, '') : '0');

export default function DexTokenScreen({ route, navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const { mint } = route.params;
  const { user } = useAuth();
  const { refreshPortfolio } = useWallet();
  const [token, setToken] = useState(route.params.token || null);
  const [holding, setHolding] = useState(0);
  const [pay, setPay] = useState({});
  const [tf, setTf] = useState('1D');
  const [points, setPoints] = useState(null);
  const [side, setSide] = useState('buy');
  const [quoteSymbol, setQuoteSymbol] = useState('SOL');
  const [amount, setAmount] = useState('');
  const [sellAll, setSellAll] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [quote, setQuote] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [gateOpen, setGateOpen] = useState(false);
  const [pinBusy, setPinBusy] = useState(false);
  const [pinErr, setPinErr] = useState('');
  const [phase, setPhase] = useState('idle');

  const load = useCallback(() => getToken(mint)
    .then((r) => { setToken(r.token); setHolding(r.holding); setPay(r.pay || {}); })
    .catch(() => setError('Could not load this token.')), [mint]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    let alive = true;
    setPoints(null);
    getTokenChart(mint, tf)
      .then((r) => { if (alive) setPoints(r.points || []); })
      .catch(() => { if (alive) setPoints([]); });
    return () => { alive = false; };
  }, [mint, tf]);

  const reset = () => { setQuote(null); setError(''); };
  const risky = !!(token && token.warnings && token.warnings.length);
  const prices = (points || []).map((p) => p.price);
  const up = prices.length > 1 ? prices[prices.length - 1] >= prices[0] : true;
  const line = up ? '#22c55e' : '#ef4444';

  const getQuote = async () => {
    setBusy(true);
    reset();
    try {
      setQuote(await quoteDex({ mint, side, quoteSymbol, amount: sellAll ? 'max' : amount.replace(',', '.'), acceptRisk: accepted }));
    } catch (e) {
      setError(message(e.code));
    } finally {
      setBusy(false);
    }
  };

  const onPin = async (pin) => {
    setPinErr('');
    setPinBusy(true);
    setPhase('processing');
    try {
      const r = await executeDex(quote.quoteId, pin);
      setPinBusy(false);
      setGateOpen(false);
      setPhase('success');
      Vibration.vibrate([0, 70, 90, 70]);
      await new Promise((res) => setTimeout(res, 1300));
      setPhase('idle');
      setQuote(null);
      setAmount('');
      setSellAll(false);
      load();
      if (refreshPortfolio && user) refreshPortfolio(user.uid);
      Alert.alert('Trade complete', 'You received ' + num(r.toAmount) + ' ' + r.toSymbol);
    } catch (e) {
      setPhase('idle');
      setPinBusy(false);
      const c = e.code || e.message;
      if (PIN_CODES.indexOf(c) >= 0) { setPinErr(c); return; }
      setGateOpen(false);
      setQuote(null);
      Alert.alert('Trade failed', message(c));
    }
  };

  const paySymbol = side === 'buy' ? quoteSymbol : (token && token.symbol);
  const balance = side === 'buy' ? pay[quoteSymbol] || 0 : holding;
  const canQuote = (sellAll || parseFloat(amount) > 0) && (!risky || accepted) && !busy;

  const pill = (on, label, onPress) => (
    <Pressable key={label} onPress={onPress} style={[styles.pill, on && styles.pillOn]}>
      <Text style={[styles.pillText, on && { color: '#fff' }]}>{label}</Text>
    </Pressable>
  );
  const stat = (label, value) => (
    <View style={styles.stat}><Text style={styles.dim}>{label}</Text><Text style={styles.statValue}>{value}</Text></View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView contentContainerStyle={{ padding: spacing(5), paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Pressable onPress={() => navigation.goBack()} hitSlop={12}><Feather name="arrow-left" size={22} color={colors.textPrimary} /></Pressable>
            <Text style={styles.title}>{token ? token.symbol : 'Token'}</Text>
          </View>

          {token ? (
            <>
              <Text style={styles.price}>{formatPrice(token.usdPrice)}</Text>
              {token.change24h != null ? <Text style={{ color: token.change24h >= 0 ? colors.success : colors.danger, fontWeight: '800' }}>{(token.change24h >= 0 ? '+' : '') + token.change24h.toFixed(2) + '% (24h)'}</Text> : null}
              <Text style={styles.address} selectable>{mint}</Text>
            </>
          ) : null}

          <View style={styles.card}>
            {points === null ? <View style={styles.chartBox}><ActivityIndicator color={colors.violet} /></View>
              : prices.length > 1 ? (
                <LineChart
                  data={{ datasets: [{ data: prices }] }}
                  width={Dimensions.get('window').width - spacing(16)}
                  height={170}
                  withDots={false}
                  withInnerLines={false}
                  withOuterLines={false}
                  withHorizontalLabels={false}
                  withVerticalLabels={false}
                  chartConfig={{ backgroundGradientFrom: colors.bgCard, backgroundGradientTo: colors.bgCard, color: () => line, strokeWidth: 3, fillShadowGradient: line, fillShadowGradientOpacity: 0.18, decimalPlaces: 8 }}
                  style={{ paddingRight: 0 }}
                />
              ) : <View style={styles.chartBox}><Text style={styles.dim}>No chart data</Text></View>}
            <View style={styles.pillRow}>{FRAMES.map((f) => pill(tf === f, f, () => setTf(f)))}</View>
            <Text style={styles.credit}>Chart data: GeckoTerminal</Text>
          </View>

          {token ? (
            <View style={[styles.card, styles.stats]}>
              {stat('Market cap', formatCompact(token.mcap))}
              {stat('Liquidity', formatCompact(token.liquidity))}
              {stat('Volume 24h', formatCompact(token.volume24h))}
              {stat('Holders', token.holders ? token.holders.toLocaleString('en-US') : '-')}
            </View>
          ) : null}

          {risky ? (
            <View style={styles.warn}>
              <Text style={styles.warnTitle}>Check before you trade</Text>
              {token.warnings.map((w) => <Text key={w} style={styles.warnText}>{'• ' + w}</Text>)}
              <Pressable style={styles.check} onPress={() => { setAccepted(!accepted); reset(); }}>
                <Feather name={accepted ? 'check-square' : 'square'} size={18} color={colors.textPrimary} />
                <Text style={styles.checkText}>I understand I could lose all the money I put in</Text>
              </Pressable>
            </View>
          ) : null}

          <View style={styles.card}>
            <View style={styles.pillRow}>
              {pill(side === 'buy', 'Buy', () => { setSide('buy'); setAmount(''); setSellAll(false); reset(); })}
              {pill(side === 'sell', 'Sell', () => { setSide('sell'); setAmount(''); setSellAll(false); reset(); })}
            </View>
            <Text style={[styles.dim, { marginTop: spacing(3) }]}>{side === 'buy' ? 'Pay with' : 'Receive'}</Text>
            <View style={styles.pillRow}>{['SOL', 'USDC', 'USDT'].map((s) => pill(quoteSymbol === s, s, () => { setQuoteSymbol(s); if (side === 'buy') setAmount(''); reset(); }))}</View>
            <TextInput
              style={styles.input}
              placeholder={'Amount in ' + (paySymbol || '')}
              placeholderTextColor={colors.textSecondary}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={(v) => { setAmount(v); setSellAll(false); reset(); }}
            />
            <View style={styles.balanceRow}>
              <Text style={styles.dim}>{'Balance: ' + num(balance) + ' ' + (paySymbol || '')}</Text>
              {side === 'sell' && holding > 0 ? <Pressable onPress={() => { setAmount(String(holding)); setSellAll(true); reset(); }}><Text style={styles.max}>SELL ALL</Text></Pressable> : null}
            </View>

            {quote ? (
              <View style={styles.quoteBox}>
                <Text style={styles.receive}>{'You get about ' + num(quote.toAmount) + ' ' + quote.toSymbol}</Text>
                <Text style={styles.dim}>{'Fee: ' + quote.feeLabel + ' (included)'}</Text>
                <Text style={styles.dim}>{'Value lost to price and fees: ' + quote.impactPct + '%'}</Text>
              </View>
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable
              disabled={busy || (!quote && !canQuote)}
              style={[styles.button, !quote && !canQuote && { opacity: 0.45 }]}
              onPress={() => {
                if (!quote) { getQuote(); return; }
                if (Date.now() > quote.expiresAt) { setQuote(null); setError(message('quote_expired')); return; }
                setPinErr('');
                setGateOpen(true);
              }}
            >
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>{quote ? 'Confirm ' + side : 'Get quote'}</Text>}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      <PinGate visible={gateOpen} busy={pinBusy} errorCode={pinErr} onSubmit={onPin} onCancel={() => setGateOpen(false)} />
      <ProcessingOverlay visible={phase !== 'idle'} phase={phase} title={phase === 'success' ? 'Trade complete' : 'Trading'} />
    </SafeAreaView>
  );
}

const getStyles = (colors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing(4) },
  title: { color: colors.textPrimary, fontSize: 22, fontWeight: '800', marginLeft: spacing(4) },
  price: { color: colors.textPrimary, fontSize: 32, fontWeight: '900' },
  address: { color: colors.textSecondary, fontSize: 11, marginTop: spacing(2) },
  card: { backgroundColor: colors.bgCard, borderRadius: 24, borderWidth: 1, borderColor: colors.border, padding: spacing(3), marginTop: spacing(4) },
  chartBox: { height: 170, alignItems: 'center', justifyContent: 'center' },
  credit: { color: colors.textSecondary, fontSize: 10, textAlign: 'right', marginTop: spacing(2) },
  pillRow: { flexDirection: 'row', marginTop: spacing(2) },
  pill: { flex: 1, alignItems: 'center', paddingVertical: spacing(2), borderRadius: 999, borderWidth: 1, borderColor: colors.border, marginHorizontal: 3 },
  pillOn: { backgroundColor: colors.violet, borderColor: colors.violet },
  pillText: { color: colors.textSecondary, fontSize: 13, fontWeight: '800' },
  stats: { flexDirection: 'row', flexWrap: 'wrap' },
  stat: { width: '50%', padding: spacing(2) },
  statValue: { color: colors.textPrimary, fontSize: 15, fontWeight: '800', marginTop: 2 },
  dim: { color: colors.textSecondary, fontSize: 12 },
  warn: { backgroundColor: 'rgba(245,158,11,0.12)', borderRadius: 20, padding: spacing(4), marginTop: spacing(4) },
  warnTitle: { color: colors.warning, fontSize: 14, fontWeight: '800', marginBottom: spacing(2) },
  warnText: { color: colors.textPrimary, fontSize: 12, marginBottom: 4 },
  check: { flexDirection: 'row', alignItems: 'center', marginTop: spacing(3) },
  checkText: { flex: 1, color: colors.textPrimary, fontSize: 12, fontWeight: '700', marginLeft: spacing(2) },
  input: { height: 52, borderRadius: 16, borderWidth: 1, borderColor: colors.border, paddingHorizontal: spacing(4), color: colors.textPrimary, fontSize: 18, fontWeight: '700', marginTop: spacing(3) },
  balanceRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing(2) },
  max: { color: colors.violet, fontSize: 12, fontWeight: '900' },
  quoteBox: { marginTop: spacing(3), gap: 4 },
  receive: { color: colors.violet, fontSize: 17, fontWeight: '900' },
  error: { color: colors.danger, fontSize: 13, marginTop: spacing(3) },
  button: { height: 52, borderRadius: 999, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center', marginTop: spacing(3) },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
