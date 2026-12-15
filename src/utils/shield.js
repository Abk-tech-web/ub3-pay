import { Platform } from 'react-native';
import { apiPost } from '../services/api';

// Tells the server about sign-in attempts so the admin page can show failed ones. Never blocks sign-in.
export function reportSignin(type, email, code) {
  try {
    apiPost('/security/signin-event', { type, email: String(email || ''), code: code ? String(code) : '', device: Platform.OS }).catch(() => {});
  } catch (e) { /* ignore */ }
}
