import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, FlatList, Pressable, Modal, Image,
  KeyboardAvoidingView, Platform, Animated, ScrollView, Linking,
} from 'react-native';
import ActivityIndicator from '../../components/UB3Loader';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { apiGet, apiPost } from '../../services/api';
import ProcessingOverlay from '../../components/ProcessingOverlay';

const SHADOW = '#2a1260';
const SERIF = Platform.select({ ios: 'Georgia', android: 'serif', default: 'serif' });
const STEPS = ['Identity', 'Bank', 'Address'];
const HEADINGS = [
  { t: 'Who are you?', s: 'Enter your names exactly as they appear on your BVN.' },
  { t: 'Prove it is yours', s: 'Add a bank account in your own name. We match it with your BVN.' },
  { t: 'Where do you live?', s: 'Your home address, needed to open your account number.' },
];
const STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno', 'Cross River', 'Delta',
  'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi',
  'Kogi', 'Kwara', 'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto',
  'Taraba', 'Yobe', 'Zamfara',
];

function Field({ label, styles, colors, right, ...props }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ marginBottom: 18 }}>
      <Text style={styles.label}>{label}</Text>
      <View>
        <TextInput
          {...props}
          placeholderTextColor={colors.textSecondary}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          style={[styles.input, focus && styles.inputFocus, right ? { paddingRight: 64 } : null]}
        />
        {right ? <Text style={styles.counter}>{right}</Text> : null}
      </View>
    </View>
  );
}

