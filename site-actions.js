// Registers RentSplit Agentic's operations as Open Agentic Web site actions.
// Each action wraps App.page so manual UI and AI agents enforce identical rules.

import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getLedgerStateAction());
    actions.register(SiteActions.addSharedExpenseAction());
    actions.register(SiteActions.removeExpenseAction());
    actions.register(SiteActions.finalizeSettlementAction());
  }

  static getLedgerStateAction() {
    return {
      name: "get_ledger_state",
      description:
        "Read the current household roommates, room weights, recorded expenses, net balances, minimum-cash-flow transfer plan, ledger version, latest SHA-256 settlement receipt, and supported/unsupported features. Call this before answering ledger questions and again in any turn before finalizing settlement.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getState(),
    };
  }

  static addSharedExpenseAction() {
    return {
      name: "add_shared_expense",
      description:
        "Add a new shared expense to the visible ledger and recalculate minimum transfers. Call only when the visitor asks to add an expense, using a roommate id from website_get_ledger_state. Reversible (can be removed).",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["title", "category", "paidBy", "amountUsd", "splitMode"],
        properties: {
          title: {
            type: "string",
            minLength: 1,
            maxLength: 80,
            description: "Short expense description, e.g. 'Water Bill'.",
          },
          category: {
            type: "string",
            enum: App.page.categories(),
            description: "Expense category.",
          },
          paidBy: {
            type: "string",
            enum: App.page.memberIds(),
            description: "Roommate id who paid upfront, from website_get_ledger_state.",
          },
          amountUsd: {
            type: "number",
            minimum: 0.01,
            maximum: 50000,
            description: "Expense amount in USD.",
          },
          splitMode: {
            type: "string",
            enum: ["equal", "weighted"],
            description: "'equal' splits evenly across roommates; 'weighted' splits by room weight.",
          },
        },
      },
      execute: (args) => App.page.addSharedExpense(args),
    };
  }

  static removeExpenseAction() {
    return {
      name: "remove_expense",
      description:
        "Permanently remove an existing expense from the visible ledger by its exact expenseId (from website_get_ledger_state) and recalculate balances. The browser asks the visitor to confirm before executing.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["expenseId"],
        properties: {
          expenseId: {
            type: "string",
            minLength: 1,
            description: "Exact expense id from website_get_ledger_state, e.g. 'exp-104'.",
          },
        },
      },
      execute: (args) => App.page.removeExpense(args.expenseId),
    };
  }

  static finalizeSettlementAction() {
    return {
      name: "finalize_settlement_receipt",
      description:
        "Lock the current ledger snapshot and issue a cryptographically sealed SHA-256 settlement receipt. First call website_get_ledger_state in this same turn to obtain the exact current version and totalCents. The browser asks the visitor to confirm before executing.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["cycleLabel", "confirmedBy", "expectedVersion", "expectedTotalCents"],
        properties: {
          cycleLabel: {
            type: "string",
            minLength: 1,
            maxLength: 60,
            description: "Settlement period label, e.g. 'December 2026'.",
          },
          confirmedBy: {
            type: "string",
            enum: App.page.memberIds(),
            description: "Roommate id confirming the settlement receipt.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 1,
            description: "Exact ledger version read from website_get_ledger_state in this turn.",
          },
          expectedTotalCents: {
            type: "integer",
            minimum: 1,
            description: "Exact summary.totalCents read from website_get_ledger_state in this turn.",
          },
        },
      },
      execute: (args) => App.page.finalizeSettlement(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
