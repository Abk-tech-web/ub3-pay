import React, { useState } from 'react';
import { View, Text, Image } from 'react-native';
import { Feather } from '@expo/vector-icons';

const BASE = 'https://raw.githubusercontent.com/trustwallet/assets/master/blockchains/';
const LOGOS = {
  solana: BASE + 'solana/info/logo.png',
  base: BASE + 'base/info/logo.png',
  bsc: BASE + 'smartchain/info/logo.png',
};

// The chain's own logo, loaded from the web. If it cannot load, a plain circle with the first letter shows instead.
export default function ChainIcon({ chain, label, size = 20 }) {
  const [failed, setFailed] = useState(false);
  if (chain === 'robinhood') {
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: '#00C805', alignItems: 'center', justifyContent: 'center' }}>
        <Feather name="feather" size={size * 0.62} color="#06260A" />
      </View>
    );
  }
  if (!LOGOS[chain] || failed) {
    return (
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: '#fff', fontSize: size * 0.5, fontWeight: '900' }}>{(label || chain || '?').charAt(0).toUpperCase()}</Text>
      </View>
    );
  }
  return <Image source={{ uri: LOGOS[chain] }} style={{ width: size, height: size, borderRadius: size / 2 }} onError={() => setFailed(true)} />;
}
