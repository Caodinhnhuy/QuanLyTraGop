import { LoanContract } from '../types/loan';
import { getContractType, getContractTypeMeta } from './contractType';
import { normalizeSearchText } from './formatters';

/**
 * Evaluates how well a contract matches a search query (accent-insensitive, multi-token,
 * space-tolerant for phone/CCCD/contractCode). Returns 0 when not matched, > 0 when matched.
 */
export function scoreContractMatch(contract: LoanContract, rawQuery: string): number {
  const normalized = normalizeSearchText(rawQuery);
  if (!normalized) return 1;

  const tokens = normalized.split(/\s+/).filter(Boolean);
  const compactQuery = normalized.replace(/\s+/g, '');

  const contractType = getContractType(contract);
  const typeLabel = normalizeSearchText(getContractTypeMeta(contractType).label);
  const code = normalizeSearchText(contract.contractCode);
  const name = normalizeSearchText(contract.customerName);
  const nationalId = normalizeSearchText(contract.nationalId);
  const phone = normalizeSearchText(contract.phone);
  const phoneDigits = contract.phone.replace(/[^\d]/g, '');
  const address = normalizeSearchText(contract.address);
  const product = normalizeSearchText(contract.productName ?? '');
  const scheme = normalizeSearchText(contract.note ?? '');
  const createdDate = normalizeSearchText(contract.createdDate);
  const refs = normalizeSearchText(
    (contract.references ?? [])
      .map((r) => `${r.name} ${r.phone} ${r.relationship}`)
      .join(' ')
  );

  const combined = `${code} ${typeLabel} ${contractType.toLowerCase()} ${name} ${nationalId} ${phone} ${phoneDigits} ${address} ${product} ${scheme} ${createdDate} ${refs}`;

  // Allow compact match for spaced phone numbers or contract codes (e.g. "0932 775 052")
  const compactDigitsMatch =
    compactQuery.length >= 4 &&
    /^\d+$/.test(compactQuery) &&
    (phoneDigits.includes(compactQuery) || nationalId.includes(compactQuery));

  const allTokensMatch = tokens.every((tok) => combined.includes(tok));
  if (!allTokensMatch && !compactDigitsMatch) {
    return 0;
  }

  let score = 10;

  if (code === compactQuery) score += 120;
  else if (code.startsWith(compactQuery)) score += 80;
  else if (code.includes(compactQuery)) score += 50;

  if (name === normalized) score += 100;
  else if (name.startsWith(normalized)) score += 70;
  else if (tokens.every((t) => name.includes(t))) score += 45;

  if (phoneDigits.endsWith(compactQuery) && compactQuery.length >= 4) score += 60;
  else if (phoneDigits.includes(compactQuery) && compactQuery.length >= 3) score += 40;

  if (nationalId.includes(compactQuery) && compactQuery.length >= 4) score += 40;
  if (product && tokens.every((t) => product.includes(t))) score += 20;
  if (scheme && tokens.every((t) => scheme.includes(t))) score += 15;
  if (refs && tokens.every((t) => refs.includes(t))) score += 15;

  return score;
}
