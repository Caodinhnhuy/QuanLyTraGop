import { ContractCategoryFilter, ContractType } from '../types/loan';

export type RootStackParamList = {
  MainTabs: undefined;
  ContractDetail: { contractId: string };
  ContractForm: { contractId?: string; initialType?: ContractType } | undefined;
};

export type MainTabParamList = {
  Overview: undefined;
  Contracts:
    | {
        initialFilter?: 'all' | 'overdue' | 'due_soon' | 'on_track' | 'completed';
        initialType?: ContractCategoryFilter;
      }
    | undefined;
  Reports: undefined;
  DataSync: undefined;
};
