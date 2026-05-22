import React from "react";
import { ScrollView, Text } from "react-native";

import { Card } from "@/components/card";
import { useTheme } from "@/contexts/theme_context";

export function FirebaseConfigScreen() {
  const { colors } = useTheme();

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ flexGrow: 1, justifyContent: "center", padding: 20, gap: 16 }}
    >
      <Card>
        <Text selectable style={{ color: colors.text, fontSize: 24, fontWeight: "900" }}>
          Thiếu cấu hình Firebase
        </Text>
        <Text selectable style={{ color: colors.muted, fontSize: 16, lineHeight: 24 }}>
          Tạo file .env từ .env.example rồi điền các biến EXPO_PUBLIC_FIREBASE_*. Sau đó
          restart Expo server để app đăng nhập và lưu dữ liệu thật.
        </Text>
        <Text selectable style={{ color: colors.primary, fontWeight: "800", lineHeight: 22 }}>
          npm run start:lan:8084
        </Text>
      </Card>
    </ScrollView>
  );
}
