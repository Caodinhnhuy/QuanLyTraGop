import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import * as XLSX from 'xlsx';
import {
  ContractCategoryFilter,
  Gender,
  InstallmentTerm,
  LoanContract,
  ReferencePerson,
} from '../types/loan';
import {
  filterContractsByType,
  getContractType,
  getContractTypeMeta,
} from '../utils/contractType';
import {
  addMonthsClamped,
  excelSerialToVnDate,
  getTodayVnDate,
  getVnMonthYear,
  normalizeSearchText,
  parseCurrencyDigits,
  parseDecimalPercent,
  parseVnDate,
} from '../utils/formatters';
import {
  calculateInstallmentQuote,
  computeContractSummary,
  generateId,
  generateInstallments,
  resolveTermStatus,
} from '../utils/installmentEngine';

export interface ExcelImportResult {
  contracts: LoanContract[];
  skippedRows: number;
  fileName: string;
}

const SHEET_CONTRACTS = 'Danh sách hồ sơ';
const SHEET_TERMS = 'Chi tiết kỳ đóng';

function normalizeHeader(header: string): string {
  return normalizeSearchText(header).replace(/[^a-z0-9]/g, '');
}

function getField(row: Record<string, unknown>, candidateKeys: string[]): string {
  for (const rawKey of Object.keys(row)) {
    const norm = normalizeHeader(rawKey);
    if (candidateKeys.includes(norm)) {
      const val = row[rawKey];
      return val === null || val === undefined ? '' : String(val).trim();
    }
  }
  return '';
}

function parseExcelDateCell(raw: string): string {
  if (!raw) return getTodayVnDate();
  const parsed = parseVnDate(raw);
  if (parsed) {
    const dd = parsed.day < 10 ? `0${parsed.day}` : `${parsed.day}`;
    const mm = parsed.month < 10 ? `0${parsed.month}` : `${parsed.month}`;
    return `${dd}/${mm}/${parsed.year}`;
  }
  // Handle MM/DD/YY or DD/MM/YY short strings or numeric serials
  const numeric = Number(raw);
  if (Number.isFinite(numeric) && numeric > 20000 && numeric < 90000) {
    return excelSerialToVnDate(numeric);
  }
  const shortDmy = /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2})$/.exec(raw.trim());
  if (shortDmy) {
    const day = parseInt(shortDmy[1], 10);
    const month = parseInt(shortDmy[2], 10);
    const year = 2000 + parseInt(shortDmy[3], 10);
    const dd = day < 10 ? `0${day}` : `${day}`;
    const mm = month < 10 ? `0${month}` : `${month}`;
    return `${dd}/${mm}/${year}`;
  }
  return getTodayVnDate();
}

function parseGender(raw: string): Gender {
  const norm = normalizeSearchText(raw);
  if (norm === 'nu' || norm === 'female' || norm === 'f') return 'Nữ';
  if (norm === 'nam' || norm === 'male' || norm === 'm') return 'Nam';
  return 'Khác';
}

function statusLabel(contract: LoanContract): string {
  const s = computeContractSummary(contract);
  switch (s.overallStatus) {
    case 'completed':
      return 'Đã tất toán';
    case 'overdue':
      return `Quá hạn ${s.overdueTerms.length} kỳ`;
    case 'due_soon':
      return 'Sắp đến hạn';
    default:
      return 'Đang góp';
  }
}

function forceTextColumns(ws: XLSX.WorkSheet, colIndices: number[]): void {
  const ref = ws['!ref'];
  if (!ref) return;
  const range = XLSX.utils.decode_range(ref);
  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    for (const c of colIndices) {
      const addr = XLSX.utils.encode_cell({ r, c });
      const cell = ws[addr];
      if (cell) {
        cell.t = 's';
        cell.v = String(cell.v ?? '');
        cell.z = '@';
      }
    }
  }
}

