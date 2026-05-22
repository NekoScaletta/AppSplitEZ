import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where
} from "firebase/firestore";

import {
  Debt,
  Expense,
  ExpenseKind,
  Group,
  Member,
  NotificationItem,
  SplitMethod,
  UserProfile
} from "@/models/types";
import { getFirestoreDb } from "@/services/firebase";

function requireDb() {
  const db = getFirestoreDb();
  if (!db) {
    throw new Error("Thiếu hoặc sai cấu hình Firebase trong file .env.");
  }
  return db;
}

function nowIso() {
  return new Date().toISOString();
}

function removeUndefinedFields<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, fieldValue]) => fieldValue !== undefined)
  ) as Partial<T>;
}

function getMemberIdsFromMembers(members: Member[]) {
  return members.map((member) => member.userId).filter((userId): userId is string => Boolean(userId));
}

function cleanMember(member: Member) {
  return removeUndefinedFields({
    id: member.id,
    name: member.name,
    userId: member.userId,
    appUid: member.appUid,
    avatarUrl: member.avatarUrl,
    percentage: member.percentage
  }) as Member;
}

function cleanMembers(members: Member[]) {
  return members.map(cleanMember);
}

function normalizeUserProfile(id: string, data: Record<string, unknown>): UserProfile {
  return {
    id,
    appUid: String(data.appUid ?? ""),
    email: String(data.email ?? ""),
    displayName: String(data.displayName ?? data.email ?? id),
    avatarUrl: data.avatarUrl ? String(data.avatarUrl) : undefined,
    createdAt: String(data.createdAtIso ?? nowIso())
  };
}

function normalizeGroup(id: string, data: Record<string, unknown>): Group {
  const members = Array.isArray(data.members) ? cleanMembers(data.members as Member[]) : [];
  const memberIds = Array.isArray(data.memberIds) ? (data.memberIds as string[]) : getMemberIdsFromMembers(members);

  return {
    id,
    name: String(data.name ?? "Nhóm mới"),
    ownerId: String(data.ownerId ?? ""),
    members,
    memberIds,
    createdAt: String(data.createdAtIso ?? nowIso())
  };
}

async function getGroupById(groupId: string) {
  const db = requireDb();
  const snapshot = await getDoc(doc(db, "groups", groupId));
  return snapshot.exists() ? normalizeGroup(snapshot.id, snapshot.data()) : null;
}

function normalizeExpense(id: string, data: Record<string, unknown>): Expense {
  return {
    id,
    groupId: String(data.groupId ?? ""),
    title: String(data.title ?? "Khoản chi"),
    amount: Number(data.amount ?? 0),
    paidBy: String(data.paidBy ?? ""),
    splitMethod: (data.splitMethod as SplitMethod) ?? "equal",
    kind: (data.kind as ExpenseKind | undefined) ?? "expense",
    participantIds: Array.isArray(data.participantIds) ? (data.participantIds as string[]) : undefined,
    percentages: (data.percentages as Record<string, number> | undefined) ?? undefined,
    createdAt: String(data.createdAtIso ?? nowIso()),
    note: data.note ? String(data.note) : undefined
  };
}

function normalizeNotification(id: string, data: Record<string, unknown>): NotificationItem {
  return {
    id,
    groupId: String(data.groupId ?? ""),
    title: String(data.title ?? "Nhắc nợ"),
    message: String(data.message ?? ""),
    scheduledFor: String(data.scheduledFor ?? nowIso()),
    createdAt: String(data.createdAtIso ?? nowIso()),
    read: Boolean(data.read)
  };
}

export function subscribeUserProfile(
  userId: string,
  callback: (profile: UserProfile | null) => void,
  onError?: (error: unknown) => void
) {
  const db = getFirestoreDb();
  if (!db) {
    callback(null);
    return () => undefined;
  }

  return onSnapshot(
    doc(db, "users", userId),
    (snapshot) => {
      callback(snapshot.exists() ? normalizeUserProfile(snapshot.id, snapshot.data()) : null);
    },
    (error) => onError?.(error)
  );
}

