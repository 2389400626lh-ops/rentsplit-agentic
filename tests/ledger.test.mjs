import test from "node:test";
import assert from "node:assert/strict";

import { LedgerStore } from "../ledger-core.js";
import { registerActions as registerBridge } from "../bridge/bridge-actions.js";

test("initial ledger balances sum to zero and minimum transfers settle all debts", () => {
  const store = new LedgerStore();
  const state = store.getState();
  const netSum = state.summary.balances.reduce((acc, b) => acc + b.netCents, 0);
  assert.equal(netSum, 0);
  assert.ok(state.summary.transferCount > 0 && state.summary.transferCount <= 3);

  // Applying all transfers must bring every roommate's net balance to 0
  const post = Object.fromEntries(state.summary.balances.map((b) => [b.id, b.netCents]));
  for (const t of state.summary.transfers) {
    post[t.fromId] += t.amountCents;
    post[t.toId] -= t.amountCents;
  }
  for (const val of Object.values(post)) {
    assert.equal(val, 0);
  }
});

test("addExpense and removeExpense validate input and bump ledger version", () => {
  const store = new LedgerStore();
  const bad = store.addExpense({
    title: "Water",
    category: "Utilities",
    paidBy: "nobody",
    amountUsd: 50,
    splitMode: "equal",
  });
  assert.equal(bad.ok, false);
  assert.equal(store.version, 1);

  const added = store.addExpense({
    title: "Water Bill",
    category: "Utilities",
    paidBy: "chloe",
    amountUsd: 64,
    splitMode: "equal",
  });
  assert.equal(added.ok, true);
  assert.equal(store.version, 2);

  const removed = store.removeExpense(added.added.id);
  assert.equal(removed.ok, true);
  assert.equal(store.version, 3);
});

test("finalizeSettlement enforces expectedVersion, expectedTotalCents, and seals SHA-256", async () => {
  const store = new LedgerStore();
  const s = store.getState();

  const stale = await store.finalizeSettlement({
    cycleLabel: "December 2026",
    confirmedBy: "alice",
    expectedVersion: 999,
    expectedTotalCents: s.summary.totalCents,
  });
  assert.equal(stale.ok, false);

  const mismatch = await store.finalizeSettlement({
    cycleLabel: "December 2026",
    confirmedBy: "alice",
    expectedVersion: s.version,
    expectedTotalCents: s.summary.totalCents + 100,
  });
  assert.equal(mismatch.ok, false);

  const ok = await store.finalizeSettlement({
    cycleLabel: "December 2026",
    confirmedBy: "alice",
    expectedVersion: s.version,
    expectedTotalCents: s.summary.totalCents,
  });
  assert.equal(ok.ok, true);
  assert.match(ok.receipt.sha256Seal, /^[0-9a-f]{64}$/);
});

test("cross-origin Action Bridge registers public read-only get_ledger_state", () => {
  const registered = [];
  registerBridge({ register: (def) => registered.push(def) });
  assert.equal(registered.length, 1);
  assert.equal(registered[0].name, "get_ledger_state");
  assert.equal(registered[0].effect, "read");
  assert.deepEqual(registered[0].callerOrigins, ["*"]);
  const state = registered[0].execute();
  assert.equal(state.members.length, 4);
});
