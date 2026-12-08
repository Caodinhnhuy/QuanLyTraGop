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
import { useContracts } from '../context/ContractsContext';
import { MainTabParamList, RootStackParamList } from '../navigation/types';
import { Colors } from '../theme/colors';
import { getTodayVnDate, normalizeSearchText } from '../utils/formatters';
import {
  computeContractSummary,
  sortContractsByUrgency,
} from '../utils/installmentEngine';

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
  const [activeFilter, setActiveFilter] = useState<FilterKey>('all');
  const today = getTodayVnDate();

  useEffect(() => {
    if (route.params?.initialFilter) {
      setActiveFilter(route.params.initialFilter);
    }
  }, [route.params?.initialFilter]);

  const counts = useMemo(() => {
    const map: Record<FilterKey, number> = {
      all: contracts.length,
      overdue: 0,
      due_soon: 0,
      on_track: 0,
      completed: 0,
    };
    for (const c of contracts) {
      const st = computeContractSummary(c, today).overallStatus;
      map[st] += 1;
    }
    return map;
  }, [contracts, today]);

  const filteredContracts = useMemo(() => {
    const q = normalizeSearchText(searchQuery);
    const sorted = sortContractsByUrgency(contracts, today);

    return sorted.filter((c) => {
      if (activeFilter !== 'all') {
        const st = computeContractSummary(c, today).overallStatus;
        if (st !== activeFilter) return false;
      }

      if (!q) return true;
      const refsText = (c.references ?? [])
        .map((r) => `${r.name} ${r.phone} ${r.relationship}`)
        .join(' ');
      const haystack = normalizeSearchText(
        `${c.contractCode} ${c.customerName} ${c.nationalId} ${c.phone} ${c.address} ${c.productName ?? ''} ${refsText}`
      );
      return haystack.includes(q);
    });
  }, [contracts, activeFilter, searchQuery, today]);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Hồ sơ ({contracts.length})</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => navigation.navigate('ContractForm')}
        >
          <Ionicons name="add" size={22} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Search bar */}
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={Colors.textTertiary} />
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Tìm tên, Mã HĐ (ED...), SĐT, CCCD..."
          placeholderTextColor={Colors.textTertiary}
          clearButtonMode="while-editing"
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={18} color={Colors.textTertiary} />
          </TouchableOpacity>
        )}
      </View>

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
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) => (
          <ContractCard
            contract={item}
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
    fontSize: 15,
    color: Colors.textPrimary,
  },
  filterContainer: {
    marginTop: 10,
    marginBottom: 6,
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
});
