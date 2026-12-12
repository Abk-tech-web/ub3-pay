import { apiGet, apiPost } from './api';

export const getCommunityStatus = () => apiGet('/community/status');
export const exploreCommunities = (sort, period) => apiGet('/community/explore?sort=' + sort + '&period=' + period);
export const myCommunities = () => apiGet('/community/mine');
export const createCommunity = (body) => apiPost('/community/create', body);
export const getCommunity = (handle) => apiGet('/community/c/' + handle);
export const joinCommunity = (handle) => apiPost('/community/c/' + handle + '/join', {});
export const leaveCommunity = (handle) => apiPost('/community/c/' + handle + '/leave', {});
export const saveCommunity = (handle, body) => apiPost('/community/c/' + handle + '/settings', body);
export const getCommunityMembers = (handle) => apiGet('/community/c/' + handle + '/members');

export const ago = (ms) => {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' h ago';
  return Math.floor(s / 86400) + ' d ago';
};

export const errorText = (e) => {
  const c = e && (e.code || e.error || e.message);
  const map = {
    bad_name: 'Give your community a name of 3 to 30 characters.',
    bad_handle: 'The handle needs 3 to 20 letters, numbers or underscores.',
    handle_taken: 'That handle is taken. Try another one.',
    already_owner: 'You already lead a community.',
    not_found: 'This community no longer exists.',
    owner_cannot_leave: 'You cannot leave your own community.',
    not_owner: 'Only the leader can change this.',
    community_unavailable: 'Communities are not open for your account yet.',
  };
  return map[c] || 'Something went wrong. Try again.';
};

export const created = (t) => {
  if (!t) return '';
  const d = new Date(t);
  return d.getDate() + ' ' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + ' ' + d.getFullYear();
};
