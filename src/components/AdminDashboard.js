import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, View, Text, ScrollView, TouchableOpacity, TextInput, Animated, Easing, StyleSheet, RefreshControl, Platform } from 'react-native';
import { apiGet, apiPost } from '../services/api';

const C = { bg: '#070b18', card: '#0f1530', card2: '#141b3b', line: '#1e2750', text: '#f2f4ff', dim: '#8791b8', violet: '#7c5cff', violet2: '#a99bff', green: '#2ee59d', red: '#ff5d7a', amber: '#ffc35a', blue: '#4cc9ff' };
const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace';
const usd = (n) => '$' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
const int = (n) => Number(n || 0).toLocaleString();
const ngn = (n) => '\u20A6' + Number(n || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });
const when = (t) => (t ? new Date(t).toLocaleString() : '-');
const LABEL = { signin_failed: 'Failed sign-ins', bruteforce: 'Brute-force', vpn_blocked: 'VPN blocked', vpn_detected: 'VPN detected', rate_limited: 'Rate limited', blocked_ip: 'Blocked IP', blocked_address: 'Blocked address', new_country_login: 'New-country login', new_device_login: 'New device confirmed', device_otp_failed: 'Wrong device code', device_otp_locked: 'Device code locked', device_blocked: 'Unconfirmed device blocked', admin_denied: 'Admin denied', signin_ok: 'Sign-in' };
const SEV = { high: C.red, medium: C.amber, low: C.blue, info: C.green };
const pad = (n) => (n < 10 ? '0' + n : '' + n);

// ---------- small building blocks ----------
function FadeIn({ index = 0, children, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 480, delay: Math.min(index, 12) * 70, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [v, index]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]}>{children}</Animated.View>;
}

function CountUp({ value, format = int, style }) {
  const v = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = v.addListener(({ value: x }) => setShown(x));
    Animated.timing(v, { toValue: Number(value) || 0, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => v.removeListener(id);
  }, [value, v]);
  return <Text style={style}>{format(shown)}</Text>;
}

function Pulse({ color = C.green, size = 9 }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true })); l.start(); return () => l.stop(); }, [v]);
  return (
    <View style={{ width: size * 2.6, height: size * 2.6, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: size, height: size, borderRadius: size, backgroundColor: color, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }] }} />
      <View style={{ width: size, height: size, borderRadius: size, backgroundColor: color }} />
    </View>
  );
}

function Shimmer({ h = 90, style }) {
  const v = useRef(new Animated.Value(0.35)).current;
  useEffect(() => { const l = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 0.8, duration: 700, useNativeDriver: true }), Animated.timing(v, { toValue: 0.35, duration: 700, useNativeDriver: true })])); l.start(); return () => l.stop(); }, [v]);
  return <Animated.View style={[{ height: h, borderRadius: 18, backgroundColor: C.card2, opacity: v, marginBottom: 12 }, style]} />;
}
const Loading = () => (<View><View style={{ flexDirection: 'row' }}><Shimmer style={{ flex: 1, marginRight: 12 }} /><Shimmer style={{ flex: 1 }} /></View><View style={{ flexDirection: 'row' }}><Shimmer style={{ flex: 1, marginRight: 12 }} /><Shimmer style={{ flex: 1 }} /></View><Shimmer h={190} /></View>);

function Ambient() {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.sequence([Animated.timing(a, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }), Animated.timing(a, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true })])); l.start(); return () => l.stop(); }, [a]);
  const orb = (color, size, left, top, dx, dy, op) => (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left, top, width: size, height: size, borderRadius: size, backgroundColor: color, opacity: op, transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) }, { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) }] }} />
  );
  return (<View pointerEvents="none" style={StyleSheet.absoluteFill}>{orb(C.violet, 320, -120, -140, 60, 40, 0.16)}{orb(C.blue, 240, 170, 60, -50, 70, 0.08)}{orb(C.green, 200, -80, 520, 40, -60, 0.05)}</View>);
}

function Press({ onPress, style, children }) {
  const sc = useRef(new Animated.Value(1)).current;
  const to = (v) => Animated.spring(sc, { toValue: v, friction: 6, tension: 220, useNativeDriver: true }).start();
  return (
    <TouchableOpacity activeOpacity={1} onPress={onPress} onPressIn={() => to(0.96)} onPressOut={() => to(1)}>
      <Animated.View style={[style, { transform: [{ scale: sc }] }]}>{children}</Animated.View>
    </TouchableOpacity>
  );
}

function TabSlide({ children }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(v, { toValue: 1, friction: 9, tension: 70, useNativeDriver: true }).start(); }, [v]);
  return <Animated.View style={{ opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) }] }}>{children}</Animated.View>;
}

function useNow() {
  const [n, setN] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setN(new Date()), 1000); return () => clearInterval(t); }, []);
  return n;
}

// ---------- cards ----------
const Tile = ({ label, value, format, sub, color = C.violet, index }) => (
  <FadeIn index={index} style={s.tileWrap}>
    <View style={s.tile}>
      <View pointerEvents="none" style={{ position: 'absolute', right: -26, top: -26, width: 84, height: 84, borderRadius: 42, backgroundColor: color, opacity: 0.13 }} />
      <View style={[s.tileBar, { backgroundColor: color }]} />
      <Text style={s.tileLabel}>{label}</Text>
      {typeof value === 'number' ? <CountUp value={value} format={format} style={s.tileValue} /> : <Text style={s.tileValue}>{value}</Text>}
      {sub ? <Text style={s.tileSub}>{sub}</Text> : null}
    </View>
  </FadeIn>
);
const Card = ({ title, right, children, index }) => (
  <FadeIn index={index} style={s.card}>
    <View style={s.cardHead}><Text style={s.cardTitle}>{title}</Text>{right}</View>
    {children}
  </FadeIn>
);
const Empty = ({ t }) => <Text style={s.empty}>{t}</Text>;

