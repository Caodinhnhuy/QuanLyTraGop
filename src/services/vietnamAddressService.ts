import AsyncStorage from '@react-native-async-storage/async-storage';

export interface VnProvince {
  code: string;
  name: string;
}

export interface VnWard {
  code: string;
  name: string;
}

const PROVINCES_CACHE_KEY = '@quan_ly_tra_gop/vn_provinces_v2';
const WARDS_CACHE_PREFIX = '@quan_ly_tra_gop/vn_wards_v2_';

/**
 * Danh sách 34 Tỉnh / Thành phố trực thuộc TW sau sắp xếp năm 2025 (Nghị quyết 202/2025/QH15)
 * dùng làm dữ liệu sẵn có (offline-first).
 */
export const OFFLINE_34_PROVINCES: VnProvince[] = [
  { code: '68', name: 'Tỉnh Lâm Đồng' },
  { code: '79', name: 'Thành phố Hồ Chí Minh' },
  { code: '01', name: 'Thành phố Hà Nội' },
  { code: '48', name: 'Thành phố Đà Nẵng' },
  { code: '31', name: 'Thành phố Hải Phòng' },
  { code: '92', name: 'Thành phố Cần Thơ' },
  { code: '46', name: 'Thành phố Huế' },
  { code: '56', name: 'Tỉnh Khánh Hòa' },
  { code: '66', name: 'Tỉnh Đắk Lắk' },
  { code: '64', name: 'Tỉnh Gia Lai' },
  { code: '75', name: 'Tỉnh Đồng Nai' },
  { code: '72', name: 'Tỉnh Tây Ninh' },
  { code: '87', name: 'Tỉnh Đồng Tháp' },
  { code: '86', name: 'Tỉnh Vĩnh Long' },
  { code: '89', name: 'Tỉnh An Giang' },
  { code: '96', name: 'Tỉnh Cà Mau' },
  { code: '51', name: 'Tỉnh Quảng Ngãi' },
  { code: '45', name: 'Tỉnh Quảng Trị' },
  { code: '42', name: 'Tỉnh Hà Tĩnh' },
  { code: '40', name: 'Tỉnh Nghệ An' },
  { code: '38', name: 'Tỉnh Thanh Hóa' },
  { code: '37', name: 'Tỉnh Ninh Bình' },
  { code: '33', name: 'Tỉnh Hưng Yên' },
  { code: '27', name: 'Tỉnh Bắc Ninh' },
  { code: '25', name: 'Tỉnh Phú Thọ' },
  { code: '22', name: 'Tỉnh Quảng Ninh' },
  { code: '20', name: 'Tỉnh Lạng Sơn' },
  { code: '19', name: 'Tỉnh Thái Nguyên' },
  { code: '14', name: 'Tỉnh Sơn La' },
  { code: '12', name: 'Tỉnh Lai Châu' },
  { code: '11', name: 'Tỉnh Điện Biên' },
  { code: '10', name: 'Tỉnh Lào Cai' },
  { code: '08', name: 'Tỉnh Tuyên Quang' },
  { code: '04', name: 'Tỉnh Cao Bằng' },
];

/**
 * Một số phường/xã mới tiêu biểu tại Lâm Đồng để chọn ngay kể cả khi mất mạng.
 */
