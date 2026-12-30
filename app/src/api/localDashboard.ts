/**
 * Dashboard figures computed from the records on the device, so entries that
 * are not synced yet count too. Repayment totals still come from the server,
 * because repayments are only stored per opened loan.
 */
const amount = (value: unknown) => Number(value || 0);
const sum = (items: any[], pick: (item: any) => number) =>
  items.reduce((total, item) => total + pick(item), 0);
const month = (value: unknown) => String(value ?? "").slice(0, 7);
const received = (log: any) =>
  log.status === "Paid" ? amount(log.amountPaid) || amount(log.amount) : amount(log.amountPaid);

function monthKey(offset = 0): string {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function buildSummary(
  server: any,
  logs: any[],
  expenses: any[],
  loans: any[],
) {
  const current = monthKey();
  const monthLogs = logs.filter((log) => month(log.date) === current);
  const pending = monthLogs.filter((log) => log.status !== "Paid");
  const active = loans.filter((loan) => loan.status !== "Repaid");
  const earned = sum(monthLogs, received);
  const spent = sum(
    expenses.filter((item) => month(item.date) === current),
    (item) => amount(item.amount),
  );
  const toActivity = (type: string) => (data: any) => ({
    type,
    data,
    date: data.createdAt ?? data.date,
  });
  const recentActivity = [
    ...logs.map(toActivity("work")),
    ...expenses.map(toActivity("expense")),
    ...(server?.recentActivity ?? []).filter(
      (item: any) => item.type === "repayment",
    ),
  ]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 5);

  return {
    totalRepaidThisMonth: 0,
    ...server,
    totalEarnedThisMonth: earned,
    totalExpensesThisMonth: spent,
    netIncomeThisMonth: earned - spent,
    pendingPayments: sum(
      pending,
      (log) => amount(log.amount) - amount(log.amountPaid),
    ),
    pendingCount: pending.length,
    totalLoanBalance: sum(
      active,
      (loan) => amount(loan.totalAmount) - amount(loan.amountPaid),
    ),
    totalLoanGoal: sum(active, (loan) => amount(loan.totalAmount)),
    totalLoanPaid: sum(active, (loan) => amount(loan.amountPaid)),
    recentActivity,
  };
}

export function buildAnalytics(server: any[] | null, logs: any[], expenses: any[]) {
  return Array.from({ length: 6 }, (_, index) => {
    const key = monthKey(index - 5);
    const [year, monthNumber] = key.split("-").map(Number);
    const label = new Date(year, monthNumber - 1, 1).toLocaleString("en-US", {
      month: "short",
    });
    return {
      month: label,
      earnings: sum(
        logs.filter((log) => month(log.datePaid || log.date) === key),
        received,
      ),
      expenses: sum(
        expenses.filter((item) => month(item.date) === key),
        (item) => amount(item.amount),
      ),
      repayments: amount(
        server?.find((item) => item.month === label)?.repayments,
      ),
    };
  });
}

/** Apply (sign 1) or undo (sign -1) a repayment or interest entry on a loan. */
export function applyRepayment(loan: any, entry: any, sign: 1 | -1) {
  const next = { ...loan };
  if (entry.type === "Interest") {
    next.totalAmount = amount(loan.totalAmount) + sign * amount(entry.amount);
  } else {
    next.amountPaid = amount(loan.amountPaid) + sign * amount(entry.amount);
  }
  next.status = next.amountPaid >= next.totalAmount ? "Repaid" : "Active";
  return next;
}
