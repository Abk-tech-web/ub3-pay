import { useState, useEffect } from 'react';

// Lets the opening animation know when the lock check has finished.
let lockReady = false;
const subs = new Set();
export const setLockReady = (v) => { lockReady = v; subs.forEach((f) => f(v)); };
export const useLockReady = () => {
  const [v, setV] = useState(lockReady);
  useEffect(() => { subs.add(setV); setV(lockReady); return () => { subs.delete(setV); }; }, []);
  return v;
};
