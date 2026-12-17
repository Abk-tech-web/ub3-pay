import React, { useState, useEffect, useRef } from 'react';
import { View, AppState, BackHandler, StyleSheet } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import * as walletService from '../services/walletService';
import { getPinCache, setPinCache, getLockOff } from '../services/biometric';
import { setLockReady } from '../utils/startup';
import LockScreen from './LockScreen';
import AnnouncementPopup from './AnnouncementPopup';

// How long the app may sit in the background before it asks for the PIN again (milliseconds).
const LOCK_AFTER_MS = 30000;

const slow = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), ms));

async function shouldLock(uid) {
  if (uid && (await getLockOff(uid)) === '1') return false;
  const cached = await getPinCache(uid);
  if (cached === '1') return true;
  try {
    const s = await Promise.race([walletService.getPinStatus(), slow(3000)]);
    if (s && s.hasPin) { await setPinCache(uid, '1'); return true; }
  } catch (e) {}
  return false;
}

export default function AppLock({ children }) {
  const { user, freshLogin, signOut } = useAuth();
  const { colors } = useTheme();
  const uid = user && user.uid;
  const [phase, setPhase] = useState('checking');
  const bgAt = useRef(0);

  const open = () => setPhase('open');

  useEffect(() => {
    let alive = true;
    (async () => {
      if (freshLogin && freshLogin.current) {
        freshLogin.current = false;
        if (alive) open();
        return;
      }
      const lock = await shouldLock(uid);
      if (!alive) return;
      if (lock) setPhase('locked'); else open();
    })();
    return () => { alive = false; };
  }, [uid]);

  // tells the opening animation the lock question is answered
  useEffect(() => { if (phase !== 'checking') setLockReady(true); }, [phase]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', async (st) => {
      if (st === 'background') {
        bgAt.current = Date.now();
      } else if (st === 'active') {
        const t = bgAt.current;
        bgAt.current = 0;
        if (t && Date.now() - t > LOCK_AFTER_MS) {
          if (await shouldLock(uid)) setPhase('locked');
        }
      }
    });
    return () => sub.remove();
  }, [uid]);

  useEffect(() => {
    if (phase !== 'locked') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, [phase]);

  // The app screens are built straight away, behind the cover, so they are already loaded
  // (balances, lists) by the time the PIN is typed.
  return (
    <View style={{ flex: 1 }}>
      {children}
      {phase === 'open' ? <AnnouncementPopup /> : null}
      {phase === 'checking' ? <View pointerEvents="auto" style={[StyleSheet.absoluteFill, { backgroundColor: colors.bg }]} /> : null}
      {phase === 'locked' ? (
        <View style={StyleSheet.absoluteFill}>
          <LockScreen uid={uid} onUnlocked={open} onSignOut={signOut} />
        </View>
      ) : null}
    </View>
  );
}
