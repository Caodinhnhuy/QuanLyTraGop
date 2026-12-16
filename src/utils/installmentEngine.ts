import {
  ContractFormInput,
  ContractOverallStatus,
  ContractSummary,
  InstallmentTerm,
  LoanContract,
  TermStatus,
} from '../types/loan';
import { getContractType } from './contractType';
import {
  addMonthsClamped,
  compareVnDates,
  diffVnDays,
  getTodayVnDate,
} from './formatters';

export const DUE_SOON_WINDOW_DAYS = 5;

export interface InstallmentQuote {
  loanPrincipal: number;
  documentFee: number;
  insuranceFee: number;
  totalFees: number;
  interestBase: number;
  monthlyInterest: number;
  totalInterest: number;
  totalPayable: number;
  amountPerTerm: number;
}

/**
 * Calculates fixed-term installment breakdown including loan principal,
 * document fee, insurance fee, and monthly flat interest rate.
 */
export function calculateInstallmentQuote(params: {
  loanPrincipal: number;
  documentFee?: number;
  insuranceFee?: number;
  interestRateMonthly?: number;
  totalTerms: number;
  feeInPrincipal?: boolean;
}): InstallmentQuote {
  const safePrincipal = Math.max(0, Math.round(params.loanPrincipal));
  const documentFee = Math.max(0, Math.round(params.documentFee ?? 0));
  const insuranceFee = Math.max(0, Math.round(params.insuranceFee ?? 0));
  const totalFees = documentFee + insuranceFee;
  const rate = Math.max(0, params.interestRateMonthly ?? 0);
  const safeTerms = Math.max(1, Math.round(params.totalTerms));
  const feeInPrincipal = params.feeInPrincipal ?? true;

  const interestBase = feeInPrincipal ? safePrincipal + totalFees : safePrincipal;
  const monthlyInterest = Math.round(interestBase * (rate / 100));
  const totalInterest = monthlyInterest * safeTerms;
  const totalPayable = safePrincipal + totalFees + totalInterest;
  const amountPerTerm = Math.round(totalPayable / safeTerms);

  return {
    loanPrincipal: safePrincipal,
    documentFee,
    insuranceFee,
    totalFees,
    interestBase,
    monthlyInterest,
    totalInterest,
    totalPayable,
    amountPerTerm,
  };
}

export function generateId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `hd_${Date.now()}_${rand}`;
}

export function resolveTermStatus(expectedAmount: number, paidAmount: number): TermStatus {
  if (expectedAmount <= 0 || paidAmount >= expectedAmount) {
    return 'paid';
  }
  if (paidAmount > 0) {
    return 'partial';
  }
  return 'unpaid';
}

/**
 * Builds an array of installment terms for a fixed-term installment contract.
 * Adjusts the final term for rounding remainders so total expected equals totalAmount.
 */
export function generateInstallments(params: {
  totalAmount: number;
  totalTerms: number;
  amountPerTerm: number;
  firstDueDate: string;
  prePaidTermsCount?: number;
  existingInstallments?: InstallmentTerm[];
}): InstallmentTerm[] {
  const {
    totalAmount,
    totalTerms,
    amountPerTerm,
    firstDueDate,
    prePaidTermsCount = 0,
    existingInstallments = [],
  } = params;

  const safeTerms = Math.max(1, Math.min(120, Math.round(totalTerms)));
  const safeTotal = Math.max(0, Math.round(totalAmount));
  const safePerTerm = Math.max(0, Math.round(amountPerTerm));

  const existingByTerm = new Map<number, InstallmentTerm>();
  for (const t of existingInstallments) {
    existingByTerm.set(t.termNumber, t);
  }

  const terms: InstallmentTerm[] = [];
  let allocated = 0;

  for (let i = 1; i <= safeTerms; i++) {
    const dueDate = addMonthsClamped(firstDueDate, i - 1);
    let expectedAmount = safePerTerm;

    if (i === safeTerms && safeTotal > 0) {
      const remainder = safeTotal - allocated;
      if (remainder >= 0) {
        expectedAmount = remainder;
      }
    }
    allocated += expectedAmount;

    const prev = existingByTerm.get(i);
    if (prev) {
      const clampedPaid = Math.min(prev.paidAmount, expectedAmount);
      const status = resolveTermStatus(expectedAmount, clampedPaid);
      terms.push({
        termNumber: i,
        dueDate,
        expectedAmount,
        paidAmount: clampedPaid,
        status,
        paidDate: status === 'unpaid' ? null : prev.paidDate,
        paymentNote: prev.paymentNote,
      });
    } else if (i <= prePaidTermsCount) {
      terms.push({
        termNumber: i,
        dueDate,
        expectedAmount,
        paidAmount: expectedAmount,
        status: 'paid',
        paidDate: dueDate,
      });
    } else {
      terms.push({
        termNumber: i,
        dueDate,
        expectedAmount,
        paidAmount: 0,
        status: 'unpaid',
        paidDate: null,
      });
    }
  }

  return terms;
}

