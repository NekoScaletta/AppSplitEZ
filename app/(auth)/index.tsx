import { Redirect } from "expo-router";
import React from "react";

import { useAuth } from "@/contexts/auth_context";
import { AuthScreen } from "@/screens/auth_screen";

export default function AuthRoute() {
  const { user } = useAuth();
  if (user) return <Redirect href="/(app)/home" />;
  return <AuthScreen />;
}
