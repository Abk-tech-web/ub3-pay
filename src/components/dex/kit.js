import React, { useState, useEffect } from 'react';
import { View, Text, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { serifFont } from '../PinParts';

export const INK = ['#140A30', '#2A1268', '#3B1A8C'];
export const GOLD = '#E8D9B0';
export const serif = serifFont;
export const UP = '#10B981';
export const DOWN = '#F43F5E';

export const num = (n, d = 6) => {
  if (!n) return '0';
  if (n >= 1000) return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return n.toFixed(d).replace(/\.?0+$/, '');
};
export const pct = (v) => (v == null ? '-' : (v >= 0 ? '+' : '') + v.toFixed(2) + '%');

// Token logo with a lettered coin when the image is missing or cannot be drawn.
export function Coin({ token, size = 42, ring }) {
  const [bad, setBad] = useState(false);
  useEffect(() => { setBad(false); }, [token && token.icon]);
  const box = { width: size, height: size, borderRadius: size / 2, overflow: 'hidden', borderWidth: ring ? 1.5 : 0, borderColor: ring };
  if (token && token.icon && !bad) {
    return (
      <View style={[box, { backgroundColor: '#fff' }]}>
        <Image source={{ uri: token.icon }} onError={() => setBad(true)} style={{ width: '100%', height: '100%' }} />
      </View>
    );
  }
  return (
    <View style={box}>
      <LinearGradient colors={['#8B5CF6', '#4C1D95']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={[serif, { color: '#fff', fontSize: size * 0.42 }]}>{String((token && token.symbol) || '?').charAt(0).toUpperCase()}</Text>
      </LinearGradient>
    </View>
  );
}