function extractFinancialFields(input: ContractFormInput) {
  const cleanedRefs = (input.references ?? [])
    .map((r) => ({
      name: r.name.trim(),
      phone: r.phone.trim(),
      relationship: r.relationship.trim(),
    }))
    .filter((r) => r.name || r.phone || r.relationship);

  return {
    references: cleanedRefs.length > 0 ? cleanedRefs : undefined,
    productName: input.productName?.trim() || undefined,
    productPrice:
      input.productPrice && input.productPrice > 0
        ? Math.round(input.productPrice)
        : undefined,
    downPayment:
      input.downPayment && input.downPayment > 0
        ? Math.round(input.downPayment)
        : undefined,
    loanPrincipal:
      input.loanPrincipal && input.loanPrincipal > 0
        ? Math.round(input.loanPrincipal)
        : undefined,
    interestRateMonthly:
      input.interestRateMonthly !== undefined && input.interestRateMonthly > 0
        ? input.interestRateMonthly
        : undefined,
    documentFee:
      input.documentFee && input.documentFee > 0
        ? Math.round(input.documentFee)
        : undefined,
    insuranceFee:
      input.insuranceFee && input.insuranceFee > 0
        ? Math.round(input.insuranceFee)
        : undefined,
    feeInPrincipal: input.feeInPrincipal ?? true,
    totalInterestAmount:
      input.totalInterestAmount && input.totalInterestAmount > 0
        ? Math.round(input.totalInterestAmount)
        : undefined,
  };
}

export function createContractFromForm(input: ContractFormInput): LoanContract {
  const installments = generateInstallments({
    totalAmount: input.totalAmount,
    totalTerms: input.totalTerms,
    amountPerTerm: input.amountPerTerm,
    firstDueDate: input.firstDueDate,
  });

  const normalizedCode = input.contractCode.trim().toUpperCase();
  const resolvedType =
    normalizedCode.startsWith('DL')
      ? 'DL'
      : normalizedCode.startsWith('ED')
        ? 'ED'
        : input.contractType ?? getContractType(normalizedCode);

  return {
    id: generateId(),
    createdDate: input.createdDate.trim(),
    contractCode: normalizedCode,
    contractType: resolvedType,
    customerName: input.customerName.trim(),
    gender: input.gender,
    nationalId: input.nationalId.trim(),
    phone: input.phone.trim(),
    address: input.address.trim(),
    note: input.note?.trim() || undefined,
    ...extractFinancialFields(input),
    totalAmount: Math.max(0, Math.round(input.totalAmount)),
    totalTerms: Math.max(1, Math.round(input.totalTerms)),
    amountPerTerm: Math.max(0, Math.round(input.amountPerTerm)),
    firstDueDate: input.firstDueDate.trim(),
    installments,
    updatedAt: new Date().toISOString(),
  };
}

export function updateContractFromForm(
  existing: LoanContract,
  input: ContractFormInput,
  regenerateSchedule: boolean
): LoanContract {
  const installments = regenerateSchedule
    ? generateInstallments({
        totalAmount: input.totalAmount,
        totalTerms: input.totalTerms,
        amountPerTerm: input.amountPerTerm,
        firstDueDate: input.firstDueDate,
        existingInstallments: existing.installments,
      })
    : existing.installments;

  const normalizedCode = input.contractCode.trim().toUpperCase();
  const resolvedType =
    normalizedCode.startsWith('DL')
      ? 'DL'
      : normalizedCode.startsWith('ED')
        ? 'ED'
        : input.contractType ?? getContractType(normalizedCode);

  return {
    ...existing,
    createdDate: input.createdDate.trim(),
    contractCode: normalizedCode,
    contractType: resolvedType,
    customerName: input.customerName.trim(),
    gender: input.gender,
    nationalId: input.nationalId.trim(),
    phone: input.phone.trim(),
    address: input.address.trim(),
    note: input.note?.trim() || undefined,
    ...extractFinancialFields(input),
    totalAmount: Math.max(0, Math.round(input.totalAmount)),
    totalTerms: Math.max(1, Math.round(input.totalTerms)),
    amountPerTerm: Math.max(0, Math.round(input.amountPerTerm)),
    firstDueDate: input.firstDueDate.trim(),
    installments,
    updatedAt: new Date().toISOString(),
  };
}