export function subscribeGroups(
  userId: string,
  callback: (groups: Group[]) => void,
  onError?: (error: unknown) => void
) {
  const db = getFirestoreDb();
  if (!db) {
    callback([]);
    return () => undefined;
  }

  const groupMap = new Map<string, Group>();
  const emitGroups = () => {
    callback(
      Array.from(groupMap.values()).sort((first, second) =>
        second.createdAt.localeCompare(first.createdAt)
      )
    );
  };

  const ownerQuery = query(collection(db, "groups"), where("ownerId", "==", userId));
  const memberQuery = query(collection(db, "groups"), where("memberIds", "array-contains", userId));
  const userGroupsQuery = query(collection(db, "userGroups", userId, "groups"), orderBy("updatedAtIso", "desc"));

  const unsubscribeOwner = onSnapshot(
    ownerQuery,
    (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === "removed") groupMap.delete(change.doc.id);
        else groupMap.set(change.doc.id, normalizeGroup(change.doc.id, change.doc.data()));
      });
      emitGroups();
    },
    (error) => onError?.(error)
  );

  const unsubscribeMember = onSnapshot(
    memberQuery,
    (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === "removed") groupMap.delete(change.doc.id);
        else groupMap.set(change.doc.id, normalizeGroup(change.doc.id, change.doc.data()));
      });
      emitGroups();
    },
    (error) => onError?.(error)
  );

  const unsubscribeUserGroups = onSnapshot(
    userGroupsQuery,
    (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === "removed") {
          groupMap.delete(change.doc.id);
          emitGroups();
          return;
        }

        void getGroupById(change.doc.id)
          .then((group) => {
            if (group) groupMap.set(group.id, group);
            emitGroups();
          })
          .catch((error) => onError?.(error));
      });
    },
    (error) => onError?.(error)
  );

  return () => {
    unsubscribeOwner();
    unsubscribeMember();
    unsubscribeUserGroups();
  };
}

export async function fetchGroupsForUser(userId: string) {
  const db = requireDb();
  const groupMap = new Map<string, Group>();
  const ownerQuery = query(collection(db, "groups"), where("ownerId", "==", userId));
  const memberQuery = query(collection(db, "groups"), where("memberIds", "array-contains", userId));
  const userGroupsQuery = query(collection(db, "userGroups", userId, "groups"), orderBy("updatedAtIso", "desc"));

  const [ownerSnapshot, memberSnapshot, userGroupsSnapshot] = await Promise.all([
    getDocs(ownerQuery),
    getDocs(memberQuery),
    getDocs(userGroupsQuery)
  ]);

  ownerSnapshot.docs.forEach((item) => groupMap.set(item.id, normalizeGroup(item.id, item.data())));
  memberSnapshot.docs.forEach((item) => groupMap.set(item.id, normalizeGroup(item.id, item.data())));

  const membershipGroups = await Promise.all(userGroupsSnapshot.docs.map((item) => getGroupById(item.id)));
  membershipGroups.forEach((group) => {
    if (group) groupMap.set(group.id, group);
  });

  return Array.from(groupMap.values()).sort((first, second) => second.createdAt.localeCompare(first.createdAt));
}

async function saveUserGroupMembership(userId: string, group: Pick<Group, "id" | "name">) {
  const db = requireDb();
  const updatedAtIso = nowIso();
  await setDoc(
    doc(db, "userGroups", userId, "groups", group.id),
    {
      groupId: group.id,
      groupName: group.name,
      userId,
      updatedAt: serverTimestamp(),
      updatedAtIso
    },
    { merge: true }
  );
}

async function deleteUserGroupMembership(userId: string, groupId: string) {
  const db = requireDb();
  await deleteDoc(doc(db, "userGroups", userId, "groups", groupId));
}

export function subscribeGroup(
  groupId: string,
  callback: (group: Group | null) => void,
  onError?: (error: unknown) => void
) {
  const db = getFirestoreDb();
  if (!db) {
    callback(null);
    return () => undefined;
  }

  return onSnapshot(
    doc(db, "groups", groupId),
    (snapshot) => {
      callback(snapshot.exists() ? normalizeGroup(snapshot.id, snapshot.data()) : null);
    },
    (error) => onError?.(error)
  );
}

export function subscribeExpenses(
  groupId: string,
  callback: (expenses: Expense[]) => void,
  onError?: (error: unknown) => void
) {
  const db = getFirestoreDb();
  if (!db) {
    callback([]);
    return () => undefined;
  }
  const expensesQuery = query(
    collection(db, "expenses"),
    where("groupId", "==", groupId),
    orderBy("createdAtIso", "desc")
  );
  return onSnapshot(
    expensesQuery,
    (snapshot) => {
      callback(snapshot.docs.map((item) => normalizeExpense(item.id, item.data())));
    },
    (error) => {
      onError?.(error);
    }
  );
}

