import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Modal, ScrollView, Animated, Easing } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Defs, LinearGradient as SvgGrad, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiGet } from '../../services/api';

const CHAINS = [['solana', 'Solana', ['#9945FF', '#14F195']], ['base', 'Base', ['#0052FF', '#4C9AFF']], ['bsc', 'BNB Chain', ['#F3BA2F', '#F59E0B']], ['robinhood', 'Robinhood', ['#00C805', '#7CFC9A']]];
const UP = '#10B981';
const DOWN = '#F43F5E';
const BG = '#0b0620';
const CARD = '#150d38';
const LINE = '#2a1f6b';
const store = { stats: {}, live: {} };

function compact(n, money) {
  if (n == null || !isFinite(n)) return '\u2014';
  const a = Math.abs(n);
  let s;
  if (a >= 1e9) s = (n / 1e9).toFixed(2) + 'B';
  else if (a >= 1e6) s = (n / 1e6).toFixed(2) + 'M';
  else if (a >= 1e3) s = (n / 1e3).toFixed(1) + 'K';
  else s = String(Math.round(n));
  return (money ? '$' : '') + s;
}
const grp = (n) => (n == null || !isFinite(n) ? '\u2014' : Math.round(n).toLocaleString('en-US'));
const ago = (ts, now) => { if (!ts) return ''; const s = Math.max(0, Math.round((now - ts) / 1000)); return s < 5 ? 'just now' : s < 60 ? s + 's ago' : Math.round(s / 60) + 'm ago'; };

// A number that glides to its new value and flashes green or red when it moves.
function Num({ value, fmt, style, flash = true }) {
  const target = Number(value);
  const v = useRef(new Animated.Value(0)).current;
  const f = useRef(new Animated.Value(0)).current;
  const prev = useRef(null);
  const dir = useRef(1);
  const [shown, setShown] = useState(0);
  useEffect(() => { const id = v.addListener(({ value: x }) => setShown(x)); return () => v.removeListener(id); }, [v]);
  useEffect(() => {
    if (!isFinite(target)) return;
    if (prev.current != null && flash && target !== prev.current) {
      dir.current = target > prev.current ? 1 : -1;
      f.setValue(1);
      Animated.timing(f, { toValue: 0, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
    }
    Animated.timing(v, { toValue: target, duration: prev.current == null ? 1000 : 800, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    prev.current = target;
  }, [target, v, f, flash]);
  const color = f.interpolate({ inputRange: [0, 1], outputRange: ['#FFFFFF', dir.current > 0 ? UP : DOWN] });
  if (!isFinite(target)) return <Text style={style}>{'\u2014'}</Text>;
  return <Animated.Text style={[style, { color }]} numberOfLines={1} adjustsFontSizeToFit>{fmt(shown)}</Animated.Text>;
}

function Pulse({ color = UP, size = 8 }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.timing(a, { toValue: 1, duration: 1500, easing: Easing.out(Easing.quad), useNativeDriver: true })); l.start(); return () => l.stop(); }, [a]);
  return (
    <View style={{ width: size * 2.6, height: size * 2.6, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: size, height: size, borderRadius: size, backgroundColor: color, opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] }) }] }} />
      <View style={{ width: size, height: size, borderRadius: size, backgroundColor: color }} />
    </View>
  );
}

// Smooth line of recent activity with a glowing dot on the newest point.
function Spark({ series, color, height = 90 }) {
  const [w, setW] = useState(0);
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => { const l = Animated.loop(Animated.timing(a, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true })); l.start(); return () => l.stop(); }, [a]);
  const vals = (series || []).map(Number).filter((x) => isFinite(x));
  let body = null;
  if (w > 0 && vals.length > 1) {
    const mn = Math.min.apply(null, vals); const mx = Math.max.apply(null, vals); const rg = mx - mn || 1;
    const px = (i) => 6 + (i / (vals.length - 1)) * (w - 12);
    const py = (x) => 10 + (1 - (x - mn) / rg) * (height - 24);
    let d = 'M' + px(0).toFixed(1) + ' ' + py(vals[0]).toFixed(1);
    for (let i = 1; i < vals.length; i++) { const mxp = (px(i - 1) + px(i)) / 2; d += ' C' + mxp.toFixed(1) + ' ' + py(vals[i - 1]).toFixed(1) + ' ' + mxp.toFixed(1) + ' ' + py(vals[i]).toFixed(1) + ' ' + px(i).toFixed(1) + ' ' + py(vals[i]).toFixed(1); }
    const lx = px(vals.length - 1); const ly = py(vals[vals.length - 1]);
    body = (
      <View>
        <Svg width={w} height={height}>
          <Defs><SvgGrad id="sparkFill" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={color} stopOpacity="0.35" /><Stop offset="1" stopColor={color} stopOpacity="0" /></SvgGrad></Defs>
          <Path d={d + ' L' + lx.toFixed(1) + ' ' + height + ' L' + px(0).toFixed(1) + ' ' + height + ' Z'} fill="url(#sparkFill)" />
          <Path d={d} stroke={color} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
        <Animated.View pointerEvents="none" style={{ position: 'absolute', left: lx - 9, top: ly - 9, width: 18, height: 18, borderRadius: 9, backgroundColor: color, opacity: a.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2] }) }] }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: lx - 5, top: ly - 5, width: 10, height: 10, borderRadius: 5, backgroundColor: '#fff', borderWidth: 2.5, borderColor: color }} />
      </View>
    );
  }
  return <View style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>{body}</View>;
}

