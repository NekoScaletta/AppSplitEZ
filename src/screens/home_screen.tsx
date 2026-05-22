import * as ImageManipulator from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { Alert, Image, ScrollView, Switch, Text, View } from "react-native";

import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { EmptyState } from "@/components/empty_state";
import { TextField } from "@/components/text_field";
import { useAuth } from "@/contexts/auth_context";
import { useTheme } from "@/contexts/theme_context";
import { Group, UserProfile } from "@/models/types";
import { createGroup, fetchGroupsForUser, subscribeGroups, subscribeUserProfile } from "@/services/firestore_service";
import { getFirebaseErrorMessage } from "@/utils/firebase_errors";

type PendingAvatar = {
  uri: string;
  width: number;
  height: number;
};

function getCenterSquareCrop(asset: PendingAvatar) {
  const size = Math.min(asset.width || 1, asset.height || 1);
  return {
    originX: Math.max(Math.floor(((asset.width || size) - size) / 2), 0),
    originY: Math.max(Math.floor(((asset.height || size) - size) / 2), 0),
    width: size,
    height: size
  };
}

async function pickAvatarFromLibrary() {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Bạn cấp quyền thư viện ảnh để chọn avatar.");
  }

  return ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: false,
    quality: 0.6
  });
}

async function captureAvatarFromCamera() {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Bạn cấp quyền camera để chụp avatar.");
  }

  return ImagePicker.launchCameraAsync({
    mediaTypes: ["images"],
    allowsEditing: false,
    quality: 0.6
  });
}

