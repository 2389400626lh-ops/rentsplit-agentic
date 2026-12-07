// Interactive page controller for RentSplit Agentic.
// Exports App with a static App.page instance so both manual UI controls and
// Open Agentic Web site-actions.js share one single source of truth.

import { LedgerStore, ALLOWED_CATEGORIES } from "./ledger-core.js";

class RentSplitPage {
  constructor() {
    this.store = new LedgerStore();
    this.mounted = false;
  }

  memberIds() {
    return this.store.memberIds();
  }

  categories() {
    return [...ALLOWED_CATEGORIES];
  }

  getState() {
    return this.store.getState();
  }

  addSharedExpense(args) {
    const res = this.store.addExpense(args);
    if (res.ok) {
      this.render();
    }
    return res;
  }

  removeExpense(expenseId) {
    const res = this.store.removeExpense(expenseId);
    if (res.ok) {
      this.render();
    }
    return res;
  }

  checkFinalizeSettlement(args) {
    return this.store.checkFinalize(args);
  }

  async finalizeSettlement(args) {
    const res = await this.store.finalizeSettlement(args);
    if (res.ok) {
      this.render();
    }
    return res;
  }

  initDom() {
    if (typeof document === "undefined" || this.mounted) {
      return;
    }
    const membersGrid = document.querySelector("#membersGrid");
    if (!membersGrid) {
      return;
    }
    this.mounted = true;

    const paidBySelect = document.querySelector("#expPaidBy");
    const confirmedBySelect = document.querySelector("#confirmedBy");
    for (const m of this.store.members) {
      const opt1 = document.createElement("option");
      opt1.value = m.id;
      opt1.textContent = `${m.name} (${m.roomLabel})`;
      paidBySelect.appendChild(opt1);

      const opt2 = document.createElement("option");
      opt2.value = m.id;
      opt2.textContent = m.name;
      confirmedBySelect.appendChild(opt2);
    }

    const expForm = document.querySelector("#expenseForm");
    expForm.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const fb = document.querySelector("#formFeedback");
      const res = this.addSharedExpense({
        title: document.querySelector("#expTitle").value,
        category: document.querySelector("#expCategory").value,
        paidBy: paidBySelect.value,
        amountUsd: Number(document.querySelector("#expAmount").value),
        splitMode: document.querySelector("#expSplitMode").value,
      });
      if (!res.ok) {
        fb.className = "feedback-msg err";
        fb.textContent = res.reason;
        return;
      }
      fb.className = "feedback-msg";
      fb.textContent = `Added ${res.added.title} (${res.added.amountFormatted}).`;
      expForm.reset();
    });

    const finalizeForm = document.querySelector("#finalizeForm");
    finalizeForm.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const fb = document.querySelector("#finalizeFeedback");
      const state = this.getState();
      const res = await this.finalizeSettlement({
        cycleLabel: document.querySelector("#cycleLabel").value,
        confirmedBy: confirmedBySelect.value,
        expectedVersion: state.version,
        expectedTotalCents: state.summary.totalCents,
      });
      if (!res.ok) {
        fb.className = "feedback-msg err";
        fb.textContent = res.reason;
        return;
      }
      fb.className = "feedback-msg";
      fb.textContent = `Receipt ${res.receipt.receiptId} sealed with SHA-256.`;
    });

    this.render();
  }

  render() {
    if (typeof document === "undefined" || !this.mounted) {
      return;
    }
    const state = this.getState();
    document.querySelector("#householdTitle").textContent = state.householdName;
    document.querySelector("#metricTotal").textContent = state.summary.totalFormatted;
    document.querySelector("#metricTransfers").textContent = String(state.summary.transferCount);
    document.querySelector("#metricVersion").textContent = `v${state.version}`;
    document.querySelector("#expenseCountPill").textContent = `${state.expenses.length} items`;

    const membersGrid = document.querySelector("#membersGrid");
    membersGrid.innerHTML = "";
    for (const b of state.summary.balances) {
      const card = document.createElement("div");
      card.className = "member-card";
      const netCls = b.netCents >= 0 ? "net-pos" : "net-neg";
      const netSign = b.netCents > 0 ? "+" : "";
      card.innerHTML = `
        <div class="member-top">
          <strong>${b.name}</strong>
          <span class="weight-pill">${b.roomLabel} · ${b.weight}x</span>
        </div>
        <div class="member-nums">
          <span>Paid: ${b.paidFormatted}</span>
          <span>Share: ${b.owedFormatted}</span>
          <span class="${netCls}">${netSign}${b.netFormatted}</span>
        </div>
      `;
      membersGrid.appendChild(card);
    }

    const tbody = document.querySelector("#expensesBody");
    tbody.innerHTML = "";
    for (const exp of state.expenses) {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><code>${exp.id}</code></td>
        <td><strong>${exp.title}</strong><br/><span class="small muted">${exp.category} · ${exp.date}</span></td>
        <td>${exp.paidByName}</td>
        <td>${exp.splitMode === "weighted" ? "Weighted" : "Equal"}</td>
        <td><strong>${exp.amountFormatted}</strong></td>
        <td><button type="button" class="btn-del" data-remove="${exp.id}">Remove</button></td>
      `;
      tbody.appendChild(tr);
    }
    tbody.querySelectorAll("[data-remove]").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.removeExpense(btn.getAttribute("data-remove"));
      });
    });

    const tList = document.querySelector("#transfersList");
    tList.innerHTML = "";
    if (state.summary.transfers.length === 0) {
      tList.innerHTML = `<p class="muted">All roommates are completely settled ($0.00 owed).</p>`;
    } else {
      for (const t of state.summary.transfers) {
        const div = document.createElement("div");
        div.className = "transfer-card";
        div.innerHTML = `
          <span class="transfer-route">${t.fromName} → ${t.toName}</span>
          <span class="transfer-amt">${t.amountFormatted}</span>
        `;
        tList.appendChild(div);
      }
    }

    const rcptBox = document.querySelector("#receiptBox");
    if (state.latestReceipt) {
      rcptBox.classList.remove("hidden");
      document.querySelector("#rcptId").textContent = state.latestReceipt.receiptId;
      document.querySelector("#rcptMeta").textContent =
        `${state.latestReceipt.cycleLabel} · Confirmed by ${state.latestReceipt.confirmedByName} · Total ${state.latestReceipt.totalFormatted} (${state.latestReceipt.transferCount} transfers) · ${state.latestReceipt.issuedAt}`;
      document.querySelector("#rcptSeal").textContent = state.latestReceipt.sha256Seal;
    } else {
      rcptBox.classList.add("hidden");
    }
  }
}

export class App {
  static page = new RentSplitPage();
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => App.page.initDom());
  } else {
    App.page.initDom();
  }
}
