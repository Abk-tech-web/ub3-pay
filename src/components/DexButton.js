import React, { useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { getDexStatus } from '../services/dexService';

// Shows only for accounts the server allows into the DEX.
export default function DexButton() {
  const navigation = useNavigation();
  const [on, setOn] = useState(false);

  useEffect(() => {
    let alive = true;
    getDexStatus().then((s) => { if (alive) setOn(!!s.enabled); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  if (!on) return null;
  return (
    <Pressable onPress={() => navigation.navigate('Dex')} style={{ backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 }}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>DEX</Text>
    </Pressable>
  );
}
