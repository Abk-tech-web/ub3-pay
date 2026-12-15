import { apiGet, apiPost } from './api';
import { loadWallet, activeAddress, signBase64 } from './importedWallet';

// When the person trades from their own wallet, Solana calls carry its address.
const who = async () => { await loadWallet(); return activeAddress(); };
const withAddr = (path, a) => (a ? path + (path.indexOf('?') >= 0 ? '&' : '?') + 'address=' + a : path);
const external = new Set();

export const getDexStatus = () => apiGet('/dex/status');
export const getTrending = () => apiGet('/dex/trending');
export const searchTokens = (q) => apiGet('/dex/search?q=' + encodeURIComponent(q));
export const getToken = async (mint) => apiGet(withAddr('/dex/token/' + mint, await who()));
export const getTokenChart = (mint, tf, chain = 'solana') => apiGet('/dex/chart/' + mint + '?tf=' + tf + '&chain=' + chain);
export const getHolders = async (mint) => apiGet(withAddr('/dex/holders/' + mint, await who()));
export const getPnl = (mint) => apiGet('/dex/pnl/' + mint);
export const getPortfolio = async () => apiGet(withAddr('/dex/portfolio', await who()));
export const getMarket = (chain, tab) => apiGet('/dex/market?chain=' + chain + '&tab=' + tab);
export const quoteDex = async (body) => {
  const a = !body.chain || body.chain === 'solana' ? await who() : null;
  const q = await apiPost('/dex/quote', a ? Object.assign({}, body, { address: a }) : body);
  if (a && q && q.quoteId) external.add(q.quoteId);
  return q;
};
// Own wallet: the server builds the trade, this phone signs it, the server sends it.
const executeImported = async (quoteId) => {
  const p = await apiPost('/dex/prepare', { quoteId });
  const signedTransaction = await signBase64(p.transaction);
  return apiPost('/dex/submit', { quoteId, signedTransaction });
};
export const executeDex = (quoteId, pin) => (external.has(quoteId) ? executeImported(quoteId) : apiPost('/dex/execute', { quoteId, pin }));

export function formatPrice(p) {
  if (p == null) return '-';
  if (p >= 1) return '$' + p.toLocaleString('en-US', { maximumFractionDigits: 2 });
  return '$' + Number(p.toPrecision(4)).toFixed(12).replace(/0+$/, '');
}

export function formatCompact(n) {
  if (!n) return '-';
  if (n >= 1e9) return '$' + (n / 1e9).toFixed(1) + 'B';
  if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
  if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
  return '$' + n.toFixed(0);
}
export const getCalendar = (month) => apiGet('/dex/calendar?month=' + month + '&tz=' + new Date().getTimezoneOffset());
export const getPnlEvm = (chain, addr) => apiGet('/dex/pnl-evm/' + chain + '/' + addr);
export const getEvmHolders = (chain, addr) => apiGet('/dex/evm-holders/' + chain + '/' + addr);
export const getEvmToken = (chain, addr) => apiGet('/dex/evm-token/' + chain + '/' + addr);
export const createLimit = (body, pin) => apiPost('/dex/limit', Object.assign({}, body, { pin }));
export const getLimits = (chain, mint) => apiGet('/dex/limits' + (mint ? '?chain=' + chain + '&mint=' + mint : ''));
export const cancelLimit = (id) => apiPost('/dex/limit/' + id + '/cancel', {});

// Watchlist (star on a token). The set of starred tokens is kept in memory so stars show at once.
let WATCH = null;
const wkey = (chain, mint) => (chain || 'solana') + ':' + (chain && chain !== 'solana' ? String(mint).toLowerCase() : mint);
export const getWatchlist = async () => { const r = await apiGet('/dex/watchlist'); WATCH = new Set(r.keys || []); return r; };
export const isWatched = (chain, mint) => (WATCH ? WATCH.has(wkey(chain, mint)) : null);
export const loadWatchKeys = async () => { if (!WATCH) { try { await getWatchlist(); } catch (e) { /* stars stay empty */ } } return WATCH; };
export const setWatched = async (chain, mint, on) => {
  if (!WATCH) WATCH = new Set();
  if (on) WATCH.add(wkey(chain, mint)); else WATCH.delete(wkey(chain, mint));
  try { await apiPost(on ? '/dex/watchlist' : '/dex/watchlist/remove', { chain: chain || 'solana', mint }); return true; }
  catch (e) { if (on) WATCH.delete(wkey(chain, mint)); else WATCH.add(wkey(chain, mint)); return false; }
};
