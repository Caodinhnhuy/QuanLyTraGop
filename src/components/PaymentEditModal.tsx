import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { DatePickerModal } from './DatePickerModal';
import { Colors } from '../theme/colors';
import { InstallmentTerm } from '../types/loan';
import {
  formatNumberGrouped,
  formatVnd,
  getTodayVnDate,
  parseCurrencyDigits,
  parseVnDate,
} from '../utils/formatters';

interface PaymentEditModalProps {
  visible: boolean;
  term: InstallmentTerm | null;
  onClose: () => void;
  onSave: (paidAmount: number, paidDate: string, note?: string) => void;
}

export function PaymentEditModal({
  visible,
  term,
  onClose,
  onSave,
}: PaymentEditModalProps) {
  const [amountText, setAmountText] = useState('');
  const [dateText, setDateText] = useState('');
  const [noteText, setNoteText] = useState('');
  const [error, setError] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);

  useEffect(() => {
    if (term) {
      const initialAmount =
        term.paidAmount > 0 ? term.paidAmount : term.expectedAmount;
      setAmountText(formatNumberGrouped(initialAmount));
      setDateText(term.paidDate ?? getTodayVnDate());
      setNoteText(term.paymentNote ?? '');
      setError('');
    }
  }, [term]);

  if (!term) return null;

  const handleConfirm = () => {
    const paidAmount = parseCurrencyDigits(amountText);
    if (paidAmount > 0 && !parseVnDate(dateText)) {
      setError('Ngày đóng phải đúng định dạng DD/MM/YYYY (vd: 08/12/2026)');
      return;
    }
    onSave(paidAmount, dateText.trim() || getTodayVnDate(), noteText);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <Text style={styles.title}>
            Cập nhật Kỳ {term.termNumber} (Hẹn {term.dueDate})
          </Text>
          <Text style={styles.subtitle}>
            Số tiền phải đóng kỳ này: {formatVnd(term.expectedAmount)}
          </Text>

          <View style={styles.quickPresets}>
            <TouchableOpacity
              style={styles.presetChip}
              onPress={() => setAmountText(formatNumberGrouped(term.expectedAmount))}
            >
              <Text style={styles.presetText}>Đóng đủ</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.presetChip}
              onPress={() =>
                setAmountText(formatNumberGrouped(Math.round(term.expectedAmount / 2)))
              }
            >
              <Text style={styles.presetText}>Đóng 50%</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.presetChip, { backgroundColor: Colors.dangerSoft }]}
              onPress={() => setAmountText('0')}
            >
              <Text style={[styles.presetText, { color: Colors.danger }]}>
                Chưa đóng (0đ)
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.label}>Số tiền đã nhận (VNĐ)</Text>
          <TextInput
            style={styles.input}
            keyboardType="number-pad"
            value={amountText}
            onChangeText={(txt) => {
              const digits = parseCurrencyDigits(txt);
              setAmountText(digits > 0 ? formatNumberGrouped(digits) : txt === '' ? '' : '0');
            }}
            placeholder="0"
          />

          <Text style={styles.label}>Ngày thực đóng</Text>
          <TouchableOpacity
            style={styles.dateBtn}
            onPress={() => setShowDatePicker(true)}
          >
            <Text style={styles.dateBtnText}>{dateText || 'Chọn ngày'}</Text>
            <Ionicons name="calendar-outline" size={20} color={Colors.primary} />
          </TouchableOpacity>

          <Text style={styles.label}>Ghi chú (tuỳ chọn)</Text>
          <TextInput
            style={styles.input}
            value={noteText}
            onChangeText={setNoteText}
            placeholder="Vd: Chuyển khoản Vietcombank / Tiền mặt"
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={styles.actions}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>Huỷ</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleConfirm}>
              <Text style={styles.saveText}>Lưu kỳ đóng</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>

      <DatePickerModal
        visible={showDatePicker}
        title="Chọn ngày thực đóng"
        value={dateText}
        onSelect={(d) => setDateText(d)}
        onClose={() => setShowDatePicker(false)}
      />
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 4,
    marginBottom: 14,
  },
  quickPresets: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  presetChip: {
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  presetText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 6,
    marginTop: 8,
  },
  input: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.background,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  dateBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  errorText: {
    color: Colors.danger,
    fontSize: 13,
    marginTop: 8,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: Colors.neutralSoft,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelText: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 2,
    backgroundColor: Colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