export function computeContractSummary(
  contract: LoanContract,
  todayVnDate: string = getTodayVnDate()
): ContractSummary {
  let totalExpected = 0;
  let totalPaid = 0;
  let paidTermsCount = 0;
  let partialTermsCount = 0;
  const overdueTerms: InstallmentTerm[] = [];
  const dueSoonTerms: InstallmentTerm[] = [];
  let overdueAmount = 0;
  let nextDueTerm: InstallmentTerm | null = null;

  for (const term of contract.installments) {
    totalExpected += term.expectedAmount;
    totalPaid += term.paidAmount;

    if (term.status === 'paid') {
      paidTermsCount += 1;
      continue;
    }

    if (term.status === 'partial') {
      partialTermsCount += 1;
    }

    if (!nextDueTerm) {
      nextDueTerm = term;
    }

    const daysUntilDue = diffVnDays(todayVnDate, term.dueDate);
    if (daysUntilDue < 0) {
      overdueTerms.push(term);
      overdueAmount += Math.max(0, term.expectedAmount - term.paidAmount);
    } else if (daysUntilDue <= DUE_SOON_WINDOW_DAYS) {
      dueSoonTerms.push(term);
    }
  }

  const remainingAmount = Math.max(0, totalExpected - totalPaid);
  let overallStatus: ContractOverallStatus = 'on_track';

  if (contract.installments.length > 0 && paidTermsCount === contract.installments.length) {
    overallStatus = 'completed';
  } else if (overdueTerms.length > 0) {
    overallStatus = 'overdue';
  } else if (dueSoonTerms.length > 0) {
    overallStatus = 'due_soon';
  }

  const progressRatio = totalExpected > 0 ? Math.min(1, totalPaid / totalExpected) : 0;

  return {
    totalExpected,
    totalPaid,
    remainingAmount,
    paidTermsCount,
    partialTermsCount,
    totalTerms: contract.installments.length,
    overdueTerms,
    overdueAmount,
    dueSoonTerms,
    nextDueTerm,
    overallStatus,
    progressRatio,
  };
}

export function toggleTermPaid(
  contract: LoanContract,
  termNumber: number,
  todayVnDate: string = getTodayVnDate()
): LoanContract {
  const updatedInstallments = contract.installments.map((term) => {
    if (term.termNumber !== termNumber) return term;
    if (term.status === 'paid') {
      return {
        ...term,
        paidAmount: 0,
        status: 'unpaid' as TermStatus,
        paidDate: null,
      };
    }
    return {
      ...term,
      paidAmount: term.expectedAmount,
      status: 'paid' as TermStatus,
      paidDate: todayVnDate,
    };
  });

  return {
    ...contract,
    installments: updatedInstallments,
    updatedAt: new Date().toISOString(),
  };
}

export function recordTermPayment(
  contract: LoanContract,
  termNumber: number,
  paidAmount: number,
  paidDate: string,
  paymentNote?: string
): LoanContract {
  const updatedInstallments = contract.installments.map((term) => {
    if (term.termNumber !== termNumber) return term;
    const clamped = Math.max(0, Math.min(term.expectedAmount, Math.round(paidAmount)));
    const status = resolveTermStatus(term.expectedAmount, clamped);
    return {
      ...term,
      paidAmount: clamped,
      status,
      paidDate: status === 'unpaid' ? null : paidDate,
      paymentNote: paymentNote?.trim() || undefined,
    };
  });

  return {
    ...contract,
    installments: updatedInstallments,
    updatedAt: new Date().toISOString(),
  };
}

export function payNextUnpaidTerm(
  contract: LoanContract,
  todayVnDate: string = getTodayVnDate()
): LoanContract {
  const next = contract.installments.find((t) => t.status !== 'paid');
  if (!next) return contract;
  return toggleTermPaid(contract, next.termNumber, todayVnDate);
}

/**
 * Sorts contracts so urgent ones (overdue first, then due soon, then active, then completed) appear on top.
 */
export function sortContractsByUrgency(
  contracts: LoanContract[],
  todayVnDate: string = getTodayVnDate()
): LoanContract[] {
  const priority: Record<ContractOverallStatus, number> = {
    overdue: 0,
    due_soon: 1,
    on_track: 2,
    completed: 3,
  };

  return [...contracts].sort((a, b) => {
    const sa = computeContractSummary(a, todayVnDate);
    const sb = computeContractSummary(b, todayVnDate);
    const diffP = priority[sa.overallStatus] - priority[sb.overallStatus];
    if (diffP !== 0) return diffP;

    if (sa.nextDueTerm && sb.nextDueTerm) {
      return compareVnDates(sa.nextDueTerm.dueDate, sb.nextDueTerm.dueDate);
    }
    return compareVnDates(b.createdDate, a.createdDate);
  });
}
