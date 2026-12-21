import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, Pressable,
  ScrollView, Animated, Easing, Image, Dimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import SupportSheet, { SupportButton, SocialRow } from '../../components/SupportSheet';
import { useTheme } from '../../context/ThemeContext';
import PrimaryButton from '../../components/PrimaryButton';
import { useAuth } from '../../context/AuthContext';
import { isValidEmail, isStrongPassword } from '../../utils/validators';
import { apiGet, apiPost } from '../../services/api';

const W = Dimensions.get('window').width;
const HERO_H = 250;

function signInError(err) {
  const code = (err && err.code) || '';
  if (code.includes('user-not-found') || code.includes('invalid-credential') || code.includes('wrong-password')) {
    return 'Incorrect email or password.';
  }
  if (code.includes('too-many-requests')) return 'Too many attempts. Try again in a few minutes.';
  if (code.includes('network-request-failed')) return 'No internet connection.';
  return 'Could not sign in. Check your details and try again.';
}

function signUpError(err) {
  const code = (err && err.code) || '';
  if (code.includes('email-already-in-use')) return 'An account already exists for that email.';
  if (code.includes('invalid-email')) return 'That email address doesn\u2019t look right.';
  if (code.includes('weak-password')) return 'Choose a stronger password.';
  if (code.includes('network-request-failed')) return 'No internet connection.';
  return 'Could not create your account. Try again.';
}

// Slides in from the right, one item after another.
function Item({ index = 0, children, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 380, delay: 80 + index * 70, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [36, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

// Defined OUTSIDE the screen so typing never remounts it. The wrapper never
// restyles on focus; only sibling elements (label, underline) animate.
function Field({ colors, label, icon, value, onChangeText, secure, placeholder, keyboardType, autoCapitalize }) {
  const f = useRef(new Animated.Value(0)).current;
  const [show, setShow] = useState(false);
  const go = (x) => Animated.timing(f, { toValue: x, duration: 200, useNativeDriver: false }).start();
  const labelColor = f.interpolate({ inputRange: [0, 1], outputRange: [colors.textSecondary, colors.violet] });
  return (
    <View style={{ marginBottom: 20 }}>
      <Animated.Text style={{ color: labelColor, fontSize: 13, fontWeight: '600' }}>{label}</Animated.Text>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <TextInput
          style={{ flex: 1, color: colors.textPrimary, fontSize: 16, paddingVertical: 10, paddingHorizontal: 0 }}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={!!secure && !show}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize || 'none'}
          autoCorrect={false}
          onFocus={() => go(1)}
          onBlur={() => go(0)}
        />
        {secure ? (
          <Pressable onPress={() => setShow(!show)} hitSlop={12}>
            <Feather name={show ? 'eye-off' : 'eye'} size={18} color={colors.textSecondary} />
          </Pressable>
        ) : (
          <Feather name={icon} size={18} color={colors.textSecondary} />
        )}
      </View>
      <View style={{ height: 2, backgroundColor: colors.border, overflow: 'hidden' }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.violet, transform: [{ scaleX: f }] }]} />
      </View>
    </View>
  );
}

