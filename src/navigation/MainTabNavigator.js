import React, { useState, useEffect } from 'react';
import { AppState } from 'react-native';
import { getDexStatus } from '../services/dexService';
import { loadList, saveList } from '../services/localRecents';
import { useAuth } from '../context/AuthContext';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Feather } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import CustomTabBar from '../components/CustomTabBar';

import PortfolioScreen from '../screens/home/PortfolioScreen';
import NotificationsScreen from '../screens/home/NotificationsScreen';
import AccountSnapshotScreen from '../screens/home/AccountSnapshotScreen';
import AssetDetailScreen from '../screens/home/AssetDetailScreen';
import NairaDetailScreen from '../screens/wallet/NairaDetailScreen';
import NairaWithdrawScreen from '../screens/wallet/WithdrawScreen';
import BankAccountScreen from '../screens/wallet/BankAccountScreen';
import NairaUb3TransferScreen from '../screens/wallet/NairaUb3TransferScreen';
import VerifyBvnScreen from '../screens/wallet/VerifyBvnScreen';
import WithdrawAmountScreen from '../screens/wallet/WithdrawAmountScreen';
import ConfirmPinScreen from '../screens/wallet/ConfirmPinScreen';
import WithdrawSuccessScreen from '../screens/wallet/WithdrawSuccessScreen';
import TransactionReceiptScreen from '../screens/wallet/TransactionReceiptScreen';
import SwapCryptoToNairaScreen from '../screens/swap/SwapCryptoToNairaScreen';
import SwapScreen from '../screens/swap/SwapScreen';
import SwapNairaToCryptoScreen from '../screens/swap/SwapNairaToCryptoScreen';
import SwapConfirmationScreen from '../screens/swap/SwapConfirmationScreen';
import RatesScreen from '../screens/swap/RatesScreen';
import DexScreen from '../screens/swap/DexScreen';
import DexTokenScreen from '../screens/swap/DexTokenScreen';
import CommunityScreen from '../screens/swap/CommunityScreen';
import CommunityCreateScreen from '../screens/swap/CommunityCreateScreen';
import TrackerScreen from '../screens/swap/TrackerScreen';
import NairaAccountScreen from '../screens/naira/NairaAccountScreen';
import DepositHistoryScreen from '../screens/naira/DepositHistoryScreen';
import ActivityScreen from '../screens/activity/ActivityScreen';
import TransactionDetailScreen from '../screens/activity/TransactionDetailScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';
import SecuritySettingsScreen from '../screens/profile/SecuritySettingsScreen';
import SupportScreen from '../screens/support/SupportScreen';
import SupportAdminChatScreen from '../screens/support/SupportAdminChatScreen';
import PinSetupScreen from '../screens/profile/PinSetupScreen';
import ReceiveScreen from '../screens/wallet/ReceiveScreen';
import ReceiveNetworkScreen from '../screens/wallet/ReceiveNetworkScreen';
import ReceiveSelectScreen from '../screens/wallet/ReceiveSelectScreen';
import SendScreen from '../screens/wallet/SendScreen';
import SendSelectScreen from '../screens/wallet/SendSelectScreen';
import NetworkPickerScreen from '../screens/wallet/NetworkPickerScreen';
import SelectRecipientScreen from '../screens/wallet/SelectRecipientScreen';
import TransactionHistoryScreen from '../screens/wallet/TransactionHistoryScreen';
import AddCustomTokenScreen from '../screens/wallet/AddCustomTokenScreen';
import BuyCryptoScreen from '../screens/buysell/BuyCryptoScreen';
import SellCryptoScreen from '../screens/buysell/SellCryptoScreen';
import WithdrawScreen from '../screens/buysell/WithdrawScreen';
import AirtimeScreen from '../screens/billpay/AirtimeScreen';
import DataScreen from '../screens/billpay/DataScreen';
import ConfirmPurchaseScreen from '../screens/billpay/ConfirmPurchaseScreen';
import BillConfirmPinScreen from '../screens/billpay/BillConfirmPinScreen';
import ReferralScreen from '../screens/profile/ReferralScreen';
import Ub3IdScreen from '../screens/profile/Ub3IdScreen';
import TransactionLimitsScreen from '../screens/profile/TransactionLimitsScreen';

const Tab = createBottomTabNavigator();
const ActivityStack = createNativeStackNavigator();
const HomeStack = createNativeStackNavigator();
const SwapStack = createNativeStackNavigator();
const DexStack = createNativeStackNavigator();
const NairaStack = createNativeStackNavigator();
const ProfileStack = createNativeStackNavigator();

