import AsyncStorage from '@react-native-async-storage/async-storage';

export interface SupabaseRuntimeConfig {
  url: string;
  anonKey: string;
}

const CONFIG_STORAGE_KEY = '@quan_ly_tra_gop/supabase_config_v1';

export const DEFAULT_SUPABASE_URL =
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'https://bqzrqjyafqhmejmtszni.supabase.co';
export const DEFAULT_SUPABASE_ANON_KEY =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  'sb_publishable_VUFhwqHl-bF21JA4gpwf7w_PlR6Rkfp';

export function normalizeSupabaseUrl(rawUrl: string): string {
  return rawUrl
    .trim()
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
}

export async function loadSupabaseConfig(): Promise<SupabaseRuntimeConfig> {
  try {
    const raw = await AsyncStorage.getItem(CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SupabaseRuntimeConfig>;
      const savedUrl = normalizeSupabaseUrl(parsed.url ?? '');
      const savedKey = (parsed.anonKey ?? '').trim();
      if (savedUrl && savedKey) {
        return { url: savedUrl, anonKey: savedKey };
      }
    }
  } catch {
    // ignore storage read error
  }

  return {
    url: normalizeSupabaseUrl(DEFAULT_SUPABASE_URL),
    anonKey: DEFAULT_SUPABASE_ANON_KEY.trim(),
  };
}

export async function saveSupabaseConfig(
  config: SupabaseRuntimeConfig
): Promise<void> {
  await AsyncStorage.setItem(
    CONFIG_STORAGE_KEY,
    JSON.stringify({
      url: normalizeSupabaseUrl(config.url),
      anonKey: config.anonKey.trim(),
    })
  );
}

export function isValidSupabaseConfig(config: SupabaseRuntimeConfig): boolean {
  return (
    config.url.startsWith('https://') &&
    config.url.includes('.') &&
    config.anonKey.length > 20
  );
}
