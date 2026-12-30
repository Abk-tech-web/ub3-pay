import { reportSignin } from '../utils/shield';
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { registerForPush } from '../services/pushRegistration';
import * as authService from '../services/authService';
import ProcessingOverlay from '../components/ProcessingOverlay';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // null = signed out, undefined = still checking
  const [authChecked, setAuthChecked] = useState(false);
  const [loading, setLoading] = useState(false);
  const [entering, setEntering] = useState(false);
  const freshLogin = useRef(false);
  const [creating, setCreating] = useState(false);

  // Subscribes to real Firebase auth state on mount — this is what makes
  // "stay signed in after closing the app" actually work.
  useEffect(() => {
    const PKEY = 'ub3_profile_cache_v1:';
    const build = (fu, p) => ({
      uid: fu.uid,
      email: fu.email,
      emailVerified: fu.emailVerified,
      kycStatus: (p && p.kycStatus) || 'unverified',
      bvnVerified: (p && p.bvnVerified) || false,
      accountNumber: (p && p.accountNumber) || null,
      accountBank: (p && p.accountBank) || null,
      accountName: (p && p.accountName) || null,
      firstName: (p && p.first_name) || null,
      lastName: (p && p.last_name) || null,
      photoUrl: (p && p.photoUrl) || null,
    });
    const slim = (p) => ({ kycStatus: p.kycStatus, bvnVerified: p.bvnVerified, accountNumber: p.accountNumber, accountBank: p.accountBank, accountName: p.accountName, first_name: p.first_name, last_name: p.last_name, photoUrl: p.photoUrl });
    const unsubscribe = authService.subscribeToAuthState(async (firebaseUser) => {
      if (!firebaseUser) { setUser(null); setAuthChecked(true); return; }
      let cached = null;
      try { const raw = await AsyncStorage.getItem(PKEY + firebaseUser.uid); cached = raw ? JSON.parse(raw) : null; } catch (e) { cached = null; }
      const fresh = Promise.resolve(authService.getUserProfile(firebaseUser.uid)).then((p) => {
        if (p) AsyncStorage.setItem(PKEY + firebaseUser.uid, JSON.stringify(slim(p))).catch(() => {});
        return p;
      });
      if (cached) {
        // open at once with what the phone remembers, then update quietly
        setUser(build(firebaseUser, cached));
        setAuthChecked(true);
        fresh.then((p) => { if (p) setUser((prev) => (prev && prev.uid === firebaseUser.uid ? { ...build(firebaseUser, p), emailVerified: prev.emailVerified } : prev)); }).catch(() => {});
      } else {
        let p = null;
        try { p = await fresh; } catch (e) { p = null; }
        setUser(build(firebaseUser, p));
        setAuthChecked(true);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (user && user.uid) registerForPush();
  }, [user && user.uid]);

  useEffect(() => {
    if (!entering) return undefined;
    const ms = user && user.uid ? 1600 : 15000;
    const t = setTimeout(() => setEntering(false), ms);
    return () => clearTimeout(t);
  }, [entering, user && user.uid]);

  useEffect(() => {
    if (!creating) return undefined;
    const ms = user && user.uid ? 1200 : 15000;
    const t = setTimeout(() => setCreating(false), ms);
    return () => clearTimeout(t);
  }, [creating, user && user.uid]);

  const signIn = useCallback(async (email, password) => {
    setLoading(true);
    try {
      try {
        setEntering(true);
        freshLogin.current = true;
        try { await authService.signInWithEmail(email, password); reportSignin('success', email); } catch (e) { reportSignin('failed', email, e && e.code); throw e; }
      } catch (err) {
        setEntering(false);
        throw err;
      }
      // onAuthStateChanged above picks up the resulting user — no need to setUser here.
    } finally {
      setLoading(false);
    }
  }, []);

  const signUp = useCallback(async (email, password) => {
    setLoading(true);
    try {
      try {
        setCreating(true);
        await authService.signUpWithEmail(email, password);
      } catch (err) {
        setCreating(false);
        throw err;
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    await authService.signOut();
  }, []);

  const refreshKycStatus = useCallback(async () => {
    if (!user) return;
    const profile = await authService.getUserProfile(user.uid);
    setUser((prev) => (prev ? { ...prev, kycStatus: profile?.kycStatus ?? prev.kycStatus } : prev));
  }, [user]);

  const refreshBvnStatus = useCallback(async () => {
    if (!user) return;
    const profile = await authService.getUserProfile(user.uid);
    const bvnVerified = profile?.bvnVerified ?? false;
    setUser((prev) => (prev ? { ...prev, bvnVerified, accountNumber: profile?.accountNumber ?? prev.accountNumber, accountBank: profile?.accountBank ?? prev.accountBank, accountName: profile?.accountName ?? prev.accountName, firstName: profile?.first_name ?? prev.firstName, lastName: profile?.last_name ?? prev.lastName, kycStatus: profile?.kycStatus ?? prev.kycStatus } : prev));
    return bvnVerified;
  }, [user]);

  const refreshEmailVerified = useCallback(async () => {
    const verified = await authService.refreshEmailVerifiedStatus();
    if (verified && user && !user.emailVerified) { freshLogin.current = true; setEntering(true); }
    setUser((prev) => (prev ? { ...prev, emailVerified: verified } : prev));
    return verified;
  }, [user]);

  return (
    <AuthContext.Provider
      value={{ user, authChecked, loading, signIn, signUp, signOut, refreshKycStatus, refreshEmailVerified, refreshBvnStatus, setUser, freshLogin }}
    >
      {children}
      <ProcessingOverlay visible={entering || creating} title={creating ? "Creating your account" : "Signing you in"} subtitle={creating ? "Setting things up for you" : "Preparing your wallet"} />
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