function HomeStackScreen() {
  return (
    <HomeStack.Navigator screenOptions={{ headerShown: false }}>
      <HomeStack.Screen name="Portfolio" component={PortfolioScreen} />
        <HomeStack.Screen name="Notifications" component={NotificationsScreen} />
        <HomeStack.Screen name="AccountSnapshot" component={AccountSnapshotScreen} />
        <HomeStack.Screen name="TransactionLimits" component={TransactionLimitsScreen} />
      <HomeStack.Screen name="AssetDetail" component={AssetDetailScreen} />
      <HomeStack.Screen name="NairaDetail" component={NairaDetailScreen} />
      <HomeStack.Screen name="NairaWithdraw" component={NairaWithdrawScreen} />
      <HomeStack.Screen name="BankAccount" component={BankAccountScreen} />
      <HomeStack.Screen name="NairaUb3Transfer" component={NairaUb3TransferScreen} />
        <HomeStack.Screen name="VerifyBvn" component={VerifyBvnScreen} />
      <HomeStack.Screen name="WithdrawAmount" component={WithdrawAmountScreen} />
      <HomeStack.Screen name="ConfirmPin" component={ConfirmPinScreen} />
      <HomeStack.Screen name="WithdrawSuccess" component={WithdrawSuccessScreen} />
      <HomeStack.Screen name="TransactionReceipt" component={TransactionReceiptScreen} />
      <HomeStack.Screen name="Receive" component={ReceiveSelectScreen} />
      <HomeStack.Screen name="ReceiveAddress" component={ReceiveScreen} />
      <HomeStack.Screen name="ReceiveNetwork" component={ReceiveNetworkScreen} />
      <HomeStack.Screen name="Send" component={SendSelectScreen} />
      <HomeStack.Screen name="SendAmount" component={SendScreen} />
      <HomeStack.Screen name="NetworkPicker" component={NetworkPickerScreen} />
        <HomeStack.Screen name="SelectRecipient" component={SelectRecipientScreen} />
      <HomeStack.Screen name="TransactionHistory" component={TransactionHistoryScreen} />
      <HomeStack.Screen name="AddCustomToken" component={AddCustomTokenScreen} />
      <HomeStack.Screen name="BuyCrypto" component={BuyCryptoScreen} />
      <HomeStack.Screen name="SellCrypto" component={SellCryptoScreen} />
      <HomeStack.Screen name="Withdraw" component={WithdrawScreen} />
      <HomeStack.Screen name="Airtime" component={AirtimeScreen} />
      <HomeStack.Screen name="Data" component={DataScreen} />
      <HomeStack.Screen name="ConfirmPurchase" component={ConfirmPurchaseScreen} />
      <HomeStack.Screen name="BillConfirmPin" component={BillConfirmPinScreen} />
    </HomeStack.Navigator>
  );
}

function SwapStackScreen() {
  return (
    <SwapStack.Navigator screenOptions={{ headerShown: false }}>
      <SwapStack.Screen name="Swap" component={SwapScreen} />
      <SwapStack.Screen name="SwapCryptoToNaira" component={SwapCryptoToNairaScreen} />
      <SwapStack.Screen name="SwapNairaToCrypto" component={SwapNairaToCryptoScreen} />
      <SwapStack.Screen name="SwapConfirmation" component={SwapConfirmationScreen} />
      <SwapStack.Screen name="SwapRates" component={RatesScreen} />
      <SwapStack.Screen name="TransactionReceipt" component={TransactionReceiptScreen} />
    </SwapStack.Navigator>
  );
}

function DexStackScreen() {
  return (
    <DexStack.Navigator screenOptions={{ headerShown: false }}>
      <DexStack.Screen name="Dex" component={DexScreen} />
      <DexStack.Screen name="DexToken" component={DexTokenScreen} />
      <DexStack.Screen name="Community" component={CommunityScreen} />
      <DexStack.Screen name="CommunityCreate" component={CommunityCreateScreen} />
      <DexStack.Screen name="Tracker" component={TrackerScreen} />
    </DexStack.Navigator>
  );
}

function NairaStackScreen() {
  return (
    <NairaStack.Navigator screenOptions={{ headerShown: false }}>
      <NairaStack.Screen name="NairaAccount" component={NairaAccountScreen} />
      <NairaStack.Screen name="DepositHistory" component={DepositHistoryScreen} />
      <NairaStack.Screen name="VerifyBvn" component={VerifyBvnScreen} />
    </NairaStack.Navigator>
  );
}

