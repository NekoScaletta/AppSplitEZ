import { useLocalSearchParams } from "expo-router";
import React from "react";

import { DebtSummaryScreen } from "@/screens/debt_summary_screen";

export default function DebtSummaryRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DebtSummaryScreen groupId={id} />;
}
