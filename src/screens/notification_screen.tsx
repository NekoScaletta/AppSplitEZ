import React, { useEffect, useState } from "react";
import { ScrollView, Text } from "react-native";

import { Card } from "@/components/card";
import { EmptyState } from "@/components/empty_state";
import { useAuth } from "@/contexts/auth_context";
import { useTheme } from "@/contexts/theme_context";
import { NotificationItem } from "@/models/types";
import { subscribeNotifications } from "@/services/firestore_service";
import { formatShortDate } from "@/utils/format";

export function NotificationScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    if (!user) return undefined;
    return subscribeNotifications(user.uid, setNotifications);
  }, [user]);

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16, gap: 16 }}
    >
      {notifications.length === 0 ? (
        <EmptyState
          title="Chưa có nhắc nợ"
          message="Vào màn hình Sổ nợ để tạo nhắc nợ cuối tuần."
        />
      ) : (
        notifications.map((item) => (
          <Card key={item.id}>
            <Text selectable style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>
              {item.title}
            </Text>
            <Text selectable style={{ color: colors.muted }}>
              {item.message}
            </Text>
            <Text selectable style={{ color: colors.primary, fontWeight: "700" }}>
              Lịch: {formatShortDate(item.scheduledFor)}
            </Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}
