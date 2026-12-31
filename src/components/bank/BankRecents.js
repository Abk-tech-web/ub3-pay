import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Text, TextInput, Pressable, Image, Animated, Easing, Alert } from 'react-native';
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

// one entry per bank account, however many times it was used (keeps the newest)
function uniqueAccounts(list) {
  const seen = new Set();
  return list.filter((x) => {
    const k = accountKey(x);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
const accountKey = (x) => norm(x.bankName || x.bankCode) + ':' + String(x.accountNumber || '').replace(/[^0-9]/g, '');
const SHORT = 3;

// Recent and saved bank withdrawals, each with the bank's own logo.
export default function BankRecents({ navigation }) {
  const { colors } = useTheme();
  const [favs, setFavs] = useState([]);
  const [recents, setRecents] = useState([]);
  const [logos, setLogos] = useState([]);
  const [tab, setTab] = useState('recents');
  const [all, setAll] = useState(false);
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState('');
  const load = useCallback(() => {
    getNgnFavourites().then(setFavs).catch(() => {});
    getNgnRecents().then(setRecents).catch(() => {});
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  useEffect(() => { fetchNigerianBanks().then(setLogos).catch(() => {}); }, []);

  const saved = uniqueAccounts(favs.filter((f) => f.kind === 'bank')).map((f) => ({ ...f, fav: true }));
  const savedByKey = new Map(saved.map((f) => [accountKey(f), f]));
  const recent = uniqueAccounts(recents.filter((r) => r.kind === 'bank')).map((r) => savedByKey.get(accountKey(r)) || r);
  const term = searching ? q.trim().toLowerCase() : '';
  const match = (x) => [x.nickname, x.accountName, x.accountNumber, x.bankName].join(' ').toLowerCase().indexOf(term) >= 0;
  const list = term ? uniqueAccounts(recent.concat(saved)).filter(match) : (tab === 'saved' ? saved : recent);
  const items = term || all ? list : list.slice(0, SHORT);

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
  if (!recent.length && !saved.length) return null;

  const Tab = (id, label) => (
    <Pressable key={id} onPress={() => { setTab(id); setAll(false); setSearching(false); setQ(''); }} hitSlop={8} style={{ marginRight: 24, paddingBottom: 8, borderBottomWidth: 3, borderColor: tab === id && !term ? colors.violet : 'transparent' }}>
      <Text style={{ color: tab === id && !term ? colors.violet : colors.textSecondary, fontSize: 15.5, fontWeight: '800' }}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={{ backgroundColor: colors.bgCard, borderRadius: 24, padding: 18, marginTop: 16, shadowColor: '#2a1260', shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 9 }, elevation: 7 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {Tab('recents', 'Recents')}
        {Tab('saved', 'Saved')}
        <View style={{ flex: 1 }} />
        <Pressable onPress={() => { setSearching(!searching); setQ(''); }} hitSlop={12} accessibilityLabel="Search accounts">
          <Feather name={searching ? 'x' : 'search'} size={20} color={colors.violet} />
        </Pressable>
      </View>
      {searching ? (
        <TextInput value={q} onChangeText={setQ} autoFocus autoCorrect={false} placeholder="Name, account number or bank" placeholderTextColor={colors.textSecondary}
          style={{ marginTop: 10, borderWidth: 1, borderColor: 'rgba(124,58,237,0.3)', borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10, color: colors.textPrimary, fontSize: 14 }} />
      ) : null}
      <View style={{ marginTop: 4 }}>
        {items.map((x, i) => (
          <Row key={accountKey(x) + (x.fav ? ':f' : '')} x={x} index={i} logo={findLogo(logos, x.bankName, x.bankCode)} colors={colors} onOpen={open} onStar={star} />
        ))}
      </View>
      {!items.length ? (
        <Text style={{ color: colors.textSecondary, fontSize: 13, textAlign: 'center', paddingVertical: 14 }}>
          {term ? 'No account found.' : tab === 'saved' ? 'Tap the star on an account to save it here.' : 'No recent withdrawals yet.'}
        </Text>
      ) : null}
      {!term && list.length > SHORT ? (
        <Pressable onPress={() => setAll(!all)} hitSlop={8} style={{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8, paddingHorizontal: 20, paddingVertical: 9, borderRadius: 999, backgroundColor: 'rgba(124,58,237,0.1)' }}>
          <Text style={{ color: colors.violet, fontSize: 13, fontWeight: '800' }}>{all ? 'Show less' : 'View all (' + list.length + ')'}</Text>
          <Feather name={all ? 'chevron-up' : 'chevron-right'} size={15} color={colors.violet} />
        </Pressable>
      ) : null}
    </View>
  );
}
