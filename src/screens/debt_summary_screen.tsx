import React, { useEffect, useMemo, useState } from "react";
import { Alert, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { EmptyState } from "@/components/empty_state";
import { useAuth } from "@/contexts/auth_context";
import { useTheme } from "@/contexts/theme_context";
import { Debt, Expense, Group } from "@/models/types";
import {
  createDebtReminder,
  settleDebt,
  subscribeExpenses,
  subscribeGroup
} from "@/services/firestore_service";
import { scheduleDebtReminder } from "@/services/notification_service";
import { calculateDebts, getMemberName } from "@/utils/debt_calculator";
import { getFirebaseErrorMessage } from "@/utils/firebase_errors";
import { formatCurrency } from "@/utils/format";

function debtKey(debt: Debt) {
  return `${debt.from}-${debt.to}-${debt.amount}`;
}

export function DebtSummaryScreen({ groupId }: { groupId: string }) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [group, setGroup] = useState<Group | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(false);
  const [settlingKey, setSettlingKey] = useState("");

  useEffect(() => subscribeGroup(groupId, setGroup), [groupId]);
  useEffect(() => subscribeExpenses(groupId, setExpenses), [groupId]);

  const debts = useMemo(
    () => (group ? calculateDebts(group.members, expenses) : []),
    [expenses, group]
  );

  async function handleReminder() {
    if (!user || !group) return;
    const message =
      debts.length === 0
        ? `${group.name}: nhóm hiện chưa có nợ cần nhắc.`
        : `${group.name}: có ${debts.length} khoản cần thanh toán.`;

    try {
      setLoading(true);
      await createDebtReminder(user.uid, group.id, message);
      await scheduleDebtReminder(message);
      Alert.alert("Đã tạo nhắc nợ", "Firestore đã lưu nhắc nợ, máy cũng nhận thông báo.");
    } catch (error) {
      Alert.alert("Nhắc nợ báo lỗi", getFirebaseErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleSettleDebt(debt: Debt) {
    if (!group) return;
    const fromName = getMemberName(group.members, debt.from);
    const toName = getMemberName(group.members, debt.to);

    try {
      setSettlingKey(debtKey(debt));
      await settleDebt(group, debt);
      Alert.alert("Đã xóa nợ", `${fromName} đã thanh toán ${formatCurrency(debt.amount)} cho ${toName}.`);
    } catch (error) {
      Alert.alert("Không xóa được nợ", getFirebaseErrorMessage(error));
    } finally {
      setSettlingKey("");
    }
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16, gap: 16 }}
    >
      <Card>
        <Text selectable style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>
          Sổ nợ
        </Text>
        <Text selectable style={{ color: colors.muted }}>
          Bấm “Đã thanh toán” để xóa nợ bằng một khoản bù nợ trong Firestore.
        </Text>
      </Card>

      {debts.length === 0 ? (
        <EmptyState title="Chưa phát sinh nợ" message="Thêm khoản chi để SplitEZ tự tính cân bằng." />
      ) : (
        debts.map((debt, index) => {
          const key = `${debtKey(debt)}-${index}`;
          const fromName = getMemberName(group?.members ?? [], debt.from);
          const toName = getMemberName(group?.members ?? [], debt.to);

          return (
            <Card key={key}>
              <View style={{ gap: 8 }}>
                <Text selectable style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>
                  {fromName} nợ {toName}
                </Text>
                <Text selectable style={{ color: colors.primary, fontSize: 20, fontWeight: "900" }}>
                  {formatCurrency(debt.amount)}
                </Text>
                <Button
                  label="Đã thanh toán"
                  variant="danger"
                  loading={settlingKey === debtKey(debt)}
                  onPress={() => void handleSettleDebt(debt)}
                />
              </View>
            </Card>
          );
        })
      )}

      <Button label="Tạo nhắc nợ cuối tuần" loading={loading} onPress={handleReminder} />
    </ScrollView>
  );
}
