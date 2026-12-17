// Mock wallet service standing in for a real MPC/HSM-backed key-management
// provider (Fireblocks, Coinbase MPC Wallet API) - see README "Key
// management" for why raw seed storage is explicitly not recommended here.
// Balances below are still mock (no real custody yet) but USD values are
// computed from LIVE prices via rateService - not hardcoded.
import { CHAINS } from '../config/chains';
import { getUsdPrice, getAllUsdPrices } from './rateService';
import { estimateWithdrawalFee } from './feeService';
import { apiPost, apiGet } from './api';
import { auth } from './firebase';
import { DeviceEventEmitter } from 'react-native';
import { getDeviceId } from '../utils/device';

// Mock per-chain holdings - one entry per supported chain so the whole
// 15-chain lineup is visible. Swap these for real balances once a wallet
// custody provider is wired in.
const MOCK_HOLDINGS = [
  { chainId: 'solana', symbol: 'SOL', balance: '2.4' },
  { chainId: 'ethereum', symbol: 'USDT', balance: '0' },
  { chainId: 'bsc', symbol: 'USDT', balance: '0' },
  { chainId: 'solana', symbol: 'USDT', balance: '0' },
  { chainId: 'ethereum', symbol: 'USDC', balance: '0' },
  { chainId: 'solana', symbol: 'USDC', balance: '0' },
  { chainId: 'base', symbol: 'USDC', balance: '0' },
  { chainId: 'bsc', symbol: 'BNB', balance: '1.4' },
  { chainId: 'bitcoin', symbol: 'BTC', balance: '0.031' },
  { chainId: 'ethereum', symbol: 'ETH', balance: '0.82' },
  { chainId: 'arbitrum', symbol: 'ETH', balance: '0.05' },
  { chainId: 'optimism', symbol: 'ETH', balance: '0.03' },
  { chainId: 'base', symbol: 'ETH', balance: '0.02' },
  { chainId: 'robinhood', symbol: 'ETH', balance: '0' },
  { chainId: 'robinhood', symbol: 'USDG', balance: '0' },
];
async function fetchRealBalances() {
  const user = auth.currentUser;
  if (!user) return {};
  try {
    const token = await user.getIdToken();
    const r = await fetch(API_URL + '/portfolio', { headers: { Authorization: 'Bearer ' + token } });
    if (!r.ok) return {};
    const data = await r.json();
    const out = {};
    for (const x of data.balances || []) out[x.chainId + ':' + x.symbol] = x.balance;
    return out;
  } catch (e) {
    return {};
  }
}

export async function getPortfolio(uid) {
  const prices = await getAllUsdPrices();
  const real = await fetchRealBalances();
  const assets = MOCK_HOLDINGS.map((h0) => {
    const h = { ...h0, balance: real[h0.chainId + ':' + h0.symbol] ?? '0' };
    const p = prices[h.symbol] || (h.symbol === 'USDG' ? { usd: 1, change24h: 0 } : { usd: 0, change24h: 0 });
    const usdValue = p.usd * parseFloat(h.balance);
    const change24h = p.change24h;
    const pnl24hUsd = usdValue * (change24h / (100 + change24h));
    return { ...h, usdValue, change24h, pnl24hUsd };
  });
  const totalUsd = assets.reduce((sum, a) => sum + a.usdValue, 0);
  const totalPnl24hUsd = assets.reduce((sum, a) => sum + a.pnl24hUsd, 0);
  return { totalUsd, totalPnl24hUsd, assets };
}