function ActivityStackScreen() {
  return (
    <ActivityStack.Navigator screenOptions={{ headerShown: false }}>
      <ActivityStack.Screen name="ActivityList" component={ActivityScreen} />
      <ActivityStack.Screen name="TransactionReceipt" component={TransactionReceiptScreen} />
      <ActivityStack.Screen name="TransactionDetail" component={TransactionDetailScreen} />
    </ActivityStack.Navigator>
  );
}

function ProfileStackScreen() {
  return (
    <ProfileStack.Navigator screenOptions={{ headerShown: false }}>
      <ProfileStack.Screen name="ProfileHome" component={ProfileScreen} />
      <ProfileStack.Screen name="SecuritySettings" component={SecuritySettingsScreen} />
      <ProfileStack.Screen name="PinSetup" component={PinSetupScreen} />
        <ProfileStack.Screen name="Notifications" component={NotificationsScreen} />
        <ProfileStack.Screen name="TransactionLimits" component={TransactionLimitsScreen} />
        <ProfileStack.Screen name="Referral" component={ReferralScreen} />
      <ProfileStack.Screen name="Ub3Id" component={Ub3IdScreen} />
      <ProfileStack.Screen name="VerifyBvn" component={VerifyBvnScreen} />
      <ProfileStack.Screen name="Support" component={SupportScreen} />
      <ProfileStack.Screen name="SupportAdminChat" component={SupportAdminChatScreen} />
    </ProfileStack.Navigator>
  );
}

export default function MainTabNavigator() {
  const { colors } = useTheme();
  const [dexOn, setDexOn] = useState(false);
  const { user } = useAuth();
  const dexKey = 'dex_on_' + (user ? user.uid : 'guest');
  // The Dex tab shows at once from the last answer saved on the phone, then the server confirms.
  // A slow or failed check never hides it: it is asked again (and again when the app comes back to the front).
  useEffect(() => {
    let alive = true;
    let timer = null;
    let tries = 0;
    loadList(dexKey).then((l) => { if (alive && l && l[0] === true) setDexOn(true); });
    const check = () => {
      clearTimeout(timer);
      getDexStatus().then((s) => {
        if (!alive) return;
        tries = 0;
        const on = !!(s && s.enabled);
        setDexOn(on);
        saveList(dexKey, [on]);
      }).catch(() => {
        if (!alive) return;
        tries += 1;
        if (tries <= 10) timer = setTimeout(check, Math.min(15000, 1500 * tries));
      });
    };
    check();
    const sub = AppState.addEventListener('change', (st) => { if (st === 'active') { tries = 0; check(); } });
    return () => { alive = false; clearTimeout(timer); if (sub && sub.remove) sub.remove(); };
  }, [dexKey]);
  return (
    <Tab.Navigator
        tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        tabBarStyle: { backgroundColor: colors.bgElevated, borderTopColor: colors.border, height: 60, paddingBottom: 8, paddingTop: 6 },
        tabBarActiveTintColor: colors.violetSoft,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tab.Screen
        name="HomeTab" component={HomeStackScreen} options={{ title: 'Wallet',
        tabBarIcon: ({ color, size }) => <Feather name="credit-card" size={size} color={color} /> }}
      />
      <Tab.Screen
        name="SwapTab" component={SwapStackScreen} options={{ title: 'Swap',
        tabBarIcon: ({ color, size }) => <Feather name="repeat" size={size} color={color} /> }}
      />
      {dexOn ? (
        <Tab.Screen
          name="DexTab" component={DexStackScreen} options={{ title: 'Dex',
          tabBarIcon: ({ color, size }) => <Feather name="bar-chart-2" size={size} color={color} /> }}
        />
      ) : null}
      <Tab.Screen
        name="NairaTab" component={NairaStackScreen} options={{ title: 'Naira',
        tabBarIcon: ({ color, size }) => <Feather name="dollar-sign" size={size} color={color} /> }}
      />
      <Tab.Screen
        name="ActivityTab" component={ActivityStackScreen} options={{ title: 'History',
        tabBarIcon: ({ color, size }) => <Feather name="clock" size={size} color={color} /> }}
      />
      <Tab.Screen
        name="ProfileTab" component={ProfileStackScreen} options={{ title: 'Profile',
        tabBarIcon: ({ color, size }) => <Feather name="user" size={size} color={color} /> }}
      />
    </Tab.Navigator>
  );
}
