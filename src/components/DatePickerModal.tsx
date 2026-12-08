import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Colors } from '../theme/colors';
import {
  addMonthsClamped,
  daysInMonth,
  formatDateParts,
  getTodayVnDate,
  parseVnDate,
} from '../utils/formatters';

interface DatePickerModalProps {
  visible: boolean;
  title?: string;
  value: string; // DD/MM/YYYY
  onSelect: (vnDate: string) => void;
  onClose: () => void;
}

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export function DatePickerModal({
  visible,
  title = 'Chọn ngày',
  value,
  onSelect,
  onClose,
}: DatePickerModalProps) {
  const todayStr = getTodayVnDate();
  const todayParts = parseVnDate(todayStr)!;

  const [viewYear, setViewYear] = useState(todayParts.year);
  const [viewMonth, setViewMonth] = useState(todayParts.month);
  const [showMonthYearGrid, setShowMonthYearGrid] = useState(false);

  useEffect(() => {
    if (visible) {
      const parsed = parseVnDate(value) ?? todayParts;
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
      setShowMonthYearGrid(false);
    }
  }, [visible, value]);

  const calendarCells = useMemo(() => {
    const totalDays = daysInMonth(viewYear, viewMonth);
    const firstDayJs = new Date(viewYear, viewMonth - 1, 1).getDay(); // 0=Sun..6=Sat
    const leadingBlanks = firstDayJs === 0 ? 6 : firstDayJs - 1; // Monday first

    const cells: (number | null)[] = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= totalDays; d++) {
      cells.push(d);
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    while (m < 1) {
      m += 12;
      y -= 1;
    }
    while (m > 12) {
      m -= 12;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
  };

  const pickDate = (day: number) => {
    onSelect(formatDateParts({ year: viewYear, month: viewMonth, day }));
    onClose();
  };

  const yesterdayStr = (() => {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return formatDateParts({
      day: d.getDate(),
      month: d.getMonth() + 1,
      year: d.getFullYear(),
    });
  })();

  const yearChoices = useMemo(() => {
    const base = todayParts.year;
    return [base - 2, base - 1, base, base + 1, base + 2];
  }, [todayParts.year]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.dialog}>
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Quick presets */}
          <View style={styles.quickRow}>
            <TouchableOpacity
              style={styles.quickChip}
              onPress={() => {
                onSelect(todayStr);
                onClose();
              }}
            >
              <Text style={styles.quickText}>Hôm nay</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickChip}
              onPress={() => {
                onSelect(yesterdayStr);
                onClose();
              }}
            >
              <Text style={styles.quickText}>Hôm qua</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.quickChip}
              onPress={() => {
                const base = parseVnDate(value) ? value : todayStr;
                onSelect(addMonthsClamped(base, 1));
                onClose();
              }}
            >
              <Text style={styles.quickText}>+1 tháng</Text>
            </TouchableOpacity>
          </View>

          {/* Month / Year selector */}
          <View style={styles.monthBar}>
            <TouchableOpacity style={styles.navArrow} onPress={() => shiftMonth(-1)}>
              <Ionicons name="chevron-back" size={20} color={Colors.primary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.monthTitleBtn}
              onPress={() => setShowMonthYearGrid((v) => !v)}
            >
              <Text style={styles.monthTitle}>
                Tháng {viewMonth} / {viewYear}
              </Text>
              <Ionicons
                name={showMonthYearGrid ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={Colors.primary}
              />
            </TouchableOpacity>

            <TouchableOpacity style={styles.navArrow} onPress={() => shiftMonth(1)}>
              <Ionicons name="chevron-forward" size={20} color={Colors.primary} />
            </TouchableOpacity>
          </View>

          {showMonthYearGrid ? (
            <View style={styles.pickerGridWrap}>
              <Text style={styles.subLabel}>Chọn năm</Text>
              <View style={styles.yearRow}>
                {yearChoices.map((y) => (
                  <TouchableOpacity
                    key={y}
                    style={[styles.gridChip, viewYear === y && styles.gridChipActive]}
                    onPress={() => setViewYear(y)}
                  >
                    <Text
                      style={[
                        styles.gridChipText,
                        viewYear === y && styles.gridChipTextActive,
                      ]}
                    >
                      {y}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={styles.subLabel}>Chọn tháng</Text>
              <View style={styles.monthsGrid}>
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                  <TouchableOpacity
                    key={m}
                    style={[
                      styles.monthCell,
                      viewMonth === m && styles.gridChipActive,
                    ]}
                    onPress={() => {
                      setViewMonth(m);
                      setShowMonthYearGrid(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.gridChipText,
                        viewMonth === m && styles.gridChipTextActive,
                      ]}
                    >
                      Th {m}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ) : (
            <>
              <View style={styles.weekRow}>
                {WEEKDAYS.map((w) => (
                  <Text key={w} style={styles.weekLabel}>
                    {w}
                  </Text>
                ))}
              </View>

              <View style={styles.daysGrid}>
                {calendarCells.map((day, idx) => {
                  if (day === null) {
                    return <View key={`empty_${idx}`} style={styles.dayCell} />;
                  }
                  const cellStr = formatDateParts({
                    year: viewYear,
                    month: viewMonth,
                    day,
                  });
                  const isSelected = cellStr === value;
                  const isToday = cellStr === todayStr;

                  return (
                    <TouchableOpacity
                      key={cellStr}
                      style={styles.dayCell}
                      onPress={() => pickDate(day)}
                    >
                      <View
                        style={[
                          styles.dayCircle,
                          isToday && !isSelected && styles.dayToday,
                          isSelected && styles.daySelected,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            isToday && !isSelected && { color: Colors.primary },
                            isSelected && styles.daySelectedText,
                          ]}
                        >
                          {day}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.42)',
    justifyContent: 'center',
    padding: 18,
  },
  dialog: {
    backgroundColor: Colors.card,
    borderRadius: 22,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  closeBtn: {
    padding: 4,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  quickChip: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  quickText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  monthBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background,
    borderRadius: 12,
    paddingVertical: 6,
    paddingHorizontal: 8,
    marginBottom: 10,
  },
  navArrow: {
    padding: 6,
  },
  monthTitleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  monthTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 4,
  },
  weekLabel: {
    width: '14.2857%',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    paddingVertical: 4,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
  },
  dayCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayToday: {
    borderWidth: 1.5,
    borderColor: Colors.primary,
  },
  daySelected: {
    backgroundColor: Colors.primary,
  },
  dayText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  daySelectedText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  pickerGridWrap: {
    paddingVertical: 6,
  },
  subLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
    marginTop: 6,
  },
  yearRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  gridChip: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingVertical: 9,
    borderRadius: 10,
    alignItems: 'center',
  },
  monthsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  monthCell: {
    width: '23%',
    backgroundColor: Colors.background,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
  },
  gridChipActive: {
    backgroundColor: Colors.primary,
  },
  gridChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  gridChipTextActive: {
    color: '#FFFFFF',
  },
});
