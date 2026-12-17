import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as walletService from '../services/walletService';
import { getMidMarketUsdToNgn } from '../services/rateService';
import { apiGet } from '../services/api';
import { loadWallet } from '../services/importedWallet';
import { useAuth } from './AuthContext';

const WalletContext = createContext(null);
const STORAGE_KEY = 'ub3_wallet_adjustments_v1';

function applyAdjustments(assets, adjustments) {
  return assets.map((a) => {
    const delta = adjustments[a.symbol];
    if (!delta) return a;
    const bal = parseFloat(a.balance) || 0;
    const price = bal > 0 ? a.usdValue / bal : 0;
    const newBalance = Math.max(0, bal + delta);
    return { ...a, balance: String(newBalance), usdValue: price * newBalance };
  });
}

export function WalletProvider({ children }) {
  const [portfolio, setPortfolio] = useState({ totalUsd: 0, totalNgn: 0, ngnBalance: 0, assets: [], activity: [] });
  const [refreshing, setRefreshing] = useState(false);
  const adjustmentsRef = useRef({});
  const ngnBalanceRef = useRef(0);
  const activityRef = useRef([]);
  const loadedRef = useRef(false);
  const lastUidRef = useRef(null);
  const { user: authUser } = useAuth();
  const uidNow = authUser ? authUser.uid : null;
  useEffect(() => {
    if (lastUidRef.current && lastUidRef.current !== uidNow) {
      ngnBalanceRef.current = 0;
      activityRef.current = [];
      adjustmentsRef.current = {};
      setPortfolio({ totalUsd: 0, totalNgn: 0, ngnBalance: 0, assets: [], activity: [] });
      lastUidRef.current = null;
    }
  }, [uidNow]);

  const persist = useCallback(() => {
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({
      ngnBalance: ngnBalanceRef.current,
      adjustments: adjustmentsRef.current,
      activity: activityRef.current,
    })).catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (raw) {
        try {
          const saved = JSON.parse(raw);
          ngnBalanceRef.current = 0; // real balance comes from /ngn-balance
          adjustmentsRef.current = saved.adjustments ?? {};
          activityRef.current = [];
        } catch {}
      }
      loadedRef.current = true;
    }).catch(() => { loadedRef.current = true; });
  }, []);

  const refreshPortfolio = useCallback(async (uid) => {
    setRefreshing(true);
    lastUidRef.current = uid;
    try {
      const raw = await AsyncStorage.getItem('ub3_portfolio_cache_v1');
      const c = raw ? JSON.parse(raw) : null;
      if (c && c.uid === uid && c.data) setPortfolio((p) => (p.assets && p.assets.length ? p : { ...p, ...c.data }));
    } catch (e) {}
    try {
      const [p, usdNgn, ngnRes, ownRes] = await Promise.all([walletService.getPortfolio(uid), getMidMarketUsdToNgn(), apiGet('/ngn-balance').catch(() => null), (async () => { try { const w = await loadWallet(); return w && w.address ? await apiGet('/portfolio/own?address=' + w.address) : null; } catch (e) { return null; } })()]);
      const ownUsd = ownRes && Number(ownRes.usd) > 0 ? Number(ownRes.usd) : 0;
      const assets = p.assets;
      const totalUsd = assets.reduce((sum, a) => sum + a.usdValue, 0);
      let ngn = ngnBalanceRef.current;
      if (ngnRes && ngnRes.ngnBalance != null) {
        ngn = Number(ngnRes.ngnBalance) || 0;
        ngnBalanceRef.current = ngn;
      }
      const cryptoUsd = totalUsd;
      const allUsd = cryptoUsd + (usdNgn > 0 ? ngn / usdNgn : 0);
      const next = { ...p, assets, totalUsd: allUsd + ownUsd, totalNgn: (cryptoUsd + ownUsd) * usdNgn + ngn, ngnBalance: ngn, own: ownRes && ownRes.address ? ownRes : null, activity: activityRef.current };
      if (lastUidRef.current !== uid) return;
      setPortfolio(next);
      AsyncStorage.setItem('ub3_portfolio_cache_v1', JSON.stringify({ uid, data: next })).catch(() => {});
    } finally {
      setRefreshing(false);
    }
  }, []);

  const adjustNgnBalance = useCallback((delta) => {
    if (lastUidRef.current) refreshPortfolio(lastUidRef.current);
  }, [refreshPortfolio]);

  const adjustCryptoBalance = useCallback((symbol, delta) => {
    return; // real balances now come from /portfolio
    adjustmentsRef.current[symbol] = (adjustmentsRef.current[symbol] || 0) + delta;
    setPortfolio((prev) => {
      const assets = applyAdjustments(prev.assets, { [symbol]: delta });
      const totalUsd = assets.reduce((sum, a) => sum + a.usdValue, 0);
      return { ...prev, assets, totalUsd };
    });
    persist();
  }, [persist]);

  const addActivity = useCallback((entry) => {
    activityRef.current = [entry, ...activityRef.current];
    setPortfolio((p) => ({ ...p, activity: activityRef.current }));
    persist();
  }, [persist]);

  return (
    <WalletContext.Provider value={{ portfolio, refreshing, refreshPortfolio, adjustNgnBalance, adjustCryptoBalance, addActivity }}>
      {children}
    </WalletContext.Provider>
  );
}

export function useWallet() {
  const ctx = useContext(WalletContext);
  if (!ctx) throw new Error('useWallet must be used within WalletProvider');
  return ctx;
}
