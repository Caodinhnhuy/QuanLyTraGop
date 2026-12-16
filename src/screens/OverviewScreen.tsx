import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandLogo } from '../components/BrandLogo';
import { ContractCard } from '../components/ContractCard';
import { TypeSegmentedControl } from '../components/TypeSegmentedControl';
import { useAuth } from '../context/AuthContext';
import { useContracts } from '../context/ContractsContext';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { Colors } from '../theme/colors';
import { ContractCategoryFilter } from '../types/loan';
import {
  countContractsByType,
  filterContractsByType,
  getContractType,
} from '../utils/contractType';
import { formatCompactVnd, formatVnd, getTodayVnDate } from '../utils/formatters';
import {
  computeContractSummary,
  sortContractsByUrgency,
} from '../utils/installmentEngine';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Overview'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function OverviewScreen({ navigation }: Props) {
  const { user } = useAuth();
  const { contracts, loading, payNextTerm, loadSampleData } = useContracts();
  const [selectedType, setSelectedType] = useState<ContractCategoryFilter>('all');
  const today = getTodayVnDate();

  const typeCounts = useMemo(() => countContractsByType(contracts), [contracts]);
  const scopedContracts = useMemo(
    () => filterContractsByType(contracts, selectedType),
    [contracts, selectedType]
  );

  const greetingName = useMemo(() => {
    const raw = user?.fullName?.trim();
    if (!raw || raw === 'Nhân viên kinh doanh') return 'bạn';
    const parts = raw.split(/\s+/);
    if (parts.length >= 2) {
      return parts.slice(-2).join(' ');
    }
    return raw;
  }, [user?.fullName]);

  const stats = useMemo(() => {
    let totalExpected = 0;
    let totalPaid = 0;
    let overdueContracts = 0;
    let dueSoonContracts = 0;
    let completedContracts = 0;
    let overdueAmount = 0;
    let edRemaining = 0;
    let dlRemaining = 0;

    for (const c of contracts) {
      const s = computeContractSummary(c, today);
      if (getContractType(c) === 'DL') {
        dlRemaining += s.remainingAmount;
      } else {
        edRemaining += s.remainingAmount;
      }
    }

    for (const c of scopedContracts) {
      const s = computeContractSummary(c, today);
      totalExpected += s.totalExpected;
      totalPaid += s.totalPaid;
      overdueAmount += s.overdueAmount;

      if (s.overallStatus === 'overdue') overdueContracts += 1;
      else if (s.overallStatus === 'due_soon') dueSoonContracts += 1;
      else if (s.overallStatus === 'completed') completedContracts += 1;
    }

    const urgentList = sortContractsByUrgency(scopedContracts, today).filter((c) => {
      const st = computeContractSummary(c, today).overallStatus;
      return st === 'overdue' || st === 'due_soon';
    });

    return {
      totalContracts: scopedContracts.length,
      totalExpected,
      totalPaid,
      remainingAmount: Math.max(0, totalExpected - totalPaid),
      overdueContracts,
      dueSoonContracts,
      completedContracts,
      overdueAmount,
      edRemaining,
      dlRemaining,
      urgentList,
    };
  }, [contracts, scopedContracts, today]);

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Brand + Bell + Profile */}
        <View style={styles.header}>
          <BrandLogo variant="light" />
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.bellBtn}
              onPress={() =>
                navigation.navigate('Contracts', {
                  initialFilter:
                    stats.overdueContracts > 0 ? 'overdue' : 'due_soon',
                  initialType: selectedType,
                })
              }
            >
              <Ionicons name="notifications" size={21} color={Colors.textPrimary} />
              {stats.urgentList.length > 0 && (
                <View style={styles.bellBadge}>
                  <Text style={styles.bellBadgeText}>
                    {stats.urgentList.length > 99 ? '99+' : stats.urgentList.length}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.avatarBtn}
              onPress={() => navigation.navigate('DataSync')}
            >
              <Ionicons name="person" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Greeting Banner */}
        <View style={styles.greetingBanner}>
          <View style={styles.greetingIconCircle}>
            <Ionicons name="megaphone" size={16} color={Colors.primary} />
          </View>
          <View style={styles.greetingBody}>
            <Text style={styles.greetingTitle}>Xin chào, {greetingName}!</Text>
            <Text style={styles.greetingSub}>
              Chúc bạn một ngày làm việc hiệu quả!
            </Text>
          </View>
          <TouchableOpacity
            style={[
              styles.headerAddPill,
              selectedType === 'DL' && { backgroundColor: '#6D28D9' },
            ]}
            onPress={() =>
              navigation.navigate('ContractForm', {
                initialType: selectedType === 'DL' ? 'DL' : 'ED',
              })
            }
          >
            <Ionicons name="add" size={17} color="#FFFFFF" />
            <Text style={styles.headerAddText}>
              {selectedType === 'DL' ? 'Vay tiền mặt' : 'Hồ sơ mới'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Split ED (Hồ sơ góp) vs DL (Vay tiền mặt) */}
        <TypeSegmentedControl
          value={selectedType}
          onChange={setSelectedType}
          counts={typeCounts}
          style={{ marginBottom: 12 }}
        />

        {/* Royal Blue / Violet Hero Card */}
        <View
          style={[
            styles.heroCard,
            selectedType === 'DL' && {
              backgroundColor: '#4C1D95',
              borderColor: '#6D28D9',
              shadowColor: '#4C1D95',
            },
          ]}
        >
          <View style={styles.heroTop}>
            <View style={styles.heroDateRow}>
              <Ionicons name="calendar" size={14} color={Colors.goldAccent} />
              <Text style={styles.heroDate}>
                Hôm nay • {today}
                {selectedType === 'ED'
                  ? ' • ED Góp'
                  : selectedType === 'DL'
                    ? ' • DL Tiền mặt'
                    : ''}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.heroBadge}
              onPress={() =>
                navigation.navigate('Contracts', {
                  initialFilter: 'all',
                  initialType: selectedType,
                })
              }
            >
              <Text style={styles.heroBadgeText}>
                {stats.totalContracts} hồ sơ ›
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.heroMainRow}>
            <View style={styles.heroTitleBlock}>
              <Text style={styles.heroLabel}>
                {selectedType === 'ED'
                  ? 'Còn phải thu (ED • Hồ sơ góp)'
                  : selectedType === 'DL'
                    ? 'Còn phải thu (DL • Vay tiền mặt)'
                    : 'Tổng còn phải thu'}
              </Text>
              <Text style={styles.heroAmount}>
                {formatVnd(stats.remainingAmount)}
              </Text>
            </View>
            <View style={styles.moneyBagArt}>
              <Ionicons
                name={selectedType === 'DL' ? 'cash' : 'wallet'}
                size={32}
                color="#FDE047"
              />
            </View>
          </View>

          {selectedType === 'all' && contracts.length > 0 && (
            <View style={styles.splitRow}>
              <TouchableOpacity
                style={styles.splitChip}
                onPress={() => setSelectedType('ED')}
              >
                <Text style={styles.splitChipLabel}>ED • Hồ sơ góp ({typeCounts.ED})</Text>
                <Text style={styles.splitChipVal}>
                  Còn {formatCompactVnd(stats.edRemaining)}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.splitChip}
                onPress={() => setSelectedType('DL')}
              >
                <Text style={styles.splitChipLabel}>DL • Tiền mặt ({typeCounts.DL})</Text>
                <Text style={styles.splitChipVal}>
                  Còn {formatCompactVnd(stats.dlRemaining)}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          <View style={styles.heroMetricsRow}>
            <View style={styles.heroMetricItem}>
              <View style={[styles.metricMiniIcon, { backgroundColor: '#22C55E' }]}>
                <Ionicons name="checkmark" size={13} color="#FFFFFF" />
              </View>
              <View>
                <Text style={styles.heroMetricLabel}>Đã thu</Text>
                <Text style={styles.heroMetricValue}>
                  {formatCompactVnd(stats.totalPaid)}
                </Text>
              </View>
            </View>

            <View style={styles.heroDivider} />

            <View style={styles.heroMetricItem}>
              <View style={[styles.metricMiniIcon, { backgroundColor: '#EFF6FF' }]}>
                <Ionicons name="document-text" size={13} color={Colors.primary} />
              </View>
              <View>
                <Text style={styles.heroMetricLabel}>
                  {selectedType === 'DL' ? 'Tổng tiền mặt' : 'Tổng gói góp'}
                </Text>
                <Text style={styles.heroMetricValue}>
                  {formatCompactVnd(stats.totalExpected)}
                </Text>
              </View>
            </View>

            <View style={styles.heroDivider} />

            <View style={styles.heroMetricItem}>
              <View style={[styles.metricMiniIcon, { backgroundColor: 'rgba(250,204,21,0.22)' }]}>
                <Ionicons name="flag" size={13} color={Colors.goldAccent} />
              </View>
              <View>
                <Text style={styles.heroMetricLabel}>Đã tất toán</Text>
                <Text style={[styles.heroMetricValue, { color: Colors.goldAccent }]}>
                  {stats.completedContracts} HĐ
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Soft-Tinted Dual KPI Cards */}
        <View style={styles.kpiGrid}>
          <TouchableOpacity
            style={[styles.kpiCard, styles.kpiCardDanger]}
            onPress={() =>
              navigation.navigate('Contracts', {
                initialFilter: 'overdue',
                initialType: selectedType,
              })
            }
          >
            <View style={styles.kpiHeader}>
              <View style={[styles.kpiIconCircle, { backgroundColor: Colors.danger }]}>
                <Ionicons name="alert" size={17} color="#FFFFFF" />
              </View>
              <Text style={[styles.kpiCount, { color: Colors.danger }]}>
                {stats.overdueContracts}
              </Text>
            </View>
            <Text style={styles.kpiTitle}>Hồ sơ quá hạn</Text>
            <Text style={styles.kpiSub}>
              Nợ quá hạn: {formatCompactVnd(stats.overdueAmount)}
            </Text>
            <View style={[styles.kpiActionPill, { borderColor: '#F6B8C5' }]}>
              <Text style={[styles.kpiActionText, { color: '#B91C1C' }]}>
                Xem chi tiết ›
              </Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.kpiCard, styles.kpiCardWarning]}
            onPress={() =>
              navigation.navigate('Contracts', {
                initialFilter: 'due_soon',
                initialType: selectedType,
              })
            }
          >
            <View style={styles.kpiHeader}>
              <View style={[styles.kpiIconCircle, { backgroundColor: Colors.warning }]}>
                <Ionicons name="time" size={17} color="#FFFFFF" />
              </View>
              <Text style={[styles.kpiCount, { color: Colors.warning }]}>
                {stats.dueSoonContracts}
              </Text>
            </View>
            <Text style={styles.kpiTitle}>Sắp đến hạn</Text>
            <Text style={styles.kpiSub}>Trong 5 ngày tới</Text>
            <View style={[styles.kpiActionPill, { borderColor: '#F5CE93' }]}>
              <Text style={[styles.kpiActionText, { color: '#B45309' }]}>
                Xem danh sách ›
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Empty State or Urgent Collection List */}
        {contracts.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="document-text-outline" size={34} color={Colors.primary} />
            </View>
            <Text style={styles.emptyTitle}>Chưa có hồ sơ trả góp nào</Text>
            <Text style={styles.emptyDesc}>
              Bạn có thể thêm hồ sơ mới, nhập trực tiếp từ file Excel có sẵn, hoặc nạp dữ
              liệu mẫu để dùng thử ngay.
            </Text>
            <View style={styles.emptyActions}>
              <TouchableOpacity
                style={styles.primaryActionBtn}
                onPress={() => navigation.navigate('DataSync')}
              >
                <Text style={styles.primaryActionText}>Nhập từ Excel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryActionBtn}
                onPress={loadSampleData}
              >
                <Text style={styles.secondaryActionText}>Nạp dữ liệu mẫu</Text>
              </TouchableOpacity>
            </View>
          </View>
        ) : (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionTitleRow}>
                <Ionicons name="people" size={18} color={Colors.primary} />
                <Text style={styles.sectionTitle}>
                  Danh sách hồ sơ cần xử lý ({stats.urgentList.length})
                </Text>
              </View>
              <TouchableOpacity
                onPress={() =>
                  navigation.navigate('Contracts', {
                    initialFilter: 'all',
                    initialType: selectedType,
                  })
                }
              >
                <Text style={styles.seeAllText}>Xem tất cả →</Text>
              </TouchableOpacity>
            </View>

            {stats.urgentList.length === 0 ? (
              <View style={styles.allGoodCard}>
                <Ionicons name="checkmark-done-circle" size={30} color={Colors.success} />
                <Text style={styles.allGoodText}>
                  Tuyệt vời! Không có hồ sơ nào bị quá hạn hoặc sắp đến hạn.
                </Text>
              </View>
            ) : (
              stats.urgentList.slice(0, 10).map((contract) => (
                <ContractCard
                  key={contract.id}
                  contract={contract}
                  onPress={() =>
                    navigation.navigate('ContractDetail', { contractId: contract.id })
                  }
                  onQuickPayNext={() => payNextTerm(contract.id)}
                />
              ))
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: Colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  bellBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  avatarBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  greetingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    gap: 10,
  },
  greetingIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  greetingBody: {
    flex: 1,
  },
  greetingTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  greetingSub: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  headerAddPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: Colors.primary,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 999,
  },
  headerAddText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  heroCard: {
    backgroundColor: Colors.primaryHero,
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#1E5BC6',
    shadowColor: Colors.primaryHero,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 5,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  heroDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  heroDate: {
    color: Colors.goldAccent,
    fontSize: 13,
    fontWeight: '700',
  },
  heroBadge: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  heroMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  heroTitleBlock: {
    flex: 1,
    paddingRight: 8,
  },
  heroLabel: {
    color: '#CFE0FF',
    fontSize: 13,
    fontWeight: '600',
  },
  heroAmount: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    marginTop: 4,
  },
  moneyBagArt: {
    width: 58,
    height: 58,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(250,204,21,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  splitChip: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  splitChipLabel: {
    color: '#CFE0FF',
    fontSize: 11,
    fontWeight: '700',
  },
  splitChipVal: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    marginTop: 2,
  },
  heroMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.11)',
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
  },
  heroMetricItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  metricMiniIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroMetricLabel: {
    color: '#CFE0FF',
    fontSize: 11,
  },
  heroMetricValue: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  heroDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  kpiCard: {
    flex: 1,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
  },
  kpiCardDanger: {
    backgroundColor: '#FFF1F4',
    borderColor: '#FAD1DB',
  },
  kpiCardWarning: {
    backgroundColor: '#FFF7EA',
    borderColor: '#FCE0B6',
  },
  kpiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  kpiIconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiCount: {
    fontSize: 24,
    fontWeight: '900',
  },
  kpiTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  kpiSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
    marginBottom: 10,
  },
  kpiActionPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  kpiActionText: {
    fontSize: 11,
    fontWeight: '700',
  },
  section: {
    marginTop: 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
  allGoodCard: {
    backgroundColor: Colors.successSoft,
    borderRadius: 16,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#BCE8CC',
  },
  allGoodText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.success,
  },
  emptyCard: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginTop: 12,
  },
  emptyDesc: {
    fontSize: 14,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  emptyActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  primaryActionBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
  },
  primaryActionText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  secondaryActionBtn: {
    backgroundColor: Colors.neutralSoft,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 12,
  },
  secondaryActionText: {
    color: Colors.textPrimary,
    fontWeight: '600',
    fontSize: 14,
  },
});