export function subscribeNotifications(
  userId: string,
  callback: (notifications: NotificationItem[]) => void
) {
  const db = getFirestoreDb();
  if (!db) {
    callback([]);
    return () => undefined;
  }
  const notificationsQuery = query(
    collection(db, "notifications"),
    where("userId", "==", userId),
    orderBy("createdAtIso", "desc")
  );
  return onSnapshot(notificationsQuery, (snapshot) => {
    callback(snapshot.docs.map((item) => normalizeNotification(item.id, item.data())));
  });
}

export async function createGroup(
  ownerId: string,
  name: string,
  ownerName: string,
  ownerProfile?: Pick<UserProfile, "appUid" | "avatarUrl">
) {
  const db = requireDb();
  const member = cleanMember({
    id: ownerId,
    name: ownerName || "Tôi",
    userId: ownerId,
    appUid: ownerProfile?.appUid,
    avatarUrl: ownerProfile?.avatarUrl,
    percentage: 100
  });

  const createdAtIso = nowIso();
  const payload = {
    name: name.trim(),
    ownerId,
    members: cleanMembers([member]),
    memberIds: [ownerId],
    createdAt: serverTimestamp(),
    createdAtIso
  };

  const groupRef = await addDoc(collection(db, "groups"), payload);
  await saveUserGroupMembership(ownerId, { id: groupRef.id, name: payload.name });

  return {
    id: groupRef.id,
    name: payload.name,
    ownerId,
    members: cleanMembers([member]),
    memberIds: [ownerId],
    createdAt: createdAtIso
  } satisfies Group;
}

