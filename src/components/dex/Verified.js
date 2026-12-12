import React from 'react';
import { View, Text, Image } from 'react-native';
import { Feather } from '@expo/vector-icons';

// Green badge for leaders whose BVN is verified, a quiet grey tag for everyone else.
export default function Verified({ verified, small }) {
  const size = small ? 11 : 13;
  const color = verified ? '#34D399' : '#94A3B8';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: small ? 7 : 9, paddingVertical: small ? 2 : 3, borderRadius: 10, backgroundColor: verified ? 'rgba(52,211,153,0.14)' : 'rgba(148,163,184,0.14)' }}>
      <Feather name={verified ? 'check-circle' : 'alert-circle'} size={size} color={color} />
      <Text style={{ color, fontSize: size, fontWeight: '800' }}>{verified ? 'Verified' : 'Not verified'}</Text>
    </View>
  );
}

export function Avatar({ name, photoUrl, size = 46, ring }) {
  const box = { width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: '#5B3FD0', alignItems: 'center', justifyContent: 'center', borderWidth: ring ? 1.5 : 0, borderColor: ring };
  return (
    <View style={box}>
      {photoUrl ? <Image source={{ uri: photoUrl }} style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }} /> : <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.4 }}>{String(name || '?').charAt(0).toUpperCase()}</Text>}
    </View>
  );
}
