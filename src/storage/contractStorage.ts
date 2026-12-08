import AsyncStorage from '@react-native-async-storage/async-storage';
import { LoanContract } from '../types/loan';

const CONTRACTS_STORAGE_KEY = '@quan_ly_tra_gop/contracts_v1';

export async function loadContracts(): Promise<LoanContract[]> {
  const raw = await AsyncStorage.getItem(CONTRACTS_STORAGE_KEY);
  if (!raw) return [];
  const parsed = JSON.parse(raw);
  return Array.isArray(parsed) ? parsed : [];
}

export async function saveContracts(contracts: LoanContract[]): Promise<void> {
  await AsyncStorage.setItem(CONTRACTS_STORAGE_KEY, JSON.stringify(contracts));
}

export async function clearAllContracts(): Promise<void> {
  await AsyncStorage.removeItem(CONTRACTS_STORAGE_KEY);
}
