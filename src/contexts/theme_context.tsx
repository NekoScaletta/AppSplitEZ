import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { ColorSchemeName, useColorScheme } from "react-native";

type ThemeMode = "light" | "dark" | "system";

type ThemeContextValue = {
  mode: ThemeMode;
  colorScheme: NonNullable<ColorSchemeName>;
  isDark: boolean;
  setMode: (mode: ThemeMode) => Promise<void>;
  colors: typeof lightColors;
};

const lightColors = {
  background: "#f8fafc",
  surface: "#ffffff",
  mutedSurface: "#eef2f7",
  text: "#0f172a",
  muted: "#64748b",
  border: "#dbe3ee",
  primary: "#0f766e",
  primaryText: "#ffffff",
  accent: "#f59e0b",
  danger: "#dc2626",
  success: "#16a34a"
};

const darkColors = {
  background: "#0b1120",
  surface: "#111827",
  mutedSurface: "#1f2937",
  text: "#f8fafc",
  muted: "#94a3b8",
  border: "#334155",
  primary: "#2dd4bf",
  primaryText: "#042f2e",
  accent: "#fbbf24",
  danger: "#f87171",
  success: "#4ade80"
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");

  useEffect(() => {
    AsyncStorage.getItem("splitez-theme").then((stored) => {
      if (stored === "light" || stored === "dark" || stored === "system") {
        setModeState(stored);
      }
    });
  }, []);

  const colorScheme: NonNullable<ColorSchemeName> =
    mode === "system" ? systemScheme ?? "light" : mode;

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      colorScheme,
      isDark: colorScheme === "dark",
      colors: colorScheme === "dark" ? darkColors : lightColors,
      setMode: async (nextMode) => {
        setModeState(nextMode);
        await AsyncStorage.setItem("splitez-theme", nextMode);
      }
    }),
    [colorScheme, mode]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return value;
}
