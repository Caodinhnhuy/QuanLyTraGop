import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Haptics from 'expo-haptics';
import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { appAlert } from '../utils/appAlert';
import { SearchableSelectModal } from '../components/AddressPickerModal';
import { DatePickerModal } from '../components/DatePickerModal';
import { useContracts } from '../context/ContractsContext';
import { RootStackParamList } from '../navigation/types';
import {
  getProvinces2025,
  getWardsByProvince2025,
  OFFLINE_34_PROVINCES,
  VnProvince,
  VnWard,
} from '../services/vietnamAddressService';
import { Colors } from '../theme/colors';
import { ContractType, Gender, ReferencePerson } from '../types/loan';
import { applyContractTypePrefix, getContractType } from '../utils/contractType';
import {
  addMonthsClamped,
  formatNumberGrouped,
  formatVnd,
  getTodayVnDate,
  parseCurrencyDigits,
  parseDecimalPercent,
  parseVnDate,
} from '../utils/formatters';
import {
  calculateInstallmentQuote,
  generateInstallments,
} from '../utils/installmentEngine';

type Props = NativeStackScreenProps<RootStackParamList, 'ContractForm'>;

const TERM_PRESETS = [3, 6, 9, 12, 18, 24];
const GENDERS: Gender[] = ['Nam', 'Nữ', 'Khác'];
const RELATIONSHIP_PRESETS = [
  'Bố/Mẹ',
  'Vợ/Chồng',
  'Họ hàng - Anh/chị/em ruột',
  'Bạn bè/Đồng nghiệp',
];
const SCHEME_OPTIONS = ['Scheme A', 'Scheme B', 'Scheme C', 'Scheme D', 'Scheme E'];

