/**
 * Core Type Definitions for kite-x402-invoice-stream
 * Compatible with KiteAI x402 Protocol Specifications (eip155:2368)
 */

/**
 * Lifecycle status of an {@link ExecutionRecord}.
 *
 * Records start as `"PENDING"`, become `"VERIFIED"` once a valid receipt is
 * attached, or move to `"FAILED"` if verification or settlement fails.
 */
export type ExecutionStatus = "PENDING" | "VERIFIED" | "FAILED";

/**
 * Payment requirement issued by a payee to request settlement over the x402 protocol.
 *
 * A payer must satisfy every field before the `expiry` deadline; the `nonce`
 * guarantees each requirement can be redeemed at most once on-chain.
 */
export interface X402PaymentRequirement {
  /** Payment scheme identifier. Always `"x402"` for this protocol. */
  scheme: "x402";
  /** Target Kite network the requirement is valid on (`kite-testnet` or `kite-mainnet`). */
  network: "kite-testnet" | "kite-mainnet";
  /** EIP-155 chain ID of the target network (2368 for Kite Testnet). */
  chainId: number;
  /** Address that receives the settled funds. */
  payee: string;
  /** Amount due, denominated in the smallest unit of `tokenAddress`. */
  amount: bigint;
  /** Contract address of the ERC-20 token used for settlement. */
  tokenAddress: string;
  /** Unique, single-use value preventing replay of the requirement. */
  nonce: string;
  /** Unix timestamp (seconds) after which the requirement is no longer valid. */
  expiry: number;
}

/**
 * Signed proof that a payer settled an {@link X402PaymentRequirement}.
 *
 * Receipts are produced by the payer and later verified by the payee before an
 * {@link ExecutionRecord} transitions to `"VERIFIED"`.
 */
export interface X402Receipt {
  /** Unique identifier of the receipt, used for idempotent verification. */
  receiptId: string;
  /** Address of the account that funded the payment. */
  payer: string;
  /** Address that received the payment; must match the requirement's payee. */
  payee: string;
  /** Settled amount, denominated in the smallest unit of the payment token. */
  amount: bigint;
  /** Payer signature over the receipt payload, verified during settlement. */
  signature: string;
  /** Unix timestamp (seconds) at which the receipt was signed. */
  timestamp: number;
  /** Block number that included the settlement transaction, once confirmed. */
  blockNumber?: number;
}

/**
 * Runtime configuration for a streaming invoicing agent.
 *
 * The agent batches verified receipts until `settlementThreshold` is reached
 * or `timeoutMs` elapses, whichever happens first.
 */
export interface AgentConfig {
  /** Stable identifier of the agent instance. */
  agentId: string;
  /** Address the agent uses to sign and submit settlement transactions. */
  accountAddress: string;
  /** JSON-RPC endpoint for the target Kite network. */
  rpcEndpoint: string;
  /** Accumulated amount (smallest token unit) that triggers settlement. */
  settlementThreshold: bigint;
  /** Maximum time in milliseconds to wait before forcing a settlement flush. */
  timeoutMs: number;
}

/**
 * Audit record for a single billable execution handled by the agent.
 *
 * Records move from `"PENDING"` to `"VERIFIED"` once a valid {@link X402Receipt}
 * is attached, or to `"FAILED"` if verification or settlement fails.
 */
export interface ExecutionRecord {
  /** Unique identifier of the execution record. */
  id: string;
  /** Current lifecycle status of the record. */
  status: ExecutionStatus;
  /** Unix timestamp (seconds) at which the execution was recorded. */
  timestamp: number;
  /** Digest of the executed payload, used to bind work to its receipt. */
  payloadDigest: string;
  /** Receipt proving payment; present once the record is verified. */
  receipt?: X402Receipt;
}

/**
 * Compile-time edge-case assertions for the execution lifecycle types.
 *
 * These are erased at runtime and exist purely to fail type-checking if the
 * status union or record shape drifts from the documented contract.
 */
const _executionStatuses = ["PENDING", "VERIFIED", "FAILED"] as const satisfies readonly ExecutionStatus[];

const _verifiedRecord = {
  id: "exec-1",
  status: "VERIFIED",
  timestamp: 1_700_000_000,
  payloadDigest: "0xdeadbeef",
  receipt: {
    receiptId: "receipt-1",
    payer: "0x0000000000000000000000000000000000000001",
    payee: "0x0000000000000000000000000000000000000002",
    amount: 1n,
    signature: "0xsig",
    timestamp: 1_700_000_000,
  },
} satisfies ExecutionRecord;

const _failedRecord = {
  id: "exec-2",
  status: "FAILED",
  timestamp: 1_700_000_001,
  payloadDigest: "0xfeedface",
} satisfies ExecutionRecord;

void _executionStatuses;
void _verifiedRecord;
void _failedRecord;