// Groups per-chain asset rows into one row per symbol, for the Portfolio
// screen's asset list (multi-chain tokens like ETH/USDT show as a single
// row with a "N Networks" label instead of one row per chain).
export function groupAssetsBySymbol(assets) {
  const groups = {};
  for (const a of assets) {
    if (!groups[a.symbol]) {
      groups[a.symbol] = {
        symbol: a.symbol,
        chainId: a.chainId,
        balance: 0,
        usdValue: 0,
        pnl24hUsd: 0,
        networkCount: 0,
        chainIds: [],
      };
    }
    const g = groups[a.symbol];
    g.balance += parseFloat(a.balance) || 0;
    g.usdValue += a.usdValue || 0;
    g.pnl24hUsd += a.pnl24hUsd || 0;
    g.networkCount += 1;
    if (g.chainIds.indexOf(a.chainId) < 0) g.chainIds.push(a.chainId);
  }
  return Object.values(groups).map((g) => {
    const priorUsdValue = g.usdValue - g.pnl24hUsd;
    const change24h = priorUsdValue !== 0 ? (g.pnl24hUsd / priorUsdValue) * 100 : 0;
    return { ...g, change24h };
  });
}

const API_URL = 'https://ub3-pay-backend.onrender.com';

const depositAddressCache = {};
export async function getDepositAddress(uid, chainId) {
  const cacheKey = `${uid}_${chainId}`;
  if (depositAddressCache[cacheKey]) return depositAddressCache[cacheKey];
  const response = await fetch(`${API_URL}/wallet/deposit-address/${chainId}/${uid}`);
  const data = await response.json();
  if (response.ok === false) {
    throw new Error(data.error || 'Failed to get deposit address');
  }
  depositAddressCache[cacheKey] = data;
  return data;
}

export async function estimateNetworkFee(chainId) {
  return estimateWithdrawalFee(chainId);
}

export async function validateAddress(chainId, address) {
  await delay(150);
  return address.length > 10; // TODO(integration): real per-chain checksum validation
}

export async function sendCrypto(uid, chainId, symbol, toAddress, amount, isMax, pin, toUb3Id) {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in again');
  const token = await user.getIdToken();
  const response = await fetch(`${API_URL}/send`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'x-device-id': await getDeviceId(),
    },
    body: JSON.stringify({ chainId, symbol, toAddress, toUb3Id, amount: Number(amount), isMax: !!isMax, pin }),
  });
  const data = await response.json();
  if (!response.ok) {
    const err = new Error(data.message || data.error || 'Send failed');
    err.code = data.error;
    if (data.error === 'device_not_verified') { err.message = 'Confirm this device with the code sent to your email, then try again.'; DeviceEventEmitter.emit('ub3:device'); }
    throw err;
  }
  return { id: 'tx_' + data.txHash, status: 'processing', txHash: data.txHash };
}

export async function getTransactionHistory(uid) {
  const data = await apiGet('/transactions');
  const txs = data.transactions || [];
  return txs.map((t) => ({
    id: t.id,
    type: t.type,
    at: t.createdAt,
    status: t.status,
    amount: t.amount,
    symbol: t.symbol,
    chainId: t.chainId,
    toAddress: t.toAddress, toUb3Id: t.toUb3Id, fromAddress: t.fromAddress, fromUb3Id: t.fromUb3Id, counterpartyName: t.counterpartyName, fee: t.fee, bankName: t.bankName, accountNumber: t.accountNumber, accountName: t.accountName, reference: t.reference, kind: t.kind, phone: t.phone, network: t.network, planLabel: t.planLabel, narration: t.narration, fromSymbol: t.fromSymbol, fromAmount: t.fromAmount, toSymbol: t.toSymbol, toAmount: t.toAmount,
    txHash: t.txHash,
    direction: t.direction || (t.type === 'send' ? 'out' : 'in'),
  }));
}

async function withdrawFunds({ uid, amount, account_number, bank_code, bank_name, name, reason, narration, pin }) {
  return apiPost('/withdraw', { uid, amount, account_number, bank_code, bank_name, name, reason, narration, pin });
}

function delay(ms) {
  return new Promise((res) => setTimeout(res, ms));
}

export { withdrawFunds };

export async function getPinStatus() {
  return apiGet('/pin/status');
}

export async function setPin(pin, currentPin) {
  return apiPost('/pin/set', { pin, currentPin });
}

export async function requestPinReset() {
  return apiPost('/pin/reset-request', {});
}

export async function confirmPinReset(otp, newPin) {
  return apiPost('/pin/reset-confirm', { otp, newPin });
}
