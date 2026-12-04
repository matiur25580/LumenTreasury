# Cash snapshots, cash flows and forecast scenarios

## Scope

Milestone 7 exposes the cash snapshot, cash-flow, scenario and forecast-run services through authenticated tenant-scoped APIs and a browser workspace. Monetary calculations use decimal.js and persisted cash balances use MongoDB Decimal128.

## API

All routes are under /api/v1/treasury and require a bearer access token plus X-Organization-Id. The organization selector is verified against active membership by the server.

- POST /cash-snapshots — record a manual snapshot for an active organization-owned bank account.
- GET /accounts/:bankAccountId/cash-snapshots — read the latest 50 snapshots for that account.
- POST /cash-flows — create a planned inflow or outflow linked to an active bank account and its legal entity.
- GET /cash-flows — paginated cash-flow register with account/status/date filters.
- PATCH /cash-flows/:id/status — move a planned item to confirmed or cancelled.
- POST /forecast-scenarios — create a versioned scenario with horizon and independent inflow/outflow multipliers.
- GET /forecast-scenarios — list active scenarios.
- POST /forecast-runs — generate a forecast for a bank account and scenario.
- GET /forecast-runs — list recent tenant-owned runs.
- GET /forecast-runs/:id — retrieve the full daily projection.

Write permissions: owner, admin and treasury_manager can record snapshots, cash flows and scenarios. treasury_analyst may generate forecast runs. Organization members with active membership can read the workspace.

## Projection methodology

1. Resolve an active bank account and active scenario inside the authenticated organization.
2. Select the latest cash snapshot on or before the as-of timestamp.
3. Adjust the opening balance by posted treasury transactions after the snapshot through the as-of timestamp.
4. Collect planned and confirmed cash-flow items after the as-of timestamp and strictly before the exclusive horizon end.
5. Group cash flows by UTC calendar day. Confirmed items receive 100% weight. Planned items use their confidence percentage when confidence weighting is enabled.
6. Apply the scenario's independent inflow and outflow multipliers using Decimal arithmetic.
7. Emit daily opening, inflow, outflow and closing balances; calculate ending balance, lowest balance and number of shortfall days.

The horizon starts on the UTC calendar day containing the as-of timestamp. Cash flows later on that same day are included; the exclusive horizon boundary is not. Each forecast is generated as an immutable run with its scenario, source snapshot, transaction count, cash-flow count and assumptions recorded for review.

## Provenance and controls

- Snapshot source is fixed to manual entry in this milestone. A user cannot claim a snapshot came from a bank statement or reconciliation process.
- Snapshot currency is derived from the active bank account.
- Cash-flow currency is derived from the selected bank account; the legal entity link must match that account, but foreign-currency accounts are supported.
- Different bank account currencies are forecast separately. No FX rate or consolidated cross-currency total is inferred.
- Snapshot, cash-flow, scenario and forecast writes create audit events.
- The engine uses decimal arithmetic; it does not convert monetary values to JavaScript floating-point numbers for calculations.

## Limitations

- Inputs are operator-entered assumptions and may be stale, incomplete or wrong.
- There is no bank feed, payment execution, reconciliation certification, FX conversion, debt schedule, investment portfolio, tax engine or probabilistic model.
- Forecasts are deterministic what-if scenarios, not predictions or financial advice.
- No automated alert, liquidity action or payment is initiated from a shortfall.
- The UI displays synthetic/demo data only. This is not a production treasury system.
