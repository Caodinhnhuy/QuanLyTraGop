export type RootStackParamList = {
  MainTabs: undefined;
  ContractDetail: { contractId: string };
  ContractForm: { contractId?: string } | undefined;
};

export type MainTabParamList = {
  Overview: undefined;
  Contracts: { initialFilter?: 'all' | 'overdue' | 'due_soon' | 'on_track' | 'completed' } | undefined;
  Reports: undefined;
  DataSync: undefined;
};
