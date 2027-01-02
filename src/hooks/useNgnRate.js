import { useEffect, useState } from 'react';
import { getMidMarketUsdToNgn } from '../services/rateService';

// Naira per dollar, the same rate the main wallet uses. 0 until it has loaded.
export default function useNgnRate() {
  const [rate, setRate] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => getMidMarketUsdToNgn().then((r) => { if (alive && r > 0) setRate(Number(r)); }).catch(() => {});
    load();
    const t = setInterval(load, 60000);
    return () => { alive = false; clearInterval(t); };
  }, []);
  return rate;
}
