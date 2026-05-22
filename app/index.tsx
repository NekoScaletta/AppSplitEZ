import { Redirect } from "expo-router";
import React from "react";

import { useAuth } from "@/contexts/auth_context";

export default function IndexRoute() {
  const { user } = useAuth();
  return <Redirect href={user ? "/(app)/home" : "/(auth)"} />;
}