export async function pickAndParseExcelFile(
  defaultTermsCount: number = 12
): Promise<ExcelImportResult | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv',
      'text/comma-separated-values',
    ],
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return null;
  }

  const asset = result.assets[0];
  let workbook: XLSX.WorkBook;

  if (Platform.OS === 'web') {
    const fileObj = (asset as { file?: File }).file;
    const arrayBuffer = fileObj
      ? await fileObj.arrayBuffer()
      : await (await fetch(asset.uri)).arrayBuffer();
    workbook = XLSX.read(new Uint8Array(arrayBuffer), { type: 'array' });
  } else {
    const base64 = await FileSystem.readAsStringAsync(asset.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    workbook = XLSX.read(base64, { type: 'base64' });
  }
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { contracts: [], skippedRows: 0, fileName: asset.name };
  }

  const contractSheet = workbook.Sheets[firstSheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(contractSheet, {
    raw: false,
    defval: '',
  });

  // Optional Sheet 2 for lossless term-by-term restore
  const termsByCode = new Map<string, InstallmentTerm[]>();
  const termsSheetName = workbook.SheetNames.find(
    (n) => normalizeHeader(n) === normalizeHeader(SHEET_TERMS)
  );
  if (termsSheetName) {
    const termRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      workbook.Sheets[termsSheetName],
      { raw: false, defval: '' }
    );
    for (const tr of termRows) {
      const code = getField(tr, ['mahd', 'mahopdong', 'contractcode']).toUpperCase();
      if (!code) continue;
      const termNumber = parseInt(getField(tr, ['kyso', 'ky', 'term']), 10);
      const dueDate = parseExcelDateCell(getField(tr, ['ngayhendong', 'ngaydong', 'duedate']));
      const expectedAmount = parseCurrencyDigits(getField(tr, ['sotienky', 'tienky', 'expected']));
      const paidAmount = parseCurrencyDigits(getField(tr, ['dadong', 'paid']));
      const paidDateRaw = getField(tr, ['ngaythucdong', 'paiddate']);
      const paymentNote = getField(tr, ['ghichuky', 'ghichu']);

      if (!Number.isFinite(termNumber) || termNumber < 1) continue;
      const status = resolveTermStatus(expectedAmount, paidAmount);
      const list = termsByCode.get(code) ?? [];
      list.push({
        termNumber,
        dueDate,
        expectedAmount,
        paidAmount,
        status,
        paidDate: status === 'unpaid' || !paidDateRaw ? null : parseExcelDateCell(paidDateRaw),
        paymentNote: paymentNote || undefined,
      });
      termsByCode.set(code, list);
    }
  }

  const contracts: LoanContract[] = [];
  let skippedRows = 0;

  for (const row of rows) {
    const contractCode = getField(row, ['mahd', 'mahopdong', 'sohd', 'contractcode']).toUpperCase();
    const customerName = getField(row, [
      'tenkhachhang',
      'hoten',
      'khachhang',
      'tenkh',
      'customername',
    ]);

    if (!contractCode && !customerName) {
      skippedRows += 1;
      continue;
    }

    const createdDate = parseExcelDateCell(
      getField(row, ['ngaylenhoso', 'ngayhoso', 'ngaytao', 'ngayvay', 'createddate'])
    );
    const gender = parseGender(getField(row, ['gioitinh', 'gender']));
    const nationalId = getField(row, ['cccdcmnd', 'cccd', 'cmnd', 'socccd', 'nationalid']);
    const phone = getField(row, ['sodienthoai', 'sdt', 'dienthoai', 'phone']);
    const address = getField(row, ['diachi', 'address']);
    const productName = getField(row, [
      'hanghoa',
      'sanpham',
      'tensanpham',
      'productname',
    ]);
    const note = getField(row, ['scheme', 'bonusscheme', 'ghichu', 'note']);

    const totalTermsParsed = parseInt(
      getField(row, ['soky', 'kyhan', 'sothang', 'totalterms']),
      10
    );
    const totalTerms =
      Number.isFinite(totalTermsParsed) && totalTermsParsed > 0
        ? totalTermsParsed
        : defaultTermsCount;

    const productPrice = parseCurrencyDigits(
      getField(row, ['giasanpham', 'giamay', 'tonggiatri', 'productprice'])
    );
    const downPayment = parseCurrencyDigits(
      getField(row, ['tratruoc', 'sotientratruoc', 'downpayment'])
    );
    const loanPrincipalRaw = parseCurrencyDigits(
      getField(row, ['sotienvay', 'tienvay', 'gocvay', 'loanprincipal'])
    );
    const loanPrincipal =
      loanPrincipalRaw > 0
        ? loanPrincipalRaw
        : productPrice > 0
          ? Math.max(0, productPrice - downPayment)
          : 0;
    const interestRateMonthly = parseDecimalPercent(
      getField(row, ['laisuat', 'laisuatthang', 'phantramlai', 'interestrate'])
    );
    const documentFee = parseCurrencyDigits(
      getField(row, ['phihoso', 'phihs', 'documentfee'])
    );
    const insuranceFee = parseCurrencyDigits(
      getField(row, ['baohiem', 'phibaohiem', 'insurancefee'])
    );

    const quote =
      loanPrincipal > 0
        ? calculateInstallmentQuote({
            loanPrincipal,
            documentFee,
            insuranceFee,
            interestRateMonthly,
            totalTerms,
            feeInPrincipal: true,
          })
        : null;

    const totalAmountRaw = parseCurrencyDigits(
      getField(row, ['tongtien', 'tongtientragop', 'tongphaithu', 'tongcong', 'totalamount'])
    );
    const amountPerTermRaw = parseCurrencyDigits(
      getField(row, ['tienmoiky', 'moiky', 'gopmoithang', 'sotiengop', 'amountperterm'])
    );

    const amountPerTerm =
      amountPerTermRaw > 0
        ? amountPerTermRaw
        : totalAmountRaw > 0
          ? Math.round(totalAmountRaw / totalTerms)
          : quote
            ? quote.amountPerTerm
            : 0;
    const totalAmount =
      totalAmountRaw > 0
        ? totalAmountRaw
        : amountPerTermRaw > 0
          ? amountPerTermRaw * totalTerms
          : quote
            ? quote.totalPayable
            : 0;

    const firstDueRaw = getField(row, ['ngaydongkydau', 'kydau', 'firstduedate']);
    const firstDueDate = firstDueRaw
      ? parseExcelDateCell(firstDueRaw)
      : addMonthsClamped(createdDate, 1);

    const prePaidCount = parseInt(
      getField(row, ['sokydadong', 'dadongky', 'paidterms']),
      10
    );

    const exactTerms = termsByCode.get(contractCode);
    const installments =
      exactTerms && exactTerms.length > 0
        ? exactTerms.sort((a, b) => a.termNumber - b.termNumber)
        : generateInstallments({
            totalAmount,
            totalTerms,
            amountPerTerm,
            firstDueDate,
            prePaidTermsCount: Number.isFinite(prePaidCount) ? prePaidCount : 0,
          });

    const ref1Name = getField(row, ['thamchieu1hoten', 'nguoithamchieu1', 'thamchieu1']);
    const ref1Phone = getField(row, ['thamchieu1sdt', 'sdtthamchieu1']);
    const ref1Rel = getField(row, ['thamchieu1quanhe', 'quanhethamchieu1']);
    const ref2Name = getField(row, ['thamchieu2hoten', 'nguoithamchieu2', 'thamchieu2']);
    const ref2Phone = getField(row, ['thamchieu2sdt', 'sdtthamchieu2']);
    const ref2Rel = getField(row, ['thamchieu2quanhe', 'quanhethamchieu2']);
    const references: ReferencePerson[] = [
      { name: ref1Name, phone: ref1Phone, relationship: ref1Rel },
      { name: ref2Name, phone: ref2Phone, relationship: ref2Rel },
    ].filter((r) => r.name || r.phone || r.relationship);

    const resolvedCode = contractCode || `HD${Date.now().toString().slice(-6)}`;
    const rawType = normalizeSearchText(
      getField(row, ['loaihoso', 'loaihd', 'loai', 'type'])
    );
    const detectedType =
      rawType.includes('dl') || rawType.includes('tien mat')
        ? 'DL'
        : getContractType(resolvedCode);

    contracts.push({
      id: generateId(),
      createdDate,
      contractCode: resolvedCode,
      contractType: detectedType,
      customerName: customerName || 'Khách hàng',
      gender,
      nationalId,
      phone,
      address,
      references: references.length > 0 ? references : undefined,
      productName: productName || undefined,
      productPrice: productPrice > 0 ? productPrice : undefined,
      downPayment: downPayment > 0 ? downPayment : undefined,
      loanPrincipal: loanPrincipal > 0 ? loanPrincipal : undefined,
      interestRateMonthly: interestRateMonthly > 0 ? interestRateMonthly : undefined,
      documentFee: documentFee > 0 ? documentFee : undefined,
      insuranceFee: insuranceFee > 0 ? insuranceFee : undefined,
      feeInPrincipal: true,
      totalInterestAmount: quote && quote.totalInterest > 0 ? quote.totalInterest : undefined,
      note: note || undefined,
      totalAmount,
      totalTerms: installments.length,
      amountPerTerm,
      firstDueDate,
      installments,
      updatedAt: new Date().toISOString(),
    });
  }

  return {
    contracts,
    skippedRows,
    fileName: asset.name,
  };
}

