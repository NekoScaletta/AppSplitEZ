import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Alert, Image, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { EmptyState } from "@/components/empty_state";
import { TextField } from "@/components/text_field";
import { useAuth } from "@/contexts/auth_context";
import { useTheme } from "@/contexts/theme_context";
import { Expense, Group } from "@/models/types";
import {
  addMember,
  addMemberByUid,
  deleteExpense,
  leaveGroup,
  removeMemberFromGroup,
  subscribeExpenses,
  subscribeGroup
} from "@/services/firestore_service";
import { CameraView, useCameraPermissions } from "@/services/ocr_service";
import { getFirebaseErrorMessage } from "@/utils/firebase_errors";
import { formatCurrency, formatShortDate } from "@/utils/format";

function parseUidPayload(value: string) {
  const text = value.trim();
  const rawUid = text.startsWith("splitez:user:") ? text.replace("splitez:user:", "").trim() : text;
  return rawUid.trim();
}

export function GroupDetailScreen({ groupId }: { groupId: string }) {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [group, setGroup] = useState<Group | null>(null);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [memberName, setMemberName] = useState("");
  const [friendUid, setFriendUid] = useState("");
  const [savingMember, setSavingMember] = useState(false);
  const [addingFriend, setAddingFriend] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [removingMemberId, setRemovingMemberId] = useState("");
  const [deletingExpenseId, setDeletingExpenseId] = useState("");
  const [scanningQr, setScanningQr] = useState(false);
  const [membersCollapsed, setMembersCollapsed] = useState(false);
  const [expensesCollapsed, setExpensesCollapsed] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  useEffect(() => subscribeGroup(groupId, setGroup), [groupId]);
  useEffect(() => subscribeExpenses(groupId, setExpenses), [groupId]);

  const visibleExpenses = useMemo(
    () => expenses.filter((expense) => expense.kind !== "settlement"),
    [expenses]
  );
  const total = visibleExpenses.reduce((sum, item) => sum + item.amount, 0);

  async function handleAddMember() {
    if (!group || !memberName.trim()) return;
    try {
      setSavingMember(true);
      await addMember(group, memberName);
      setMemberName("");
    } catch (error) {
      Alert.alert("Không thêm được thành viên", getFirebaseErrorMessage(error));
    } finally {
      setSavingMember(false);
    }
  }

  async function handleAddFriendByValue(value: string) {
    if (!group) return;
    const uid = parseUidPayload(value);
    if (!uid) {
      Alert.alert("Thiếu UID", "Bạn nhập UID số, Firebase UID hoặc scan QR của bạn bè.");
      return;
    }

    try {
      setAddingFriend(true);
      await addMemberByUid(group, uid);
      setFriendUid("");
      Alert.alert("Đã thêm bạn", "Bạn này đã được thêm vào nhóm.");
    } catch (error) {
      Alert.alert("Không thêm được bạn", getFirebaseErrorMessage(error));
    } finally {
      setAddingFriend(false);
    }
  }

  async function handleOpenScanner() {
    if (!permission?.granted) {
      const nextPermission = await requestPermission();
      if (!nextPermission.granted) {
        Alert.alert("Chưa có quyền camera", "Bạn cấp quyền camera để scan QR UID.");
        return;
      }
    }
    setScanningQr(true);
  }

  function handleScannedFriend(event: { data: string }) {
    if (addingFriend || !scanningQr) return;
    setScanningQr(false);
    setFriendUid(parseUidPayload(event.data));
    void handleAddFriendByValue(event.data);
  }

  async function doLeaveGroup() {
    if (!group || !user) return;
    try {
      setLeaving(true);
      await leaveGroup(group, user.uid);
      Alert.alert("Đã rời nhóm", "Nhóm này không còn hiện trong danh sách của bạn.");
      router.replace("/(app)/home");
    } catch (error) {
      Alert.alert("Không rời nhóm được", getFirebaseErrorMessage(error));
    } finally {
      setLeaving(false);
    }
  }

  function handleLeaveGroup() {
    void doLeaveGroup();
  }

  async function doRemoveMember(memberId: string) {
    if (!group || !user) return;
    try {
      setRemovingMemberId(memberId);
      await removeMemberFromGroup(group, memberId, user.uid);
      Alert.alert("Đã xóa thành viên", "Thành viên này đã được xóa khỏi nhóm.");
    } catch (error) {
      Alert.alert("Không xóa được thành viên", getFirebaseErrorMessage(error));
    } finally {
      setRemovingMemberId("");
    }
  }

  function handleRemoveMember(memberId: string, memberName: string) {
    void memberName;
    void doRemoveMember(memberId);
  }

  async function handleDeleteExpense(expense: Expense) {
    try {
      setDeletingExpenseId(expense.id);
      await deleteExpense(expense.id);
      Alert.alert("Đã xóa khoản chi", "Khoản chi này đã được xóa khỏi nhóm.");
    } catch (error) {
      Alert.alert("Không xóa được khoản chi", getFirebaseErrorMessage(error));
    } finally {
      setDeletingExpenseId("");
    }
  }

  if (!group) {
    return (
      <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: 16 }}>
        <EmptyState title="Đang tải nhóm" message="Nếu nhóm không hiện, kiểm tra lại Firestore rules." />
      </ScrollView>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16, gap: 16 }}
    >
      <Card>
        <Text selectable style={{ color: colors.text, fontSize: 24, fontWeight: "900" }}>
          {group.name}
        </Text>
        <Text selectable style={{ color: colors.muted }}>
          Tổng chi: {formatCurrency(total)}
        </Text>
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Button label="Thêm chi" onPress={() => router.push(`/(app)/group/${group.id}/add-expense`)} />
          <Button
            label="Sổ nợ"
            variant="secondary"
            onPress={() => router.push(`/(app)/group/${group.id}/debt-summary`)}
          />
          <Button
            label="Biểu đồ"
            variant="secondary"
            onPress={() => router.push(`/(app)/group/${group.id}/chart`)}
          />
        </View>
      </Card>

      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
          <Text selectable style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>
            Thành viên ({group.members.length})
          </Text>
          <Button
            label={membersCollapsed ? "Mở" : "Thu gọn"}
            variant="secondary"
            onPress={() => setMembersCollapsed((current) => !current)}
          />
        </View>

        {!membersCollapsed ? (
          <>
            {group.members.map((member) => {
              const canRemoveMember =
                Boolean(user) &&
                member.id !== group.ownerId &&
                member.userId !== group.ownerId &&
                (group.ownerId === user?.uid || member.id === user?.uid || member.userId === user?.uid);

              return (
              <View key={member.id} style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
                {member.avatarUrl ? (
                  <Image
                    source={{ uri: member.avatarUrl }}
                    resizeMode="cover"
                    style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.mutedSurface }}
                  />
                ) : (
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 19,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: colors.mutedSurface
                    }}
                  >
                    <Text style={{ color: colors.text, fontWeight: "900" }}>
                      {member.name.slice(0, 1).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1, gap: 2 }}>
                  <Text selectable style={{ color: colors.text, fontWeight: "700" }}>
                    {member.name}
                  </Text>
                  {member.appUid ? (
                    <Text selectable style={{ color: colors.muted, fontSize: 12 }}>
                      UID số: {member.appUid}
                    </Text>
                  ) : null}
                </View>
                {canRemoveMember ? (
                  <Button
                    label="Xóa"
                    variant="danger"
                    loading={removingMemberId === member.id}
                    onPress={() => handleRemoveMember(member.id, member.name)}
                  />
                ) : null}
              </View>
              );
            })}

            <TextField
              label="Thêm thành viên thủ công"
              value={memberName}
              onChangeText={setMemberName}
              placeholder="Tên bạn cùng nhóm"
            />
            <Button label="Lưu thành viên" loading={savingMember} onPress={handleAddMember} />
          </>
        ) : null}
      </Card>

      <Card>
        <Text selectable style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>
          Thêm bạn bằng UID hoặc QR
        </Text>
        <TextField
          label="UID số hoặc Firebase UID"
          value={friendUid}
          onChangeText={setFriendUid}
          placeholder="Ví dụ: 123456789"
        />
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Button
            label="Thêm bằng UID"
            loading={addingFriend}
            disabled={!friendUid.trim()}
            onPress={() => void handleAddFriendByValue(friendUid)}
          />
          <Button label={scanningQr ? "Đang scan" : "Scan QR"} variant="secondary" onPress={handleOpenScanner} />
          {scanningQr ? (
            <Button label="Đóng camera" variant="secondary" onPress={() => setScanningQr(false)} />
          ) : null}
        </View>
        {scanningQr ? (
          <View style={{ height: 260, overflow: "hidden", borderRadius: 8, backgroundColor: "#000" }}>
            <CameraView
              style={{ flex: 1 }}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={handleScannedFriend}
            />
          </View>
        ) : null}
      </Card>

      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
          <Text selectable style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>
            Khoản chi gần đây ({expenses.length})
          </Text>
          <Button
            label={expensesCollapsed ? "Mở" : "Thu gọn"}
            variant="secondary"
            onPress={() => setExpensesCollapsed((current) => !current)}
          />
        </View>

        {!expensesCollapsed ? (
          expenses.length === 0 ? (
            <Text selectable style={{ color: colors.muted }}>
              Chưa có khoản chi.
            </Text>
          ) : (
            expenses.map((expense) => (
              <View
                key={expense.id}
                style={{ flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "space-between" }}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text selectable style={{ color: colors.text, fontWeight: "700" }}>
                    {expense.kind === "settlement" ? "Đã thanh toán nợ" : expense.title} -{" "}
                    {formatCurrency(expense.amount)}
                  </Text>
                  <Text selectable style={{ color: colors.muted }}>
                    {formatShortDate(expense.createdAt)} -{" "}
                    {expense.kind === "settlement"
                      ? "bù nợ"
                      : expense.splitMethod === "equal"
                        ? "chia đều"
                        : "chia %"}
                  </Text>
                </View>
                <Button
                  label="Xóa"
                  variant="danger"
                  loading={deletingExpenseId === expense.id}
                  onPress={() => void handleDeleteExpense(expense)}
                />
              </View>
            ))
          )
        ) : null}
      </Card>

      <Button
        label="Nhắc nợ"
        variant="secondary"
        onPress={() => router.push(`/(app)/group/${group.id}/notifications`)}
      />
      <Button label="Rời nhóm" variant="danger" loading={leaving} onPress={handleLeaveGroup} />
    </ScrollView>
  );
}
