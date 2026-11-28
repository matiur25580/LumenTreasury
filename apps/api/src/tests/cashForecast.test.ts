import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { projectCashForecast } from "../services/cashForecast.engine.js";
import { cashSnapshotSchema, cashFlowSchema, forecastScenarioSchema } from "../routes/cashForecast.schemas.js";

const asOfDate = new Date("2027-01-01T00:00:00.000Z");
const base = {
  asOfDate, horizonDays: 7, openingBalance: "1000.0000", cashFlows: [],
  inflowMultiplier: 1, outflowMultiplier: 1, applyConfidenceWeighting: true,
};

describe("cash forecast projection engine", () => {
  it("preserves decimal precision and applies planned-flow confidence weighting", () => {
    const result = projectCashForecast({
      ...base,
      openingBalance: "0.1000",
      cashFlows: [
        { dueDate: "2027-01-02T10:00:00.000Z", direction: "inflow", amount: "0.3000", status: "planned", confidencePct: 50 },
        { dueDate: "2027-01-02T12:00:00.000Z", direction: "outflow", amount: "0.0500", status: "confirmed", confidencePct: 20 },
      ],
    });
    assert.equal(result.points[1]?.closingBalance, "0.2000");
    assert.equal(result.endingBalance, "0.2000");
  });

  it("applies independent scenario multipliers to inflows and outflows", () => {
    const result = projectCashForecast({
      ...base, openingBalance: "100.0000", inflowMultiplier: 2, outflowMultiplier: 1.5,
      cashFlows: [
        { dueDate: "2027-01-02T08:00:00.000Z", direction: "inflow", amount: "50", status: "confirmed", confidencePct: 100 },
        { dueDate: "2027-01-02T09:00:00.000Z", direction: "outflow", amount: "20", status: "confirmed", confidencePct: 100 },
      ],
    });
    assert.equal(result.points[1]?.inflows, "100.0000");
    assert.equal(result.points[1]?.outflows, "30.0000");
    assert.equal(result.endingBalance, "170.0000");
  });

  it("counts shortfall days and tracks the lowest projected balance", () => {
    const result = projectCashForecast({
      ...base, openingBalance: "10",
      cashFlows: [{ dueDate: "2027-01-02T08:00:00.000Z", direction: "outflow", amount: "25", status: "confirmed", confidencePct: 100 }],
    });
    assert.equal(result.shortfallDays, 6);
    assert.equal(result.lowestBalance, "-15.0000");
  });

  it("ignores flows outside the forecast horizon", () => {
    const result = projectCashForecast({
      ...base,
      cashFlows: [{ dueDate: "2027-01-08T00:00:00.000Z", direction: "inflow", amount: "500", status: "confirmed", confidencePct: 100 }],
    });
    assert.equal(result.endingBalance, "1000.0000");
  });
});

describe("cash forecast input schemas", () => {
  it("accepts manual cash snapshots and rejects client-asserted bank verification sources", () => {
    const valid = { bankAccountId: "65a000000000000000000001", snapshotDate: "2027-01-01T00:00:00.000Z", balance: "1250.4500" };
    assert.equal(cashSnapshotSchema.safeParse(valid).success, true);
    assert.equal(cashSnapshotSchema.safeParse({ ...valid, source: "bank_statement" }).success, false);
  });

  it("rejects zero or malformed planned cash flows", () => {
    const valid = { bankAccountId: "65a000000000000000000001", legalEntityId: "65a000000000000000000002", direction: "outflow", amount: "100.00", dueDate: "2027-01-10T00:00:00.000Z", category: "supplier_payment", description: "Supplier invoice" };
    assert.equal(cashFlowSchema.safeParse(valid).success, true);
    assert.equal(cashFlowSchema.safeParse({ ...valid, amount: "0" }).success, false);
    assert.equal(cashFlowSchema.safeParse({ ...valid, amount: "1000000000000000" }).success, false);
  });

  it("bounds forecast horizons and multipliers", () => {
    const valid = { name: "Base case", scenarioType: "baseline", horizonDays: 90, inflowMultiplier: 1, outflowMultiplier: 1, applyConfidenceWeighting: true };
    assert.equal(forecastScenarioSchema.safeParse(valid).success, true);
    assert.equal(forecastScenarioSchema.safeParse({ ...valid, horizonDays: 500 }).success, false);
    assert.equal(forecastScenarioSchema.safeParse({ ...valid, outflowMultiplier: 9 }).success, false);
  });
});