const CONTRACT_COL_WIDTHS = [
  { wch: 16 },
  { wch: 18 },
  { wch: 15 },
  { wch: 24 },
  { wch: 10 },
  { wch: 16 },
  { wch: 24 },
  { wch: 38 },
  { wch: 24 },
  { wch: 15 },
  { wch: 15 },
  { wch: 15 },
  { wch: 14 },
  { wch: 14 },
  { wch: 16 },
  { wch: 14 },
  { wch: 15 },
  { wch: 10 },
  { wch: 15 },
  { wch: 18 },
  { wch: 16 },
  { wch: 15 },
  { wch: 15 },
  { wch: 18 },
  { wch: 24 },
];

function buildContractExportRow(c: LoanContract): Record<string, string | number> {
  const s = computeContractSummary(c);
  const cType = getContractType(c);
  const typeMeta = getContractTypeMeta(cType);
  return {
    'NGÀY LÊN HỒ SƠ': c.createdDate,
    'LOẠI HỒ SƠ': `${cType} - ${typeMeta.label}`,
    'MÃ HĐ': c.contractCode,
    'TÊN KHÁCH HÀNG': c.customerName,
    'Giới tính': c.gender,
    'CCCD/ CMND': c.nationalId,
    'Số điện thoại': c.phone,
    'Địa chỉ': c.address,
    'HÀNG HÓA': cType === 'DL' ? '' : (c.productName ?? ''),
    'GIÁ SẢN PHẨM': cType === 'DL' ? '' : (c.productPrice ?? ''),
    'TRẢ TRƯỚC': cType === 'DL' ? '' : (c.downPayment ?? ''),
    'SỐ TIỀN VAY': c.loanPrincipal ?? '',
    'PHÍ HỒ SƠ': c.documentFee ?? 0,
    'BẢO HIỂM': c.insuranceFee ?? 0,
    'LÃI SUẤT (%/THÁNG)': c.interestRateMonthly ?? 0,
    'TIỀN LÃI': c.totalInterestAmount ?? 0,
    'TỔNG TIỀN': s.totalExpected,
    'SỐ KỲ': s.totalTerms,
    'TIỀN MỖI KỲ': c.amountPerTerm,
    'NGÀY ĐÓNG KỲ ĐẦU': c.firstDueDate,
    'SỐ KỲ ĐÃ ĐÓNG': s.paidTermsCount,
    'ĐÃ THU': s.totalPaid,
    'CÒN LẠI': s.remainingAmount,
    'TRẠNG THÁI': statusLabel(c),
    'GHI CHÚ': c.note ?? '',
    'THAM CHIẾU 1 - HỌ TÊN': c.references?.[0]?.name ?? '',
    'THAM CHIẾU 1 - SĐT': c.references?.[0]?.phone ?? '',
    'THAM CHIẾU 1 - QUAN HỆ': c.references?.[0]?.relationship ?? '',
    'THAM CHIẾU 2 - HỌ TÊN': c.references?.[1]?.name ?? '',
    'THAM CHIẾU 2 - SĐT': c.references?.[1]?.phone ?? '',
    'THAM CHIẾU 2 - QUAN HỆ': c.references?.[1]?.relationship ?? '',
  };
}

function appendContractSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  list: LoanContract[]
): void {
  const rows = list.map(buildContractExportRow);
  const ws = XLSX.utils.json_to_sheet(rows);
  // Preserve leading zeros for MÃ HĐ (2), CCCD/ CMND (5), Số điện thoại (6), Tham chiếu SĐT (26, 29)
  forceTextColumns(ws, [2, 5, 6, 26, 29]);
  ws['!cols'] = CONTRACT_COL_WIDTHS;
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
}

export async function exportContractsToExcel(
  contracts: LoanContract[],
  monthFilter?: string,
  typeFilter: ContractCategoryFilter = 'all'
): Promise<string> {
  const typeScoped = filterContractsByType(contracts, typeFilter);
  const targetContracts =
    monthFilter && monthFilter !== 'all'
      ? typeScoped.filter((c) => getVnMonthYear(c.createdDate) === monthFilter)
      : typeScoped;

  if (targetContracts.length === 0) {
    throw new Error(
      monthFilter && monthFilter !== 'all'
        ? `Không có hồ sơ nào lên trong tháng ${monthFilter}.`
        : 'Không có hồ sơ nào để xuất.'
    );
  }

  const termRows: Record<string, string | number>[] = [];
  for (const c of targetContracts) {
    for (const t of c.installments) {
      const termStatusText =
        t.status === 'paid'
          ? 'Đã đóng đủ'
          : t.status === 'partial'
            ? 'Đóng một phần'
            : 'Chưa đóng';
      termRows.push({
        'MÃ HĐ': c.contractCode,
        'TÊN KHÁCH HÀNG': c.customerName,
        'KỲ SỐ': t.termNumber,
        'NGÀY HẸN ĐÓNG': t.dueDate,
        'SỐ TIỀN KỲ': t.expectedAmount,
        'ĐÃ ĐÓNG': t.paidAmount,
        'CÒN THIẾU': Math.max(0, t.expectedAmount - t.paidAmount),
        'TRẠNG THÁI': termStatusText,
        'NGÀY THỰC ĐÓNG': t.paidDate ?? '',
        'GHI CHÚ KỲ': t.paymentNote ?? '',
      });
    }
  }

  const wb = XLSX.utils.book_new();
  appendContractSheet(wb, SHEET_CONTRACTS, targetContracts);

  if (typeFilter === 'all') {
    const edList = targetContracts.filter((c) => getContractType(c) === 'ED');
    const dlList = targetContracts.filter((c) => getContractType(c) === 'DL');
    if (edList.length > 0) {
      appendContractSheet(wb, 'ED - Hồ sơ góp', edList);
    }
    if (dlList.length > 0) {
      appendContractSheet(wb, 'DL - Vay tiền mặt', dlList);
    }
  }

  const ws2 = XLSX.utils.json_to_sheet(termRows);
  forceTextColumns(ws2, [0]);
  XLSX.utils.book_append_sheet(wb, ws2, SHEET_TERMS);

  const dateTag = getTodayVnDate().replace(/\//g, '-');
  const monthTag =
    monthFilter && monthFilter !== 'all'
      ? `Thang_${monthFilter.replace('/', '-')}`
      : dateTag;
  const typePrefix =
    typeFilter === 'ED'
      ? 'HoSoGop_ED'
      : typeFilter === 'DL'
        ? 'VayTienMat_DL'
        : 'HoSoTraGop';
  const fileName = `${typePrefix}_${monthTag}.xlsx`;

  if (Platform.OS === 'web') {
    await saveAndShareWorkbookWeb(wb, fileName, 'Xuất file Excel hồ sơ trả góp');
    return fileName;
  }

  const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  if (!FileSystem.documentDirectory) {
    throw new Error('Không tìm thấy thư mục lưu trữ trên thiết bị.');
  }
  const fileUri = `${FileSystem.documentDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(fileUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Xuất file Excel hồ sơ trả góp',
      UTI: 'com.microsoft.excel.xlsx',
    });
  }

  return fileUri;
}

async function saveAndShareWorkbookWeb(
  wb: XLSX.WorkBook,
  fileName: string,
  title: string
): Promise<void> {
  const bytes = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  const mime =
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const blob = new Blob([bytes], { type: mime });

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const file = new File([blob], fileName, { type: mime });
      const navWithCanShare = navigator as Navigator & {
        canShare?: (data: ShareData) => boolean;
      };
      if (!navWithCanShare.canShare || navWithCanShare.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title });
        return;
      }
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return;
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function exportSampleTemplateExcel(): Promise<string> {
  const sampleRows = [
    {
      'NGÀY LÊN HỒ SƠ': '04/10/2026',
      'LOẠI HỒ SƠ': 'ED - Hồ sơ góp',
      'MÃ HĐ': 'ED041965044',
      'TÊN KHÁCH HÀNG': 'Nguyễn Thị Như Huệ',
      'Giới tính': 'Nữ',
      'CCCD/ CMND': '068197008360',
      'Số điện thoại': '0919910079 - 0862993153',
      'Địa chỉ': '244 Thái Phiên, P.12 - Đà Lạt, Tỉnh Lâm Đồng',
      'HÀNG HÓA': 'APPLE IPHONE LIKE NEW',
      'GIÁ SẢN PHẨM': 13500000,
      'TRẢ TRƯỚC': 8000000,
      'SỐ TIỀN VAY': 5500000,
      'PHÍ HỒ SƠ': 0,
      'BẢO HIỂM': 295000,
      'LÃI SUẤT (%/THÁNG)': 2.66,
      'TỔNG TIỀN': 7182000,
      'SỐ KỲ': 9,
      'TIỀN MỖI KỲ': 798000,
      'NGÀY ĐÓNG KỲ ĐẦU': '04/11/2026',
      'SỐ KỲ ĐÃ ĐÓNG': 1,
      'GHI CHÚ': 'Scheme A',
    },
    {
      'NGÀY LÊN HỒ SƠ': '10/10/2026',
      'LOẠI HỒ SƠ': 'DL - Vay tiền mặt',
      'MÃ HĐ': 'DL041988012',
      'TÊN KHÁCH HÀNG': 'Trần Văn Minh',
      'Giới tính': 'Nam',
      'CCCD/ CMND': '068095001234',
      'Số điện thoại': '0909123456',
      'Địa chỉ': '12 Nguyễn Văn Cừ, Phường Xuân Hương - Đà Lạt, Tỉnh Lâm Đồng',
      'HÀNG HÓA': '',
      'GIÁ SẢN PHẨM': '',
      'TRẢ TRƯỚC': '',
      'SỐ TIỀN VAY': 20000000,
      'PHÍ HỒ SƠ': 500000,
      'BẢO HIỂM': 0,
      'LÃI SUẤT (%/THÁNG)': 2.5,
      'TỔNG TIỀN': 26650000,
      'SỐ KỲ': 12,
      'TIỀN MỖI KỲ': 2221000,
      'NGÀY ĐÓNG KỲ ĐẦU': '10/11/2026',
      'SỐ KỲ ĐÃ ĐÓNG': 0,
      'GHI CHÚ': 'Scheme B',
    },
  ];

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  forceTextColumns(ws, [2, 5, 6]);
  XLSX.utils.book_append_sheet(wb, ws, SHEET_CONTRACTS);

  const fileName = 'Mau_Nhap_HoSo_TraGop.xlsx';
  if (Platform.OS === 'web') {
    await saveAndShareWorkbookWeb(wb, fileName, 'Tải file Excel mẫu');
    return fileName;
  }

  const base64 = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
  if (!FileSystem.documentDirectory) {
    throw new Error('Không tìm thấy thư mục lưu trữ trên thiết bị.');
  }
  const fileUri = `${FileSystem.documentDirectory}${fileName}`;

  await FileSystem.writeAsStringAsync(fileUri, base64, {
    encoding: FileSystem.EncodingType.Base64,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      dialogTitle: 'Tải file Excel mẫu',
      UTI: 'com.microsoft.excel.xlsx',
    });
  }

  return fileUri;
}
