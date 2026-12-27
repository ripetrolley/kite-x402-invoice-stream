import crypto from "crypto";
import { AgentConfig, ExecutionRecord, X402Receipt } from "../types";
import { X402PaymentHandler } from "../x402/client";

/**
 * Guard: digest must be a stable 64-char lowercase hex SHA-256 of the serialized payload.
 */
function isValidPayloadDigest(digest: string): digest is string {
  return /^[0-9a-f]{64}$/.test(digest);
}

/**
 * X402InvoiceStream
 * Automated Streaming Invoicing & Payment Splitter Protocol for KiteAI Compute
 */
export class X402InvoiceStream {
  private readonly config: AgentConfig;
  private readonly records: Map<string, ExecutionRecord> = new Map();
  private readonly paymentHandler: X402PaymentHandler;

  constructor(config: AgentConfig, privateKey: string) {
    this.config = config;
    this.paymentHandler = new X402PaymentHandler(privateKey, config.accountAddress);
  }

  public initialize(): void {
    console.log(`[X402InvoiceStream] Initialized for agent ${this.config.agentId} on Kite Network (chainId: 2368)`);
  }

  public processOperation(payload: Record<string, unknown>, receipt?: X402Receipt): ExecutionRecord {
    const id = `op_${crypto.randomBytes(8).toString("hex")}`;
    const payloadStr = JSON.stringify(payload);
    const digest = crypto.createHash("sha256").update(payloadStr).digest("hex");

    if (!isValidPayloadDigest(digest)) {
      throw new Error(`[X402InvoiceStream] Invalid payload digest for operation ${id}`);
    }

    const record: ExecutionRecord = {
      id,
      status: receipt ? "VERIFIED" : "PENDING",
      timestamp: Date.now(),
      payloadDigest: digest,
      receipt,
    };

    this.records.set(id, record);
    return record;
  }

  public getRecord(id: string): ExecutionRecord | undefined {
    return this.records.get(id);
  }

  public getStats(): { totalRecords: number; verifiedCount: number } {
    let verified = 0;
    for (const rec of this.records.values()) {
      if (rec.status === "VERIFIED") verified++;
    }
    return { totalRecords: this.records.size, verifiedCount: verified };
  }
}
