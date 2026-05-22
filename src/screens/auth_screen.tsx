import { router } from "expo-router";
import React, { useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { TextField } from "@/components/text_field";
import { useAuth } from "@/contexts/auth_context";
import { useTheme } from "@/contexts/theme_context";
import { getFirebaseErrorMessage } from "@/utils/firebase_errors";

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function AuthScreen() {
  const { signIn, signUp, sendPasswordReset } = useAuth();
  const { colors } = useTheme();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [authNotice, setAuthNotice] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);

  async function handleSubmit() {
    const normalizedEmail = email.trim();
    setAuthNotice(null);

    if (!normalizedEmail || !password) {
      setAuthNotice({ type: "error", message: "Bạn nhập email và mật khẩu trước nha." });
      Alert.alert("Thiếu thông tin", "Bạn nhập email và mật khẩu trước nha.");
      return;
    }

    if (!isValidEmail(normalizedEmail)) {
      setAuthNotice({ type: "error", message: "Email chưa đúng định dạng." });
      Alert.alert("Email chưa đúng", "Bạn nhập email đúng định dạng, ví dụ name@example.com.");
      return;
    }

    if (mode === "register") {
      if (password.length < 6) {
        setAuthNotice({ type: "error", message: "Mật khẩu cần ít nhất 6 ký tự." });
        Alert.alert("Mật khẩu quá ngắn", "Firebase yêu cầu mật khẩu ít nhất 6 ký tự.");
        return;
      }
      if (password !== confirmPassword) {
        setAuthNotice({ type: "error", message: "Mật khẩu nhập lại chưa khớp." });
        Alert.alert("Mật khẩu chưa khớp", "Bạn nhập lại mật khẩu giống mật khẩu ở trên.");
        return;
      }
    }

    try {
      setLoading(true);
      if (mode === "register") {
        await signUp(normalizedEmail, password, displayName);
        setAuthNotice({ type: "success", message: "Đăng ký thành công. Đang vào app..." });
      } else {
        await signIn(normalizedEmail, password);
        setAuthNotice({ type: "success", message: "Đăng nhập thành công. Đang vào app..." });
      }
      setTimeout(() => router.replace("/(app)/home"), 900);
    } catch (error) {
      const message = getFirebaseErrorMessage(error);
      setAuthNotice({
        type: "error",
        message: mode === "register" ? `Đăng ký chưa thành công: ${message}` : `Đăng nhập chưa thành công: ${message}`
      });
      Alert.alert(
        mode === "register" ? "Không đăng ký được" : "Không đăng nhập được",
        message
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword() {
    const normalizedEmail = email.trim();
    setAuthNotice(null);
    if (!isValidEmail(normalizedEmail)) {
      setAuthNotice({ type: "error", message: "Bạn nhập email tài khoản trước khi lấy lại mật khẩu." });
      Alert.alert("Nhập email trước", "Bạn nhập email tài khoản để nhận link đặt lại mật khẩu.");
      return;
    }

    try {
      setResetting(true);
      await sendPasswordReset(normalizedEmail);
      setAuthNotice({ type: "success", message: "Đã gửi email đặt lại mật khẩu. Bạn kiểm tra hộp thư nha." });
      Alert.alert("Đã gửi email", "Bạn kiểm tra hộp thư để đặt lại mật khẩu.");
    } catch (error) {
      const message = getFirebaseErrorMessage(error);
      setAuthNotice({ type: "error", message: `Không gửi được email: ${message}` });
      Alert.alert("Không gửi được email", message);
    } finally {
      setResetting(false);
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: "padding", android: undefined })}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView contentContainerStyle={{ flexGrow: 1, padding: 16, paddingTop: 28 }}>
        <View style={{ gap: 14 }}>
          <View style={{ gap: 4 }}>
            <Text selectable style={{ color: colors.text, fontSize: 30, fontWeight: "900" }}>
              SplitEZ
            </Text>
            <Text selectable style={{ color: colors.muted, fontSize: 15, lineHeight: 21 }}>
              Chia tiền nhóm, theo dõi khoản chi và nhắc thanh toán gọn hơn.
            </Text>
          </View>

          <Card>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button
                label="Đăng nhập"
                variant={mode === "login" ? "primary" : "secondary"}
                onPress={() => {
                  setMode("login");
                  setAuthNotice({ type: "info", message: "Bạn nhập email và mật khẩu để đăng nhập." });
                }}
              />
              <Button
                label="Đăng ký"
                variant={mode === "register" ? "primary" : "secondary"}
                onPress={() => {
                  setMode("register");
                  setAuthNotice({ type: "info", message: "Bạn tạo tài khoản mới bằng email, tên hiển thị và mật khẩu." });
                }}
              />
            </View>

            {authNotice ? (
              <View
                style={{
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor:
                    authNotice.type === "success"
                      ? colors.primary
                      : authNotice.type === "error"
                        ? colors.danger
                        : colors.border,
                  backgroundColor: authNotice.type === "error" ? "rgba(239, 68, 68, 0.12)" : colors.mutedSurface,
                  padding: 12
                }}
              >
                <Text
                  selectable
                  style={{
                    color:
                      authNotice.type === "success"
                        ? colors.primary
                        : authNotice.type === "error"
                          ? colors.danger
                          : colors.text,
                    fontWeight: "800",
                    lineHeight: 20
                  }}
                >
                  {authNotice.message}
                </Text>
              </View>
            ) : null}

            {mode === "register" ? (
              <TextField
                label="Tên hiển thị"
                value={displayName}
                onChangeText={setDisplayName}
                autoCapitalize="words"
              />
            ) : null}

            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <TextField
              label="Mật khẩu"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
            />
            {mode === "register" ? (
              <TextField
                label="Nhập lại mật khẩu"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
              />
            ) : null}
            <Button
              label={mode === "register" ? "Tạo tài khoản" : "Đăng nhập"}
              loading={loading}
              onPress={handleSubmit}
            />
            {mode === "login" ? (
              <Button
                label="Quên mật khẩu"
                variant="secondary"
                loading={resetting}
                onPress={handleForgotPassword}
              />
            ) : null}
          </Card>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
