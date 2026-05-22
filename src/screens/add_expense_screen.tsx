import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { EmptyState } from "@/components/empty_state";
import { TextField } from "@/components/text_field";
import { useTheme } from "@/contexts/theme_context";
import { Group, SplitMethod } from "@/models/types";
import { addExpense, subscribeGroup } from "@/services/firestore_service";
import { CameraView, runInvoiceOcr, useCameraPermissions } from "@/services/ocr_service";
import { getFirebaseErrorMessage } from "@/utils/firebase_errors";
import { formatCurrency } from "@/utils/format";

type EntryMode = "manual" | "scan";

export function AddExpenseScreen({ groupId }: { groupId: string }) {
  const { colors } = useTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [group, setGroup] = useState<Group | null>(null);
  const [groupError, setGroupError] = useState("");
  const [entryMode, setEntryMode] = useState<EntryMode>("manual");
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState("");
  const [splitMethod, setSplitMethod] = useState<SplitMethod>("equal");
  const [participantIds, setParticipantIds] = useState<string[]>([]);
  const [percentages, setPercentages] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [showCamera, setShowCamera] = useState(false);

  useEffect(() => {
    return subscribeGroup(
      groupId,
      (nextGroup) => {
        setGroup(nextGroup);
        setGroupError("");
      },
      (error) => {
        setGroupError(getFirebaseErrorMessage(error));
      }
    );
  }, [groupId]);

  useEffect(() => {
    if (!group?.members.length) return;

    const memberIds = group.members.map((member) => member.id);
    if (!paidBy || !memberIds.includes(paidBy)) {
      setPaidBy(memberIds[0]);
    }

    setParticipantIds((current) => {
      const nextSelected = current.filter((memberId) => memberIds.includes(memberId));
      return nextSelected.length > 0 ? nextSelected : memberIds;
    });
  }, [group, paidBy]);

  function toggleParticipant(memberId: string) {
    setParticipantIds((current) => {
      if (current.includes(memberId)) {
        return current.filter((item) => item !== memberId);
      }
      return [...current, memberId];
    });
  }

  async function handleScanInvoice() {
    setEntryMode("scan");

    const granted = permission?.granted || (await requestPermission()).granted;
    if (!granted) {
      Alert.alert("Chưa có quyền camera", "Bạn cấp quyền camera để scan hóa đơn.");
      return;
    }

    setShowCamera(true);
    setScanning(true);
    try {
      const result = await runInvoiceOcr();
      setTitle(result.merchant);
      setAmount(String(result.total));
      Alert.alert("Đã scan hóa đơn", `Đã điền thử tổng tiền: ${formatCurrency(result.total)}`);
    } catch (error) {
      Alert.alert("Không scan được hóa đơn", getFirebaseErrorMessage(error));
    } finally {
      setScanning(false);
    }
  }

  function validateExpense() {
    if (!group) {
      Alert.alert("Chưa tải được nhóm", groupError || "Bạn chờ nhóm tải xong rồi lưu khoản chi.");
      return null;
    }

    if (group.members.length === 0) {
      Alert.alert("Chưa có thành viên", "Bạn thêm ít nhất 1 thành viên trước khi nhập khoản chi.");
      return null;
    }

    if (!title.trim()) {
      Alert.alert("Thiếu tên khoản chi", "Bạn nhập tên khoản chi hoặc scan hóa đơn để tự điền.");
      return null;
    }

    const parsedAmount = Number(amount.replace(/[^\d]/g, ""));
    if (!parsedAmount) {
      Alert.alert("Số tiền chưa đúng", "Bạn nhập số tiền lớn hơn 0.");
      return null;
    }

    if (!paidBy) {
      Alert.alert("Thiếu người trả tiền", "Bạn chọn thành viên đã trả khoản này.");
      return null;
    }

    if (participantIds.length === 0) {
      Alert.alert("Thiếu người chia tiền", "Bạn chọn ít nhất 1 thành viên cần chia khoản này.");
      return null;
    }

    const parsedPercentages: Record<string, number> = {};
    if (splitMethod === "percentage") {
      group.members
        .filter((member) => participantIds.includes(member.id))
        .forEach((member) => {
        parsedPercentages[member.id] = Number(percentages[member.id] ?? 0);
        });
      const totalPercent = Object.values(parsedPercentages).reduce((sum, value) => sum + value, 0);
      if (totalPercent !== 100) {
        Alert.alert("Tổng % chưa đúng", "Tổng phần trăm phải bằng 100%.");
        return null;
      }
    }

    return {
      parsedAmount,
      participantIds,
      parsedPercentages: splitMethod === "percentage" ? parsedPercentages : undefined
    };
  }

  async function handleSave() {
    const validated = validateExpense();
    if (!validated) return;

    try {
      setSaving(true);
      await addExpense({
        groupId,
        title: title.trim(),
        amount: validated.parsedAmount,
        paidBy,
        splitMethod,
        participantIds: validated.participantIds,
        percentages: validated.parsedPercentages,
        note: entryMode === "scan" ? "Từ scan hóa đơn" : undefined
      });
      Alert.alert("Đã lưu khoản chi", "Khoản chi đã được lưu vào nhóm.");
      router.replace(`/(app)/group/${groupId}`);
    } catch (error) {
      Alert.alert("Không lưu được khoản chi", getFirebaseErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16, gap: 16 }}
    >
      {showCamera ? (
        <View style={{ height: 220, borderRadius: 18, overflow: "hidden" }}>
          <CameraView style={{ flex: 1 }} facing="back" />
        </View>
      ) : null}

      <Card>
        <Text selectable style={{ color: colors.text, fontSize: 20, fontWeight: "900" }}>
          Thêm khoản chi
        </Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Button
            label="Nhập thủ công"
            variant={entryMode === "manual" ? "primary" : "secondary"}
            onPress={() => setEntryMode("manual")}
          />
          <Button
            label="Scan hóa đơn"
            variant={entryMode === "scan" ? "primary" : "secondary"}
            loading={scanning}
            onPress={handleScanInvoice}
          />
        </View>
      </Card>

      {groupError ? <EmptyState title="Chưa tải được nhóm" message={groupError} /> : null}

      <Card>
        <Text selectable style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>
          {entryMode === "scan" ? "Dữ liệu từ hóa đơn" : "Nhập khoản chi thủ công"}
        </Text>
        <TextField
          label="Tên khoản chi"
          value={title}
          onChangeText={setTitle}
          placeholder="Bữa tối, tiền nhà..."
        />
        <TextField
          label="Số tiền"
          value={amount}
          onChangeText={setAmount}
          keyboardType="number-pad"
          placeholder="250000"
        />
      </Card>

      <Card>
        <Text selectable style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>
          Người trả tiền
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {group?.members.map((member) => (
            <Pressable
              key={member.id}
              onPress={() => setPaidBy(member.id)}
              style={{
                minHeight: 44,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: paidBy === member.id ? colors.primary : colors.border,
                backgroundColor: paidBy === member.id ? colors.primary : colors.mutedSurface,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 14
              }}
            >
              <Text style={{ color: paidBy === member.id ? colors.primaryText : colors.text, fontWeight: "800" }}>
                {member.name}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text selectable style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>
          Chia cho thành viên
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {group?.members.map((member) => {
            const selected = participantIds.includes(member.id);
            return (
              <Pressable
                key={member.id}
                onPress={() => toggleParticipant(member.id)}
                style={{
                  minHeight: 44,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: selected ? colors.primary : colors.border,
                  backgroundColor: selected ? colors.primary : colors.mutedSurface,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 14
                }}
              >
                <Text style={{ color: selected ? colors.primaryText : colors.text, fontWeight: "800" }}>
                  {selected ? "✓ " : ""}
                  {member.name}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text selectable style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>
          Cách chia
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {([
            ["equal", "Chia đều"],
            ["percentage", "Chia theo %"]
          ] as const).map(([value, label]) => (
            <Pressable
              key={value}
              onPress={() => setSplitMethod(value)}
              style={{
                minHeight: 44,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: splitMethod === value ? colors.primary : colors.border,
                backgroundColor: splitMethod === value ? colors.primary : colors.mutedSurface,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 14
              }}
            >
              <Text style={{ color: splitMethod === value ? colors.primaryText : colors.text, fontWeight: "800" }}>
                {label}
              </Text>
            </Pressable>
          ))}
        </View>

        {splitMethod === "percentage"
          ? group?.members.map((member) => (
            participantIds.includes(member.id) ? (
              <TextField
                key={member.id}
                label={`${member.name} (%)`}
                value={percentages[member.id] ?? ""}
                onChangeText={(value) => setPercentages((current) => ({ ...current, [member.id]: value }))}
                keyboardType="number-pad"
              />
            ) : null
            ))
          : null}
      </Card>

      <Button label="Lưu khoản chi" loading={saving} onPress={handleSave} />
    </ScrollView>
  );
}
