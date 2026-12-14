import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  deleteCloudContract,
  fetchCloudContracts,
  mergeLocalAndCloudContracts,
  upsertCloudContract,
  upsertCloudContractsBatch,
  wipeCloudContracts,
} from '../services/supabaseService';
import {
  clearAllContracts,
  loadContracts,
  saveContracts,
} from '../storage/contractStorage';
import { ContractFormInput, LoanContract } from '../types/loan';
import { getTodayVnDate } from '../utils/formatters';
import {
  createContractFromForm,
  payNextUnpaidTerm,
  recordTermPayment,
  toggleTermPaid,
  updateContractFromForm,
} from '../utils/installmentEngine';
import { buildDemoContracts } from '../utils/sampleData';
import { useAuth } from './AuthContext';

function extractCloudErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof Error && err.message) return err.message;
  if (err && typeof err === 'object') {
    const anyErr = err as { message?: unknown; code?: unknown; details?: unknown };
    if (typeof anyErr.message === 'string' && anyErr.message) {
      return anyErr.code ? `${anyErr.message} (${String(anyErr.code)})` : anyErr.message;
    }
  }
  return fallback;
}

export type CloudSyncStatus = 'offline' | 'syncing' | 'synced' | 'error';

interface ContractsContextValue {
  contracts: LoanContract[];
  loading: boolean;
  syncStatus: CloudSyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  syncNow: () => Promise<{ ok: boolean; error?: string }>;
  addContract: (input: ContractFormInput) => Promise<LoanContract>;
  editContract: (
    id: string,
    input: ContractFormInput,
    regenerateSchedule: boolean
  ) => Promise<void>;
  deleteContract: (id: string) => Promise<void>;
  toggleTerm: (contractId: string, termNumber: number) => Promise<void>;
  updateTermPayment: (
    contractId: string,
    termNumber: number,
    paidAmount: number,
    paidDate: string,
    paymentNote?: string
  ) => Promise<void>;
  payNextTerm: (contractId: string) => Promise<void>;
  importContracts: (
    incoming: LoanContract[],
    mode: 'merge' | 'replace'
  ) => Promise<{ added: number; updated: number }>;
  loadSampleData: () => Promise<void>;
  wipeAllData: () => Promise<void>;
  getContractById: (id: string) => LoanContract | undefined;
}

const ContractsContext = createContext<ContractsContextValue | null>(null);

