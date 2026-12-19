import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Animated, Easing, StyleSheet, Vibration } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { UP, DOWN, GOLD, num } from './kit';
import { PulseDot, RowIn } from './live';

const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const serif = { fontWeight: '800', letterSpacing: -0.3 };

// A light streak that sweeps across a button now and then.
export function Shimmer({ radius = 22, pause = 1800 }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(pause),
    ]));
    l.start();
    return () => l.stop();
  }, []);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
      <Animated.View style={{ position: 'absolute', top: -30, bottom: -30, width: 70, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-120, 460] }) }, { rotate: '18deg' }] }}>
        <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.34)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
      </Animated.View>
    </View>
  );
}

// Ring that breathes around an enabled button.
function Breathe({ color, radius }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 1300, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    l.start();
    return () => l.stop();
  }, []);
  return <Animated.View pointerEvents="none" style={{ position: 'absolute', top: -3, left: -3, right: -3, bottom: -3, borderRadius: radius + 3, borderWidth: 1.5, borderColor: color, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.08, 0.55] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.015] }) }] }} />;
}

function BarButton({ colors, enabled, glow, label, sub, icon, onPress }) {
  const sc = useRef(new Animated.Value(1)).current;
  const down = () => Animated.spring(sc, { toValue: 0.95, speed: 60, bounciness: 0, useNativeDriver: true }).start();
  const up = () => Animated.spring(sc, { toValue: 1, speed: 30, bounciness: 10, useNativeDriver: true }).start();
  return (
    <Animated.View style={{ flex: 1, transform: [{ scale: sc }], opacity: enabled ? 1 : 0.4 }}>
      <Pressable disabled={!enabled} onPress={() => { try { Vibration.vibrate(10); } catch (e) {} onPress(); }} onPressIn={down} onPressOut={up}>
        <View style={{ borderRadius: 22, shadowColor: glow[0], shadowOpacity: enabled ? 0.6 : 0, shadowRadius: 16, shadowOffset: { width: 0, height: 5 }, elevation: enabled ? 10 : 0 }}>
          <LinearGradient colors={glow} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 62, borderRadius: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)' }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center' }}>
              <Feather name={icon} size={17} color="#fff" />
            </View>
            <View>
              <Text style={{ color: '#fff', fontSize: 17, fontWeight: '900', letterSpacing: 0.5 }}>{label}</Text>
              <Text style={{ color: 'rgba(255,255,255,0.78)', fontSize: 10.5, fontWeight: '700', marginTop: 1 }} numberOfLines={1}>{sub}</Text>
            </View>
          </LinearGradient>
          {enabled ? <Shimmer radius={22} /> : null}
          {enabled ? <Breathe color={glow[0]} radius={22} /> : null}
        </View>
      </Pressable>
    </Animated.View>
  );
}

// Pinned Buy / Sell bar for the token page.
export function TradeBar({ colors, loaded, canSell, holding, symbol, onBuy, onSell }) {
  const strip = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([
      Animated.timing(strip, { toValue: 1, duration: 1800, useNativeDriver: true }),
      Animated.timing(strip, { toValue: 0, duration: 1800, useNativeDriver: true }),
    ]));
    l.start();
    return () => l.stop();
  }, []);
  return (
    <View style={{ backgroundColor: colors.bg, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 10 }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2, opacity: strip.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) }}>
        <LinearGradient colors={['rgba(16,185,129,0)', UP, '#A78BFA', DOWN, 'rgba(244,63,94,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
      </Animated.View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <BarButton colors={colors} enabled={!!loaded} glow={[UP, '#047857']} label="Buy" sub="Market or limit" icon="trending-up" onPress={onBuy} />
        <BarButton colors={colors} enabled={!!loaded && !!canSell} glow={[DOWN, '#BE123C']} label="Sell" sub={canSell ? num(holding) + ' ' + (symbol || '') : 'Nothing to sell yet'} icon="trending-down" onPress={onSell} />
      </View>
    </View>
  );
}

