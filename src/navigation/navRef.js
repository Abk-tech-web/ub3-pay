import { createNavigationContainerRef } from '@react-navigation/native';

export const navRef = createNavigationContainerRef();
let pending = false;

// Called when a signed-in user taps Live chat on the PIN page.
export function requestSupportAfterUnlock() { pending = true; }

// Called right after the PIN unlocks the app.
export function openPendingSupport() {
  if (!pending) return;
  let tries = 0;
  const go = () => {
    if (!pending) return;
    if (navRef.isReady()) {
      pending = false;
      try { navRef.navigate('ProfileTab', { screen: 'Support' }); } catch (e) { /* ignore */ }
      return;
    }
    tries += 1;
    if (tries < 25) setTimeout(go, 300);
  };
  setTimeout(go, 250);
}
