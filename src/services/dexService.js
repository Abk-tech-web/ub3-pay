import { apiGet, apiPost } from './api';

export const getDexStatus = () => apiGet('/dex/status');
export const getTrending = () => apiGet('/dex/trending');
export const searchTokens = (q) => apiGet('/dex/search?q=' + encodeURIComponent(q));
export const getToken = (mint) => apiGet('/dex/token/' + mint);
export const getTokenChart = (mint, tf, chain = 'solana') => apiGet('/dex/chart/' + mint + '?tf=' + tf + '&chain=' + chain);
export const getHolders = (mint) => apiGet('/dex/holders/' + mint);
export const getPnl = (mint) => apiGet('/dex/pnl/' + mint);
export const getPortfolio = () => apiGet('/dex/portfolio');
export const getMarket = (chain, tab) => apiGet('/dex/market?chain=' + chain + '&tab=' + tab);
export const quoteDex = (body) => apiPost('/dex/quote', body);
export const executeDex = (quoteId, pin) => apiPost('/dex/execute', { quoteId, pin });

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
export const getPnlEvm = (chain, addr) => apiGet('/dex/pnl-evm/' + chain + '/' + addr);
export const getEvmHolders = (chain, addr) => apiGet('/dex/evm-holders/' + chain + '/' + addr);
export const getEvmToken = (chain, addr) => apiGet('/dex/evm-token/' + chain + '/' + addr);
export const createLimit = (body, pin) => apiPost('/dex/limit', Object.assign({}, body, { pin }));
export const getLimits = (chain, mint) => apiGet('/dex/limits' + (mint ? '?chain=' + chain + '&mint=' + mint : ''));
export const cancelLimit = (id) => apiPost('/dex/limit/' + id + '/cancel', {});
