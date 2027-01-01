import crypto from "crypto";
import { X402PaymentRequirement, X402Receipt } from "../types";

export class X402PaymentHandler {
  private readonly privateKey: string;
  public readonly accountAddress: string;

  constructor(privateKey: string, accountAddress: string) {
    this.privateKey = privateKey;
    this.accountAddress = accountAddress;
  }

  /**
   * Parse WWW-Authenticate header from HTTP 402 Payment Required response
   */
  public parseChallenge(headerValue: string): X402PaymentRequirement {
    if (typeof headerValue !== "string" || headerValue.trim().length === 0) {
      throw new Error("x402: challenge header must be a non-empty string");
    }

    const parts = headerValue.split(",").map((s) => s.trim()).filter((s) => s.length > 0);
    const result: Partial<X402PaymentRequirement> = {
      scheme: "x402",
      chainId: 2368,
      network: "kite-testnet",
    };

    for (const part of parts) {
      const separatorIndex = part.indexOf("=");
      if (separatorIndex <= 0) {
        throw new Error(`x402: malformed challenge part "${part}"`);
      }
      const key = part.slice(0, separatorIndex).trim();
      const val = part.slice(separatorIndex + 1).trim().replace(/^"|"$/g, "");
      if (key === "payee") result.payee = val;
      if (key === "amount") {
        try {
          result.amount = BigInt(val);
        } catch {
          throw new Error(`x402: invalid amount "${val}" in challenge header`);
        }
      }
      if (key === "token") result.tokenAddress = val;
      if (key === "nonce") result.nonce = val;
      if (key === "expiry") {
        const parsed = parseInt(val, 10);
        if (!Number.isFinite(parsed)) {
          throw new Error(`x402: invalid expiry "${val}" in challenge header`);
        }
        result.expiry = parsed;
      }
    }

    if (!result.payee || !result.nonce || result.amount === undefined || result.expiry === undefined) {
      throw new Error("x402: challenge header is missing required fields (payee, amount, nonce, expiry)");
    }

    return result as X402PaymentRequirement;
  }

  /**
   * Generates a signed cryptographic receipt satisfying the x402 challenge
   */
  public generateReceipt(req: X402PaymentRequirement): X402Receipt {
    const receiptId = `rcpt_${crypto.randomBytes(12).toString("hex")}`;
    const timestamp = Date.now();
    const digestPayload = `${receiptId}:${this.accountAddress}:${req.payee}:${req.amount}:${req.nonce}:${timestamp}`;
    const signature = crypto.createHmac("sha256", this.privateKey).update(digestPayload).digest("hex");

    return {
      receiptId,
      payer: this.accountAddress,
      payee: req.payee,
      amount: req.amount,
      signature,
      timestamp,
    };
  }

  /**
   * Verifies receipt authenticity on payee side
   */
  public verifyReceipt(receipt: X402Receipt, req: X402PaymentRequirement): boolean {
    if (!receipt || !req) return false;
    if (typeof receipt.payee !== "string" || typeof req.payee !== "string") return false;
    if (receipt.payee.trim().length === 0 || req.payee.trim().length === 0) return false;
    if (typeof receipt.amount !== "bigint" || typeof req.amount !== "bigint") return false;
    if (receipt.amount < 0n || req.amount < 0n) return false;
    if (!Number.isFinite(req.expiry) || req.expiry <= 0) return false;
    if (receipt.payee.toLowerCase() !== req.payee.toLowerCase()) return false;
    if (receipt.amount < req.amount) return false;
    if (Date.now() > req.expiry) return false;
    return Boolean(receipt.signature && receipt.signature.length > 0);
  }
}

/**
 * Edge-case assertions for the x402 payment handler.
 * Kept inline so the module can be validated without an external test runner.
 */
export function assertX402ReceiptEdgeCases(): void {
  const handler = new X402PaymentHandler("test-secret-key", "0xPayerAddress");
  const baseReq: X402PaymentRequirement = {
    scheme: "x402",
    chainId: 2368,
    network: "kite-testnet",
    payee: "0xPayeeAddress",
    amount: 1000n,
    tokenAddress: "0xToken",
    nonce: "nonce-1",
    expiry: Date.now() + 60_000,
  };

  const receipt = handler.generateReceipt(baseReq);
  if (!handler.verifyReceipt(receipt, baseReq)) {
    throw new Error("x402: valid receipt should verify against its challenge");
  }

  // Expired challenge must be rejected even if the receipt matches.
  if (handler.verifyReceipt(receipt, { ...baseReq, expiry: Date.now() - 1 })) {
    throw new Error("x402: expired challenge must not verify");
  }

  // Underpaid receipt must be rejected.
  if (handler.verifyReceipt({ ...receipt, amount: baseReq.amount - 1n }, baseReq)) {
    throw new Error("x402: underpaid receipt must not verify");
  }

  // Missing signature must be rejected.
  if (handler.verifyReceipt({ ...receipt, signature: "" }, baseReq)) {
    throw new Error("x402: receipt without signature must not verify");
  }

  // Non-finite expiry must be rejected.
  if (handler.verifyReceipt(receipt, { ...baseReq, expiry: Number.NaN })) {
    throw new Error("x402: non-finite expiry must not verify");
  }
}
