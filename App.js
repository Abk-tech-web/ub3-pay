import React, { useState } from 'react';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { WalletProvider } from './src/context/WalletContext';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import RootNavigator from './src/navigation/RootNavigator';
import DeviceGate from './src/components/DeviceGate';
import VpnGate from './src/components/VpnGate';
import UpdateGate from './src/components/UpdateGate';
import BrandSplash from './src/components/BrandSplash';
import { useLockReady } from './src/utils/startup';

function AppContent() {
  const { isDark } = useTheme();
  const { authChecked, user } = useAuth();
  const lockReady = useLockReady();
  const [splashDone, setSplashDone] = useState(false);
  // ready = we know which screen to show (sign in, verify email, or the app behind its lock)
  const ready = authChecked && (!user || !user.emailVerified || lockReady);
  return (
    <View style={{ flex: 1 }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <RootNavigator />
      <VpnGate />
      <DeviceGate />
      <UpdateGate />
      {splashDone ? null : <BrandSplash ready={ready} onDone={() => setSplashDone(true)} />}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <WalletProvider>
            <AppContent />
          </WalletProvider>
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
