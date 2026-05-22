import { Redirect } from "expo-router";
import React from "react";

import { useAuth } from "@/contexts/auth_context";
import { HomeScreen } from "@/screens/home_screen";

export default function HomeRoute() {
  const { user } = useAuth();
  if (!user) return <Redirect href="/(auth)" />;
  return <HomeScreen />;
}
