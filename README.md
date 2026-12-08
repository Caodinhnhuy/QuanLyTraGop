# Quản Lý Trả Góp — Ứng dụng iOS

Ứng dụng iOS quản lý hồ sơ cho vay và trả góp theo kỳ cố định, thay thế file Excel truyền thống bằng giao diện trực quan trên iPhone: theo dõi tiến độ đóng từng kỳ, cảnh báo hồ sơ quá hạn / sắp đến hạn, gọi điện 1 chạm, và nhập/xuất trực tiếp file Excel (`.xlsx` / `.csv`).

## Tính năng chính
- **Khớp hoàn toàn cấu trúc Excel của bạn**:
  - `NGÀY LÊN HỒ SƠ`, `MÃ HĐ` (vd: `ED041965044`), `TÊN KHÁCH HÀNG`, `Giới tính`, `CCCD/ CMND` (giữ nguyên số 0 đầu), `Số điện thoại` (hỗ trợ nhiều số như `0919910079 - 0862993153` và gọi 1 chạm), `Địa chỉ`.
- **Quản lý trả góp theo kỳ cố định**:
  - Nhập tổng tiền, số kỳ (3, 6, 9, 12, 18, 24 tháng hoặc tuỳ chỉnh), tiền mỗi kỳ, ngày đóng kỳ đầu -> tự động tạo lịch trả góp.
  - **Check đóng tiền nhanh**: Nút `Thu kỳ X` ngay trên danh sách hoặc chạm tick từng kỳ trong chi tiết hợp đồng; hỗ trợ ghi nhận **đóng thiếu (một phần)**, ngày thực đóng và ghi chú.
  - Tự động phân loại: **Quá hạn** (đỏ), **Sắp đến hạn trong 5 ngày** (cam), **Đang góp** (xanh dương), **Đã tất toán** (xanh lá).
- **Tìm kiếm & lọc thông minh**: Tìm theo Tên (có dấu hoặc không dấu), Mã HĐ, CCCD, SĐT, Địa chỉ.
- **Lưu offline + Nhập/Xuất Excel (`.xlsx`)**:
  - Nhập file Excel cũ vào app (tự nhận diện tiêu đề cột và giữ nguyên số 0 đầu của CCCD/SĐT).
  - Xuất báo cáo 2 sheet (`Danh sách hồ sơ` + `Chi tiết kỳ đóng`) chia sẻ qua Zalo, AirDrop hoặc lưu vào Tệp (Files).

## Cách chạy & cài lên iPhone từ Windows

### Bước 1: Cài Node.js (nếu máy chưa có)
1. Tải và cài **Node.js LTS** từ [https://nodejs.org](https://nodejs.org).
2. Mở Terminal / PowerShell tại thư mục dự án và cài thư viện:
```powershell
npm install
```

### Cách A: Chạy ngay trên iPhone qua Expo Go (nhanh nhất, không cần Mac)
1. Trên iPhone, mở **App Store** và cài app **Expo Go**.
2. Trên máy tính Windows (cùng mạng Wi-Fi với iPhone), chạy:
```powershell
npx expo start
```
3. Mở **Camera** của iPhone quét mã QR hiện trên màn hình -> app sẽ mở ngay trên iPhone.

### Cách B: Cài thành app iOS độc lập (`.ipa`) không cần máy Mac (EAS Build)
1. Cài EAS CLI và đăng nhập tài khoản Expo (miễn phí):
```powershell
npm install -g eas-cli
eas login
```
2. Build file cài iOS trên cloud của Expo (cần Apple Developer account để cài trực tiếp lên iPhone cá nhân hoặc TestFlight):
```powershell
eas build --platform ios --profile preview
```
3. Sau khi build xong, Expo cung cấp link QR để tải và cài thẳng app lên iPhone.