export function HomeScreen() {
  const { user, signOut, updateProfileInfo } = useAuth();
  const { colors, isDark, mode, setMode } = useTheme();
  const [groups, setGroups] = useState<Group[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileName, setProfileName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [pendingAvatar, setPendingAvatar] = useState<PendingAvatar | null>(null);
  const [groupName, setGroupName] = useState("");
  const [groupsError, setGroupsError] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshingGroups, setRefreshingGroups] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [pickingAvatar, setPickingAvatar] = useState(false);

  const displayedAvatarUrl = pendingAvatar?.uri || avatarUrl;
  const qrUri = profile?.appUid
    ? `https://quickchart.io/qr?text=${encodeURIComponent(`splitez:user:${profile.appUid}`)}&size=220`
    : "";

  useEffect(() => {
    if (!user) return undefined;
    return subscribeUserProfile(
      user.uid,
      (nextProfile) => {
        setProfile(nextProfile);
        setProfileName(nextProfile?.displayName ?? user.displayName ?? "");
        if (!pendingAvatar) {
          setAvatarUrl(nextProfile?.avatarUrl ?? user.photoURL ?? "");
        }
      },
      (error) => {
        setGroupsError(getFirebaseErrorMessage(error));
      }
    );
  }, [pendingAvatar, user]);

  useEffect(() => {
    if (!user) return undefined;
    return subscribeGroups(
      user.uid,
      (nextGroups) => {
        setGroups(nextGroups);
        setGroupsError("");
      },
      (error) => {
        setGroupsError(getFirebaseErrorMessage(error));
      }
    );
  }, [user]);

  async function handleSaveProfile(nextAvatarUrl = avatarUrl) {
    try {
      setSavingProfile(true);
      await updateProfileInfo(profileName, nextAvatarUrl);
      Alert.alert("Đã lưu hồ sơ", "Tên và avatar đã được cập nhật.");
    } catch (error) {
      Alert.alert("Không lưu được hồ sơ", getFirebaseErrorMessage(error));
    } finally {
      setSavingProfile(false);
    }
  }

  function handleAvatarResult(result: ImagePicker.ImagePickerResult) {
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setPendingAvatar({
      uri: asset.uri,
      width: asset.width || 1,
      height: asset.height || 1
    });
  }

  async function handlePickAvatar() {
    try {
      setPickingAvatar(true);
      handleAvatarResult(await pickAvatarFromLibrary());
    } catch (error) {
      Alert.alert("Không chọn được avatar", getFirebaseErrorMessage(error));
    } finally {
      setPickingAvatar(false);
    }
  }

  async function handleCaptureAvatar() {
    try {
      setPickingAvatar(true);
      handleAvatarResult(await captureAvatarFromCamera());
    } catch (error) {
      Alert.alert("Không chụp được avatar", getFirebaseErrorMessage(error));
    } finally {
      setPickingAvatar(false);
    }
  }

  async function handleCropAndSaveAvatar() {
    if (!pendingAvatar) return;
    try {
      setSavingProfile(true);
      const cropped = await ImageManipulator.manipulateAsync(
        pendingAvatar.uri,
        [{ crop: getCenterSquareCrop(pendingAvatar) }, { resize: { width: 256, height: 256 } }],
        {
          base64: true,
          compress: 0.55,
          format: ImageManipulator.SaveFormat.JPEG
        }
      );
      if (!cropped.base64) {
        throw new Error("Không đọc được ảnh sau khi cắt.");
      }
      const nextAvatarUrl = `data:image/jpeg;base64,${cropped.base64}`;
      if (nextAvatarUrl.length > 650000) {
        throw new Error("Ảnh vẫn còn quá lớn sau khi cắt. Bạn chọn ảnh nhỏ hơn hoặc chụp lại gần hơn.");
      }

      setAvatarUrl(nextAvatarUrl);
      setPendingAvatar(null);
      await updateProfileInfo(profileName, nextAvatarUrl);
      Alert.alert("Đã lưu avatar", "Ảnh đã được cắt vuông và lưu vào hồ sơ.");
    } catch (error) {
      Alert.alert("Không lưu được avatar", getFirebaseErrorMessage(error));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleClearAvatar() {
    setPendingAvatar(null);
    setAvatarUrl("");
    await handleSaveProfile("");
  }

  async function handleCreateGroup() {
    if (!user) {
      Alert.alert("Chưa đăng nhập", "Bạn đăng nhập lại rồi tạo nhóm nha.");
      return;
    }

    if (!groupName.trim()) {
      Alert.alert("Thiếu tên nhóm", "Bạn nhập tên nhóm trước khi tạo.");
      return;
    }

    try {
      setLoading(true);
      const nextGroup = await createGroup(
        user.uid,
        groupName,
        profile?.displayName || user.displayName || user.email || "Tôi",
        profile ? { appUid: profile.appUid, avatarUrl: profile.avatarUrl } : undefined
      );
      setGroups((currentGroups) => {
        if (currentGroups.some((group) => group.id === nextGroup.id)) return currentGroups;
        return [nextGroup, ...currentGroups];
      });
      setGroupName("");
    } catch (error) {
      Alert.alert("Không tạo được nhóm", getFirebaseErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  async function handleReloadGroups() {
    if (!user) return;
    try {
      setRefreshingGroups(true);
      const nextGroups = await fetchGroupsForUser(user.uid);
      setGroups(nextGroups);
      setGroupsError("");
    } catch (error) {
      setGroupsError(getFirebaseErrorMessage(error));
    } finally {
      setRefreshingGroups(false);
    }
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 12, gap: 12 }}
    >
      <Card>
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
          <View style={{ flex: 1 }}>
            <Text selectable style={{ color: colors.text, fontSize: 22, fontWeight: "900" }}>
              SplitEZ
            </Text>
            <Text selectable style={{ color: colors.muted }}>
              {user?.email}
            </Text>
            {profile?.appUid ? (
              <Text selectable style={{ color: colors.primary, fontWeight: "800" }}>
                UID số: {profile.appUid}
              </Text>
            ) : null}
          </View>
          <Switch
            value={isDark}
            onValueChange={(value) => setMode(value ? "dark" : "light")}
            accessibilityLabel={`Đổi theme, hiện tại ${mode}`}
          />
        </View>
      </Card>

      <Card>
        <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
          {displayedAvatarUrl ? (
            <Image
              source={{ uri: displayedAvatarUrl }}
              resizeMode="cover"
              style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.mutedSurface }}
            />
          ) : (
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: colors.primary
              }}
            >
              <Text style={{ color: colors.primaryText, fontSize: 24, fontWeight: "900" }}>
                {(profileName || user?.email || "S").slice(0, 1).toUpperCase()}
              </Text>
            </View>
          )}
          <View style={{ flex: 1, gap: 6 }}>
            <Text selectable style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>
              Hồ sơ người dùng
            </Text>
            <TextField label="Tên" value={profileName} onChangeText={setProfileName} />
          </View>
        </View>

        {pendingAvatar ? (
          <View style={{ gap: 8 }}>
            <Text selectable style={{ color: colors.muted }}>
              Ảnh đã chọn. Bấm “Cắt & lưu” để cắt vuông và cập nhật avatar.
            </Text>
            <Image
              source={{ uri: pendingAvatar.uri }}
              resizeMode="cover"
              style={{ width: "100%", height: 180, borderRadius: 8, backgroundColor: colors.mutedSurface }}
            />
          </View>
        ) : null}

        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap" }}>
          <Button label="Chọn ảnh" variant="secondary" loading={pickingAvatar} onPress={handlePickAvatar} />
          <Button label="Chụp ảnh" variant="secondary" loading={pickingAvatar} onPress={handleCaptureAvatar} />
          {pendingAvatar ? (
            <Button label="Cắt & lưu" loading={savingProfile} onPress={handleCropAndSaveAvatar} />
          ) : null}
          {pendingAvatar ? (
            <Button label="Bỏ ảnh" variant="secondary" onPress={() => setPendingAvatar(null)} />
          ) : null}
          {avatarUrl ? <Button label="Xóa ảnh" variant="secondary" onPress={handleClearAvatar} /> : null}
          <Button label="Lưu hồ sơ" loading={savingProfile} onPress={() => void handleSaveProfile()} />
          <Button label="Đăng xuất" variant="secondary" onPress={signOut} />
        </View>
        {qrUri ? (
          <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
            <Image
              source={{ uri: qrUri }}
              resizeMode="contain"
              style={{ width: 118, height: 118, backgroundColor: "#fff", borderRadius: 8 }}
            />
            <Text selectable style={{ flex: 1, color: colors.muted, lineHeight: 20 }}>
              Bạn bè scan QR này hoặc nhập UID số để thêm bạn vào nhóm.
            </Text>
          </View>
        ) : null}
      </Card>

      <Card>
        <Text selectable style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>
          Tạo nhóm tính tiền
        </Text>
        <TextField
          label="Tên nhóm mới"
          value={groupName}
          onChangeText={setGroupName}
          placeholder="Ví dụ: Phòng trọ tháng 5"
        />
        <Button
          label="Tạo nhóm"
          loading={loading}
          disabled={!groupName.trim()}
          onPress={handleCreateGroup}
        />
      </Card>

      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
        <Text selectable style={{ color: colors.text, fontSize: 18, fontWeight: "900" }}>
          Nhóm của bạn
        </Text>
        <Button
          label="Reload"
          variant="secondary"
          loading={refreshingGroups}
          onPress={() => void handleReloadGroups()}
        />
      </View>

      {groupsError ? (
        <EmptyState title="Chưa tải được nhóm" message={groupsError} />
      ) : groups.length === 0 ? (
        <EmptyState
          title="Chưa có nhóm để tính tiền"
          message="Tạo nhóm đầu tiên, thêm thành viên và nhập khoản chi chung."
        />
      ) : (
        <View style={{ gap: 10 }}>
          {groups.map((group) => (
            <Card key={group.id}>
              <Text selectable style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>
                {group.name}
              </Text>
              <Text selectable style={{ color: colors.muted }}>
                {group.members.length} thành viên
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                <Button label="Nhập chi" onPress={() => router.push(`/(app)/group/${group.id}/add-expense`)} />
                <Button
                  label="Tính tiền"
                  variant="secondary"
                  onPress={() => router.push(`/(app)/group/${group.id}/debt-summary`)}
                />
                <Button
                  label="Chi tiết"
                  variant="secondary"
                  onPress={() => router.push(`/(app)/group/${group.id}`)}
                />
              </View>
            </Card>
          ))}
        </View>
      )}
    </ScrollView>
  );
}
