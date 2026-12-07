// Pure, DOM-free shared-expense & minimum-cash-flow settlement engine for RentSplit Agentic.
// Shared by both the interactive page (script.js) and the cross-site Action Bridge (bridge/bridge-actions.js).

export const SITE_INFO = {
  name: "RentSplit Agentic",
  tagline: "Open Agentic Web Shared-Rent & Expense Settlement Workbench",
  version: "1.0.0",
  currency: "USD",
  supportedFeatures: [
    "Equal and room-weight shared expense splitting",
    "Minimum-cash-flow debt simplification (fewest transfers)",
    "Version-checked irreversible settlement receipts with Web Crypto SHA-256 seals",
    "Cross-origin read-only ledger inspection via Open Agentic Web Action Bridge",
  ],
  unsupportedFeatures: [
    "Real bank transfers, Venmo/PayPal payouts, or credit card processing",
    "Multi-currency live FX conversion",
    "Recurring automatic monthly rent billing",
    "Tax filing or formal accounting/legal advice",
  ],
  pageUrl: "https://2389400626lh-ops.github.io/rentsplit-agentic/",
  repoUrl: "https://github.com/2389400626lh-ops/rentsplit-agentic",
};

export const PRESET_LEDGER = {
  householdName: "Campus Apartment 4B — Dec 2026",
  members: [
    { id: "alice", name: "Alice", roomLabel: "Master Bedroom", weight: 1.2 },
    { id: "ben", name: "Ben", roomLabel: "South Room", weight: 1.0 },
    { id: "chloe", name: "Chloe", roomLabel: "North Room", weight: 1.0 },
    { id: "devon", name: "Devon", roomLabel: "Study Loft", weight: 0.8 },
  ],
  expenses: [
    {
      id: "exp-101",
      title: "December Base Rent",
      category: "Rent",
      paidBy: "alice",
      amountCents: 240000,
      splitMode: "weighted",
      date: "2026-12-01",
    },
    {
      id: "exp-102",
      title: "Electricity & Heating Bill",
      category: "Utilities",
      paidBy: "ben",
      amountCents: 18400,
      splitMode: "equal",
      date: "2026-12-03",
    },
    {
      id: "exp-103",
      title: "Gigabit Fiber Internet",
      category: "Internet",
      paidBy: "chloe",
      amountCents: 8000,
      splitMode: "equal",
      date: "2026-12-04",
    },
    {
      id: "exp-104",
      title: "Costco Shared Groceries & Paper Towels",
      category: "Supplies",
      paidBy: "devon",
      amountCents: 13600,
      splitMode: "equal",
      date: "2026-12-05",
    },
  ],
};

export const ALLOWED_CATEGORIES = ["Rent", "Utilities", "Internet", "Supplies", "Cleaning", "Other"];

export function formatUsd(cents) {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.round(cents));
  return `${sign}$${(abs / 100).toFixed(2)}`;
}

