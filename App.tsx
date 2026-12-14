import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ContractsProvider } from './src/context/ContractsContext';
import { MainTabParamList, RootStackParamList } from './src/navigation/types';
import { ContractDetailScreen } from './src/screens/ContractDetailScreen';
import { ContractFormScreen } from './src/screens/ContractFormScreen';
import { ContractsScreen } from './src/screens/ContractsScreen';
import { DataSyncScreen } from './src/screens/DataSyncScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { OverviewScreen } from './src/screens/OverviewScreen';
import { Colors } from './src/theme/colors';
import { WebAlertHost } from './src/utils/appAlert';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.textTertiary,
        tabBarStyle: {
          backgroundColor: Colors.card,
          borderTopColor: Colors.cardBorder,
          shadowColor: '#250910',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.05,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontWeight: '600',
          fontSize: 11,
        },
        tabBarIcon: ({ color, size, focused }) => {
          let name: keyof typeof Ionicons.glyphMap = 'home-outline';
          if (route.name === 'Overview') {
            name = focused ? 'pie-chart' : 'pie-chart-outline';
          } else if (route.name === 'Contracts') {
            name = focused ? 'folder-open' : 'folder-open-outline';
          } else if (route.name === 'DataSync') {
            name = focused ? 'document-text' : 'document-text-outline';
          }
          return <Ionicons name={name} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="Overview"
        component={OverviewScreen}
        options={{ title: 'Tổng quan' }}
      />
      <Tab.Screen
        name="Contracts"
        component={ContractsScreen}
        options={{ title: 'Hồ sơ' }}
      />
      <Tab.Screen
        name="DataSync"
        component={DataSyncScreen}
        options={{ title: 'Excel' }}
      />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          alignItems: 'center',
          backgroundColor: Colors.primaryHero,
        }}
      >
        <ActivityIndicator size="large" color={Colors.goldAccent} />
      </View>
    );
  }

  if (!user) {
    return (
      <>
        <StatusBar style="light" />
        <LoginScreen />
      </>
    );
  }

  return (
    <ContractsProvider>
      <NavigationContainer>
        <StatusBar style="dark" />
        <Stack.Navigator
          screenOptions={{
            headerBackTitle: 'Quay lại',
            headerTintColor: Colors.primary,
            headerStyle: { backgroundColor: Colors.card },
            headerTitleStyle: { color: Colors.textPrimary, fontWeight: '700' },
          }}
        >
          <Stack.Screen
            name="MainTabs"
            component={MainTabs}
            options={{ headerShown: false }}
          />
          <Stack.Screen
            name="ContractDetail"
            component={ContractDetailScreen}
            options={{ title: 'Chi tiết hồ sơ' }}
          />
          <Stack.Screen
            name="ContractForm"
            component={ContractFormScreen}
            options={{ presentation: 'modal', title: 'Hồ sơ trả góp' }}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </ContractsProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <RootNavigator />
        <WebAlertHost />
      </AuthProvider>
    </SafeAreaProvider>
  );
}
