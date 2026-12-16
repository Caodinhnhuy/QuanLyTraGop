import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ContractCard } from '../components/ContractCard';
import { TypeSegmentedControl } from '../components/TypeSegmentedControl';
import { useContracts } from '../context/ContractsContext';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { exportContractsToExcel } from '../services/excelService';
import { Colors } from '../theme/colors';
import { ContractCategoryFilter } from '../types/loan';
import { appAlert } from '../utils/appAlert';
import { countContractsByType, filterContractsByType } from '../utils/contractType';
import {
  compareVnMonthYearDesc,
  formatCompactVnd,
  getTodayVnDate,
  getVnMonthYear,
} from '../utils/formatters';
import {
  computeContractSummary,
  sortContractsByUrgency,
} from '../utils/installmentEngine';
import { scoreContractMatch } from '../utils/smartSearch';

type FilterKey = 'all' | 'overdue' | 'due_soon' | 'on_track' | 'completed';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'overdue', label: 'Quá hạn' },
  { key: 'due_soon', label: 'Sắp đến hạn' },
  { key: 'on_track', label: 'Đang góp' },
  { key: 'completed', label: 'Đã tất toán' },
];

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Contracts'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function ContractsScreen({ navigation, route }: Props) {
  const { contracts, payNextTerm } = useContracts();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<ContractCategoryFilter>('all');
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const [selectedMonth, setSelectedMonth] = useState<string>('all');
  const today = getTodayVnDate();

  useEffect(() => {
    if (route.params?.initialFilter) {
      setActiveFilter(route.params.initialFilter);
    }
    if (route.params?.initialType) {
      setSelectedType(route.params.initialType);
    }
  }, [route.params?.initialFilter, route.params?.initialType]);

  const typeCounts = useMemo(() => countContractsByType(contracts), [contracts]);

  const typeScopedContracts = useMemo(
    () => filterContractsByType(contracts, selectedType),
    [contracts, selectedType]
  );

  const monthOptions = useMemo(() => {
    const countsByMonth = new Map<string, number>();
    for (const c of typeScopedContracts) {
      const m = getVnMonthYear(c.createdDate);
      if (m) {
        countsByMonth.set(m, (countsByMonth.get(m) ?? 0) + 1);
      }
    }
    return Array.from(countsByMonth.entries())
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

  const monthScopedContracts = useMemo(() => {
    if (selectedMonth === 'all') return typeScopedContracts;
    return typeScopedContracts.filter(
      (c) => getVnMonthYear(c.createdDate) === selectedMonth
    );
  }, [typeScopedContracts, selectedMonth]);

  const counts = useMemo(() => {
    const map: Record<FilterKey, number> = {
      all: monthScopedContracts.length,
      overdue: 0,
      due_soon: 0,
      on_track: 0,
      completed: 0,
    };
    for (const c of monthScopedContracts) {
      const st = computeContractSummary(c, today).overallStatus;
      map[st] += 1;
    }
    return map;
  }, [monthScopedContracts, today]);

  const monthStats = useMemo(() => {
    let totalExpected = 0;
    let totalPaid = 0;
    for (const c of monthScopedContracts) {
      const s = computeContractSummary(c, today);
      totalExpected += s.totalExpected;
      totalPaid += s.totalPaid;
    }
    return {
      totalExpected,
      totalPaid,
      remaining: Math.max(0, totalExpected - totalPaid),
    };
  }, [monthScopedContracts, today]);

  const filteredContracts = useMemo(() => {
    const trimmed = searchQuery.trim();
    const sorted = sortContractsByUrgency(monthScopedContracts, today);

    const statusFiltered = sorted.filter((c) => {
      if (activeFilter !== 'all') {
        const st = computeContractSummary(c, today).overallStatus;
        if (st !== activeFilter) return false;
      }
      return true;
    });

    if (!trimmed) return statusFiltered;

    return statusFiltered
      .map((c) => ({ contract: c, score: scoreContractMatch(c, trimmed) }))
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => item.contract);
  }, [monthScopedContracts, activeFilter, searchQuery, today]);

  const hiddenAllMatchesCount = useMemo(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) return 0;
    if (
      selectedType === 'all' &&
      activeFilter === 'all' &&
      selectedMonth === 'all'
    ) {
      return 0;
    }

    const totalMatches = contracts.filter(
      (c) => scoreContractMatch(c, trimmed) > 0
    ).length;
    return Math.max(0, totalMatches - filteredContracts.length);
  }, [
    contracts,
    filteredContracts.length,
    searchQuery,
    selectedType,
    activeFilter,
    selectedMonth,
  ]);

  const handleExportSelectedMonth = async () => {
    try {
      await exportContractsToExcel(
        contracts,
        selectedMonth === 'all' ? undefined : selectedMonth,
        selectedType
      );
    } catch (err) {
      appAlert(
        'Lỗi xuất Excel',
        err instanceof Error ? err.message : 'Không thể xuất file Excel.'
      );
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>
          {selectedType === 'ED'
            ? `Hồ sơ góp (${typeCounts.ED})`
            : selectedType === 'DL'
              ? `Vay tiền mặt (${typeCounts.DL})`
              : `Hồ sơ (${contracts.length})`}
        </Text>
        <TouchableOpacity
          style={[
            styles.addBtn,
            selectedType === 'DL' && { backgroundColor: '#6D28D9' },
          ]}
          onPress={() =>
            navigation.navigate('ContractForm', {
              initialType: selectedType === 'DL' ? 'DL' : 'ED',
            })
          }
        >
          <Ionicons name="add" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <TypeSegmentedControl
        value={selectedType}
        onChange={setSelectedType}
        counts={typeCounts}
        style={{ marginHorizontal: 16, marginBottom: 10 }}
      />

      {/* Search bar */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={Colors.primary} />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Tìm tên, Mã HĐ, 4 số SĐT, CCCD, địa chỉ..."
          placeholderTextColor={Colors.textTertiary}
          autoCorrect={false}
          returnKeyType="search"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearchQuery('')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Ionicons name="close-circle" size={19} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
      </View>

      {/* Realtime search status bar */}
      {searchQuery.trim().length > 0 && (
        <View style={styles.searchResultBar}>
          <Text style={styles.searchResultText}>
            Tìm thấy <Text style={styles.searchResultBold}>{filteredContracts.length}</Text> kết quả
          </Text>
          {hiddenAllMatchesCount > 0 && (
            <TouchableOpacity
              style={styles.expandSearchBtn}
              onPress={() => {
                setSelectedType('all');
                setSelectedMonth('all');
                setActiveFilter('all');
              }}
            >
              <Text style={styles.expandSearchText}>
                +{hiddenAllMatchesCount} ngoài bộ lọc (Xem tất cả)
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Month filter pills */}
      {monthOptions.length > 0 && (
        <View style={styles.monthFilterContainer}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            <TouchableOpacity
              style={[
                styles.monthChip,
                selectedMonth === 'all' && styles.monthChipActive,
              ]}
              onPress={() => setSelectedMonth('all')}
            >
              <Ionicons
                name="calendar-outline"
                size={13}
                color={selectedMonth === 'all' ? Colors.primaryDark : Colors.textSecondary}
              />
              <Text
                style={[
                  styles.monthChipText,
                  selectedMonth === 'all' && styles.monthChipTextActive,
                ]}
              >
                Tất cả tháng ({typeScopedContracts.length})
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
        </View>
      )}

      {/* Selected month summary + quick export */}
      {selectedMonth !== 'all' && (
        <View style={styles.monthSummaryBar}>
          <View style={styles.monthSummaryInfo}>
            <Text style={styles.monthSummaryTitle}>
              Tháng {selectedMonth} • {monthScopedContracts.length} hồ sơ
            </Text>
            <Text style={styles.monthSummarySub}>
              Đã thu {formatCompactVnd(monthStats.totalPaid)} / Còn lại{' '}
              {formatCompactVnd(monthStats.remaining)}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.monthExportBtn}
            onPress={handleExportSelectedMonth}
          >
            <Ionicons name="download-outline" size={15} color="#FFFFFF" />
            <Text style={styles.monthExportText}>Xuất Excel</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Filter pills */}
      <View style={styles.filterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map((f) => {
            const active = activeFilter === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setActiveFilter(f.key)}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {f.label} ({counts[f.key]})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredContracts}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <ContractCard
            contract={item}
            searchQuery={searchQuery}
            onPress={() =>
              navigation.navigate('ContractDetail', { contractId: item.id })
            }
            onQuickPayNext={() => payNextTerm(item.id)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="search-outline" size={38} color={Colors.textTertiary} />
            <Text style={styles.emptyText}>Không tìm thấy hồ sơ phù hợp</Text>
            {hiddenAllMatchesCount > 0 && (
              <TouchableOpacity
                style={styles.emptyResetBtn}
                onPress={() => {
                  setSelectedType('all');
                  setSelectedMonth('all');
                  setActiveFilter('all');
                }}
              >
                <Text style={styles.emptyResetText}>
                  Có {hiddenAllMatchesCount} kết quả ở tháng/trạng thái khác — Bấm để xem
                </Text>
              </TouchableOpacity>
            )}
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  addBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    marginHorizontal: 16,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  searchResultBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginTop: 8,
    gap: 8,
  },
  searchResultText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  searchResultBold: {
    fontWeight: '800',
    color: Colors.primary,
  },
  expandSearchBtn: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  expandSearchText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primary,
  },
  filterContainer: {
    marginTop: 8,
    marginBottom: 6,
  },
  monthFilterContainer: {
    marginTop: 10,
  },
  monthChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  monthChipActive: {
    backgroundColor: Colors.primarySoft,
    borderColor: Colors.primary,
  },
  monthChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  monthChipTextActive: {
    color: Colors.primaryDark,
    fontWeight: '700',
  },
  monthSummaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.primaryHero,
    marginHorizontal: 16,
    marginTop: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    gap: 10,
  },
  monthSummaryInfo: {
    flex: 1,
  },
  monthSummaryTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.goldAccent,
  },
  monthSummarySub: {
    fontSize: 12,
    color: '#FFFFFF',
    marginTop: 2,
  },
  monthExportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.success,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
  },
  monthExportText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  filterRow: {
    paddingHorizontal: 16,
    gap: 8,
  },
  filterChip: {
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  filterChipActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  listContent: {
    padding: 16,
    paddingBottom: 32,
  },
  emptyBox: {
    alignItems: 'center',
    paddingTop: 56,
    gap: 10,
  },
  emptyText: {
    fontSize: 15,
    color: Colors.textSecondary,
  },
  emptyResetBtn: {
    marginTop: 6,
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  emptyResetText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primary,
  },
});
