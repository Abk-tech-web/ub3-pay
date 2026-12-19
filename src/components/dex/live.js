import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated, Easing } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { UP, DOWN } from './kit';

// Price that flashes green when it rises and red when it falls, each time a fresh price arrives.
export function FlashPrice({ value, style, children, textProps, wrapStyle }) {
  const prev = useRef(value);
  const a = useRef(new Animated.Value(0)).current;
  const dir = useRef(1);
  useEffect(() => {
    const p = prev.current;
    prev.current = value;
    if (p == null || value == null || p === value) return;
    dir.current = value > p ? 1 : -1;
    a.setValue(1);
    Animated.timing(a, { toValue: 0, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  }, [value]);
  const tint = dir.current > 0 ? '16,185,129' : '244,63,94';
  const bg = a.interpolate({ inputRange: [0, 1], outputRange: ['rgba(' + tint + ',0)', 'rgba(' + tint + ',0.3)'] });
  const lift = a.interpolate({ inputRange: [0, 1], outputRange: [0, dir.current > 0 ? -2 : 2] });
  return (
    <Animated.View style={[{ backgroundColor: bg, borderRadius: 8, paddingHorizontal: 5, marginRight: -5, transform: [{ translateY: lift }] }, wrapStyle]}>
      <Text style={style} {...(textProps || {})}>{children}</Text>
    </Animated.View>
  );
}

// First rows of a list rise in one after another. Rows further down appear normally.
export function RowIn({ index, children }) {
  const on = index < 10;
  const v = useRef(new Animated.Value(on ? 0 : 1)).current;
  useEffect(() => {
    if (!on) return;
    Animated.timing(v, { toValue: 1, duration: 420, delay: index * 45, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

// A thin bar under the 24h change: the longer the bar, the bigger the move.
export function Momentum({ pct }) {
  const up = (pct || 0) >= 0;
  const w = Math.max(6, Math.min(56, Math.round(Math.sqrt(Math.abs(pct || 0)) * 9)));
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [w]);
  if (pct == null) return null;
  return (
    <View style={{ width: 56, height: 3, borderRadius: 2, marginTop: 5, backgroundColor: 'rgba(148,163,184,0.18)', alignItems: 'flex-end' }}>
      <Animated.View style={{ height: 3, borderRadius: 2, backgroundColor: up ? UP : DOWN, width: v.interpolate({ inputRange: [0, 1], outputRange: [0, w] }) }} />
    </View>
  );
}

// "Live" pill with a beating dot and the age of the last price update.
export function LiveAge({ since }) {
  const [now, setNow] = useState(Date.now());
  const beat = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    const l = Animated.loop(Animated.timing(beat, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    l.start();
    return () => { clearInterval(id); l.stop(); };
  }, []);
  const s = Math.max(0, Math.round((now - (since || now)) / 1000));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(16,185,129,0.12)' }}>
      <View style={{ width: 12, height: 12, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ position: 'absolute', width: 6, height: 6, borderRadius: 3, backgroundColor: UP, opacity: beat.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] }) }] }} />
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: UP }} />
      </View>
      <Text style={{ color: UP, fontSize: 11, fontWeight: '800' }}>{s < 3 ? 'Live' : 'Live ' + s + 's'}</Text>
    </View>
  );
}

// Slowly drifting container, for the glow orbs behind the header.
export function Drift({ style, children, from = 0, range = 18, duration = 6500 }) {
  const v = useRef(new Animated.Value(from)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(v, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    l.start();
    return () => l.stop();
  }, []);
  return (
    <Animated.View pointerEvents="none" style={[style, { transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-range, range] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [range * 0.6, -range * 0.6] }) }] }]}>
      {children}
    </Animated.View>
  );
}

// Whole page fades and rises in once when it opens.
export function PageIn({ children }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  return <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>{children}</Animated.View>;
}

// Trade-complete burst: rings spread out and sparks fly from the seal.
export function Burst({ color, children }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  const dots = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  return (
    <View style={{ width: 160, height: 84, alignItems: 'center' }}>
      {[2.3, 3.2].map((end, k) => (
        <Animated.View key={k} pointerEvents="none" style={{ position: 'absolute', top: 0, left: 46, width: 68, height: 68, borderRadius: 34, borderWidth: 2, borderColor: color, opacity: v.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.7 - k * 0.2, 0] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, end] }) }] }} />
      ))}
      {dots.map((i) => {
        const a = (i / dots.length) * Math.PI * 2;
        const r = 58 + (i % 3) * 10;
        return (
          <Animated.View key={i} pointerEvents="none" style={{ position: 'absolute', top: 31, left: 77, width: 6, height: 6, borderRadius: 3, backgroundColor: i % 2 ? color : '#7DD3FC', opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }), transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(a) * r] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(a) * r] }) }, { scale: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.4, 1.2, 0.4] }) }] }} />
        );
      })}
      {children}
    </View>
  );
}

