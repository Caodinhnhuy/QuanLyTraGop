import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TypeSegmentedControl } from '../components/TypeSegmentedControl';
import { useContracts } from '../context/ContractsContext';
import { exportContractsToExcel } from '../services/excelService';
import { Colors } from '../theme/colors';
import { ContractCategoryFilter } from '../types/loan';
import { appAlert } from '../utils/appAlert';
import {
  countContractsByType,
  filterContractsByType,
  getContractType,
} from '../utils/contractType';
import {
  compareVnMonthYearDesc,
  formatCompactVnd,
  formatVnd,
  getTodayVnDate,
  getVnMonthYear,
} from '../utils/formatters';
import { computeContractSummary } from '../utils/installmentEngine';

export function ReportsScreen() {
  const { contracts } = useContracts();
  const [selectedType, setSelectedType] = useState<ContractCategoryFilter>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const today = getTodayVnDate();

  const typeCounts = useMemo(() => countContractsByType(contracts), [contracts]);
  const typeScopedContracts = useMemo(
    () => filterContractsByType(contracts, selectedType),
    [contracts, selectedType]
  );

  const monthOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of typeScopedContracts) {
      const m = getVnMonthYear(c.createdDate);
      if (m) counts.set(m, (counts.get(m) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => compareVnMonthYearDesc(a, b))
      .map(([month, count]) => ({ month, count }));
  }, [typeScopedContracts]);

  useEffect(() => {
    if (
      selectedMonth !== 'all' &&
      !monthOptions.some((opt) => opt.month === selectedMonth)
    ) {
      setSelectedMonth('all');
    }
  }, [monthOptions, selectedMonth]);

  const scopedContracts = useMemo(() => {
    if (selectedMonth === 'all') return typeScopedContracts;
    return typeScopedContracts.filter(
      (c) => getVnMonthYear(c.createdDate) === selectedMonth
    );
  }, [typeScopedContracts, selectedMonth]);

  const report = useMemo(() => {
    let totalProductValue = 0;
    let totalDownPayment = 0;
    let totalPrincipal = 0;
    let totalFees = 0;
    let totalInterest = 0;
    let totalPayable = 0;
    let totalPaid = 0;
    let totalRemaining = 0;

    let overdueCount = 0;
    let dueSoonCount = 0;
    let onTrackCount = 0;
    let completedCount = 0;

    const edStats = { count: 0, principal: 0, payable: 0, paid: 0, remaining: 0 };
    const dlStats = { count: 0, principal: 0, payable: 0, paid: 0, remaining: 0 };

    const schemeMap = new Map<string, { count: number; totalPayable: number }>();

    for (const c of scopedContracts) {
      const s = computeContractSummary(c, today);
      totalProductValue += c.productPrice ?? 0;
      totalDownPayment += c.downPayment ?? 0;
      totalPrincipal += c.loanPrincipal ?? 0;
      totalFees += (c.documentFee ?? 0) + (c.insuranceFee ?? 0);
      totalInterest += c.totalInterestAmount ?? 0;
      totalPayable += s.totalExpected;
      totalPaid += s.totalPaid;
      totalRemaining += s.remainingAmount;

      const bucket = getContractType(c) === 'DL' ? dlStats : edStats;
      bucket.count += 1;
      bucket.principal += c.loanPrincipal ?? 0;
      bucket.payable += s.totalExpected;
      bucket.paid += s.totalPaid;
      bucket.remaining += s.remainingAmount;

      if (s.overallStatus === 'overdue') overdueCount += 1;
      else if (s.overallStatus === 'due_soon') dueSoonCount += 1;
      else if (s.overallStatus === 'completed') completedCount += 1;
      else onTrackCount += 1;

      const schemeKey = c.note?.trim() || 'Chưa phân loại';
      const prev = schemeMap.get(schemeKey) ?? { count: 0, totalPayable: 0 };
      schemeMap.set(schemeKey, {
        count: prev.count + 1,
        totalPayable: prev.totalPayable + s.totalExpected,
      });
    }

    const collectionRate =
      totalPayable > 0 ? Math.round((totalPaid / totalPayable) * 100) : 0;

    const schemes = Array.from(schemeMap.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );

    return {
      count: scopedContracts.length,
      totalProductValue,
      totalDownPayment,
      totalPrincipal,
      totalFees,
      totalInterest,
      totalPayable,
      totalPaid,
      totalRemaining,
      collectionRate,
      overdueCount,
      dueSoonCount,
      onTrackCount,
      completedCount,
      edStats,
      dlStats,
      schemes,
    };
  }, [scopedContracts, today]);

  const handleExport = async () => {
    try {
      await exportContractsToExcel(
        contracts,
        selectedMonth === 'all' ? undefined : selectedMonth,
        selectedType
      );
    } catch (err) {
      appAlert(
        'Lỗi xuất Excel',
        err instanceof Error ? err.message : 'Không thể xuất file báo cáo.'
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title}>Báo cáo doanh số</Text>
          <TouchableOpacity style={styles.exportMiniBtn} onPress={handleExport}>
            <Ionicons name="download-outline" size={16} color="#FFFFFF" />
            <Text style={styles.exportMiniText}>Xuất Excel</Text>
          </TouchableOpacity>
        </View>

        <TypeSegmentedControl
          value={selectedType}
          onChange={setSelectedType}
          counts={typeCounts}
          style={{ marginBottom: 12 }}
        />

        {/* Month Filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.monthRow}
        >
          <TouchableOpacity
            style={[
              styles.monthChip,
              selectedMonth === 'all' && styles.monthChipActive,
            ]}
            onPress={() => setSelectedMonth('all')}
          >
            <Text
              style={[
                styles.monthChipText,
                selectedMonth === 'all' && styles.monthChipTextActive,
              ]}
            >
              Tất cả ({typeScopedContracts.length})
            </Text>
          </TouchableOpacity>
          {monthOptions.map((opt) => {
            const active = selectedMonth === opt.month;
            return (
              <TouchableOpacity
                key={opt.month}
                style={[styles.monthChip, active && styles.monthChipActive]}
                onPress={() => setSelectedMonth(opt.month)}
              >
                <Text
                  style={[
                    styles.monthChipText,
                    active && styles.monthChipTextActive,
                  ]}
                >
                  Th {opt.month} ({opt.count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Blue / Violet Summary Card */}
        <View
          style={[
            styles.heroCard,
            selectedType === 'DL' && { backgroundColor: '#4C1D95' },
          ]}
        >
          <View style={styles.heroHeaderRow}>
            <Text style={styles.heroLabel}>
              {selectedMonth === 'all'
                ? 'Tổng giá trị phải thu'
                : `Tổng phải thu tháng ${selectedMonth}`}
            </Text>
            <View style={styles.heroPill}>
              <Text style={styles.heroPillText}>{report.count} hồ sơ</Text>
            </View>
          </View>
          <Text style={styles.heroAmount}>{formatVnd(report.totalPayable)}</Text>

          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.min(100, report.collectionRate)}%` },
              ]}
            />
          </View>
          <View style={styles.progressLabels}>
            <Text style={styles.progressLabelLeft}>
              Đã thu: {formatCompactVnd(report.totalPaid)} ({report.collectionRate}%)
            </Text>
            <Text style={styles.progressLabelRight}>
              Còn lại: {formatCompactVnd(report.totalRemaining)}
            </Text>
          </View>
        </View>

        {/* ED vs DL Breakdown when viewing All */}
        {selectedType === 'all' && (
          <View style={styles.card}>
            <View style={styles.blueCardHeader}>
              <Ionicons name="git-compare" size={17} color="#FFFFFF" />
              <Text style={styles.blueCardHeaderText}>
                Phân tách Hồ sơ góp (ED) & Vay tiền mặt (DL)
              </Text>
            </View>
            <View style={styles.cardBody}>
              <View style={styles.statRow}>
                <View style={styles.schemeTag}>
                  <Text style={styles.schemeTagText}>ED • Hồ sơ góp ({report.edStats.count})</Text>
                </View>
                <Text style={styles.statValue}>
                  {formatCompactVnd(report.edStats.payable)} (Còn {formatCompactVnd(report.edStats.remaining)})
                </Text>
              </View>
              <View style={[styles.statRow, { borderBottomWidth: 0 }]}>
                <View style={[styles.schemeTag, { backgroundColor: '#F3E8FF' }]}>
                  <Text style={[styles.schemeTagText, { color: '#6D28D9' }]}>
                    DL • Vay tiền mặt ({report.dlStats.count})
                  </Text>
                </View>
                <Text style={styles.statValue}>
                  {formatCompactVnd(report.dlStats.payable)} (Còn {formatCompactVnd(report.dlStats.remaining)})
                </Text>
              </View>
            </View>
          </View>
        )}

        {/* Detailed Financials */}
        <View style={styles.card}>
          <View style={styles.blueCardHeader}>
            <Ionicons name="bar-chart" size={17} color="#FFFFFF" />
            <Text style={styles.blueCardHeaderText}>Chi tiết doanh số & phí</Text>
          </View>
          <View style={styles.cardBody}>
            {selectedType !== 'DL' && (
              <>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Tổng giá trị sản phẩm</Text>
                  <Text style={styles.statValue}>{formatVnd(report.totalProductValue)}</Text>
                </View>
                <View style={styles.statRow}>
                  <Text style={styles.statLabel}>Tổng khách trả trước</Text>
                  <Text style={styles.statValue}>{formatVnd(report.totalDownPayment)}</Text>
                </View>
              </>
            )}
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>
                {selectedType === 'DL' ? 'Tổng tiền mặt giải ngân' : 'Tổng tiền vay gốc'}
              </Text>
              <Text style={[styles.statValue, { color: Colors.primary }]}>
                {formatVnd(report.totalPrincipal)}
              </Text>
            </View>
            <View style={styles.statRow}>
              <Text style={styles.statLabel}>Tổng phí hồ sơ & bảo hiểm</Text>
              <Text style={styles.statValue}>{formatVnd(report.totalFees)}</Text>
            </View>
            <View style={[styles.statRow, { borderBottomWidth: 0 }]}>
              <Text style={styles.statLabel}>Tổng tiền lãi dự kiến</Text>
              <Text style={styles.statValue}>{formatVnd(report.totalInterest)}</Text>
            </View>
          </View>
        </View>

        {/* Status Distribution */}
        <View style={styles.card}>
          <View style={styles.blueCardHeader}>
            <Ionicons name="pie-chart" size={17} color="#FFFFFF" />
            <Text style={styles.blueCardHeaderText}>Tình trạng hồ sơ</Text>
          </View>
          <View style={styles.statusGrid}>
            <View style={[styles.statusTile, { backgroundColor: Colors.dangerSoft }]}>
              <Text style={[styles.statusNum, { color: Colors.danger }]}>
                {report.overdueCount}
              </Text>
              <Text style={styles.statusName}>Quá hạn</Text>
            </View>
            <View style={[styles.statusTile, { backgroundColor: Colors.warningSoft }]}>
              <Text style={[styles.statusNum, { color: Colors.warning }]}>
                {report.dueSoonCount}
              </Text>
              <Text style={styles.statusName}>Sắp đến hạn</Text>
            </View>
            <View style={[styles.statusTile, { backgroundColor: Colors.primarySoft }]}>
              <Text style={[styles.statusNum, { color: Colors.primary }]}>
                {report.onTrackCount}
              </Text>
              <Text style={styles.statusName}>Đang góp</Text>
            </View>
            <View style={[styles.statusTile, { backgroundColor: Colors.successSoft }]}>
              <Text style={[styles.statusNum, { color: Colors.success }]}>
                {report.completedCount}
              </Text>
              <Text style={styles.statusName}>Tất toán</Text>
            </View>
          </View>
        </View>

        {/* Scheme Breakdown */}
        {report.schemes.length > 0 && (
          <View style={styles.card}>
            <View style={styles.blueCardHeader}>
              <Ionicons name="layers" size={17} color="#FFFFFF" />
              <Text style={styles.blueCardHeaderText}>Thống kê theo Scheme</Text>
            </View>
            <View style={styles.cardBody}>
              {report.schemes.map(([scheme, info], idx) => (
                <View
                  key={scheme}
                  style={[
                    styles.statRow,
                    idx === report.schemes.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={styles.schemeTag}>
                    <Text style={styles.schemeTagText}>{scheme}</Text>
                  </View>
                  <Text style={styles.statValue}>
                    {info.count} HĐ • {formatCompactVnd(info.totalPayable)}
                  </Text>
                </View>
              ))}
            </View>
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
  content: {
    padding: 16,
    paddingBottom: 36,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  exportMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
  },
  exportMiniText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  monthRow: {
    gap: 8,
    marginBottom: 14,
  },
  monthChip: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  monthChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  monthChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  monthChipTextActive: {
    color: '#FFFFFF',
  },
  heroCard: {
    backgroundColor: Colors.primaryHero,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
  },
  heroHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroLabel: {
    color: '#CFE0FF',
    fontSize: 13,
    fontWeight: '600',
  },
  heroPill: {
    backgroundColor: 'rgba(255,255,255,0.16)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heroPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  heroAmount: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '800',
    marginTop: 6,
    marginBottom: 14,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: Colors.goldAccent,
    borderRadius: 4,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  progressLabelLeft: {
    color: Colors.goldAccent,
    fontSize: 12,
    fontWeight: '700',
  },
  progressLabelRight: {
    color: '#CFE0FF',
    fontSize: 12,
    fontWeight: '600',
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    overflow: 'hidden',
  },
  blueCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  blueCardHeaderText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  cardBody: {
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.separator,
  },
  statLabel: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  statValue: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  statusGrid: {
    flexDirection: 'row',
    padding: 12,
    gap: 8,
  },
  statusTile: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  statusNum: {
    fontSize: 20,
    fontWeight: '800',
  },
  statusName: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 3,
  },
  schemeTag: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  schemeTagText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
});
