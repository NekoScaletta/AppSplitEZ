# SplitEZ

SplitEZ là app mobile quản lý chi tiêu nhóm khi đi ăn, đi chơi hoặc ở trọ. App cho phép tạo nhóm, thêm thành viên, nhập khoản chi, chia tiền tự động và tổng hợp ai đang nợ ai.

## Tech stack

- Expo SDK 54 / React Native 0.81
- TypeScript
- Expo Router
- React Native Web
- Firebase Authentication
- Cloud Firestore
- Expo Camera cho OCR demo
- Expo Notifications cho nhắc nợ demo
- React Native Chart Kit cho biểu đồ

## Firebase services đã dùng

1. Firebase Authentication: đăng ký, đăng nhập, đăng xuất bằng email và mật khẩu.
2. Cloud Firestore: lưu `users`, `groups`, `members`, `expenses`, `notifications`.

## Chức năng

- Tạo nhóm chi tiêu chung.
- Thêm thành viên vào nhóm.
- Nhập khoản chi.
- Scan hóa đơn bằng camera/OCR demo.
- Chia tiền đều hoặc chia theo phần trăm.
- Tổng hợp ai nợ ai.
- Tạo nhắc nợ demo cuối tuần.
- Dark mode.
- Biểu đồ chi tiêu.

## Cấu trúc thư mục

```txt
app/                  Expo Router routes
src/components/       UI components dùng chung
src/contexts/         Auth/theme providers
src/models/           TypeScript models
src/screens/          Màn hình chính
src/services/         Firebase, Firestore, OCR, notification services
src/utils/            Debt calculator và format helpers
```

## Cài đặt

```bash
npm install
```

Tạo file `.env` từ `.env.example` và điền Firebase web/mobile public config:

```txt
EXPO_PUBLIC_FIREBASE_API_KEY=
EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN=
EXPO_PUBLIC_FIREBASE_PROJECT_ID=
EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET=
EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
EXPO_PUBLIC_FIREBASE_APP_ID=
```

Các biến `EXPO_PUBLIC_*` là public config của Firebase client. Không đưa service account, private key hoặc token bí mật vào app mobile.

## Chạy app

```bash
npm run start
```

Sau đó mở bằng Expo Go trên thiết bị thật hoặc emulator Android/iOS.

Nếu quét QR bằng điện thoại thật, máy tính và điện thoại phải cùng Wi-Fi. Nên chạy:

```bash
npm run start:lan
```

Nếu muốn dùng đúng URL `exp://192.168.1.6:8083`, chạy:

```bash
npm run start:lan:8083
```

Sau khi nâng SDK 54, server test mới đang dùng port 8084:

```bash
npm run start:lan:8084
```

Nếu vẫn không vào được do firewall/VPN khác mạng, chạy tunnel:

```bash
npm run start:tunnel
```

## Kiểm tra code

```bash
npm run typecheck
npx expo-doctor@latest
npx expo export --platform android
```

## Ghi chú demo

- OCR hiện là demo: app mở camera và trả về dữ liệu hóa đơn mẫu để điền nhanh khoản chi.
- Notification hiện là demo: app lưu notification vào Firestore và bắn local notification ngay để kiểm tra luồng nhắc nợ.
- Nếu web hiện màn hình thiếu Firebase, tạo `.env` từ `.env.example`, điền `EXPO_PUBLIC_FIREBASE_*`, rồi restart server.
# AppSplitEZ
