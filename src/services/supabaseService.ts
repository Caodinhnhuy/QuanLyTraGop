import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  isValidSupabaseConfig,
  loadSupabaseConfig,
} from '../config/supabaseConfig';
import { LoanContract } from '../types/loan';

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
  const cfg = await loadSupabaseConfig();
  if (!isValidSupabaseConfig(cfg)) {
    return null;
  }
  const key = `${cfg.url}|${cfg.anonKey}`;
  if (cachedClient && cachedKey === key) {
    return cachedClient;
  }

  cachedClient = createClient(cfg.url, cfg.anonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
  cachedKey = key;
  return cachedClient;
}

export function resetSupabaseClientCache(): void {
  cachedClient = null;
  cachedKey = '';
}

export function extractAuthParamsFromUrl(url: string): {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
  errorDescription?: string;
} {
  const result: {
    accessToken?: string;
    refreshToken?: string;
    code?: string;
    errorDescription?: string;
  } = {};

  const parseSegment = (segment: string) => {
    if (!segment) return;
    for (const pair of segment.split('&')) {
      const eqIdx = pair.indexOf('=');
      if (eqIdx === -1) continue;
      const k = decodeURIComponent(pair.slice(0, eqIdx));
      const v = decodeURIComponent(pair.slice(eqIdx + 1));
      if (k === 'access_token') result.accessToken = v;
      else if (k === 'refresh_token') result.refreshToken = v;
      else if (k === 'code') result.code = v;
      else if (k === 'error_description') result.errorDescription = v;
    }
  };

  const hashIdx = url.indexOf('#');
  if (hashIdx !== -1) {
    parseSegment(url.slice(hashIdx + 1));
  }
  const queryStart = url.indexOf('?');
  if (queryStart !== -1) {
    const queryEnd = hashIdx !== -1 && hashIdx > queryStart ? hashIdx : url.length;
    parseSegment(url.slice(queryStart + 1, queryEnd));
  }

  return result;
}

export async function fetchCloudContracts(userId: string): Promise<LoanContract[]> {
  const client = await getSupabaseClient();
  if (!client) throw new Error('Chưa cấu hình Cloud Supabase.');

  const { data, error } = await client
    .from('loan_contracts')
    .select('data')
    .eq('user_id', userId);

  if (error) throw error;
  return (data ?? [])
    .map((row: { data: LoanContract }) => row.data)
    .filter(Boolean);
}

export async function upsertCloudContract(
  userId: string,
  contract: LoanContract
): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;

  const { error } = await client.from('loan_contracts').upsert(
    {
      id: contract.id,
      user_id: userId,
      contract_code: contract.contractCode,
      data: contract,
      updated_at: contract.updatedAt || new Date().toISOString(),
    },
    { onConflict: 'user_id,id' }
  );

  if (error) throw error;
}

export async function upsertCloudContractsBatch(
  userId: string,
  contracts: LoanContract[]
): Promise<void> {
  if (contracts.length === 0) return;
  const client = await getSupabaseClient();
  if (!client) return;

  const rows = contracts.map((c) => ({
    id: c.id,
    user_id: userId,
    contract_code: c.contractCode,
    data: c,
    updated_at: c.updatedAt || new Date().toISOString(),
  }));

  const { error } = await client
    .from('loan_contracts')
    .upsert(rows, { onConflict: 'user_id,id' });

  if (error) throw error;
}

export async function deleteCloudContract(
  userId: string,
  contractId: string
): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;

  const { error } = await client
    .from('loan_contracts')
    .delete()
    .eq('user_id', userId)
    .eq('id', contractId);

  if (error) throw error;
}

export async function wipeCloudContracts(userId: string): Promise<void> {
  const client = await getSupabaseClient();
  if (!client) return;

  const { error } = await client
    .from('loan_contracts')
    .delete()
    .eq('user_id', userId);

  if (error) throw error;
}

/**
 * Merges local and cloud contracts, keeping the newest updatedAt version per contract id.
 */
export function mergeLocalAndCloudContracts(
  local: LoanContract[],
  cloud: LoanContract[]
): { merged: LoanContract[]; toUpload: LoanContract[] } {
  const map = new Map<string, LoanContract>();
  for (const item of cloud) {
    map.set(item.id, item);
  }

  const toUpload: LoanContract[] = [];
  for (const loc of local) {
    const existing = map.get(loc.id);
    if (!existing) {
      map.set(loc.id, loc);
      toUpload.push(loc);
    } else {
      const tLoc = Date.parse(loc.updatedAt || '0');
      const tCloud = Date.parse(existing.updatedAt || '0');
      if (tLoc > tCloud) {
        map.set(loc.id, loc);
        toUpload.push(loc);
      }
    }
  }

  const merged = Array.from(map.values()).sort(
    (a, b) => Date.parse(b.updatedAt || '0') - Date.parse(a.updatedAt || '0')
  );

  return { merged, toUpload };
}
