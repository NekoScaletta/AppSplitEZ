import { useLocalSearchParams } from "expo-router";
import React from "react";

import { GroupDetailScreen } from "@/screens/group_detail_screen";

export default function GroupDetailRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <GroupDetailScreen groupId={id} />;
}