export default function AuthScreen({ navigation, route }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
  const { signIn, signUp, loading } = useAuth();
  const startMode = route && route.params && route.params.mode === 'signup' ? 'signup' : 'signin';

  const [mode, setMode] = useState(startMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [refCode, setRefCode] = useState('');
  const [refState, setRefState] = useState('');
  const [help, setHelp] = useState(false);
  const refLatest = useRef('');

  const pop = useRef(new Animated.Value(0.6)).current;
  const sweep = useRef(new Animated.Value(startMode === 'signup' ? 1 : 0)).current;
  const out = useRef(new Animated.Value(1)).current;
  const busy = useRef(false);

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start();
  }, []);

  const switchMode = (next) => {
    if (busy.current || next === mode) return;
    busy.current = true;
    setError('');
    Animated.timing(sweep, {
      toValue: next === 'signup' ? 1 : 0, duration: 650, easing: Easing.inOut(Easing.cubic), useNativeDriver: true,
    }).start(() => { busy.current = false; });
    Animated.timing(out, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
      setMode(next);
      setTimeout(() => out.setValue(1), 60);
    });
  };

  const onRefChange = (t) => {
    const v = t.toUpperCase().replace(/\s/g, '');
    refLatest.current = v;
    setRefCode(v);
    setRefState('');
    if (v.length >= 3) {
      setRefState('checking');
      apiGet('/referral/check/' + encodeURIComponent(v))
        .then((r) => { if (refLatest.current === v) setRefState(r && r.valid ? 'ok' : 'bad'); })
        .catch(() => { if (refLatest.current === v) setRefState(''); });
    }
  };

  const onSignIn = async () => {
    setError('');
    if (!isValidEmail(email)) return setError('Enter a valid email address.');
    if (password.length < 1) return setError('Enter your password.');
    try {
      await signIn(email, password);
    } catch (e) {
      setError(signInError(e));
    }
  };

  const onSignUp = async () => {
    setError('');
    if (!isValidEmail(email)) return setError('Enter a valid email address.');
    if (!isStrongPassword(password)) return setError('Password needs 8+ characters with a letter and a number.');
    if (refCode.length > 0 && refState === 'bad') return setError('That referral code is not valid. Fix it or clear the field.');
    try {
      await signUp(email, password);
      if (refCode.length > 0) {
        try { await apiPost('/referral/apply', { code: refCode }); } catch (e) {}
      }
      navigation.navigate('VerifyEmail', { email });
    } catch (e) {
      setError(signUpError(e));
    }
  };

  const rotate = sweep.interpolate({ inputRange: [0, 1], outputRange: ['-7deg', '7deg'] });
  const heroH = HERO_H + insets.top;
  const wrapAnim = { opacity: out, transform: [{ translateX: out.interpolate({ inputRange: [0, 1], outputRange: [-30, 0] }) }] };
  const isIn = mode === 'signin';

  return (
    <View style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ height: heroH, overflow: 'hidden' }}>
            <LinearGradient colors={['#4C1D95', '#7C3AED']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <View style={styles.heroGlow} />
            <View style={styles.heroGlow2} />
            <Animated.View
              style={{
                position: 'absolute', left: -W * 0.35, width: W * 1.7, height: 320,
                top: heroH - 34, backgroundColor: colors.bg, transform: [{ rotate }],
              }}
            />
            <View style={{ position: 'absolute', top: insets.top + 10, right: 16, zIndex: 5 }}>
              <SupportButton onPress={() => setHelp(true)} color="#fff" bg="rgba(255,255,255,0.18)" />
            </View>
            <View style={{ position: 'absolute', left: 0, right: 0, top: insets.top + 26, alignItems: 'center' }}>
              <Animated.View style={[styles.logoPlate, { transform: [{ scale: pop }] }]}>
                <Image source={require('../../../assets/icon.png')} style={styles.logoImg} />
              </Animated.View>
              <Animated.View key={'t' + mode} style={[{ alignItems: 'center' }, wrapAnim]}>
                <Item index={0}><Text style={styles.title}>{isIn ? 'Welcome back' : 'Create your account'}</Text></Item>
                <Item index={1}><Text style={styles.subtitle}>{isIn ? 'Sign in to your wallet.' : 'It only takes a minute.'}</Text></Item>
              </Animated.View>
            </View>
          </View>

          <Animated.View key={'f' + mode} style={[{ paddingHorizontal: 26, paddingTop: 14 }, wrapAnim]}>
            {error ? (
              <Item index={0}>
                <View style={styles.errorBox}>
                  <Feather name="alert-circle" size={16} color={colors.danger} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              </Item>
            ) : null}

            <Item index={0}>
              <Field colors={colors} label="Email" icon="mail" placeholder="you@example.com" keyboardType="email-address" value={email} onChangeText={setEmail} />
            </Item>
            <Item index={1}>
              <Field colors={colors} label="Password" secure placeholder={isIn ? 'Your password' : 'At least 8 characters'} value={password} onChangeText={setPassword} />
            </Item>

            {isIn ? (
              <Item index={2}>
                <Pressable onPress={() => navigation.navigate('ForgotPassword')} style={styles.forgot}>
                  <Text style={styles.link}>Forgot password?</Text>
                </Pressable>
              </Item>
            ) : (
              <Item index={2}>
                <Field colors={colors} label="Referral code (optional)" icon="gift" placeholder="UB3-XXXXX" autoCapitalize="characters" value={refCode} onChangeText={onRefChange} />
                {refState === 'ok' ? <Text style={styles.refOk}>Valid code. Your welcome reward is unlocked.</Text> : null}
                {refState === 'bad' ? <Text style={styles.refBad}>This code does not exist.</Text> : null}
              </Item>
            )}

            <Item index={3} style={{ marginTop: 6 }}>
              <PrimaryButton title={isIn ? 'Sign in' : 'Create account'} onPress={isIn ? onSignIn : onSignUp} loading={loading} />
            </Item>

            <Item index={4} style={{ alignItems: 'center' }}>
              <Pressable onPress={() => switchMode(isIn ? 'signup' : 'signin')} style={styles.footer} hitSlop={8}>
                <Text style={styles.footerText}>
                  {isIn ? 'New here? ' : 'Already have an account? '}
                  <Text style={styles.link}>{isIn ? 'Create an account' : 'Sign in'}</Text>
                </Text>
              </Pressable>
            </Item>
            <Item index={5} style={{ alignItems: 'center', marginTop: 28 }}>
              <SocialRow palette={{ card: colors.bgCard, text: colors.textPrimary, sub: colors.textSecondary, accent: colors.violet, line: colors.border }} />
            </Item>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
      <SupportSheet visible={help} onClose={() => setHelp(false)} mode="guest" palette={{ card: colors.bgCard, text: colors.textPrimary, sub: colors.textSecondary, accent: colors.violet, line: colors.border }} />
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  heroGlow: { position: 'absolute', top: -70, right: -50, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.09)' },
  heroGlow2: { position: 'absolute', bottom: -40, left: -60, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(139,92,246,0.35)' },
  logoPlate: {
    width: 76, height: 76, borderRadius: 24, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginBottom: 14,
    shadowColor: '#1a0b3d', shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 12,
  },
  logoImg: { width: 56, height: 56, borderRadius: 16 },
  title: { color: '#fff', fontSize: 28, fontWeight: '800', textAlign: 'center' },
  subtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 15, marginTop: 4, textAlign: 'center' },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', borderRadius: 14, padding: 12, marginBottom: 16,
    backgroundColor: 'rgba(239,68,68,0.12)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.4)',
  },
  errorText: { color: colors.danger, fontSize: 13, fontWeight: '600', marginLeft: 8, flex: 1 },
  forgot: { alignSelf: 'flex-end', marginTop: -6, marginBottom: 18 },
  refOk: { color: '#16a34a', fontSize: 13, fontWeight: '600', marginTop: -12, marginBottom: 12 },
  refBad: { color: colors.danger, fontSize: 13, fontWeight: '600', marginTop: -12, marginBottom: 12 },
  link: { color: colors.violet, fontWeight: '700' },
  footer: { marginTop: 24 },
  footerText: { color: colors.textSecondary, fontSize: 14 },
});
