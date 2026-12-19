import React, { useState } from 'react';
import { View, Text, TextInput, Pressable, ScrollView, Switch, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import Verified from '../../components/dex/Verified';
import { INK, GOLD } from '../../components/dex/kit';
import { PageIn, Drift } from '../../components/dex/live';
import { Glow } from '../../components/PinParts';
import { createCommunity, errorText } from '../../services/communityService';

const serif = { fontWeight: '800', letterSpacing: -0.3 };

export default function CommunityCreateScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [bio, setBio] = useState('');
  const [amounts, setAmounts] = useState(false);
  const [tokens, setTokens] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const verified = !!(user && user.bvnVerified === true);
  const ready = name.trim().length >= 3 && /^[a-z0-9_]{3,20}$/.test(handle);

  const create = async () => {
    setBusy(true); setErr('');
    try {
      await createCommunity({ name, handle, bio, showAmounts: amounts, showTrades: tokens });
      navigation.replace('Community', { handle });
    } catch (e) { setErr(errorText(e)); }
    finally { setBusy(false); }
  };

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={INK} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 12 }]}>
          <Drift style={{ position: 'absolute', top: -100, right: -80 }}><Glow id="comCreate" size={280} color="#A78BFA" opacity={0.4} /></Drift>
          <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.back}><Feather name="arrow-left" size={20} color="#fff" /></Pressable>
          <Text style={[styles.title, serif]}>Start a community</Text>
          <Text style={styles.heroSub}>Members follow your trades and see your daily, weekly, monthly and all-time results.</Text>
        </LinearGradient>

        <PageIn><View style={styles.body}>
          <Text style={styles.label}>Community name</Text>
          <TextInput value={name} onChangeText={setName} maxLength={30} placeholder="Ada Alpha Calls" placeholderTextColor={colors.textSecondary} style={styles.input} />

          <Text style={styles.label}>Handle</Text>
          <View style={styles.handleRow}>
            <Text style={styles.at}>@</Text>
            <TextInput value={handle} onChangeText={(v) => setHandle(v.toLowerCase().replace(/[^a-z0-9_]/g, ''))} maxLength={20} autoCapitalize="none" autoCorrect={false} placeholder="ada_alpha" placeholderTextColor={colors.textSecondary} style={[styles.input, { flex: 1, borderWidth: 0, paddingLeft: 0 }]} />
          </View>
          <Text style={styles.hint}>3 to 20 letters, numbers or underscores. You cannot change it later.</Text>

          <Text style={styles.label}>About</Text>
          <TextInput value={bio} onChangeText={setBio} maxLength={160} multiline placeholder="What do you trade, and how?" placeholderTextColor={colors.textSecondary} style={[styles.input, { height: 84, textAlignVertical: 'top' }]} />

          <View style={styles.privacy}>
            <View style={styles.privacyHead}>
              <Feather name="shield" size={16} color={colors.violet} />
              <Text style={styles.privacyTitle}>Your privacy</Text>
            </View>
            <Text style={styles.hint}>Both are off. Members see only your percentage results until you turn these on. You can change them any time in community settings.</Text>
            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.switchTitle}>Show my traded tokens</Text>
                <Text style={styles.hint}>Members see which tokens you buy and sell, and your best trade.</Text>
              </View>
              <Switch value={tokens} onValueChange={setTokens} trackColor={{ true: colors.violet }} />
            </View>
            <View style={styles.switchRow}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={styles.switchTitle}>Show my net profit</Text>
                <Text style={styles.hint}>Members see your profit in dollars, not only in percent.</Text>
              </View>
              <Switch value={amounts} onValueChange={setAmounts} trackColor={{ true: colors.violet }} />
            </View>
          </View>

          <View style={styles.verify}>
            <Verified verified={verified} />
            <Text style={styles.hint}>{verified ? 'Your full name and photo show on your community.' : 'Verify your BVN to get the Verified badge. Until then your community shows Not verified and only your first name.'}</Text>
          </View>

          <Text style={styles.hint}>Nobody can trade from your wallet. Results come only from trades made in UB3 Dex.</Text>

          {err ? <Text style={styles.err}>{err}</Text> : null}
          <Pressable onPress={create} disabled={!ready || busy} style={[styles.cta, (!ready || busy) && { opacity: 0.45 }]}>
            <Text style={styles.ctaText}>{busy ? 'Creating' : 'Create community'}</Text>
          </Pressable>
        </View></PageIn>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const getStyles = (colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: { overflow: 'hidden', paddingHorizontal: 20, paddingBottom: 26, borderBottomLeftRadius: 34, borderBottomRightRadius: 34 },
  back: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#fff', fontSize: 30, marginTop: 18 },
  heroSub: { color: 'rgba(255,255,255,0.75)', fontSize: 14, lineHeight: 20, marginTop: 8 },
  body: { padding: 20 },
  label: { color: colors.textSecondary, fontSize: 12, fontWeight: '800', marginTop: 18, marginBottom: 6 },
  input: { backgroundColor: colors.bgCard, borderRadius: 16, borderWidth: 1, borderColor: colors.border, color: colors.textPrimary, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15 },
  handleRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bgCard, borderRadius: 16, borderWidth: 1, borderColor: colors.border, paddingLeft: 14 },
  at: { color: colors.violet, fontSize: 16, fontWeight: '900', marginRight: 6 },
  hint: { color: colors.textSecondary, fontSize: 12, lineHeight: 17, marginTop: 6 },
  privacy: { marginTop: 22, padding: 16, borderRadius: 22, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border },
  privacyHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  privacyTitle: { color: colors.textPrimary, fontSize: 16, fontWeight: '800' },
  switchRow: { flexDirection: 'row', alignItems: 'center', marginTop: 18 },
  switchTitle: { color: colors.textPrimary, fontSize: 15, fontWeight: '800' },
  verify: { marginTop: 22, padding: 14, borderRadius: 18, backgroundColor: colors.bgCard, borderWidth: 1, borderColor: colors.border, alignItems: 'flex-start', gap: 8, marginBottom: 14 },
  err: { color: '#F43F5E', marginTop: 14, textAlign: 'center' },
  cta: { shadowColor: colors.violet, shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8, height: 52, borderRadius: 26, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  ctaText: { color: '#fff', fontSize: 16, fontWeight: '800' },
});
