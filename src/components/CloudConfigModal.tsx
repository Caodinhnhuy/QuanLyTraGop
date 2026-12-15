import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  isValidSupabaseConfig,
  loadSupabaseConfig,
  saveSupabaseConfig,
} from '../config/supabaseConfig';
import { resetSupabaseClientCache } from '../services/supabaseService';
import { Colors } from '../theme/colors';
import { appAlert } from '../utils/appAlert';

interface CloudConfigModalProps {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function CloudConfigModal({
  visible,
  onClose,
  onSaved,
}: CloudConfigModalProps) {
  const [url, setUrl] = useState('');
  const [anonKey, setAnonKey] = useState('');
  const redirectUri =
    Platform.OS === 'web' && typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : Linking.createURL('auth/callback');

  useEffect(() => {
    if (visible) {
      loadSupabaseConfig().then((cfg) => {
        setUrl(cfg.url);
        setAnonKey(cfg.anonKey);
      });
    }
  }, [visible]);

  const handleSave = async () => {
    const nextCfg = { url: url.trim(), anonKey: anonKey.trim() };
    if (!isValidSupabaseConfig(nextCfg)) {
      appAlert(
        'Thông tin chưa hợp lệ',
        'Project URL phải bắt đầu bằng https://... và Anon Key phải đầy đủ.'
      );
      return;
    }
    await saveSupabaseConfig(nextCfg);
    resetSupabaseClientCache();
    onSaved();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Kết nối Google Cloud (Supabase)</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={Colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <Text style={styles.desc}>
              Dán Project URL và Anon Key từ dự án Supabase miễn phí của bạn để bật
              đăng nhập Google và tự động lưu hồ sơ lên Cloud (xoá app cài lại vẫn còn).
            </Text>

            <TouchableOpacity
              style={styles.redirectBox}
              onPress={async () => {
                await Clipboard.setStringAsync(redirectUri);
                appAlert('Đã sao chép', redirectUri);
              }}
            >
              <View style={styles.redirectBody}>
                <Text style={styles.redirectLabel}>
                  Redirect URL (dán vào Supabase → URL Configuration):
                </Text>
                <Text style={styles.redirectValue}>{redirectUri}</Text>
              </View>
              <Ionicons name="copy-outline" size={18} color={Colors.primary} />
            </TouchableOpacity>

            <Text style={styles.label}>Supabase Project URL</Text>
            <TextInput
              style={styles.input}
              value={url}
              onChangeText={setUrl}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="https://xxxxx.supabase.co"
            />

            <Text style={styles.label}>Supabase Anon / Publishable Key</Text>
            <TextInput
              style={[styles.input, styles.multiline]}
              value={anonKey}
              onChangeText={setAnonKey}
              autoCapitalize="none"
              autoCorrect={false}
              multiline
              placeholder="eyJhbGciOi..."
            />

            <View style={styles.actions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
                <Text style={styles.cancelText}>Đóng</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveText}>Lưu cấu hình</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 34,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  desc: {
    fontSize: 13,
    color: Colors.textSecondary,
    lineHeight: 19,
    marginBottom: 12,
  },
  redirectBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: '#F4CDD4',
    padding: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  redirectBody: {
    flex: 1,
  },
  redirectLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  redirectValue: {
    fontSize: 12,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 8,
    marginBottom: 6,
  },
  input: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 16,
    color: Colors.textPrimary,
  },
  multiline: {
    minHeight: 72,
    textAlignVertical: 'top',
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
    fontSize: 15,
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
    fontSize: 15,
    fontWeight: '700',
  },
});
