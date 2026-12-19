import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, Animated, Easing } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import ChainIcon from './ChainIcon';
import { Coin, UP, DOWN } from './kit';
import { FlashPrice, Momentum } from './live';
import { compactMoney } from './ChainStats';
import { formatPrice } from '../../services/dexService';

const AMBER = '#FBBF24';

// Compact UB3 Exchange title with one live dot.
export function WordmarkSlim() {
  const a = useRef(new Animated.Value(0)).current;
  const live = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const l = Animated.loop(Animated.timing(live, { toValue: 1, duration: 1500, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, []);
  return (
    <Animated.View style={{ flexDirection: 'row', alignItems: 'center', opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
      <Text style={{ color: '#fff', fontSize: 28, fontWeight: '900', letterSpacing: -1 }}>UB3</Text>
      <Text style={{ color: '#7DD3FC', fontSize: 28, fontWeight: '300', letterSpacing: -0.5, marginLeft: 6 }}>Exchange</Text>
      <View style={{ width: 14, height: 14, marginLeft: 8, marginTop: 4, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={{ position: 'absolute', width: 7, height: 7, borderRadius: 4, backgroundColor: '#34D399', opacity: live.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }), transform: [{ scale: live.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] }) }] }} />
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: '#34D399' }} />
      </View>
    </Animated.View>
  );
}

// Scrolling strip of the biggest movers, like a market terminal.
export function Ticker({ items }) {
  const x = useRef(new Animated.Value(0)).current;
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!w) return undefined;
    x.setValue(0);
    const l = Animated.loop(Animated.timing(x, { toValue: -w, duration: Math.max(14000, w * 30), easing: Easing.linear, useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, [w]);
  if (!items || items.length < 3) return null;
  const cells = items.map((t, i) => {
    const up = (t.change24h || 0) >= 0;
    return (
      <View key={i} style={{ flexDirection: 'row', alignItems: 'center', marginRight: 24, flexShrink: 0 }}>
        <Text numberOfLines={1} style={{ color: 'rgba(255,255,255,0.88)', fontSize: 12, fontWeight: '800', marginRight: 6 }}>{t.symbol}</Text>
        <Text numberOfLines={1} style={{ color: up ? UP : DOWN, fontSize: 12, fontWeight: '800' }}>{(up ? '\u25B2 ' : '\u25BC ') + Math.abs(t.change24h || 0).toFixed(2) + '%'}</Text>
      </View>
    );
  });
  return (
    <View style={{ height: 34, overflow: 'hidden', justifyContent: 'center', backgroundColor: '#0E0826' }}>
      <Animated.View style={{ flexDirection: 'row', alignItems: 'center', width: 6000, transform: [{ translateX: x }] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 20 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>{cells}</View>
        <View style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: 20 }}>{cells}</View>
      </Animated.View>
    </View>
  );
}

function HotCard({ t, index, onOpen, colors }) {
  const enter = useRef(new Animated.Value(0)).current;
  const beat = useRef(new Animated.Value(0)).current;
  const up = (t.change24h || 0) >= 0;
  const tone = up ? UP : DOWN;
  useEffect(() => {
    Animated.timing(enter, { toValue: 1, duration: 480, delay: index * 70, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const l = Animated.loop(Animated.sequence([
      Animated.timing(beat, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(beat, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    l.start();
    return () => l.stop();
  }, []);
  return (
    <Animated.View style={{ opacity: enter, transform: [{ translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] }}>
      <Pressable onPress={() => onOpen(t)} style={({ pressed }) => [{ width: 140, borderRadius: 20, padding: 12, overflow: 'hidden', backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border }, pressed && { transform: [{ scale: 0.97 }] }]}>
        <LinearGradient colors={[tone + '38', tone + '00']} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 70 }} />
        <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 20, borderWidth: 1.5, borderColor: tone, opacity: beat.interpolate({ inputRange: [0, 1], outputRange: [0.12, 0.65] }) }} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Coin token={t} size={30} />
          <Text numberOfLines={1} style={{ flex: 1, marginLeft: 8, color: colors.textPrimary, fontSize: 15, fontWeight: '900' }}>{t.symbol}</Text>
        </View>
        <FlashPrice value={t.usdPrice} style={{ color: colors.textPrimary, fontSize: 15, fontWeight: '800' }} wrapStyle={{ alignSelf: 'flex-start', marginTop: 12, marginLeft: -5 }}>{formatPrice(t.usdPrice)}</FlashPrice>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 6 }}>
          <Feather name={up ? 'trending-up' : 'trending-down'} size={14} color={tone} />
          <Text style={{ color: tone, fontSize: 14, fontWeight: '900', marginLeft: 5 }}>{(up ? '+' : '-') + Math.abs(t.change24h || 0).toFixed(1) + '%'}</Text>
        </View>
        <Momentum pct={t.change24h} />
      </Pressable>
    </Animated.View>
  );
}

// Horizontal carousel of the biggest moves right now.
export function HotRow({ items, onOpen, colors }) {
  if (!items || !items.length) return null;
  return (
    <View style={{ marginTop: 18 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, marginBottom: 10 }}>
        <Feather name="zap" size={16} color={AMBER} />
        <Text style={{ color: colors.textPrimary, fontSize: 19, fontWeight: '800', letterSpacing: -0.3, marginLeft: 7 }}>Hot right now</Text>
        <Text style={{ color: colors.textSecondary, fontSize: 12, marginLeft: 10 }}>biggest moves, 24h</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 4, gap: 10 }}>
        {items.map((t, i) => <HotCard key={t.chain + t.mint} t={t} index={i} onOpen={onOpen} colors={colors} />)}
      </ScrollView>
    </View>
  );
}

// Chain chip with its live 24h volume, so people see at a glance where the action is.
export function ChainChip({ chain, label, on, volume, top, onPress }) {
  const beat = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!top) return undefined;
    const l = Animated.loop(Animated.sequence([
      Animated.timing(beat, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(beat, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    l.start();
    return () => l.stop();
  }, [top]);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 16, borderWidth: 1, borderColor: on ? 'rgba(125,211,252,0.9)' : 'rgba(255,255,255,0.08)', backgroundColor: on ? 'rgba(125,211,252,0.2)' : 'rgba(255,255,255,0.07)' }, pressed && { transform: [{ scale: 0.96 }] }]}>
      <ChainIcon chain={chain} label={label} size={24} />
      <View style={{ marginLeft: 9 }}>
        <Text style={{ color: on ? '#fff' : 'rgba(255,255,255,0.78)', fontSize: 13, fontWeight: '800' }}>{label}</Text>
        <Text style={{ color: top ? AMBER : 'rgba(255,255,255,0.5)', fontSize: 10.5, fontWeight: '700', marginTop: 1 }}>{volume != null ? compactMoney(volume, true) + ' vol' : '...'}</Text>
      </View>
      {top ? <Animated.View style={{ marginLeft: 8, opacity: beat.interpolate({ inputRange: [0, 1], outputRange: [0.55, 1] }), transform: [{ scale: beat.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.15] }) }] }}><Feather name="zap" size={14} color={AMBER} /></Animated.View> : null}
    </Pressable>
  );
}
