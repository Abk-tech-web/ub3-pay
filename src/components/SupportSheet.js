import React from 'react';
import { View, Text, Pressable, Modal, Linking } from 'react-native';
import { Ionicons, Feather } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const SUPPORT_EMAIL = 'support@ub3.org';
export const WHATSAPP_URL = 'https://wa.me/2347043365400?text=Hello%20UB3%20Pay%2C%20I%20need%20help.';
export const X_URL = 'https://x.com/Unbound_Dao3';
export const TG_URL = 'https://t.me/UnboundDao';
const go = (u) => { Linking.openURL(u).catch(() => {}); };
// Brand logos drawn as vectors (the icon pack has no X or Telegram glyph).
function XLogo({ size, color }) {
  return (<Svg width={size} height={size} viewBox="0 0 24 24"><Path fill={color} d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" /></Svg>);
}
function TgLogo({ size, color }) {
  return (<Svg width={size} height={size} viewBox="0 0 24 24"><Path fill={color} d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" /></Svg>);
}
export const emailSupport = () => go('mailto:' + SUPPORT_EMAIL + '?subject=' + encodeURIComponent('UB3 Pay support'));

export const openWhatsApp = () => go(WHATSAPP_URL);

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
          <XLogo size={19} color={accent} />
        </Pressable>
        <Pressable onPress={() => go(TG_URL)} hitSlop={8} accessibilityLabel="UB3 on Telegram" style={({ pressed }) => [btn, pressed && { opacity: 0.7 }]}>
          <TgLogo size={24} color={accent} />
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
          <Row pal={pal} icon="message-circle" title="WhatsApp" sub="+234 704 336 5400" onPress={() => { openWhatsApp(); if (onClose) onClose(); }} />
          <Row pal={pal} icon="mail" title="Email us" sub={SUPPORT_EMAIL} onPress={() => { emailSupport(); if (onClose) onClose(); }} />
          <Pressable onPress={onClose} style={{ alignItems: 'center', paddingTop: 18 }} hitSlop={8}>
            <Text style={{ color: pal.sub, fontSize: 14, fontWeight: '700' }}>Close</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
