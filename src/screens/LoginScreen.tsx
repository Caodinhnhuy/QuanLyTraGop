import { Ionicons } from '@expo/vector-icons';
import * as AppleAuthentication from 'expo-apple-authentication';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BrandLogo } from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { Colors } from '../theme/colors';

export function LoginScreen() {
  const { appleAuthAvailable, signInWithApple, signInLocal } = useAuth();
  const [busy, setBusy] = useState(false);

  const handleAppleLogin = async () => {
    try {
      setBusy(true);
      await signInWithApple();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'ERR_REQUEST_CANCELED') {
        return;
      }
      Alert.alert(
        'Không thể đăng nhập Apple / iCloud',
        'Khi chạy thử qua Expo Go, Apple ID có thể bị giới hạn theo Bundle ID của Expo Go (bản build .ipa độc lập sẽ hỗ trợ đầy đủ).\n\nBạn có thể nhấn "Vào nhanh không cần Apple ID" bên dưới để sử dụng ngay.'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.topDecor}>
        <BrandLogo size="lg" />
        <Text style={styles.heroHeading}>Quản Lý Hồ Sơ Trả Góp</Text>
        <Text style={styles.heroSub}>
          Theo dõi lịch đóng tiền, quá hạn và xuất nhập Excel nhanh chóng trên iPhone
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Đăng nhập tài khoản</Text>
        <Text style={styles.cardDesc}>
          Sử dụng Apple ID / iCloud trên iPhone để bảo vệ và cá nhân hoá phiên làm việc của bạn.
        </Text>

        {busy ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.loadingText}>Đang xác thực Apple ID...</Text>
          </View>
        ) : (
          <>
            {appleAuthAvailable ? (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={14}
                style={styles.appleNativeBtn}
                onPress={handleAppleLogin}
              />
            ) : (
              <TouchableOpacity
                style={styles.appleFallbackBtn}
                onPress={handleAppleLogin}
              >
                <Ionicons name="logo-apple" size={20} color="#FFFFFF" />
                <Text style={styles.appleFallbackText}>
                  Đăng nhập bằng Apple / iCloud
                </Text>
              </TouchableOpacity>
            )}

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>hoặc</Text>
              <View style={styles.dividerLine} />
            </View>

            <TouchableOpacity
              style={styles.localBtn}
              onPress={() => signInLocal()}
            >
              <Ionicons name="person-circle-outline" size={20} color={Colors.primary} />
              <Text style={styles.localBtnText}>
                Vào nhanh (Dùng offline trên máy)
              </Text>
            </TouchableOpacity>
          </>
        )}

        <View style={styles.securityNote}>
          <Ionicons name="lock-closed-outline" size={15} color={Colors.textSecondary} />
          <Text style={styles.securityText}>
            Dữ liệu hồ sơ khách hàng được lưu trực tiếp trên iPhone của bạn.
          </Text>
        </View>
      </View>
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
  heroHeading: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
    marginTop: 22,
    textAlign: 'center',
  },
  heroSub: {
    color: '#DFC5CA',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
    paddingHorizontal: 12,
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
    marginBottom: 20,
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
  appleNativeBtn: {
    width: '100%',
    height: 52,
  },
  appleFallbackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#000000',
    height: 52,
    borderRadius: 14,
  },
  appleFallbackText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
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
    fontSize: 15,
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
  },
});