export async function computeSha256Hex(text) {
  const data = new TextEncoder().encode(text);
  if (typeof globalThis.crypto?.subtle?.digest === "function") {
    const hashBuf = await globalThis.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Deterministic fallback only if subtle crypto is unavailable in a non-secure context
  let h = 2166136261;
  for (const byte of data) {
    h ^= byte;
    h = Math.imul(h, 16777619);
  }
  return `fnv1a-${(h >>> 0).toString(16).padStart(8, "0")}`;
}

export class LedgerStore {
  constructor(seed = PRESET_LEDGER) {
    this.householdName = seed.householdName;
    this.members = seed.members.map((m) => ({ ...m }));
    this.expenses = seed.expenses.map((e) => ({ ...e }));
    this.version = 1;
    this.nextSeq = 105;
    this.receipts = [];
  }

  memberIds() {
    return this.members.map((m) => m.id);
  }

  expenseIds() {
    return this.expenses.map((e) => e.id);
  }

  computeSummary() {
    const memberMap = new Map(this.members.map((m) => [m.id, m]));
    const totalWeight = this.members.reduce((acc, m) => acc + m.weight, 0);
    const paidByMember = Object.fromEntries(this.members.map((m) => [m.id, 0]));
    const shareByMember = Object.fromEntries(this.members.map((m) => [m.id, 0]));
    let totalCents = 0;

    for (const exp of this.expenses) {
      totalCents += exp.amountCents;
      paidByMember[exp.paidBy] = (paidByMember[exp.paidBy] || 0) + exp.amountCents;

      let allocated = 0;
      this.members.forEach((m, idx) => {
        let share;
        if (idx === this.members.length - 1) {
          share = exp.amountCents - allocated;
        } else if (exp.splitMode === "weighted") {
          share = Math.round((exp.amountCents * m.weight) / totalWeight);
        } else {
          share = Math.round(exp.amountCents / this.members.length);
        }
        allocated += share;
        shareByMember[m.id] += share;
      });
    }

    const balances = this.members.map((m) => {
      const paidCents = paidByMember[m.id] || 0;
      const owedCents = shareByMember[m.id] || 0;
      const netCents = paidCents - owedCents;
      return {
        id: m.id,
        name: m.name,
        roomLabel: m.roomLabel,
        weight: m.weight,
        paidCents,
        paidFormatted: formatUsd(paidCents),
        owedCents,
        owedFormatted: formatUsd(owedCents),
        netCents,
        netFormatted: formatUsd(netCents),
      };
    });

    // Minimum-cash-flow greedy debt simplification
    const debtors = balances
      .filter((b) => b.netCents < 0)
      .map((b) => ({ id: b.id, name: b.name, remain: -b.netCents }))
      .sort((a, b) => b.remain - a.remain);
    const creditors = balances
      .filter((b) => b.netCents > 0)
      .map((b) => ({ id: b.id, name: b.name, remain: b.netCents }))
      .sort((a, b) => b.remain - a.remain);

    const transfers = [];
    let i = 0;
    let j = 0;
    while (i < debtors.length && j < creditors.length) {
      const amount = Math.min(debtors[i].remain, creditors[j].remain);
      if (amount > 0) {
        transfers.push({
          fromId: debtors[i].id,
          fromName: debtors[i].name,
          toId: creditors[j].id,
          toName: creditors[j].name,
          amountCents: amount,
          amountFormatted: formatUsd(amount),
        });
      }
      debtors[i].remain -= amount;
      creditors[j].remain -= amount;
      if (debtors[i].remain === 0) i += 1;
      if (creditors[j].remain === 0) j += 1;
    }

    return {
      totalCents,
      totalFormatted: formatUsd(totalCents),
      balances,
      transfers,
      transferCount: transfers.length,
    };
  }

  getState() {
    const summary = this.computeSummary();
    return {
      site: SITE_INFO,
      householdName: this.householdName,
      version: this.version,
      members: this.members.map((m) => ({ ...m })),
      expenses: this.expenses.map((e) => ({
        ...e,
        amountFormatted: formatUsd(e.amountCents),
        paidByName: this.members.find((m) => m.id === e.paidBy)?.name || e.paidBy,
      })),
      summary,
      latestReceipt: this.receipts.length > 0 ? { ...this.receipts[this.receipts.length - 1] } : null,
      receiptCount: this.receipts.length,
    };
  }

  addExpense({ title, category, paidBy, amountUsd, splitMode }) {
    const cleanTitle = String(title || "").trim();
    if (!cleanTitle || cleanTitle.length > 80) {
      return { ok: false, field: "title", reason: "Title must be between 1 and 80 characters." };
    }
    if (!ALLOWED_CATEGORIES.includes(category)) {
      return { ok: false, field: "category", reason: `Category must be one of: ${ALLOWED_CATEGORIES.join(", ")}.` };
    }
    if (!this.members.some((m) => m.id === paidBy)) {
      return { ok: false, field: "paidBy", reason: `Unknown roommate "${paidBy}". Valid IDs: ${this.memberIds().join(", ")}.` };
    }
    const num = Number(amountUsd);
    if (!Number.isFinite(num) || num <= 0 || num > 50000) {
      return { ok: false, field: "amountUsd", reason: "Amount must be a positive USD number up to $50,000." };
    }
    const mode = splitMode === "weighted" ? "weighted" : "equal";
    const amountCents = Math.round(num * 100);
    const expense = {
      id: `exp-${this.nextSeq++}`,
      title: cleanTitle,
      category,
      paidBy,
      amountCents,
      splitMode: mode,
      date: new Date().toISOString().slice(0, 10),
    };
    this.expenses.push(expense);
    this.version += 1;
    return { ok: true, added: { ...expense, amountFormatted: formatUsd(amountCents) }, state: this.getState() };
  }

  removeExpense(expenseId) {
    const idx = this.expenses.findIndex((e) => e.id === expenseId);
    if (idx === -1) {
      return { ok: false, field: "expenseId", reason: `No expense found with id "${expenseId}".` };
    }
    const [removed] = this.expenses.splice(idx, 1);
    this.version += 1;
    return { ok: true, removed, state: this.getState() };
  }

  checkFinalize({ cycleLabel, confirmedBy, expectedVersion, expectedTotalCents }) {
    const label = String(cycleLabel || "").trim();
    if (!label || label.length > 60) {
      return { ok: false, field: "cycleLabel", reason: "Please provide a settlement cycle label (e.g. 'December 2026')." };
    }
    if (!this.members.some((m) => m.id === confirmedBy)) {
      return { ok: false, field: "confirmedBy", reason: `confirmedBy must be a valid roommate ID: ${this.memberIds().join(", ")}.` };
    }
    if (this.expenses.length === 0) {
      return { ok: false, field: "expenses", reason: "Cannot finalize settlement when there are zero expenses in the ledger." };
    }
    if (Number(expectedVersion) !== this.version) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `Ledger changed since you last read it (expected version ${expectedVersion}, current version ${this.version}). Read the latest state first.`,
      };
    }
    const summary = this.computeSummary();
    if (Number(expectedTotalCents) !== summary.totalCents) {
      return {
        ok: false,
        field: "expectedTotalCents",
        reason: `Total amount changed (expected ${formatUsd(expectedTotalCents)}, current ${summary.totalFormatted}). Please review the updated total.`,
      };
    }
    return { ok: true, summary, cycleLabel: label, confirmedBy };
  }

  async finalizeSettlement(args) {
    const check = this.checkFinalize(args);
    if (!check.ok) {
      return check;
    }
    const issuedAt = new Date().toISOString();
    const receiptId = `RCPT-${this.version}-${String(this.receipts.length + 1).padStart(3, "0")}`;
    const payload = JSON.stringify({
      receiptId,
      householdName: this.householdName,
      cycleLabel: check.cycleLabel,
      confirmedBy: check.confirmedBy,
      ledgerVersion: this.version,
      totalCents: check.summary.totalCents,
      transfers: check.summary.transfers,
      issuedAt,
    });
    const sha256Seal = await computeSha256Hex(payload);
    const receipt = {
      receiptId,
      cycleLabel: check.cycleLabel,
      confirmedBy: check.confirmedBy,
      confirmedByName: this.members.find((m) => m.id === check.confirmedBy)?.name || check.confirmedBy,
      ledgerVersion: this.version,
      totalCents: check.summary.totalCents,
      totalFormatted: check.summary.totalFormatted,
      transferCount: check.summary.transferCount,
      transfers: check.summary.transfers,
      issuedAt,
      sha256Seal,
    };
    this.receipts.push(receipt);
    this.version += 1;
    return { ok: true, receipt, state: this.getState() };
  }
}
