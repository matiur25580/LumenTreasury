import { createHash } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import { authenticate } from "../middleware/authenticate.js";
import { allowRoles, type TenantRequest } from "../middleware/requireOrganization.js";
import { BankAccount } from "../models/BankAccount.js";
import { CashPosition } from "../models/CashPosition.js";
import { AuditEvent } from "../models/AuditEvent.js";
import { cashPositionCreateSchema, cashPositionQuerySchema } from "../schemas/cashPosition.schemas.js";

export const cashPositionRouter = Router();
cashPositionRouter.use(authenticate);

function tenant(request: TenantRequest) { return request.tenant!.organizationId; }
function invalid(response: import("express").Response, details: unknown) {
  response.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please check the submitted fields", details } });
}
function validKey(value: string | undefined): value is string {
  return Boolean(value && value.length <= 128 && /^[A-Za-z0-9._:-]{16,128}$/.test(value));
}

cashPositionRouter.get("/positions/summary", allowRoles(), async (request, response, next) => {
  try {
    const organizationId = new mongoose.Types.ObjectId(tenant(request as TenantRequest));
    const summary = await CashPosition.aggregate([
      { $match: { organizationId } },
      { $sort: { asOf: -1, _id: -1 } },
      { $group: { _id: "$bankAccountId", amount: { $first: "$amount" }, currency: { $first: "$currency" }, asOf: { $first: "$asOf" } } },
      { $group: { _id: "$currency", total: { $sum: "$amount" }, accountCount: { $sum: 1 }, latestAsOf: { $max: "$asOf" } } },
      { $project: { _id: 0, currency: "$_id", total: { $toString: "$total" }, accountCount: 1, latestAsOf: 1 } },
      { $sort: { currency: 1 } }
    ]);
    response.json({ data: summary });
  } catch (error) { next(error); }
});

cashPositionRouter.get("/positions", allowRoles(), async (request, response, next) => {
  try {
    const parsed = cashPositionQuerySchema.safeParse(request.query);
    if (!parsed.success) { invalid(response, parsed.error.flatten()); return; }
    const { page, limit, bankAccountId, currency } = parsed.data;
    const filter: Record<string, unknown> = { organizationId: tenant(request as TenantRequest) };
    if (bankAccountId) filter.bankAccountId = bankAccountId;
    if (currency) filter.currency = currency;
    const [items, total] = await Promise.all([
      CashPosition.find(filter).sort({ asOf: -1, _id: -1 }).skip((page - 1) * limit).limit(limit)
        .populate("bankAccountId", "accountReference accountName accountType").populate("legalEntityId", "code name").lean(),
      CashPosition.countDocuments(filter)
    ]);
    response.json({ data: items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) { next(error); }
});

cashPositionRouter.post("/positions", allowRoles("owner", "admin", "treasury_manager"), async (request, response, next) => {
  try {
    const parsed = cashPositionCreateSchema.safeParse(request.body);
    if (!parsed.success) { invalid(response, parsed.error.flatten()); return; }
    const key = request.header("Idempotency-Key");
    if (!validKey(key)) { response.status(400).json({ error: { code: "INVALID_IDEMPOTENCY_KEY", message: "Idempotency-Key must contain 16–128 safe characters" } }); return; }
    const organizationId = tenant(request as TenantRequest);
    const payloadHash = createHash("sha256").update(JSON.stringify(parsed.data)).digest("hex");
    const existing = await CashPosition.findOne({ organizationId, idempotencyKey: key });
    if (existing) {
      if (existing.payloadHash !== payloadHash) { response.status(409).json({ error: { code: "IDEMPOTENCY_KEY_REUSED", message: "This key was already used for a different cash position" } }); return; }
      response.status(200).json({ data: existing, replayed: true });
      return;
    }
    const account = await BankAccount.findOne({ _id: parsed.data.bankAccountId, organizationId, status: "active" }).select("legalEntityId currency");
    if (!account) { response.status(404).json({ error: { code: "BANK_ACCOUNT_NOT_FOUND", message: "An active bank account in this organization is required" } }); return; }
    let position;
    try {
      position = await CashPosition.create({
        organizationId, bankAccountId: account._id, legalEntityId: account.legalEntityId, currency: account.currency,
        amount: mongoose.Types.Decimal128.fromString(parsed.data.amount), asOf: new Date(parsed.data.asOf),
        source: "manual", note: parsed.data.note, actorUserId: (request as TenantRequest).auth!.userId,
        idempotencyKey: key, payloadHash
      });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      const replay = await CashPosition.findOne({ organizationId, idempotencyKey: key });
      if (replay?.payloadHash === payloadHash) { response.status(200).json({ data: replay, replayed: true }); return; }
      response.status(409).json({ error: { code: "IDEMPOTENCY_KEY_REUSED", message: "This key was already used for a different cash position" } });
      return;
    }
    await AuditEvent.create({
      organizationId, actorUserId: (request as TenantRequest).auth!.userId,
      action: "treasury.cash_position.created", resourceType: "cash_position", resourceId: String(position._id),
      metadata: { bankAccountId: String(account._id), currency: account.currency, amount: parsed.data.amount, asOf: parsed.data.asOf },
      ipAddress: request.ip
    });
    response.status(201).json({ data: position });
  } catch (error) { next(error); }
});