// ---------- charts ----------
function BarChart({ data, field, fmt = int, color = C.violet }) {
  const keys = Object.keys(data || {}).sort();
  const [sel, setSel] = useState(null);
  const grow = useRef(new Animated.Value(0)).current;
  useEffect(() => { grow.setValue(0); Animated.timing(grow, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [data, field, grow]);
  if (!keys.length) return <Empty t="No data in this period yet." />;
  const max = Math.max.apply(null, keys.map((k) => data[k][field] || 0)) || 1;
  const H = 130;
  const shownKey = sel && data[sel] ? sel : keys[keys.length - 1];
  return (
    <View>
      <Text style={s.tip}>{shownKey}  <Text style={{ color: C.text, fontWeight: '800' }}>{fmt(data[shownKey][field] || 0)}</Text></Text>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ height: H, justifyContent: 'space-between', marginRight: 8 }}>
          <Text style={s.axis}>{fmt(max)}</Text><Text style={s.axis}>{fmt(max / 2)}</Text><Text style={s.axis}>0</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flex: 1 }}>
          <View>
            <View style={{ height: H, flexDirection: 'row', alignItems: 'flex-end', borderBottomWidth: 1, borderColor: C.line }}>
              {[0, 0.5, 1].map((g) => <View key={g} pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: g * (H - 1), height: 1, backgroundColor: C.line, opacity: 0.55 }} />)}
              {keys.map((k) => {
                const target = Math.max(4, ((data[k][field] || 0) / max) * (H - 8));
                const on = k === shownKey;
                return (
                  <TouchableOpacity key={k} activeOpacity={0.8} onPress={() => setSel(k)} style={{ width: 34, alignItems: 'center', justifyContent: 'flex-end', height: H }}>
                    <Animated.View style={{ width: 20, height: grow.interpolate({ inputRange: [0, 1], outputRange: [3, target] }), borderTopLeftRadius: 7, borderTopRightRadius: 7, backgroundColor: on ? color : color + '88' }} />
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', marginTop: 6 }}>{keys.map((k) => <Text key={k} style={[s.axis, { width: 34, textAlign: 'center' }]}>{k.slice(5)}</Text>)}</View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

function LineChart({ series, labels, height = 140 }) {
  const [w, setW] = useState(0);
  const reveal = useRef(new Animated.Value(0)).current;
  useEffect(() => { reveal.setValue(0); if (w) Animated.timing(reveal, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [w, series, reveal]);
  const n = labels.length;
  const max = Math.max(1, ...series.flatMap((x) => x.values));
  const padX = 10, padY = 12;
  const px = (i) => padX + (n <= 1 ? (w - padX * 2) / 2 : (i * (w - padX * 2)) / (n - 1));
  const py = (v) => padY + (1 - v / max) * (height - padY * 2);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: height + 22 }}>
      <View style={{ height }}>
        {[0, 0.5, 1].map((g) => <View key={g} style={{ position: 'absolute', left: 0, right: 0, top: padY + g * (height - padY * 2), height: 1, backgroundColor: C.line, opacity: 0.6 }} />)}
        {w > 0 ? (
          <Animated.View style={{ position: 'absolute', left: 0, top: 0, height, overflow: 'hidden', width: reveal.interpolate({ inputRange: [0, 1], outputRange: [0, w] }) }}>
            <View style={{ width: w, height }}>
              {series.map((se) => (
                <View key={se.name} style={StyleSheet.absoluteFill}>
                  {se.values.slice(1).map((v, i) => {
                    const x1 = px(i), y1 = py(se.values[i]), x2 = px(i + 1), y2 = py(v);
                    const len = Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1));
                    const ang = Math.atan2(y2 - y1, x2 - x1);
                    return <View key={i} style={{ position: 'absolute', left: (x1 + x2) / 2 - len / 2, top: (y1 + y2) / 2 - 1.5, width: len, height: 3, borderRadius: 2, backgroundColor: se.color, transform: [{ rotate: ang + 'rad' }] }} />;
                  })}
                  {se.values.map((v, i) => <View key={'d' + i} style={{ position: 'absolute', left: px(i) - 5, top: py(v) - 5, width: 10, height: 10, borderRadius: 5, backgroundColor: C.bg, borderWidth: 2.5, borderColor: se.color }} />)}
                </View>
              ))}
            </View>
          </Animated.View>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>{labels.map((l) => <Text key={l} style={s.axis}>{l.slice(5)}</Text>)}</View>
    </View>
  );
}

function ShareBar({ items }) {
  const total = items.reduce((a, b) => a + b.value, 0) || 1;
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { v.setValue(0); Animated.timing(v, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [items, v]);
  return (
    <View>
      <View style={{ flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', backgroundColor: C.line }}>
        {items.map((it) => <Animated.View key={it.label} style={{ height: 14, backgroundColor: it.color, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', Math.max(1, (it.value / total) * 100) + '%'] }) }} />)}
      </View>
      <View style={{ marginTop: 12 }}>
        {items.map((it) => (
          <View key={it.label} style={s.legend}>
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: it.color, marginRight: 9 }} />
            <Text style={s.legendLabel}>{it.label}</Text>
            <Text style={s.legendVal}>{it.text}</Text>
            <Text style={s.legendPct}>{Math.round((it.value / total) * 100)}%</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const Row = ({ title, sub, right, dot }) => (
  <View style={s.row}>
    {dot ? <View style={[s.dot, { backgroundColor: dot }]} /> : null}
    <View style={{ flex: 1 }}><Text style={s.rowTitle} numberOfLines={1}>{title}</Text>{sub ? <Text style={s.rowSub} numberOfLines={2}>{sub}</Text> : null}</View>
    {right != null ? <Text style={s.rowRight}>{right}</Text> : null}
  </View>
);

function MoneyCard() {
  const [m, setM] = useState(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () => apiGet('/money').then((r) => { if (alive) { setM(r); setBad(false); } }).catch(() => { if (alive) setBad(true); });
    load();
    const t = setInterval(load, 60000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  const show = (v) => (v == null ? '-' : ngn(v));
  const short = m && m.left != null && m.left < 0;
  return (
    <Card title="Naira money" index={0}>
      {!m ? <Empty t={bad ? 'Could not load.' : 'Loading...'} /> : (
        <View>
          <Row title="Daya naira balance" sub={m.daya == null ? 'Could not read Daya right now' : null} right={show(m.daya)} dot={C.blue} />
          <Row title="Daya USD, withdrawal" sub={m.usdNgnValue == null ? 'Daya rate not available, not counted below' : '\u2248 ' + ngn(m.usdNgnValue) + ' at ' + ngn(m.rate) + ' per dollar, counted below'} right={m.usdWithdrawal == null ? '-' : usd(m.usdWithdrawal)} dot={C.green} />
          <Row title="Daya USD, collection" sub="Move to withdrawal in Daya before sending. Not counted in the naira line" right={m.usdCollection == null ? '-' : usd(m.usdCollection)} dot={C.blue} />
          <Row title="Owed to users" sub={int(m.holders) + ' users with a balance' + (m.held > 0 ? ', plus ' + ngn(m.held) + ' held for review' : '')} right={show(m.owed + m.held)} dot={C.amber} />
          <Row title={short ? 'SHORT, top up Daya' : 'Left after users\' money'} sub={short ? 'Naira and USD together. Do not withdraw anything' : 'Not all profit: it also pays for airtime float and USDT you sold'} right={short ? '-' + ngn(-m.left) : show(m.left)} dot={short ? C.red : C.green} />
          <Row title="Deposit fees charged (Daya)" sub={'Today ' + ngn(m.feesToday) + '. Before Daya\'s own charge'} right={show(m.fees)} dot={C.violet} />
        </View>
      )}
    </Card>
  );
}

// ---------- tabs ----------
function OverviewTab({ days, setDays, d }) {
  const [metric, setMetric] = useState('tx');
  const palette = [C.violet, C.blue, C.green, C.amber, C.red];
  const f = d.fees || { usd: {}, ngn: {} };
  const n = d.naira || { byKind: {} };
  const cr = d.crypto || {};
  const NK = [['deposits', 'Deposits', C.green], ['withdrawals', 'Withdrawals', C.amber], ['transfers', 'UB3 ID transfers', C.violet], ['airtime', 'Airtime', C.blue], ['data', 'Data', C.red]];
  const TY = { send: 'Crypto sends', receive: 'Crypto received', swap: 'Swaps', ngn_withdrawal: 'Naira withdrawals', ngn_transfer: 'Naira transfers', ngn_deposit: 'Naira deposits', airtime: 'Airtime', data: 'Data', dex_trade: 'Dex trades' };
  const types = Object.keys((d.tx && d.tx.byType) || {}).sort((a, b) => d.tx.byType[b] - d.tx.byType[a]);
  const fm = metric === 'tx' ? int : metric === 'ngn' ? ngn : usd;
  const usdItems = [['Dex fees', f.usd.dex, C.violet], ['Swap fees', f.usd.swap, C.blue], ['Send fees', f.usd.send, C.green]].filter((x) => x[1] > 0);
  return (
    <View>
      <View style={s.chips}>{[[1, '24h'], [7, '7 days'], [30, '30 days'], [90, '90 days'], [0, 'All time']].map(([k, l]) => (<TouchableOpacity key={k} onPress={() => setDays(k)} style={[s.chip, days === k && s.chipOn]}><Text style={[s.chipText, days === k && { color: '#fff' }]}>{l}</Text></TouchableOpacity>))}</View>
      {d.capped ? <Text style={{ color: C.amber, fontSize: 12, marginBottom: 10 }}>This period is very large, so only the newest records are counted. Pick a shorter period for exact numbers.</Text> : null}

      <FadeIn index={0} style={s.hero}>
        <View pointerEvents="none" style={{ position: 'absolute', right: -40, top: -50, width: 170, height: 170, borderRadius: 85, backgroundColor: C.violet, opacity: 0.22 }} />
        <Text style={s.heroLabel}>Money through UB3 Pay</Text>
        <View style={{ flexDirection: 'row', marginTop: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={s.heroSub}>Naira</Text>
            <CountUp value={Number(n.volumeNgn) || 0} format={ngn} style={s.heroValue} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.heroSub}>Crypto (dollars)</Text>
            <CountUp value={Number(cr.volumeUsd) || 0} format={usd} style={s.heroValue} />
          </View>
        </View>
        <Text style={s.heroNote}>Dex volume is exact. Swap and send volume is estimated from the fees.</Text>
      </FadeIn>

      <View style={s.tiles}>
        <Tile index={1} label="Total transactions" value={Number(d.tx && d.tx.total) || 0} sub={int(d.tx && d.tx.failed) + ' failed, not counted'} color={C.violet} />
        <Tile index={2} label="Naira transactions" value={Number(n.count) || 0} color={C.green} />
        <Tile index={3} label="Fees earned (dollars)" value={Number(f.usd.total) || 0} format={usd} sub="Dex + swaps + sends" color={C.amber} />
        <Tile index={4} label="Fees earned (naira)" value={Number(f.ngn.total) || 0} format={ngn} sub="Deposits + withdrawals" color={C.blue} />
      </View>

      <MoneyCard />
      {d.wallets ? (
        <Card index={4} title="Wallets we pay from">
          <Row title="Payscribe wallet (bills)" sub={d.wallets.payscribeNgn == null ? 'Could not read it right now' : 'Bills are refused when this is lower than the amount'} right={d.wallets.payscribeNgn == null ? '-' : ngn(d.wallets.payscribeNgn)} dot={d.wallets.payscribeNgn != null && d.wallets.payscribeNgn >= 5000 ? C.green : C.red} />
          <Row title="Rewards wallet, USDC" sub={String(d.wallets.rewards.address).slice(0, 6) + '...' + String(d.wallets.rewards.address).slice(-6)} right={d.wallets.rewards.usdc == null ? '-' : usd(d.wallets.rewards.usdc)} dot={d.wallets.rewards.usdc != null && d.wallets.rewards.usdc >= 5 ? C.green : C.amber} />
          <Row title="Rewards wallet, SOL for fees" right={d.wallets.rewards.sol == null ? '-' : Number(d.wallets.rewards.sol).toFixed(4)} dot={d.wallets.rewards.sol != null && d.wallets.rewards.sol >= 0.002 ? C.green : C.amber} />
        </Card>
      ) : null}

      <Card index={5} title="Activity per day" right={
        <View style={{ flexDirection: 'row' }}>{[['tx', 'Txns'], ['ngn', 'Naira'], ['feesUsd', 'Fees']].map(([k, l]) => (<TouchableOpacity key={k} onPress={() => setMetric(k)} style={[s.mini, metric === k && s.miniOn]}><Text style={[s.miniText, metric === k && { color: '#fff' }]}>{l}</Text></TouchableOpacity>))}</View>}>
        <BarChart data={d.byDay} field={metric} fmt={fm} color={metric === 'tx' ? C.violet : metric === 'ngn' ? C.green : C.amber} />
      </Card>

      <Card index={6} title="Fees in dollars, by source">
        {usdItems.length ? <ShareBar items={usdItems.map(([label, v, color]) => ({ label, value: v, text: usd(v), color }))} /> : <Empty t="No fees in this period yet." />}
        <View style={{ marginTop: 10 }}>
          <Row title="Naira deposit fees" right={ngn(f.ngn.deposits)} dot={C.green} />
          <Row title="Naira withdrawal fees" right={ngn(f.ngn.withdrawals)} dot={C.amber} />
        </View>
        <Text style={[s.empty, { fontSize: 12, marginTop: 8 }]}>Not included: the 1% on buy and sell, and what the bill provider gives you on airtime and data. Those are not saved per transaction.</Text>
      </Card>

      <Card index={7} title="Naira by type">
        {NK.map(([k, l, col]) => (<Row key={k} title={l} sub={int(n.byKind[k] && n.byKind[k].count) + ' transactions'} right={ngn(n.byKind[k] && n.byKind[k].ngn)} dot={col} />))}
      </Card>

      <Card index={8} title="Crypto volume">
        <Row title="Dex trades" sub={int(cr.dexTrades) + ' trades, exact'} right={usd(cr.dexUsd)} dot={C.violet} />
        <Row title="Swaps" sub="estimated from fees" right={'\u2248 ' + usd(cr.swapUsd)} dot={C.blue} />
        <Row title="Sends" sub="estimated from fees" right={'\u2248 ' + usd(cr.sendUsd)} dot={C.green} />
      </Card>

      <Card index={9} title="Transactions by type">
        {types.length ? types.map((k, i) => <Row key={k} title={TY[k] || k} right={int(d.tx.byType[k])} dot={palette[i % palette.length]} />) : <Empty t="No transactions in this period." />}
      </Card>
    </View>
  );
}

function DexTab({ days, setDays, d }) {
  const [metric, setMetric] = useState('volumeUsd');
  const chains = Object.keys(d.byChain || {}).sort();
  const palette = [C.violet, C.blue, C.green, C.amber, C.red];
  return (
    <View>
      <View style={s.chips}>{[1, 7, 30, 90].map((n) => (<TouchableOpacity key={n} onPress={() => setDays(n)} style={[s.chip, days === n && s.chipOn]}><Text style={[s.chipText, days === n && { color: '#fff' }]}>{n === 1 ? '24h' : n + ' days'}</Text></TouchableOpacity>))}</View>
      <View style={s.tiles}>
        <Tile index={0} label="Volume" value={Number(d.volumeUsd) || 0} format={usd} color={C.violet} />
        <Tile index={1} label="Trades" value={Number(d.trades) || 0} color={C.blue} />
        <Tile index={2} label="Active traders" value={Number(d.traders) || 0} color={C.green} />
        <Tile index={3} label="Fees earned" value={Number(d.feesUsd) || 0} format={usd} color={C.amber} />
      </View>
      <Card index={4} title="Activity per day" right={
        <View style={{ flexDirection: 'row' }}>{[['volumeUsd', 'Volume'], ['trades', 'Trades']].map(([k, l]) => (<TouchableOpacity key={k} onPress={() => setMetric(k)} style={[s.mini, metric === k && s.miniOn]}><Text style={[s.miniText, metric === k && { color: '#fff' }]}>{l}</Text></TouchableOpacity>))}</View>}>
        <BarChart data={d.byDay} field={metric} fmt={metric === 'volumeUsd' ? usd : int} color={metric === 'volumeUsd' ? C.violet : C.blue} />
      </Card>
      <Card index={5} title="Volume by chain">
        {chains.length ? <ShareBar items={chains.map((c, i) => ({ label: c, value: d.byChain[c].volumeUsd || 0, text: usd(d.byChain[c].volumeUsd) + ' · ' + int(d.byChain[c].trades) + ' trades', color: palette[i % palette.length] }))} /> : <Empty t="No trades in this period." />}
      </Card>
      <Card index={6} title="Top tokens">{(d.topTokens || []).length ? d.topTokens.map((t, i) => <Row key={i} title={t.symbol} sub={t.chain + ' · ' + int(t.trades) + ' trades'} right={usd(t.volumeUsd)} dot={palette[i % palette.length]} />) : <Empty t="No trades in this period." />}</Card>
      <Card index={7} title="Top traders">{(d.topTraders || []).length ? d.topTraders.map((t, i) => <Row key={i} title={String(t.uid).slice(0, 16) + '…'} sub={int(t.trades) + ' trades'} right={usd(t.volumeUsd)} />) : <Empty t="No trades in this period." />}</Card>
      <Card index={8} title="Trades that need a check">{(d.incidents || []).length ? d.incidents.map((i, k) => <Row key={k} title={String(i.error || 'Unknown')} sub={when(i.createdAt)} dot={C.amber} />) : <Text style={[s.empty, { color: C.green }]}>All clear.</Text>}</Card>
    </View>
  );
}

function UsersTab({ u }) {
  const sg = u.signins7d || { ok: 0, failed: 0, byDay: {} };
  const days = Object.keys(sg.byDay || {}).sort();
  return (
    <View>
      <View style={s.tiles}>
        <Tile index={0} label="Total users" value={Number(u.total) || 0} color={C.violet} />
        <Tile index={1} label="Email verified" value={Number(u.verified) || 0} sub={int(u.unverified) + ' not verified'} color={C.green} />
        <Tile index={2} label="New, 7 days" value={Number(u.new7) || 0} sub={int(u.new30) + ' in 30 days'} color={C.blue} />
        <Tile index={3} label="Active, 7 days" value={Number(u.active7) || 0} sub={int(u.active30) + ' in 30 days'} color={C.amber} />
        <Tile index={4} label="BVN verified" value={u.bvnVerified == null ? '-' : Number(u.bvnVerified)} color={C.green} />
        <Tile index={5} label="Disabled" value={Number(u.disabled) || 0} color={C.red} />
      </View>
      <Card index={6} title="Sign-ins, last 7 days">
        {(sg.ok + sg.failed) ? <ShareBar items={[{ label: 'Authorised', value: sg.ok, text: int(sg.ok), color: C.green }, { label: 'Unauthorised (failed)', value: sg.failed, text: int(sg.failed), color: C.red }]} /> : <Empty t="No sign-ins recorded yet. This fills in as people use the new app version." />}
        {days.length > 1 ? (<View style={{ marginTop: 18 }}><LineChart labels={days} series={[{ name: 'ok', color: C.green, values: days.map((k) => sg.byDay[k].ok || 0) }, { name: 'failed', color: C.red, values: days.map((k) => sg.byDay[k].failed || 0) }]} /></View>) : null}
      </Card>
      <Card index={7} title="Newest users">{(u.recent || []).map((r, i) => <Row key={i} title={r.email} sub={'Joined ' + when(r.created)} right={r.verified ? 'Verified' : 'Not verified'} dot={r.verified ? C.green : C.amber} />)}</Card>
    </View>
  );
}

function SecurityTab({ d, reload }) {
  const [val, setVal] = useState('');
  const [why, setWhy] = useState('');
  const [msg, setMsg] = useState('');
  const c = d.counts || {};
  const keys = [['bruteforce', C.red], ['signin_failed', C.amber], ['vpn_blocked', C.violet], ['blocked_address', C.red], ['blocked_ip', C.red], ['rate_limited', C.blue], ['new_country_login', C.amber], ['admin_denied', C.red]];
  const days = Object.keys(d.byDay || {}).sort();
  const block = async () => { try { await apiPost('/admin-api/block', { value: val, reason: why }); setVal(''); setWhy(''); setMsg(''); reload(); } catch (e) { setMsg('Could not block. Check the value.'); } };
  const unblock = async (v) => { try { await apiPost('/admin-api/unblock', { value: v }); reload(); } catch (e) { setMsg('Could not unblock.'); } };
  const blocked = ['vpn_blocked', 'blocked_ip', 'blocked_address', 'rate_limited', 'bruteforce'].reduce((a, k) => a + (c[k] || 0), 0);
  return (
    <View>
      <FadeIn index={0} style={s.banner}>
        <Pulse color={d.vpnBlocking ? C.green : C.amber} />
        <View style={{ flex: 1, marginLeft: 6 }}><Text style={s.bannerTitle}>{int(blocked)} attacks stopped this week</Text><Text style={s.bannerSub}>VPN blocking is {d.vpnBlocking ? 'ON' : 'OFF'}</Text></View>
      </FadeIn>
      <View style={s.tiles}>{keys.map(([k, col], i) => <Tile key={k} index={i + 1} label={LABEL[k]} value={Number(c[k] || 0)} color={col} />)}</View>
      {days.length > 1 ? (
        <Card index={9} title="Failed sign-ins and VPN blocks"><LineChart labels={days} series={[{ name: 'f', color: C.amber, values: days.map((k) => d.byDay[k].signin_failed || 0) }, { name: 'v', color: C.violet, values: days.map((k) => (d.byDay[k].vpn_blocked || 0) + (d.byDay[k].rate_limited || 0)) }]} /></Card>
      ) : null}
      <Card index={10} title="Block an IP or wallet address">
        <TextInput style={s.input} value={val} onChangeText={setVal} placeholder="IP or wallet address" placeholderTextColor={C.dim} autoCapitalize="none" autoCorrect={false} />
        <TextInput style={s.input} value={why} onChangeText={setWhy} placeholder="Reason (optional)" placeholderTextColor={C.dim} />
        <TouchableOpacity style={s.btn} onPress={block}><Text style={s.btnText}>Block</Text></TouchableOpacity>
        {msg ? <Text style={{ color: C.red, marginTop: 8, fontSize: 13 }}>{msg}</Text> : null}
      </Card>
      <Card index={11} title="Blocklist">{(d.blocklist || []).length ? d.blocklist.map((b) => (<Row key={b.id} title={b.id} sub={b.reason || ''} dot={C.red} />)) : <Empty t="Nothing blocked." />}
        {(d.blocklist || []).length ? <View style={{ marginTop: 6 }}>{d.blocklist.map((b) => (<TouchableOpacity key={'u' + b.id} onPress={() => unblock(b.id)} style={s.unblock}><Text style={s.unblockText}>Unblock {String(b.id).slice(0, 18)}</Text></TouchableOpacity>))}</View> : null}
      </Card>
      <Card index={12} title="Recent events">{(d.events || []).length ? d.events.slice(0, 60).map((e, i) => (<Row key={i} title={LABEL[e.type] || e.type} sub={[e.ip, e.country, e.emailMasked, e.detail].filter(Boolean).join(' · ') + '\n' + when(e.at)} dot={SEV[e.severity] || C.blue} />)) : <Text style={[s.empty, { color: C.green }]}>Nothing blocked yet.</Text>}</Card>
    </View>
  );
}

// ---------- screen ----------
function PartnersTab({ d, reload }) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [pct, setPct] = useState('');
  const [tx, setTx] = useState('');
  const [arm, setArm] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const ERRS = { bad_email: 'That email does not look right.', bad_code: 'Code must be 3 to 20 letters or numbers.', code_taken: 'That code is already used.', not_open: 'Already handled.', recipient_no_usdc_account: 'Their wallet has no USDC account yet. Use Mark paid after sending by hand.', send_failed: 'The send failed. Nothing was paid.', not_a_partner: 'This person has not registered yet.', below_minimum: 'That person has nothing to send yet.', already_requested: 'A claim is already waiting for this person. Pay it in Claims waiting.', not_found: 'That claim was not found. Pull down to refresh.', rewards_wallet_low: 'The rewards wallet is low on USDC or SOL. Top it up, then try again.', rewards_wallet_missing: 'The rewards wallet is not in our wallet account, so the app cannot send from it. Use Mark paid.' };
  const run = async (key, path, body, ok) => {
    if (busy) return;
    if (arm !== key) { setArm(key); setNote('Tap again to confirm.'); return; }
    setArm(''); setBusy(true); setNote('Working...');
    try { const r = await apiPost(path, body); setNote(typeof ok === 'function' ? ok(r) : ok); reload(); } catch (e) { setNote(ERRS[e && (e.code || e.message)] || ('Failed (' + String((e && (e.code || e.message)) || 'no reply') + '). Try again.')); }
    setBusy(false);
  };
  const save = async () => {
    if (busy) return; setBusy(true); setNote('');
    try { await apiPost('/admin-api/partners', { email, code, percent: pct ? Number(pct) : undefined }); setEmail(''); setCode(''); setPct(''); setNote('Saved.'); reload(); } catch (e) { setNote(ERRS[e && (e.code || e.message)] || 'Could not save.'); }
    setBusy(false);
  };
  const inp = { backgroundColor: C.card2, color: C.text, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 8, borderWidth: 1, borderColor: C.line };
  const btn = (bg) => ({ backgroundColor: bg, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, alignItems: 'center', marginTop: 8, marginRight: 8 });
  const bt = { color: '#fff', fontWeight: '800', fontSize: 13 };
  const w = d.weekly || {};
  return (
    <View>
      <View style={{ flexDirection: 'row', marginBottom: 4 }}>
        <Tile label="Partners" value={(d.partners || []).length} index={0} />
        <Tile label="Claims waiting" value={(d.requests || []).length} color={C.amber} index={1} />
      </View>
      <View style={{ flexDirection: 'row' }}>
        <Tile label="Users owed (weekly)" value={w.usersOwed || 0} color={C.green} index={2} />
        <Tile label="Weekly owed" value={usd(w.owedUsd)} color={C.green} sub={'Paid so far ' + usd(w.paidUsd)} index={3} />
      </View>
      {note ? <Text style={{ color: C.amber, marginVertical: 8, fontWeight: '700' }}>{note}</Text> : null}

      <Card title="Add or change a partner" index={4}>
        <TextInput style={inp} placeholder="Partner email" placeholderTextColor={C.dim} autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} />
        <TextInput style={inp} placeholder="Invite code, e.g. Abubakar" placeholderTextColor={C.dim} autoCapitalize="characters" value={code} onChangeText={setCode} />
        <TextInput style={inp} placeholder="Percent (default 20)" placeholderTextColor={C.dim} keyboardType="numeric" value={pct} onChangeText={setPct} />
        <TouchableOpacity style={btn(C.violet)} onPress={save}><Text style={bt}>Save partner</Text></TouchableOpacity>
      </Card>

      <Card title={'Claims waiting (' + (d.requests || []).length + ')'} index={5}>
        <TextInput style={inp} placeholder="Transaction hash (only for Mark paid)" placeholderTextColor={C.dim} autoCapitalize="none" value={tx} onChangeText={setTx} />
        {(d.requests || []).length === 0 ? <Empty t="No claims waiting." /> : null}
        {(d.requests || []).map((r) => (
          <View key={r.id} style={{ borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 10 }}>
            <Text style={{ color: C.text, fontWeight: '800' }}>{usd(r.amountUsd)} <Text style={{ color: C.dim, fontWeight: '600' }}>{r.kind === 'partner' ? 'partner reward' : 'weekly fees'}</Text></Text>
            <Text style={{ color: C.dim, fontSize: 12 }}>{r.email || r.id} - {when(r.at)}</Text>
            {r.lastError ? <Text style={{ color: C.red, fontSize: 12 }}>{r.lastError}</Text> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              <TouchableOpacity style={btn(arm === 'a' + r.id ? C.red : C.green)} onPress={() => run('a' + r.id, '/admin-api/payouts/pay', { id: r.id, mode: 'auto' }, 'Paid and sent.')}><Text style={bt}>{arm === 'a' + r.id ? 'Confirm send' : 'Pay in USDC'}</Text></TouchableOpacity>
              <TouchableOpacity style={btn(C.card2)} onPress={() => run('m' + r.id, '/admin-api/payouts/pay', { id: r.id, mode: 'manual', txHash: tx }, 'Marked as paid.')}><Text style={bt}>{arm === 'm' + r.id ? 'Confirm' : 'Mark paid'}</Text></TouchableOpacity>
              <TouchableOpacity style={btn(C.card2)} onPress={() => run('r' + r.id, '/admin-api/payouts/reject', { id: r.id }, 'Rejected.')}><Text style={bt}>{arm === 'r' + r.id ? 'Confirm' : 'Reject'}</Text></TouchableOpacity>
            </View>
          </View>
        ))}
      </Card>

      <Card title="Partners" index={6}>
        {(d.partners || []).length === 0 ? <Empty t="No partners yet." /> : null}
        {(d.partners || []).map((p) => (
          <View key={p.email} style={{ borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 10 }}>
            <Text style={{ color: C.text, fontWeight: '800' }}>{p.code} <Text style={{ color: C.dim, fontWeight: '600' }}>{p.percent}%</Text></Text>
            <Text style={{ color: C.dim, fontSize: 12 }}>{p.email}{p.registered ? '' : ' - not registered yet'}</Text>
            <Text style={{ color: C.text, fontSize: 13, marginTop: 4 }}>{int(p.users)} users - volume {usd(p.volumeUsd)} - fees {usd(p.feesUsd)}</Text>
            <Text style={{ color: C.green, fontSize: 13 }}>Reward {usd(p.earnedUsd)} - paid {usd(p.paidUsd)} - ready {usd(p.availableUsd)}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {p.availableUsd > 0 ? <TouchableOpacity style={btn(arm === 's' + p.email ? C.red : C.green)} onPress={() => run('s' + p.email, '/admin-api/payouts/send', { email: p.email }, 'Reward sent.')}><Text style={bt}>{arm === 's' + p.email ? 'Confirm send ' + usd(p.availableUsd) : 'Send reward'}</Text></TouchableOpacity> : null}
              <TouchableOpacity style={btn(C.card2)} onPress={() => run('d' + p.email, '/admin-api/partners/remove', { email: p.email }, 'Removed.')}><Text style={bt}>{arm === 'd' + p.email ? 'Confirm remove' : 'Remove'}</Text></TouchableOpacity>
            </View>
          </View>
        ))}
      </Card>

      <Card title="Weekly fee rewards (every Sunday)" index={7}>
        <Text style={{ color: C.dim, fontSize: 13 }}>Users earn {(d.config && d.config.weeklyPercent) || 10}% of the Dex fees they paid. Paid in USDC from the rewards wallet (needs USDC and a little SOL).</Text>
        <Text style={{ color: C.text, fontWeight: '800', marginTop: 10 }}>Owed now: {int(w.usersOwed)} users, {usd(w.owedUsd)}</Text>
        {(w.owedList || []).map((x) => (
          <View key={x.uid} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.line, marginTop: 6 }}>
            <Text style={{ color: C.text, fontSize: 13, flex: 1 }} numberOfLines={1}>{x.email}</Text>
            <Text style={{ color: C.green, fontSize: 13, fontWeight: '700' }}>{usd(x.availableUsd)}</Text>
          </View>
        ))}
        {(w.usersOwed || 0) > (w.owedList || []).length ? <Text style={{ color: C.dim, fontSize: 12, marginTop: 6 }}>Showing the top {(w.owedList || []).length}.</Text> : null}
        <Text style={{ color: C.dim, fontSize: 12, marginTop: 10 }}>Step 1 turns everyone owed into claims (they appear in Claims waiting above). Step 2 pays the next 20 of those claims. Press it again for the next 20.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          <TouchableOpacity style={btn(C.violet)} onPress={() => run('wr', '/admin-api/weekly/run', {}, (r) => 'Created ' + r.created + ' claims, ' + usd(r.totalUsd) + ' in total.')}><Text style={bt}>{arm === 'wr' ? 'Confirm' : '1. Create claims for all'}</Text></TouchableOpacity>
          <TouchableOpacity style={btn(C.green)} onPress={() => run('wp', '/admin-api/weekly/pay-all', {}, (r) => 'Paid ' + r.paid + ', failed ' + r.failed + ', still waiting ' + r.left + '.' + (r.firstError ? ' First error: ' + r.firstError : ''))}><Text style={bt}>{arm === 'wp' ? 'Confirm pay next 20' : '2. Pay next 20 claims (' + int(w.waiting) + ' waiting)'}</Text></TouchableOpacity>
        </View>
      </Card>
    </View>
  );
}

const GKIND = { deposit_name_mismatch: 'Deposit from a different name', pass_through: 'Money in and straight out', cluster_bvn: 'Same BVN on several accounts', cluster_bank: 'Same bank account on several accounts', cluster_phone: 'Same phone on several accounts', cluster_device: 'Same device on several accounts', cluster_wallet: 'Same wallet on several accounts', collector: 'Collecting from many people' };

function GuardTab({ d, reload }) {
  const [arm, setArm] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const st = d.settings || {};
  const items = d.items || [];
  const mism = d.mismatches || [];
  const people = d.people || {};
  const who = (u) => { const p = people[u]; return p ? ((p.name || p.email || String(u).slice(0, 8)) + (p.name && p.email ? ' - ' + p.email : '')) : String(u).slice(0, 10); };
  const run = async (key, path, body, ok) => {
    if (busy) return;
    if (arm !== key) { setArm(key); setNote('Tap again to confirm.'); return; }
    setArm(''); setBusy(true); setNote('Working...');
    try { await apiPost(path, body); setNote(ok); reload(); } catch (e) { setNote('Failed (' + String((e && (e.code || e.message)) || 'no reply') + '). Pull down to refresh.'); }
    setBusy(false);
  };
  const detail = (it) => {
    if (it.kind === 'deposit_name_mismatch') return ngn(it.grossNgn) + ' from "' + (it.senderName || '?') + '". Account name: ' + (it.bvnName || '?');
    if (it.kind === 'pass_through') return 'Received ' + ngn(it.inNgn) + ', tried to take out ' + ngn(it.outNgn);
    if (it.kind === 'collector') return int(it.senders) + ' different people sent money to this account';
    return int(it.count) + ' accounts: ' + (it.uids || []).slice(0, 4).map(who).join(', ');
  };
  const owner = (it) => (it.uid ? who(it.uid) : (it.kind === 'collector' && it.uids ? who(it.uids[0]) : ''));
  const btn = (bg) => ({ backgroundColor: bg, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 12, alignItems: 'center', marginTop: 8, marginRight: 8 });
  const bt = { color: '#fff', fontWeight: '800', fontSize: 13 };
  const held = items.filter((x) => x.kind === 'deposit_name_mismatch' && x.mode === 'hold').length;
  const chips = (label, field, opts) => (
    <View style={{ marginBottom: 12 }}>
      <Text style={{ color: C.text, fontWeight: '800', marginBottom: 8 }}>{label}</Text>
      <View style={{ flexDirection: 'row' }}>
        {opts.map(([k, l]) => (
          <TouchableOpacity key={k} onPress={() => (st[field] === k ? null : run('s' + field + k, '/guard/settings', { [field]: k }, 'Saved.'))} style={[s.chip, st[field] === k && s.chipOn, arm === 's' + field + k && { borderColor: C.red }]}>
            <Text style={[s.chipText, st[field] === k && { color: '#fff' }]}>{arm === 's' + field + k ? 'Confirm' : l}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
  const statusOf = (m) => (m.status === 'open' ? (m.mode === 'hold' ? 'Held, waiting for you' : 'Credited, flagged') : (m.resolution === 'approve' ? 'Approved and credited' : m.resolution === 'reject' ? 'Rejected, refund the sender' : 'Reviewed'));
  return (
    <View>
      <View style={{ flexDirection: 'row' }}>
        <Tile label="Needs a decision" value={items.length} color={C.amber} index={0} />
        <Tile label="Deposits held" value={held} color={C.red} index={1} />
      </View>
      {note ? <Text style={{ color: C.amber, marginVertical: 8, fontWeight: '700' }}>{note}</Text> : null}

      <Card title="Safety settings" index={2}>
        {chips('Deposit from a different name', 'nameMode', [['off', 'Off'], ['flag', 'Flag only'], ['hold', 'Hold for me']])}
        {chips('Money in then straight out', 'passMode', [['off', 'Off'], ['flag', 'Flag only'], ['block', 'Block']])}
        <Text style={s.empty}>Hold = the deposit waits until you approve it. Block = the withdrawal is refused for {st.windowMin || 60} minutes when {st.pct || 90}% or more of a deposit of {ngn(st.minNgn || 20000)} or more is taken out.</Text>
      </Card>

      <Card title={'Needs your decision (' + items.length + ')'} index={3}>
        {items.length === 0 ? <Text style={[s.empty, { color: C.green }]}>All clear.</Text> : null}
        {items.map((it) => (
          <View key={it.id} style={{ borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 10 }}>
            <Text style={{ color: C.text, fontWeight: '800' }}>{GKIND[it.kind] || it.kind}</Text>
            {owner(it) ? <Text style={{ color: C.violet2, fontSize: 12.5, marginTop: 2 }}>{owner(it)}</Text> : null}
            <Text style={{ color: C.dim, fontSize: 12.5, marginTop: 2 }}>{detail(it)}</Text>
            <Text style={{ color: C.dim, fontSize: 11.5, marginTop: 2 }}>{when(it.createdAt)}{it.kind === 'deposit_name_mismatch' ? (it.mode === 'hold' ? ' - held' : ' - already credited') : ''}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {it.kind === 'deposit_name_mismatch' && it.mode === 'hold' ? (
                <TouchableOpacity style={btn(arm === 'a' + it.id ? C.red : C.green)} onPress={() => run('a' + it.id, '/guard/queue/' + it.id + '/resolve', { action: 'approve' }, 'Approved and credited.')}><Text style={bt}>{arm === 'a' + it.id ? 'Confirm credit' : 'Approve and credit'}</Text></TouchableOpacity>
              ) : null}
              {it.kind === 'deposit_name_mismatch' && it.mode === 'hold' ? (
                <TouchableOpacity style={btn(C.card2)} onPress={() => run('r' + it.id, '/guard/queue/' + it.id + '/resolve', { action: 'reject' }, 'Rejected. Refund the sender from the Payscribe dashboard.')}><Text style={bt}>{arm === 'r' + it.id ? 'Confirm reject' : 'Reject'}</Text></TouchableOpacity>
              ) : null}
              <TouchableOpacity style={btn(C.card2)} onPress={() => run('d' + it.id, '/guard/queue/' + it.id + '/resolve', { action: 'dismiss' }, 'Marked as reviewed.')}><Text style={bt}>{arm === 'd' + it.id ? 'Confirm' : 'Mark reviewed'}</Text></TouchableOpacity>
            </View>
          </View>
        ))}
      </Card>

      <Card title={'Deposits from a different name (' + mism.length + ')'} index={4}>
        {mism.length === 0 ? <Empty t="None yet." /> : null}
        {mism.map((m) => (
          <Row key={m.id} title={ngn(m.grossNgn) + ' from ' + (m.senderName || '?')} sub={'Account: ' + (m.bvnName || '?') + (m.uid ? ' - ' + who(m.uid) : '') + '\n' + statusOf(m) + ' - ' + when(m.createdAt)} dot={m.status === 'open' ? (m.mode === 'hold' ? C.red : C.amber) : C.green} />
        ))}
      </Card>
    </View>
  );
}

function RatesTab({ d, reload }) {
  const fmt = (n) => (n == null ? '' : String(n));
  const [rate, setRate] = useState(fmt(d.usdNgn));
  const [px, setPx] = useState(() => { const o = {}; (d.coins || []).forEach((c) => { o[c.symbol] = fmt(c.ngn); }); return o; });
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const clean = (v) => String(v == null ? '' : v).replace(/[^0-9.]/g, '');
  const inp = { backgroundColor: C.card2, color: C.text, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: C.line, fontWeight: '800' };
  const live = Number(clean(rate)) || Number(d.usdNgn) || 0;
  const save = async () => {
    if (busy) return;
    const coins = {};
    (d.coins || []).forEach((c) => { const v = clean(px[c.symbol]); coins[c.symbol] = v === '' ? null : Number(v); });
    const body = { coins, confirm: confirm };
    if (clean(rate) !== '') body.usdNgn = Number(clean(rate));
    setBusy(true); setNote('Saving...');
    try {
      await apiPost('/admin-api/rates', body);
      setConfirm(false); setNote('Saved. Users see it within about 10 seconds.'); reload();
    } catch (e) {
      const code = e && (e.code || e.message);
      if (code === 'big_change') { setConfirm(true); setNote('Big change: ' + (((e.data && e.data.warn) || e.warn || []).join('; ') || 'a price or the dollar rate moved a lot (check for typos)') + '. Tap the button again to confirm.'); }
      else if (code === 'bad_rate') setNote('Dollar rate must be between 100 and 100,000.');
      else if (code === 'bad_price') setNote('One of the coin prices is not valid.');
      else setNote('Could not save. Try again.');
    }
    setBusy(false);
  };
  return (
    <View>
      <Card title="Dollar rate (USD to Naira)" index={0}>
        <Text style={s.rowSub}>This is what 1 US dollar pays in Naira. Used for any coin where you leave the Naira price blank.</Text>
        <TextInput value={rate} onChangeText={(v) => { setRate(clean(v)); setConfirm(false); }} keyboardType="decimal-pad" placeholder="e.g. 1450" placeholderTextColor={C.dim} style={[inp, { marginTop: 10 }]} />
      </Card>
      <Card title="Naira price per coin" index={1}>
        <Text style={[s.rowSub, { marginBottom: 10 }]}>Type what 1 coin is worth in Naira. Leave blank for automatic (live dollar price x dollar rate). Users still pay your fee on top.</Text>
        {(d.coins || []).map((c) => (
          <View key={c.symbol} style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              <Text style={s.rowTitle}>{c.symbol} <Text style={s.rowSub}>{c.name}</Text></Text>
              <Text style={s.rowSub}>{c.usd > 0 ? usd(c.usd) + (live > 0 ? '  auto ' + ngn(c.usd * live) : '') : 'no live price'}</Text>
            </View>
            <TextInput value={px[c.symbol] || ''} onChangeText={(v) => { setPx((o) => Object.assign({}, o, { [c.symbol]: clean(v) })); setConfirm(false); }} keyboardType="decimal-pad" placeholder={c.usd > 0 && live > 0 ? 'Auto' : 'Naira per 1 ' + c.symbol} placeholderTextColor={C.dim} style={inp} />
          </View>
        ))}
        <TouchableOpacity activeOpacity={0.85} onPress={save} style={{ backgroundColor: confirm ? C.amber : C.violet, borderRadius: 12, paddingVertical: 12, alignItems: 'center', opacity: busy ? 0.6 : 1 }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>{confirm ? 'Confirm and save' : 'Save rates'}</Text>
        </TouchableOpacity>
        {note ? <Text style={{ color: C.violet2, marginTop: 10, fontSize: 13 }}>{note}</Text> : null}
        {d.updatedAt ? <Text style={[s.rowSub, { marginTop: 8 }]}>Last changed {when(d.updatedAt)}</Text> : null}
      </Card>
    </View>
  );
}

const TABS = [['overview', 'Overview'], ['dex', 'Dex'], ['users', 'Users'], ['security', 'Security'], ['partners', 'Partners'], ['guard', 'Safety'], ['rates', 'Rates']];

function AdminDashboard({ visible, onClose }) {
  const [tab, setTab] = useState('overview');
  const [days, setDays] = useState(7);
  const [ovDays, setOvDays] = useState(30);
  const [data, setData] = useState({});
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [updated, setUpdated] = useState(0);
  const [tw, setTw] = useState(0);
  const slide = useRef(new Animated.Value(0)).current;
  const now = useNow();
  const ver = useRef(0);

  const load = useCallback(async (silent) => {
    if (!silent) setLoading(true);
    setErr('');
    try {
      const path = tab === 'overview' ? '/admin-api/overview?days=' + ovDays + (silent ? '' : '&fresh=1') : tab === 'dex' ? '/admin-api/dex?days=' + days : tab === 'users' ? '/admin-api/users' : tab === 'rates' ? '/admin-api/rates' : tab === 'guard' ? '/guard/overview' : tab === 'partners' ? '/admin-api/partners' : '/admin-api/security?days=7';
      const r = await apiGet(path);
      ver.current += 1;
      setData((p) => ({ ...p, [tab + (tab === 'dex' ? days : tab === 'overview' ? ovDays : '')]: r }));
      setUpdated(Date.now());
    } catch (e) { setErr(e && e.code === 'not_admin' ? 'This account is not an admin.' : 'Could not load. Pull down to try again.'); }
    setLoading(false);
  }, [tab, days, ovDays]);

  useEffect(() => { if (visible) load(false); }, [visible, load]);
  useEffect(() => { if (!visible || tab === 'guard' || tab === 'rates') return undefined; const t = setInterval(() => load(true), 30000); return () => clearInterval(t); }, [visible, load]);
  useEffect(() => { Animated.spring(slide, { toValue: TABS.findIndex((x) => x[0] === tab), friction: 8, tension: 90, useNativeDriver: true }).start(); }, [tab, slide]);

  const key = tab + (tab === 'dex' ? days : tab === 'overview' ? ovDays : '');
  const d = data[key];
  const ago = updated ? Math.max(0, Math.round((now.getTime() - updated) / 1000)) : null;
  const clock = useMemo(() => pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds()), [now]);
  const date = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <Modal visible={!!visible} animationType="slide" onRequestClose={onClose}>
      <View style={s.root}>
        <Ambient />
        <View style={s.header}>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text style={s.kicker}>UB3 ADMIN</Text><View style={{ marginLeft: 6 }}><Pulse size={7} /></View><Text style={s.live}>LIVE</Text></View>
            <Text style={s.clock}>{clock}</Text>
            <Text style={s.date}>{date}</Text>
          </View>
          <TouchableOpacity onPress={onClose} style={s.closeBtn}><Text style={s.closeText}>Close</Text></TouchableOpacity>
        </View>

        <View style={s.tabs} onLayout={(e) => setTw(e.nativeEvent.layout.width)}>
          {tw ? <Animated.View style={[s.tabInd, { width: (tw - 8) / TABS.length, transform: [{ translateX: slide.interpolate({ inputRange: TABS.map((_, i) => i), outputRange: TABS.map((_, i) => (i * (tw - 8)) / TABS.length) }) }] }]} /> : null}
          {TABS.map(([k, l]) => (<TouchableOpacity key={k} activeOpacity={0.8} onPress={() => setTab(k)} style={s.tabBtn}><Text style={[s.tabText, tab === k && { color: '#fff' }]}>{l}</Text></TouchableOpacity>))}
        </View>

        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 70 }} refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load(false)} tintColor={C.violet} />}>
          {ago != null ? <Text style={s.updated}>Updated {ago < 3 ? 'just now' : ago + 's ago'} · refreshes every 30s</Text> : null}
          {err ? <Text style={{ color: C.red, marginBottom: 12 }}>{err}</Text> : null}
          {!d && loading ? <Loading /> : null}
          {d && tab === 'overview' ? <TabSlide key={key}><OverviewTab days={ovDays} setDays={setOvDays} d={d} /></TabSlide> : null}
          {d && tab === 'dex' ? <DexTab key={key} days={days} setDays={setDays} d={d} /> : null}
          {d && tab === 'users' ? <UsersTab key="u" u={d} /> : null}
          {d && tab === 'security' ? <SecurityTab key="s" d={d} reload={() => load(false)} /> : null}
          {d && tab === 'partners' ? <PartnersTab key="p" d={d} reload={() => load(false)} /> : null}
          {d && tab === 'guard' ? <GuardTab key="g" d={d} reload={() => load(false)} /> : null}
          {d && tab === 'rates' ? <RatesTab key={'r' + (d.updatedAt || 0)} d={d} reload={() => load(false)} /> : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingTop: 40 },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: 18, paddingBottom: 14 },
  kicker: { color: C.violet2, fontSize: 12, fontWeight: '800', letterSpacing: 1.6 },
  live: { color: C.green, fontSize: 11, fontWeight: '800', letterSpacing: 1, marginLeft: 2 },
  clock: { color: C.text, fontSize: 40, fontWeight: '800', fontFamily: MONO, letterSpacing: 1, marginTop: 2 },
  date: { color: C.dim, fontSize: 13, marginTop: 2 },
  closeBtn: { backgroundColor: C.card2, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 9, borderWidth: 1, borderColor: C.line },
  closeText: { color: C.violet2, fontWeight: '800', fontSize: 14 },
  tabs: { flexDirection: 'row', marginHorizontal: 16, marginBottom: 6, backgroundColor: C.card, borderRadius: 16, padding: 4, borderWidth: 1, borderColor: C.line },
  tabInd: { position: 'absolute', top: 4, left: 4, bottom: 4, borderRadius: 12, backgroundColor: C.violet, shadowColor: C.violet, shadowOpacity: 0.6, shadowRadius: 10, shadowOffset: { width: 0, height: 2 }, elevation: 6 },
  tabBtn: { flex: 1, paddingVertical: 11, alignItems: 'center' },
  tabText: { color: C.dim, fontWeight: '800', fontSize: 11 },
  updated: { color: C.dim, fontSize: 12, marginBottom: 12 },
  chips: { flexDirection: 'row', marginBottom: 14 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: C.card, borderWidth: 1, borderColor: C.line, marginRight: 8 },
  chipOn: { backgroundColor: C.violet, borderColor: C.violet }, chipText: { color: C.dim, fontSize: 13, fontWeight: '700' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, marginBottom: 6 },
  tileWrap: { width: '50%', padding: 6 },
  tile: { backgroundColor: 'rgba(15,21,48,0.92)', borderRadius: 20, padding: 16, paddingTop: 18, overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  tileBar: { position: 'absolute', top: 0, left: 16, width: 34, height: 4, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
  tileLabel: { color: C.dim, fontSize: 12.5, fontWeight: '600' }, tileValue: { color: C.text, fontSize: 25, fontWeight: '800', marginTop: 6 }, tileSub: { color: C.dim, fontSize: 11.5, marginTop: 3 },
  card: { backgroundColor: 'rgba(15,21,48,0.92)', borderRadius: 22, padding: 16, marginTop: 12, borderWidth: 1, borderColor: C.line, borderTopColor: '#2b3670' },
  hero: { backgroundColor: C.card2, borderRadius: 26, padding: 20, marginBottom: 8, overflow: 'hidden', borderWidth: 1, borderColor: '#2b3670' },
  heroLabel: { color: C.violet2, fontSize: 12.5, fontWeight: '800', letterSpacing: 0.6 },
  heroSub: { color: C.dim, fontSize: 12, fontWeight: '600' },
  heroValue: { color: C.text, fontSize: 25, fontWeight: '800', marginTop: 4 },
  heroNote: { color: C.dim, fontSize: 11.5, marginTop: 14 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  cardTitle: { color: C.text, fontSize: 16, fontWeight: '800' },
  mini: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 12, backgroundColor: C.card2, marginLeft: 6 }, miniOn: { backgroundColor: C.violet }, miniText: { color: C.dim, fontSize: 12, fontWeight: '700' },
  tip: { color: C.dim, fontSize: 12.5, marginBottom: 10 }, axis: { color: C.dim, fontSize: 10, fontFamily: MONO },
  empty: { color: C.dim, fontSize: 13.5 },
  legend: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5 },
  legendLabel: { color: C.text, fontSize: 13.5, fontWeight: '700', textTransform: 'capitalize' }, legendVal: { color: C.dim, fontSize: 12, flex: 1, textAlign: 'right', marginRight: 10 }, legendPct: { color: C.text, fontSize: 13, fontWeight: '800', width: 40, textAlign: 'right' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderTopWidth: 1, borderColor: C.line },
  dot: { width: 9, height: 9, borderRadius: 5, marginRight: 12 },
  rowTitle: { color: C.text, fontSize: 14, fontWeight: '700' }, rowSub: { color: C.dim, fontSize: 12, marginTop: 2, lineHeight: 17 }, rowRight: { color: C.text, fontSize: 14, fontWeight: '800', marginLeft: 10 },
  banner: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card2, borderRadius: 18, padding: 16, marginBottom: 8, borderWidth: 1, borderColor: C.line },
  bannerTitle: { color: C.text, fontSize: 16, fontWeight: '800' }, bannerSub: { color: C.dim, fontSize: 12.5, marginTop: 2 },
  input: { backgroundColor: C.card2, color: C.text, borderRadius: 12, padding: 13, marginBottom: 10, borderWidth: 1, borderColor: C.line },
  btn: { backgroundColor: C.violet, borderRadius: 12, padding: 14, alignItems: 'center' }, btnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  unblock: { backgroundColor: C.card2, borderRadius: 10, padding: 11, marginTop: 6, alignItems: 'center' }, unblockText: { color: C.violet2, fontWeight: '800', fontSize: 13 },
});

// Shown on the Profile page. Appears only for admin accounts.
export default function AdminEntry() {
  const [isAdmin, setIsAdmin] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let alive = true;
    apiGet('/admin-api/me').then((r) => { if (alive && r && r.isAdmin) setIsAdmin(true); }).catch(() => {});
    return () => { alive = false; };
  }, []);
  if (!isAdmin) return null;
  return (
    <View>
      <TouchableOpacity onPress={() => setOpen(true)} style={{ backgroundColor: '#7c5cff', borderRadius: 16, paddingVertical: 16, alignItems: 'center', marginBottom: 12 }}>
        <Text style={{ color: '#fff', fontSize: 16, fontWeight: '800' }}>Admin dashboard</Text>
      </TouchableOpacity>
      <AdminDashboard visible={open} onClose={() => setOpen(false)} />
    </View>
  );
}
