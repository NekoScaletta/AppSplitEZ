import { useLocalSearchParams } from "expo-router";
import React from "react";

import { AddExpenseScreen } from "@/screens/add_expense_screen";

export default function AddExpenseRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AddExpenseScreen groupId={id} />;
}
