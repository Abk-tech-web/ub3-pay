import { apiGet, apiPost } from './api';

export const getTrackerStatus = () => apiGet('/tracker/status');
export const getFollows = () => apiGet('/tracker/follows');
export const followAddress = (address, label) => apiPost('/tracker/follow', { address, label });
export const followMember = (handle, ref) => apiPost('/tracker/follow-member', { handle, ref });
export const unfollowWallet = (address) => apiPost('/tracker/unfollow', { address });
export const followSettings = (body) => apiPost('/tracker/follow-settings', body);
export const setShare = (share) => apiPost('/tracker/share', { share });
export const getAlerts = () => apiGet('/tracker/alerts');
export const markRead = () => apiPost('/tracker/read', {});

export const trackerError = (e) => {
  const c = e && (e.code || e.error || e.message);
  const map = {
    bad_address: 'That is not a valid wallet address. Paste the full Solana, Base or BNB Chain address.',
    limit_reached: 'You are tracking the most wallets allowed. Remove one first.',
    own_wallet: 'That is your own wallet.',
    not_shared: 'This person has not agreed to be tracked.',
    not_found: 'That wallet is no longer there.',
    bad_label: 'Give the wallet a name.',
    tracker_unavailable: 'The tracker is not open for your account yet.',
  };
  return map[c] || 'Something went wrong. Try again.';
};
export const checkConnection = () => apiPost('/tracker/resync', {});
export const getConnection = () => apiGet('/tracker/connection');
