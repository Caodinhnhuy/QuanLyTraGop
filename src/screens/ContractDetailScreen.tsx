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
import { SafeAreaView } from 'react-native-safe-area-context';
import { PaymentEditModal } from '../components/PaymentEditModal';
import { StatusBadge } from '../components/StatusBadge';
import { useContracts } from '../context/ContractsContext';
import { RootStackParamList } from '../navigation/types';
import { Colors } from '../theme/colors';
import { InstallmentTerm } from '../types/loan';
import { appAlert } from '../utils/appAlert';
import { getContractType, getContractTypeMeta } from '../utils/contractType';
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
      <SafeAreaView style={styles.center}>
        <Text style={styles.missingText}>Hồ sơ không tồn tại hoặc đã bị xoá.</Text>
        <TouchableOpacity
          style={[styles.backPrimaryBtn, { marginTop: 16, paddingHorizontal: 24 }]}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backPrimaryText}>Quay lại</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const today = getTodayVnDate();
  const summary = computeContractSummary(contract, today);
  const phones = extractPhoneNumbers(contract.phone);
  const totalFee = (contract.documentFee ?? 0) + (contract.insuranceFee ?? 0);
  const contractType = getContractType(contract);
  const typeMeta = getContractTypeMeta(contractType);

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
    <SafeAreaView style={styles.screen} edges={['top']}>
      {/* Custom Top Header matching Mockup */}
      <View style={styles.navBar}>
        <TouchableOpacity
          style={styles.navCircleBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back" size={20} color={Colors.primary} />
        </TouchableOpacity>
        <Text style={styles.navTitle}>Chi tiết hồ sơ</Text>
        <TouchableOpacity
          style={styles.navCircleBtn}
          onPress={() => navigation.navigate('MainTabs')}
        >
          <Ionicons name="home" size={19} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Status & Financial Summary Card */}
        <View style={[styles.card, styles.topSummaryCard]}>
          <View style={styles.topRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 1 }}>
              <TouchableOpacity
                style={[
                  styles.codePill,
                  {
                    backgroundColor: typeMeta.badgeBg,
                    borderColor: typeMeta.badgeBorder,
                  },
                ]}
                onPress={() => handleCopy('Mã hợp đồng', contract.contractCode)}
                activeOpacity={0.7}
              >
                <Text style={[styles.codeText, { color: typeMeta.badgeTextColor }]}>
                  {contract.contractCode}
                </Text>
                <Ionicons name="copy-outline" size={14} color={typeMeta.badgeTextColor} />
              </TouchableOpacity>
              <View
                style={[
                  styles.codePill,
                  {
                    backgroundColor: typeMeta.badgeBg,
                    borderColor: typeMeta.badgeBorder,
                  },
                ]}
              >
                <Ionicons name={typeMeta.iconName} size={13} color={typeMeta.badgeTextColor} />
                <Text style={[styles.codeText, { color: typeMeta.badgeTextColor, fontSize: 12 }]}>
                  {typeMeta.badgeText}
                </Text>
              </View>
            </View>
            <StatusBadge
              status={summary.overallStatus}
              overdueCount={summary.overdueTerms.length}
            />
          </View>

          <Text style={styles.customerName}>{contract.customerName}</Text>
          <View style={styles.createdMetaRow}>
            <Ionicons name="calendar-outline" size={14} color={Colors.primary} />
            <Text style={styles.createdMeta}>
              Ngày lên hồ sơ: {contract.createdDate} • Giới tính: {contract.gender}
            </Text>
          </View>

          {contractType !== 'DL' && contract.productName ? (
            <View style={styles.productPill}>
              <Ionicons name="phone-portrait-outline" size={14} color={Colors.primary} />
              <Text style={styles.productPillText}>{contract.productName}</Text>
            </View>
          ) : null}

          <View style={styles.moneyGrid}>
            <View style={styles.moneyBox}>
              <Text style={styles.moneyLabel}>
                {contractType === 'DL' ? 'Tổng khoản vay' : 'Tổng gói góp'}
              </Text>
              <Text style={styles.moneyValue}>{formatVnd(summary.totalExpected)}</Text>
            </View>
            <View style={styles.moneyDivider} />
            <View style={styles.moneyBox}>
              <Text style={styles.moneyLabel}>
                Đã đóng ({summary.paidTermsCount}/{summary.totalTerms} kỳ)
              </Text>
              <Text style={[styles.moneyValue, { color: Colors.success }]}>
                {formatVnd(summary.totalPaid)}
              </Text>
            </View>
            <View style={styles.moneyDivider} />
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
            totalFee > 0) ? (
            <View style={styles.feeBreakdown}>
              {contractType !== 'DL' && contract.productPrice ? (
                <View style={styles.feeRow}>
                  <View style={styles.feeLabelRow}>
                    <Ionicons name="cash-outline" size={15} color={Colors.primary} />
                    <Text style={styles.feeLabel}>Giá sản phẩm / Trả trước</Text>
                  </View>
                  <Text style={styles.feeVal}>
                    {formatVnd(contract.productPrice)} /{' '}
                    {formatVnd(contract.downPayment ?? 0)}
                  </Text>
                </View>
              ) : null}
              {contract.loanPrincipal ? (
                <View style={styles.feeRow}>
                  <View style={styles.feeLabelRow}>
                    <Ionicons name="disc-outline" size={15} color={Colors.primary} />
                    <Text style={styles.feeLabel}>
                    {contractType === 'DL' ? 'Số tiền vay tiền mặt' : 'Số tiền vay gốc'}
                  </Text>
                  </View>
                  <Text style={styles.feeVal}>{formatVnd(contract.loanPrincipal)}</Text>
                </View>
              ) : null}
              {totalFee > 0 ? (
                <View style={styles.feeRow}>
                  <View style={styles.feeLabelRow}>
                    <Ionicons
                      name="shield-checkmark-outline"
                      size={15}
                      color={Colors.primary}
                    />
                    <Text style={styles.feeLabel}>Phí hồ sơ & Bảo hiểm</Text>
                  </View>
                  <Text style={styles.feeVal}>{formatVnd(totalFee)}</Text>
                </View>
              ) : null}
              {contract.interestRateMonthly ? (
                <View style={styles.feeRow}>
                  <View style={styles.feeLabelRow}>
                    <Ionicons
                      name="trending-up-outline"
                      size={15}
                      color={Colors.primary}
                    />
                    <Text style={styles.feeLabel}>Lãi suất</Text>
                  </View>
                  <Text style={styles.feeVal}>
                    {String(contract.interestRateMonthly).replace('.', ',')}% / tháng
                    {contract.totalInterestAmount
                      ? ` (Lãi ${formatVnd(contract.totalInterestAmount)})`
                      : ''}
                  </Text>
                </View>
              ) : null}
              <View style={styles.feeRow}>
                <View style={styles.feeLabelRow}>
                  <Ionicons
                    name="calendar-number-outline"
                    size={15}
                    color={Colors.primary}
                  />
                  <Text style={styles.feeLabel}>Số tiền góp mỗi kỳ</Text>
                </View>
                <Text style={[styles.feeVal, { color: Colors.danger, fontWeight: '800' }]}>
                  {formatVnd(contract.amountPerTerm)} / tháng
                </Text>
              </View>
            </View>
          ) : null}
        </View>

        {/* Customer Info Card with Royal Blue Header Bar */}
        <View style={styles.card}>
          <View style={styles.blueSectionBar}>
            <Ionicons name="person-circle" size={19} color="#FFFFFF" />
            <Text style={styles.blueSectionTitle}>Thông tin khách hàng</Text>
          </View>

          <View style={styles.cardInner}>
            <TouchableOpacity
              style={styles.infoRow}
              onPress={() => handleCopy('CCCD/CMND', contract.nationalId)}
            >
              <View style={styles.infoIconBox}>
                <Ionicons name="card" size={16} color={Colors.primary} />
              </View>
              <View style={styles.infoBody}>
                <Text style={styles.infoLabel}>CCCD / CMND (chạm để sao chép)</Text>
                <Text style={styles.infoValue}>
                  {contract.nationalId || 'Chưa cập nhật'}
                </Text>
              </View>
              <View style={styles.copyIconBtn}>
                <Ionicons name="copy-outline" size={16} color={Colors.primary} />
              </View>
            </TouchableOpacity>

            <View style={styles.infoRow}>
              <View style={styles.infoIconBox}>
                <Ionicons name="call" size={16} color={Colors.primary} />
              </View>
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

            <View style={[styles.infoRow, !contract.note && { borderBottomWidth: 0 }]}>
              <View style={styles.infoIconBox}>
                <Ionicons name="location" size={16} color={Colors.primary} />
              </View>
              <View style={styles.infoBody}>
                <Text style={styles.infoLabel}>Địa chỉ</Text>
                <Text style={styles.infoValue}>
                  {contract.address || 'Chưa cập nhật'}
                </Text>
              </View>
            </View>

            {contract.note ? (
              <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                <View style={styles.infoIconBox}>
                  <Ionicons name="document-text" size={16} color={Colors.primary} />
                </View>
                <View style={styles.infoBody}>
                  <Text style={styles.infoLabel}>
                    {contract.note.toLowerCase().startsWith('scheme')
                      ? 'Scheme'
                      : 'Scheme / Ghi chú'}
                  </Text>
                  <Text style={styles.infoValue}>{contract.note}</Text>
                </View>
              </View>
            ) : null}
          </View>
        </View>

        {/* Reference Persons Card */}
        {contract.references && contract.references.length > 0 ? (
          <View style={styles.card}>
            <View style={styles.blueSectionBar}>
              <Ionicons name="people" size={18} color="#FFFFFF" />
              <Text style={styles.blueSectionTitle}>Người tham chiếu</Text>
            </View>
            <View style={styles.cardInner}>
              {contract.references.map((ref, idx) => {
                const refPhones = extractPhoneNumbers(ref.phone);
                const isLast = idx === contract.references!.length - 1;
                return (
                  <View
                    key={`${idx}_${ref.name}`}
                    style={[styles.refRow, isLast && { borderBottomWidth: 0 }]}
                  >
                    <View style={styles.refBody}>
                      <View style={styles.refBadge}>
                        <Text style={styles.refIndex}>Người tham chiếu {idx + 1}</Text>
                      </View>
                      <Text style={styles.refName}>
                        {ref.name || 'Chưa nhập tên'}
                      </Text>
                      <Text style={styles.refMeta}>
                        {ref.relationship ? `Quan hệ: ${ref.relationship}` : ''}
                        {ref.relationship && ref.phone ? ' • ' : ''}
                        {ref.phone ? `SĐT: ${ref.phone}` : ''}
                      </Text>
                    </View>
                    {refPhones.length > 0 && (
                      <TouchableOpacity
                        style={styles.refCallBtn}
                        onPress={() => Linking.openURL(`tel:${refPhones[0]}`)}
                      >
                        <Ionicons name="call" size={17} color={Colors.primary} />
                      </TouchableOpacity>
                    )}
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {/* Installment Checklist */}
        <View style={styles.card}>
          <View style={styles.blueSectionBar}>
            <Ionicons name="calendar" size={18} color="#FFFFFF" />
            <Text style={styles.blueSectionTitle}>Lịch đóng tiền từng kỳ</Text>
          </View>
          <View style={styles.cardInner}>
            <Text style={styles.checklistHint}>
              Chạm vào ô tròn để tick Đã đóng • Chạm Sửa để nhập đóng thiếu
            </Text>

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
                  style={[styles.termRow, isOverdue && styles.termRowOverdue]}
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
                        <Text style={[styles.termSubText, { color: Colors.success }]}>
                          Đã đóng đủ {term.paidDate ? `ngày ${term.paidDate}` : ''}
                        </Text>
                      ) : term.status === 'partial' ? (
                        <Text style={[styles.termSubText, { color: Colors.warning }]}>
                          Đã đóng {formatVnd(term.paidAmount)} • Còn thiếu{' '}
                          {formatVnd(shortage)}
                        </Text>
                      ) : isOverdue ? (
                        <Text style={[styles.termSubText, { color: Colors.danger }]}>
                          Quá hạn {Math.abs(daysDiff)} ngày
                        </Text>
                      ) : isDueSoon ? (
                        <Text style={[styles.termSubText, { color: Colors.warning }]}>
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
        </View>

        {/* Bottom Actions */}
        <TouchableOpacity
          style={styles.backPrimaryBtn}
          onPress={() => navigation.goBack()}
        >
          <Ionicons name="arrow-back-circle-outline" size={19} color="#FFFFFF" />
          <Text style={styles.backPrimaryText}>Quay lại</Text>
        </TouchableOpacity>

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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  navCircleBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  container: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingTop: 4,
    paddingBottom: 40,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
    padding: 24,
  },
  missingText: {
    fontSize: 16,
    color: Colors.textSecondary,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden',
    shadowColor: '#0A3D9A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  topSummaryCard: {
    padding: 16,
    borderTopWidth: 3,
    borderTopColor: Colors.primary,
  },
  blueSectionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  blueSectionTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  cardInner: {
    padding: 16,
    paddingTop: 10,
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
    borderColor: '#CBE0FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  codeText: {
    fontSize: 13,
    fontWeight: '800',
    color: Colors.primary,
  },
  customerName: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  createdMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
    marginBottom: 10,
  },
  createdMeta: {
    fontSize: 13,
    color: Colors.textSecondary,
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
  moneyGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.separator,
    paddingTop: 14,
  },
  moneyBox: {
    flex: 1,
    alignItems: 'center',
  },
  moneyDivider: {
    width: 1,
    height: 30,
    backgroundColor: Colors.separator,
  },
  moneyLabel: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginBottom: 4,
    textAlign: 'center',
  },
  moneyValue: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  feeBreakdown: {
    marginTop: 14,
    backgroundColor: Colors.cardSecondary,
    borderRadius: 12,
    padding: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  feeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  feeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  feeLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  feeVal: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
    textAlign: 'right',
    flexShrink: 1,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.separator,
  },
  infoIconBox: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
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
    fontWeight: '600',
  },
  copyIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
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
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  phoneActionText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '700',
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
  refBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 4,
  },
  refIndex: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  refName: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  refMeta: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  refCallBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checklistHint: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 10,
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
    backgroundColor: '#FFF6F7',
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
    fontWeight: '700',
    color: Colors.primary,
  },
  backPrimaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 15,
    borderRadius: 14,
    marginBottom: 10,
  },
  backPrimaryText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  bottomActions: {
    flexDirection: 'row',
    gap: 12,
  },
  editContractBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.primarySoft,
    paddingVertical: 13,
    borderRadius: 14,
  },
  editContractText: {
    color: Colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.dangerSoft,
    paddingVertical: 13,
    borderRadius: 14,
  },
  deleteText: {
    color: Colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
});
