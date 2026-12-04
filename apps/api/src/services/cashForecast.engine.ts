import { Decimal } from "decimal.js";

export type ForecastCashFlow = {
  dueDate: Date | string;
  direction: "inflow" | "outflow";
  amount: string;
  status: "planned" | "confirmed";
  confidencePct: number;
};
export type ForecastPoint = {
  date: Date;
  openingBalance: string;
  inflows: string;
  outflows: string;
  closingBalance: string;
};
export function projectCashForecast(input: {
  asOfDate: Date;
  horizonDays: number;
  openingBalance: string;
  cashFlows: ForecastCashFlow[];
  inflowMultiplier: number;
  outflowMultiplier: number;
  applyConfidenceWeighting: boolean;
}) {
  const byDate = new Map<string, { inflows: Decimal; outflows: Decimal }>();
  const startDay = Date.UTC(input.asOfDate.getUTCFullYear(), input.asOfDate.getUTCMonth(), input.asOfDate.getUTCDate());
  const endDate = new Date(startDay + input.horizonDays * 86_400_000);
  for (const flow of input.cashFlows) {
    const dueDate = flow.dueDate instanceof Date ? flow.dueDate : new Date(flow.dueDate);
    if (!Number.isFinite(dueDate.getTime()) || dueDate <= input.asOfDate || dueDate >= endDate) continue;
    const key = dueDate.toISOString().slice(0, 10);
    const day = byDate.get(key) ?? { inflows: new Decimal(0), outflows: new Decimal(0) };
    const confidence = input.applyConfidenceWeighting ? (flow.status === "confirmed" ? 100 : flow.confidencePct) : 100;
    const multiplier = flow.direction === "inflow" ? input.inflowMultiplier : input.outflowMultiplier;
    const effective = new Decimal(flow.amount).mul(confidence).div(100).mul(multiplier);
    if (flow.direction === "inflow") day.inflows = day.inflows.plus(effective);
    else day.outflows = day.outflows.plus(effective);
    byDate.set(key, day);
  }

  const points: ForecastPoint[] = [];
  let running = new Decimal(input.openingBalance);
  let lowest = running;
  let shortfallDays = 0;
  for (let dayIndex = 0; dayIndex < input.horizonDays; dayIndex += 1) {
    const date = new Date(startDay + dayIndex * 86_400_000);
    const day = byDate.get(date.toISOString().slice(0, 10)) ?? { inflows: new Decimal(0), outflows: new Decimal(0) };
    const opening = running;
    running = running.plus(day.inflows).minus(day.outflows);
    if (running.lt(lowest)) lowest = running;
    if (running.lt(0)) shortfallDays += 1;
    points.push({
      date,
      openingBalance: opening.toFixed(4),
      inflows: day.inflows.toFixed(4),
      outflows: day.outflows.toFixed(4),
      closingBalance: running.toFixed(4),
    });
  }
  return {
    points,
    endingBalance: running.toFixed(4),
    lowestBalance: lowest.toFixed(4),
    shortfallDays,
  };
}
