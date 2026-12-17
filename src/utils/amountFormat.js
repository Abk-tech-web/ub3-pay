// Readable amounts: few decimals for big numbers, more for tiny ones, never a long tail of zeros.
const STABLE = ['USDC', 'USDT', 'USD', 'DAI', 'NGN', 'BUSD', 'FDUSD'];

export function fmtAmount(value, symbol) {
  const n = Number(value);
  if (!isFinite(n)) return value == null ? '' : String(value);
  const a = Math.abs(n);
  let d = 6;
  if (STABLE.indexOf(String(symbol || '').toUpperCase()) >= 0) d = 2;
  else if (a >= 1000) d = 2;
  else if (a >= 1) d = 4;
  if (a > 0 && a < Math.pow(10, -d)) return '<' + (1 / Math.pow(10, d)).toFixed(d);
  return a.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d });
}
