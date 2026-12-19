import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, Animated, Easing } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import NetworkIcon from '../NetworkIcon';
import { loadList, saveList } from '../../services/localRecents';

const KEY = 'ub3_airtime_recents';
const LABELS = { mtn: 'MTN', airtel: 'Airtel', glo: 'Glo', '9mobile': '9mobile', etisalat: '9mobile' };
const last10 = (s) => String(s || '').replace(/\D/g, '').slice(-10);

export function useRecentNumbers() {
  const [items, setItems] = useState([]);
  const ref = useRef([]);
  useEffect(() => {
    let alive = true;
    loadList(KEY).then((l) => { if (alive) { ref.current = l; setItems(l); } });
    return () => { alive = false; };
  }, []);
  const commit = (next) => { ref.current = next; setItems(next); saveList(KEY, next); };
  return {
    items,
    add: (phone, network) => {
      const k = last10(phone);
      if (k.length < 10) return;
      const old = ref.current.find((x) => last10(x.phone) === k);
      commit([{ phone: String(phone).trim(), network, me: old ? !!old.me : false, at: Date.now() }].concat(ref.current.filter((x) => last10(x.phone) !== k)).slice(0, 10));
    },
    remove: (phone) => commit(ref.current.filter((x) => last10(x.phone) !== last10(phone))),
    clear: () => commit([]),
    toggleMe: (phone) => commit(ref.current.map((x) => (last10(x.phone) === last10(phone) ? { ...x, me: !x.me } : { ...x, me: false }))),
  };
}

function Row({ item, index, net, colors, onPick, onRemove, onMe }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(v, { toValue: 1, duration: 260, delay: index * 40, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, []);
  return (
    <Animated.View style={{ opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-14, 0] }) }] }}>
      <Pressable onPress={() => onPick(item)} onLongPress={() => onMe(item)} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: 11, paddingHorizontal: 14 }, pressed && { backgroundColor: 'rgba(124,58,237,0.1)' }]}>
        <NetworkIcon network={net} size={34} />
        <View style={{ flex: 1, marginLeft: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: colors.textPrimary, fontSize: 16, fontWeight: '800' }}>{item.phone}</Text>
            {item.me ? (
              <View style={{ backgroundColor: 'rgba(124,58,237,0.18)', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 }}>
                <Text style={{ color: '#7C3AED', fontSize: 10.5, fontWeight: '900' }}>me</Text>
              </View>
            ) : null}
          </View>
          <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>{(net && (net.name || net.label)) || LABELS[item.network] || String(item.network || '').toUpperCase()}</Text>
        </View>
        <Pressable onPress={() => onRemove(item)} hitSlop={10} style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(148,163,184,0.14)' }}>
          <Feather name="x" size={15} color={colors.textSecondary} />
        </Pressable>
      </Pressable>
    </Animated.View>
  );
}

// Dropdown of numbers that were bought for before, like a bank app's recents.
export default function RecentNumbers({ open, items, query, networks, onPick, onRemove, onClear, onMe }) {
  const { colors } = useTheme();
  const q = String(query || '').replace(/\D/g, '');
  const shown = items.filter((x) => !q || (String(x.phone).replace(/\D/g, '').indexOf(q) !== -1 && last10(x.phone) !== last10(q)));
  const v = useRef(new Animated.Value(0)).current;
  const visible = open && shown.length > 0;
  useEffect(() => {
    if (visible) { v.setValue(0); Animated.timing(v, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }
  }, [visible]);
  if (!visible) return null;
  return (
    <Animated.View style={{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }, { scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }], marginTop: -8, marginBottom: 16, borderRadius: 20, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: 'rgba(124,58,237,0.2)', overflow: 'hidden', shadowColor: '#2a1260', shadowOpacity: 0.2, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 4 }}>
        <Feather name="clock" size={13} color="#7C3AED" />
        <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '800', letterSpacing: 0.4 }}>RECENT NUMBERS</Text>
      </View>
      {shown.map((it, i) => (
        <Row key={it.phone} item={it} index={i} net={(networks || []).find((n) => n.id === it.network)} colors={colors} onPick={onPick} onRemove={onRemove} onMe={onMe} />
      ))}
      <Pressable onPress={onClear} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 13, borderTopWidth: 1, borderTopColor: 'rgba(148,163,184,0.18)' }, pressed && { opacity: 0.6 }]}>
        <Feather name="trash-2" size={14} color={colors.danger || '#F43F5E'} />
        <Text style={{ color: colors.danger || '#F43F5E', fontSize: 14, fontWeight: '800' }}>Delete All</Text>
      </Pressable>
      <Text style={{ color: colors.textSecondary, fontSize: 11, textAlign: 'center', paddingBottom: 10 }}>Hold a number to tag it as yours</Text>
    </Animated.View>
  );
}
