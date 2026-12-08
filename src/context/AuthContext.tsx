import AsyncStorage from '@react-native-async-storage/async-storage';
import * as AppleAuthentication from 'expo-apple-authentication';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface AuthUser {
  id: string;
  fullName: string;
  email?: string;
  provider: 'apple' | 'local';
  signedInAt: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  appleAuthAvailable: boolean;
  signInWithApple: () => Promise<void>;
  signInLocal: (name?: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AUTH_STORAGE_KEY = '@quan_ly_tra_gop/auth_user_v1';
const APPLE_PROFILE_CACHE_PREFIX = '@quan_ly_tra_gop/apple_profile_';

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [appleAuthAvailable, setAppleAuthAvailable] = useState(false);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      AsyncStorage.getItem(AUTH_STORAGE_KEY),
      AppleAuthentication.isAvailableAsync().catch(() => false),
    ])
      .then(([rawUser, isAvail]) => {
        if (!mounted) return;
        if (rawUser) {
          try {
            setUser(JSON.parse(rawUser) as AuthUser);
          } catch {
            // ignore corrupted auth cache
          }
        }
        setAppleAuthAvailable(Boolean(isAvail));
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const signInWithApple = useCallback(async () => {
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    });

    const profileCacheKey = `${APPLE_PROFILE_CACHE_PREFIX}${credential.user}`;
    let cachedProfile: { fullName?: string; email?: string } = {};
    try {
      const raw = await AsyncStorage.getItem(profileCacheKey);
      if (raw) cachedProfile = JSON.parse(raw);
    } catch {
      // ignore
    }

    const given = credential.fullName?.givenName ?? '';
    const family = credential.fullName?.familyName ?? '';
    const combinedName = `${family} ${given}`.trim();
    const resolvedName = combinedName || cachedProfile.fullName || 'Tài khoản Apple / iCloud';
    const resolvedEmail = credential.email || cachedProfile.email;

    await AsyncStorage.setItem(
      profileCacheKey,
      JSON.stringify({ fullName: resolvedName, email: resolvedEmail })
    );

    const nextUser: AuthUser = {
      id: credential.user,
      fullName: resolvedName,
      email: resolvedEmail,
      provider: 'apple',
      signedInAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
  }, []);

  const signInLocal = useCallback(async (name?: string) => {
    const nextUser: AuthUser = {
      id: 'local_user',
      fullName: name?.trim() || 'Nhân viên kinh doanh',
      provider: 'local',
      signedInAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
  }, []);

  const signOut = useCallback(async () => {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        appleAuthAvailable,
        signInWithApple,
        signInLocal,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