export async function addMember(group: Group, memberName: string) {
  const db = requireDb();
  const member = cleanMember({
    id: `${Date.now()}`,
    name: memberName.trim(),
    percentage: 0
  });

  await setDoc(
    doc(db, "groups", group.id),
    {
      members: cleanMembers([...group.members, member]),
      memberIds: group.memberIds ?? getMemberIdsFromMembers(group.members),
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

export async function findUserProfileByUid(uidInput: string) {
  const db = requireDb();
  const rawUid = uidInput.trim();
  const normalizedAppUid = rawUid.replace(/\D/g, "");

  if (normalizedAppUid) {
    const usersQuery = query(collection(db, "users"), where("appUid", "==", normalizedAppUid));
    const snapshot = await getDocs(usersQuery);
    const userDoc = snapshot.docs[0];
    if (userDoc) return normalizeUserProfile(userDoc.id, userDoc.data());
  }

  if (!rawUid) return null;
  const directSnapshot = await getDoc(doc(db, "users", rawUid));
  return directSnapshot.exists() ? normalizeUserProfile(directSnapshot.id, directSnapshot.data()) : null;
}

export async function addMemberByUid(group: Group, friendUid: string) {
  const db = requireDb();
  const uidInput = friendUid.trim();
  if (!uidInput) throw new Error("Bạn nhập UID của người dùng trước.");

  const profile = await findUserProfileByUid(uidInput);
  if (!profile) {
    throw new Error("Không tìm thấy người dùng theo UID này. Người đó cần đăng nhập lại một lần để app tạo hồ sơ UID số.");
  }

  const existingMemberIds = group.memberIds ?? getMemberIdsFromMembers(group.members);
  const memberAlreadyExists = group.members.some(
    (member) => member.userId === profile.id || member.id === profile.id || member.appUid === profile.appUid
  );
  if (memberAlreadyExists || existingMemberIds.includes(profile.id)) {
    const nextMemberIds = Array.from(new Set([...existingMemberIds, ...getMemberIdsFromMembers(group.members), profile.id]));
    await setDoc(
      doc(db, "groups", group.id),
      {
        members: cleanMembers(group.members),
        memberIds: nextMemberIds,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );
    await saveUserGroupMembership(profile.id, { id: group.id, name: group.name });
    return;
  }

  const member = cleanMember({
    id: profile.id,
    name: profile.displayName || profile.email || profile.appUid,
    userId: profile.id,
    appUid: profile.appUid,
    avatarUrl: profile.avatarUrl,
    percentage: 0
  });

  const nextMemberIds = Array.from(new Set([...existingMemberIds, ...getMemberIdsFromMembers(group.members), profile.id]));

  await setDoc(
    doc(db, "groups", group.id),
    {
      members: cleanMembers([...group.members, member]),
      memberIds: nextMemberIds,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );

  await saveUserGroupMembership(profile.id, { id: group.id, name: group.name });
}

export async function removeMemberFromGroup(group: Group, memberId: string, currentUserId: string) {
  const db = requireDb();
  const member = group.members.find((item) => item.id === memberId);
  if (!member) throw new Error("Không tìm thấy thành viên này trong nhóm.");
  if (member.id === group.ownerId || member.userId === group.ownerId) {
    throw new Error("Không thể xóa chủ nhóm. Chủ nhóm có thể dùng nút rời nhóm.");
  }

  const currentUserIsOwner = group.ownerId === currentUserId;
  const removingSelf = member.id === currentUserId || member.userId === currentUserId;
  if (!currentUserIsOwner && !removingSelf) {
    throw new Error("Chỉ chủ nhóm mới được xóa thành viên khác.");
  }

  const nextMembers = cleanMembers(group.members.filter((item) => item.id !== memberId));
  const nextMemberIds = Array.from(new Set(getMemberIdsFromMembers(nextMembers)));

  await setDoc(
    doc(db, "groups", group.id),
    {
      members: cleanMembers(nextMembers),
      memberIds: nextMemberIds,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );

  if (member.userId) await deleteUserGroupMembership(member.userId, group.id);
}

export async function leaveGroup(group: Group, userId: string) {
  const db = requireDb();
  const currentMember = group.members.find((member) => member.userId === userId || member.id === userId);
  if (!currentMember) throw new Error("Bạn không còn trong nhóm này.");

  const nextMembers = cleanMembers(group.members.filter((member) => member.userId !== userId && member.id !== userId));
  const nextMemberIds = Array.from(new Set(getMemberIdsFromMembers(nextMembers)));
  let nextOwnerId = group.ownerId;

  if (group.ownerId === userId) {
    const nextOwner = nextMembers.find((member) => member.userId);
    if (!nextOwner?.userId) {
      const expensesQuery = query(collection(db, "expenses"), where("groupId", "==", group.id));
      const expensesSnapshot = await getDocs(expensesQuery);
      await Promise.all(expensesSnapshot.docs.map((expense) => deleteDoc(expense.ref)));
      await deleteUserGroupMembership(userId, group.id);
      await deleteDoc(doc(db, "groups", group.id));
      return;
    }
    nextOwnerId = nextOwner.userId;
  }

  await setDoc(
    doc(db, "groups", group.id),
    {
      ownerId: nextOwnerId,
      members: cleanMembers(nextMembers),
      memberIds: nextMemberIds,
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );

  await deleteUserGroupMembership(userId, group.id);
}

export async function addExpense(input: Omit<Expense, "id" | "createdAt">) {
  const db = requireDb();
  const createdAtIso = nowIso();
  const payload = removeUndefinedFields({
    ...input,
    createdAt: serverTimestamp(),
    createdAtIso
  });

  const expenseRef = await addDoc(collection(db, "expenses"), payload);

  return {
    ...input,
    id: expenseRef.id,
    createdAt: createdAtIso
  } satisfies Expense;
}

export async function deleteExpense(expenseId: string) {
  const db = requireDb();
  await deleteDoc(doc(db, "expenses", expenseId));
}

export async function settleDebt(group: Group, debt: Debt) {
  const percentages = Object.fromEntries(group.members.map((member) => [member.id, 0]));
  percentages[debt.to] = 100;

  return addExpense({
    groupId: group.id,
    title: "Thanh toán nợ",
    amount: debt.amount,
    paidBy: debt.from,
    splitMethod: "percentage",
    percentages,
    kind: "settlement",
    note: `${debt.from} đã thanh toán cho ${debt.to}`
  });
}

export async function createDebtReminder(userId: string, groupId: string, message: string) {
  const db = requireDb();
  const nextSunday = new Date();
  const daysUntilSunday = (7 - nextSunday.getDay()) % 7 || 7;
  nextSunday.setDate(nextSunday.getDate() + daysUntilSunday);
  nextSunday.setHours(20, 0, 0, 0);

  await addDoc(collection(db, "notifications"), {
    userId,
    groupId,
    title: "Nhắc nợ cuối tuần",
    message,
    scheduledFor: nextSunday.toISOString(),
    createdAt: serverTimestamp(),
    createdAtIso: nowIso(),
    read: false
  });
}
