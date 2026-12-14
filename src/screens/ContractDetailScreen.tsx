import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import React, { useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { PaymentEditModal } from '../components/PaymentEditModal';
import { StatusBadge } from '../components/StatusBadge';
import { useContracts } from '../context/ContractsContext';
import { RootStackParamList } from '../navigation/types';
import { Colors } from '../theme/colors';
import { InstallmentTerm } from '../types/loan';
import { appAlert } from '../utils/appAlert';
import {
  diffVnDays,
  extractPhoneNumbers,
  formatVnd,
  getTodayVnDate,
} from '../utils/formatters';
import { computeContractSummary } from '../utils/installmentEngine';

type Props = NativeStackScreenProps<RootStackParamList, 'ContractDetail'>;

export function ContractDetailScreen({ navigation, route }: Props) {
  const { contractId } = route.params;
  const { getContractById, toggleTerm, updateTermPayment, deleteContract } =
    useContracts();
  const [editingTerm, setEditingTerm] = useState<InstallmentTerm | null>(null);

  const contract = getContractById(contractId);
  if (!contract) {
    return (
      <View style={styles.center}>
        <Text style={styles.missingText}>Hồ sơ không tồn tại hoặc đã bị xoá.</Text>
      </View>
    );
  }

  const today = getTodayVnDate();
  const summary = computeContractSummary(contract, today);
  const phones = extractPhoneNumbers(contract.phone);

  const handleCopy = async (label: string, value: string) => {
    if (!value) return;
    await Clipboard.setStringAsync(value);
    Haptics.selectionAsync().catch(() => {});
    appAlert('Đã sao chép', `${label}: ${value}`);
  };

  const handleDelete = () => {
    appAlert(
      'Xoá hồ sơ?',
      `Bạn chắc chắn muốn xoá hợp đồng ${contract.contractCode} (${contract.customerName})?`,
      [
        { text: 'Huỷ', style: 'cancel' },
        {
          text: 'Xoá',
          style: 'destructive',
          onPress: async () => {
            await deleteContract(contract.id);
            navigation.goBack();
          },
        },
      ]
    );
  };

  const handleQuickToggle = (term: InstallmentTerm) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    toggleTerm(contract.id, term.termNumber);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Status & Progress Card */}
      <View style={styles.card}>
        <View style={styles.topRow}>
          <TouchableOpacity
            style={styles.codePill}
            onPress={() => handleCopy('Mã hợp đồng', contract.contractCode)}
            activeOpacity={0.7}
          >
            <Text style={styles.codeText}>{contract.contractCode}</Text>
            <Ionicons name="copy-outline" size={14} color={Colors.primaryDark} />
          </TouchableOpacity>
          <StatusBadge
            status={summary.overallStatus}
            overdueCount={summary.overdueTerms.length}
          />
        </View>

        <Text style={styles.customerName}>{contract.customerName}</Text>
        <Text style={styles.createdMeta}>
          Ngày lên hồ sơ: {contract.createdDate} • Giới tính: {contract.gender}
        </Text>
        {contract.productName ? (
          <View style={styles.productPill}>
            <Ionicons name="phone-portrait-outline" size={14} color={Colors.primary} />
            <Text style={styles.productPillText}>{contract.productName}</Text>
          </View>
        ) : null}

        <View style={styles.moneyGrid}>
          <View style={styles.moneyBox}>
            <Text style={styles.moneyLabel}>Tổng gói góp</Text>
            <Text style={styles.moneyValue}>{formatVnd(summary.totalExpected)}</Text>
          </View>
          <View style={styles.moneyBox}>
            <Text style={styles.moneyLabel}>Đã đóng ({summary.paidTermsCount}/{summary.totalTerms} kỳ)</Text>
            <Text style={[styles.moneyValue, { color: Colors.success }]}>
              {formatVnd(summary.totalPaid)}
            </Text>
          </View>
          <View style={styles.moneyBox}>
            <Text style={styles.moneyLabel}>Còn lại</Text>
            <Text
              style={[
                styles.moneyValue,
                {
                  color:
                    summary.remainingAmount > 0 ? Colors.danger : Colors.success,
                },
              ]}
            >
              {formatVnd(summary.remainingAmount)}
            </Text>
          </View>
        </View>

        {(contract.loanPrincipal ||
          contract.productPrice ||
          contract.interestRateMonthly ||
          contract.documentFee ||
          contract.insuranceFee) ? (
          <View style={styles.feeBreakdown}>
            {contract.productPrice ? (
              <View style={styles.feeRow}>
                <Text style={styles.feeLabel}>Giá sản phẩm / Trả trước</Text>
                <Text style={styles.feeVal}>
                  {formatVnd(contract.productPrice)} / {formatVnd(contract.downPayment ?? 0)}
                </Text>
              </View>
            ) : null}
            {contract.loanPrincipal ? (
              <View style={styles.feeRow}>
                <Text style={styles.feeLabel}>Số tiền vay gốc</Text>
                <Text style={styles.feeVal}>{formatVnd(contract.loanPrincipal)}</Text>
              </View>
            ) : null}
            {(contract.documentFee || contract.insuranceFee) ? (
              <View style={styles.feeRow}>
                <Text style={styles.feeLabel}>Phí hồ sơ & Bảo hiểm</Text>
                <Text style={styles.feeVal}>
                  {formatVnd((contract.documentFee ?? 0) + (contract.insuranceFee ?? 0))}
                </Text>
              </View>
            ) : null}
            {contract.interestRateMonthly ? (
              <View style={styles.feeRow}>
                <Text style={styles.feeLabel}>Lãi suất</Text>
                <Text style={styles.feeVal}>
                  {String(contract.interestRateMonthly).replace('.', ',')}% / tháng
                  {contract.totalInterestAmount
                    ? ` (Tổng lãi ${formatVnd(contract.totalInterestAmount)})`
                    : ''}
                </Text>
              </View>
            ) : null}
            <View style={styles.feeRow}>
              <Text style={styles.feeLabel}>Số tiền góp mỗi kỳ</Text>
              <Text style={[styles.feeVal, { color: Colors.primary, fontWeight: '700' }]}>
                {formatVnd(contract.amountPerTerm)} / tháng
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      {/* Customer Info Card (matching Excel columns) */}
      <View style={styles.card}>
        <Text style={styles.sectionHeader}>Thông tin khách hàng</Text>

        <TouchableOpacity
          style={styles.infoRow}
          onPress={() => handleCopy('CCCD/CMND', contract.nationalId)}
        >
          <Ionicons name="card-outline" size={18} color={Colors.textSecondary} />
          <View style={styles.infoBody}>
            <Text style={styles.infoLabel}>CCCD / CMND (chạm để sao chép)</Text>
            <Text style={styles.infoValue}>
              {contract.nationalId || 'Chưa cập nhật'}
            </Text>
          </View>
          <Ionicons name="copy-outline" size={16} color={Colors.primary} />
        </TouchableOpacity>

        <View style={styles.infoRow}>
          <Ionicons name="call-outline" size={18} color={Colors.textSecondary} />
          <View style={styles.infoBody}>
            <Text style={styles.infoLabel}>Số điện thoại</Text>
            <Text style={styles.infoValue}>{contract.phone || 'Chưa có'}</Text>
            {phones.length > 0 && (
              <View style={styles.phoneChips}>
                {phones.map((p) => (
                  <TouchableOpacity
                    key={p}
                    style={styles.phoneActionChip}
                    onPress={() => Linking.openURL(`tel:${p}`)}
                  >
                    <Ionicons name="call" size={13} color={Colors.primary} />
                    <Text style={styles.phoneActionText}>Gọi {p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        </View>

        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={18} color={Colors.textSecondary} />
          <View style={styles.infoBody}>
            <Text style={styles.infoLabel}>Địa chỉ</Text>
            <Text style={styles.infoValue}>{contract.address || 'Chưa cập nhật'}</Text>
          </View>
        </View>

        {contract.note ? (
          <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
            <Ionicons
              name="document-text-outline"
              size={18}
              color={Colors.textSecondary}
            />
            <View style={styles.infoBody}>
              <Text style={styles.infoLabel}>
                {contract.note.toLowerCase().startsWith('scheme') ? 'Scheme' : 'Scheme / Ghi chú'}
              </Text>
              <Text style={styles.infoValue}>{contract.note}</Text>
            </View>
          </View>
        ) : null}
      </View>

      {/* Reference Persons Card */}
      {contract.references && contract.references.length > 0 ? (
        <View style={styles.card}>
          <Text style={styles.sectionHeader}>Người tham chiếu</Text>
          {contract.references.map((ref, idx) => {
            const refPhones = extractPhoneNumbers(ref.phone);
            const isLast = idx === contract.references!.length - 1;
            return (
              <View
                key={`${idx}_${ref.name}`}
                style={[styles.refRow, isLast && { borderBottomWidth: 0 }]}
              >
                <View style={styles.refBody}>
                  <Text style={styles.refIndex}>Người tham chiếu {idx + 1}</Text>
                  <Text style={styles.refName}>
                    {ref.name || 'Chưa nhập tên'}
                  </Text>
                  <Text style={styles.refMeta}>
                    {ref.relationship ? `Quan hệ: ${ref.relationship}` : 'Chưa rõ quan hệ'}
                    {ref.phone ? ` • SĐT: ${ref.phone}` : ''}
                  </Text>
                </View>
                {refPhones.length > 0 && (
                  <TouchableOpacity
                    style={styles.refCallBtn}
                    onPress={() => Linking.openURL(`tel:${refPhones[0]}`)}
                  >
                    <Ionicons name="call" size={16} color={Colors.primary} />
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
        </View>
      ) : null}

      {/* Installment Checklist */}
      <View style={styles.card}>
        <View style={styles.checklistHeader}>
          <View>
            <Text style={styles.sectionHeader}>Lịch đóng tiền từng kỳ</Text>
            <Text style={styles.checklistHint}>
              Chạm vào ô tròn để tick Đã đóng • Chạm Sửa để nhập đóng thiếu
            </Text>
          </View>
        </View>

        {contract.installments.map((term) => {
          const daysDiff = diffVnDays(today, term.dueDate);
          const isOverdue = term.status !== 'paid' && daysDiff < 0;
          const isDueSoon =
            term.status !== 'paid' && daysDiff >= 0 && daysDiff <= 5;
          const shortage = Math.max(0, term.expectedAmount - term.paidAmount);

          let iconName: keyof typeof Ionicons.glyphMap = 'ellipse-outline';
          let iconColor = Colors.textTertiary;
          if (term.status === 'paid') {
            iconName = 'checkmark-circle';
            iconColor = Colors.success;
          } else if (term.status === 'partial') {
            iconName = 'contrast';
            iconColor = Colors.warning;
          } else if (isOverdue) {
            iconName = 'alert-circle';
            iconColor = Colors.danger;
          }

          return (
            <View
              key={term.termNumber}
              style={[
                styles.termRow,
                isOverdue && styles.termRowOverdue,
              ]}
            >
              <TouchableOpacity
                style={styles.termCheckTap}
                onPress={() => handleQuickToggle(term)}
              >
                <Ionicons name={iconName} size={26} color={iconColor} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.termBody}
                onPress={() => setEditingTerm(term)}
              >
                <View style={styles.termTopLine}>
                  <Text style={styles.termTitle}>
                    Kỳ {term.termNumber} • {term.dueDate}
                  </Text>
                  <Text style={styles.termAmount}>
                    {formatVnd(term.expectedAmount)}
                  </Text>
                </View>

                <View style={styles.termSubLine}>
                  {term.status === 'paid' ? (
                    <Text style={[styles.termSubText, { color: '#1F8E3D' }]}>
                      Đã đóng đủ {term.paidDate ? `ngày ${term.paidDate}` : ''}
                    </Text>
                  ) : term.status === 'partial' ? (
                    <Text style={[styles.termSubText, { color: '#C76D00' }]}>
                      Đã đóng {formatVnd(term.paidAmount)} • Còn thiếu{' '}
                      {formatVnd(shortage)}
                    </Text>
                  ) : isOverdue ? (
                    <Text style={[styles.termSubText, { color: Colors.danger }]}>
                      Quá hạn {Math.abs(daysDiff)} ngày
                    </Text>
                  ) : isDueSoon ? (
                    <Text style={[styles.termSubText, { color: '#C76D00' }]}>
                      {daysDiff === 0 ? 'Đến hạn hôm nay' : `Còn ${daysDiff} ngày`}
                    </Text>
                  ) : (
                    <Text style={styles.termSubText}>Chưa đến kỳ</Text>
                  )}

                  {term.paymentNote ? (
                    <Text style={styles.termNote}> • {term.paymentNote}</Text>
                  ) : null}
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.editTermBtn}
                onPress={() => setEditingTerm(term)}
              >
                <Text style={styles.editTermText}>Sửa</Text>
              </TouchableOpacity>
            </View>
          );
        })}
      </View>

      {/* Action Buttons */}
      <View style={styles.bottomActions}>
        <TouchableOpacity
          style={styles.editContractBtn}
          onPress={() =>
            navigation.navigate('ContractForm', { contractId: contract.id })
          }
        >
          <Ionicons name="create-outline" size={18} color={Colors.primary} />
          <Text style={styles.editContractText}>Sửa thông tin hồ sơ</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete}>
          <Ionicons name="trash-outline" size={18} color={Colors.danger} />
          <Text style={styles.deleteText}>Xoá hồ sơ</Text>
        </TouchableOpacity>
      </View>

      <PaymentEditModal
        visible={editingTerm !== null}
        term={editingTerm}
        onClose={() => setEditingTerm(null)}
        onSave={async (paidAmount, paidDate, note) => {
          if (!editingTerm) return;
          await updateTermPayment(
            contract.id,
            editingTerm.termNumber,
            paidAmount,
            paidDate,
            note
          );
          setEditingTerm(null);
        }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  missingText: {
    fontSize: 16,
    color: Colors.textSecondary,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: '#F4CDD4',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  codeText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primaryDark,
  },
  customerName: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  createdMeta: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
    marginBottom: 10,
  },
  productPill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginBottom: 12,
  },
  productPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primary,
  },
  feeBreakdown: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.separator,
    gap: 6,
  },
  feeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  feeLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  feeVal: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textPrimary,
    textAlign: 'right',
    flexShrink: 1,
  },
  moneyGrid: {
    flexDirection: 'row',
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.separator,
    paddingTop: 14,
  },
  moneyBox: {
    flex: 1,
  },
  moneyLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  moneyValue: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  sectionHeader: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.separator,
  },
  infoBody: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 15,
    color: Colors.textPrimary,
    fontWeight: '500',
  },
  phoneChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  phoneActionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  phoneActionText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  checklistHeader: {
    marginBottom: 8,
  },
  refRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.separator,
    gap: 10,
  },
  refBody: {
    flex: 1,
  },
  refIndex: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
    marginBottom: 2,
  },
  refName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  refMeta: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  refCallBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checklistHint: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  termRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.separator,
    gap: 10,
  },
  termRowOverdue: {
    backgroundColor: '#FFF8F8',
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  termCheckTap: {
    padding: 2,
  },
  termBody: {
    flex: 1,
  },
  termTopLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  termTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  termAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  termSubLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 3,
  },
  termSubText: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  termNote: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  editTermBtn: {
    backgroundColor: Colors.neutralSoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  editTermText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  bottomActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  editContractBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.primarySoft,
    paddingVertical: 14,
    borderRadius: 14,
  },
  editContractText: {
    color: Colors.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.dangerSoft,
    paddingVertical: 14,
    borderRadius: 14,
  },
  deleteText: {
    color: Colors.danger,
    fontSize: 15,
    fontWeight: '700',
  },
});
