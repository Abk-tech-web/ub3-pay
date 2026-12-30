// Withdrawal fee shown in the app. The server sends the settings, so both always match.
import { useEffect, useState } from 'react';
import { apiGet } from '../services/api';

let cfg = { daya: true, pct: 0.5, min: 10, cap: 100 };

export function withdrawFee(amount) {
  const n = Math.floor(Number(amount) || 0);
  if (!cfg.daya) return n < 20000 ? 30 : 10 * Math.floor(n / 10000) + 10;
  const cost = n < 1000 ? 20 : Math.min(100, Math.ceil(n / 100));
  const ours = Math.max(cfg.min, Math.min(cfg.cap, Math.ceil(n * cfg.pct / 100)));
  // N10,000 to N149,999 = N120, to N499,999 = N200, from N500,000 = N500
  if (n >= 500000) return 500;
  if (n >= 150000) return 200;
  if (n >= 10000) return 120;
  return Math.min(120, Math.max(20, cost) + ours);
}

export function maxWithdrawable(bal) {
  const b = Number(bal) || 0;
  const first = Math.floor(b - withdrawFee(b));
  const second = Math.floor(b - withdrawFee(Math.max(0, first)));
  if (second > 0 && second + withdrawFee(second) <= b) return second;
  return first > 0 ? first : 0;
}

export function useWithdrawFee() {
  const [, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    apiGet('/withdraw-fee').then((d) => {
      if (d && typeof d.pct === 'number') { cfg = d; if (alive) setTick((t) => t + 1); }
    }).catch(() => {});
    return () => { alive = false; };
  }, []);
}
