import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";

import { getFirebaseAuth, getFirestoreDb } from "@/services/firebase";

function requireFirebase() {
  const auth = getFirebaseAuth();
  const db = getFirestoreDb();
  if (!auth || !db) {
    throw new Error("Thiếu hoặc sai cấu hình Firebase trong file .env.");
  }
  return { auth, db };
}

function createNumericUid(firebaseUid: string) {
  let hash = 0;
  for (let index = 0; index < firebaseUid.length; index += 1) {
    hash = (hash * 31 + firebaseUid.charCodeAt(index)) >>> 0;
  }
  return String((hash % 900000000) + 100000000);
}

export function watchAuthState(callback: (user: User | null) => void) {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => undefined;
  }
  return onAuthStateChanged(auth, callback);
}

export async function ensureUserProfile(user: User) {
  const db = getFirestoreDb();
  if (!db) return;

  const userRef = doc(db, "users", user.uid);
  const snapshot = await getDoc(userRef);
  const data = snapshot.exists() ? snapshot.data() : {};
  const appUid = typeof data.appUid === "string" && data.appUid ? data.appUid : createNumericUid(user.uid);
  const displayName = user.displayName || String(data.displayName ?? user.email?.split("@")[0] ?? "Tôi");

  await setDoc(
    userRef,
    {
      appUid,
      email: user.email,
      displayName,
      avatarUrl: user.photoURL || String(data.avatarUrl ?? ""),
      createdAt: data.createdAt ?? serverTimestamp(),
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function register(email: string, password: string, displayName: string, avatarUrl = "") {
  const { auth, db } = requireFirebase();
  const normalizedEmail = email.trim();
  const normalizedDisplayName = displayName.trim();
  const normalizedAvatarUrl = avatarUrl.trim();
  const credential = await createUserWithEmailAndPassword(auth, normalizedEmail, password);

  await updateProfile(credential.user, {
    displayName: normalizedDisplayName || normalizedEmail.split("@")[0],
    photoURL: normalizedAvatarUrl || null
  });

  try {
    await setDoc(doc(db, "users", credential.user.uid), {
      appUid: createNumericUid(credential.user.uid),
      email: credential.user.email,
      displayName: normalizedDisplayName || normalizedEmail.split("@")[0],
      avatarUrl: normalizedAvatarUrl,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    console.warn("Could not create Firestore user profile.", error);
  }

  return credential.user;
}

export async function login(email: string, password: string) {
  const { auth } = requireFirebase();
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  await ensureUserProfile(credential.user);
  return credential.user;
}

export async function updateUserProfile(displayName: string, avatarUrl: string) {
  const { auth, db } = requireFirebase();
  const user = auth.currentUser;
  if (!user) throw new Error("Bạn đăng nhập lại rồi sửa hồ sơ nha.");

  const normalizedDisplayName = displayName.trim() || user.email?.split("@")[0] || "Tôi";
  const normalizedAvatarUrl = avatarUrl.trim();

  if (normalizedAvatarUrl.startsWith("data:image/") && normalizedAvatarUrl.length > 650000) {
    throw new Error("Ảnh vẫn còn quá lớn sau khi cắt. Bạn chọn ảnh nhỏ hơn hoặc chụp lại gần hơn.");
  }

  await updateProfile(user, {
    displayName: normalizedDisplayName,
    photoURL: normalizedAvatarUrl.startsWith("http") ? normalizedAvatarUrl : null
  });
  await setDoc(
    doc(db, "users", user.uid),
    {
      appUid: createNumericUid(user.uid),
      email: user.email,
      displayName: normalizedDisplayName,
      avatarUrl: normalizedAvatarUrl,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function resetPassword(email: string) {
  const { auth } = requireFirebase();
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logout() {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}
