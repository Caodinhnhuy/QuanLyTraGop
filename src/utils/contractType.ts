import {
  ContractCategoryFilter,
  ContractType,
  LoanContract,
} from '../types/loan';

export interface ContractTypeMeta {
  type: ContractType;
  label: string;
  shortLabel: string;
  badgeText: string;
  badgeBg: string;
  badgeBorder: string;
  badgeTextColor: string;
  accentColor: string;
  iconName: 'phone-portrait-outline' | 'cash-outline';
}

const CONTRACT_TYPE_META: Record<ContractType, ContractTypeMeta> = {
  ED: {
    type: 'ED',
    label: 'Hồ sơ góp',
    shortLabel: 'ED • Góp',
    badgeText: 'Hồ sơ góp',
    badgeBg: '#EAF2FF',
    badgeBorder: '#CBE0FF',
    badgeTextColor: '#0E56D5',
    accentColor: '#0E56D5',
    iconName: 'phone-portrait-outline',
  },
  DL: {
    type: 'DL',
    label: 'Vay tiền mặt',
    shortLabel: 'DL • Tiền mặt',
    badgeText: 'Vay tiền mặt',
    badgeBg: '#F3E8FF',
    badgeBorder: '#DDD6FE',
    badgeTextColor: '#6D28D9',
    accentColor: '#6D28D9',
    iconName: 'cash-outline',
  },
};

/** Detects contract type (ED = installment, DL = cash loan) from code prefix or explicit field. */
export function getContractType(
  contractOrCode: Pick<LoanContract, 'contractCode' | 'contractType'> | string
): ContractType {
  if (typeof contractOrCode === 'string') {
    const upper = contractOrCode.trim().toUpperCase();
    return upper.startsWith('DL') ? 'DL' : 'ED';
  }
  const upper = contractOrCode.contractCode.trim().toUpperCase();
  if (upper.startsWith('DL')) return 'DL';
  if (upper.startsWith('ED')) return 'ED';
  return contractOrCode.contractType ?? 'ED';
}

export function getContractTypeMeta(type: ContractType): ContractTypeMeta {
  return CONTRACT_TYPE_META[type];
}

export function filterContractsByType(
  contracts: LoanContract[],
  category: ContractCategoryFilter
): LoanContract[] {
  if (category === 'all') return contracts;
  return contracts.filter((c) => getContractType(c) === category);
}

export function countContractsByType(contracts: LoanContract[]): {
  all: number;
  ED: number;
  DL: number;
} {
  let ed = 0;
  let dl = 0;
  for (const c of contracts) {
    if (getContractType(c) === 'DL') dl += 1;
    else ed += 1;
  }
  return { all: contracts.length, ED: ed, DL: dl };
}

/** Updates a contract code prefix when toggling between ED and DL in the form. */
export function applyContractTypePrefix(
  rawCode: string,
  targetType: ContractType
): string {
  const trimmed = rawCode.trim().toUpperCase();
  if (!trimmed) return targetType;
  if (trimmed.startsWith('ED') || trimmed.startsWith('DL')) {
    return `${targetType}${trimmed.slice(2)}`;
  }
  return `${targetType}${trimmed}`;
}
