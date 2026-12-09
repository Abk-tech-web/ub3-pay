import React, { useRef, useEffect } from 'react';
import { View, Animated, Easing, Pressable, StyleSheet, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';

export const serifFont = Platform.select({ ios: { fontFamily: 'Georgia' }, android: { fontFamily: 'serif' }, default: {} });
export const lightFont = Platform.select({ android: { fontFamily: 'sans-serif-light' }, default: { fontWeight: '200' } });

function hexLum(hex) {
  const h = String(hex || '').replace('#', '');
  const f = h.length === 3 ? h.split('').map(function (c) { return c + c; }).join('') : h;
  if (f.length < 6) return 1;
  const r = parseInt(f.slice(0, 2), 16);
  const g = parseInt(f.slice(2, 4), 16);
  const b = parseInt(f.slice(4, 6), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return 1;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

const DARK = {
  dark: true, base: '#0A0616', sheetTop: '#1B1040', sheetBottom: '#0C0719',
  glowA: '#7C3AED', glowB: '#5B21B6', glowOpA: 0.55, glowOpB: 0.5,
  keyFill: 'rgba(255,255,255,0.06)', keyEdge: 'rgba(196,181,253,0.18)',
  text: '#F6F1FF', sub: 'rgba(221,211,255,0.62)', accent: '#E8D9B0',
  dotEdge: 'rgba(196,181,253,0.55)', dotA: '#E4DAFF', dotB: '#8B5CF6', halo: '#8B5CF6',
  danger: '#FB7185', ripple: '#C4B5FD', sheetEdge: 'rgba(196,181,253,0.22)',
};
const LIGHT = {
  dark: false, base: '#F7F4FF', sheetTop: '#FFFFFF', sheetBottom: '#F1EBFF',
  glowA: '#A78BFA', glowB: '#C4B5FD', glowOpA: 0.4, glowOpB: 0.35,
  keyFill: '#FFFFFF', keyEdge: 'rgba(124,58,237,0.16)',
  text: '#1B1033', sub: '#6B6585', accent: '#7A5C14',
  dotEdge: 'rgba(124,58,237,0.5)', dotA: '#A78BFA', dotB: '#6D28D9', halo: '#7C3AED',
  danger: '#DC2626', ripple: '#7C3AED', sheetEdge: 'rgba(124,58,237,0.14)',
};

export function usePalette() {
  const { colors } = useTheme();
  const dark = hexLum(colors.bg) < 0.45;
  const base = dark ? DARK : Object.assign({}, LIGHT, { base: colors.bg });
  return Object.assign({}, base, { colors: colors });
}

export function Glow({ id, size, color, opacity, style }) {
  return (
    <View pointerEvents="none" style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Defs>
          <RadialGradient id={id} cx="50%" cy="50%" r="50%">
            <Stop offset="0" stopColor={color} stopOpacity={opacity} />
            <Stop offset="1" stopColor={color} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width={size} height={size} fill={'url(#' + id + ')'} />
      </Svg>
    </View>
  );
}

// Two soft lights that drift very slowly behind the content.
export function Aurora({ p }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(a, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(a, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, []);
  const x1 = a.interpolate({ inputRange: [0, 1], outputRange: [-30, 40] });
  const y1 = a.interpolate({ inputRange: [0, 1], outputRange: [10, 50] });
  const x2 = a.interpolate({ inputRange: [0, 1], outputRange: [30, -40] });
  const y2 = a.interpolate({ inputRange: [0, 1], outputRange: [-20, 30] });
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Animated.View style={{ position: 'absolute', top: -140, right: -160, transform: [{ translateX: x1 }, { translateY: y1 }] }}>
        <Glow id="auroraA" size={480} color={p.glowA} opacity={p.glowOpA} />
      </Animated.View>
      <Animated.View style={{ position: 'absolute', bottom: -180, left: -180, transform: [{ translateX: x2 }, { translateY: y2 }] }}>
        <Glow id="auroraB" size={460} color={p.glowB} opacity={p.glowOpB} />
      </Animated.View>
    </View>
  );
}

// Staggered entrance driven by one 0..1 value.
export function Rise({ enter, at, children, style }) {
  const end = Math.min(at + 0.35, 1);
  const op = enter.interpolate({ inputRange: [at, end], outputRange: [0, 1], extrapolate: 'clamp' });
  const ty = enter.interpolate({ inputRange: [at, end], outputRange: [18, 0], extrapolate: 'clamp' });
  return <Animated.View style={[style, { opacity: op, transform: [{ translateY: ty }] }]}>{children}</Animated.View>;
}

function Jewel({ p, on, bad, idx }) {
  const s = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (on) {
      s.setValue(0.4);
      Animated.spring(s, { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
    } else {
      Animated.timing(s, { toValue: 0, duration: 140, useNativeDriver: true }).start();
    }
  }, [on]);
  const fill = bad ? [p.danger, p.danger] : [p.dotA, p.dotB];
  return (
    <View style={{ width: 26, height: 26, marginHorizontal: 11, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', opacity: s.interpolate({ inputRange: [0, 1], outputRange: [0, 1] }), transform: [{ scale: s }] }}
      >
        <Glow id={'jewel' + idx} size={54} color={bad ? p.danger : p.halo} opacity={0.55} />
      </Animated.View>
      <View style={{ position: 'absolute', width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: bad ? p.danger : p.dotEdge }} />
      <Animated.View style={{ width: 18, height: 18, borderRadius: 9, overflow: 'hidden', opacity: s, transform: [{ scale: s }] }}>
        <LinearGradient colors={fill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      </Animated.View>
    </View>
  );
}

export function PinDots({ p, count, bad, shake }) {
  return (
    <Animated.View style={{ flexDirection: 'row', justifyContent: 'center', transform: [{ translateX: shake || 0 }] }}>
      {[0, 1, 2, 3].map(function (i) { return <Jewel key={i} p={p} idx={i} on={count > i} bad={!!bad} />; })}
    </Animated.View>
  );
}

export function PinKey({ p, size, onPress, plain, children }) {
  const sc = useRef(new Animated.Value(1)).current;
  const rp = useRef(new Animated.Value(0)).current;
  const down = () => {
    Animated.spring(sc, { toValue: 0.9, friction: 6, tension: 220, useNativeDriver: true }).start();
    if (!plain) {
      rp.setValue(0);
      Animated.timing(rp, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    }
  };
  const up = () => Animated.spring(sc, { toValue: 1, friction: 5, tension: 200, useNativeDriver: true }).start();
  const r = size / 2;
  return (
    <Pressable onPress={onPress} onPressIn={down} onPressOut={up} hitSlop={6}>
      <Animated.View style={{ width: size, height: size, borderRadius: r, alignItems: 'center', justifyContent: 'center', transform: [{ scale: sc }] }}>
        {plain ? null : (
          <View
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: r, backgroundColor: p.keyFill, borderWidth: 1, borderColor: p.keyEdge },
              p.dark ? null : { shadowColor: '#2a1260', shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
            ]}
          />
        )}
        {plain ? null : (
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                borderRadius: r, borderWidth: 2, borderColor: p.ripple,
                opacity: rp.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] }),
                transform: [{ scale: rp.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) }],
              },
            ]}
          />
        )}
        {children}
      </Animated.View>
    </Pressable>
  );
}
