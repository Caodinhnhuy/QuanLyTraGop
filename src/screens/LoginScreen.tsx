import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { appAlert } from '../utils/appAlert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandLogo } from '../components/BrandLogo';
import { CloudConfigModal } from '../components/CloudConfigModal';
import { useAuth } from '../context/AuthContext';
import { Colors } from '../theme/colors';

export function LoginScreen() {
  const {
    isCloudConfigured,
    refreshCloudConfig,
    signInWithGoogle,
    signInLocal,
  } = useAuth();
  const [busy, setBusy] = useState(false);
  const [showCloudConfig, setShowCloudConfig] = useState(false);

  const handleGoogleLogin = async () => {
    if (!isCloudConfigured) {
      setShowCloudConfig(true);
      return;
    }

    try {
      setBusy(true);
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === 'AUTH_CANCELED') {
        return;
      }
      if (msg === 'CLOUD_NOT_CONFIGURED') {
        setShowCloudConfig(true);
        return;
      }
      appAlert('Lỗi đăng nhập Google', msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topDecor}>
        <View style={styles.logoPill}>
          <BrandLogo size="lg" centered variant="light" />
        </View>
        <Text style={styles.heroHeading}>Quản Lý Hồ Sơ Trả Góp</Text>
        <Text style={styles.heroSub}>
          Đăng nhập Google để tự động lưu hồ sơ lên Cloud — xoá app cài lại dữ liệu
          vẫn còn nguyên.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Đăng nhập tài khoản</Text>
        <Text style={styles.cardDesc}>
          Hỗ trợ đồng bộ dữ liệu theo tài khoản Google trên mọi iPhone.
        </Text>

        {busy ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Đang kết nối tài khoản Google...</Text>
          </View>
        ) : (
          <>
            <TouchableOpacity
              style={styles.googleBtn}
              onPress={handleGoogleLogin}
            >
              <View style={styles.googleIconBox}>
                <Ionicons name="logo-google" size={18} color="#DB4437" />
              </View>
              <Text style={styles.googleBtnText}>
                {isCloudConfigured
                  ? 'Đăng nhập bằng Google'
                  : 'Đăng nhập bằng Google (Cài Cloud)'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cloudLinkBtn}
              onPress={() => setShowCloudConfig(true)}
            >
              <Ionicons name="cloud-outline" size={15} color={Colors.primary} />
              <Text style={styles.cloudLinkText}>
                {isCloudConfigured
                  ? 'Đã kết nối Cloud (chạm để sửa)'
                  : 'Cấu hình kết nối Supabase Cloud'}
              </Text>
            </TouchableOpacity>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>hoặc</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity
              style={styles.localBtn}
              onPress={() => signInLocal()}
            >
              <Ionicons name="phone-portrait-outline" size={19} color={Colors.primary} />
              <Text style={styles.localBtnText}>
                Vào nhanh (Lưu trực tiếp trên iPhone)
              </Text>
            </TouchableOpacity>
          </>
        )}

        <View style={styles.securityNote}>
          <Ionicons name="shield-checkmark-outline" size={15} color={Colors.textSecondary} />
          <Text style={styles.securityText}>
            Dữ liệu luôn được lưu sẵn trên máy kể cả khi mất mạng.
          </Text>
        </View>
      </View>

      <CloudConfigModal
        visible={showCloudConfig}
        onClose={() => setShowCloudConfig(false)}
        onSaved={async () => {
          await refreshCloudConfig();
          appAlert(
            'Đã lưu cấu hình Cloud',
            'Bây giờ bạn có thể bấm "Đăng nhập bằng Google" để bắt đầu đồng bộ.'
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.primaryHero,
    justifyContent: 'space-between',
    padding: 20,
  },
  topDecor: {
    alignItems: 'center',
    marginTop: 32,
  },
  logoPill: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
    elevation: 4,
  },
  heroHeading: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 22,
    textAlign: 'center',
  },
  heroSub: {
    color: '#CFE0FF',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
    paddingHorizontal: 10,
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 24,
    padding: 22,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  cardDesc: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 6,
    marginBottom: 18,
    lineHeight: 20,
  },
  loadingWrap: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 10,
  },
  loadingText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: Colors.primary,
    height: 52,
    borderRadius: 14,
    shadowColor: Colors.primaryDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  googleIconBox: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  googleBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  cloudLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 4,
  },
  cloudLinkText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: Colors.separator,
  },
  dividerText: {
    fontSize: 12,
    color: Colors.textTertiary,
    fontWeight: '600',
  },
  localBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: '#F4CDD4',
    height: 50,
    borderRadius: 14,
  },
  localBtnText: {
    color: Colors.primaryDark,
    fontSize: 14,
    fontWeight: '700',
  },
  securityNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 18,
  },
  securityText: {
    fontSize: 12,
    color: Colors.textSecondary,
    flexShrink: 1,
  },
});
