import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Image, Animated, Easing, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { fetchNigerianBanks } from '../../data/nigerianBanksApi';
import { getNgnRecents, getNgnFavourites, addNgnFavourite, removeNgnFavourite } from '../../services/ngnBeneficiariesService';

const norm = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const TINTS = ['#7C3AED', '#0EA5E9', '#10B981', '#F59E0B', '#EF4444', '#EC4899', '#6366F1', '#14B8A6'];

function findLogo(list, name, code) {
  const n = norm(name);
  const hit = (list || []).find((o) => {
    const on = norm(o.name);
    return o.logo && on.length >= 4 && n.length >= 4 && (n.indexOf(on) === 0 || on.indexOf(n) === 0);
  }) || (list || []).find((o) => o.logo && code && String(o.code) === String(code));
  return hit ? hit.logo : null;
}

function BankMark({ name, logo }) {
  const [bad, setBad] = useState(false);
  const words = String(name || '?').replace(/bank|plc|ltd|limited|microfinance|mfb/gi, '').trim().split(/\s+/).filter(Boolean);
  const init = ((words[0] || '?')[0] + (words[1] ? words[1][0] : '')).toUpperCase();
  const tint = TINTS[norm(name).length % TINTS.length];
  if (logo && !bad) {
    return (
      <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(148,163,184,0.3)', overflow: 'hidden' }}>
        <Image source={{ uri: logo }} onError={() => setBad(true)} style={{ width: 34, height: 34 }} resizeMode="contain" />
      </View>
    );
  }
  return (
    <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: tint + '2E', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: tint + '66' }}>
      <Text style={{ color: tint, fontSize: 15, fontWeight: '900' }}>{init}</Text>
    </View>
  );
}

function Row({ x, index, logo, colors, onOpen, onStar }) {
  const v = useRef(new Animated.Value(0)).current;
  const sc = useRef(new Animated.Value(1)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 320, delay: Math.min(index, 8) * 60, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  return (
    <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }, { scale: sc }] }}>
      <Pressable
        onPress={() => onOpen(x, logo)}
        onPressIn={() => Animated.spring(sc, { toValue: 0.97, speed: 60, bounciness: 0, useNativeDriver: true }).start()}
        onPressOut={() => Animated.spring(sc, { toValue: 1, speed: 30, bounciness: 8, useNativeDriver: true }).start()}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}
      >
        <BankMark name={x.bankName} logo={logo} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.textPrimary, fontSize: 14.5, fontWeight: '800' }} numberOfLines={1}>{x.nickname || x.accountName}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }} numberOfLines={1}>{x.bankName + '  \u00B7  ' + x.accountNumber}</Text>
        </View>
        <Pressable onPress={() => onStar(x)} hitSlop={10} style={{ width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', backgroundColor: x.fav ? colors.violet : 'rgba(124,58,237,0.08)' }}>
          <Feather name="star" size={16} color={x.fav ? '#fff' : colors.textSecondary} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

// Recent and saved bank withdrawals, each with the bank's own logo.
export default function BankRecents({ navigation }) {
  const { colors } = useTheme();
  const [favs, setFavs] = useState([]);
  const [recents, setRecents] = useState([]);
  const [logos, setLogos] = useState([]);
  const load = useCallback(() => {
    getNgnFavourites().then(setFavs).catch(() => {});
    getNgnRecents().then(setRecents).catch(() => {});
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { fetchNigerianBanks().then(setLogos).catch(() => {}); }, []);
  const key = (x) => 'bank:' + x.bankCode + ':' + x.accountNumber;
  const bankFavs = favs.filter((f) => f.kind === 'bank');
  const favKeys = new Set(bankFavs.map(key));
  const items = bankFavs.map((f) => ({ ...f, fav: true })).concat(recents.filter((r) => r.kind === 'bank' && !favKeys.has(key(r))).slice(0, 6));
  const open = (x, logo) => navigation.navigate('WithdrawAmount', { bank: { name: x.bankName, code: x.bankCode, slug: x.bankSlug, logo }, accountNumber: x.accountNumber, accountName: x.accountName });
  const star = async (x) => {
    try {
      if (x.fav) await removeNgnFavourite(x.id);
      else await addNgnFavourite({ kind: 'bank', bankName: x.bankName, bankCode: x.bankCode, accountNumber: x.accountNumber, accountName: x.accountName });
      load();
    } catch (e) {
      Alert.alert('Could not update', e && e.message ? e.message : 'Please try again.');
    }
  };
  if (!items.length) return null;
  return (
    <View style={{ backgroundColor: colors.bgCard, borderRadius: 24, padding: 18, marginTop: 16, shadowColor: '#2a1260', shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 9 }, elevation: 7 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Feather name="clock" size={16} color={colors.violet} />
        <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '800' }}>Recent withdrawals</Text>
      </View>
      <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 3, marginBottom: 4 }}>Tap an account to send again. Tap the star to save it.</Text>
      {items.map((x, i) => (
        <Row key={(x.fav ? 'f' : 'r') + (x.id || key(x))} x={x} index={i} logo={findLogo(logos, x.bankName, x.bankCode)} colors={colors} onOpen={open} onStar={star} />
      ))}
    </View>
  );
}
