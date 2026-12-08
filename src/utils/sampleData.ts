import { LoanContract } from '../types/loan';
import { addMonthsClamped, getTodayVnDate } from './formatters';
import { generateInstallments, toggleTermPaid } from './installmentEngine';

/**
 * Creates realistic sample contracts modeled after the user's Excel layout
 * so the user can test overdue, due-soon, on-track, and completed states immediately.
 */
export function buildDemoContracts(): LoanContract[] {
  const today = getTodayVnDate();
  const threeMonthsAgo = addMonthsClamped(today, -3);
  const twoMonthsAgo = addMonthsClamped(today, -2);
  const oneMonthAgo = addMonthsClamped(today, -1);

  const overdueContract: LoanContract = {
    id: 'demo_1',
    createdDate: threeMonthsAgo,
    contractCode: 'ED041965044',
    customerName: 'Nguyễn Thị Như Huệ',
    gender: 'Nữ',
    nationalId: '068197008360',
    phone: '0919910079 - 0862993153',
    address: '244 Thái Phiên, P.12 - Đà Lạt, Tỉnh Lâm Đồng',
    productName: 'APPLE IPHONE LIKE NEW',
    productPrice: 13500000,
    downPayment: 8000000,
    loanPrincipal: 5500000,
    interestRateMonthly: 2.66,
    documentFee: 0,
    insuranceFee: 295000,
    feeInPrincipal: true,
    totalInterestAmount: 1387323,
    note: 'Góp 9 tháng - có bảo hiểm',
    references: [
      {
        name: 'CHẾ THỊ TÂM',
        phone: '0942883260',
        relationship: 'Mẹ',
      },
      {
        name: 'NGUYỄN THỊ HOÀI THƯƠNG',
        phone: '0949868534',
        relationship: 'Họ hàng - Anh/chị/em ruột',
      },
    ],
    totalAmount: 7182000,
    totalTerms: 9,
    amountPerTerm: 798000,
    firstDueDate: addMonthsClamped(threeMonthsAgo, 1),
    installments: generateInstallments({
      totalAmount: 7182000,
      totalTerms: 9,
      amountPerTerm: 798000,
      firstDueDate: addMonthsClamped(threeMonthsAgo, 1),
      prePaidTermsCount: 1, // Kỳ 2, 3 quá hạn
    }),
    updatedAt: new Date().toISOString(),
  };

  const dueSoonContract: LoanContract = {
    id: 'demo_2',
    createdDate: oneMonthAgo,
    contractCode: 'ED041989375',
    customerName: 'Huỳnh Nhật Hưng',
    gender: 'Nam',
    nationalId: '068097011101',
    phone: '0938795979',
    address: '49/8a Phạm Hồng Thái, P. Xuân Hương - Đà Lạt',
    totalAmount: 15000000,
    totalTerms: 6,
    amountPerTerm: 2500000,
    firstDueDate: today, // Đến hạn hôm nay
    installments: generateInstallments({
      totalAmount: 15000000,
      totalTerms: 6,
      amountPerTerm: 2500000,
      firstDueDate: today,
    }),
    updatedAt: new Date().toISOString(),
  };

  const onTrackContract: LoanContract = {
    id: 'demo_3',
    createdDate: twoMonthsAgo,
    contractCode: 'ED042008595',
    customerName: 'Hồ Lê Bảo Trân',
    gender: 'Nữ',
    nationalId: '068302013029',
    phone: '0937924087',
    address: '11/3A Ngô Quyền, Phường 6 - Đà Lạt, Tỉnh Lâm Đồng',
    totalAmount: 18000000,
    totalTerms: 9,
    amountPerTerm: 2000000,
    firstDueDate: addMonthsClamped(twoMonthsAgo, 1),
    installments: generateInstallments({
      totalAmount: 18000000,
      totalTerms: 9,
      amountPerTerm: 2000000,
      firstDueDate: addMonthsClamped(twoMonthsAgo, 1),
      prePaidTermsCount: 2,
    }),
    updatedAt: new Date().toISOString(),
  };

  let completedContract: LoanContract = {
    id: 'demo_4',
    createdDate: addMonthsClamped(today, -4),
    contractCode: 'ED042046007',
    customerName: 'Nguyễn Huy Phương',
    gender: 'Nam',
    nationalId: '038077013020',
    phone: '0396267225',
    address: '79/5 Đông Tĩnh, Phường Lâm Viên - Đà Lạt',
    totalAmount: 6000000,
    totalTerms: 3,
    amountPerTerm: 2000000,
    firstDueDate: addMonthsClamped(today, -3),
    installments: generateInstallments({
      totalAmount: 6000000,
      totalTerms: 3,
      amountPerTerm: 2000000,
      firstDueDate: addMonthsClamped(today, -3),
    }),
    updatedAt: new Date().toISOString(),
  };
  for (let i = 1; i <= 3; i++) {
    completedContract = toggleTermPaid(completedContract, i, today);
  }

  return [overdueContract, dueSoonContract, onTrackContract, completedContract];
}