function Tile({ label, children, sub, grow }) {
  return (
    <View style={{ flex: grow || 1, backgroundColor: CARD, borderWidth: 1, borderColor: LINE, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 10, alignItems: 'center', marginHorizontal: 4 }}>
      <Text style={{ color: 'rgba(255,255,255,0.6)', fontSize: 10.5, fontWeight: '800', letterSpacing: 0.8 }}>{label}</Text>
      <View style={{ marginTop: 6, alignSelf: 'stretch', alignItems: 'center' }}>{children}</View>
      {sub ? <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 10.5, marginTop: 3 }}>{sub}</Text> : null}
    </View>
  );
}
const big = { color: '#fff', fontSize: 18, fontWeight: '800' };

function FeedRow({ it, fresh, color, now }) {
  const a = useRef(new Animated.Value(0)).current;
  const h = useRef(new Animated.Value(fresh ? 1 : 0)).current;
  useEffect(() => {
    Animated.spring(a, { toValue: 1, friction: 8, tension: 80, useNativeDriver: true }).start();
    if (fresh) Animated.timing(h, { toValue: 0, duration: 2600, useNativeDriver: false }).start();
  }, [a, h, fresh]);
  return (
    <Animated.View style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }], marginBottom: 8 }}>
      <Animated.View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: h.interpolate({ inputRange: [0, 1], outputRange: [CARD, color + '40'] }), borderRadius: 14, borderWidth: 1, borderColor: LINE, paddingVertical: 11, paddingHorizontal: 12 }}>
        <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: color, marginRight: 12 }} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>{it.title}</Text>
          <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12, marginTop: 2 }} numberOfLines={1}>{it.sub}</Text>
        </View>
        <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11.5 }}>{ago(it.ts, now)}</Text>
      </Animated.View>
    </Animated.View>
  );
}

// Live 24h volume for every chain, shared with the Dex home chips.
export function useChainVolumes() {
  const [, setT] = useState(0);
  useEffect(() => {
    let alive = true;
    const run = () => CHAINS.forEach(([k]) => apiGet('/dex/chain-stats?chain=' + k).then((r) => { store.stats[k] = r; if (alive) setT((n) => n + 1); }).catch(() => {}));
    run();
    const id = setInterval(run, 60000);
    return () => { alive = false; clearInterval(id); };
  }, []);
  const out = {};
  CHAINS.forEach(([k]) => { const s = store.stats[k]; out[k] = s && s.volume24h != null ? s.volume24h : null; });
  return out;
}
export { compact as compactMoney };

