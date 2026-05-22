import React from "react";
import { View } from "react-native";

import { useTheme } from "@/contexts/theme_context";

export function Card({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: 18,
        borderCurve: "continuous",
        padding: 16,
        gap: 12,
        boxShadow: "0 8px 24px rgba(15, 23, 42, 0.08)"
      }}
    >
      {children}
    </View>
  );
}