const OFFLINE_LAM_DONG_WARDS: VnWard[] = [
  { code: 'ld_xh', name: 'Phường Xuân Hương - Đà Lạt' },
  { code: 'ld_lv', name: 'Phường Lâm Viên - Đà Lạt' },
  { code: 'ld_cl', name: 'Phường Cam Ly - Đà Lạt' },
  { code: 'ld_xt', name: 'Phường Xuân Trường - Đà Lạt' },
  { code: 'ld_lb', name: 'Phường Lang Biang - Đà Lạt' },
  { code: 'ld_nb', name: 'Xã Nam Ban Lâm Hà' },
  { code: 'ld_dv', name: 'Xã Đinh Văn Lâm Hà' },
  { code: 'ld_dt', name: 'Xã Đức Trọng' },
  { code: 'ld_lh', name: 'Xã Liên Hiệp' },
  { code: 'ld_dn', name: 'Xã Đơn Dương' },
  { code: 'ld_bl1', name: 'Phường 1 Bảo Lộc' },
  { code: 'ld_bl2', name: 'Phường 2 Bảo Lộc' },
  { code: 'ld_dl', name: 'Xã Di Linh' },
];

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 4500): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function getProvinces2025(): Promise<VnProvince[]> {
  try {
    const cached = await AsyncStorage.getItem(PROVINCES_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as VnProvince[];
      if (Array.isArray(parsed) && parsed.length >= 30) {
        return parsed;
      }
    }
  } catch {
    // ignore cache error
  }

  // Try provinces.open-api.vn v2 first, then 34tinhthanh.com
  try {
    const data = await fetchJsonWithTimeout<{ code: number | string; name: string }[]>(
      'https://provinces.open-api.vn/api/v2/'
    );
    if (Array.isArray(data) && data.length > 0) {
      const normalized = data.map((p) => ({
        code: String(p.code),
        name: p.name,
      }));
      await AsyncStorage.setItem(PROVINCES_CACHE_KEY, JSON.stringify(normalized));
      return normalized;
    }
  } catch {
    // fallback to 34tinhthanh.com
  }

  try {
    const data = await fetchJsonWithTimeout<
      { province_code: string; name: string }[]
    >('https://34tinhthanh.com/api/provinces');
    if (Array.isArray(data) && data.length > 0) {
      const normalized = data.map((p) => ({
        code: String(p.province_code),
        name: p.name,
      }));
      await AsyncStorage.setItem(PROVINCES_CACHE_KEY, JSON.stringify(normalized));
      return normalized;
    }
  } catch {
    // fallback offline
  }

  return OFFLINE_34_PROVINCES;
}

export async function getWardsByProvince2025(
  province: VnProvince
): Promise<{ wards: VnWard[]; fromOfflineFallback: boolean }> {
  const cacheKey = `${WARDS_CACHE_PREFIX}${province.code}`;

  try {
    const cached = await AsyncStorage.getItem(cacheKey);
    if (cached) {
      const parsed = JSON.parse(cached) as VnWard[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { wards: parsed, fromOfflineFallback: false };
      }
    }
  } catch {
    // ignore cache error
  }

  // Try provinces.open-api.vn v2/p/{code}?depth=2
  try {
    const numericCode = parseInt(province.code, 10);
    if (Number.isFinite(numericCode)) {
      const data = await fetchJsonWithTimeout<{
        wards?: { code: number | string; name: string }[];
      }>(`https://provinces.open-api.vn/api/v2/p/${numericCode}?depth=2`);
      if (data && Array.isArray(data.wards) && data.wards.length > 0) {
        const wards = data.wards.map((w) => ({
          code: String(w.code),
          name: w.name,
        }));
        await AsyncStorage.setItem(cacheKey, JSON.stringify(wards));
        return { wards, fromOfflineFallback: false };
      }
    }
  } catch {
    // try 34tinhthanh.com
  }

  try {
    const paddedCode = province.code.length === 1 ? `0${province.code}` : province.code;
    const data = await fetchJsonWithTimeout<
      { ward_code: string; ward_name: string }[]
    >(`https://34tinhthanh.com/api/wards?province_code=${encodeURIComponent(paddedCode)}`);
    if (Array.isArray(data) && data.length > 0) {
      const wards = data.map((w) => ({
        code: String(w.ward_code),
        name: w.ward_name,
      }));
      await AsyncStorage.setItem(cacheKey, JSON.stringify(wards));
      return { wards, fromOfflineFallback: false };
    }
  } catch {
    // fallback offline
  }

  if (province.name.toLowerCase().includes('lâm đồng') || province.code === '68') {
    return { wards: OFFLINE_LAM_DONG_WARDS, fromOfflineFallback: true };
  }

  return { wards: [], fromOfflineFallback: true };
}