export function ContractsProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [contracts, setContracts] = useState<LoanContract[]>([]);
  const contractsRef = useRef<LoanContract[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('offline');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const cloudUserId = user?.provider === 'google' ? user.id : null;

  const syncWithCloud = useCallback(
    async (localList: LoanContract[]): Promise<{ ok: boolean; error?: string }> => {
      if (!cloudUserId) {
        setSyncStatus('offline');
        return { ok: false, error: 'Chưa đăng nhập tài khoản Google.' };
      }
      setSyncStatus('syncing');
      setSyncError(null);
      try {
        const cloudList = await fetchCloudContracts(cloudUserId);
        const { merged, toUpload } = mergeLocalAndCloudContracts(
          localList,
          cloudList
        );
        if (toUpload.length > 0) {
          await upsertCloudContractsBatch(cloudUserId, toUpload);
        }
        contractsRef.current = merged;
        setContracts(merged);
        await saveContracts(merged);
        setSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
        return { ok: true };
      } catch (err) {
        const msg = extractCloudErrorMessage(err, 'Không thể đồng bộ Google Cloud.');
        setSyncStatus('error');
        setSyncError(msg);
        return { ok: false, error: msg };
      }
    },
    [cloudUserId]
  );

  useEffect(() => {
    let mounted = true;
    loadContracts()
      .then(async (localData) => {
        if (!mounted) return;
        contractsRef.current = localData;
        setContracts(localData);
        if (cloudUserId) {
          await syncWithCloud(localData);
        } else {
          setSyncStatus('offline');
        }
      })
      .finally(() => {
        if (mounted) {
          setLoading(false);
        }
      });
    return () => {
      mounted = false;
    };
  }, [cloudUserId, syncWithCloud]);

  const syncNow = useCallback(async () => {
    return await syncWithCloud(contractsRef.current);
  }, [syncWithCloud]);

  const persist = useCallback(
    async (updater: (prev: LoanContract[]) => LoanContract[]) => {
      const next = updater(contractsRef.current);
      contractsRef.current = next;
      setContracts(next);
      await saveContracts(next);
      return next;
    },
    []
  );

  const syncSingleInBackground = useCallback(
    (contract: LoanContract | undefined) => {
      if (!cloudUserId || !contract) return;
      setSyncStatus('syncing');
      upsertCloudContract(cloudUserId, contract)
        .then(() => {
          setSyncStatus('synced');
          setSyncError(null);
          setLastSyncedAt(new Date().toISOString());
        })
        .catch((err) => {
          setSyncStatus('error');
          setSyncError(extractCloudErrorMessage(err, 'Lỗi đồng bộ lên Cloud.'));
        });
    },
    [cloudUserId]
  );

  const addContract = useCallback(
    async (input: ContractFormInput) => {
      const created = createContractFromForm(input);
      await persist((prev) => [created, ...prev]);
      syncSingleInBackground(created);
      return created;
    },
    [persist, syncSingleInBackground]
  );

  const editContract = useCallback(
    async (id: string, input: ContractFormInput, regenerateSchedule: boolean) => {
      const next = await persist((prev) =>
        prev.map((c) =>
          c.id === id ? updateContractFromForm(c, input, regenerateSchedule) : c
        )
      );
      syncSingleInBackground(next.find((c) => c.id === id));
    },
    [persist, syncSingleInBackground]
  );

  const deleteContract = useCallback(
    async (id: string) => {
      await persist((prev) => prev.filter((c) => c.id !== id));
      if (cloudUserId) {
        setSyncStatus('syncing');
        deleteCloudContract(cloudUserId, id)
          .then(() => {
            setSyncStatus('synced');
            setLastSyncedAt(new Date().toISOString());
          })
          .catch((err) => {
            setSyncStatus('error');
            setSyncError(
              err instanceof Error ? err.message : 'Lỗi xoá dữ liệu trên Cloud.'
            );
          });
      }
    },
    [cloudUserId, persist]
  );

  const toggleTerm = useCallback(
    async (contractId: string, termNumber: number) => {
      const today = getTodayVnDate();
      const next = await persist((prev) =>
        prev.map((c) =>
          c.id === contractId ? toggleTermPaid(c, termNumber, today) : c
        )
      );
      syncSingleInBackground(next.find((c) => c.id === contractId));
    },
    [persist, syncSingleInBackground]
  );

  const updateTermPayment = useCallback(
    async (
      contractId: string,
      termNumber: number,
      paidAmount: number,
      paidDate: string,
      paymentNote?: string
    ) => {
      const next = await persist((prev) =>
        prev.map((c) =>
          c.id === contractId
            ? recordTermPayment(c, termNumber, paidAmount, paidDate, paymentNote)
            : c
        )
      );
      syncSingleInBackground(next.find((c) => c.id === contractId));
    },
    [persist, syncSingleInBackground]
  );

  const payNextTerm = useCallback(
    async (contractId: string) => {
      const today = getTodayVnDate();
      const next = await persist((prev) =>
        prev.map((c) =>
          c.id === contractId ? payNextUnpaidTerm(c, today) : c
        )
      );
      syncSingleInBackground(next.find((c) => c.id === contractId));
    },
    [persist, syncSingleInBackground]
  );

  const importContracts = useCallback(
    async (incoming: LoanContract[], mode: 'merge' | 'replace') => {
      if (mode === 'replace') {
        await persist(() => incoming);
        if (cloudUserId) {
          setSyncStatus('syncing');
          wipeCloudContracts(cloudUserId)
            .then(() => upsertCloudContractsBatch(cloudUserId, incoming))
            .then(() => {
              setSyncStatus('synced');
              setLastSyncedAt(new Date().toISOString());
            })
            .catch(() => setSyncStatus('error'));
        }
        return { added: incoming.length, updated: 0 };
      }

      let added = 0;
      let updated = 0;
      const touched: LoanContract[] = [];

      await persist((prev) => {
        const byCode = new Map<string, number>();
        const next = [...prev];
        prev.forEach((c, idx) => {
          byCode.set(c.contractCode.trim().toUpperCase(), idx);
        });

        const addedItems: LoanContract[] = [];
        for (const item of incoming) {
          const codeKey = item.contractCode.trim().toUpperCase();
          const existingIdx = byCode.get(codeKey);
          if (existingIdx !== undefined) {
            const mergedItem = { ...item, id: next[existingIdx].id };
            next[existingIdx] = mergedItem;
            touched.push(mergedItem);
            updated += 1;
          } else {
            byCode.set(codeKey, next.length);
            next.push(item);
            addedItems.push(item);
            touched.push(item);
            added += 1;
          }
        }
        return addedItems.length > 0
          ? [...addedItems, ...next.slice(0, next.length - addedItems.length)]
          : next;
      });

      if (cloudUserId && touched.length > 0) {
        setSyncStatus('syncing');
        upsertCloudContractsBatch(cloudUserId, touched)
          .then(() => {
            setSyncStatus('synced');
            setLastSyncedAt(new Date().toISOString());
          })
          .catch(() => setSyncStatus('error'));
      }

      return { added, updated };
    },
    [cloudUserId, persist]
  );

  const loadSampleData = useCallback(async () => {
    const demo = buildDemoContracts();
    let inserted: LoanContract[] = [];
    await persist((prev) => {
      const existingCodes = new Set(
        prev.map((c) => c.contractCode.toUpperCase())
      );
      inserted = demo.filter(
        (d) => !existingCodes.has(d.contractCode.toUpperCase())
      );
      return [...inserted, ...prev];
    });
    if (cloudUserId && inserted.length > 0) {
      upsertCloudContractsBatch(cloudUserId, inserted).catch(() => {});
    }
  }, [cloudUserId, persist]);

  const wipeAllData = useCallback(async () => {
    await clearAllContracts();
    contractsRef.current = [];
    setContracts([]);
    if (cloudUserId) {
      wipeCloudContracts(cloudUserId).catch(() => {});
    }
  }, [cloudUserId]);

  const getContractById = useCallback(
    (id: string) => contracts.find((c) => c.id === id),
    [contracts]
  );

  return (
    <ContractsContext.Provider
      value={{
        contracts,
        loading,
        syncStatus,
        syncError,
        lastSyncedAt,
        syncNow,
        addContract,
        editContract,
        deleteContract,
        toggleTerm,
        updateTermPayment,
        payNextTerm,
        importContracts,
        loadSampleData,
        wipeAllData,
        getContractById,
      }}
    >
      {children}
    </ContractsContext.Provider>
  );
}

export function useContracts(): ContractsContextValue {
  const ctx = useContext(ContractsContext);
  if (!ctx) {
    throw new Error('useContracts must be used inside ContractsProvider');
  }
  return ctx;
}