function BankRow({ item, index, on, styles, colors, onPress }) {
  const a = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(a, { toValue: 1, duration: 260, delay: Math.min(index, 8) * 35, useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
      <Pressable style={({ pressed }) => [styles.bankRow, on && styles.bankRowOn, pressed && { opacity: 0.85 }]} onPress={onPress}>
        {item.logo ? (
          <Image source={{ uri: item.logo }} style={styles.bankLogo} />
        ) : (
          <View style={styles.bankLogoFallback}>
            <Ionicons name="business-outline" size={18} color={colors.textSecondary} />
          </View>
        )}
        <Text style={styles.bankRowText} numberOfLines={1}>{item.name}</Text>
        {on ? (
          <Ionicons name="checkmark-circle" size={22} color={colors.violet} />
        ) : (
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        )}
      </Pressable>
    </Animated.View>
  );
}

export default function VerifyBvnScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = getStyles(colors);
  const insets = useSafeAreaInsets();
  const { user, refreshBvnStatus } = useAuth();

  const [step, setStep] = useState(0);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [bvn, setBvn] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');

  const [banks, setBanks] = useState([]);
  const [loadingBanks, setLoadingBanks] = useState(true);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [statePicker, setStatePicker] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedBank, setSelectedBank] = useState(null);
  const [accountNumber, setAccountNumber] = useState('');

  const [resolvedName, setResolvedName] = useState(null);
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [phase, setPhase] = useState(null);
  const [selfie, setSelfie] = useState(null);
  const [checking, setChecking] = useState(false);
  const [selfieNote, setSelfieNote] = useState('');
  const [waiting, setWaiting] = useState(false);
  const verified = !!(user && user.bvnVerified && user.accountNumber);

  useEffect(() => {
    if (verified) return;
    apiGet('/kyc/daya/status').then((out) => {
      if (out.status === 'waiting') setWaiting(true);
      else if (out.status === 'created' || out.status === 'exists') refreshBvnStatus();
    }).catch(() => {});
  }, []);

  const pop = useRef(new Animated.Value(0.6)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const swap = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start();
  }, []);

  useEffect(() => {
    Animated.timing(progress, { toValue: step, duration: 380, useNativeDriver: false }).start();
    swap.setValue(0);
    Animated.timing(swap, { toValue: 1, duration: 320, useNativeDriver: true }).start();
  }, [step]);

  useEffect(() => {
    apiGet('/pbank/list').catch(() => ({ banks: [] })).then((d) => {
      const list = (d && d.banks) || [];
      setBanks(list);
      setLoadingBanks(false);
    });
  }, []);

  const filteredBanks = useMemo(() => {
    if (!search.trim()) return banks;
    const q = search.toLowerCase();
    return banks.filter((b) => b.name.toLowerCase().includes(q));
  }, [search, banks]);

  const filteredStates = useMemo(() => {
    if (!search.trim()) return STATES;
    const q = search.toLowerCase();
    return STATES.filter((x) => x.toLowerCase().includes(q));
  }, [search]);

  const popular = useMemo(() => {
    const keys = [['access', 'Access'], ['guaranty', 'GTBank'], ['zenith', 'Zenith'], ['first bank', 'First Bank'], ['united bank', 'UBA'], ['opay', 'OPay'], ['kuda', 'Kuda'], ['palmpay', 'PalmPay'], ['moniepoint', 'Moniepoint']];
    const out = [];
    keys.forEach(([k, label]) => {
      const b = banks.find((x) => x.name.toLowerCase().includes(k));
      if (b && !out.some((o) => o.bank.code === b.code && o.bank.name === b.name)) out.push({ label, bank: b });
    });
    return out;
  }, [banks]);

  const closePicker = () => { setPickerVisible(false); setStatePicker(false); setSearch(''); };
  const pickBank = (item) => { setSelectedBank(item); setPickerVisible(false); setSearch(''); };
  const pickState = (name) => { setStateName(name); setStatePicker(false); setSearch(''); };

  useEffect(() => {
    if (accountNumber.length === 10 && selectedBank) {
      let cancelled = false;
      setResolving(true);
      setResolveError('');
      setResolvedName(null);
      apiGet('/pbank/resolve?account_number=' + accountNumber + '&bank_code=' + selectedBank.code)
        .then((data) => { if (!cancelled) setResolvedName(data.account_name); })
        .catch((err) => { if (!cancelled) setResolveError(err.message || 'Could not verify account'); })
        .finally(() => { if (!cancelled) setResolving(false); });
      return () => { cancelled = true; };
    }
    setResolvedName(null);
    setResolveError('');
  }, [accountNumber, selectedBank]);

  const stepOk = [
    firstName.trim().length >= 2 && lastName.trim().length >= 2 && bvn.length === 11,
    !!selectedBank && accountNumber.length === 10 && !!resolvedName && !resolving,
    street.trim().length >= 5 && city.trim().length >= 2 && stateName.trim().length >= 2,
  ];
  const canNext = stepOk[step] && !submitting;

  const onBack = () => {
    if (submitting) return;
    if (step > 0) { setSubmitError(''); setStep(step - 1); } else navigation.goBack();
  };

  const onSubmit = async () => {
    setSubmitError('');
    setSubmitting(true);
    setPhase('processing');
    try {
      const out = await apiPost('/kyc/bvn', {
        uid: user.uid,
        email: user.email,
        bvn,
        bank_code: selectedBank.code,
        account_number: accountNumber,
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        address: { street: street.trim(), city: city.trim(), state: stateName.trim() },
      });
      const state = out && out.status;
      if (state === 'capture' || state === 'waiting' || state === 'pending') {
        setPhase(null);
        setSelfie({ url: out.captureUrl || null, pending: state === 'pending' });
        setSelfieNote(state === 'pending' ? 'Your account number is being prepared.' : out.captureUrl ? '' : 'Daya has not opened the camera check yet. Wait a few minutes, then tap "Get a new liveness link".');
        return;
      }
      await finish();
    } catch (err) {
      setPhase(null);
      setSubmitError(err.message || 'Verification failed. Please check your details and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const finish = async () => {
    await refreshBvnStatus();
    setSelfie(null);
    setPhase('success');
    setTimeout(() => {
      setPhase(null);
      navigation.goBack();
    }, 1500);
  };

  const checkSelfie = async () => {
    if (checking) return;
    setChecking(true);
    setSelfieNote('');
    try {
      const out = await apiGet('/kyc/daya/status');
      if (out.status === 'created' || out.status === 'exists') await finish();
      else if (out.status === 'pending') setSelfieNote('Verified. Your account number is being prepared, check again shortly.');
      else setSelfieNote((out.reasons || []).length ? 'Not approved yet. Go back and try again, or contact support.' : 'Still checking. Finish the selfie, wait a moment, then tap again.');
    } catch (err) {
      setSelfieNote(err.message || 'Could not check. Please try again.');
    } finally {
      setChecking(false);
    }
  };

  // ask for a fresh check; if the details are no longer on screen, go back to the form
  const newLink = () => {
    if (submitting) return;
    setSelfieNote('');
    if (stepOk.every(Boolean)) { onSubmit(); return; }
    setSelfie(null);
    setStep(0);
  };

  const onNext = () => {
    if (!canNext) return;
    if (step < 2) setStep(step + 1); else onSubmit();
  };

  const head = verified ? { t: 'Verified', s: 'Your BVN is confirmed.' } : selfie ? { t: 'Prove it is you', s: 'Finish the liveness check to get your account number.' } : HEADINGS[step];

  return (
    <View style={styles.root}>
      <KeyboardAwareScrollView
        contentContainerStyle={{ paddingBottom: 40 }}
        enableOnAndroid={true}
        extraScrollHeight={20}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <LinearGradient colors={['#220B52', '#4C1D95']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.hero, { paddingTop: insets.top + 10 }]}>
          <View style={styles.glowA} />
          <View style={styles.glowB} />

          <View style={styles.heroTop}>
            <Pressable onPress={onBack} hitSlop={10} style={styles.backBtn}>
              <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
            </Pressable>
            <Text style={styles.heroTitle}>Verify BVN</Text>
            <Animated.View style={[styles.shield, { transform: [{ scale: pop }] }]}>
              <Ionicons name="shield-checkmark" size={18} color="#FFFFFF" />
            </Animated.View>
          </View>

          <View style={[styles.stepper, (verified || selfie) && { display: 'none' }]}>
            {STEPS.map((label, i) => {
              const done = i < step;
              const active = i === step;
              return (
                <React.Fragment key={label}>
                  <View style={styles.nodeCol}>
                    <View style={[styles.node, done && styles.nodeDone, active && styles.nodeActive]}>
                      {done ? (
                        <Ionicons name="checkmark" size={16} color="#2A0F5C" />
                      ) : (
                        <Text style={[styles.nodeNum, active && { color: '#2A0F5C' }]}>{i + 1}</Text>
                      )}
                    </View>
                    <Text style={[styles.nodeLabel, (active || done) && { color: '#FFFFFF' }]}>{label}</Text>
                  </View>
                  {i < STEPS.length - 1 ? (
                    <View style={styles.track}>
                      <Animated.View
                        style={[styles.trackFill, {
                          width: progress.interpolate({ inputRange: [i, i + 1], outputRange: ['0%', '100%'], extrapolate: 'clamp' }),
                        }]}
                      />
                    </View>
                  ) : null}
                </React.Fragment>
              );
            })}
          </View>

          <Animated.View style={{ opacity: swap, alignItems: 'center' }}>
            <Text style={styles.heading}>{head.t}</Text>
            <Text style={styles.heroSub}>{head.s}</Text>
          </Animated.View>
        </LinearGradient>

        <Animated.View
          style={[styles.card, {
            opacity: swap,
            transform: [{ translateX: swap.interpolate({ inputRange: [0, 1], outputRange: [26, 0] }) }],
          }]}
        >
          {verified ? (
            <View style={{ alignItems: 'center' }}>
              <Ionicons name="checkmark-circle" size={72} color="#22C55E" />
              <Text style={styles.liveTitle}>You are already verified</Text>
              <Text style={[styles.liveText, { textAlign: 'center', marginTop: 8 }]}>Your account number is</Text>
              <Text style={styles.verifiedNumber}>{user.accountNumber}</Text>
              {user.accountName ? <Text style={styles.liveText}>{user.accountName}</Text> : null}
              <Text style={styles.liveText}>{user.accountBank}</Text>
              <Pressable style={[styles.bigBtn, { alignSelf: 'stretch' }]} onPress={() => navigation.goBack()}>
                <Text style={styles.bigBtnText}>Done</Text>
              </Pressable>
            </View>
          ) : null}
          {!verified && !selfie && waiting ? (
            <View style={{ marginBottom: 20 }}>
              <Text style={styles.liveText}>Already did the liveness check?</Text>
              <Pressable style={styles.checkBtn} onPress={checkSelfie} disabled={checking}>
                <Text style={styles.checkBtnText}>{checking ? 'Checking...' : 'Check my liveness'}</Text>
              </Pressable>
              {selfieNote ? <Text style={[styles.liveText, { marginTop: 10 }]}>{selfieNote}</Text> : null}
            </View>
          ) : null}

          {selfie ? (
            <View>
              <View style={{ alignItems: 'center' }}>
                <View style={styles.liveCircle}>
                  <Ionicons name="scan-outline" size={40} color="#FFFFFF" />
                </View>
                <Text style={styles.liveTitle}>One last step: liveness check</Text>
              </View>
              {['Tap "Start liveness check". It opens Daya, our secure verification partner.', 'Take the face check on that page.', 'Come back to UB3 Pay and tap "Check my liveness".'].map((t, i) => (
                <View key={t} style={styles.liveRow}>
                  <View style={styles.liveNum}><Text style={styles.liveNumText}>{i + 1}</Text></View>
                  <Text style={styles.liveText}>{t}</Text>
                </View>
              ))}
              {selfie.url ? (
                <Pressable style={styles.bigBtn} onPress={() => Linking.openURL(selfie.url).catch(() => setSelfieNote('Could not open the page. Please try again.'))}>
                  <Text style={styles.bigBtnText}>Start liveness check</Text>
                  <Ionicons name="open-outline" size={18} color="#fff" style={{ marginLeft: 8 }} />
                </Pressable>
              ) : null}
              {!selfie.url && !selfie.pending ? (
                <Pressable style={styles.bigBtn} onPress={newLink} disabled={submitting}>
                  <Text style={styles.bigBtnText}>{submitting ? 'Please wait...' : 'Get a new liveness link'}</Text>
                </Pressable>
              ) : null}
              <Pressable style={styles.checkBtn} onPress={checkSelfie} disabled={checking}>
                <Text style={styles.checkBtnText}>{checking ? 'Checking...' : 'Check my liveness'}</Text>
              </Pressable>
              {submitError ? <Text style={[styles.liveText, { marginTop: 14, textAlign: 'center', color: '#EF4444' }]}>{submitError}</Text> : null}
              {selfieNote ? <Text style={[styles.liveText, { marginTop: 14, textAlign: 'center' }]}>{selfieNote}</Text> : null}
            </View>
          ) : null}

          {!verified && !selfie && step === 0 ? (
            <View>
              <Field label="First name" styles={styles} colors={colors} placeholder="As on your BVN" value={firstName} onChangeText={setFirstName} autoCapitalize="words" />
              <Field label="Last name" styles={styles} colors={colors} placeholder="As on your BVN" value={lastName} onChangeText={setLastName} autoCapitalize="words" />
              <Field
                label="BVN"
                styles={styles}
                colors={colors}
                placeholder="11 digits"
                value={bvn}
                onChangeText={(t) => setBvn(t.replace(/\D/g, ''))}
                keyboardType="number-pad"
                maxLength={11}
                right={bvn.length + '/11'}
              />
              <View style={styles.tip}>
                <Ionicons name="call-outline" size={16} color={colors.violet} />
                <Text style={styles.tipText}>Forgot your BVN? Dial *565*0# on the phone number linked to your bank.</Text>
              </View>
            </View>
          ) : null}

          {!verified && !selfie && step === 1 ? (
            <View>
              <Text style={styles.label}>Bank</Text>
              <Pressable style={styles.selectField} onPress={() => { setSearch(''); setPickerVisible(true); }}>
                {selectedBank && selectedBank.logo ? (
                  <Image source={{ uri: selectedBank.logo }} style={styles.selectedLogo} />
                ) : null}
                <Text style={[styles.selectFieldText, !selectedBank && { color: colors.textSecondary }]} numberOfLines={1}>
                  {selectedBank ? selectedBank.name : 'Choose your bank'}
                </Text>
                <Ionicons name="chevron-down" size={18} color={colors.textSecondary} style={{ marginLeft: 'auto' }} />
              </Pressable>

              <Field
                label="Account number"
                styles={styles}
                colors={colors}
                placeholder="10 digits"
                value={accountNumber}
                onChangeText={(t) => setAccountNumber(t.replace(/\D/g, ''))}
                keyboardType="number-pad"
                maxLength={10}
                right={accountNumber.length + '/10'}
              />

              {resolving ? (
                <View style={styles.resolvedCard}>
                  <ActivityIndicator size="small" color={colors.violet} />
                  <Text style={[styles.resolvedText, { color: colors.textSecondary }]}>Checking account...</Text>
                </View>
              ) : null}
              {!resolving && resolveError ? (
                <View style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={18} color={colors.danger} />
                  <Text style={styles.errorText}>{resolveError}</Text>
                </View>
              ) : null}
              {!resolving && resolvedName ? (
                <View style={[styles.resolvedCard, styles.resolvedOk]}>
                  <Ionicons name="checkmark-circle" size={22} color="#22C55E" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.resolvedSmall}>Account holder</Text>
                    <Text style={[styles.resolvedText, { fontWeight: '800' }]} numberOfLines={2}>{resolvedName}</Text>
                  </View>
                </View>
              ) : null}
              <View style={[styles.tip, { marginTop: 16 }]}>
                <Ionicons name="lock-closed-outline" size={16} color={colors.violet} />
                <Text style={styles.tipText}>We only read the account name. We cannot move money from this account.</Text>
              </View>
            </View>
          ) : null}

          {!verified && !selfie && step === 2 ? (
            <View>
              <Field label="Street address" styles={styles} colors={colors} placeholder="House number and street" value={street} onChangeText={setStreet} autoCapitalize="words" />
              <Field label="City" styles={styles} colors={colors} placeholder="City or town" value={city} onChangeText={setCity} autoCapitalize="words" />
              <Text style={styles.label}>State</Text>
              <Pressable style={styles.selectField} onPress={() => { setSearch(''); setStatePicker(true); }}>
                <Text style={[styles.selectFieldText, !stateName && { color: colors.textSecondary }]} numberOfLines={1}>
                  {stateName || 'Choose your state'}
                </Text>
                <Ionicons name="chevron-down" size={18} color={colors.textSecondary} style={{ marginLeft: 'auto' }} />
              </Pressable>
              {submitError ? (
                <View style={[styles.errorBox, { marginTop: 2 }]}>
                  <Ionicons name="alert-circle" size={18} color={colors.danger} />
                  <Text style={styles.errorText}>{submitError}</Text>
                </View>
              ) : null}
            </View>
          ) : null}

          {!verified && !selfie ? (
          <Pressable
            onPress={onNext}
            disabled={!canNext}
            style={({ pressed }) => [styles.bigBtn, !canNext && { opacity: 0.4 }, pressed && { opacity: 0.85 }]}
          >
            <Text style={styles.bigBtnText}>{step < 2 ? 'Continue' : 'Verify my identity'}</Text>
            <Ionicons name={step < 2 ? 'arrow-forward' : 'shield-checkmark'} size={18} color="#fff" style={{ marginLeft: 8 }} />
          </Pressable>
          ) : null}
        </Animated.View>

        <Text style={styles.footnote}>Your BVN is used only to confirm who you are.</Text>
      </KeyboardAwareScrollView>

      <Modal visible={pickerVisible || statePicker} animationType="slide" transparent statusBarTranslucent onRequestClose={closePicker}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          <Pressable style={styles.modalBackdrop} onPress={closePicker} />
          <View style={styles.modalSheet}>
            <View style={styles.handle} />
            <View style={styles.sheetHead}>
              <View style={styles.sheetBadge}>
                <Ionicons name={statePicker ? 'location' : 'business'} size={20} color="#FFFFFF" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>{statePicker ? 'Choose your state' : 'Choose your bank'}</Text>
                <Text style={styles.modalSub}>
                  {statePicker ? filteredStates.length + ' states' : (loadingBanks ? 'Loading banks...' : filteredBanks.length + ' banks')}
                </Text>
              </View>
              <Pressable onPress={closePicker} hitSlop={10} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.textPrimary} />
              </Pressable>
            </View>

            <View style={styles.searchWrap}>
              <Ionicons name="search" size={18} color={colors.textSecondary} />
              <TextInput
                style={styles.searchInput}
                placeholder={statePicker ? 'Search states' : 'Search banks'}
                placeholderTextColor={colors.textSecondary}
                value={search}
                onChangeText={setSearch}
                autoCorrect={false}
              />
              {search.length > 0 ? (
                <Pressable onPress={() => setSearch('')} hitSlop={10}>
                  <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
                </Pressable>
              ) : null}
            </View>

            {statePicker ? (
              <FlatList
                style={{ flex: 1 }}
                data={filteredStates}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingBottom: 30 }}
                keyExtractor={(item) => item}
                renderItem={({ item }) => (
                  <Pressable style={({ pressed }) => [styles.bankRow, stateName === item && styles.bankRowOn, pressed && { opacity: 0.85 }]} onPress={() => pickState(item)}>
                    <View style={styles.bankLogoFallback}>
                      <Ionicons name="location-outline" size={18} color={colors.textSecondary} />
                    </View>
                    <Text style={styles.bankRowText}>{item}</Text>
                    {stateName === item ? <Ionicons name="checkmark-circle" size={22} color={colors.violet} /> : null}
                  </Pressable>
                )}
              />
            ) : (
              <View style={{ flex: 1 }}>
                {!search.trim() && popular.length > 0 && !loadingBanks ? (
                  <View>
                    <Text style={styles.popTitle}>POPULAR</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                      style={{ flexGrow: 0, marginBottom: 14 }}
                      contentContainerStyle={{ paddingRight: 8 }}
                    >
                      {popular.map((p) => (
                        <Pressable key={p.bank.code + p.bank.name} style={styles.popChip} onPress={() => pickBank(p.bank)}>
                          {p.bank.logo ? <Image source={{ uri: p.bank.logo }} style={styles.popLogo} /> : null}
                          <Text style={styles.popText}>{p.label}</Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                ) : null}

                {loadingBanks ? (
                  <View style={{ alignItems: 'center', marginTop: 40 }}>
                    <ActivityIndicator size={72} color={colors.violet} />
                  </View>
                ) : (
                  <FlatList
                    style={{ flex: 1 }}
                    data={filteredBanks}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{ paddingBottom: 30 }}
                    keyExtractor={(item) => item.code + item.slug}
                    ListEmptyComponent={(
                      <View style={styles.emptyBox}>
                        <Ionicons name="search-outline" size={34} color={colors.textSecondary} />
                        <Text style={styles.emptyText}>No banks found</Text>
                      </View>
                    )}
                    renderItem={({ item, index }) => (
                      <BankRow
                        item={item}
                        index={index}
                        styles={styles}
                        colors={colors}
                        on={!!selectedBank && selectedBank.code === item.code && selectedBank.name === item.name}
                        onPress={() => pickBank(item)}
                      />
                    )}
                  />
                )}
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <ProcessingOverlay
        visible={phase !== null}
        phase={phase}
        title={phase === 'success' ? 'BVN verified' : 'Verifying your BVN'}
        subtitle={phase === 'success' ? 'Your account is ready to use' : 'This can take a few seconds'}
      />
    </View>
  );
}

const getStyles = (colors) => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  hero: {
    paddingBottom: 62, borderBottomLeftRadius: 40, borderBottomRightRadius: 40,
    overflow: 'hidden', alignItems: 'center',
  },
  glowA: { position: 'absolute', top: -70, right: -60, width: 230, height: 230, borderRadius: 115, backgroundColor: 'rgba(255,255,255,0.07)' },
  glowB: { position: 'absolute', bottom: -90, left: -70, width: 250, height: 250, borderRadius: 125, backgroundColor: 'rgba(139,92,246,0.30)' },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch', paddingHorizontal: 16, marginBottom: 18 },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
  heroTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.3 },
  shield: {
    width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.25)',
  },
  stepper: { flexDirection: 'row', alignItems: 'flex-start', alignSelf: 'stretch', paddingHorizontal: 34, marginBottom: 22 },
  nodeCol: { width: 56, alignItems: 'center' },
  node: {
    width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)',
  },
  nodeActive: {
    backgroundColor: '#FFFFFF', borderColor: '#FFFFFF',
    shadowColor: '#C4B5FD', shadowOpacity: 0.9, shadowRadius: 12, shadowOffset: { width: 0, height: 0 }, elevation: 8,
  },
  nodeDone: { backgroundColor: '#DDD0FF', borderColor: '#DDD0FF' },
  nodeNum: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontWeight: '800' },
  nodeLabel: { color: 'rgba(255,255,255,0.55)', fontSize: 12, fontWeight: '600', marginTop: 7 },
  track: { flex: 1, height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', marginTop: 14, overflow: 'hidden' },
  trackFill: { height: 3, borderRadius: 2, backgroundColor: '#DDD0FF' },
  heading: { color: '#FFFFFF', fontSize: 30, fontFamily: SERIF, fontWeight: '700', letterSpacing: 0.2, textAlign: 'center' },
  heroSub: { color: 'rgba(255,255,255,0.78)', fontSize: 13.5, textAlign: 'center', lineHeight: 20, paddingHorizontal: 38, marginTop: 8 },
  card: {
    marginTop: -34, marginHorizontal: 18, backgroundColor: colors.bgCard, borderRadius: 28, padding: 22,
    shadowColor: SHADOW, shadowOpacity: 0.2, shadowRadius: 18, shadowOffset: { width: 0, height: 9 }, elevation: 12,
  },
  label: { color: colors.textSecondary, fontSize: 13, fontWeight: '600', marginBottom: 8 },
  input: {
    backgroundColor: colors.bg, color: colors.textPrimary, borderRadius: 16, paddingHorizontal: 16, height: 54,
    borderWidth: 1.5, borderColor: colors.border, fontSize: 15.5,
  },
  inputFocus: { borderColor: colors.violet },
  counter: { position: 'absolute', right: 16, top: 0, height: 54, textAlignVertical: 'center', lineHeight: 54, color: colors.textSecondary, fontSize: 12, fontWeight: '700' },
  tip: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 10, backgroundColor: 'rgba(124,58,237,0.08)', borderRadius: 14, padding: 12,
  },
  tipText: { color: colors.textSecondary, fontSize: 12.5, lineHeight: 18, flex: 1 },
  selectField: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bg, borderRadius: 16, paddingHorizontal: 16,
    height: 54, marginBottom: 18, borderWidth: 1.5, borderColor: colors.border,
  },
  selectedLogo: { width: 26, height: 26, borderRadius: 13, marginRight: 10 },
  selectFieldText: { color: colors.textPrimary, fontSize: 15.5, flexShrink: 1 },
  resolvedCard: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bg, borderRadius: 16, padding: 14,
  },
  resolvedOk: { backgroundColor: 'rgba(34,197,94,0.12)', borderWidth: 1, borderColor: 'rgba(34,197,94,0.3)' },
  resolvedSmall: { color: colors.textSecondary, fontSize: 11.5, fontWeight: '600', marginBottom: 2 },
  resolvedText: { color: colors.textPrimary, fontSize: 14.5, flex: 1 },
  errorBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: 'rgba(239,68,68,0.12)', borderRadius: 14,
    paddingHorizontal: 12, paddingVertical: 10,
  },
  errorText: { color: colors.danger, fontSize: 13, flex: 1 },
  bigBtn: {
    height: 56, borderRadius: 18, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center', marginTop: 22,
    flexDirection: 'row',
    shadowColor: colors.violet, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 7,
  },
  bigBtnText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  footnote: { color: colors.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 18, paddingHorizontal: 30 },
  liveCircle: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center' },
  liveTitle: { color: colors.textPrimary, fontSize: 19, fontWeight: '800', textAlign: 'center', marginTop: 14, marginBottom: 6 },
  liveRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 14 },
  liveNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: 'rgba(124,58,237,0.14)', alignItems: 'center', justifyContent: 'center' },
  liveNumText: { color: colors.violet, fontWeight: '800', fontSize: 13 },
  liveText: { color: colors.textSecondary, fontSize: 14, lineHeight: 21, flexShrink: 1 },
  checkBtn: { height: 56, borderRadius: 18, borderWidth: 2, borderColor: colors.violet, alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  checkBtnText: { color: colors.violet, fontSize: 16, fontWeight: '800' },
  verifiedNumber: { color: colors.textPrimary, fontSize: 30, fontWeight: '800', letterSpacing: 2, marginVertical: 4 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(20,10,45,0.62)' },
  modalSheet: {
    backgroundColor: colors.bg, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 18, paddingTop: 12, height: '84%',
    shadowColor: SHADOW, shadowOpacity: 0.3, shadowRadius: 20, shadowOffset: { width: 0, height: -8 }, elevation: 20,
  },
  handle: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.border, marginBottom: 14 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  sheetBadge: {
    width: 44, height: 44, borderRadius: 14, backgroundColor: colors.violet, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.violet, shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 6,
  },
  modalTitle: { color: colors.textPrimary, fontSize: 18, fontWeight: '800' },
  modalSub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  closeBtn: {
    width: 36, height: 36, borderRadius: 18, backgroundColor: colors.bgCard, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  searchWrap: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.bgCard, borderRadius: 18, paddingHorizontal: 14,
    height: 50, marginBottom: 14, borderWidth: 1, borderColor: colors.border,
    shadowColor: SHADOW, shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3,
  },
  searchInput: { flex: 1, color: colors.textPrimary, fontSize: 15, height: 50 },
  popTitle: { color: colors.textSecondary, fontSize: 11, fontWeight: '800', letterSpacing: 1.5, marginBottom: 10, marginLeft: 4 },
  popChip: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, height: 42, borderRadius: 21, backgroundColor: colors.bgCard,
    borderWidth: 1, borderColor: colors.border, marginRight: 8,
    shadowColor: SHADOW, shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 3,
  },
  popLogo: { width: 24, height: 24, borderRadius: 12 },
  popText: { color: colors.textPrimary, fontSize: 13, fontWeight: '700' },
  bankRow: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.bgCard, borderRadius: 20, padding: 12, marginBottom: 10,
    borderWidth: 1.5, borderColor: 'transparent',
    shadowColor: SHADOW, shadowOpacity: 0.14, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 4,
  },
  bankRowOn: { borderColor: colors.violet, backgroundColor: 'rgba(124,58,237,0.10)' },
  bankLogo: { width: 42, height: 42, borderRadius: 21, marginRight: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: '#FFFFFF' },
  bankLogoFallback: {
    width: 42, height: 42, borderRadius: 21, marginRight: 14, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: colors.border,
  },
  bankRowText: { color: colors.textPrimary, fontSize: 15, fontWeight: '600', flex: 1, marginRight: 8 },
  emptyBox: { alignItems: 'center', paddingTop: 40, gap: 10 },
  emptyText: { color: colors.textSecondary, fontSize: 14, fontWeight: '600' },
});