// Safety check as a verdict: glowing shield, counts, then each finding.
export function SafetyCard({ colors, checks, pendingText, note }) {
  const list = checks && checks.length ? checks : null;
  const count = (l) => (list ? list.filter((c) => c.level === l).length : 0);
  const danger = count('danger'), warn = count('warn'), good = count('good');
  const AMBER = '#F59E0B';
  const tone = !list ? '#94A3B8' : danger ? DOWN : warn ? AMBER : good ? UP : '#94A3B8';
  const verdict = !list ? 'Scanning' : danger ? 'Dangerous' : warn ? 'Use caution' : good ? 'Looks clear' : 'Not enough data';
  const icon = !list ? 'search' : danger ? 'x-octagon' : warn ? 'alert-triangle' : good ? 'shield' : 'info';
  const beat = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.timing(beat, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, []);
  const colorOf = (lv) => (lv === 'danger' ? DOWN : lv === 'warn' ? AMBER : lv === 'good' ? UP : colors.textSecondary);
  const iconOf = (lv) => (lv === 'danger' ? 'x-octagon' : lv === 'warn' ? 'alert-triangle' : lv === 'good' ? 'shield' : 'info');
  const chip = (n, label, col) => (n ? <View key={label} style={{ paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: col + '22' }}><Text style={{ color: col, fontSize: 11, fontWeight: '800' }}>{n + ' ' + label}</Text></View> : null);
  return (
    <View style={{ marginHorizontal: 20, marginTop: 24 }}>
      <Text style={{ color: colors.textPrimary, fontSize: 22, fontWeight: '800', letterSpacing: -0.3, marginBottom: 10 }}>Safety check</Text>
      <View style={{ borderRadius: 24, padding: 16, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: tone + '55', shadowColor: tone, shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 4 }, elevation: 3 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}>
            <Animated.View style={{ position: 'absolute', width: 56, height: 56, borderRadius: 28, backgroundColor: tone, opacity: beat.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0] }), transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.5] }) }] }} />
            <View style={{ width: 50, height: 50, borderRadius: 25, backgroundColor: tone + '26', borderWidth: 1.5, borderColor: tone, alignItems: 'center', justifyContent: 'center' }}>
              <Feather name={icon} size={22} color={tone} />
            </View>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: tone, fontSize: 20, fontWeight: '900', letterSpacing: -0.3 }}>{verdict}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
              {chip(danger, danger === 1 ? 'danger' : 'dangers', DOWN)}
              {chip(warn, warn === 1 ? 'warning' : 'warnings', AMBER)}
              {chip(good, 'passed', UP)}
            </View>
          </View>
        </View>
        <View style={{ marginTop: 10 }}>
          {list ? list.map((c, i) => (
            <RowIn key={i} index={i}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 9, paddingLeft: 10, marginTop: 6, borderLeftWidth: 3, borderLeftColor: colorOf(c.level), borderRadius: 4, backgroundColor: colorOf(c.level) + '12' }}>
                <Feather name={iconOf(c.level)} size={16} color={colorOf(c.level)} />
                <Text style={{ flex: 1, color: colors.textPrimary, fontSize: 13, lineHeight: 19, paddingRight: 10, fontWeight: c.level === 'danger' ? '800' : '400' }}>{c.text}</Text>
              </View>
            </RowIn>
          )) : (
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 9 }}>
              <Feather name="info" size={16} color={colors.textSecondary} />
              <Text style={{ flex: 1, color: colors.textPrimary, fontSize: 13, lineHeight: 19 }}>{pendingText || 'Checking this token. Treat it as risky until the scan finishes.'}</Text>
            </View>
          )}
        </View>
        <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 10, opacity: 0.8, lineHeight: 17 }}>{note}</Text>
      </View>
    </View>
  );
}

// Number that counts up (or down) to its new value.
export function CountUp({ value, format, style, textProps, duration = 900 }) {
  const v = useRef(new Animated.Value(Number(value) || 0)).current;
  const [txt, setTxt] = useState(format(Number(value) || 0));
  useEffect(() => {
    const id = v.addListener(({ value: x }) => setTxt(format(x)));
    return () => v.removeListener(id);
  }, []);
  useEffect(() => {
    Animated.timing(v, { toValue: Number(value) || 0, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value]);
  return <Text style={style} {...(textProps || {})}>{txt}</Text>;
}

// Small dot that beats, for unread and live markers.
export function PulseDot({ color = '#A78BFA', size = 9 }) {
  const b = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.timing(b, { toValue: 1, duration: 1500, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, []);
  return (
    <View style={{ width: size * 2, height: size * 2, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: b.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }), transform: [{ scale: b.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }] }} />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
    </View>
  );
}