function leftText(ms) {
  if (ms <= 0) return 'expired';
  const m = Math.floor(ms / 60000);
  const d = Math.floor(m / 1440);
  const h = Math.floor((m % 1440) / 60);
  if (d > 0) return d + 'd ' + h + 'h left';
  if (h > 0) return h + 'h ' + (m % 60) + 'm left';
  return Math.max(1, m) + 'm left';
}

// One limit order: side badge, target, live distance bar, status and countdown.
export function OrderCard({ o, price, colors, fmt, onCancel, index = 0 }) {
  const buy = o.side === 'buy';
  const side = buy ? UP : DOWN;
  const live = o.status === 'open' || o.status === 'executing';
  const filled = o.status === 'filled';
  const [, tick] = useState(0);
  useEffect(() => {
    if (!live) return undefined;
    const t = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, [live]);
  const t = Number(o.target) || 0;
  const px = Number(price) || 0;
  const known = live && t > 0 && px > 0;
  const prog = filled ? 1 : known ? clamp(buy ? t / px : px / t, 0, 1) : 0;
  const reached = known && (buy ? px <= t : px >= t);
  const toGo = known ? (reached ? 0 : Math.abs(buy ? (px - t) / px : (t - px) / px) * 100) : null;
  const w = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(w, { toValue: prog, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [prog]);
  const tone = filled ? UP : o.status === 'executing' ? GOLD : live ? '#A78BFA' : '#94A3B8';
  const statusText = o.status === 'open' ? 'Watching' : o.status === 'executing' ? 'Filling' : o.status.charAt(0).toUpperCase() + o.status.slice(1);
  const amountText = buy ? 'Spend ' + o.amount + ' ' + o.quoteSymbol : 'Sell ' + (o.amount === 'max' ? 'all' : o.amount) + ' ' + o.symbol;
  const msLeft = new Date(o.expiresAt).getTime() - Date.now();
  return (
    <RowIn index={index}>
      <View style={{ marginTop: 12, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: live ? side + '55' : colors.border, backgroundColor: colors.bgCard }}>
        <LinearGradient pointerEvents="none" colors={[side + (live ? '26' : '10'), 'rgba(0,0,0,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: live ? side : colors.border }} />
        <View style={{ padding: 15, paddingLeft: 19 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: side + '22', paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10 }}>
              <Feather name={buy ? 'arrow-down-right' : 'arrow-up-right'} size={12} color={side} />
              <Text style={{ color: side, fontSize: 11, fontWeight: '900', letterSpacing: 0.8 }}>{buy ? 'BUY LIMIT' : 'SELL LIMIT'}</Text>
            </View>
            <View style={{ flex: 1 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: tone + '20', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 }}>
              {live ? <PulseDot color={tone} size={6} /> : filled ? <Feather name="check" size={12} color={tone} /> : null}
              <Text style={{ color: tone, fontSize: 11.5, fontWeight: '900' }}>{statusText}</Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'flex-end', marginTop: 12 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>{buy ? 'Buys when price falls to' : 'Sells when price reaches'}</Text>
              <Text style={[serif, { color: colors.textPrimary, fontSize: 25, marginTop: 2 }]} numberOfLines={1} adjustsFontSizeToFit>{fmt(o.target)}</Text>
            </View>
            {known ? (
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>Now</Text>
                <Text style={{ color: colors.textPrimary, fontSize: 14, fontWeight: '800', marginTop: 2 }}>{fmt(px)}</Text>
              </View>
            ) : null}
          </View>

          {live || filled ? (
            <View style={{ marginTop: 14 }}>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(148,163,184,0.18)', overflow: 'hidden' }}>
                <Animated.View style={{ height: 8, borderRadius: 4, width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }}>
                  <LinearGradient colors={[side + '66', side]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: 4 }} />
                </Animated.View>
                {live ? <Shimmer radius={4} pause={2400} /> : null}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 }}>
                <Text style={{ color: reached ? side : colors.textSecondary, fontSize: 11.5, fontWeight: '800' }}>{filled ? 'Order filled' : toGo == null ? 'Waiting for a price' : reached ? 'At your price' : toGo.toFixed(1) + '% to go'}</Text>
                {live ? <Text style={{ color: colors.textSecondary, fontSize: 11.5 }}>{leftText(msLeft)}</Text> : null}
              </View>
            </View>
          ) : null}

          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Feather name="layers" size={13} color={colors.textSecondary} />
              <Text style={{ color: colors.textSecondary, fontSize: 12.5, fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>{amountText}</Text>
            </View>
            {o.status === 'open' ? (
              <Pressable onPress={() => onCancel(o.id)} hitSlop={8} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, height: 30, borderRadius: 15, borderWidth: 1, borderColor: colors.border }, pressed && { opacity: 0.6, transform: [{ scale: 0.95 }] }]}>
                <Feather name="x" size={13} color={colors.textSecondary} />
                <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '800' }}>Cancel</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </View>
    </RowIn>
  );
}