// "Hot chains" button in the Dex header. Opens a live screen: volume, TPS, blocks and a feed of what the chain is doing right now.
export default function ChainStats({ chain }) {
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(chain);
  const [, setTick] = useState(0);
  const [now, setNow] = useState(Date.now());
  const pickRef = useRef(pick);
  const seen = useRef({});
  pickRef.current = pick;
  const slide = useRef(new Animated.Value(0)).current;
  const sheen = useRef(new Animated.Value(0)).current;

  useEffect(() => { if (open) setPick(chain); }, [open, chain]);
  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    const bump = () => { if (alive) { setTick((n) => n + 1); setNow(Date.now()); } };
    const live = (k) => apiGet('/dex/chain-live?chain=' + k).then((r) => { store.live[k] = r; bump(); }).catch(() => {});
    const stat = (k) => apiGet('/dex/chain-stats?chain=' + k).then((r) => { store.stats[k] = r; bump(); }).catch(() => {});
    CHAINS.forEach(([k]) => { live(k); stat(k); });
    const t1 = setInterval(() => live(pickRef.current), 5000);
    const t2 = setInterval(() => CHAINS.forEach(([k]) => { if (k !== pickRef.current) live(k); }), 20000);
    const t3 = setInterval(() => CHAINS.forEach(([k]) => stat(k)), 60000);
    const t4 = setInterval(() => setNow(Date.now()), 1000);
    const sh = Animated.loop(Animated.timing(sheen, { toValue: 1, duration: 4200, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    sh.start();
    return () => { alive = false; clearInterval(t1); clearInterval(t2); clearInterval(t3); clearInterval(t4); sh.stop(); };
  }, [open, sheen]);
  useEffect(() => { slide.setValue(0); Animated.spring(slide, { toValue: 1, friction: 9, tension: 70, useNativeDriver: true }).start(); }, [pick, slide]);

  const idx = Math.max(0, CHAINS.findIndex((c) => c[0] === pick));
  const [, name, cols] = CHAINS[idx];
  const st = store.stats[pick] || {};
  const lv = store.live[pick] || {};
  const updated = lv.at ? Math.max(0, Math.round((now - lv.at) / 1000)) : null;
  const feed = lv.feed || [];
  const fresh = {};
  feed.forEach((it) => { if (!seen.current[pick + it.id]) { fresh[it.id] = Object.keys(seen.current).some((k) => k.indexOf(pick) === 0); seen.current[pick + it.id] = 1; } });

  return (
    <>
      <Pressable onPress={() => setOpen(true)} hitSlop={8} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1, borderColor: 'rgba(251,191,36,0.45)', borderRadius: 16, paddingLeft: 10, paddingRight: 12, paddingVertical: 6 }}>
        <Feather name="bar-chart-2" size={16} color="#FBBF24" />
        <View style={{ marginLeft: 7 }}>
          <Text style={{ color: '#fff', fontSize: 13, fontWeight: '800' }}>Hot chains</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}><Pulse size={4} /><Text style={{ color: 'rgba(255,255,255,0.7)', fontSize: 10, fontWeight: '700' }}>Live volume</Text></View>
        </View>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: BG, paddingTop: insets.top + 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 12 }}>
            <View>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text style={{ color: '#fff', fontSize: 24, fontWeight: '800' }}>Hot chains</Text></View>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 2 }}><Pulse size={6} /><Text style={{ color: UP, fontSize: 11.5, fontWeight: '800', letterSpacing: 1 }}>LIVE</Text><Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 12, marginLeft: 8 }}>{updated == null ? 'connecting...' : 'updated ' + (updated < 3 ? 'just now' : updated + 's ago')}</Text></View>
            </View>
            <Pressable onPress={() => setOpen(false)} hitSlop={10} style={{ backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 18, paddingHorizontal: 16, paddingVertical: 9 }}><Text style={{ color: '#fff', fontWeight: '800' }}>Close</Text></Pressable>
          </View>

          <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
            <Text style={{ color: 'rgba(255,255,255,0.72)', fontSize: 13, lineHeight: 19, paddingHorizontal: 8, marginBottom: 14 }}>See where the money is moving right now. More volume means more people are trading on that chain, so its tokens are usually easier to buy and sell.</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }} contentContainerStyle={{ paddingHorizontal: 4 }}>
              {CHAINS.map(([k, label, c]) => (
                <Pressable key={k} onPress={() => setPick(k)} style={{ marginRight: 8 }}>
                  {pick === k
                    ? <LinearGradient colors={c} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 }}><Text style={{ color: '#0b0620', fontWeight: '800' }}>{label}</Text></LinearGradient>
                    : <View style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.1)' }}><Text style={{ color: '#fff', fontWeight: '800' }}>{label}</Text></View>}
                </Pressable>
              ))}
            </ScrollView>

            <Animated.View style={{ opacity: slide, transform: [{ translateY: slide.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>
              <View style={{ borderRadius: 26, overflow: 'hidden', borderWidth: 1, borderColor: LINE, marginHorizontal: 4 }}>
                <LinearGradient colors={[cols[0] + '77', cols[1] + '22', CARD]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 18 }}>
                  <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, width: 90, backgroundColor: 'rgba(255,255,255,0.07)', transform: [{ translateX: sheen.interpolate({ inputRange: [0, 1], outputRange: [-120, 420] }) }, { skewX: '-20deg' }] }} />
                  <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12.5, fontWeight: '800', letterSpacing: 0.6 }}>{name.toUpperCase()}  |  24H DEX VOLUME</Text>
                  <Num value={st.volume24h} fmt={(x) => compact(x, true)} style={{ color: '#fff', fontSize: 40, fontWeight: '800', marginTop: 6 }} />
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 10 }}>
                    <View>
                      <Text style={{ color: 'rgba(255,255,255,0.65)', fontSize: 11, fontWeight: '800', letterSpacing: 0.8 }}>TRANSACTIONS PER SECOND</Text>
                      <Num value={lv.tps} fmt={(x) => (x >= 100 ? grp(x) : x.toFixed(1))} style={{ color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 2 }} />
                    </View>
                    <Text style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11 }}>{lv.kind === 'minutes' ? 'last 13 minutes' : 'last 8 blocks'}</Text>
                  </View>
                  <View style={{ marginTop: 6 }}><Spark series={lv.series} color={cols[1]} /></View>
                </LinearGradient>
              </View>

              <View style={{ flexDirection: 'row', marginTop: 12 }}>
                <Tile label="24H TXNS" sub="estimate"><Num value={st.txns24h} fmt={(x) => '\u2248 ' + compact(x, false)} style={big} /></Tile>
                <Tile label="LATEST BLOCK"><Num value={lv.block != null ? lv.block : st.block} fmt={(x) => grp(x)} style={big} flash={false} /></Tile>
              </View>
              <View style={{ flexDirection: 'row', marginTop: 8 }}>
                <Tile label={pick === 'solana' ? 'SLOT TIME' : 'BLOCK TIME'}><Num value={lv.blockTimeMs} fmt={(x) => (x >= 1000 ? (x / 1000).toFixed(1) + 's' : Math.round(x) + 'ms')} style={big} /></Tile>
                <Tile label={pick === 'solana' ? 'VOTE-FREE TPS' : 'GAS PRICE'}>
                  {pick === 'solana' ? <Num value={lv.tps} fmt={(x) => grp(x)} style={big} /> : <Num value={lv.gwei} fmt={(x) => (x < 0.1 ? x.toFixed(3) : x.toFixed(2)) + ' gwei'} style={big} />}
                </Tile>
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 22, marginBottom: 10, paddingHorizontal: 6 }}>
                <Pulse size={6} /><Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }}>{lv.kind === 'minutes' ? 'Network activity, minute by minute' : 'Newest blocks'}</Text>
              </View>
              {feed.length ? feed.map((it) => <FeedRow key={pick + it.id} it={it} fresh={!!fresh[it.id]} color={cols[1]} now={now} />) : <Text style={{ color: 'rgba(255,255,255,0.5)', paddingHorizontal: 6 }}>Waiting for the chain...</Text>}

              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16, marginTop: 20, marginBottom: 10, paddingHorizontal: 6 }}>Busiest chains today</Text>
              {CHAINS.slice().sort((p1, p2) => ((store.stats[p2[0]] || {}).volume24h || 0) - ((store.stats[p1[0]] || {}).volume24h || 0)).map(([k, label, c], rank) => {
                const x = store.stats[k] || {}; const l = store.live[k] || {};
                return (
                  <Pressable key={k} onPress={() => setPick(k)} style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: CARD, borderRadius: 16, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: pick === k ? c[1] : LINE }}>
                    <LinearGradient colors={c} style={{ width: 10, height: 38, borderRadius: 5, marginRight: 12 }} />
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}><Text style={{ color: '#fff', fontWeight: '800', fontSize: 15 }}>{label}</Text>{rank === 0 && x.volume24h > 0 ? <View style={{ marginLeft: 8, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8, backgroundColor: 'rgba(251,191,36,0.18)' }}><Text style={{ color: '#FBBF24', fontSize: 10, fontWeight: '900', letterSpacing: 0.5 }}>MOST ACTIVE</Text></View> : null}</View>
                      <Text style={{ color: 'rgba(255,255,255,0.55)', fontSize: 12, marginTop: 2 }}>Block {grp(l.block != null ? l.block : x.block)}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end', width: 130 }}>
                      <Num value={x.volume24h} fmt={(y) => compact(y, true)} style={{ color: '#fff', fontWeight: '800', fontSize: 15 }} />
                      <Num value={l.tps} fmt={(y) => (y >= 100 ? grp(y) : y.toFixed(1)) + ' TPS'} style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12, marginTop: 2 }} />
                    </View>
                  </Pressable>
                );
              })}
              <Text style={{ color: 'rgba(255,255,255,0.45)', fontSize: 11, marginTop: 8, paddingHorizontal: 6, lineHeight: 16 }}>Block, TPS and gas come straight from the chain and refresh every few seconds. Volume is DEX volume and updates every few minutes. Daily transactions are an estimate for the whole chain.</Text>
            </Animated.View>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
