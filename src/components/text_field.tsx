import React from "react";
import { Text, TextInput, TextInputProps, View } from "react-native";

import { useTheme } from "@/contexts/theme_context";

type TextFieldProps = TextInputProps & {
  label: string;
};

export function TextField({ label, style, ...props }: TextFieldProps) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: 7 }}>
      <Text style={{ color: colors.muted, fontWeight: "700" }}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.muted}
        style={[
          {
            minHeight: 48,
            borderRadius: 14,
            borderCurve: "continuous",
            borderColor: colors.border,
            borderWidth: 1,
            backgroundColor: colors.surface,
            color: colors.text,
            paddingHorizontal: 14,
            fontSize: 16
          },
          style
        ]}
        {...props}
      />
    </View>
  );
}
