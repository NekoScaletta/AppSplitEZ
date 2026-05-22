import { User } from "firebase/auth";
import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

import {
  ensureUserProfile,
  login,
  logout,
  register,
  resetPassword,
  updateUserProfile,
  watchAuthState
} from "@/services/auth_service";
import { hasFirebaseConfig } from "@/services/firebase";

type AuthContextValue = {
  user: User | null;
  initializing: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (email: string, password: string, displayName: string, avatarUrl?: string) => Promise<User>;
  signOut: () => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  updateProfileInfo: (displayName: string, avatarUrl: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    if (!hasFirebaseConfig) {
      setInitializing(false);
      return undefined;
    }

    const unsubscribe = watchAuthState((nextUser) => {
      if (!nextUser) {
        setUser(null);
        setInitializing(false);
        return;
      }

      ensureUserProfile(nextUser)
        .catch((error) => console.warn("Could not ensure Firestore user profile.", error))
        .finally(() => {
          setUser(nextUser);
          setInitializing(false);
        });
    });
    return unsubscribe;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      initializing,
      configured: hasFirebaseConfig,
      signIn: async (email, password) => {
        if (!hasFirebaseConfig) throw new Error("Thiếu cấu hình Firebase trong file .env.");
        const nextUser = await login(email, password);
        setUser(nextUser);
        return nextUser;
      },
      signUp: async (email, password, displayName, avatarUrl) => {
        if (!hasFirebaseConfig) throw new Error("Thiếu cấu hình Firebase trong file .env.");
        const nextUser = await register(email, password, displayName, avatarUrl);
        await ensureUserProfile(nextUser);
        setUser(nextUser);
        return nextUser;
      },
      signOut: async () => {
        if (hasFirebaseConfig) await logout();
        setUser(null);
      },
      sendPasswordReset: async (email) => {
        if (!hasFirebaseConfig) throw new Error("Thiếu cấu hình Firebase trong file .env.");
        await resetPassword(email);
      },
      updateProfileInfo: async (displayName, avatarUrl) => {
        if (!hasFirebaseConfig) throw new Error("Thiếu cấu hình Firebase trong file .env.");
        await updateUserProfile(displayName, avatarUrl);
        setUser((currentUser) => currentUser);
      }
    }),
    [initializing, user]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return value;
}
