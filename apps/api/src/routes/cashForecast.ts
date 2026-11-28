import { Router, type Request, type Response, type NextFunction } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { allowRoles, type TenantRequest } from "../middleware/requireOrganization.js";
import {
  cashSnapshotSchema, cashFlowSchema, cashFlowListSchema, cashFlowStatusSchema,
  forecastScenarioSchema, forecastRunSchema
} from "./cashForecast.schemas.js";
import {
  ForecastError, createCashSnapshot, listCashSnapshots, createCashFlowItem, listCashFlowItems,
  updateCashFlowStatus, createForecastScenario, listForecastScenarios, generateForecast,
  listForecastRuns, getForecastRun
} from "../services/cashForecast.js";

export const cashForecastRouter = Router();
cashForecastRouter.use(authenticate);

type Handler = (request: Request, response: Response) => Promise<void>;
function routeParam(value: string | string[] | undefined): string { return typeof value === "string" ? value : ""; }
function wrap(handler: Handler) {
  return (request: Request, response: Response, next: NextFunction) => {
    void handler(request, response).catch(error => {
      if (error instanceof ForecastError) {
        response.status(error.status).json({ error: { code: error.code, message: error.message } });
        return;
      }
      if (typeof error === "object" && error !== null && "code" in error && error.code === 11000) {
        response.status(409).json({ error: { code: "DUPLICATE_TREASURY_RECORD", message: "A record with this organization-scoped identifier already exists." } });
        return;
      }
      next(error);
    });
  };
}
function context(request: Request) {
  const tenant = request as TenantRequest;
  return { organizationId: tenant.tenant!.organizationId, actorId: tenant.auth!.userId };
}
function invalid(response: Response, message: string, details?: unknown) {
  response.status(400).json({ error: { code: "VALIDATION_ERROR", message, ...(details ? { details } : {}) } });
}

cashForecastRouter.post("/cash-snapshots", allowRoles("owner", "admin", "treasury_manager"), wrap(async (request, response) => {
  const parsed = cashSnapshotSchema.safeParse(request.body);
  if (!parsed.success) { invalid(response, "Cash snapshot details are invalid.", parsed.error.flatten()); return; }
  const ctx = context(request);
  const snapshot = await createCashSnapshot(ctx.organizationId, ctx.actorId, parsed.data);
  response.status(201).json({ data: snapshot });
}));

cashForecastRouter.get("/accounts/:bankAccountId/cash-snapshots", allowRoles(), wrap(async (request, response) => {
  const ctx = context(request);
  const snapshots = await listCashSnapshots(ctx.organizationId, routeParam(request.params.bankAccountId));
  response.json({ data: snapshots });
}));

cashForecastRouter.post("/cash-flows", allowRoles("owner", "admin", "treasury_manager"), wrap(async (request, response) => {
  const parsed = cashFlowSchema.safeParse(request.body);
  if (!parsed.success) { invalid(response, "Cash flow details are invalid.", parsed.error.flatten()); return; }
  const ctx = context(request);
  const item = await createCashFlowItem(ctx.organizationId, ctx.actorId, parsed.data);
  response.status(201).json({ data: item });
}));

cashForecastRouter.get("/cash-flows", allowRoles(), wrap(async (request, response) => {
  const parsed = cashFlowListSchema.safeParse(request.query);
  if (!parsed.success) { invalid(response, "Cash flow filters are invalid.", parsed.error.flatten()); return; }
  const ctx = context(request);
  const result = await listCashFlowItems(ctx.organizationId, parsed.data);
  response.json({ data: result.items, pagination: result.pagination });
}));

cashForecastRouter.patch("/cash-flows/:id/status", allowRoles("owner", "admin", "treasury_manager"), wrap(async (request, response) => {
  const parsed = cashFlowStatusSchema.safeParse(request.body);
  if (!parsed.success) { invalid(response, "A valid cash flow status is required.", parsed.error.flatten()); return; }
  const ctx = context(request);
  const item = await updateCashFlowStatus(ctx.organizationId, ctx.actorId, routeParam(request.params.id), parsed.data.status);
  response.json({ data: item });
}));

cashForecastRouter.post("/forecast-scenarios", allowRoles("owner", "admin", "treasury_manager"), wrap(async (request, response) => {
  const parsed = forecastScenarioSchema.safeParse(request.body);
  if (!parsed.success) { invalid(response, "Forecast scenario details are invalid.", parsed.error.flatten()); return; }
  const ctx = context(request);
  const scenario = await createForecastScenario(ctx.organizationId, ctx.actorId, parsed.data);
  response.status(201).json({ data: scenario });
}));

cashForecastRouter.get("/forecast-scenarios", allowRoles(), wrap(async (request, response) => {
  const ctx = context(request);
  response.json({ data: await listForecastScenarios(ctx.organizationId) });
}));

cashForecastRouter.post("/forecast-runs", allowRoles("owner", "admin", "treasury_manager", "treasury_analyst"), wrap(async (request, response) => {
  const parsed = forecastRunSchema.safeParse(request.body);
  if (!parsed.success) { invalid(response, "Forecast run details are invalid.", parsed.error.flatten()); return; }
  const ctx = context(request);
  const run = await generateForecast(ctx.organizationId, ctx.actorId, parsed.data);
  response.status(201).json({ data: run });
}));

cashForecastRouter.get("/forecast-runs", allowRoles(), wrap(async (request, response) => {
  const ctx = context(request);
  const bankAccountId = typeof request.query.bankAccountId === "string" ? request.query.bankAccountId : undefined;
  response.json({ data: await listForecastRuns(ctx.organizationId, bankAccountId) });
}));

cashForecastRouter.get("/forecast-runs/:id", allowRoles(), wrap(async (request, response) => {
  const ctx = context(request);
  response.json({ data: await getForecastRun(ctx.organizationId, routeParam(request.params.id)) });
}));
