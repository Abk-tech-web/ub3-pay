import React from 'react';
import { View, Text, Pressable, Modal, Linking } from 'react-native';
import { Ionicons, MaterialCommunityIcons, Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const SUPPORT_EMAIL = 'support@ub3.org';
export const X_URL = 'https://x.com/Unbound_Dao3';
export const TG_URL = 'https://t.me/UnboundDao';
const go = (u) => { Linking.openURL(u).catch(() => {}); };
export const emailSupport = () => go('mailto:' + SUPPORT_EMAIL + '?subject=' + encodeURIComponent('UB3 Pay support'));

// Round headset icon used on the sign in, create account and PIN pages.
export function SupportButton({ onPress, color, bg }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={10}
      accessibilityLabel="Customer support"
      style={({ pressed }) => ({ width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: bg || 'rgba(124,58,237,0.14)', opacity: pressed ? 0.8 : 1 })}
    >
      <Ionicons name="headset-outline" size={23} color={color || '#7C3AED'} />
    </Pressable>
  );
}

// X and Telegram buttons.
export function SocialRow({ palette, label }) {
  const pal = palette || {};
  const accent = pal.accent || '#7C3AED';
  const btn = { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: pal.line || 'rgba(124,58,237,0.3)', marginHorizontal: 8 };
  return (
    <View style={{ alignItems: 'center' }}>
      <Text style={{ color: pal.sub || '#8791b8', fontSize: 12.5, fontWeight: '600', letterSpacing: 0.4, marginBottom: 10 }}>{label || 'Follow us'}</Text>
      <View style={{ flexDirection: 'row' }}>
        <Pressable onPress={() => go(X_URL)} hitSlop={8} accessibilityLabel="UB3 on X" style={({ pressed }) => [btn, pressed && { opacity: 0.7 }]}>
          <MaterialCommunityIcons name="twitter" size={21} color={accent} />
        </Pressable>
        <Pressable onPress={() => go(TG_URL)} hitSlop={8} accessibilityLabel="UB3 on Telegram" style={({ pressed }) => [btn, pressed && { opacity: 0.7 }]}>
          <MaterialCommunityIcons name="telegram" size={22} color={accent} />
        </Pressable>
      </View>
    </View>
  );
}

function Row({ pal, icon, title, sub, onPress }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 18, borderWidth: 1, borderColor: pal.line, marginTop: 12, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(124,58,237,0.14)', marginRight: 12 }}>
        <Feather name={icon} size={19} color={pal.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: pal.text, fontSize: 15, fontWeight: '800' }}>{title}</Text>
        <Text style={{ color: pal.sub, fontSize: 12.5, marginTop: 2 }}>{sub}</Text>
      </View>
      <Feather name="chevron-right" size={18} color={pal.sub} />
    </Pressable>
  );
}

// mode: 'guest' (signed out) or 'locked' (signed in, PIN screen)
export default function SupportSheet({ visible, onClose, mode, palette, onLiveChat, onAuth }) {
  const insets = useSafeAreaInsets();
  const p = palette || {};
  const pal = { card: p.card || '#ffffff', text: p.text || '#111827', sub: p.sub || '#6b7280', accent: p.accent || '#7C3AED', line: p.line || 'rgba(124,58,237,0.25)' };
  const locked = mode === 'locked';
  return (
    <Modal visible={!!visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(20,10,45,0.62)', justifyContent: 'flex-end' }} onPress={onClose}>
        <Pressable onPress={() => {}} style={{ backgroundColor: pal.card, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 22, paddingTop: 24, paddingBottom: 26 + insets.bottom }}>
          <Text style={{ color: pal.text, fontSize: 21, fontWeight: '800' }}>How can we help?</Text>
          <Text style={{ color: pal.sub, fontSize: 13.5, marginTop: 5, lineHeight: 20 }}>Our team is here from 9am to 11pm.</Text>
          {locked ? (
            <Row pal={pal} icon="message-circle" title="Live chat" sub="Enter your PIN and the chat opens" onPress={() => { if (onLiveChat) onLiveChat(); if (onClose) onClose(); }} />
          ) : (
            <Row pal={pal} icon="log-in" title="Sign in or create an account" sub="Get live chat with our support team" onPress={() => { if (onAuth) onAuth(); if (onClose) onClose(); }} />
          )}
          <Row pal={pal} icon="mail" title="Email us" sub={SUPPORT_EMAIL} onPress={() => { emailSupport(); if (onClose) onClose(); }} />
          <Pressable onPress={onClose} style={{ alignItems: 'center', paddingTop: 18 }} hitSlop={8}>
            <Text style={{ color: pal.sub, fontSize: 14, fontWeight: '700' }}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
