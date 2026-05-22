import { useLocalSearchParams } from "expo-router";
import React from "react";

import { ChartScreen } from "@/screens/chart_screen";

export default function ChartRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChartScreen groupId={id} />;
}
