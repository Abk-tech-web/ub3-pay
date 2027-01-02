import { apiGet, apiPost } from './api';

export const nairaDexStatus = () => apiGet('/naira-dex/status');
export const nairaDexQuote = (chain, amountNgn) => apiPost('/naira-dex/quote', { chain, amountNgn });
export const nairaDexBuy = (body) => apiPost('/naira-dex/buy', body);
export const nairaDexOrder = (orderId) => apiPost('/naira-dex/order', { orderId });
export const nairaDexSellQuote = (body) => apiPost('/naira-dex/sell-quote', body);
export const nairaDexSell = (body) => apiPost('/naira-dex/sell', body);
export const nairaDexSellOrder = (orderId) => apiPost('/naira-dex/sell-order', { orderId });
