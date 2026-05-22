import { Debt, Expense, Member } from "@/models/types";

type BalanceMap = Record<string, number>;

function roundMoney(value: number) {
  return Math.round(value);
}

function getExpenseMembers(expense: Expense, members: Member[]) {
  if (!expense.participantIds?.length) return members;
  const participantIds = new Set(expense.participantIds);
  return members.filter((member) => participantIds.has(member.id));
}

function applyEqualSplit(balances: BalanceMap, expense: Expense, members: Member[]) {
  const expenseMembers = getExpenseMembers(expense, members);
  const share = expense.amount / Math.max(expenseMembers.length, 1);
  expenseMembers.forEach((member) => {
    balances[member.id] = (balances[member.id] ?? 0) - share;
  });
  balances[expense.paidBy] = (balances[expense.paidBy] ?? 0) + expense.amount;
}

function applyPercentageSplit(balances: BalanceMap, expense: Expense, members: Member[]) {
  const expenseMembers = getExpenseMembers(expense, members);
  expenseMembers.forEach((member) => {
    const percentage = expense.percentages?.[member.id] ?? member.percentage ?? 0;
    const share = (expense.amount * percentage) / 100;
    balances[member.id] = (balances[member.id] ?? 0) - share;
  });
  balances[expense.paidBy] = (balances[expense.paidBy] ?? 0) + expense.amount;
}

export function calculateDebts(members: Member[], expenses: Expense[]): Debt[] {
  const balances: BalanceMap = {};
  members.forEach((member) => {
    balances[member.id] = 0;
  });

  expenses.forEach((expense) => {
    if (expense.splitMethod === "percentage") {
      applyPercentageSplit(balances, expense, members);
    } else {
      applyEqualSplit(balances, expense, members);
    }
  });

  const creditors = Object.entries(balances)
    .filter(([, value]) => value > 0)
    .map(([id, amount]) => ({ id, amount: roundMoney(amount) }));
  const debtors = Object.entries(balances)
    .filter(([, value]) => value < 0)
    .map(([id, amount]) => ({ id, amount: roundMoney(Math.abs(amount)) }));

  const debts: Debt[] = [];
  let creditorIndex = 0;
  let debtorIndex = 0;

  while (creditorIndex < creditors.length && debtorIndex < debtors.length) {
    const creditor = creditors[creditorIndex];
    const debtor = debtors[debtorIndex];
    const amount = Math.min(creditor.amount, debtor.amount);

    if (amount > 0) {
      debts.push({ from: debtor.id, to: creditor.id, amount });
    }

    creditor.amount -= amount;
    debtor.amount -= amount;

    if (creditor.amount <= 0) creditorIndex += 1;
    if (debtor.amount <= 0) debtorIndex += 1;
  }

  return debts;
}

export function getMemberName(members: Member[], id: string) {
  return members.find((member) => member.id === id)?.name ?? "Thành viên";
}
