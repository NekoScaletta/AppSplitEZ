import React from "react";
import { Text, View } from "react-native";

import { useTheme } from "@/contexts/theme_context";

export function EmptyState({ title, message }: { title: string; message: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        alignItems: "center",
        backgroundColor: colors.mutedSurface,
        borderRadius: 18,
        borderCurve: "continuous",
        gap: 8,
        padding: 22
      }}
    >
      <Text selectable style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>
        {title}
      </Text>
      <Text selectable style={{ color: colors.muted, textAlign: "center", lineHeight: 20 }}>
        {message}
      </Text>
    </View>
  );
}
