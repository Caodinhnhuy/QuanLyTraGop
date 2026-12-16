import { Ionicons } from '@expo/vector-icons';
import * as Updates from 'expo-updates';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { appAlert } from '../utils/appAlert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CloudConfigModal } from '../components/CloudConfigModal';
import { TypeSegmentedControl } from '../components/TypeSegmentedControl';
import { useAuth } from '../context/AuthContext';
import { useContracts } from '../context/ContractsContext';
import {
  exportContractsToExcel,
  exportSampleTemplateExcel,
  pickAndParseExcelFile,
} from '../services/excelService';
import { Colors } from '../theme/colors';
import { ContractCategoryFilter } from '../types/loan';
import { countContractsByType, filterContractsByType } from '../utils/contractType';
import { compareVnMonthYearDesc, getVnMonthYear } from '../utils/formatters';

export function DataSyncScreen() {
  const { user, signOut, refreshCloudConfig } = useAuth();
  const {
    contracts,
    syncStatus,
    syncError,
    syncNow,
    importContracts,
    loadSampleData,
    wipeAllData,
  } = useContracts();
  const [busy, setBusy] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [defaultTerms, setDefaultTerms] = useState('12');
  const [exportType, setExportType] = useState<ContractCategoryFilter>('all');
  const [exportMonth, setExportMonth] = useState<string>('all');
  const [showCloudModal, setShowCloudModal] = useState(false);

  const typeCounts = useMemo(() => countContractsByType(contracts), [contracts]);
  const typeScopedContracts = useMemo(
    () => filterContractsByType(contracts, exportType),
    [contracts, exportType]
  );

  const exportMonthOptions = useMemo(() => {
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
      exportMonth !== 'all' &&
      !exportMonthOptions.some((opt) => opt.month === exportMonth)
    ) {
      setExportMonth('all');
    }
  }, [exportMonthOptions, exportMonth]);

  const exportCount = useMemo(() => {
    if (exportMonth === 'all') return typeScopedContracts.length;
    return exportMonthOptions.find((o) => o.month === exportMonth)?.count ?? 0;
  }, [typeScopedContracts.length, exportMonth, exportMonthOptions]);

  const handleCheckOtaUpdate = async () => {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined') {
        window.location.reload();
      }
      return;
    }
    if (!Updates.isEnabled) {
      appAlert(
        'Chưa bật cập nhật OTA',
        'Tính năng này hoạt động trên bản .ipa đã cấu hình EAS Update (chạy npx eas update:configure trước khi build .ipa).'
      );
      return;
    }
    try {
      setCheckingUpdate(true);
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable) {
        appAlert('Đang ở bản mới nhất', 'Ứng dụng chưa có bản cập nhật mới.');
        return;
      }
      await Updates.fetchUpdateAsync();
      appAlert(
        'Đã tải xong bản cập nhật mới',
        'Ứng dụng sẽ khởi động lại ngay để áp dụng giao diện & tính năng mới.',
        [
          {
            text: 'Cập nhật ngay',
            onPress: () => {
              Updates.reloadAsync().catch(() => {});
            },
          },
        ]
      );
    } catch (err) {
      appAlert(
        'Lỗi kiểm tra cập nhật',
        err instanceof Error ? err.message : 'Vui lòng kiểm tra kết nối mạng.'
      );
    } finally {
      setCheckingUpdate(false);
    }
  };

  const handleImportExcel = async () => {
    try {
      setBusy(true);
      const parsedTerms = Math.max(1, parseInt(defaultTerms, 10) || 12);
      const result = await pickAndParseExcelFile(parsedTerms);
      if (!result) return;

      if (result.contracts.length === 0) {
        appAlert(
          'Không đọc được dữ liệu',
          `File "${result.fileName}" không có dòng hợp lệ nào (cần cột MÃ HĐ hoặc TÊN KHÁCH HÀNG).`
        );
        return;
      }

      appAlert(
        'Xác nhận nhập Excel',
        `Đã đọc ${result.contracts.length} hồ sơ từ "${result.fileName}"${
          result.skippedRows > 0 ? ` (bỏ qua ${result.skippedRows} dòng trống)` : ''
        }.\n\nBạn muốn gộp vào dữ liệu hiện có hay thay thế toàn bộ?`,
        [
          { text: 'Huỷ', style: 'cancel' },
          {
            text: 'Gộp (cập nhật trùng Mã HĐ)',
            onPress: async () => {
              const stats = await importContracts(result.contracts, 'merge');
              appAlert(
                'Nhập thành công',
                `Đã thêm mới ${stats.added} hồ sơ, cập nhật ${stats.updated} hồ sơ.`
              );
            },
          },
          {
            text: 'Thay thế tất cả',
            style: 'destructive',
            onPress: async () => {
              const stats = await importContracts(result.contracts, 'replace');
              appAlert('Nhập thành công', `Đã nạp ${stats.added} hồ sơ.`);
            },
          },
        ]
      );
    } catch (err) {
      appAlert(
        'Lỗi đọc file Excel',
        err instanceof Error ? err.message : 'Vui lòng kiểm tra lại định dạng file .xlsx/.csv.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleExportExcel = async () => {
    if (contracts.length === 0) {
      appAlert('Chưa có dữ liệu', 'Hãy thêm ít nhất 1 hồ sơ trước khi xuất Excel.');
      return;
    }
    try {
      setBusy(true);
      await exportContractsToExcel(
        contracts,
        exportMonth === 'all' ? undefined : exportMonth,
        exportType
      );
    } catch (err) {
      appAlert(
        'Lỗi xuất Excel',
        err instanceof Error ? err.message : 'Không thể tạo file Excel.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      setBusy(true);
      await exportSampleTemplateExcel();
    } catch (err) {
      appAlert(
        'Lỗi tạo file mẫu',
        err instanceof Error ? err.message : 'Không thể tạo file mẫu.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleWipe = () => {
    appAlert(
      'Xoá toàn bộ dữ liệu?',
      'Thao tác này sẽ xoá sạch tất cả hồ sơ đang lưu trên máy. Hãy xuất Excel sao lưu trước khi xoá!',
      [
        { text: 'Huỷ', style: 'cancel' },
        {
          text: 'Xoá sạch',
          style: 'destructive',
          onPress: wipeAllData,
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.largeTitle}>Excel & Dữ liệu</Text>
        <Text style={styles.subtitle}>
          Chuyển dữ liệu từ file Excel cũ vào app hoặc xuất báo cáo gửi qua Zalo/Files.
        </Text>

        {busy && (
          <View style={styles.busyBanner}>
            <ActivityIndicator color={Colors.primary} />
            <Text style={styles.busyText}>Đang xử lý file Excel...</Text>
          </View>
        )}

        {/* Import Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconBox, { backgroundColor: Colors.primarySoft }]}>
              <Ionicons name="cloud-upload-outline" size={22} color={Colors.primary} />
            </View>
            <View style={styles.cardTitleWrap}>
              <Text style={styles.cardTitle}>Nhập từ file Excel (.xlsx / .csv)</Text>
              <Text style={styles.cardDesc}>
                Tự động nhận các cột: NGÀY LÊN HỒ SƠ, MÃ HĐ, TÊN KHÁCH HÀNG, Giới tính,
                CCCD/ CMND, Số điện thoại, Địa chỉ và giữ nguyên số 0 đầu.
              </Text>
            </View>
          </View>

          <Text style={styles.inputLabel}>
            Số kỳ mặc định (nếu file Excel chưa có cột SỐ KỲ):
          </Text>
          <TextInput
            style={styles.input}
            value={defaultTerms}
            onChangeText={setDefaultTerms}
            keyboardType="number-pad"
            placeholder="12"
          />

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleImportExcel}
            disabled={busy}
          >
            <Ionicons name="document-attach-outline" size={18} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Chọn file Excel để nhập</Text>
          </TouchableOpacity>
        </View>

        {/* Export Card */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconBox, { backgroundColor: Colors.successSoft }]}>
              <Ionicons name="share-outline" size={22} color={Colors.success} />
            </View>
            <View style={styles.cardTitleWrap}>
              <Text style={styles.cardTitle}>Xuất ra Excel (.xlsx)</Text>
              <Text style={styles.cardDesc}>
                Tự tách riêng sheet ED (Hồ sơ góp), DL (Vay tiền mặt) và Chi tiết từng kỳ
                để sao lưu hoặc gửi báo cáo qua Zalo, Files.
              </Text>
            </View>
          </View>

          <View style={styles.monthSelectorWrap}>
            <Text style={styles.inputLabel}>Chọn loại hồ sơ muốn xuất:</Text>
            <TypeSegmentedControl
              value={exportType}
              onChange={setExportType}
              counts={typeCounts}
            />
          </View>

          {exportMonthOptions.length > 0 && (
            <View style={styles.monthSelectorWrap}>
              <Text style={styles.inputLabel}>Chọn tháng muốn xuất:</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.monthChipRow}
              >
                <TouchableOpacity
                  style={[
                    styles.monthChip,
                    exportMonth === 'all' && styles.monthChipActive,
                  ]}
                  onPress={() => setExportMonth('all')}
                >
                  <Text
                    style={[
                      styles.monthChipText,
                      exportMonth === 'all' && styles.monthChipTextActive,
                    ]}
                  >
                    Tất cả ({typeScopedContracts.length})
                  </Text>
                </TouchableOpacity>
                {exportMonthOptions.map((opt) => {
                  const active = exportMonth === opt.month;
                  return (
                    <TouchableOpacity
                      key={opt.month}
                      style={[
                        styles.monthChip,
                        active && styles.monthChipActive,
                      ]}
                      onPress={() => setExportMonth(opt.month)}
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

          <TouchableOpacity
            style={[styles.primaryBtn, { backgroundColor: Colors.success }]}
            onPress={handleExportExcel}
            disabled={busy}
          >
            <Ionicons name="download-outline" size={18} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>
              {exportMonth === 'all'
                ? `Xuất tất cả ${exportCount} hồ sơ ra Excel`
                : `Xuất ${exportCount} hồ sơ (Tháng ${exportMonth}) ra Excel`}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={handleDownloadTemplate}
            disabled={busy}
          >
            <Text style={styles.secondaryBtnText}>Tải file Excel mẫu chuẩn</Text>
          </TouchableOpacity>
        </View>

        {/* Utilities */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Tiện ích dữ liệu</Text>
          <TouchableOpacity
            style={styles.rowAction}
            onPress={async () => {
              await loadSampleData();
              appAlert('Đã nạp dữ liệu mẫu', 'Bạn có thể xem thử ở tab Tổng quan & Hồ sơ.');
            }}
          >
            <Ionicons name="sparkles-outline" size={20} color={Colors.primary} />
            <Text style={styles.rowActionText}>Nạp 4 hồ sơ mẫu để dùng thử</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.rowAction, { borderBottomWidth: 0 }]}
            onPress={handleWipe}
          >
            <Ionicons name="trash-outline" size={20} color={Colors.danger} />
            <Text style={[styles.rowActionText, { color: Colors.danger }]}>
              Xoá toàn bộ dữ liệu trên máy
            </Text>
          </TouchableOpacity>
        </View>

        {/* Account & Google Cloud Sync */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Tài khoản & Đồng bộ Google Cloud</Text>
          <View style={styles.accountRow}>
            <View style={[styles.iconBox, { backgroundColor: Colors.primarySoft }]}>
              <Ionicons
                name={
                  user?.provider === 'google'
                    ? 'logo-google'
                    : user?.provider === 'apple'
                      ? 'logo-apple'
                      : 'person-outline'
                }
                size={22}
                color={Colors.primary}
              />
            </View>
            <View style={styles.cardTitleWrap}>
              <Text style={styles.accountName}>
                {user?.fullName || 'Người dùng'}
              </Text>
              <Text style={styles.accountMeta}>
                {user?.provider === 'google'
                  ? user.email || 'Đã đăng nhập Google'
                  : 'Đang dùng chế độ Offline trên máy'}
              </Text>
              {user?.provider === 'google' && (
                <Text
                  style={[
                    styles.syncBadgeText,
                    {
                      color:
                        syncStatus === 'error'
                          ? Colors.danger
                          : syncStatus === 'synced'
                            ? Colors.success
                            : Colors.warning,
                    },
                  ]}
                >
                  {syncStatus === 'synced'
                    ? '● Đã đồng bộ lên Google Cloud'
                    : syncStatus === 'syncing'
                      ? '● Đang đồng bộ...'
                      : `● Lỗi đồng bộ: ${syncError || 'Thử lại'}`}
                </Text>
              )}
            </View>
          </View>

          {user?.provider === 'google' && (
            <TouchableOpacity
              style={[styles.secondaryBtn, { marginTop: 0, marginBottom: 10 }]}
              onPress={async () => {
                const res = await syncNow();
                if (res.ok) {
                  appAlert('Đồng bộ hoàn tất', 'Dữ liệu đã được lưu an toàn lên Google Cloud.');
                } else {
                  appAlert('Lỗi đồng bộ', res.error || 'Không thể kết nối Supabase.');
                }
              }}
            >
              <Text style={styles.secondaryBtnText}>Đồng bộ Google Cloud ngay</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[styles.secondaryBtn, { marginTop: 0, marginBottom: 10 }]}
            onPress={handleCheckOtaUpdate}
            disabled={checkingUpdate}
          >
            <Text style={styles.secondaryBtnText}>
              {checkingUpdate
                ? 'Đang kiểm tra cập nhật...'
                : 'Kiểm tra cập nhật ứng dụng (OTA)'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.secondaryBtn, { marginTop: 0, marginBottom: 10 }]}
            onPress={() => setShowCloudModal(true)}
          >
            <Text style={styles.secondaryBtnText}>Cấu hình Cloud (Supabase)</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.logoutBtn}
            onPress={() => {
              appAlert('Đăng xuất?', 'Bạn muốn đăng xuất khỏi tài khoản hiện tại?', [
                { text: 'Huỷ', style: 'cancel' },
                { text: 'Đăng xuất', style: 'destructive', onPress: signOut },
              ]);
            }}
          >
            <Ionicons name="log-out-outline" size={18} color={Colors.danger} />
            <Text style={styles.logoutText}>
              {user?.provider === 'local'
                ? 'Đổi sang đăng nhập Google'
                : 'Đăng xuất'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <CloudConfigModal
        visible={showCloudModal}
        onClose={() => setShowCloudModal(false)}
        onSaved={async () => {
          await refreshCloudConfig();
          appAlert('Đã lưu cấu hình Cloud');
        }}
      />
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
  largeTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    color: Colors.textSecondary,
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 20,
  },
  busyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.primarySoft,
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
  },
  busyText: {
    color: Colors.primary,
    fontWeight: '600',
  },
  card: {
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
  },
  cardHeader: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleWrap: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  cardDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
    lineHeight: 18,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  monthSelectorWrap: {
    marginBottom: 12,
  },
  monthChipRow: {
    gap: 8,
  },
  monthChip: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.cardBorder,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  monthChipActive: {
    backgroundColor: Colors.successSoft,
    borderColor: Colors.success,
  },
  monthChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  monthChipTextActive: {
    color: Colors.success,
    fontWeight: '700',
  },
  input: {
    backgroundColor: Colors.background,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 12,
    color: Colors.textPrimary,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    paddingVertical: 13,
    borderRadius: 12,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    marginTop: 10,
    backgroundColor: Colors.neutralSoft,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  rowAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.separator,
  },
  rowActionText: {
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textPrimary,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
    marginBottom: 14,
  },
  accountName: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  accountMeta: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  syncBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.dangerSoft,
    paddingVertical: 12,
    borderRadius: 12,
  },
  logoutText: {
    color: Colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
});
