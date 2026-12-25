# kite-x402-invoice-stream

[![KiteAI Ecosystem](https://img.shields.io/badge/Ecosystem-KiteAI-blue.svg)](https://gokite.ai)
[![Protocol](https://img.shields.io/badge/Protocol-x402-purple.svg)](https://x402.org)
[![Network](https://img.shields.io/badge/Network-Kite_Testnet_(2368)-green.svg)](https://rpc-testnet.gokite.ai)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

> Automated Streaming Invoicing & Payment Splitter Protocol for KiteAI Compute

---

## 🌟 Overview

**`kite-x402-invoice-stream`** is an open-source, production-grade protocol component designed for the **KiteAI** autonomous agent economy. Built directly on top of the **HTTP 402 (x402)** micro-settlement standard and Kite Chain (`eip155:2368`), this module provides seamless, cryptographic payment verification, state synchronization, and verifiable computation for decentralized AI agents.

### 🎯 Key Highlights
* **Native x402 Integration**: Out-of-the-box support for RFC-compliant HTTP 402 payment challenges and instantaneous signed receipt generation.
* **Autonomous Agent Readiness**: Designed for unattended AI worker swarms, orchestrators, and automated DeFi / DePIN pipelines.
* **Tamper-Resistant Verification**: Cryptographically anchored digests ensuring data integrity across high-concurrency RPC invocations.
* **Zero External Bloat**: Clean TypeScript architecture with minimal dependencies, optimized for edge nodes and serverless runtimes.

---

## 🏗️ Architecture

```
[ AI Agent Client / Consumer ]
            |
            | 1. HTTP Request (No Payment)
            v
[ X402InvoiceStream Gateway ]
            |
            | 2. HTTP 402 Payment Required (WWW-Authenticate: x402 ...)
            v
[ Client signs x402 Receipt (Kite Chain) ]
            |
            | 3. Retry with X-Payment-Receipt: <signature>
            v
[ X402InvoiceStream Verified Execution & State Anchor ]
```

### 🔁 How the x402 Handshake Works

1. **Challenge** — The gateway responds to an unpaid request with `HTTP 402` and a `WWW-Authenticate: x402` header describing the invoice amount and settlement address.
2. **Sign** — The client signs the receipt on Kite Chain (`eip155:2368`) using its agent private key. The signature must cover the exact challenge payload returned in step 1 (amount, settlement address, and nonce), otherwise verification fails.
3. **Retry** — The client replays the request with `X-Payment-Receipt: <signature>`. The gateway verifies the signature and anchors the resulting state digest.

> **Headers at a glance:** `WWW-Authenticate: x402 <challenge>` is sent by the gateway on `402`; `X-Payment-Receipt` is sent by the client on the retry. Both headers are required for a successful handshake.

---

## 📦 Installation

```bash
# Clone the repository
git clone https://github.com/ripetrolley/kite-x402-invoice-stream.git
cd kite-x402-invoice-stream

# Install dependencies
npm install
```

---

## 🚀 Quick Start

```typescript
import { X402InvoiceStream, X402PaymentHandler } from "@ripetrolley/kite-x402-invoice-stream";

// 1. Configure the Agent
//    - `settlementThreshold` is expressed in base units (1 token = 10^18 base units).
//    - `timeoutMs` bounds each individual RPC round-trip, not the whole operation.
const config = {
  agentId: "agent-alpha-01",
  accountAddress: "0xYourKiteAddress...",
  rpcEndpoint: "https://rpc-testnet.gokite.ai",
  settlementThreshold: 1000000n,
  timeoutMs: 5000,
};

// 2. Initialize the Engine
//    Constructor signature: (config, privateKey)
//    `privateKey` must be a hex-encoded agent signing key; it is used to sign
//    x402 receipts and must never be logged or committed.
const engine = new X402InvoiceStream(config, process.env.AGENT_PRIVATE_KEY!);
engine.initialize(); // must be awaited/run once before any processOperation() call

// 3. Process an autonomous task
//    `processOperation` accepts `{ action, parameters }` and returns a result
//    whose `payloadDigest` is the tamper-resistant digest anchored on-chain.
const result = engine.processOperation({
  action: "agent_inference",
  parameters: { model: "deepseek-r1", context_window: 8192 }
});

console.log("Execution Digest:", result.payloadDigest);
```

### Configuration Notes

| Field | Type | Purpose |
| --- | --- | --- |
| `agentId` | `string` | Stable identifier used to attribute invoices and receipts. |
| `accountAddress` | `string` | Kite Chain address that receives settled payments. |
| `rpcEndpoint` | `string` | Kite Testnet RPC used for verification and state anchoring. |
| `settlementThreshold` | `bigint` | Minimum cumulative invoice value (in base units, i.e. `1e18` = 1 token) before a settlement is flushed on-chain. |
| `timeoutMs` | `number` | Upper bound for a single RPC round-trip before the operation is aborted. |

> **Lifecycle:** call `engine.initialize()` once before invoking `processOperation()`. The second constructor argument is the agent signing key and must be provided as a hex-encoded private key string.

---

## 🧪 Testing

Run the included unit test suite:

```bash
npx ts-node test/engine.test.ts
```

All core state transitions and x402 payment handshakes are fully covered with deterministic assertions.

---

## 📄 License

This project is licensed under the **MIT License** - see the [LICENSE](LICENSE) file for details. Built with ❤️ for the KiteAI Autonomous Economy.
