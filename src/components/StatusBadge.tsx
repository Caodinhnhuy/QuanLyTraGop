import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Colors } from '../theme/colors';
import { ContractOverallStatus } from '../types/loan';

interface StatusBadgeProps {
  status: ContractOverallStatus;
  overdueCount?: number;
}

export function StatusBadge({ status, overdueCount = 0 }: StatusBadgeProps) {
  let bg = Colors.primarySoft;
  let fg = Colors.primary;
  let border = '#C9DDFD';
  let label = 'Đang góp';

  if (status === 'completed') {
    bg = Colors.successSoft;
    fg = Colors.success;
    border = '#BBE8CB';
    label = 'Đã tất toán';
  } else if (status === 'overdue') {
    bg = Colors.dangerSoft;
    fg = Colors.danger;
    border = '#FACCD6';
    label = overdueCount > 0 ? `Quá hạn ${overdueCount} kỳ` : 'Quá hạn';
  } else if (status === 'due_soon') {
    bg = Colors.warningSoft;
    fg = Colors.warning;
    border = '#F9DEB3';
    label = 'Sắp đến hạn';
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg, borderColor: border }]}>
      <View style={[styles.dot, { backgroundColor: fg }]} />
      <Text style={[styles.text, { color: fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
  },
});
