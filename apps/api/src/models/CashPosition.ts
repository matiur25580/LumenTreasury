import mongoose, { Schema } from "mongoose";

const cashPositionSchema = new Schema({
  organizationId: { type: Schema.Types.ObjectId, ref: "Organization", required: true, immutable: true },
  bankAccountId: { type: Schema.Types.ObjectId, ref: "BankAccount", required: true, immutable: true },
  legalEntityId: { type: Schema.Types.ObjectId, ref: "LegalEntity", required: true, immutable: true },
  currency: { type: String, required: true, uppercase: true, minlength: 3, maxlength: 3, immutable: true },
  amount: { type: Schema.Types.Decimal128, required: true, immutable: true },
  asOf: { type: Date, required: true, immutable: true },
  source: { type: String, enum: ["manual"], required: true, default: "manual", immutable: true },
  note: { type: String, trim: true, maxlength: 500, default: "", immutable: true },
  actorUserId: { type: Schema.Types.ObjectId, ref: "User", required: true, immutable: true },
  idempotencyKey: { type: String, required: true, immutable: true, maxlength: 128 },
  payloadHash: { type: String, required: true, immutable: true, match: /^[a-f0-9]{64}$/ }
}, { timestamps: true, versionKey: false });

cashPositionSchema.index({ organizationId: 1, idempotencyKey: 1 }, { unique: true });
cashPositionSchema.index({ organizationId: 1, bankAccountId: 1, asOf: -1 });
cashPositionSchema.index({ organizationId: 1, asOf: -1 });
export const CashPosition = (mongoose.models.CashPosition as mongoose.Model<any> | undefined) ?? mongoose.model<any>("CashPosition", cashPositionSchema);
