import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import React from 'react';
import { Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Colors } from '../theme/colors';
import { getContractType, getContractTypeMeta } from '../utils/contractType';
import { LoanContract } from '../types/loan';
import { appAlert } from '../utils/appAlert';
import { extractPhoneNumbers, formatVnd } from '../utils/formatters';
import { computeContractSummary } from '../utils/installmentEngine';
import { normalizeSearchText } from '../utils/formatters';
import { HighlightedText } from './HighlightedText';
import { StatusBadge } from './StatusBadge';

interface ContractCardProps {
  contract: LoanContract;
  onPress: () => void;
  onQuickPayNext?: () => void;
  searchQuery?: string;
}

export function ContractCard({
  contract,
  onPress,
  onQuickPayNext,
  searchQuery,
}: ContractCardProps) {
  const summary = computeContractSummary(contract);
  const phones = extractPhoneNumbers(contract.phone);
  const typeMeta = getContractTypeMeta(getContractType(contract));

  const handleCall = () => {
    if (phones.length === 0) return;
    if (phones.length === 1) {
      Linking.openURL(`tel:${phones[0]}`);
      return;
    }
    appAlert(
      'Chọn số điện thoại để gọi',
      contract.customerName,
      [
        ...phones.map((num) => ({
          text: num,
          onPress: () => Linking.openURL(`tel:${num}`),
        })),
        { text: 'Huỷ', style: 'cancel' },
      ]
    );
  };

  const handleQuickPay = () => {
    if (!summary.nextDueTerm || !onQuickPayNext) return;
    appAlert(
      'Xác nhận thu tiền',
      `Đánh dấu đã đóng Kỳ ${summary.nextDueTerm.termNumber} (${formatVnd(
        summary.nextDueTerm.expectedAmount - summary.nextDueTerm.paidAmount
      )}) cho ${contract.customerName}?`,
      [
        { text: 'Huỷ', style: 'cancel' },
        {
          text: 'Đã đóng đủ',
          onPress: () => {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
              () => {}
            );
            onQuickPayNext();
          },
        },
      ]
    );
  };

  const progressColor =
    summary.overallStatus === 'completed'
      ? Colors.success
      : summary.overallStatus === 'overdue'
        ? Colors.danger
        : summary.overallStatus === 'due_soon'
          ? Colors.warning
          : Colors.primary;

  return (
    <TouchableOpacity
      style={styles.card}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <View style={styles.topRow}>
        <View style={styles.topLeftGroup}>
          <View
            style={[
              styles.codePill,
              {
                backgroundColor: typeMeta.badgeBg,
                borderColor: typeMeta.badgeBorder,
              },
            ]}
          >
            <HighlightedText
              text={contract.contractCode}
              query={searchQuery}
              style={[styles.codeText, { color: typeMeta.badgeTextColor }]}
            />
          </View>
          <View
            style={[
              styles.typeTag,
              {
                backgroundColor: typeMeta.badgeBg,
                borderColor: typeMeta.badgeBorder,
              },
            ]}
          >
            <Ionicons name={typeMeta.iconName} size={11} color={typeMeta.badgeTextColor} />
            <Text style={[styles.typeTagText, { color: typeMeta.badgeTextColor }]}>
              {typeMeta.badgeText}
            </Text>
          </View>
        </View>
        <StatusBadge
          status={summary.overallStatus}
          overdueCount={summary.overdueTerms.length}
        />
      </View>

      <View style={styles.customerRow}>
        <View style={styles.customerMeta}>
          <HighlightedText
            text={contract.customerName}
            query={searchQuery}
            style={styles.customerName}
            numberOfLines={1}
          />
          <View style={styles.subInfoRow}>
            <Ionicons name="calendar-outline" size={13} color={Colors.primary} />
            <HighlightedText
              text={`${contract.gender} • Hồ sơ ${contract.createdDate}${
                contract.nationalId ? ` • CCCD ${contract.nationalId}` : ''
              }`}
              query={searchQuery}
              style={styles.subInfo}
              numberOfLines={1}
            />
          </View>
          {(() => {
            const q = normalizeSearchText(searchQuery ?? '');
            if (!q) return null;
            const tokens = q.split(/\s+/).filter(Boolean);
            const extraLines: string[] = [];
            const phoneNorm = normalizeSearchText(contract.phone);
            const addrNorm = normalizeSearchText(contract.address);
            const prodNorm = normalizeSearchText(contract.productName ?? '');
            const refText = (contract.references ?? [])
              .map((r) => `${r.name} (${r.phone})`)
              .join(', ');
            const refNorm = normalizeSearchText(refText);

            if (contract.phone && tokens.some((t) => phoneNorm.includes(t))) {
              extraLines.push(`SĐT: ${contract.phone}`);
            }
            if (contract.productName && tokens.some((t) => prodNorm.includes(t))) {
              extraLines.push(`SP: ${contract.productName}`);
            }
            if (contract.address && tokens.some((t) => addrNorm.includes(t))) {
              extraLines.push(`Đ/c: ${contract.address}`);
            }
            if (refText && tokens.some((t) => refNorm.includes(t))) {
              extraLines.push(`Tham chiếu: ${refText}`);
            }
            if (extraLines.length === 0) return null;
            return (
              <HighlightedText
                text={extraLines.join(' • ')}
                query={searchQuery}
                style={styles.matchHintText}
                numberOfLines={2}
              />
            );
          })()}
        </View>
        {phones.length > 0 && (
          <TouchableOpacity
            style={styles.callBtn}
            onPress={handleCall}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="call" size={17} color={Colors.primary} />
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.progressWrap}>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round(summary.progressRatio * 100)}%`,
                backgroundColor: progressColor,
              },
            ]}
          />
        </View>
        <Text style={styles.progressLabel}>
          {summary.paidTermsCount}/{summary.totalTerms} kỳ
        </Text>
      </View>

      <View style={styles.footerRow}>
        <View style={styles.footerAmounts}>
          <Text style={styles.amountLabel}>
            {summary.totalExpected === 0
              ? 'Chưa nhập số tiền góp'
              : summary.remainingAmount === 0
                ? 'Đã thu đủ'
                : `Còn lại: ${formatVnd(summary.remainingAmount)}`}
          </Text>
          {summary.nextDueTerm && (
            <Text style={styles.nextDueText}>
              Kỳ {summary.nextDueTerm.termNumber}: hẹn {summary.nextDueTerm.dueDate} (
              {formatVnd(
                summary.nextDueTerm.expectedAmount - summary.nextDueTerm.paidAmount
              )}
              )
            </Text>
          )}
        </View>

        {summary.nextDueTerm && summary.totalExpected > 0 && onQuickPayNext && (
          <TouchableOpacity
            style={styles.quickPayBtn}
            onPress={handleQuickPay}
          >
            <Ionicons name="checkmark-circle" size={15} color="#FFFFFF" />
            <Text style={styles.quickPayText}>Thu kỳ {summary.nextDueTerm.termNumber}</Text>
          </TouchableOpacity>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    shadowColor: '#0A3D9A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 2,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  topLeftGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
    flexWrap: 'wrap',
  },
  typeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  typeTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  codePill: {
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: '#CBE0FF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  codeText: {
    fontSize: 12,
    fontWeight: '800',
    color: Colors.primary,
    letterSpacing: 0.3,
  },
  customerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  customerMeta: {
    flex: 1,
    paddingRight: 10,
  },
  customerName: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 3,
  },
  subInfoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  subInfo: {
    fontSize: 12,
    color: Colors.textSecondary,
    flex: 1,
  },
  matchHintText: {
    fontSize: 12,
    color: Colors.primaryDark,
    marginTop: 4,
    fontWeight: '500',
  },
  callBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: '#CBE0FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  progressTrack: {
    flex: 1,
    height: 7,
    borderRadius: 4,
    backgroundColor: Colors.neutralSoft,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.separator,
    paddingTop: 10,
    gap: 8,
  },
  footerAmounts: {
    flex: 1,
  },
  amountLabel: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  nextDueText: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  quickPayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primary,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
  },
  quickPayText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
