export type Gender = 'Nam' | 'Nữ' | 'Khác';

export type ContractType = 'ED' | 'DL';

export type ContractCategoryFilter = 'all' | ContractType;

export type TermStatus = 'unpaid' | 'partial' | 'paid';

export type ContractOverallStatus = 'completed' | 'overdue' | 'due_soon' | 'on_track';

export interface ReferencePerson {
  name: string;
  phone: string;
  relationship: string;
}

export interface InstallmentTerm {
  termNumber: number;
  dueDate: string; // DD/MM/YYYY
  expectedAmount: number;
  paidAmount: number;
  status: TermStatus;
  paidDate: string | null; // DD/MM/YYYY
  paymentNote?: string;
}

export interface LoanContract {
  id: string;
  createdDate: string; // NGÀY LÊN HỒ SƠ (DD/MM/YYYY)
  contractCode: string; // MÃ HĐ (vd: ED041965044 hoặc DL...)
  contractType?: ContractType; // ED: Hồ sơ góp | DL: Vay tiền mặt
  customerName: string; // TÊN KHÁCH HÀNG
  gender: Gender; // Giới tính
  nationalId: string; // CCCD/ CMND (luôn giữ dạng chuỗi để không mất số 0 đầu)
  phone: string; // Số điện thoại (có thể chứa nhiều số, vd: 0919910079 - 0862993153)
  address: string; // Địa chỉ
  note?: string; // Ghi chú thêm
  references?: ReferencePerson[]; // Người tham chiếu (1, 2...)

  // Thông tin sản phẩm & khoản vay (tuỳ chọn / mở rộng)
  productName?: string; // Tên hàng hóa (vd: APPLE IPHONE LIKE NEW)
  productPrice?: number; // Tổng giá trị hàng hóa
  downPayment?: number; // Số tiền trả trước
  loanPrincipal?: number; // Số tiền vay gốc (Giá SP - Trả trước)
  interestRateMonthly?: number; // Lãi suất %/tháng (vd: 2.66)
  documentFee?: number; // Phí hồ sơ (VNĐ)
  insuranceFee?: number; // Phí bảo hiểm (VNĐ)
  feeInPrincipal?: boolean; // Cộng phí hồ sơ + bảo hiểm vào gốc tính lãi
  totalInterestAmount?: number; // Tổng tiền lãi

  totalAmount: number; // Tổng tiền phải thu qua các kỳ
  totalTerms: number; // Số kỳ (tháng)
  amountPerTerm: number; // Tiền mỗi kỳ
  firstDueDate: string; // Ngày đóng kỳ đầu tiên (DD/MM/YYYY)

  installments: InstallmentTerm[];
  updatedAt: string; // ISO timestamp
}

export interface ContractSummary {
  totalExpected: number;
  totalPaid: number;
  remainingAmount: number;
  paidTermsCount: number;
  partialTermsCount: number;
  totalTerms: number;
  overdueTerms: InstallmentTerm[];
  overdueAmount: number;
  dueSoonTerms: InstallmentTerm[];
  nextDueTerm: InstallmentTerm | null;
  overallStatus: ContractOverallStatus;
  progressRatio: number;
}

export interface ContractFormInput {
  createdDate: string;
  contractCode: string;
  contractType?: ContractType;
  customerName: string;
  gender: Gender;
  nationalId: string;
  phone: string;
  address: string;
  note?: string;
  references?: ReferencePerson[];

  productName?: string;
  productPrice?: number;
  downPayment?: number;
  loanPrincipal?: number;
  interestRateMonthly?: number;
  documentFee?: number;
  insuranceFee?: number;
  feeInPrincipal?: boolean;
  totalInterestAmount?: number;

  totalAmount: number;
  totalTerms: number;
  amountPerTerm: number;
  firstDueDate: string;
}
