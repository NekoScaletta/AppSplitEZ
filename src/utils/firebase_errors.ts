function readFirebaseCode(error: unknown) {
  if (typeof error === "object" && error && "code" in error) {
    return String((error as { code?: unknown }).code);
  }
  return "";
}

function readFirebaseMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "";
}

export function getFirebaseErrorMessage(error: unknown) {
  const code = readFirebaseCode(error);
  const message = readFirebaseMessage(error);
  const signature = `${code} ${message}`.toLowerCase();

  if (signature.includes("configuration_not_found") || code === "auth/configuration-not-found") {
    return "Firebase Auth chưa được cấu hình cho project này. Vào Firebase Console > Authentication > Sign-in method và bật Email/Password.";
  }

  if (code === "auth/operation-not-allowed" || signature.includes("operation_not_allowed")) {
    return "Email/Password chưa được bật trong Firebase Console. Vào Authentication > Sign-in method > Email/Password và bấm Enable.";
  }

  if (code === "auth/email-already-in-use" || signature.includes("email_exists")) {
    return "Email này đã có tài khoản. Chuyển sang Đăng nhập hoặc dùng email khác.";
  }

  if (code === "auth/weak-password" || signature.includes("weak_password")) {
    return "Mật khẩu quá ngắn. Firebase yêu cầu ít nhất 6 ký tự.";
  }

  if (code === "auth/invalid-email" || signature.includes("invalid_email")) {
    return "Email không đúng định dạng.";
  }

  if (
    code === "auth/invalid-credential" ||
    code === "auth/user-not-found" ||
    code === "auth/wrong-password" ||
    signature.includes("invalid_login_credentials")
  ) {
    return "Email hoặc mật khẩu không đúng.";
  }

  if (code === "auth/network-request-failed") {
    return "Không kết nối được Firebase. Kiểm tra mạng rồi thử lại.";
  }

  if (code === "permission-denied" || signature.includes("permission-denied")) {
    return "Firestore đang chặn quyền ghi đọc dữ liệu. Kiểm tra Firestore Database và Rules trong Firebase Console.";
  }

  if (code === "auth/api-key-not-valid" || signature.includes("api key not valid")) {
    return "Firebase API key không hợp lệ. Kiểm tra lại các biến EXPO_PUBLIC_FIREBASE_* trong file .env.";
  }

  return message || "Không thực hiện được thao tác Firebase.";
}