// Sliding pill tabs for the sheet (Market / Limit order).
export function SegTabs({ items, value, onChange, p, accent }) {
  const [w, setW] = useState(0);
  const i = Math.max(0, items.findIndex(([k]) => k === value));
  const x = useRef(new Animated.Value(i)).current;
  useEffect(() => { Animated.spring(x, { toValue: i, friction: 8, tension: 120, useNativeDriver: true }).start(); }, [i]);
  const seg = w ? (w - 6) / items.length : 0;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', marginTop: 12, padding: 3, borderRadius: 18, borderWidth: 1, borderColor: p.keyEdge, backgroundColor: p.keyFill }}>
      {seg ? (
        <Animated.View style={{ position: 'absolute', top: 3, bottom: 3, left: 3, width: seg, borderRadius: 15, backgroundColor: accent + '26', borderWidth: 1, borderColor: accent + '88', transform: [{ translateX: x.interpolate({ inputRange: [0, items.length - 1 || 1], outputRange: [0, seg * (items.length - 1)] }) }] }} />
      ) : null}
      {items.map(([k, l]) => (
        <Pressable key={k} onPress={() => onChange(k)} style={{ flex: 1, alignItems: 'center', paddingVertical: 10 }}>
          <Text style={{ color: value === k ? p.text : p.sub, fontSize: 13.5, fontWeight: '900' }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

// Coloured wash and a breathing glow line at the top of the sheet.
export function SheetGlow({ color }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration: 1700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    l.start();
    return () => l.stop();
  }, []);
  return (
    <>
      <LinearGradient pointerEvents="none" colors={[color + '33', color + '00']} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 190, borderTopLeftRadius: 32, borderTopRightRadius: 32 }} />
      <Animated.View pointerEvents="none" style={{ alignSelf: 'center', width: 130, height: 3, borderRadius: 2, marginTop: -6, marginBottom: 10, backgroundColor: color, shadowColor: color, shadowOpacity: 1, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 5, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }), transform: [{ scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.15] }) }] }} />
    </>
  );
}

