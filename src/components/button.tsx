import React from "react";
import { ActivityIndicator, Pressable, Text } from "react-native";

import { useTheme } from "@/contexts/theme_context";

type ButtonProps = {
  label: string;
  onPress: () => void;
  loading?: boolean;
  variant?: "primary" | "secondary" | "danger";
  disabled?: boolean;
};

export function Button({ label, onPress, loading, variant = "primary", disabled }: ButtonProps) {
  const { colors } = useTheme();
  const isSecondary = variant === "secondary";
  const isDanger = variant === "danger";
  const backgroundColor = isSecondary
    ? colors.mutedSurface
    : isDanger
      ? colors.danger
      : colors.primary;
  const textColor = isSecondary ? colors.text : colors.primaryText;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => ({
        minHeight: 48,
        borderRadius: 14,
        borderCurve: "continuous",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor,
        opacity: disabled ? 0.55 : pressed ? 0.82 : 1,
        paddingHorizontal: 18,
        flexDirection: "row",
        gap: 8
      })}
    >
      {loading ? <ActivityIndicator color={textColor} /> : null}
      <Text style={{ color: textColor, fontWeight: "700", fontSize: 15 }}>{label}</Text>
    </Pressable>
  );
}
