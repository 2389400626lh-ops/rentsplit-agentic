# ⚡ RentSplit Agentic — Open Agentic Web Shared-Expense & Settlement Workbench

[![Live Open Agentic Site](https://img.shields.io/badge/Live_Demo-GitHub_Pages-1d4ed8?style=for-the-badge)](https://2389400626lh-ops.github.io/rentsplit-agentic/)
[![Spec: MVP Profile 0.3](https://img.shields.io/badge/Open_Agentic_Web-MVP_Profile_0.3-0f766e?style=for-the-badge)](./agent-manifest.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-15803d?style=for-the-badge)](./LICENSE)

> **Split shared rent & bills in minimum transfers — manually or via browser-native Open AI Agents.**  
> Built for the **Open Agentic Web Challenge** (Cognizant AI Lab × MIT Media Lab NANDA × Mozilla Otari × AWS), strictly conforming to **Worldwide Agentic Web MVP Profile 0.3**.

![RentSplit Agentic Preview](./preview.png)

---

## ✨ Live Open Agentic Website & Public Artifacts

- **Live Website**: [https://2389400626lh-ops.github.io/rentsplit-agentic/](https://2389400626lh-ops.github.io/rentsplit-agentic/)
- **Agent Manifest**: [`agent-manifest.json`](https://2389400626lh-ops.github.io/rentsplit-agentic/agent-manifest.json)
- **Resolved Agent Network**: [`rentsplit_ledger.network.json`](https://2389400626lh-ops.github.io/rentsplit-agentic/rentsplit_ledger.network.json)
- **Network URL for Peer Callers**: `https://2389400626lh-ops.github.io/rentsplit-agentic/rentsplit_ledger`
- **Cross-Origin Action Bridge**: [`bridge/action-bridge.html`](https://2389400626lh-ops.github.io/rentsplit-agentic/bridge/action-bridge.html) (`callerOrigins: ["*"]`)
- **Discovery Metadata**: [`.well-known/nsdeploy.json`](https://2389400626lh-ops.github.io/rentsplit-agentic/.well-known/nsdeploy.json)

---

## 🧠 Multi-Agent Architecture (`rentsplit_ledger`)

1. **`ledger_concierge` (Front Agent)**
   - Reads live roommate balances, room weights, and minimum-cash-flow transfers via `website_get_ledger_state`.
   - Adds or removes shared expenses (`website_add_shared_expense`, `website_remove_expense`).
   - Seals cryptographically verifiable **Web Crypto SHA-256 Settlement Receipts** via `website_finalize_settlement_receipt` — gated by an explicit **human-in-the-loop confirmation dialog**, optimistic `expectedVersion` locking, and `expectedTotalCents` verification.
   - Delegates fairness and debt-simplification audits to `fairness_auditor`.
2. **`fairness_auditor` (Specialist Agent)**
   - Read-only auditor that evaluates room-weight vs. equal splits, flags potential duplicate expenses, and verifies net balances sum to `$0.00`.

---

## 🛡️ Open Agentic Web Compliance Highlights

- **Declarative JSON Network**: Compiled and verified via `cognizant-ai-labs/agentic-web`'s official `build_network.mjs --check` with **0 errors and 0 warnings**.
- **100% Browser-Native Execution & BYOK**: Embeds the official `runtime/` unmodified; visitors pick their own LLM router/key (Mozilla Otari, OpenRouter, Gemini, OpenAI) — zero server-side LLM hosting costs.
- **Typed Site Actions (`read` / `write` / `irreversible`)**: Manual UI controls and AI agents share the exact same business logic in `ledger-core.js` and `script.js`.
- **Cross-Site Interoperability**: Hosted on GitHub Pages with full CORS headers and a public read-only `bridge/bridge-actions.js` (`callerOrigins: ["*"]`) so other Open Agentic Websites can safely query `get_ledger_state`.
- **Works Without an API Key**: Every roommate balance, weighted split, minimum-cash-flow transfer plan, and SHA-256 settlement receipt works immediately in the browser without any key.

---

## 🧪 Run Tests Locally

```bash
node --test "tests/*.test.mjs"
```

---

## 📄 License

MIT License — see [`LICENSE`](./LICENSE).
