import AsyncStorage from '@react-native-async-storage/async-storage';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { Platform } from 'react-native';
import {
  isValidSupabaseConfig,
  loadSupabaseConfig,
} from '../config/supabaseConfig';
import {
  extractAuthParamsFromUrl,
  getSupabaseClient,
} from '../services/supabaseService';

WebBrowser.maybeCompleteAuthSession();

export interface AuthUser {
  id: string;
  fullName: string;
  email?: string;
  provider: 'google' | 'apple' | 'local';
  signedInAt: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  appleAuthAvailable: boolean;
  isCloudConfigured: boolean;
  refreshCloudConfig: () => Promise<boolean>;
  signInWithGoogle: () => Promise<void>;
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
  const [isCloudConfigured, setIsCloudConfigured] = useState(false);

  const refreshCloudConfig = useCallback(async () => {
    const cfg = await loadSupabaseConfig();
    const ok = isValidSupabaseConfig(cfg);
    setIsCloudConfigured(ok);
    return ok;
  }, []);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      AsyncStorage.getItem(AUTH_STORAGE_KEY),
      Platform.OS === 'ios'
        ? AppleAuthentication.isAvailableAsync().catch(() => false)
        : Promise.resolve(false),
      loadSupabaseConfig(),
    ])
      .then(async ([rawUser, isAvail, cfg]) => {
        if (!mounted) return;
        const cloudOk = isValidSupabaseConfig(cfg);
        setIsCloudConfigured(cloudOk);
        setAppleAuthAvailable(Boolean(isAvail));

        // Prefer live Supabase session if signed into Google
        if (cloudOk) {
          try {
            const client = await getSupabaseClient();
            if (client && Platform.OS === 'web' && typeof window !== 'undefined') {
              const params = extractAuthParamsFromUrl(window.location.href);
              if (params.accessToken && params.refreshToken) {
                await client.auth.setSession({
                  access_token: params.accessToken,
                  refresh_token: params.refreshToken,
                });
                window.history.replaceState({}, '', window.location.pathname);
              } else if (params.code) {
                await client.auth.exchangeCodeForSession(params.code);
                window.history.replaceState({}, '', window.location.pathname);
              }
            }
            const sessionRes = await client?.auth.getSession();
            const supaUser = sessionRes?.data?.session?.user;
            if (supaUser) {
              const authUser: AuthUser = {
                id: supaUser.id,
                fullName:
                  (supaUser.user_metadata?.full_name as string) ||
                  (supaUser.user_metadata?.name as string) ||
                  supaUser.email ||
                  'Tài khoản Google',
                email: supaUser.email ?? undefined,
                provider: 'google',
                signedInAt: new Date().toISOString(),
              };
              await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(authUser));
              if (mounted) setUser(authUser);
              return;
            }
          } catch {
            // fallback to cached user
          }
        }

        if (rawUser) {
          try {
            setUser(JSON.parse(rawUser) as AuthUser);
          } catch {
            // ignore corrupted auth cache
          }
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const client = await getSupabaseClient();
    if (!client) {
      throw new Error('CLOUD_NOT_CONFIGURED');
    }

    const redirectUrl =
      Platform.OS === 'web' && typeof window !== 'undefined'
        ? `${window.location.origin}${window.location.pathname}`
        : Linking.createURL('auth/callback');

    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        skipBrowserRedirect: true,
        queryParams: {
          access_type: 'offline',
          prompt: 'select_account',
        },
      },
    });

    if (error) throw error;
    if (!data?.url) {
      throw new Error('Không tạo được đường dẫn đăng nhập Google.');
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.assign(data.url);
      return;
    }

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);
    if (result.type === 'cancel' || result.type === 'dismiss') {
      throw new Error('AUTH_CANCELED');
    }
    if (result.type !== 'success' || !result.url) {
      throw new Error('Đăng nhập Google chưa hoàn tất.');
    }

    const params = extractAuthParamsFromUrl(result.url);
    if (params.errorDescription) {
      throw new Error(params.errorDescription);
    }

    if (params.accessToken && params.refreshToken) {
      const { error: sessionErr } = await client.auth.setSession({
        access_token: params.accessToken,
        refresh_token: params.refreshToken,
      });
      if (sessionErr) throw sessionErr;
    } else if (params.code) {
      const { error: exchangeErr } = await client.auth.exchangeCodeForSession(
        params.code
      );
      if (exchangeErr) throw exchangeErr;
    } else {
      throw new Error(
        'Không nhận được phiên đăng nhập từ Google. Hãy kiểm tra Redirect URL trong Supabase.'
      );
    }

    const { data: userRes, error: userErr } = await client.auth.getUser();
    if (userErr || !userRes.user) {
      throw userErr ?? new Error('Không lấy được thông tin tài khoản Google.');
    }

    const supaUser = userRes.user;
    const nextUser: AuthUser = {
      id: supaUser.id,
      fullName:
        (supaUser.user_metadata?.full_name as string) ||
        (supaUser.user_metadata?.name as string) ||
        supaUser.email ||
        'Tài khoản Google',
      email: supaUser.email ?? undefined,
      provider: 'google',
      signedInAt: new Date().toISOString(),
    };

    await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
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
    const resolvedName =
      combinedName || cachedProfile.fullName || 'Tài khoản Apple / iCloud';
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
    try {
      const client = await getSupabaseClient();
      await client?.auth.signOut();
    } catch {
      // ignore remote signout errors
    }
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        appleAuthAvailable,
        isCloudConfigured,
        refreshCloudConfig,
        signInWithGoogle,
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
