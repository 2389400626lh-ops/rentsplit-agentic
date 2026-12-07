// Cross-origin Action Bridge for RentSplit Agentic.
// Shares public read-only ledger inspection with any Open Agentic Website ("*").

import { LedgerStore } from "../ledger-core.js";

class BridgeActions {
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
  }

  static readStateAction() {
    return {
      name: "get_ledger_state",
      description:
        "Read the public RentSplit Agentic sample household ledger (roommates, room weights, sample expenses, minimum-cash-flow settlement plan, and supported/unsupported features). Read-only; changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readState,
    };
  }

  static readState() {
    const store = new LedgerStore();
    return store.getState();
  }
}

export const registerActions = BridgeActions.registerActions;
