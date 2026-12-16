import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View, ViewStyle } from 'react-native';
import { Colors } from '../theme/colors';
import { ContractCategoryFilter } from '../types/loan';

interface TypeSegmentedControlProps {
  value: ContractCategoryFilter;
  onChange: (value: ContractCategoryFilter) => void;
  counts?: { all: number; ED: number; DL: number };
  style?: ViewStyle;
}

const OPTIONS: { key: ContractCategoryFilter; label: string; activeColor: string }[] = [
  { key: 'all', label: 'Tất cả', activeColor: Colors.primary },
  { key: 'ED', label: 'ED • Góp', activeColor: Colors.primary },
  { key: 'DL', label: 'DL • Tiền mặt', activeColor: '#6D28D9' },
];

export function TypeSegmentedControl({
  value,
  onChange,
  counts,
  style,
}: TypeSegmentedControlProps) {
  return (
    <View style={[styles.container, style]}>
      {OPTIONS.map((opt) => {
        const active = value === opt.key;
        const count = counts ? counts[opt.key] : undefined;
        const text = count !== undefined ? `${opt.label} (${count})` : opt.label;
        return (
          <TouchableOpacity
            key={opt.key}
            style={[
              styles.segment,
              active && {
                backgroundColor: opt.activeColor,
                shadowColor: opt.activeColor,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.2,
                shadowRadius: 4,
                elevation: 2,
              },
            ]}
            activeOpacity={0.8}
            onPress={() => onChange(opt.key)}
          >
            <Text
              numberOfLines={1}
              style={[styles.label, active && styles.labelActive]}
            >
              {text}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#E8EFFB',
    borderRadius: 14,
    padding: 4,
    gap: 4,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  segment: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  labelActive: {
    color: '#FFFFFF',
  },
});
