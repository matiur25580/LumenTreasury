import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "A valid bank account ID is required");
const decimalAmount = z.string().trim().regex(/^-?(?:0|[1-9]\d{0,14})(?:\.\d{1,4})?$/, "Enter a decimal amount with up to four fractional digits");

export const cashPositionCreateSchema = z.object({
  bankAccountId: objectId,
  amount: decimalAmount,
  asOf: z.string().datetime({ offset: true }),
  note: z.string().trim().max(500).optional().default("")
}).strict();

export const cashPositionQuerySchema = z.object({
  bankAccountId: objectId.optional(),
  currency: z.string().trim().length(3).regex(/^[A-Za-z]{3}$/).transform(value => value.toUpperCase()).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25)
}).strict();
