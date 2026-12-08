import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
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

interface ContractsContextValue {
  contracts: LoanContract[];
  loading: boolean;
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
  const [contracts, setContracts] = useState<LoanContract[]>([]);
  const contractsRef = useRef<LoanContract[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    loadContracts()
      .then((data) => {
        if (mounted) {
          contractsRef.current = data;
          setContracts(data);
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
  }, []);

  const persist = useCallback(async (updater: (prev: LoanContract[]) => LoanContract[]) => {
    const next = updater(contractsRef.current);
    contractsRef.current = next;
    setContracts(next);
    await saveContracts(next);
  }, []);

  const addContract = useCallback(
    async (input: ContractFormInput) => {
      const created = createContractFromForm(input);
      await persist((prev) => [created, ...prev]);
      return created;
    },
    [persist]
  );

  const editContract = useCallback(
    async (id: string, input: ContractFormInput, regenerateSchedule: boolean) => {
      await persist((prev) =>
        prev.map((c) =>
          c.id === id ? updateContractFromForm(c, input, regenerateSchedule) : c
        )
      );
    },
    [persist]
  );

  const deleteContract = useCallback(
    async (id: string) => {
      await persist((prev) => prev.filter((c) => c.id !== id));
    },
    [persist]
  );

  const toggleTerm = useCallback(
    async (contractId: string, termNumber: number) => {
      const today = getTodayVnDate();
      await persist((prev) =>
        prev.map((c) => (c.id === contractId ? toggleTermPaid(c, termNumber, today) : c))
      );
    },
    [persist]
  );

  const updateTermPayment = useCallback(
    async (
      contractId: string,
      termNumber: number,
      paidAmount: number,
      paidDate: string,
      paymentNote?: string
    ) => {
      await persist((prev) =>
        prev.map((c) =>
          c.id === contractId
            ? recordTermPayment(c, termNumber, paidAmount, paidDate, paymentNote)
            : c
        )
      );
    },
    [persist]
  );

  const payNextTerm = useCallback(
    async (contractId: string) => {
      const today = getTodayVnDate();
      await persist((prev) =>
        prev.map((c) => (c.id === contractId ? payNextUnpaidTerm(c, today) : c))
      );
    },
    [persist]
  );

  const importContracts = useCallback(
    async (incoming: LoanContract[], mode: 'merge' | 'replace') => {
      if (mode === 'replace') {
        await persist(() => incoming);
        return { added: incoming.length, updated: 0 };
      }

      let added = 0;
      let updated = 0;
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
            next[existingIdx] = { ...item, id: next[existingIdx].id };
            updated += 1;
          } else {
            byCode.set(codeKey, next.length);
            next.push(item);
            addedItems.push(item);
            added += 1;
          }
        }
        return addedItems.length > 0
          ? [...addedItems, ...next.slice(0, next.length - addedItems.length)]
          : next;
      });
      return { added, updated };
    },
    [persist]
  );

  const loadSampleData = useCallback(async () => {
    const demo = buildDemoContracts();
    await persist((prev) => {
      const existingCodes = new Set(prev.map((c) => c.contractCode.toUpperCase()));
      const fresh = demo.filter((d) => !existingCodes.has(d.contractCode.toUpperCase()));
      return [...fresh, ...prev];
    });
  }, [persist]);

  const wipeAllData = useCallback(async () => {
    await clearAllContracts();
    contractsRef.current = [];
    setContracts([]);
  }, []);

  const getContractById = useCallback(
    (id: string) => contracts.find((c) => c.id === id),
    [contracts]
  );

  return (
    <ContractsContext.Provider
      value={{
        contracts,
        loading,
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
