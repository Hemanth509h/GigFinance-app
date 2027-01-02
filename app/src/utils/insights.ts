/** Pure helpers behind search, client balances, budgets and CSV export. */
const amount = (value: unknown) => Number(value || 0);

export type ClientBalance = {
  client: string;
  billed: number;
  received: number;
  outstanding: number;
  openJobs: number;
  /** Date of the oldest job that is still unpaid, as YYYY-MM-DD. */
  oldestUnpaid?: string;
};

/** Totals per client over every month. Who owes the most comes first. */
export function clientBalances(logs: any[]): ClientBalance[] {
  const clients = new Map<string, ClientBalance>();
  for (const log of logs) {
    const name = String(log?.client ?? "").trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const row = clients.get(key) ?? {
      client: name,
      billed: 0,
      received: 0,
      outstanding: 0,
      openJobs: 0,
    };
    const billed = amount(log.amount);
    const received =
      log.status === "Paid"
        ? amount(log.amountPaid) || billed
        : amount(log.amountPaid);
    const due = log.status === "Paid" ? 0 : Math.max(0, billed - received);
    row.billed += billed;
    row.received += received;
    if (due > 0) {
      row.outstanding += due;
      row.openJobs += 1;
      const date = String(log.date ?? "").slice(0, 10);
      if (date && (!row.oldestUnpaid || date < row.oldestUnpaid)) {
        row.oldestUnpaid = date;
      }
    }
    clients.set(key, row);
  }
  return [...clients.values()].sort(
    (a, b) => b.outstanding - a.outstanding || b.billed - a.billed,
  );
}

/** True when every word of the query appears somewhere in the fields. */
export function matchesSearch(query: string, fields: unknown[]): boolean {
  const text = fields.map((field) => String(field ?? "")).join(" ").toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((word) => text.includes(word));
}

export type BudgetRow = {
  category: string;
  limit: number;
  spent: number;
  /** 0 to 1, for the progress bar. */
  ratio: number;
  over: boolean;
};

/** Progress against each category limit for one month (YYYY-MM). */
export function budgetProgress(
  budgets: Record<string, number>,
  expenses: any[],
  month: string,
): BudgetRow[] {
  return Object.entries(budgets)
    .filter(([, limit]) => limit > 0)
    .map(([category, limit]) => {
      const spent = expenses
        .filter(
          (item) =>
            String(item?.date ?? "").slice(0, 7) === month &&
            (item.category || "Other") === category,
        )
        .reduce((total, item) => total + amount(item.amount), 0);
      return {
        category,
        limit,
        spent,
        ratio: Math.min(spent / limit, 1),
        over: spent > limit,
      };
    })
    .sort((a, b) => b.spent / b.limit - a.spent / a.limit);
}

function csvCell(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (typeof value === "number") return String(value);
  let text = String(value);
  // A spreadsheet would run a cell that starts like a formula.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}

const day = (value: unknown) => String(value ?? "").slice(0, 10);
const newestFirst = (a: any, b: any) => day(b.date).localeCompare(day(a.date));

export function workLogCsv(logs: any[]): string {
  return toCsv(
    ["Date", "Client", "Amount", "Amount paid", "Status", "Date paid", "Description"],
    [...logs]
      .sort(newestFirst)
      .map((log) => [
        day(log.date),
        log.client,
        amount(log.amount),
        amount(log.amountPaid),
        log.status,
        day(log.datePaid),
        log.description,
      ]),
  );
}

export function expenseCsv(expenses: any[]): string {
  return toCsv(
    ["Date", "Category", "Amount", "Merchant", "Payment method", "Description"],
    [...expenses]
      .sort(newestFirst)
      .map((item) => [
        day(item.date),
        item.category,
        amount(item.amount),
        item.merchant,
        item.paymentMethod,
        item.description,
      ]),
  );
}