// How far the limit price is from now, as a bar.
export function DistanceMeter({ pct, buying, p }) {
  const good = pct != null && (buying ? pct < 0 : pct > 0);
  const side = buying ? UP : DOWN;
  const max = buying ? 60 : 120;
  const frac = pct == null ? 0 : clamp(Math.abs(pct) / max, 0, 1);
  const w = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(w, { toValue: frac, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, [frac]);
  const col = pct == null ? p.sub : good ? side : GOLD;
  return (
    <View style={{ marginTop: 14 }}>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(148,163,184,0.18)', overflow: 'hidden' }}>
        <Animated.View style={{ height: 6, borderRadius: 3, backgroundColor: col, width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        <Text style={{ color: p.sub, fontSize: 11 }}>Now</Text>
        <Text style={{ color: col, fontSize: 11.5, fontWeight: '800' }}>{pct == null ? 'Pick a price above' : !good ? (buying ? 'Above the current price' : 'Below the current price') : (pct > 0 ? '+' : '') + pct.toFixed(1) + '% from now'}</Text>
      </View>
    </View>
  );
}

// "Order placed" ticket.
export function Ticket({ buying, token, paySym, placed, days, p, fmt }) {
  const side = buying ? UP : DOWN;
  const ref = Number(placed.refPrice) || 0;
  const tg = Number(placed.target) || 0;
  const prog = ref > 0 && tg > 0 ? clamp(buying ? tg / ref : ref / tg, 0, 1) : 0;
  const away = ref > 0 ? ((tg - ref) / ref) * 100 : null;
  const w = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(w, { toValue: prog, duration: 1100, delay: 250, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(); }, []);
  const exp = new Date(Date.now() + days * 86400000).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
  const rows = [
    [buying ? 'You spend' : 'You sell', buying ? placed.amount + ' ' + paySym : (placed.amount === 'max' ? 'All ' : placed.amount + ' ') + token.symbol],
    ['Price now', fmt(ref)],
    ['Valid for', days + (days === 1 ? ' day' : ' days')],
    ['Expires', exp],
  ];
  return (
    <View style={{ alignSelf: 'stretch', marginTop: 16, borderRadius: 26, borderWidth: 1, borderColor: side + '66', backgroundColor: p.keyFill, overflow: 'hidden' }}>
      <LinearGradient colors={[side + '40', side + '08']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: side + '30', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 }}>
            <Feather name={buying ? 'arrow-down-right' : 'arrow-up-right'} size={13} color={side} />
            <Text style={{ color: side, fontSize: 11.5, fontWeight: '900', letterSpacing: 0.8 }}>{buying ? 'BUY LIMIT' : 'SELL LIMIT'}</Text>
          </View>
          <View style={{ flex: 1 }} />
          <PulseDot color={side} size={7} />
          <Text style={{ color: p.text, fontSize: 12, fontWeight: '900', marginLeft: 6 }}>{token.symbol}</Text>
        </View>
        <Text style={{ color: p.sub, fontSize: 12, marginTop: 14 }}>{buying ? 'Buys when the price falls to' : 'Sells when the price reaches'}</Text>
        <Text style={[serif, { color: p.text, fontSize: 34, marginTop: 2 }]} numberOfLines={1} adjustsFontSizeToFit>{fmt(tg)}</Text>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(148,163,184,0.2)', marginTop: 14, overflow: 'hidden' }}>
          <Animated.View style={{ height: 8, borderRadius: 4, width: w.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }}>
            <LinearGradient colors={[side + '55', side]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: 4 }} />
          </Animated.View>
          <Shimmer radius={4} pause={2000} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 7 }}>
          <Text style={{ color: p.sub, fontSize: 11.5 }}>Now</Text>
          <Text style={{ color: side, fontSize: 11.5, fontWeight: '800' }}>{away == null ? 'Trigger' : (away > 0 ? '+' : '') + away.toFixed(1) + '% to trigger'}</Text>
        </View>
      </LinearGradient>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 20, marginTop: -10 }}>
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: p.sheetBottom, marginLeft: -10 }} />
        <View style={{ flex: 1, height: 1, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: p.keyEdge, marginHorizontal: 6 }} />
        <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: p.sheetBottom, marginRight: -10 }} />
      </View>
      <View style={{ paddingHorizontal: 18, paddingBottom: 12 }}>
        {rows.map(([k, v], i) => (
          <RowIn key={k} index={i + 1}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 7 }}>
              <Text style={{ color: p.sub, fontSize: 13 }}>{k}</Text>
              <Text style={{ color: p.text, fontSize: 14, fontWeight: '800' }}>{v}</Text>
            </View>
          </RowIn>
        ))}
      </View>
    </View>
  );
}
