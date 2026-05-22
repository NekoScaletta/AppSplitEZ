import { Stack } from "expo-router";
import React from "react";

export default function AppLayout() {
  return (
    <Stack screenOptions={{ headerLargeTitle: false }}>
      <Stack.Screen name="home" options={{ title: "SplitEZ" }} />
      <Stack.Screen name="group/[id]/index" options={{ title: "Chi tiết nhóm" }} />
      <Stack.Screen name="group/[id]/add-expense" options={{ title: "Thêm khoản chi" }} />
      <Stack.Screen name="group/[id]/debt-summary" options={{ title: "Sổ nợ" }} />
      <Stack.Screen name="group/[id]/notifications" options={{ title: "Nhắc nợ" }} />
      <Stack.Screen name="group/[id]/chart" options={{ title: "Biểu đồ" }} />
    </Stack>
  );
}