export function ContractFormScreen({ navigation, route }: Props) {
  const contractId = route.params?.contractId;
  const initialType = route.params?.initialType ?? 'ED';
  const { getContractById, addContract, editContract } = useContracts();
  const existing = contractId ? getContractById(contractId) : undefined;

  const today = getTodayVnDate();
  const [contractType, setContractType] = useState<ContractType>(
    existing ? getContractType(existing) : initialType
  );
  const [createdDate, setCreatedDate] = useState(existing?.createdDate ?? today);
  const [contractCode, setContractCode] = useState(existing?.contractCode ?? '');
  const [customerName, setCustomerName] = useState(existing?.customerName ?? '');
  const [gender, setGender] = useState<Gender>(existing?.gender ?? 'Nam');
  const [nationalId, setNationalId] = useState(existing?.nationalId ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [productName, setProductName] = useState(existing?.productName ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [showSchemeDropdown, setShowSchemeDropdown] = useState(false);

  // Financial & fee inputs
  const [productPriceText, setProductPriceText] = useState(
    existing?.productPrice ? formatNumberGrouped(existing.productPrice) : ''
  );
  const [downPaymentText, setDownPaymentText] = useState(
    existing?.downPayment ? formatNumberGrouped(existing.downPayment) : ''
  );
  const [loanPrincipalText, setLoanPrincipalText] = useState(
    existing?.loanPrincipal
      ? formatNumberGrouped(existing.loanPrincipal)
      : existing && existing.totalAmount > 0 && !existing.interestRateMonthly
        ? formatNumberGrouped(existing.totalAmount)
        : ''
  );
  const existingCombinedFee =
    (existing?.documentFee ?? 0) + (existing?.insuranceFee ?? 0);
  const [combinedFeeText, setCombinedFeeText] = useState(
    existingCombinedFee > 0 ? formatNumberGrouped(existingCombinedFee) : ''
  );
  const [interestRateText, setInterestRateText] = useState(
    existing?.interestRateMonthly !== undefined
      ? String(existing.interestRateMonthly).replace('.', ',')
      : ''
  );
  const [feeInPrincipal, setFeeInPrincipal] = useState(
    existing?.feeInPrincipal ?? true
  );

  const [totalTermsText, setTotalTermsText] = useState(
    String(existing?.totalTerms ?? 9)
  );
  const [amountPerTermText, setAmountPerTermText] = useState(
    existing && existing.amountPerTerm > 0
      ? formatNumberGrouped(existing.amountPerTerm)
      : ''
  );
  const [totalAmountText, setTotalAmountText] = useState(
    existing && existing.totalAmount > 0
      ? formatNumberGrouped(existing.totalAmount)
      : ''
  );
  const [firstDueDate, setFirstDueDate] = useState(
    existing?.firstDueDate ?? addMonthsClamped(today, 1)
  );

  // Reference persons (Người tham chiếu 1 & 2)
  const [ref1Name, setRef1Name] = useState(existing?.references?.[0]?.name ?? '');
  const [ref1Phone, setRef1Phone] = useState(existing?.references?.[0]?.phone ?? '');
  const [ref1Relation, setRef1Relation] = useState(
    existing?.references?.[0]?.relationship ?? ''
  );

  const [ref2Name, setRef2Name] = useState(existing?.references?.[1]?.name ?? '');
  const [ref2Phone, setRef2Phone] = useState(existing?.references?.[1]?.phone ?? '');
  const [ref2Relation, setRef2Relation] = useState(
    existing?.references?.[1]?.relationship ?? ''
  );

  // Visual Calendar Pickers
  const [datePickerTarget, setDatePickerTarget] = useState<'created' | 'firstDue' | null>(
    null
  );

  // 2-tier Administrative Address Pickers (34 provinces -> new wards/communes)
  const [provinces, setProvinces] = useState<VnProvince[]>(OFFLINE_34_PROVINCES);
  const [selectedProvince, setSelectedProvince] = useState<VnProvince | null>(null);
  const [wards, setWards] = useState<VnWard[]>([]);
  const [selectedWard, setSelectedWard] = useState<VnWard | null>(null);
  const [streetDetail, setStreetDetail] = useState('');
  const [loadingWards, setLoadingWards] = useState(false);
  const [showProvinceModal, setShowProvinceModal] = useState(false);
  const [showWardModal, setShowWardModal] = useState(false);

  useEffect(() => {
    getProvinces2025().then(setProvinces).catch(() => {});
  }, []);

  const composeAddress = (street: string, wardName?: string, provinceName?: string) => {
    const parts = [street.trim(), wardName?.trim(), provinceName?.trim()].filter(Boolean);
    if (parts.length > 0) {
      setAddress(parts.join(', '));
    }
  };

  const handleSelectProvince = async (province: VnProvince) => {
    setSelectedProvince(province);
    setSelectedWard(null);
    composeAddress(streetDetail, undefined, province.name);
    setLoadingWards(true);
    try {
      const res = await getWardsByProvince2025(province);
      setWards(res.wards);
    } finally {
      setLoadingWards(false);
    }
  };

  const handleSelectWard = (ward: VnWard) => {
    setSelectedWard(ward);
    composeAddress(streetDetail, ward.name, selectedProvince?.name);
  };

  useEffect(() => {
    navigation.setOptions({
      title: existing ? 'Sửa hồ sơ' : 'Thêm hồ sơ mới',
    });
  }, [existing, navigation]);

  const productPrice = parseCurrencyDigits(productPriceText);
  const downPayment = parseCurrencyDigits(downPaymentText);
  const loanPrincipal = parseCurrencyDigits(loanPrincipalText);
  const documentFee = parseCurrencyDigits(combinedFeeText);
  const insuranceFee = 0;
  const interestRateMonthly = parseDecimalPercent(interestRateText);
  const totalTerms = Math.max(1, parseInt(totalTermsText, 10) || 1);
  const amountPerTerm = parseCurrencyDigits(amountPerTermText);
  const totalAmount = parseCurrencyDigits(totalAmountText);

  const quote = useMemo(
    () =>
      calculateInstallmentQuote({
        loanPrincipal,
        documentFee,
        insuranceFee,
        interestRateMonthly,
        totalTerms,
        feeInPrincipal,
      }),
    [
      loanPrincipal,
      documentFee,
      insuranceFee,
      interestRateMonthly,
      totalTerms,
      feeInPrincipal,
    ]
  );

  const applyQuoteToPayments = (params: {
    principal: number;
    docFee: number;
    insFee: number;
    rate: number;
    terms: number;
    includeFeesInBase: boolean;
  }) => {
    if (params.principal <= 0 && params.docFee <= 0 && params.insFee <= 0) {
      return;
    }
    const q = calculateInstallmentQuote({
      loanPrincipal: params.principal,
      documentFee: params.docFee,
      insuranceFee: params.insFee,
      interestRateMonthly: params.rate,
      totalTerms: params.terms,
      feeInPrincipal: params.includeFeesInBase,
    });
    setAmountPerTermText(formatNumberGrouped(q.amountPerTerm));
    setTotalAmountText(formatNumberGrouped(q.amountPerTerm * params.terms));
  };

  const handleProductOrDownChange = (newPriceText: string, newDownText: string) => {
    const p = parseCurrencyDigits(newPriceText);
    const d = parseCurrencyDigits(newDownText);
    const nextPrincipal = Math.max(0, p - d);
    setLoanPrincipalText(nextPrincipal > 0 ? formatNumberGrouped(nextPrincipal) : '');
    applyQuoteToPayments({
      principal: nextPrincipal,
      docFee: documentFee,
      insFee: insuranceFee,
      rate: interestRateMonthly,
      terms: totalTerms,
      includeFeesInBase: feeInPrincipal,
    });
  };

  const handlePerTermOverride = (txt: string) => {
    const val = parseCurrencyDigits(txt);
    setAmountPerTermText(val > 0 ? formatNumberGrouped(val) : txt === '' ? '' : '0');
    if (val > 0) {
      setTotalAmountText(formatNumberGrouped(val * totalTerms));
    } else {
      setTotalAmountText('');
    }
  };

  const handleTotalOverride = (txt: string) => {
    const val = parseCurrencyDigits(txt);
    setTotalAmountText(val > 0 ? formatNumberGrouped(val) : txt === '' ? '' : '0');
    if (val > 0 && totalTerms > 0) {
      setAmountPerTermText(formatNumberGrouped(Math.round(val / totalTerms)));
    } else {
      setAmountPerTermText('');
    }
  };

  const previewTerms = useMemo(() => {
    if (!parseVnDate(firstDueDate) || totalAmount <= 0) return [];
    return generateInstallments({
      totalAmount,
      totalTerms,
      amountPerTerm,
      firstDueDate,
    });
  }, [totalAmount, totalTerms, amountPerTerm, firstDueDate]);

  const handleSelectContractType = (nextType: ContractType) => {
    setContractType(nextType);
    if (contractCode.trim()) {
      setContractCode((prev) => applyContractTypePrefix(prev, nextType));
    }
  };

  const handleContractCodeChange = (txt: string) => {
    setContractCode(txt);
    const upper = txt.trim().toUpperCase();
    if (upper.startsWith('DL')) {
      setContractType('DL');
    } else if (upper.startsWith('ED')) {
      setContractType('ED');
    }
  };

  const handleSave = async () => {
    if (!contractCode.trim()) {
      appAlert('Thiếu thông tin', 'Vui lòng nhập Mã hợp đồng (MÃ HĐ).');
      return;
    }
    if (!customerName.trim()) {
      appAlert('Thiếu thông tin', 'Vui lòng nhập Tên khách hàng.');
      return;
    }
    if (!parseVnDate(createdDate)) {
      appAlert('Sai định dạng ngày', 'Ngày lên hồ sơ phải là DD/MM/YYYY.');
      return;
    }
    if (!parseVnDate(firstDueDate)) {
      appAlert('Sai định dạng ngày', 'Ngày đóng kỳ đầu phải là DD/MM/YYYY.');
      return;
    }

    const references: ReferencePerson[] = [
      { name: ref1Name, phone: ref1Phone, relationship: ref1Relation },
      { name: ref2Name, phone: ref2Phone, relationship: ref2Relation },
    ];

    const isCashLoan = contractType === 'DL';

    const input = {
      createdDate,
      contractCode,
      contractType,
      customerName,
      gender,
      nationalId,
      phone,
      address,
      productName: isCashLoan ? '' : productName,
      note,
      references,
      productPrice: isCashLoan ? 0 : productPrice,
      downPayment: isCashLoan ? 0 : downPayment,
      loanPrincipal,
      interestRateMonthly,
      documentFee,
      insuranceFee,
      feeInPrincipal,
      totalInterestAmount: quote.totalInterest,
      totalAmount,
      totalTerms,
      amountPerTerm:
        amountPerTerm > 0 ? amountPerTerm : Math.round(totalAmount / totalTerms),
      firstDueDate,
    };

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    if (existing) {
      const scheduleChanged =
        existing.totalAmount !== input.totalAmount ||
        existing.totalTerms !== input.totalTerms ||
        existing.amountPerTerm !== input.amountPerTerm ||
        existing.firstDueDate !== input.firstDueDate;
      await editContract(existing.id, input, scheduleChanged);
      navigation.goBack();
    } else {
      const created = await addContract(input);
      navigation.replace('ContractDetail', { contractId: created.id });
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>1. Thông tin hồ sơ</Text>

          <Text style={styles.label}>Loại hồ sơ *</Text>
          <View style={styles.segmentRow}>
            {(
              [
                { key: 'ED', label: 'ED • Hồ sơ góp' },
                { key: 'DL', label: 'DL • Vay tiền mặt' },
              ] as const
            ).map((opt) => {
              const active = contractType === opt.key;
              const activeColor = opt.key === 'DL' ? '#6D28D9' : Colors.primary;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[
                    styles.segmentBtn,
                    active && {
                      backgroundColor: activeColor,
                      borderColor: activeColor,
                    },
                  ]}
                  onPress={() => handleSelectContractType(opt.key)}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      active && styles.segmentTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.label}>Mã hợp đồng (MÃ HĐ) *</Text>
          <TextInput
            style={styles.input}
            value={contractCode}
            onChangeText={handleContractCodeChange}
            autoCapitalize="characters"
          />

          <Text style={styles.label}>Ngày lên hồ sơ</Text>
          <TouchableOpacity
            style={styles.pickerField}
            onPress={() => setDatePickerTarget('created')}
          >
            <Text style={styles.pickerFieldText}>{createdDate}</Text>
            <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
          </TouchableOpacity>

          <Text style={styles.label}>Tên khách hàng *</Text>
          <TextInput
            style={styles.input}
            value={customerName}
            onChangeText={setCustomerName}
          />

          <Text style={styles.label}>Giới tính</Text>
          <View style={styles.segmentRow}>
            {GENDERS.map((g) => (
              <TouchableOpacity
                key={g}
                style={[styles.segmentBtn, gender === g && styles.segmentBtnActive]}
                onPress={() => setGender(g)}
              >
                <Text
                  style={[styles.segmentText, gender === g && styles.segmentTextActive]}
                >
                  {g}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>CCCD / CMND</Text>
          <TextInput
            style={styles.input}
            value={nationalId}
            onChangeText={setNationalId}
            keyboardType="number-pad"
          />

          <Text style={styles.label}>Số điện thoại</Text>
          <TextInput
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />

          <Text style={styles.label}>Địa chỉ (Chọn Tỉnh / Xã mới hoặc nhập tay)</Text>
          <View style={styles.rowTwo}>
            <TouchableOpacity
              style={[styles.pickerField, styles.col]}
              onPress={() => setShowProvinceModal(true)}
            >
              <Text
                style={[
                  styles.pickerFieldText,
                  !selectedProvince && styles.pickerPlaceholder,
                ]}
                numberOfLines={1}
              >
                {selectedProvince ? selectedProvince.name : 'Chọn Tỉnh/TP (34 tỉnh)'}
              </Text>
              <Ionicons name="chevron-down" size={16} color={Colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.pickerField,
                styles.col,
                !selectedProvince && { opacity: 0.55 },
              ]}
              onPress={() => {
                if (!selectedProvince) {
                  appAlert('Chọn Tỉnh trước', 'Vui lòng chọn Tỉnh/Thành phố trước khi chọn Phường/Xã mới.');
                  return;
                }
                setShowWardModal(true);
              }}
            >
              <Text
                style={[
                  styles.pickerFieldText,
                  !selectedWard && styles.pickerPlaceholder,
                ]}
                numberOfLines={1}
              >
                {selectedWard ? selectedWard.name : 'Chọn Phường / Xã mới'}
              </Text>
              <Ionicons name="chevron-down" size={16} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <TextInput
            style={[styles.input, { marginTop: 8 }]}
            value={streetDetail}
            onChangeText={(txt) => {
              setStreetDetail(txt);
              composeAddress(txt, selectedWard?.name, selectedProvince?.name);
            }}
            placeholder="Số nhà, tên đường / Thôn"
          />

          <Text style={styles.subHelperLabel}>Địa chỉ đầy đủ</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            value={address}
            onChangeText={setAddress}
            multiline
          />

          {contractType !== 'DL' && (
            <>
              <Text style={styles.label}>Tên hàng hóa / Sản phẩm</Text>
              <TextInput
                style={styles.input}
                value={productName}
                onChangeText={setProductName}
              />
            </>
          )}

          <Text style={styles.label}>Scheme</Text>
          <TouchableOpacity
            style={styles.pickerField}
            onPress={() => setShowSchemeDropdown((v) => !v)}
          >
            <Text
              style={[
                styles.pickerFieldText,
                !note && styles.pickerPlaceholder,
              ]}
            >
              {note || 'Chọn Scheme'}
            </Text>
            <Ionicons
              name={showSchemeDropdown ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={Colors.textSecondary}
            />
          </TouchableOpacity>

          {showSchemeDropdown && (
            <View style={styles.dropdownList}>
              {SCHEME_OPTIONS.map((opt) => {
                const selected = note === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    style={[styles.dropdownItem, selected && styles.dropdownItemActive]}
                    onPress={() => {
                      setNote(opt);
                      setShowSchemeDropdown(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        selected && { color: Colors.primary, fontWeight: '700' },
                      ]}
                    >
                      {opt}
                    </Text>
                    {selected && (
                      <Ionicons name="checkmark" size={18} color={Colors.primary} />
                    )}
                  </TouchableOpacity>
                );
              })}
              {note ? (
                <TouchableOpacity
                  style={[styles.dropdownItem, { borderBottomWidth: 0 }]}
                  onPress={() => {
                    setNote('');
                    setShowSchemeDropdown(false);
                  }}
                >
                  <Text style={[styles.dropdownItemText, { color: Colors.danger }]}>
                    Bỏ chọn Scheme
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>2. Tính lãi, phí hồ sơ & bảo hiểm</Text>

          {contractType !== 'DL' && (
            <View style={styles.rowTwo}>
              <View style={styles.col}>
                <Text style={styles.label}>Giá sản phẩm (VNĐ)</Text>
                <TextInput
                  style={styles.input}
                  value={productPriceText}
                  onChangeText={(txt) => {
                    const val = parseCurrencyDigits(txt);
                    const nextStr = val > 0 ? formatNumberGrouped(val) : '';
                    setProductPriceText(nextStr);
                    handleProductOrDownChange(nextStr, downPaymentText);
                  }}
                  keyboardType="number-pad"
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.label}>Trả trước (VNĐ)</Text>
                <TextInput
                  style={styles.input}
                  value={downPaymentText}
                  onChangeText={(txt) => {
                    const val = parseCurrencyDigits(txt);
                    const nextStr = val > 0 ? formatNumberGrouped(val) : '';
                    setDownPaymentText(nextStr);
                    handleProductOrDownChange(productPriceText, nextStr);
                  }}
                  keyboardType="number-pad"
                />
              </View>
            </View>
          )}

          <Text style={styles.label}>
            {contractType === 'DL'
              ? 'Số tiền vay tiền mặt (VNĐ)'
              : 'Số tiền vay gốc (VNĐ)'}
          </Text>
          <TextInput
            style={styles.input}
            value={loanPrincipalText}
            onChangeText={(txt) => {
              const val = parseCurrencyDigits(txt);
              setLoanPrincipalText(val > 0 ? formatNumberGrouped(val) : '');
              applyQuoteToPayments({
                principal: val,
                docFee: documentFee,
                insFee: insuranceFee,
                rate: interestRateMonthly,
                terms: totalTerms,
                includeFeesInBase: feeInPrincipal,
              });
            }}
            keyboardType="number-pad"
          />

          <Text style={styles.label}>Phí hồ sơ & Bảo hiểm (VNĐ)</Text>
          <TextInput
            style={styles.input}
            value={combinedFeeText}
            onChangeText={(txt) => {
              const val = parseCurrencyDigits(txt);
              setCombinedFeeText(val > 0 ? formatNumberGrouped(val) : '');
              applyQuoteToPayments({
                principal: loanPrincipal,
                docFee: val,
                insFee: 0,
                rate: interestRateMonthly,
                terms: totalTerms,
                includeFeesInBase: feeInPrincipal,
              });
            }}
            keyboardType="number-pad"
          />

          <View style={styles.switchRow}>
            <View style={styles.switchTextWrap}>
              <Text style={styles.switchTitle}>Cộng phí HS + Bảo hiểm vào gốc tính lãi</Text>
              <Text style={styles.switchDesc}>
                Bật: tính lãi trên (Khoản vay + Phí). Tắt: chỉ tính lãi trên Khoản vay.
              </Text>
            </View>
            <Switch
              value={feeInPrincipal}
              onValueChange={(val) => {
                setFeeInPrincipal(val);
                applyQuoteToPayments({
                  principal: loanPrincipal,
                  docFee: documentFee,
                  insFee: insuranceFee,
                  rate: interestRateMonthly,
                  terms: totalTerms,
                  includeFeesInBase: val,
                });
              }}
              trackColor={{ true: Colors.primary }}
            />
          </View>

          <Text style={styles.label}>Lãi suất (%/tháng)</Text>
          <TextInput
            style={styles.input}
            value={interestRateText}
            onChangeText={(txt) => {
              setInterestRateText(txt);
              const parsedRate = parseDecimalPercent(txt);
              applyQuoteToPayments({
                principal: loanPrincipal,
                docFee: documentFee,
                insFee: insuranceFee,
                rate: parsedRate,
                terms: totalTerms,
                includeFeesInBase: feeInPrincipal,
              });
            }}
            keyboardType="decimal-pad"
          />

          <Text style={styles.label}>Số kỳ (tháng)</Text>
          <View style={styles.presetRow}>
            {TERM_PRESETS.map((n) => {
              const active = totalTerms === n;
              return (
                <TouchableOpacity
                  key={n}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => {
                    setTotalTermsText(String(n));
                    applyQuoteToPayments({
                      principal: loanPrincipal,
                      docFee: documentFee,
                      insFee: insuranceFee,
                      rate: interestRateMonthly,
                      terms: n,
                      includeFeesInBase: feeInPrincipal,
                    });
                  }}
                >
                  <Text
                    style={[styles.presetText, active && styles.presetTextActive]}
                  >
                    {n} tháng
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TextInput
            style={styles.input}
            value={totalTermsText}
            onChangeText={(txt) => {
              setTotalTermsText(txt);
              const parsed = parseInt(txt, 10);
              if (Number.isFinite(parsed) && parsed > 0) {
                applyQuoteToPayments({
                  principal: loanPrincipal,
                  docFee: documentFee,
                  insFee: insuranceFee,
                  rate: interestRateMonthly,
                  terms: parsed,
                  includeFeesInBase: feeInPrincipal,
                });
              }
            }}
            keyboardType="number-pad"
          />

          {/* Live Calculation Breakdown */}
          {loanPrincipal > 0 && (
            <View style={styles.calcBox}>
              <Text style={styles.calcTitle}>Chi tiết tính toán tự động</Text>
              <View style={styles.calcRow}>
                <Text style={styles.calcLabel}>Tiền vay gốc:</Text>
                <Text style={styles.calcVal}>{formatVnd(quote.loanPrincipal)}</Text>
              </View>
              <View style={styles.calcRow}>
                <Text style={styles.calcLabel}>Phí hồ sơ + Bảo hiểm:</Text>
                <Text style={styles.calcVal}>{formatVnd(quote.totalFees)}</Text>
              </View>
              <View style={styles.calcRow}>
                <Text style={styles.calcLabel}>
                  Tiền lãi ({interestRateMonthly}% × {totalTerms} kỳ):
                </Text>
                <Text style={styles.calcVal}>
                  {formatVnd(quote.totalInterest)} ({formatVnd(quote.monthlyInterest)}/th)
                </Text>
              </View>
              <View style={[styles.calcRow, styles.calcTotalRow]}>
                <Text style={styles.calcTotalLabel}>Ước tính góp/tháng:</Text>
                <Text style={styles.calcTotalVal}>
                  {formatVnd(quote.amountPerTerm)}/tháng
                </Text>
              </View>
            </View>
          )}

          <Text style={styles.label}>
            Số tiền góp mỗi kỳ thực tế (VNĐ)
          </Text>
          <TextInput
            style={styles.input}
            value={amountPerTermText}
            onChangeText={handlePerTermOverride}
            keyboardType="number-pad"
          />

          <Text style={styles.label}>Tổng tiền phải góp cả gốc + lãi + phí (VNĐ)</Text>
          <TextInput
            style={styles.input}
            value={totalAmountText}
            onChangeText={handleTotalOverride}
            keyboardType="number-pad"
          />

          <Text style={styles.label}>Ngày đóng kỳ đầu tiên</Text>
          <TouchableOpacity
            style={styles.pickerField}
            onPress={() => setDatePickerTarget('firstDue')}
          >
            <Text style={styles.pickerFieldText}>{firstDueDate}</Text>
            <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
          </TouchableOpacity>

          {previewTerms.length > 0 && (
            <View style={styles.previewBox}>
              <Text style={styles.previewTitle}>
                Xem trước lịch ({previewTerms.length} kỳ)
              </Text>
              <Text style={styles.previewLine}>
                • Kỳ 1: {previewTerms[0].dueDate} —{' '}
                {formatVnd(previewTerms[0].expectedAmount)}
              </Text>
              {previewTerms.length > 1 && (
                <Text style={styles.previewLine}>
                  • Kỳ cuối ({previewTerms.length}):{' '}
                  {previewTerms[previewTerms.length - 1].dueDate} —{' '}
                  {formatVnd(previewTerms[previewTerms.length - 1].expectedAmount)}
                </Text>
              )}
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>3. Người tham chiếu</Text>

          <Text style={styles.refSubTitle}>Người tham chiếu 1</Text>
          <Text style={styles.label}>Họ tên</Text>
          <TextInput
            style={styles.input}
            value={ref1Name}
            onChangeText={setRef1Name}
            autoCapitalize="characters"
          />

          <Text style={styles.label}>Số điện thoại</Text>
          <TextInput
            style={styles.input}
            value={ref1Phone}
            onChangeText={setRef1Phone}
            keyboardType="phone-pad"
          />

          <Text style={styles.label}>Mối quan hệ với khách hàng</Text>
          <View style={styles.presetRow}>
            {RELATIONSHIP_PRESETS.map((rel) => {
              const active = ref1Relation === rel;
              return (
                <TouchableOpacity
                  key={`r1_${rel}`}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => setRef1Relation(rel)}
                >
                  <Text
                    style={[styles.presetText, active && styles.presetTextActive]}
                  >
                    {rel}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TextInput
            style={styles.input}
            value={ref1Relation}
            onChangeText={setRef1Relation}
          />

          <View style={styles.refDivider} />

          <Text style={styles.refSubTitle}>Người tham chiếu 2</Text>
          <Text style={styles.label}>Họ tên</Text>
          <TextInput
            style={styles.input}
            value={ref2Name}
            onChangeText={setRef2Name}
            autoCapitalize="characters"
          />

          <Text style={styles.label}>Số điện thoại</Text>
          <TextInput
            style={styles.input}
            value={ref2Phone}
            onChangeText={setRef2Phone}
            keyboardType="phone-pad"
          />

          <Text style={styles.label}>Mối quan hệ với khách hàng</Text>
          <View style={styles.presetRow}>
            {RELATIONSHIP_PRESETS.map((rel) => {
              const active = ref2Relation === rel;
              return (
                <TouchableOpacity
                  key={`r2_${rel}`}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => setRef2Relation(rel)}
                >
                  <Text
                    style={[styles.presetText, active && styles.presetTextActive]}
                  >
                    {rel}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TextInput
            style={styles.input}
            value={ref2Relation}
            onChangeText={setRef2Relation}
          />
        </View>

        <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
          <Text style={styles.saveBtnText}>
            {existing
              ? 'Lưu thay đổi'
              : contractType === 'DL'
                ? 'Tạo hồ sơ vay tiền mặt'
                : 'Tạo hồ sơ trả góp'}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <DatePickerModal
        visible={datePickerTarget !== null}
        title={
          datePickerTarget === 'created'
            ? 'Chọn ngày lên hồ sơ'
            : 'Chọn ngày đóng kỳ đầu tiên'
        }
        value={datePickerTarget === 'created' ? createdDate : firstDueDate}
        onSelect={(picked) => {
          if (datePickerTarget === 'created') {
            setCreatedDate(picked);
            if (!existing && parseVnDate(picked)) {
              setFirstDueDate(addMonthsClamped(picked, 1));
            }
          } else {
            setFirstDueDate(picked);
          }
        }}
        onClose={() => setDatePickerTarget(null)}
      />

      <SearchableSelectModal
        visible={showProvinceModal}
        title="Chọn Tỉnh / Thành phố (34 tỉnh mới)"
        items={provinces}
        selectedName={selectedProvince?.name}
        placeholder="Gõ tên tỉnh (vd: lam dong, ho chi minh)..."
        onSelect={handleSelectProvince}
        onClose={() => setShowProvinceModal(false)}
      />

      <SearchableSelectModal
        visible={showWardModal}
        title={
          selectedProvince
            ? `Phường / Xã — ${selectedProvince.name}`
            : 'Chọn Phường / Xã mới'
        }
        items={wards}
        loading={loadingWards}
        selectedName={selectedWard?.name}
        placeholder="Gõ tên phường/xã (vd: xuan huong, nam ban)..."
        allowCustomInput
        onSelect={handleSelectWard}
        onClose={() => setShowWardModal(false)}
      />
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  refSubTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
    marginTop: 6,
    marginBottom: 2,
  },
  refDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.separator,
    marginVertical: 16,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 10,
    marginBottom: 6,
  },
  input: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  pickerField: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 6,
  },
  pickerFieldText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
    flex: 1,
  },
  pickerPlaceholder: {
    color: Colors.textTertiary,
    fontWeight: '400',
  },
  subHelperLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 8,
    marginBottom: 4,
  },
  dropdownList: {
    marginTop: 6,
    backgroundColor: Colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.separator,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.separator,
  },
  dropdownItemActive: {
    backgroundColor: Colors.primarySoft,
  },
  dropdownItemText: {
    fontSize: 15,
    color: Colors.textPrimary,
  },
  multiline: {
    minHeight: 68,
    textAlignVertical: 'top',
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  col: {
    flex: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
    gap: 10,
  },
  switchTextWrap: {
    flex: 1,
  },
  switchTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  switchDesc: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  segmentRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: Colors.primary,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  presetRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  presetChip: {
    backgroundColor: Colors.background,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  presetChipActive: {
    backgroundColor: Colors.primarySoft,
  },
  presetText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  presetTextActive: {
    color: Colors.primary,
  },
  calcBox: {
    marginTop: 14,
    backgroundColor: '#F5F7FB',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#DCE6F7',
  },
  calcTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1C2C4C',
    marginBottom: 8,
  },
  calcRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
    gap: 8,
  },
  calcLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  calcVal: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  calcTotalRow: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#CED9EE',
    paddingTop: 6,
    marginTop: 4,
    marginBottom: 0,
  },
  calcTotalLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  calcTotalVal: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primary,
  },
  previewBox: {
    marginTop: 14,
    backgroundColor: Colors.primarySoft,
    borderRadius: 12,
    padding: 12,
  },
  previewTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 4,
  },
  previewLine: {
    fontSize: 13,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    marginTop: 4,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
