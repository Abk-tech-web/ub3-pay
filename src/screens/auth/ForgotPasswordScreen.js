import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, Animated, Image, Pressable,
  KeyboardAvoidingView, ScrollView, Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import PrimaryButton from '../../components/PrimaryButton';
import { apiPost } from '../../services/api';
import { isValidEmail } from '../../utils/validators';

const RESEND_SECONDS = 45;

export default function ForgotPasswordScreen({ navigation }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = getStyles(colors);
  const [stage, setStage] = useState('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [wait, setWait] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const logoScale = useRef(new Animated.Value(0.6)).current;
  const cardFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(logoScale, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }).start();
    Animated.timing(cardFade, { toValue: 1, duration: 450, delay: 150, useNativeDriver: true }).start();
  }, []);

  useEffect(() => {
    if (wait <= 0) return undefined;
    const id = setTimeout(() => setWait((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  const cleanEmail = () => email.trim().toLowerCase();

  const sendCode = async () => {
    setError('');
    if (!isValidEmail(cleanEmail())) return setError('Enter a valid email address.');
    setLoading(true);
    try {
      await apiPost('/auth-reset/request', { email: cleanEmail() });
      setStage('code');
      setCode('');
      setWait(RESEND_SECONDS);
    } catch (e) {
      setError(e.code === 'too_many_requests' ? 'Too many requests. Please wait a while and try again.' : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const resend = async () => {
    if (wait > 0 || loading) return;
    setError('');
    setLoading(true);
    try {
      await apiPost('/auth-reset/request', { email: cleanEmail() });
      setWait(RESEND_SECONDS);
    } catch (e) {
      setError(e.code === 'too_many_requests' ? 'Too many requests. Please wait a while and try again.' : 'Could not send the code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const reset = async () => {
    setError('');
    if (!/^\d{6}$/.test(code)) return setError('Enter the 6-digit code from your email.');
    if (pw.length < 8) return setError('Your new password must be at least 8 characters.');
    if (pw !== pw2) return setError('The two passwords do not match.');
    setLoading(true);
    try {
      await apiPost('/auth-reset/confirm', { email: cleanEmail(), code, newPassword: pw });
      setStage('done');
    } catch (e) {
      if (e.code === 'wrong_code') setError('That code is wrong. ' + (e.left != null ? 'Tries left: ' + e.left + '.' : ''));
      else if (e.code === 'code_invalid') setError('That code is wrong or has expired. Tap Resend code to get a new one.');
      else if (e.code === 'too_many_tries') setError('Too many wrong codes. Go back and request a new code.');
      else if (e.code === 'weak_password') setError('Your new password must be at least 8 characters.');
      else if (e.code === 'too_many_requests') setError('Too many attempts. Please wait a while and try again.');
      else setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const heroTitle = stage === 'done' ? 'Password changed' : stage === 'code' ? 'Check your email' : 'Reset password';
  const heroSub = stage === 'done' ? 'You can sign in now' : stage === 'code' ? 'We sent you a 6-digit code' : 'We will email you a 6-digit code';

  const errorBox = error ? (
    <View style={styles.errorBox}>
      <Ionicons name="alert-circle" size={18} color={colors.danger} />
      <Text style={styles.errorText}>{error}</Text>
    </View>
  ) : null;

  const pwField = (value, setValue, placeholder) => (
    <View style={styles.pwRow}>
      <TextInput
        style={styles.pwInput}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry={!show}
        value={value}
        onChangeText={setValue}
      />
      <Pressable onPress={() => setShow((v) => !v)} hitSlop={10} style={styles.eye}>
        <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textSecondary} />
      </Pressable>
    </View>
  );

  return (
    <View style={styles.root}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.hero, { paddingTop: insets.top + 30 }]}>
            <View style={styles.glowA} />
            <View style={styles.glowB} />
            <Pressable
              onPress={() => (stage === 'code' ? (setStage('email'), setError('')) : navigation.goBack())}
              style={[styles.backBtn, { top: insets.top + 10 }]}
              hitSlop={10}
            >
              <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
            </Pressable>
            <Animated.View style={[styles.logoPlate, { transform: [{ scale: logoScale }] }]}>
              <Image source={require('../../../assets/icon.png')} style={styles.logo} resizeMode="contain" />
            </Animated.View>
            <Text style={styles.heroTitle}>{heroTitle}</Text>
            <Text style={styles.heroSub}>{heroSub}</Text>
          </View>

          <Animated.View style={[styles.card, { opacity: cardFade }]}>
            {stage === 'done' ? (
              <View style={{ alignItems: 'center' }}>
                <View style={styles.tickCircle}>
                  <Ionicons name="checkmark" size={34} color="#FFFFFF" />
                </View>
                <Text style={styles.sentText}>
                  Your password has been changed. Sign in with your new password.
                </Text>
                <View style={{ alignSelf: 'stretch', marginTop: 22 }}>
                  <PrimaryButton title="Back to sign in" onPress={() => navigation.goBack()} />
                </View>
              </View>
            ) : stage === 'code' ? (
              <>
                <Text style={styles.sentText}>Enter the code we sent to {cleanEmail()}, then choose a new password.</Text>
                <Text style={[styles.label, { marginTop: 18 }]}>6-digit code</Text>
                {errorBox}
                <TextInput
                  style={[styles.input, styles.codeInput]}
                  placeholder="000000"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={code}
                  onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
                />
                <Text style={styles.label}>New password</Text>
                {pwField(pw, setPw, 'At least 8 characters')}
                <Text style={styles.label}>Confirm new password</Text>
                {pwField(pw2, setPw2, 'Type it again')}
                <PrimaryButton title="Reset password" onPress={reset} loading={loading} />
                <Pressable onPress={resend} style={styles.backLink} hitSlop={8} disabled={wait > 0 || loading}>
                  <Text style={[styles.backLinkText, wait > 0 && { opacity: 0.5 }]}>{wait > 0 ? 'Resend code in ' + wait + 's' : 'Resend code'}</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.label}>Email address</Text>
                {errorBox}
                <TextInput
                  style={styles.input}
                  placeholder="you@example.com"
                  placeholderTextColor={colors.textSecondary}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  value={email}
                  onChangeText={setEmail}
                />
                <PrimaryButton title="Send code" onPress={sendCode} loading={loading} />
                <Pressable onPress={() => navigation.goBack()} style={styles.backLink} hitSlop={8}>
                  <Text style={styles.backLinkText}>Back to sign in</Text>
                </Pressable>
              </>
            )}
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: {
    backgroundColor: '#4C1D95',
    paddingBottom: 66,
    borderBottomLeftRadius: 38,
    borderBottomRightRadius: 38,
    overflow: 'hidden',
    alignItems: 'center',
  },
  glowA: {
    position: 'absolute', top: -60, right: -50, width: 200, height: 200,
    borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.09)',
  },
  glowB: {
    position: 'absolute', bottom: -70, left: -50, width: 220, height: 220,
    borderRadius: 110, backgroundColor: 'rgba(139,92,246,0.35)',
  },
  backBtn: {
    position: 'absolute', left: 16, width: 38, height: 38, borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center',
  },
  logoPlate: {
    width: 76, height: 76, borderRadius: 22, backgroundColor: '#FFFFFF',
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
    shadowColor: '#2a1260', shadowOpacity: 0.3, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 8,
  },
  logo: { width: 50, height: 50 },
  heroTitle: { color: '#FFFFFF', fontSize: 26, fontWeight: '800' },
  heroSub: { color: 'rgba(255,255,255,0.78)', fontSize: 14, marginTop: 6 },
  card: {
    marginTop: -40, marginHorizontal: 20, backgroundColor: colors.bgCard,
    borderRadius: 28, padding: 22,
    shadowColor: '#2a1260', shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 9 }, elevation: 12,
  },
  label: { color: colors.textSecondary, fontSize: 13, fontWeight: '600', marginBottom: 10 },
  input: {
    backgroundColor: colors.bgCard, color: colors.textPrimary, borderRadius: 16,
    paddingHorizontal: 16, height: 52, marginBottom: 18,
    borderWidth: 1, borderColor: colors.border,
  },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: 'rgba(239,68,68,0.12)', borderRadius: 14,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12,
  },
  errorText: { color: colors.danger, fontSize: 13, flex: 1 },
  backLink: { alignSelf: 'center', marginTop: 18 },
  backLinkText: { color: colors.violet, fontSize: 14, fontWeight: '700' },
  tickCircle: {
    width: 72, height: 72, borderRadius: 36, backgroundColor: '#22C55E',
    alignItems: 'center', justifyContent: 'center', marginBottom: 16,
    shadowColor: '#22C55E', shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  sentText: { color: colors.textPrimary, fontSize: 14, textAlign: 'center', lineHeight: 21 },
  codeInput: { textAlign: 'center', fontSize: 24, letterSpacing: 8, fontWeight: '700' },
  pwRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bgCard, borderRadius: 16,
    borderWidth: 1, borderColor: colors.border, height: 52, marginBottom: 18, paddingLeft: 16, paddingRight: 8,
  },
  pwInput: { flex: 1, color: colors.textPrimary, height: 52 },
  eye: { padding: 8 },
});
