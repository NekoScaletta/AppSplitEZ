import React, { useEffect, useMemo, useState } from "react";
import { ScrollView, Text, useWindowDimensions, View } from "react-native";
import { PieChart } from "react-native-chart-kit";

import { Card } from "@/components/card";
import { EmptyState } from "@/components/empty_state";
import { useTheme } from "@/contexts/theme_context";
import { Expense } from "@/models/types";
import { subscribeExpenses } from "@/services/firestore_service";
import { formatCurrency } from "@/utils/format";

const chartColors = ["#0f766e", "#f59e0b", "#2563eb", "#dc2626", "#7c3aed", "#16a34a"];

export function ChartScreen({ groupId }: { groupId: string }) {
  const { width } = useWindowDimensions();
  const { colors, isDark } = useTheme();
  const [expenses, setExpenses] = useState<Expense[]>([]);

  useEffect(() => subscribeExpenses(groupId, setExpenses), [groupId]);

  const visibleExpenses = useMemo(
    () => expenses.filter((expense) => expense.kind !== "settlement"),
    [expenses]
  );

  const total = visibleExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const average = visibleExpenses.length ? Math.round(total / visibleExpenses.length) : 0;

  const chartData = useMemo(() => {
    const totals = new Map<string, number>();
    visibleExpenses.forEach((expense) => {
      const name = expense.title.trim() || "Khoản chi";
      totals.set(name, (totals.get(name) ?? 0) + expense.amount);
    });

    return Array.from(totals.entries())
      .sort((first, second) => second[1] - first[1])
      .slice(0, 6)
      .map(([name, amount], index) => ({
        name,
        amount,
        color: chartColors[index % chartColors.length],
        legendFontColor: colors.text,
        legendFontSize: 12
      }));
  }, [colors.text, visibleExpenses]);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 12, gap: 12 }}
    >
      <Card>
        <Text selectable style={{ color: colors.text, fontSize: 20, fontWeight: "900" }}>
          Biểu đồ chi tiêu
        </Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <View style={{ flex: 1, minWidth: 120, gap: 3 }}>
            <Text selectable style={{ color: colors.muted, fontWeight: "700" }}>
              Tổng chi
            </Text>
            <Text selectable style={{ color: colors.primary, fontSize: 22, fontWeight: "900" }}>
              {formatCurrency(total)}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 100, gap: 3 }}>
            <Text selectable style={{ color: colors.muted, fontWeight: "700" }}>
              Số khoản
            </Text>
            <Text selectable style={{ color: colors.text, fontSize: 20, fontWeight: "900" }}>
              {visibleExpenses.length}
            </Text>
          </View>
          <View style={{ flex: 1, minWidth: 120, gap: 3 }}>
            <Text selectable style={{ color: colors.muted, fontWeight: "700" }}>
              Trung bình
            </Text>
            <Text selectable style={{ color: colors.text, fontSize: 20, fontWeight: "900" }}>
              {formatCurrency(average)}
            </Text>
          </View>
        </View>
      </Card>

      {chartData.length === 0 ? (
        <EmptyState title="Chưa có dữ liệu" message="Thêm khoản chi để xem biểu đồ." />
      ) : (
        <Card>
          <View style={{ alignItems: "center" }}>
            <PieChart
              data={chartData}
              width={Math.max(width - 48, 280)}
              height={210}
              accessor="amount"
              backgroundColor="transparent"
              paddingLeft="8"
              chartConfig={{
                color: () => colors.text,
                labelColor: () => colors.text,
                backgroundGradientFrom: isDark ? "#111827" : "#ffffff",
                backgroundGradientTo: isDark ? "#111827" : "#ffffff"
              }}
              absolute
            />
          </View>

          <View style={{ gap: 10 }}>
            {chartData.map((item) => {
              const percent = total ? Math.round((item.amount / total) * 100) : 0;
              return (
                <View key={item.name} style={{ gap: 5 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10 }}>
                    <View style={{ flexDirection: "row", gap: 8, alignItems: "center", flex: 1 }}>
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: item.color }} />
                      <Text selectable style={{ color: colors.text, fontWeight: "700", flex: 1 }}>
                        {item.name}
                      </Text>
                    </View>
                    <Text selectable style={{ color: colors.muted, fontWeight: "700" }}>
                      {percent}%
                    </Text>
                  </View>
                  <View style={{ height: 7, borderRadius: 4, backgroundColor: colors.mutedSurface, overflow: "hidden" }}>
                    <View style={{ width: `${percent}%`, height: 7, backgroundColor: item.color }} />
                  </View>
                  <Text selectable style={{ color: colors.muted }}>
                    {formatCurrency(item.amount)}
                  </Text>
                </View>
              );
            })}
          </View>
        </Card>
      )}
    </ScrollView>
  );
}
