import React, { useState } from 'react';
import { View, Text, Pressable, TextInput, Modal, ScrollView, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from '../../context/ThemeContext';
import { GOLD, serif } from './kit';
import { inspect, saveWallet } from '../../services/importedWallet';

const WHY = {
  empty: 'Paste your 12 or 24 word phrase, or your private key.',
  bad_phrase: 'That phrase is not valid. Check each word and the order.',
  bad_key: 'That does not look like a Solana private key. Paste the base58 key or the list of numbers.',
};

export default function ImportWallet({ visible, onClose, onDone }) {
  const { colors } = useTheme();
  const s = styles(colors);
  const [text, setText] = useState('');
  const [found, setFound] = useState(null);
  const [path, setPath] = useState('standard');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const reset = () => { setText(''); setFound(null); setPath('standard'); setErr(''); setBusy(false); };
  const close = () => { reset(); onClose(); };

  const read = async (p) => {
    setErr(''); setBusy(true);
    try { setFound(await inspect(text, p)); } catch (e) { setFound(null); setErr(WHY[e.message] || 'Could not read that. Check it and try again.'); }
    setBusy(false);
  };
  const paste = async () => { try { const t = await Clipboard.getStringAsync(); if (t) { setText(t); setFound(null); setErr(''); } } catch (e) { /* ignore */ } };
  const save = async () => {
    setBusy(true);
    try { await saveWallet(found); reset(); onDone(); } catch (e) { setErr('Could not save it on this phone. Try again.'); setBusy(false); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.shade}>
        <View style={s.sheet}>
          <View style={s.top}>
            <Text style={[s.title, serif]}>Use your own wallet</Text>
            <Pressable onPress={close} hitSlop={12}><Feather name="x" size={20} color={colors.textSecondary} /></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={s.note}>
              <Feather name="lock" size={15} color={GOLD} />
              <Text style={s.noteText}>Your phrase or key stays on this phone, in its secure storage. It is never sent to UB3. Trades are signed here, then sent.</Text>
            </View>
            <Text style={s.small}>Works for Solana only. Base and BNB keep using your UB3 wallet. Profit and loss, and limit orders, are not available for your own wallet.</Text>

            {!found ? (
              <>
                <TextInput
                  value={text}
                  onChangeText={(t) => { setText(t); setErr(''); }}
                  placeholder="12 or 24 words, or private key"
                  placeholderTextColor={colors.textSecondary}
                  multiline
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  autoComplete="off"
                  importantForAutofill="no"
                  style={s.input}
                />
                {err ? <Text style={s.err}>{err}</Text> : null}
                <View style={s.row}>
                  <Pressable onPress={paste} style={s.ghost}><Feather name="clipboard" size={15} color={GOLD} /><Text style={s.ghostText}>Paste</Text></Pressable>
                  <Pressable onPress={() => read(path)} disabled={busy || !text.trim()} style={[s.btn, (busy || !text.trim()) && { opacity: 0.45 }]}>
                    <Text style={s.btnText}>{busy ? 'Reading' : 'Continue'}</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Text style={s.label}>Wallet address</Text>
                <View style={s.addrBox}><Text style={s.addr} selectable>{found.address}</Text></View>
                <Text style={s.small}>Check this is the address you see in your wallet app.</Text>
                {found.kind === 'phrase' ? (
                  <Pressable onPress={() => { const n = path === 'standard' ? 'short' : 'standard'; setPath(n); read(n); }} style={{ marginTop: 10 }}>
                    <Text style={s.link}>{path === 'standard' ? 'Not your address? Try the older format' : 'Back to the usual format'}</Text>
                  </Pressable>
                ) : null}
                <View style={s.warn}>
                  <Text style={s.warnText}>Anyone with your phrase or key controls this wallet. Never share it. If you remove it here, make sure you still have it saved somewhere safe.</Text>
                </View>
                {err ? <Text style={s.err}>{err}</Text> : null}
                <View style={s.row}>
                  <Pressable onPress={() => { setFound(null); }} style={s.ghost}><Text style={s.ghostText}>Back</Text></Pressable>
                  <Pressable onPress={save} disabled={busy} style={[s.btn, busy && { opacity: 0.5 }]}><Text style={s.btnText}>Use this wallet</Text></Pressable>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = (c) => StyleSheet.create({
  shade: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: c.bgCard || '#14110d', borderTopLeftRadius: 6, borderTopRightRadius: 6, borderTopWidth: 1, borderColor: GOLD, padding: 20, paddingBottom: 28, maxHeight: '90%' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  title: { color: c.textPrimary, fontSize: 21, fontWeight: '800' },
  note: { flexDirection: 'row', gap: 10, padding: 12, borderWidth: 1, borderColor: 'rgba(232,217,176,0.4)', borderRadius: 3 },
  noteText: { flex: 1, color: c.textPrimary, fontSize: 13, lineHeight: 19 },
  small: { color: c.textPrimarySecondary, fontSize: 12, lineHeight: 18, marginTop: 10 },
  input: { marginTop: 14, minHeight: 110, textAlignVertical: 'top', color: c.textPrimary, fontSize: 15, padding: 14, borderWidth: 1, borderColor: c.border, borderRadius: 3 },
  err: { color: '#FB7185', fontSize: 13, marginTop: 10, lineHeight: 18 },
  row: { flexDirection: 'row', gap: 10, marginTop: 16 },
  ghost: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 18, height: 50, borderWidth: 1, borderColor: 'rgba(232,217,176,0.5)', borderRadius: 3 },
  ghostText: { color: GOLD, fontWeight: '800', fontSize: 14 },
  btn: { flex: 1, height: 50, alignItems: 'center', justifyContent: 'center', backgroundColor: GOLD, borderRadius: 3 },
  btnText: { color: '#14110d', fontWeight: '900', fontSize: 15 },
  label: { color: GOLD, fontSize: 13, marginTop: 16 },
  addrBox: { marginTop: 8, padding: 14, borderWidth: 1, borderColor: GOLD, borderRadius: 3 },
  addr: { color: c.textPrimary, fontSize: 14, fontWeight: '700' },
  link: { color: GOLD, fontSize: 13, fontWeight: '700' },
  warn: { marginTop: 14, padding: 12, borderRadius: 3, backgroundColor: 'rgba(251,113,133,0.1)' },
  warnText: { color: c.textPrimary, fontSize: 12, lineHeight: 18 },
});
