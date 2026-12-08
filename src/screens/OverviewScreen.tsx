import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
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
import { useContracts } from '../context/ContractsContext';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { Colors } from '../theme/colors';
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
  const { contracts, loading, payNextTerm, loadSampleData } = useContracts();
  const today = getTodayVnDate();

  const stats = useMemo(() => {
    let totalExpected = 0;
    let totalPaid = 0;
    let overdueContracts = 0;
    let dueSoonContracts = 0;
    let completedContracts = 0;
    let overdueAmount = 0;

    for (const c of contracts) {
      const s = computeContractSummary(c, today);
      totalExpected += s.totalExpected;
      totalPaid += s.totalPaid;
      overdueAmount += s.overdueAmount;

      if (s.overallStatus === 'overdue') overdueContracts += 1;
      else if (s.overallStatus === 'due_soon') dueSoonContracts += 1;
      else if (s.overallStatus === 'completed') completedContracts += 1;
    }

    const urgentList = sortContractsByUrgency(contracts, today).filter((c) => {
      const st = computeContractSummary(c, today).overallStatus;
      return st === 'overdue' || st === 'due_soon';
    });

    return {
      totalContracts: contracts.length,
      totalExpected,
      totalPaid,
      remainingAmount: Math.max(0, totalExpected - totalPaid),
      overdueContracts,
      dueSoonContracts,
      completedContracts,
      overdueAmount,
      urgentList,
    };
  }, [contracts, today]);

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
        <View style={styles.header}>
          <BrandLogo />
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => navigation.navigate('ContractForm')}
          >
            <Ionicons name="add" size={20} color="#FFFFFF" />
            <Text style={styles.addBtnText}>Hồ sơ mới</Text>
          </TouchableOpacity>
        </View>

        {/* Luxury Crimson Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.heroTitleBlock}>
              <Text style={styles.heroDate}>Hôm nay • {today}</Text>
              <Text style={styles.heroLabel}>Tổng còn phải thu</Text>
              <Text style={styles.heroAmount}>{formatVnd(stats.remainingAmount)}</Text>
            </View>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>{stats.totalContracts} hồ sơ</Text>
            </View>
          </View>

          <View style={styles.heroMetricsRow}>
            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricLabel}>Đã thu</Text>
              <Text style={styles.heroMetricValue}>
                {formatCompactVnd(stats.totalPaid)}
              </Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricLabel}>Tổng gói góp</Text>
              <Text style={styles.heroMetricValue}>
                {formatCompactVnd(stats.totalExpected)}
              </Text>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroMetricItem}>
              <Text style={styles.heroMetricLabel}>Đã tất toán</Text>
              <Text style={[styles.heroMetricValue, { color: Colors.goldAccent }]}>
                {stats.completedContracts} HĐ
              </Text>
            </View>
          </View>
        </View>

        {/* Alert Cards */}
        <View style={styles.kpiGrid}>
          <TouchableOpacity
            style={styles.kpiCard}
            onPress={() =>
              navigation.navigate('Contracts', { initialFilter: 'overdue' })
            }
          >
            <View style={styles.kpiHeader}>
              <View style={[styles.kpiIconCircle, { backgroundColor: Colors.dangerSoft }]}>
                <Ionicons name="alert-circle" size={18} color={Colors.danger} />
              </View>
              <Text style={[styles.kpiCount, { color: Colors.danger }]}>
                {stats.overdueContracts}
              </Text>
            </View>
            <Text style={styles.kpiTitle}>Hồ sơ quá hạn</Text>
            <Text style={styles.kpiSub}>
              Nợ quá hạn: {formatCompactVnd(stats.overdueAmount)}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.kpiCard}
            onPress={() =>
              navigation.navigate('Contracts', { initialFilter: 'due_soon' })
            }
          >
            <View style={styles.kpiHeader}>
              <View style={[styles.kpiIconCircle, { backgroundColor: Colors.warningSoft }]}>
                <Ionicons name="time" size={18} color={Colors.warning} />
              </View>
              <Text style={[styles.kpiCount, { color: '#B45309' }]}>
                {stats.dueSoonContracts}
              </Text>
            </View>
            <Text style={styles.kpiTitle}>Sắp đến hạn</Text>
            <Text style={styles.kpiSub}>Trong 5 ngày tới</Text>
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
              <Text style={styles.sectionTitle}>
                Cần thu gấp ({stats.urgentList.length})
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate('Contracts', { initialFilter: 'all' })}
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
    marginBottom: 16,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    shadowColor: Colors.primaryDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.24,
    shadowRadius: 6,
    elevation: 3,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  heroCard: {
    backgroundColor: Colors.primaryHero,
    borderRadius: 22,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#4B1522',
    shadowColor: Colors.primaryHero,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 14,
    elevation: 5,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  heroTitleBlock: {
    flex: 1,
    paddingRight: 8,
  },
  heroDate: {
    color: Colors.goldAccent,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 4,
  },
  heroLabel: {
    color: '#E7CFD4',
    fontSize: 13,
    fontWeight: '600',
  },
  heroAmount: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    marginTop: 4,
  },
  heroBadge: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(217, 167, 74, 0.55)',
  },
  heroBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  heroMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  heroMetricItem: {
    flex: 1,
    alignItems: 'center',
  },
  heroMetricLabel: {
    color: '#DFC5CA',
    fontSize: 12,
    marginBottom: 3,
  },
  heroMetricValue: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  heroDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    shadowColor: '#250910',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  kpiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  kpiIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiCount: {
    fontSize: 24,
    fontWeight: '800',
  },
  kpiTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  kpiSub: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  section: {
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  seeAllText: {
    fontSize: 14,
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
