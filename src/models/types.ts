export type SplitMethod = "equal" | "percentage";
export type ExpenseKind = "expense" | "settlement";

export type UserProfile = {
  id: string;
  appUid: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  createdAt: string;
};

export type Member = {
  id: string;
  name: string;
  userId?: string;
  appUid?: string;
  avatarUrl?: string;
  percentage?: number;
};

export type Expense = {
  id: string;
  groupId: string;
  title: string;
  amount: number;
  paidBy: string;
  splitMethod: SplitMethod;
  kind?: ExpenseKind;
  participantIds?: string[];
  percentages?: Record<string, number>;
  createdAt: string;
  note?: string;
};

export type Group = {
  id: string;
  name: string;
  ownerId: string;
  members: Member[];
  memberIds: string[];
  createdAt: string;
};

export type Debt = {
  from: string;
  to: string;
  amount: number;
};

export type NotificationItem = {
  id: string;
  groupId: string;
  title: string;
  message: string;
  scheduledFor: string;
  createdAt: string;
  read: boolean;
};
