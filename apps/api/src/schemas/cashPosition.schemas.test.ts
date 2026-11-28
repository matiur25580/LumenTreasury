import { describe, expect, it } from "vitest";
import { cashPositionCreateSchema, cashPositionQuerySchema } from "./cashPosition.schemas.js";

const valid = {
  bankAccountId: "65a000000000000000000001",
  amount: "1250000.4500",
  asOf: "2026-11-28T10:30:00.000Z",
  note: "Opening balance snapshot"
};

describe("cash position schemas", () => {
  it("accepts a decimal-safe snapshot without converting the amount to a float", () => {
    const parsed = cashPositionCreateSchema.parse(valid);
    expect(parsed.amount).toBe("1250000.4500");
    expect(parsed.bankAccountId).toBe(valid.bankAccountId);
  });

  it.each(["", "1e6", "1,000.00", "12.12345", "01.20", "NaN", "Infinity"])("rejects invalid decimal input %s", amount => {
    expect(cashPositionCreateSchema.safeParse({ ...valid, amount }).success).toBe(false);
  });

  it("accepts negative balances for overdraft visibility", () => {
    expect(cashPositionCreateSchema.parse({ ...valid, amount: "-25.75" }).amount).toBe("-25.75");
  });

  it("rejects extra fields such as full bank account credentials", () => {
    expect(cashPositionCreateSchema.safeParse({ ...valid, accountNumber: "123456789012" }).success).toBe(false);
  });

  it("requires an offset-aware timestamp", () => {
    expect(cashPositionCreateSchema.safeParse({ ...valid, asOf: "2026-11-28 10:30" }).success).toBe(false);
  });

  it("applies bounded pagination and normalizes currency filters", () => {
    expect(cashPositionQuerySchema.parse({ currency: "usd", page: "2", limit: "50" })).toEqual({ currency: "USD", page: 2, limit: 50 });
    expect(cashPositionQuerySchema.safeParse({ limit: "1000" }).success).toBe(false);
  });

  it("rejects malformed account identifiers", () => {
    expect(cashPositionQuerySchema.safeParse({ bankAccountId: "not-an-object-id" }).success).toBe(false);
  });
});
